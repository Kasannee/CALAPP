-- Recettes sauvegardées, ingrédients stockés en JSON (nom, grammes, kcal, macros).
create table if not exists public.recipes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  servings int not null default 1 check (servings between 1 and 50),
  ingredients jsonb not null default '[]'::jsonb check (jsonb_typeof(ingredients) = 'array'),
  notes text check (notes is null or char_length(notes) <= 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists recipes_user on public.recipes (user_id, name);
alter table public.recipes enable row level security;
create policy "recettes: lecture par son propriétaire" on public.recipes
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "recettes: ajout par son propriétaire" on public.recipes
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "recettes: modification par son propriétaire" on public.recipes
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "recettes: suppression par son propriétaire" on public.recipes
  for delete to authenticated using ((select auth.uid()) = user_id);
