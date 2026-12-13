-- Appliquée sur le projet Supabase CALAPP le 2026-12-13 (après 001_profiles.sql).
-- rls_auto_enable est la fonction de l'event trigger "ensure_rls" : personne n'a besoin de l'appeler via l'API.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

-- Politiques réservées aux comptes connectés, auth.uid() évalué une seule fois par requête.
drop policy "profil: lecture par son propriétaire" on public.profiles;
drop policy "profil: création par son propriétaire" on public.profiles;
drop policy "profil: modification par son propriétaire" on public.profiles;

create policy "profil: lecture par son propriétaire" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "profil: création par son propriétaire" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);
create policy "profil: modification par son propriétaire" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
