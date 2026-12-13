-- Un profil par compte. Chaque membre de la famille a son propre compte
-- et ne voit que ses propres données (Row Level Security).
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  sex text not null check (sex in ('female', 'male')),
  birth_year int not null check (birth_year between 1900 and 2100),
  height_cm numeric not null check (height_cm between 50 and 260),
  weight_kg numeric not null check (weight_kg between 20 and 400),
  activity text not null check (activity in ('sedentary','light','moderate','active','very_active')),
  goal text not null check (goal in ('lose','maintain','gain')),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profil: lecture par son propriétaire" on public.profiles
  for select using (auth.uid() = id);
create policy "profil: création par son propriétaire" on public.profiles
  for insert with check (auth.uid() = id);
create policy "profil: modification par son propriétaire" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);
