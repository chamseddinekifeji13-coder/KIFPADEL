# PWA Kifpadel — livraison technique

Documentation de référence pour l’installabilité PWA, le service worker et les limites iOS.

## Fichiers clés

| Fichier | Rôle |
|---------|------|
| `src/app/manifest.ts` | Manifest Web App (servi à `/manifest.webmanifest`) |
| `src/app/apple-icon.png` | Icône Apple Touch (générée) |
| `public/icons/*.png` | Icônes 192, 512, apple-touch |
| `public/sw.js` | Service worker v14 |
| `public/offline.html` | Fallback hors ligne (pages non sensibles) |
| `public/pwa-boot.html` | Écran de chargement si réseau lent (accueil) |
| `src/modules/pwa/register-sw.tsx` | Enregistrement SW |
| `src/modules/pwa/session-guard.tsx` | Refresh session au retour foreground (iOS/PWA) |
| `src/modules/pwa/update-notifier.tsx` | Bandeau mise à jour SW |
| `src/modules/pwa/push-readiness.ts` | Stub Web Push (futur) |
| `src/components/features/pwa/pwa-install-banner.tsx` | Bannière installation iPhone Safari |
| `scripts/generate-pwa-icons.mjs` | Génération PNG/ICO depuis `public/icons/source.jpg` |

## Manifest

- `display: standalone`
- `start_url: /fr`, `scope: /`
- Icônes 180, 192, 512 (+ maskable 512)
- `theme_color: #0284C7`, `background_color: #F4F7FB`

Régénérer les icônes après modification de `public/icons/source.jpg` :

```bash
npm run icons:generate
```

## Service worker — stratégie de cache

**Cache-first** (assets statiques uniquement) :

- `/_next/static/*`
- `/icons/*`, `/manifest.webmanifest`, `/offline.html`, `/pwa-boot.html`

**Network-first** (navigation) :

- `/fr`, `/en` : HTML SSR jamais mis en cache ; boot statique si timeout 8s
- Autres pages « safe » : réseau puis `offline.html` si échec

**Jamais intercepté** (online-first) :

- `/api/*`
- Segments : `auth`, `messages`, `profile`, `onboarding`, `admin`, `club`, `book`, `bookings`, `wallet`, `matches`, `invite`
- Requêtes RSC (`_rsc`, `_nextDataReq`)

**iOS Safari (onglet)** : SW désactivé (évite conflits navigation). **PWA installée** : SW actif.

## Installation iPhone

- Bannière contextuelle (`PwaInstallBanner`) : iOS Safari uniquement, pas standalone, dismiss 7 jours
- Panneaux existants sur accueil / dashboard / profil (`PwaInstallPanel`)
- Étapes : Partager → Sur l’écran d’accueil → Ajouter

## Web Push (préparation)

Module `push-readiness.ts` — non branché en prod.

Prérequis iOS 16.4+ :

1. PWA installée (standalone)
2. HTTPS
3. Service worker actif
4. Permission après geste utilisateur
5. `NEXT_PUBLIC_WEB_PUSH_VAPID_PUBLIC_KEY` + backend subscription

## Limites iOS connues

- Pas de prompt `beforeinstallprompt` — UX manuelle obligatoire
- Web Push uniquement en PWA installée (pas Safari onglet)
- SW inactif en Safari onglet (choix volontaire)
- Pas d’offline booking : disponibilités et paiements toujours online
- Mise à jour SW : bandeau « Actualiser » après déploiement

## Tests manuels iPhone

1. **Safari** : ouvrir `https://www.kifpadel.tn/fr`
2. **Bannière** : vérifier apparition après ~2,5s (Safari, pas installé)
3. **Installation** : Partager → Sur l’écran d’accueil
4. **Standalone** : lancer depuis l’icône, barre Safari absente
5. **Login** : Google / email, fermer app, rouvrir → session OK
6. **Navigation** : accueil, réserver, profil, club
7. **Réservation** : choix créneau + paiement (réseau requis)
8. **Hors ligne** : mode avion sur page profil → message clair ; pas de fausses dispos sur `/book`
9. **Update** : après déploiement SW, bandeau mise à jour + reload
10. **Safe area** : notch / barre home — nav flottante et sheets réservation

## QA locale

```bash
npm run icons:generate
npm run typecheck
npm run lint
npm run build
```

Le SW est ignoré sur `localhost` — tester en preview prod ou sur Vercel.
