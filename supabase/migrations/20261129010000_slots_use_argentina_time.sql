-- Los horarios libres usan la hora de Argentina para saber qué ya pasó.
--
-- get_available_slots y get_available_slots_detail comparaban contra current_date y
-- current_time, que en Supabase son UTC. Resultado: los horarios de hoy desaparecían 3 horas
-- antes de tiempo y, desde las 21 de Argentina, la base ya creía que era el día siguiente (la
-- columna "Hoy" de "Turnos disponibles" quedaba vacía). Mismo cuerpo que 20261129000000 y que
-- la última versión de get_available_slots, cambiando solo la referencia de "ahora".

create or replace function public.argentina_now()
returns timestamp
language sql
stable
set search_path = public
as $$
  select (now() at time zone 'America/Argentina/Buenos_Aires');
$$;

create or replace function public.get_available_slots(p_professional_id uuid, p_date date)
returns table (start_time time)
language sql
stable
security definer
set search_path = public
as $$
  with prof as (
    select slot_duration_minutes from public.professionals where id = p_professional_id
  ),
  day_rule as (
    select ar.start_time, ar.end_time
    from public.availability_rules ar
    where ar.professional_id = p_professional_id
      and ar.day_of_week = extract(dow from p_date)::smallint
  ),
  slots as (
    select (dr.start_time + (n * pr.slot_duration_minutes || ' minutes')::interval)::time as start_time,
      pr.slot_duration_minutes as duration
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
  select distinct s.start_time
  from slots s
  where p_date >= public.argentina_now()::date
    and (p_date > public.argentina_now()::date or s.start_time > public.argentina_now()::time)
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
  where p_date >= public.argentina_now()::date
    and (p_date > public.argentina_now()::date or s.start_time > public.argentina_now()::time)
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
    greatest(p_from, public.argentina_now()::date),
    greatest(p_from, public.argentina_now()::date) + (least(greatest(coalesce(p_days, 7), 1), 14) - 1),
    interval '1 day'
  ) as d
  cross join lateral public.get_available_slots_detail(p.id, d::date) s
  where p.id = any(p_professional_ids[1:300])
    and p.is_active
  order by p.id, d, s.start_time;
$$;
