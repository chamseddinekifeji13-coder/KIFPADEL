# Mise à jour de l’application et rubriques du profil

## Deux actions différentes

- **Profil → Vérifier les mises à jour** : interroge un identifiant public du build,
  sans cache. En cas de différence, affiche « Nouvelle version disponible » et un bouton
  d’actualisation. Contrôle automatique au chargement, toutes les 5 minutes si la page est
  visible et au retour focus. Fonctionne sans service worker (notamment Safari iOS onglet).
- **Compléter mon profil** : rappel dans le profil et le tableau de bord du joueur connecté lorsque ville/gouvernorat
  ou date de naissance privée manquent. Présent aussi pour les comptes plus récents incomplets :
  ce n’est pas une migration réservée à une cohorte de dates arbitraire.

## Pas de rechargement surprise

L’ancien notificateur rechargeait sur **tout** `controllerchange`, et le worker faisait
`skipWaiting()` dès l’installation. Le nouveau notificateur ne recharge que suite au clic
explicite de l’utilisateur. Le worker v14 attend le message d’activation, puis le clic attend
le changement de contrôleur avant de recharger. Timeout : erreur et aucune actualisation forcée.
Une activation depuis un autre onglet ne recharge pas cet onglet.

- Bandeau fermable pour la durée du montage/onglet courant ; vérifier manuellement le réouvre.
- Confirmation supplémentaire si une saisie a été détectée depuis le chargement, ou sur les
  parcours sensibles : réservation, participations, matchs/chat, messagerie, auth, onboarding,
  modification/vérification de profil et portefeuille. La détection de saisie est conservative :
  elle ne prétend pas savoir si chaque formulaire est déjà enregistré.
- Aucun clic automatique, aucune suppression de session, aucune suppression de toutes les
  données locales ou des caches utilisateur. Une actualisation volontaire peut perdre les
  saisies non sauvegardées : le message de confirmation le précise.
- L’ancien JavaScript déjà ouvert avant ce déploiement ne peut pas être modifié à distance :
  son ancien comportement peut subsister jusqu’à son prochain chargement. Le nouveau comportement
  n’est garanti qu’une fois la nouvelle application chargée.
- Détection basée sur le domaine courant. Sur un domaine de déploiement immuable, pas de nouvelle
  version à découvrir ; tester le changement de build avec un alias de preview de test mobile.

L’identifiant `NEXT_PUBLIC_APP_BUILD_ID` est fixé dans next.config à la compilation, identique
côté client/API. Identifiant de déploiement Vercel si disponible, UUID de build sinon. Ce n’est
pas un secret. `/api/app-version` est public et no-store ; il n’expose aucune autre variable.

## Profil : rappel et confidentialité

- Aucune information rendue obligatoire, aucune règle d’éligibilité modifiée.
- Date de naissance toujours facultative et privée ; le partage de tranche d’âge reste
  désactivé par défaut et n’est jamais activé par le rappel.
- Seule la session du propriétaire est lue (pas de client admin ni de cible fournie dans l’URL).
  Le serveur ne transmet au composant que l’identifiant de session et les champs suggérés,
  jamais la date de naissance.
- Rappel masqué sur les parcours sensibles listés plus haut, notamment le formulaire de profil
  lui-même. Pas d’interception ni de blocage de réservation ou de rédaction.
- « Me le rappeler dans 7 jours » : préférence locale horodatée, versionnée et séparée par compte.
  Repli en mémoire d’onglet si le stockage est refusé. Pas de donnée personnelle supplémentaire
  écrite en base. La clé locale reste stockée après expiration, mais n’empêche plus le rappel.
- Profil complet : rappel absent ; données/session indisponibles ou schéma d’âge manquant :
  pas de rappel trompeur. Une ville historique par défaut n’est pas certifiée exacte.
- Le rappel redevient évalué après navigation/rechargement serveur ; la fermeture persiste sur
  cet appareil. La déconnexion supprime l’éligibilité au rendu serveur mais pas la préférence locale.

## Validation

Tests unitaires de politique d’actualisation, worker déjà en attente/installation, première
installation, activation explicite, timeout et absence de rechargement spontané ; tests de
suggestions facultatives, délai et isolation des préférences, session propriétaire et absence
de date dans le payload.

À vérifier sur une preview de test et plusieurs comptes :
1. Ancien build ouvert → publier un nouveau build sur le même alias de test, vérifier le bandeau.
2. Plus tard → aucune actualisation. Bouton manuel → bandeau réouvert.
3. Saisir une réservation ou un message → détection sans rechargement, confirmation si clic.
4. Annuler la confirmation → saisie intacte. Accepter → nouvelle version, session conservée.
5. Deux onglets, navigateur sans service worker, PWA iOS/Android et réseau hors ligne.
6. Compte incomplet → rappel ; fermeture → caché 7 jours seulement pour ce compte.
7. Profil complet et visiteur → pas de rappel. Date absente seule → suggestion facultative,
   jamais un obstacle à l’utilisation.

Aucune migration supplémentaire. Cette PR ne déploie pas en production et ne fusionne pas
les PR dont elle dépend.
