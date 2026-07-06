# Inscription Google (recommandée) + email

Kifpadel **recommande** la création de compte via **Google OAuth**, mais accepte aussi l’inscription **email / mot de passe**.

## Flux OAuth (gratuit, domaine Kifpadel)

L’app utilise un **OAuth Google direct** (sans passer par `*.supabase.co` dans l’écran Google) :

1. `www.kifpadel.tn` → Google (`Continuer avec Google`)
2. Google → `https://www.kifpadel.tn/api/oauth/google/callback`
3. Kifpadel échange le code, appelle `signInWithIdToken` Supabase, puis redirige vers onboarding / `next`

L’utilisateur voit **`www.kifpadel.tn`** sur l’écran Google (pas l’URL Supabase).

## Désactiver Google (temporaire)

1. Vercel : `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=false` (ou ne pas définir la variable).
2. Les pages connexion / inscription n’affichent plus le bouton Google — **e-mail + mot de passe** uniquement.

Pour réactiver : variables ci-dessous + `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true`.

## Côté produit

- Page **Créer un compte** : bouton Google en premier (badge « Recommandé »), puis formulaire email.
- Page **Connexion** : Google en premier, puis email / mot de passe.
- **WhatsApp OTP obligatoire** à l’onboarding pour tous les nouveaux comptes (anti-faux profils).
- Gates nouveaux comptes : paiement en ligne uniquement les premiers jours.

## Activer en production (Vercel)

1. **Environment Variables** (Production + Preview) :
   - `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true`
   - `GOOGLE_OAUTH_CLIENT_ID` = Client ID Google (même que Supabase → Providers → Google)
   - `GOOGLE_OAUTH_CLIENT_SECRET` = Client Secret Google (même valeur)
   - `NEXT_PUBLIC_SITE_URL=https://www.kifpadel.tn`
2. Redéployer après modification des variables.
3. Vérifier le bouton **Continuer avec Google** sur `/fr/auth/sign-in` et `/fr/auth/sign-up`.

## Google Cloud Console

1. [Google Cloud Console](https://console.cloud.google.com/) → **APIs & Services** → **Credentials** → client OAuth **Web**.
2. **Authorized redirect URIs** — ajouter **exactement** :
   - `https://www.kifpadel.tn/api/oauth/google/callback`
   - `http://localhost:3000/api/oauth/google/callback` (dev local)
3. **OAuth consent screen** : nom de l’app **Kifpadel**, logo, domaine `kifpadel.tn`.

L’ancienne URI Supabase (`https://<project>.supabase.co/auth/v1/callback`) n’est **plus nécessaire** pour Google si vous utilisez uniquement ce flux direct.

## Configuration Supabase

1. **Authentication → Providers → Google** : activé avec le **même** Client ID / Secret.
2. **URL Configuration → Redirect URLs** : `https://www.kifpadel.tn/**`
3. **Site URL** : `https://www.kifpadel.tn`

`signInWithIdToken` valide le JWT Google côté Supabase — le provider Google doit rester activé.

### Erreur 400 `redirect_uri_mismatch` (Google)

L’URI de redirection Google doit être celle de Kifpadel, pas Supabase :

`https://www.kifpadel.tn/api/oauth/google/callback`

### Erreur `auth_config_error` au clic Google

Vérifier sur Vercel : `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true`.

### Erreur `callback_failed` après Google

1. Client ID / Secret identiques dans Vercel et Supabase → Providers → Google
2. Provider Google activé dans Supabase
3. Logs Vercel : `[google/callback] signInWithIdToken`

## Combinaison avec WhatsApp OTP

Flux : **Google ou email** → onboarding → **vérification WhatsApp** → réservation.
