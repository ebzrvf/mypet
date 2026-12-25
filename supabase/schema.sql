-- MyPet Uzbekistan — PostgreSQL Schema (Telegram Auth + Future Email/Google Ready)
-- Run in Supabase Dashboard -> SQL Editor -> New Query -> Run

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  telegram_id bigint unique,
  email text unique,
  first_name text default '',
  last_name text default '',
  username text default '',
  photo_url text default '',
  lang text not null default 'uz' check (lang in ('uz', 'ru', 'en')),
  theme text not null default 'light' check (theme in ('light', 'dark')),
  updated_at timestamptz not null default now()
);

create table if not exists public.houses (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null,
  type text not null default 'yard',
  region_id text not null default 'tashkent_city',
  district text default '',
  mahalla text default '',
  phone text default '',
  notes text default '',
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.animals (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  house_id text not null references public.houses(id) on delete cascade,
  species text not null default 'dog',
  category text not null default 'pet',
  name text not null,
  total_count integer not null default 1 check (total_count >= 1),
  vaccinated_count integer not null default 0 check (vaccinated_count >= 0),
  vaccines text[] not null default '{}',
  tag_or_passport text default '',
  last_vaccine_date text default '',
  next_vaccine_date text default '',
  sterilized boolean not null default false,
  vet_name text default '',
  notes text default '',
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists idx_profiles_telegram_id on public.profiles(telegram_id);
create index if not exists idx_houses_user_updated on public.houses(user_id, updated_at);
create index if not exists idx_animals_user_updated on public.animals(user_id, updated_at);
create index if not exists idx_animals_house_id on public.animals(house_id);

alter table public.profiles enable row level security;
alter table public.houses enable row level security;
alter table public.animals enable row level security;

drop policy if exists "Own profile" on public.profiles;
create policy "Own profile" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "Own houses" on public.houses;
create policy "Own houses" on public.houses
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Own animals" on public.animals;
create policy "Own animals" on public.animals
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
