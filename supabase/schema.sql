-- =============================================================================
-- Schema del portfolio di Nikol Inozemtseva
-- Da eseguire UNA VOLTA nel pannello Supabase: SQL Editor > New query > incolla > Run.
-- Si puo' rieseguire senza danni (usa "if not exists" / "create or replace").
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1) Amministratore: un solo utente, riconosciuto dalla tabella "admins".
--    Nessuno puo' aggiungersi da solo: la riga si inserisce a mano (vedi README).
-- ---------------------------------------------------------------------------
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.admins enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

drop policy if exists "admins: ognuno vede solo se stesso" on public.admins;
create policy "admins: ognuno vede solo se stesso" on public.admins
  for select using (user_id = auth.uid());
-- Nessuna policy di insert/update/delete: dall'API nessuno puo' creare amministratori.

-- ---------------------------------------------------------------------------
-- 2) Lavori
-- ---------------------------------------------------------------------------
create table if not exists public.works (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('fotografia', 'cinema', 'grafica')),
  title_it text not null default '',
  title_en text not null default '',
  description_it text not null default '',
  description_en text not null default '',
  year integer check (year is null or (year >= 1900 and year <= 2100)),
  video_url text,
  cover_url text,
  published boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
-- per i database creati con una versione precedente: aggiunge la colonna del cestino
alter table public.works add column if not exists deleted_at timestamptz;
create index if not exists works_category_position_idx on public.works (category, position);

create table if not exists public.work_images (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.works (id) on delete cascade,
  url text not null,
  path text,
  size_bytes bigint,
  position integer not null default 0,
  width integer,
  height integer
);
create index if not exists work_images_work_idx on public.work_images (work_id, position);

-- Pagine "Chi sono" e "Contatti": una riga per chiave ('about', 'contacts').
create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
drop trigger if exists works_touch on public.works;
create trigger works_touch before update on public.works
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- 3) Regole RLS: il pubblico legge solo i lavori pubblicati; scrive solo l'admin.
-- ---------------------------------------------------------------------------
alter table public.works enable row level security;
alter table public.work_images enable row level security;
alter table public.site_settings enable row level security;

drop policy if exists "works: lettura pubblica dei pubblicati" on public.works;
create policy "works: lettura pubblica dei pubblicati" on public.works
  for select using ((published = true and deleted_at is null) or public.is_admin());

drop policy if exists "works: scrittura solo admin" on public.works;
create policy "works: scrittura solo admin" on public.works
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "work_images: lettura se il lavoro e' pubblicato" on public.work_images;
create policy "work_images: lettura se il lavoro e' pubblicato" on public.work_images
  for select using (
    public.is_admin()
    or exists (select 1 from public.works w where w.id = work_images.work_id and w.published = true and w.deleted_at is null)
  );

drop policy if exists "work_images: scrittura solo admin" on public.work_images;
create policy "work_images: scrittura solo admin" on public.work_images
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "site_settings: lettura pubblica" on public.site_settings;
create policy "site_settings: lettura pubblica" on public.site_settings
  for select using (true);

drop policy if exists "site_settings: scrittura solo admin" on public.site_settings;
create policy "site_settings: scrittura solo admin" on public.site_settings
  for all using (public.is_admin()) with check (public.is_admin());

-- Permessi di accesso alle tabelle tramite l'API (servono oltre alle regole RLS).
-- Il pubblico (anon) puo' solo leggere; chi ha fatto l'accesso (authenticated) puo' anche scrivere,
-- ma le regole RLS qui sopra consentono la scrittura solo all'admin.
grant usage on schema public to anon, authenticated;
grant select on public.works, public.work_images, public.site_settings to anon, authenticated;
grant insert, update, delete on public.works, public.work_images, public.site_settings to authenticated;
grant select on public.admins to authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-- Contenuti iniziali (segnaposto evidenti, modificabili da /admin)
insert into public.site_settings (key, value) values
  ('about', '{"photo_url": null, "photo_path": null, "photo_size": 0, "bio_it": "[Segnaposto] Scrivi qui la tua biografia.", "bio_en": "", "path": [], "software": []}'::jsonb),
  ('contacts', '{"email": "", "instagram": "", "video": ""}'::jsonb)
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- 4) Storage: bucket pubblico in lettura, scrittura solo admin
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('portfolio', 'portfolio', true)
on conflict (id) do update set public = true;

drop policy if exists "portfolio: lettura pubblica" on storage.objects;
create policy "portfolio: lettura pubblica" on storage.objects
  for select using (bucket_id = 'portfolio');

drop policy if exists "portfolio: upload solo admin" on storage.objects;
create policy "portfolio: upload solo admin" on storage.objects
  for insert with check (bucket_id = 'portfolio' and public.is_admin());

drop policy if exists "portfolio: modifica solo admin" on storage.objects;
create policy "portfolio: modifica solo admin" on storage.objects
  for update using (bucket_id = 'portfolio' and public.is_admin());

drop policy if exists "portfolio: eliminazione solo admin" on storage.objects;
create policy "portfolio: eliminazione solo admin" on storage.objects
  for delete using (bucket_id = 'portfolio' and public.is_admin());

-- ---------------------------------------------------------------------------
-- 5) DOPO aver creato l'utente in Authentication > Users, registralo come admin.
--    Sostituisci l'indirizzo email con quello vero ed esegui SOLO questa query:
--
--    insert into public.admins (user_id)
--    select id from auth.users where email = 'LA-TUA-EMAIL@esempio.it';
-- ---------------------------------------------------------------------------
