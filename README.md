# CalApp

Appli mobile (iPhone et Android) de suivi des calories, connectée à Claude.

## Lancer l'appli sur ton téléphone

1. Installe **Expo Go** sur ton iPhone (App Store).
2. La base Supabase est déjà créée (projet CALAPP, offre gratuite) avec les migrations de `supabase/migrations/`.
3. Copie `.env.example` en `.env` (les valeurs sont déjà remplies).
4. Sur un ordinateur : `npm install`, `npx expo install --fix`, puis `npx expo start`, et scanne le QR code avec l'appareil photo de l'iPhone.

## Avancement

- [x] Étape 1 : comptes séparés, profil, objectif calorique (Mifflin-St Jeor)
- [x] Étape 2 : saisie des repas (texte, photo, dictée vocale)
- [x] Étape 3 : recettes
- [ ] Étape 4 : installation via TestFlight et Android
