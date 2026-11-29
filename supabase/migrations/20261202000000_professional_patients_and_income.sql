-- "Mis pacientes" y "Mis ingresos" en el panel de cada profesional (propuesta 2026-11).
--
-- 1. Dos interruptores en search_settings que manejan Sofi y Cele desde el panel. Arrancan
--    APAGADOS: mientras estén apagados la base no devuelve nada (no es solo esconder la pestaña).
-- 2. patient_notes: notas cortas que cada profesional escribe sobre sus pacientes. Son datos de
--    salud (Ley 25.326): solo las ve, edita y borra la profesional que las escribió. No hay
--    política para admins, así que tampoco se ven desde el panel de SALUS.
-- 3. get_my_patients: los pacientes de la profesional que llama, agrupados por WhatsApp (o por
--    mail si no hay WhatsApp), con sesiones, la última y la próxima.
-- 4. get_my_income: por mes, sesiones hechas, sin marcar, próximas, ausencias, cancelaciones,
--    pacientes nuevos y visitas al perfil. El monto lo calcula la web con el valor de consulta.

-- 1. Interruptores -----------------------------------------------------------------------------
alter table public.search_settings
  add column pro_patients_enabled boolean not null default false,
  add column pro_income_enabled boolean not null default false;

-- Las profesionales no pueden leer search_settings (es solo de admins): consultan los dos
-- interruptores con esta función.
create or replace function public.get_professional_features()
returns table (patients boolean, income boolean)
language sql
stable
security definer
set search_path = public
as $$
  select ss.pro_patients_enabled, ss.pro_income_enabled
  from public.search_settings ss
  where ss.id = 1;
$$;

revoke execute on function public.get_professional_features() from public, anon;
grant execute on function public.get_professional_features() to authenticated;

create or replace function public.pro_feature_enabled(p_feature text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select case p_feature
      when 'patients' then ss.pro_patients_enabled
      when 'income' then ss.pro_income_enabled
      else false
    end
    from public.search_settings ss
    where ss.id = 1
  ), false);
$$;

revoke execute on function public.pro_feature_enabled(text) from public, anon;
grant execute on function public.pro_feature_enabled(text) to authenticated;

-- Identificador de paciente dentro de la agenda de una profesional: país + dígitos del WhatsApp,
-- o el mail si no hay WhatsApp. No sale de la base salvo hacia la propia profesional.
create or replace function public.patient_key(p_country text, p_whatsapp text, p_email text)
returns text
language sql
immutable
set search_path = public
as $$
  select coalesce(
    case when regexp_replace(coalesce(p_whatsapp, ''), '\D', '', 'g') <> ''
         then coalesce(p_country, '') || ':' || regexp_replace(p_whatsapp, '\D', '', 'g')
    end,
    case when coalesce(btrim(p_email), '') <> '' then 'mail:' || lower(btrim(p_email)) end,
    'sin-contacto'
  );
$$;

-- 2. Notas privadas ----------------------------------------------------------------------------
create table public.patient_notes (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals (id) on delete cascade,
  patient_key text not null check (char_length(patient_key) between 1 and 200),
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index patient_notes_professional_patient_idx
  on public.patient_notes (professional_id, patient_key, created_at desc);

alter table public.patient_notes enable row level security;

create policy "patient_notes_select_own" on public.patient_notes
  for select to authenticated
  using (public.owns_professional(professional_id) and public.pro_feature_enabled('patients'));
create policy "patient_notes_insert_own" on public.patient_notes
  for insert to authenticated
  with check (public.owns_professional(professional_id) and public.pro_feature_enabled('patients'));
create policy "patient_notes_update_own" on public.patient_notes
  for update to authenticated
  using (public.owns_professional(professional_id) and public.pro_feature_enabled('patients'))
  with check (public.owns_professional(professional_id) and public.pro_feature_enabled('patients'));
create policy "patient_notes_delete_own" on public.patient_notes
  for delete to authenticated
  using (public.owns_professional(professional_id) and public.pro_feature_enabled('patients'));

-- Fechas propias de la base y tope de 100 notas por día por profesional.
create or replace function public.guard_patient_note()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if (
      select count(*) from public.patient_notes
      where professional_id = new.professional_id
        and created_at > now() - interval '1 day'
    ) >= 100 then
      raise exception 'Llegaste al máximo de notas por hoy. Probá de nuevo mañana.';
    end if;
    new.created_at := now();
  else
    new.professional_id := old.professional_id;
    new.patient_key := old.patient_key;
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger trg_guard_patient_note
  before insert or update on public.patient_notes
  for each row execute function public.guard_patient_note();

-- 3. Mis pacientes -----------------------------------------------------------------------------
-- "Sesiones" = turnos realizados más los que ya pasaron y quedaron sin marcar (la mayoría de
-- las profesionales no los marca). Ausencias y cancelaciones van aparte.
create or replace function public.get_my_patients()
returns table (
  patient_key text,
  first_name text,
  last_name text,
  whatsapp text,
  whatsapp_country text,
  email text,
  sessions bigint,
  no_shows bigint,
  cancelled bigint,
  first_date date,
  last_date date,
  next_date date,
  next_time time,
  last_modality text,
  note_count bigint
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_professional_id uuid;
  v_now timestamp := public.argentina_now();
begin
  select p.id into v_professional_id from public.professionals p where p.profile_id = auth.uid();
  if v_professional_id is null then
    raise exception 'Solo para profesionales.';
  end if;
  if not public.pro_feature_enabled('patients') then
    raise exception 'Esta sección no está activada.';
  end if;

  return query
  with ap as (
    select
      public.patient_key(a.patient_whatsapp_country, a.patient_whatsapp, a.patient_email) as k,
      a.*,
      (a.appointment_date + a.start_time) <= v_now as is_past
    from public.appointments a
    where a.professional_id = v_professional_id
  )
  select
    ap.k,
    (array_agg(ap.patient_first_name order by ap.appointment_date desc, ap.start_time desc))[1],
    (array_agg(ap.patient_last_name order by ap.appointment_date desc, ap.start_time desc))[1],
    (array_agg(ap.patient_whatsapp order by ap.appointment_date desc, ap.start_time desc))[1],
    (array_agg(ap.patient_whatsapp_country order by ap.appointment_date desc, ap.start_time desc))[1],
    (array_agg(ap.patient_email order by ap.appointment_date desc, ap.start_time desc)
      filter (where ap.patient_email is not null))[1],
    count(*) filter (where ap.status = 'realizado' or (ap.status = 'reservado' and ap.is_past)),
    count(*) filter (where ap.status = 'no_asistio'),
    count(*) filter (where ap.status = 'cancelado'),
    min(ap.appointment_date) filter (where ap.status <> 'cancelado'),
    max(ap.appointment_date) filter (where ap.is_past and ap.status in ('realizado', 'reservado')),
    min(ap.appointment_date) filter (where not ap.is_past and ap.status = 'reservado'),
    (array_agg(ap.start_time order by ap.appointment_date, ap.start_time)
      filter (where not ap.is_past and ap.status = 'reservado'))[1],
    (array_agg(ap.modality order by ap.appointment_date desc, ap.start_time desc)
      filter (where ap.modality is not null and ap.status <> 'cancelado'))[1],
    (select count(*) from public.patient_notes n
      where n.professional_id = v_professional_id and n.patient_key = ap.k)
  from ap
  group by ap.k
  order by max(ap.appointment_date) desc;
end;
$$;

revoke execute on function public.get_my_patients() from public, anon;
grant execute on function public.get_my_patients() to authenticated;

-- 4. Mis ingresos ------------------------------------------------------------------------------
create or replace function public.get_my_income(p_months_back integer default 6, p_months_ahead integer default 2)
returns table (
  month date,
  done bigint,
  unmarked bigint,
  upcoming bigint,
  no_shows bigint,
  cancelled bigint,
  new_patients bigint,
  profile_views bigint
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_professional_id uuid;
  v_now timestamp := public.argentina_now();
  v_back integer := least(greatest(coalesce(p_months_back, 6), 1), 24);
  v_ahead integer := least(greatest(coalesce(p_months_ahead, 2), 0), 6);
begin
  select p.id into v_professional_id from public.professionals p where p.profile_id = auth.uid();
  if v_professional_id is null then
    raise exception 'Solo para profesionales.';
  end if;
  if not public.pro_feature_enabled('income') then
    raise exception 'Esta sección no está activada.';
  end if;

  return query
  with months as (
    select (date_trunc('month', v_now)::date + make_interval(months => g))::date as m
    from generate_series(-(v_back - 1), v_ahead) g
  ),
  ap as (
    select
      a.appointment_date,
      a.status,
      (a.appointment_date + a.start_time) <= v_now as is_past,
      public.patient_key(a.patient_whatsapp_country, a.patient_whatsapp, a.patient_email) as k
    from public.appointments a
    where a.professional_id = v_professional_id
  ),
  firsts as (
    select ap.k, min(ap.appointment_date) as first_date
    from ap
    where ap.status <> 'cancelado'
    group by ap.k
  )
  select
    mo.m,
    (select count(*) from ap where ap.status = 'realizado'
      and ap.appointment_date >= mo.m and ap.appointment_date < (mo.m + interval '1 month')::date),
    (select count(*) from ap where ap.status = 'reservado' and ap.is_past
      and ap.appointment_date >= mo.m and ap.appointment_date < (mo.m + interval '1 month')::date),
    (select count(*) from ap where ap.status = 'reservado' and not ap.is_past
      and ap.appointment_date >= mo.m and ap.appointment_date < (mo.m + interval '1 month')::date),
    (select count(*) from ap where ap.status = 'no_asistio'
      and ap.appointment_date >= mo.m and ap.appointment_date < (mo.m + interval '1 month')::date),
    (select count(*) from ap where ap.status = 'cancelado'
      and ap.appointment_date >= mo.m and ap.appointment_date < (mo.m + interval '1 month')::date),
    (select count(*) from firsts f
      where f.first_date >= mo.m and f.first_date < (mo.m + interval '1 month')::date),
    (select count(*) from public.site_events e
      where e.kind = 'profile_view' and e.professional_id = v_professional_id
        and (e.created_at at time zone 'America/Argentina/Buenos_Aires')::date >= mo.m
        and (e.created_at at time zone 'America/Argentina/Buenos_Aires')::date < (mo.m + interval '1 month')::date)
  from months mo
  order by mo.m;
end;
$$;

revoke execute on function public.get_my_income(integer, integer) from public, anon;
grant execute on function public.get_my_income(integer, integer) to authenticated;
