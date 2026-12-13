-- Journal des repas : une ligne par aliment consommé.
create table if not exists public.meal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  eaten_on date not null default current_date,
  meal text not null check (meal in ('breakfast','lunch','dinner','snack')),
  name text not null check (char_length(name) between 1 and 200),
  grams numeric check (grams is null or grams between 0 and 5000),
  kcal numeric not null check (kcal between 0 and 10000),
  protein_g numeric not null default 0 check (protein_g >= 0),
  carbs_g numeric not null default 0 check (carbs_g >= 0),
  fat_g numeric not null default 0 check (fat_g >= 0),
  source text not null check (source in ('text','photo','voice','recipe')),
  created_at timestamptz not null default now()
);

create index if not exists meal_entries_user_day on public.meal_entries (user_id, eaten_on);

alter table public.meal_entries enable row level security;

create policy "repas: lecture par son propriétaire" on public.meal_entries
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "repas: ajout par son propriétaire" on public.meal_entries
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "repas: modification par son propriétaire" on public.meal_entries
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "repas: suppression par son propriétaire" on public.meal_entries
  for delete to authenticated using ((select auth.uid()) = user_id);
