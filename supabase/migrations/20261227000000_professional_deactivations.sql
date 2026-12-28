-- Reporte "Bajas del mes": registra la fecha en que cada profesional se da de baja.
--
-- Hasta acá la baja solo ponía is_active = false, sin fecha. El registro lo hace un trigger para
-- que quede sin importar desde dónde se cambie. Las profesionales que ya estaban inactivas se
-- cargan sin fecha: el equipo la puede completar desde Reportes.

create table public.professional_deactivations (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid references public.professionals (id) on delete set null,
  -- Copia del nombre: el reporte de un mes no cambia aunque después se borre la ficha.
  professional_name text not null,
  -- null = estaba inactiva desde antes de que existiera este registro.
  deactivated_on date,
  reactivated_on date,
  created_at timestamptz not null default now()
);
create index professional_deactivations_date_idx on public.professional_deactivations (deactivated_on);
create index professional_deactivations_professional_idx on public.professional_deactivations (professional_id);

alter table public.professional_deactivations enable row level security;

-- Solo el equipo lo ve, y lo único que puede cambiar es la fecha de la baja. Las filas las
-- escribe el trigger.
revoke all on public.professional_deactivations from anon, authenticated;
grant select, update (deactivated_on) on public.professional_deactivations to authenticated;

create policy "professional_deactivations_select_admin" on public.professional_deactivations
  for select to authenticated using (public.is_admin());
create policy "professional_deactivations_update_admin" on public.professional_deactivations
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

create function public.track_professional_deactivation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today date := public.argentina_now()::date;
begin
  if old.is_active and not new.is_active then
    insert into public.professional_deactivations (professional_id, professional_name, deactivated_on)
    values (new.id, new.full_name, v_today);
  elsif new.is_active and not old.is_active then
    -- Reactivada el mismo día en que se la dio de baja: fue un error, no cuenta como baja.
    delete from public.professional_deactivations
    where professional_id = new.id and reactivated_on is null
      and deactivated_on = v_today
      and (created_at at time zone 'America/Argentina/Buenos_Aires')::date = v_today;
    update public.professional_deactivations
    set reactivated_on = v_today
    where professional_id = new.id and reactivated_on is null;
  end if;
  return null;
end;
$$;
revoke execute on function public.track_professional_deactivation() from public, anon, authenticated;

create trigger trg_track_professional_deactivation
  after update of is_active on public.professionals
  for each row when (old.is_active is distinct from new.is_active)
  execute function public.track_professional_deactivation();

insert into public.professional_deactivations (professional_id, professional_name)
select id, full_name from public.professionals where not is_active;
