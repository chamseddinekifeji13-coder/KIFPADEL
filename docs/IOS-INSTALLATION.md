# Installation iPhone/iPad : guide utilisateur

## Ce qui change

- Bouton « Installer sur iPhone / iPad » sur iOS, sans suggérer un téléchargement automatique.
- Même guide partagé entre panneau de l’accueil/dashboard/profil et bannière fermable.
- Aide iPhone/iPad accessible aussi depuis les autres appareils, pour consulter les étapes
  sans devoir disposer de Safari iOS (utile pour l’assistance).
- Trois étapes numérotées et illustrées par icônes, FR/EN : Partager (éventuellement via Plus),
  Sur l’écran d’accueil, Ouvrir comme app web si proposé puis Ajouter.
- Instructions si l’action manque (« Modifier les actions », si proposé). Les intitulés et
  emplacements varient suivant version/disposition de Safari : pas de promesse de bouton fixe en bas.
- Aide pour les navigateurs intégrés, notamment Facebook/Instagram/WhatsApp lorsque leur
  user-agent permet de les reconnaître. Sinon aide générique toujours présente : ouvrir Safari
  ou y coller l’adresse. Détection indicative, pas garantie universelle.
- Copier l’adresse : uniquement l’origine courante + /fr ou /en. Aucun chemin privé, paramètre,
  token d’authentification, invitation ou lien de partage Vercel copié. Repli par sélection
  manuelle si l’API presse-papiers est refusée. Conserve la preview sur son origine, sans envoyer
  les testeurs vers la production ni conférer un accès aux previews protégées.
- Mention explicite de reconnexion éventuellement nécessaire dans Safari ou l’app installée.
- Dialogue natif accessible (titre, focus modal, fermeture Échap, boutons explicites), fond clair
  à texte sombre, défilement interne sur petit écran. Aucun changement du dialogue global des
  autres fonctionnalités.
- Panneau masqué en mode standalone, suivi des changements de display-mode et appinstalled.
  Bannière iOS élargie aux navigateurs iOS autres que Safari et masquée en standalone ; fermeture
  7 jours inchangée. Aucune demande de notification push.
- Le prompt natif Android/Windows existant est conservé, ainsi que ses instructions de repli.

## Source des instructions

Apple : https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios

Cette source décrit Safari sur iPhone : Partager, Ajouter à l’écran d’accueil, éventuellement
Modifier les actions, activer Open as Web App puis Ajouter. Les variantes iPad et les menus
des navigateurs intégrés doivent être confirmés sur de vrais appareils. Le texte emploie des
instructions conditionnelles pour ne pas affirmer une présence universelle de ces commandes.

## Vérifications

- Tests de détection Safari/autres navigateurs/embedded, iPadOS avec user-agent bureau,
  standalone moderne et iOS historique ; liens copiés sans données privées ; libellés FR/EN
  complets et détection des prompts natifs conservée.
- Preview : ouvrir le guide via le bouton secondaire sur bureau/mobile simulé ; vérifier
  lisibilité, défilement, fermeture et texte anglais.
- Validation réelle requise avant affirmation d’installation iOS fonctionnelle : iPhone Safari
  et iPad, lien depuis WhatsApp/Facebook, refus du presse-papiers, installation puis lancement
  depuis l’écran d’accueil. Vérifier reconnexion et absence de panneau en mode installé.

Aucune migration, nouvelle dépendance, modification de session ou déploiement de production.
