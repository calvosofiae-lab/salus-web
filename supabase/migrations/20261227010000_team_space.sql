-- Espacio del equipo (/admin/equipo): temas con adjuntos, respuesta de cada integrante y
-- anotaciones. Es interno: todo está limitado a admins. No reutiliza portal_posts porque esa
-- tabla la leen también las profesionales.

-- Nombre visible de cada integrante. profiles solo deja leer la fila propia, así que se expone lo
-- mínimo (id y nombre) con una función que no devuelve nada a quien no es admin.
create function public.get_team_members()
returns table (id uuid, name text)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, coalesce(nullif(trim(p.full_name), ''), split_part(u.email, '@', 1))
  from public.profiles p
  join auth.users u on u.id = p.id
  where p.role = 'admin' and public.is_admin()
  order by 2;
$$;
revoke execute on function public.get_team_members() from public, anon;
grant execute on function public.get_team_members() to authenticated;

-- Temas ----------------------------------------------------------------------------------------
create table public.team_topics (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 140),
  body text not null default '' check (char_length(body) <= 6000),
  -- Opciones entre las que hay que elegir. Vacío = las tres de siempre (me gusta / cambiaría / no).
  options text[] not null default '{}' check (cardinality(options) <> 1 and cardinality(options) <= 5),
  status text not null default 'revisar'
    check (status in ('revisar', 'aprobado', 'desarrollo', 'publicado', 'descartado')),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  status_changed_at timestamptz not null default now()
);
create index team_topics_created_idx on public.team_topics (created_at desc);

-- Una respuesta por integrante y tema; se puede cambiar.
create table public.team_responses (
  topic_id uuid not null references public.team_topics (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  answer text not null check (char_length(answer) between 1 and 80),
  updated_at timestamptz not null default now(),
  primary key (topic_id, user_id)
);

create table public.team_comments (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.team_topics (id) on delete cascade,
  author_id uuid default auth.uid() references public.profiles (id) on delete set null,
  body text not null check (char_length(trim(body)) between 1 and 3000),
  created_at timestamptz not null default now()
);
create index team_comments_topic_idx on public.team_comments (topic_id, created_at);

-- Adjuntos de un tema o de una anotación: un link o un archivo del bucket privado.
create table public.team_attachments (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.team_topics (id) on delete cascade,
  comment_id uuid references public.team_comments (id) on delete cascade,
  label text not null check (char_length(label) between 1 and 200),
  url text check (url ~* '^https?://' and char_length(url) <= 2000),
  file_path text unique,
  mime_type text,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check ((url is null) <> (file_path is null))
);
create index team_attachments_topic_idx on public.team_attachments (topic_id);
create index team_attachments_comment_idx on public.team_attachments (comment_id);

alter table public.team_topics enable row level security;
alter table public.team_responses enable row level security;
alter table public.team_comments enable row level security;
alter table public.team_attachments enable row level security;

revoke all on public.team_topics, public.team_responses, public.team_comments, public.team_attachments
  from anon, authenticated;
grant select, insert, delete, update (title, body, status) on public.team_topics to authenticated;
grant select, insert, delete, update (topic_id, user_id, answer) on public.team_responses to authenticated;
grant select, insert, delete on public.team_comments, public.team_attachments to authenticated;

-- Todo el equipo lee todo; cada integrante escribe con su nombre y borra solo lo suyo.
create policy "team_topics_select" on public.team_topics
  for select to authenticated using (public.is_admin());
create policy "team_topics_insert" on public.team_topics
  for insert to authenticated with check (public.is_admin() and created_by = auth.uid());
create policy "team_topics_update" on public.team_topics
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "team_topics_delete" on public.team_topics
  for delete to authenticated using (public.is_admin() and created_by = auth.uid());

create policy "team_responses_select" on public.team_responses
  for select to authenticated using (public.is_admin());
create policy "team_responses_insert" on public.team_responses
  for insert to authenticated with check (public.is_admin() and user_id = auth.uid());
create policy "team_responses_update" on public.team_responses
  for update to authenticated using (public.is_admin() and user_id = auth.uid())
  with check (public.is_admin() and user_id = auth.uid());
create policy "team_responses_delete" on public.team_responses
  for delete to authenticated using (public.is_admin() and user_id = auth.uid());

create policy "team_comments_select" on public.team_comments
  for select to authenticated using (public.is_admin());
create policy "team_comments_insert" on public.team_comments
  for insert to authenticated with check (public.is_admin() and author_id = auth.uid());
create policy "team_comments_delete" on public.team_comments
  for delete to authenticated using (public.is_admin() and author_id = auth.uid());

create policy "team_attachments_select" on public.team_attachments
  for select to authenticated using (public.is_admin());
create policy "team_attachments_insert" on public.team_attachments
  for insert to authenticated with check (public.is_admin() and created_by = auth.uid());
create policy "team_attachments_delete" on public.team_attachments
  for delete to authenticated using (public.is_admin() and created_by = auth.uid());

-- El estado lo mueve cualquiera del equipo; el título y el texto, solo quien creó el tema.
create function public.guard_team_topic()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if auth.uid() is not null and old.created_by is distinct from auth.uid()
     and (new.title <> old.title or new.body <> old.body) then
    raise exception 'Solo quien creó el tema puede editar el texto.';
  end if;
  new.updated_at := now();
  if new.status <> old.status then
    new.status_changed_at := now();
  end if;
  return new;
end;
$$;
create trigger trg_guard_team_topic
  before update on public.team_topics
  for each row execute function public.guard_team_topic();

create function public.touch_team_response()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger trg_touch_team_response
  before update on public.team_responses
  for each row execute function public.touch_team_response();

-- Archivos: bucket privado, solo imágenes y PDF de hasta 15 MB. Se abren con links temporales.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('team-files', 'team-files', false, 15728640,
        array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf']);

create policy "team_files_select" on storage.objects
  for select to authenticated using (bucket_id = 'team-files' and public.is_admin());
create policy "team_files_insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'team-files' and public.is_admin());
create policy "team_files_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'team-files' and public.is_admin() and owner_id = auth.uid()::text);
