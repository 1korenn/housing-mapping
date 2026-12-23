-- ============================================================================
-- HOUSE THEMATIC POINT MAP — SUPABASE SCHEMA, RLS & STORAGE
-- Safe to re-run (idempotent)
-- ============================================================================

-- 1. ADMINS TABLE (managed only via Supabase Dashboard / SQL Editor)
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  created_at timestamptz not null default now()
);

alter table public.admins enable row level security;
revoke all on public.admins from anon;
grant select on public.admins to authenticated;

drop policy if exists "Users can read own admin status" on public.admins;
create policy "Users can read own admin status"
  on public.admins
  for select
  to authenticated
  using (user_id = auth.uid());

-- Helper function to check admin membership without recursive RLS errors
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admins
    where user_id = auth.uid()
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- Updated-at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 2. PUBLIC HOUSES TABLE (publicly readable fields only)
create table if not exists public.houses (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 140),
  address text not null check (char_length(trim(address)) between 1 and 260),
  category text not null check (
    category in ('Bungalow', 'Two-Storey', 'Ancestral', 'Apartment')
  ),
  residents_count integer not null default 1 check (residents_count between 0 and 200),
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  photo_path text check (
    photo_path is null
    or (char_length(photo_path) <= 500 and photo_path not like '%..%' and photo_path not like 'http%')
  ),
  public_notes text check (public_notes is null or char_length(public_notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_houses_category on public.houses (category);
create index if not exists idx_houses_coords on public.houses (latitude, longitude);
create index if not exists idx_houses_name on public.houses (lower(name));

drop trigger if exists trg_houses_updated_at on public.houses;
create trigger trg_houses_updated_at
  before update on public.houses
  for each row execute function public.set_updated_at();

alter table public.houses enable row level security;

drop policy if exists "Public can read houses" on public.houses;
create policy "Public can read houses"
  on public.houses
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Admins can insert houses" on public.houses;
create policy "Admins can insert houses"
  on public.houses
  for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Admins can update houses" on public.houses;
create policy "Admins can update houses"
  on public.houses
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete houses" on public.houses;
create policy "Admins can delete houses"
  on public.houses
  for delete
  to authenticated
  using (public.is_admin());

-- 3. PRIVATE ADMIN-ONLY TABLE (never exposed to public/anon)
create table if not exists public.house_private_details (
  house_id uuid primary key references public.houses(id) on delete cascade,
  owner_full_name text check (owner_full_name is null or char_length(owner_full_name) <= 160),
  contact_number text check (contact_number is null or char_length(contact_number) <= 60),
  internal_notes text check (internal_notes is null or char_length(internal_notes) <= 2000),
  verified_at timestamptz,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_house_private_updated_at on public.house_private_details;
create trigger trg_house_private_updated_at
  before update on public.house_private_details
  for each row execute function public.set_updated_at();

alter table public.house_private_details enable row level security;
revoke all on public.house_private_details from anon;

drop policy if exists "Admins can read private house details" on public.house_private_details;
create policy "Admins can read private house details"
  on public.house_private_details
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admins can insert private house details" on public.house_private_details;
create policy "Admins can insert private house details"
  on public.house_private_details
  for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Admins can update private house details" on public.house_private_details;
create policy "Admins can update private house details"
  on public.house_private_details
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete private house details" on public.house_private_details;
create policy "Admins can delete private house details"
  on public.house_private_details
  for delete
  to authenticated
  using (public.is_admin());

-- 4. STORAGE BUCKET FOR COMPRESSED HOUSE PHOTOS
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'house-photos',
  'house-photos',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = true,
  file_size_limit = 2097152,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "Public can view house photos" on storage.objects;
create policy "Public can view house photos"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'house-photos');

drop policy if exists "Admins can upload house photos" on storage.objects;
create policy "Admins can upload house photos"
  on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'house-photos' and public.is_admin());

drop policy if exists "Admins can update house photos" on storage.objects;
create policy "Admins can update house photos"
  on storage.objects
  for update
  to authenticated
  using (bucket_id = 'house-photos' and public.is_admin())
  with check (bucket_id = 'house-photos' and public.is_admin());

drop policy if exists "Admins can delete house photos" on storage.objects;
create policy "Admins can delete house photos"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'house-photos' and public.is_admin());

-- 5. HOUSE PHOTO ALBUMS (showcase gallery per house)
create table if not exists public.house_photos (
  id uuid primary key default gen_random_uuid(),
  house_id uuid not null references public.houses(id) on delete cascade,
  photo_path text not null check (
    char_length(photo_path) between 1 and 500
    and photo_path not like '%..%'
    and photo_path not like 'http%'
  ),
  caption text check (caption is null or char_length(caption) <= 180),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_house_photos_house_id
  on public.house_photos (house_id, sort_order, created_at);

alter table public.house_photos enable row level security;

drop policy if exists "Public can read house album photos" on public.house_photos;
create policy "Public can read house album photos"
  on public.house_photos
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Admins can insert house album photos" on public.house_photos;
create policy "Admins can insert house album photos"
  on public.house_photos
  for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Admins can update house album photos" on public.house_photos;
create policy "Admins can update house album photos"
  on public.house_photos
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete house album photos" on public.house_photos;
create policy "Admins can delete house album photos"
  on public.house_photos
  for delete
  to authenticated
  using (public.is_admin());

