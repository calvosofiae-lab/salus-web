-- Panel de Sofi y Cele (rediseño 2026-11): Tablero, Rotación y estadísticas por profesional.
--
-- 1. Ajustes de rotación (search_settings): cuánto lugar ganan en el listado las destacadas y
--    las nuevas o impulsadas. search_professionals los usa para ordenar. Valores 0 a 10; 0 y 0
--    deja el orden igual que antes del cambio.
-- 2. professionals.boost_until: "Impulsar 2 semanas" desde el panel. Solo lo cambia un admin.
-- 3. site_events: visitas a la portada y a perfiles, y búsquedas, para el tablero. No guarda
--    datos personales: ni IP, ni navegador, ni quién busca. Solo el tipo de evento, el perfil y
--    los filtros usados.
-- 4. Funciones de estadísticas que solo puede usar un admin.
-- 5. Modalidad: si el perfil atiende de una sola forma, esa modalidad manda sobre la franja, y
--    reprogramar actualiza la modalidad del turno cuando la nueva franja es de una sola.

-- 1. Ajustes de rotación ---------------------------------------------------------------------
create table public.search_settings (
  id smallint primary key default 1 check (id = 1),
  featured_level smallint not null default 0 check (featured_level between 0 and 10),
  newcomer_level smallint not null default 0 check (newcomer_level between 0 and 10),
  updated_at timestamptz not null default now()
);
insert into public.search_settings (id) values (1);

alter table public.search_settings enable row level security;
create policy "search_settings_select_admin" on public.search_settings
  for select to authenticated using (public.is_admin());
create policy "search_settings_update_admin" on public.search_settings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- 2. Impulso por dos semanas ---------------------------------------------------------------
alter table public.professionals add column boost_until timestamptz;

create or replace function public.protect_professional_admin_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() and pg_trigger_depth() <= 1 then
    new.is_active := old.is_active;
    new.profile_id := old.profile_id;
    new.average_rating := old.average_rating;
    new.review_count := old.review_count;
    new.gender_trained := old.gender_trained;
    new.is_premium := old.is_premium;
    new.is_featured_of_month := old.is_featured_of_month;
    new.boost_until := old.boost_until;
  end if;
  return new;
end;
$$;

-- Orden del listado: el mismo reparto al azar de antes (quien tiene más turnos en los últimos y
-- próximos 30 días baja un poco), dividido por un peso. Las destacadas pesan 1 + 0,5 × nivel y
-- las nuevas (alta en los últimos 30 días) o impulsadas 1 + 0,4 × nivel, igual que en la
-- simulación del panel. Con los dos niveles en 0 el orden es el de siempre.
create or replace function public.search_professionals(
  p_full_name text default null,
  p_profession text default null,
  p_consultation_reason text default null,
  p_orientation text default null,
  p_gender text default null,
  p_coverage text default null,
  p_modality text default null,
  p_province text default null,
  p_city text default null
)
returns setof public.professionals
language sql
security definer
set search_path = public
as $$
  select p.*
  from public.professionals p
  cross join public.search_settings ss
  left join (
    select professional_id, count(*) as recent_count
    from public.appointments
    where status <> 'cancelado'
      and appointment_date between current_date - 30 and current_date + 30
    group by professional_id
  ) ap on ap.professional_id = p.id
  where p.is_active = true
    and (p_full_name is null or p.full_name_normalized like '%' || lower(public.immutable_unaccent(p_full_name)) || '%')
    and (p_profession is null or p.profession = p_profession)
    and (p_consultation_reason is null or p.consultation_reasons @> array[p_consultation_reason])
    and (p_orientation is null or coalesce(p_profession, '') <> 'psicologo' or p.orientations @> array[p_orientation])
    and (p_gender is null or p.gender ilike '%' || p_gender || '%')
    and (p_coverage is null or p.coverage @> array[p_coverage])
    and (p_modality is null or p.modality @> array[p_modality])
    and (p_province is null or p.province = p_province)
    and (p_city is null or p_city = 'General' or p.city = p_city)
  order by
    random() * (1 + least(coalesce(ap.recent_count, 0), 4))
    / greatest(
        case when p.is_premium or p.is_featured_of_month then 1 + 0.5 * ss.featured_level else 1 end,
        case when p.boost_until > now() or p.created_at > now() - interval '30 days'
             then 1 + 0.4 * ss.newcomer_level else 1 end
      );
$$;

-- 3. Eventos anónimos para el tablero -------------------------------------------------------
create table public.site_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('home_view', 'profile_view', 'search')),
  professional_id uuid references public.professionals (id) on delete set null,
  filters jsonb
);
create index site_events_kind_created_idx on public.site_events (kind, created_at);
create index site_events_professional_idx on public.site_events (professional_id, created_at);

alter table public.site_events enable row level security;
-- Nadie lee ni escribe directo: se escribe con log_site_event y se lee con las funciones de
-- admin de abajo.

create or replace function public.log_site_event(
  p_kind text,
  p_professional_id uuid default null,
  p_filters jsonb default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_kind not in ('home_view', 'profile_view', 'search') then
    return;
  end if;
  if p_filters is not null and length(p_filters::text) > 500 then
    return;
  end if;
  if p_professional_id is not null
     and not exists (select 1 from public.professionals where id = p_professional_id) then
    return;
  end if;
  insert into public.site_events (kind, professional_id, filters)
  values (p_kind, p_professional_id, p_filters);
end;
$$;

revoke execute on function public.log_site_event(text, uuid, jsonb) from public;
grant execute on function public.log_site_event(text, uuid, jsonb) to anon, authenticated;

-- 4. Estadísticas para admins -----------------------------------------------------------------
-- Reservas = turnos que pidieron pacientes desde la web (no los que carga la profesional) y que
-- no se cancelaron. Se cuentan por fecha en que se pidieron.

create or replace function public.get_admin_monthly_stats(p_months integer default 6)
returns table (
  month date,
  bookings bigint,
  active_professionals bigint,
  home_views bigint,
  profile_views bigint,
  searches bigint
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Solo para administradores.';
  end if;

  return query
  with months as (
    select date_trunc('month', public.argentina_now())::date
           - make_interval(months => g) as m
    from generate_series(least(greatest(coalesce(p_months, 6), 1), 24) - 1, 0, -1) g
  )
  select
    mo.m::date,
    (select count(*) from public.appointments a
      where not a.created_by_professional and a.status <> 'cancelado'
        and (a.created_at at time zone 'America/Argentina/Buenos_Aires')::date >= mo.m::date
        and (a.created_at at time zone 'America/Argentina/Buenos_Aires')::date < (mo.m + interval '1 month')::date),
    (select count(*) from public.professionals p
      where p.is_active
        and (p.created_at at time zone 'America/Argentina/Buenos_Aires')::date < (mo.m + interval '1 month')::date),
    (select count(*) from public.site_events e where e.kind = 'home_view'
        and (e.created_at at time zone 'America/Argentina/Buenos_Aires')::date >= mo.m::date
        and (e.created_at at time zone 'America/Argentina/Buenos_Aires')::date < (mo.m + interval '1 month')::date),
    (select count(*) from public.site_events e where e.kind = 'profile_view'
        and (e.created_at at time zone 'America/Argentina/Buenos_Aires')::date >= mo.m::date
        and (e.created_at at time zone 'America/Argentina/Buenos_Aires')::date < (mo.m + interval '1 month')::date),
    (select count(*) from public.site_events e where e.kind = 'search'
        and (e.created_at at time zone 'America/Argentina/Buenos_Aires')::date >= mo.m::date
        and (e.created_at at time zone 'America/Argentina/Buenos_Aires')::date < (mo.m + interval '1 month')::date)
  from months mo
  order by mo.m;
end;
$$;

create or replace function public.get_admin_professional_stats()
returns table (
  professional_id uuid,
  full_name text,
  photo_url text,
  gender text,
  profession text,
  province text,
  modality text[],
  whatsapp text,
  whatsapp_country text,
  is_premium boolean,
  is_featured_of_month boolean,
  boost_until timestamptz,
  created_at timestamptz,
  review_count integer,
  has_photo boolean,
  has_description boolean,
  has_fee boolean,
  orientation_count integer,
  reason_count integer,
  weekly_hours numeric,
  bookings_total bigint,
  bookings_30d bigint,
  free_slots_7d bigint,
  profile_views_30d bigint
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Solo para administradores.';
  end if;

  return query
  select
    p.id,
    p.full_name,
    p.photo_url,
    p.gender,
    p.profession,
    p.province,
    p.modality,
    p.whatsapp,
    p.whatsapp_country,
    p.is_premium,
    p.is_featured_of_month,
    p.boost_until,
    p.created_at,
    p.review_count,
    coalesce(p.photo_url, '') <> '',
    char_length(coalesce(p.description, '')) >= 80,
    p.consultation_fee is not null,
    coalesce(array_length(p.orientations, 1), 0),
    coalesce(array_length(p.consultation_reasons, 1), 0),
    coalesce((
      select round(sum(extract(epoch from (ar.end_time - ar.start_time)) / 3600)::numeric, 1)
      from public.availability_rules ar where ar.professional_id = p.id
    ), 0),
    (select count(*) from public.appointments a
      where a.professional_id = p.id and not a.created_by_professional and a.status <> 'cancelado'),
    (select count(*) from public.appointments a
      where a.professional_id = p.id and not a.created_by_professional and a.status <> 'cancelado'
        and a.created_at > now() - interval '30 days'),
    (select count(*) from public.get_upcoming_slots(array[p.id], public.argentina_now()::date, 7)),
    (select count(*) from public.site_events e
      where e.professional_id = p.id and e.kind = 'profile_view'
        and e.created_at > now() - interval '30 days')
  from public.professionals p
  where p.is_active
  order by p.full_name;
end;
$$;

-- Lo más buscado en los últimos 30 días (para "Cómo te encuentran"): cuántas búsquedas usaron
-- cada valor de cada filtro.
create or replace function public.get_admin_search_breakdown(p_days integer default 30)
returns table (filter_key text, filter_value text, uses bigint)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Solo para administradores.';
  end if;

  return query
  select f.key, f.value, count(*)
  from public.site_events e
  cross join lateral jsonb_each_text(coalesce(e.filters, '{}'::jsonb)) f
  where e.kind = 'search'
    and e.created_at > now() - make_interval(days => least(greatest(coalesce(p_days, 30), 1), 365))
    and f.value <> ''
  group by f.key, f.value
  order by 3 desc
  limit 60;
end;
$$;

revoke execute on function public.get_admin_monthly_stats(integer) from public, anon;
revoke execute on function public.get_admin_professional_stats() from public, anon;
revoke execute on function public.get_admin_search_breakdown(integer) from public, anon;
grant execute on function public.get_admin_monthly_stats(integer) to authenticated;
grant execute on function public.get_admin_professional_stats() to authenticated;
grant execute on function public.get_admin_search_breakdown(integer) to authenticated;

-- 5. Modalidad --------------------------------------------------------------------------------
-- Si el perfil atiende de una sola forma, esa forma manda (antes ganaba la franja y la portada
-- podía mostrar horarios presenciales de alguien que solo atiende virtual).
create or replace function public.effective_slot_modality(p_rule_modality text, p_profile_modality text[])
returns text
language sql
immutable
set search_path = public
as $$
  select case
    when 'virtual' = any(coalesce(p_profile_modality, '{}'))
         and not ('presencial' = any(coalesce(p_profile_modality, '{}'))) then 'virtual'
    when 'presencial' = any(coalesce(p_profile_modality, '{}'))
         and not ('virtual' = any(coalesce(p_profile_modality, '{}'))) then 'presencial'
    else p_rule_modality
  end;
$$;

-- Reprogramar: mismo comportamiento que antes, y si la nueva franja es de una sola modalidad,
-- el turno pasa a esa modalidad.
create or replace function public.reschedule_appointment(
  p_appointment_id uuid,
  p_new_date date,
  p_new_start_time time
)
returns void
language plpgsql
set search_path = public
as $$
declare
  v_professional_id uuid;
  v_status public.appointment_status;
  v_slot_modality text;
  v_new_end_time time;
  v_duration_minutes smallint;
begin
  select professional_id, status
    into v_professional_id, v_status
  from public.appointments
  where id = p_appointment_id;

  if v_professional_id is null then
    raise exception 'El turno no existe o no tenés permiso para modificarlo.';
  end if;

  if v_status <> 'reservado' then
    raise exception 'Solo se pueden reprogramar turnos reservados.';
  end if;

  select s.modality into v_slot_modality
  from public.get_available_slots_detail(v_professional_id, p_new_date) s
  where s.start_time = p_new_start_time;

  if v_slot_modality is null then
    raise exception 'El horario seleccionado ya no está disponible.';
  end if;

  select slot_duration_minutes into v_duration_minutes
  from public.professionals
  where id = v_professional_id;

  v_new_end_time := (p_new_start_time + (v_duration_minutes || ' minutes')::interval)::time;

  begin
    update public.appointments
    set appointment_date = p_new_date,
        start_time = p_new_start_time,
        end_time = v_new_end_time,
        modality = case when v_slot_modality = 'ambas' then modality else v_slot_modality end
    where id = p_appointment_id;
  exception when unique_violation then
    raise exception 'Ese horario ya fue reservado por otra persona. Elegí otro horario.';
  end;
end;
$$;
