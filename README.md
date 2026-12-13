# CalApp

Appli mobile (iPhone et Android) de suivi des calories, connectée à Claude.

## Lancer l'appli sur ton téléphone

1. Installe **Expo Go** sur ton iPhone (App Store).
2. Crée un projet gratuit sur [supabase.com](https://supabase.com), puis dans **SQL Editor** exécute le fichier `supabase/migrations/001_profiles.sql`.
3. Copie `.env.example` en `.env` et colle l'URL et la clé « anon » du projet (Project Settings > API).
4. Sur un ordinateur : `npm install`, `npx expo install --fix`, puis `npx expo start`, et scanne le QR code avec l'appareil photo de l'iPhone.

## Avancement

- [x] Étape 1 : comptes séparés, profil, objectif calorique (Mifflin-St Jeor)
- [ ] Étape 2 : saisie des repas (texte, photo, audio)
- [ ] Étape 3 : recettes
- [ ] Étape 4 : installation via TestFlight et Android
