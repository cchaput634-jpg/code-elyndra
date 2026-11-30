-- Schema for Elyndra app on Supabase.
-- Paste this whole file into the SQL Editor of your Supabase project and Run.
-- It creates: folders, documents, presets, instances, assets.
-- RLS is enabled with "shared space" policies: anon can read and write.
-- The binary files (documents + asset images) go in the "elyndra" bucket.

-- ========================
-- Tables
-- ========================

create table if not exists public.folders (
  id text primary key,
  name text not null,
  parent_id text references public.folders(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.documents (
  id text primary key,
  folder_id text references public.folders(id) on delete cascade,
  name text not null,
  mime text,
  size bigint default 0,
  storage_path text,
  created_at timestamptz not null default now()
);

create table if not exists public.presets (
  id text primary key,
  name text not null,
  doc jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.instances (
  id text primary key,
  preset_id text,
  preset_name text,
  name text not null,
  values jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.assets (
  id text primary key,
  name text not null,
  category text default 'autre',
  storage_path text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.notes (
  id text primary key,
  content text default '',
  color text default 'yellow',
  x integer default 100,
  y integer default 100,
  w integer default 220,
  h integer default 200,
  rotation real default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ========================
-- RLS (shared space: anon can read and write)
-- ========================

alter table public.folders enable row level security;
alter table public.documents enable row level security;
alter table public.presets enable row level security;
alter table public.instances enable row level security;
alter table public.assets enable row level security;
alter table public.notes enable row level security;

drop policy if exists "folders_all" on public.folders;
create policy "folders_all" on public.folders for all using (true) with check (true);

drop policy if exists "documents_all" on public.documents;
create policy "documents_all" on public.documents for all using (true) with check (true);

drop policy if exists "presets_all" on public.presets;
create policy "presets_all" on public.presets for all using (true) with check (true);

drop policy if exists "instances_all" on public.instances;
create policy "instances_all" on public.instances for all using (true) with check (true);

drop policy if exists "assets_all" on public.assets;
create policy "assets_all" on public.assets for all using (true) with check (true);

drop policy if exists "notes_all" on public.notes;
create policy "notes_all" on public.notes for all using (true) with check (true);

-- Grants to the anon role (required on top of RLS policies)
grant usage on schema public to anon;
grant select, insert, update, delete on public.folders to anon;
grant select, insert, update, delete on public.documents to anon;
grant select, insert, update, delete on public.presets to anon;
grant select, insert, update, delete on public.instances to anon;
grant select, insert, update, delete on public.assets to anon;
grant select, insert, update, delete on public.notes to anon;

-- ========================
-- Storage bucket
-- ========================

insert into storage.buckets (id, name, public)
values ('elyndra', 'elyndra', true)
on conflict (id) do nothing;

-- Policies for the storage bucket (anon can read/write/delete inside it)
drop policy if exists "elyndra_read" on storage.objects;
create policy "elyndra_read" on storage.objects for select
  using (bucket_id = 'elyndra');

drop policy if exists "elyndra_insert" on storage.objects;
create policy "elyndra_insert" on storage.objects for insert
  with check (bucket_id = 'elyndra');

drop policy if exists "elyndra_update" on storage.objects;
create policy "elyndra_update" on storage.objects for update
  using (bucket_id = 'elyndra');

drop policy if exists "elyndra_delete" on storage.objects;
create policy "elyndra_delete" on storage.objects for delete
  using (bucket_id = 'elyndra');
