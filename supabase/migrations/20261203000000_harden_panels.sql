-- Correcciones de la revisión del 29/11 a las migraciones 20261130000000, 20261201000000 y
-- 20261202000000 (todavía no publicadas en producción).
--
-- 1. log_site_event solo acepta filtros con forma conocida y tiene un tope por minuto. Antes
--    cualquiera podía mandar un filtro que no fuera un objeto y el Tablero dejaba de cargar, o
--    inflar las visitas de un perfil en un bucle.
-- 2. get_admin_search_breakdown ignora filas con filtros que no sean un objeto.
-- 3. Comentarios de profesionales: la fecha la pone la base (antes se podía mandar otra fecha
--    y saltear el tope de 10 por día, o quedar primero en la lista).
-- 4. Notas de pacientes: quedan atadas a la persona que las escribió (author_id), no solo a la
--    ficha. Si una ficha cambia de dueña, la persona nueva no ve las notas anteriores.
-- 5. Paciente = teléfono (o mail) + nombre. Antes una mamá que reservaba para ella y para su
--    hijo con el mismo WhatsApp aparecía como una sola persona, con las notas mezcladas.

-- 1. Medición: forma de los filtros y tope ------------------------------------------------------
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

  if p_filters is not null then
    if jsonb_typeof(p_filters) <> 'object'
       or length(p_filters::text) > 500
       or (select count(*) from jsonb_object_keys(p_filters)) > 8
       or exists (
         select 1 from jsonb_each(p_filters) f
         where f.key not in ('q', 'reason', 'profession', 'modality', 'coverage', 'gender', 'province', 'quick')
            or jsonb_typeof(f.value) <> 'string'
            or char_length(f.value #>> '{}') > 80
       ) then
      return;
    end if;
  end if;

  if p_professional_id is not null
     and not exists (select 1 from public.professionals where id = p_professional_id) then
    return;
  end if;

  -- Tope: 20 por minuto del mismo tipo y perfil, 600 por minuto en total. Lo que pase el tope
  -- se descarta en silencio (la web no espera respuesta).
  if (
    select count(*) from public.site_events
    where kind = p_kind
      and professional_id is not distinct from p_professional_id
      and created_at > now() - interval '1 minute'
  ) >= 20 then
    return;
  end if;
  if (
    select count(*) from public.site_events where created_at > now() - interval '1 minute'
  ) >= 600 then
    return;
  end if;

  insert into public.site_events (kind, professional_id, filters)
  values (p_kind, p_professional_id, p_filters);
end;
$$;

create index if not exists site_events_created_idx on public.site_events (created_at);

-- 2. Lo más buscado, sin romperse con filas raras --------------------------------------------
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
  cross join lateral jsonb_each_text(e.filters) f
  where e.kind = 'search'
    and e.filters is not null
    and jsonb_typeof(e.filters) = 'object'
    and e.created_at > now() - make_interval(days => least(greatest(coalesce(p_days, 30), 1), 365))
    and f.value <> ''
  group by f.key, f.value
  order by 3 desc
  limit 60;
end;
$$;

-- 3. Comentarios: fecha de la base ------------------------------------------------------------
create or replace function public.limit_professional_feedback()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.created_at := now();
  new.updated_at := now();
  if (
    select count(*) from public.professional_feedback
    where professional_id = new.professional_id
      and created_at > now() - interval '1 day'
  ) >= 10 then
    raise exception 'Ya mandaste varios comentarios hoy. Gracias: los vamos a leer todos.';
  end if;
  return new;
end;
$$;

-- 5 (antes que 4, porque cambia la clave de las notas). Paciente = contacto + nombre ---------
create or replace function public.patient_key(p_country text, p_whatsapp text, p_email text, p_first_name text)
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
    )
    || '|' || lower(public.immutable_unaccent(btrim(coalesce(p_first_name, ''))));
$$;

-- 4. Notas atadas a quien las escribió ---------------------------------------------------------
alter table public.patient_notes add column author_id uuid references auth.users (id) on delete cascade;

alter table public.patient_notes disable trigger trg_guard_patient_note;

update public.patient_notes n
set author_id = p.profile_id
from public.professionals p
where p.id = n.professional_id;

-- Las notas que ya existen (solo en la base de prueba) pasan a la clave nueva: se toma el nombre
-- del turno más reciente con ese contacto.
update public.patient_notes n
set patient_key = sub.new_key
from (
  select distinct on (n2.id)
    n2.id,
    public.patient_key(a.patient_whatsapp_country, a.patient_whatsapp, a.patient_email, a.patient_first_name) as new_key
  from public.patient_notes n2
  join public.appointments a
    on a.professional_id = n2.professional_id
   and public.patient_key(a.patient_whatsapp_country, a.patient_whatsapp, a.patient_email) = n2.patient_key
  order by n2.id, a.appointment_date desc, a.start_time desc
) sub
where n.id = sub.id;

delete from public.patient_notes where author_id is null;
alter table public.patient_notes alter column author_id set not null;
alter table public.patient_notes enable trigger trg_guard_patient_note;

drop index if exists patient_notes_professional_patient_idx;
create index patient_notes_author_patient_idx
  on public.patient_notes (professional_id, author_id, patient_key, created_at desc);

drop policy "patient_notes_select_own" on public.patient_notes;
drop policy "patient_notes_insert_own" on public.patient_notes;
drop policy "patient_notes_update_own" on public.patient_notes;
drop policy "patient_notes_delete_own" on public.patient_notes;

create policy "patient_notes_select_own" on public.patient_notes
  for select to authenticated
  using (author_id = auth.uid() and public.owns_professional(professional_id)
         and public.pro_feature_enabled('patients'));
create policy "patient_notes_insert_own" on public.patient_notes
  for insert to authenticated
  with check (author_id = auth.uid() and public.owns_professional(professional_id)
              and public.pro_feature_enabled('patients'));
create policy "patient_notes_update_own" on public.patient_notes
  for update to authenticated
  using (author_id = auth.uid() and public.owns_professional(professional_id)
         and public.pro_feature_enabled('patients'))
  with check (author_id = auth.uid() and public.owns_professional(professional_id)
              and public.pro_feature_enabled('patients'));
create policy "patient_notes_delete_own" on public.patient_notes
  for delete to authenticated
  using (author_id = auth.uid() and public.owns_professional(professional_id)
         and public.pro_feature_enabled('patients'));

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
    new.author_id := auth.uid();
    new.created_at := now();
  else
    new.professional_id := old.professional_id;
    new.patient_key := old.patient_key;
    new.author_id := old.author_id;
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

-- Mis pacientes y Mis ingresos con la clave nueva ---------------------------------------------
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
      public.patient_key(a.patient_whatsapp_country, a.patient_whatsapp, a.patient_email, a.patient_first_name) as k,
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
    min(ap.appointment_date) filter (where ap.status in ('realizado', 'reservado')),
    max(ap.appointment_date) filter (where ap.is_past and ap.status in ('realizado', 'reservado')),
    min(ap.appointment_date) filter (where not ap.is_past and ap.status = 'reservado'),
    (array_agg(ap.start_time order by ap.appointment_date, ap.start_time)
      filter (where not ap.is_past and ap.status = 'reservado'))[1],
    (array_agg(ap.modality order by ap.appointment_date desc, ap.start_time desc)
      filter (where ap.modality is not null and ap.status <> 'cancelado'))[1],
    (select count(*) from public.patient_notes n
      where n.professional_id = v_professional_id and n.author_id = auth.uid() and n.patient_key = ap.k)
  from ap
  group by ap.k
  order by max(ap.appointment_date) desc;
end;
$$;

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
      public.patient_key(a.patient_whatsapp_country, a.patient_whatsapp, a.patient_email, a.patient_first_name) as k
    from public.appointments a
    where a.professional_id = v_professional_id
  ),
  -- Paciente nuevo = primera sesión hecha o reservada (no cuentan ausencias ni cancelaciones).
  firsts as (
    select ap.k, min(ap.appointment_date) as first_date
    from ap
    where ap.status in ('realizado', 'reservado')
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

drop function public.patient_key(text, text, text);
