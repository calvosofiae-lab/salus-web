-- Rediseño 2026-11: turnos virtuales o presenciales y "próximos turnos" en el listado.
--
-- 1. Cada franja horaria de la agenda (availability_rules) dice si es virtual, presencial o
--    ambas. Las franjas que ya existen toman la modalidad del perfil del profesional.
-- 2. Cada turno (appointments) guarda la modalidad que eligió el paciente. Los turnos viejos
--    y los que carga el profesional quedan en null ("sin indicar").
-- 3. get_available_slots_detail: igual que get_available_slots, pero con la modalidad de cada
--    horario. get_available_slots queda como estaba (la usan el panel y versiones anteriores).
-- 4. get_upcoming_slots: los horarios libres de varios profesionales en los próximos días, de
--    una sola vez (tarjetas del listado, vitrina y "Turnos disponibles").
-- 5. book_appointment recibe la modalidad elegida (opcional) y la valida contra la franja.
--
-- Orden al publicar: esta migración va DESPUÉS de 20261128000000 (la reemplaza en
-- book_appointment y mantiene sus permisos: solo service_role) y ANTES de publicar el código
-- que manda p_modality. El código anterior sigue funcionando porque p_modality es opcional.

alter table public.availability_rules
  add column modality text not null default 'ambas'
  constraint availability_rules_modality_check
    check (modality in ('virtual', 'presencial', 'ambas'));

update public.availability_rules ar
set modality = case
  when 'virtual' = any(p.modality) and not ('presencial' = any(p.modality)) then 'virtual'
  when 'presencial' = any(p.modality) and not ('virtual' = any(p.modality)) then 'presencial'
  else 'ambas'
end
from public.professionals p
where p.id = ar.professional_id;

alter table public.appointments
  add column modality text
  constraint appointments_modality_check
    check (modality in ('virtual', 'presencial'));

-- Modalidad efectiva de una franja: si la franja dice "ambas" pero el perfil atiende de una
-- sola forma, vale la del perfil.
create or replace function public.effective_slot_modality(p_rule_modality text, p_profile_modality text[])
returns text
language sql
immutable
set search_path = public
as $$
  select case
    when p_rule_modality <> 'ambas' then p_rule_modality
    when 'virtual' = any(coalesce(p_profile_modality, '{}'))
         and not ('presencial' = any(coalesce(p_profile_modality, '{}'))) then 'virtual'
    when 'presencial' = any(coalesce(p_profile_modality, '{}'))
         and not ('virtual' = any(coalesce(p_profile_modality, '{}'))) then 'presencial'
    else 'ambas'
  end;
$$;

create or replace function public.get_available_slots_detail(p_professional_id uuid, p_date date)
returns table (start_time time, modality text)
language sql
stable
security definer
set search_path = public
as $$
  with prof as (
    select slot_duration_minutes, modality as profile_modality
    from public.professionals
    where id = p_professional_id
  ),
  day_rule as (
    select ar.start_time, ar.end_time, ar.modality
    from public.availability_rules ar
    where ar.professional_id = p_professional_id
      and ar.day_of_week = extract(dow from p_date)::smallint
  ),
  slots as (
    select
      (dr.start_time + (n * pr.slot_duration_minutes || ' minutes')::interval)::time as start_time,
      pr.slot_duration_minutes as duration,
      public.effective_slot_modality(dr.modality, pr.profile_modality) as modality
    from day_rule dr, prof pr,
      lateral generate_series(
        0,
        floor(extract(epoch from (dr.end_time - dr.start_time)) / 60 / pr.slot_duration_minutes)::int - 1
      ) as n
  ),
  booked as (
    select a.start_time, a.end_time
    from public.appointments a
    where a.professional_id = p_professional_id
      and a.appointment_date = p_date
      and a.status in ('reservado', 'realizado')
  )
  select distinct on (s.start_time) s.start_time, s.modality
  from slots s
  where p_date >= current_date
    and (p_date > current_date or s.start_time > current_time)
    and public.is_interval_available(
      p_professional_id, p_date, s.start_time,
      (s.start_time + (s.duration || ' minutes')::interval)::time
    )
    and not exists (
      select 1 from booked b
      where s.start_time < b.end_time
        and (s.start_time + (s.duration || ' minutes')::interval)::time > b.start_time
    )
  order by s.start_time;
$$;

-- Horarios libres de varios profesionales activos, desde p_from y por p_days días (máximo 14
-- días y 300 profesionales por llamada). Es la misma información pública que
-- get_available_slots, pero en una sola consulta.
create or replace function public.get_upcoming_slots(
  p_professional_ids uuid[],
  p_from date,
  p_days integer default 7
)
returns table (professional_id uuid, slot_date date, start_time time, modality text)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, d::date, s.start_time, s.modality
  from public.professionals p
  cross join generate_series(
    greatest(p_from, current_date),
    greatest(p_from, current_date) + (least(greatest(coalesce(p_days, 7), 1), 14) - 1),
    interval '1 day'
  ) as d
  cross join lateral public.get_available_slots_detail(p.id, d::date) s
  where p.id = any(p_professional_ids[1:300])
    and p.is_active
  order by p.id, d, s.start_time;
$$;

grant execute on function public.get_available_slots_detail(uuid, date) to anon, authenticated;
grant execute on function public.get_upcoming_slots(uuid[], date, integer) to anon, authenticated;

-- book_appointment: misma lógica que 20261128000000, más la modalidad.
drop function public.book_appointment(uuid, date, time, text, text, text, text, text);

create function public.book_appointment(
  p_professional_id uuid,
  p_date date,
  p_start_time time,
  p_first_name text,
  p_last_name text,
  p_whatsapp text,
  p_whatsapp_country text default 'AR',
  p_patient_email text default '',
  p_modality text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_slot_modality text;
  v_modality text;
  v_end_time time;
  v_appointment_id uuid;
  v_expected_length int;
  v_duration_minutes smallint;
  v_recent_bookings int;
begin
  if trim(coalesce(p_first_name, '')) = '' or trim(coalesce(p_last_name, '')) = ''
     or trim(coalesce(p_whatsapp, '')) = '' or trim(coalesce(p_patient_email, '')) = '' then
    raise exception 'Nombre, apellido, WhatsApp y email son obligatorios.';
  end if;

  if char_length(trim(p_first_name)) > 80 or char_length(trim(p_last_name)) > 80 then
    raise exception 'El nombre y el apellido pueden tener hasta 80 caracteres.';
  end if;

  if char_length(trim(p_patient_email)) > 254 then
    raise exception 'El email es demasiado largo.';
  end if;

  if trim(p_patient_email) !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then
    raise exception 'El email no tiene un formato válido.';
  end if;

  if p_modality is not null and p_modality not in ('virtual', 'presencial') then
    raise exception 'La modalidad tiene que ser virtual o presencial.';
  end if;

  v_expected_length := case coalesce(p_whatsapp_country, 'AR')
    when 'AR' then 10
    when 'ES' then 9
    else null
  end;

  if v_expected_length is not null then
    if trim(p_whatsapp) !~ ('^\d{' || v_expected_length || '}$') then
      raise exception 'El WhatsApp debe tener % números para el país seleccionado.', v_expected_length;
    end if;
  elsif trim(p_whatsapp) !~ '^\d{4,14}$' then
    raise exception 'El WhatsApp debe tener entre 4 y 14 números.';
  end if;

  if not exists (
    select 1 from public.professionals
    where id = p_professional_id and is_active
  ) then
    raise exception 'El profesional no está disponible para reservas.';
  end if;

  if p_date > current_date + 365 then
    raise exception 'Solo se puede reservar hasta un año adelante.';
  end if;

  select count(*) into v_recent_bookings
  from public.appointments a
  where a.status = 'reservado'
    and a.created_by_professional = false
    and a.created_at > now() - interval '24 hours'
    and (
      lower(a.patient_email) = lower(trim(p_patient_email))
      or (a.patient_whatsapp = trim(p_whatsapp)
          and a.patient_whatsapp_country = coalesce(p_whatsapp_country, 'AR'))
    );

  if v_recent_bookings >= 3 then
    raise exception 'Ya hay varias reservas recientes con estos datos. Si necesitás otro turno, escribile al profesional o a SALUS.';
  end if;

  select s.modality into v_slot_modality
  from public.get_available_slots_detail(p_professional_id, p_date) s
  where s.start_time = p_start_time;

  if v_slot_modality is null then
    raise exception 'El horario seleccionado ya no está disponible.';
  end if;

  if p_modality is not null and v_slot_modality <> 'ambas' and v_slot_modality <> p_modality then
    raise exception 'Ese horario es solo %. Elegí otro horario o cambiá la modalidad.', v_slot_modality;
  end if;

  v_modality := coalesce(p_modality, nullif(v_slot_modality, 'ambas'));

  select slot_duration_minutes into v_duration_minutes
  from public.professionals
  where id = p_professional_id;

  v_end_time := (p_start_time + (v_duration_minutes || ' minutes')::interval)::time;

  begin
    insert into public.appointments (
      professional_id, appointment_date, start_time, end_time,
      patient_first_name, patient_last_name, patient_whatsapp, patient_whatsapp_country,
      patient_email, modality
    ) values (
      p_professional_id, p_date, p_start_time, v_end_time,
      trim(p_first_name), trim(p_last_name), trim(p_whatsapp), coalesce(p_whatsapp_country, 'AR'),
      trim(p_patient_email), v_modality
    )
    returning id into v_appointment_id;
  exception when unique_violation then
    raise exception 'Ese horario ya fue reservado por otra persona. Elegí otro horario.';
  end;

  return v_appointment_id;
end;
$$;

revoke execute on function public.book_appointment(uuid, date, time, text, text, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.book_appointment(uuid, date, time, text, text, text, text, text, text)
  to service_role;
