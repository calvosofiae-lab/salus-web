-- Portal de novedades para profesionales (/novedades): avisos, novedades y próximos desarrollos
-- que publican Sofi y Cele desde el panel, y comentarios que dejan las profesionales.

-- Publicaciones -------------------------------------------------------------------------------
create table public.portal_posts (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('aviso', 'novedad', 'proximo')),
  title text not null check (char_length(title) between 1 and 140),
  body text not null check (char_length(body) between 1 and 4000),
  pinned boolean not null default false,
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index portal_posts_published_idx on public.portal_posts (published_at desc);

alter table public.portal_posts enable row level security;

-- Cualquier usuario con sesión (profesional o admin) ve lo ya publicado; los admins ven también
-- lo programado para más adelante.
create policy "portal_posts_select" on public.portal_posts
  for select to authenticated
  using (published_at <= now() or public.is_admin());
create policy "portal_posts_insert_admin" on public.portal_posts
  for insert to authenticated with check (public.is_admin());
create policy "portal_posts_update_admin" on public.portal_posts
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "portal_posts_delete_admin" on public.portal_posts
  for delete to authenticated using (public.is_admin());

-- Comentarios de profesionales -----------------------------------------------------------------
create table public.professional_feedback (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals (id) on delete cascade,
  kind text not null check (kind in ('mejora', 'problema', 'comentario')),
  message text not null check (char_length(message) between 1 and 2000),
  status text not null default 'nuevo' check (status in ('nuevo', 'visto', 'hecho')),
  admin_reply text check (char_length(admin_reply) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index professional_feedback_created_idx on public.professional_feedback (created_at desc);
create index professional_feedback_professional_idx on public.professional_feedback (professional_id);

alter table public.professional_feedback enable row level security;

-- Cada profesional ve y manda solo lo suyo; los admins ven todo y son los únicos que cambian el
-- estado o responden.
create policy "professional_feedback_select" on public.professional_feedback
  for select to authenticated
  using (public.owns_professional(professional_id) or public.is_admin());
create policy "professional_feedback_insert_own" on public.professional_feedback
  for insert to authenticated
  with check (
    public.owns_professional(professional_id)
    and status = 'nuevo'
    and admin_reply is null
  );
create policy "professional_feedback_update_admin" on public.professional_feedback
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "professional_feedback_delete_admin" on public.professional_feedback
  for delete to authenticated using (public.is_admin());

-- Tope: hasta 10 comentarios por profesional por día (frena un envío repetido por error).
create or replace function public.limit_professional_feedback()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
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

create trigger trg_limit_professional_feedback
  before insert on public.professional_feedback
  for each row execute function public.limit_professional_feedback();

-- Contenido inicial (Sofi y Cele lo pueden editar o borrar desde el panel) --------------------
insert into public.portal_posts (kind, title, body, pinned, published_at) values
('aviso', 'Marcá la modalidad de tus franjas',
 'En Agenda → Horario semanal ahora cada franja dice si atendés virtual, presencial o las dos. Así lo ven los pacientes al reservar y pueden elegir. Revisalo apenas puedas: hasta que lo cambies, cada franja toma la modalidad de tu perfil.',
 true, now()),
('novedad', 'La web de SALUS tiene diseño nuevo',
 'Renovamos toda la web: portada, buscador con más filtros, tarjetas con tus próximos turnos y una ficha propia para cada profesional con la reserva en pasos. Tu link de siempre sigue funcionando.',
 false, now() - interval '1 minute'),
('novedad', 'Turnos virtuales o presenciales',
 'Cada paciente elige si quiere la sesión virtual o presencial al reservar, y en tu agenda vas a ver cómo reservó cada turno. También lo dice el mail de confirmación.',
 false, now() - interval '2 minutes'),
('novedad', 'Tus próximos turnos, a la vista',
 'En el listado de la web cada tarjeta muestra tus próximos horarios libres, y hay una vista nueva, "Turnos disponibles", con los horarios de toda la red. Cuanto más completa esté tu agenda, más te encuentran.',
 false, now() - interval '3 minutes'),
('novedad', 'Etiqueta "Nueva en Salus"',
 'Las profesionales que se suman a la red aparecen con la etiqueta "Nueva en Salus" durante su primer mes, para que los pacientes las conozcan.',
 false, now() - interval '4 minutes'),
('proximo', 'Mails de recupero de contraseña más confiables',
 'Estamos cambiando el servicio que manda los mails de "Olvidé mi contraseña" para que lleguen siempre y rápido.',
 false, now() - interval '5 minutes'),
('proximo', 'Contanos qué te gustaría',
 'Este espacio es para vos: abajo de todo podés dejarnos mejoras, problemas o comentarios. Los leemos todos y te respondemos acá.',
 false, now() - interval '6 minutes');
