# Messagerie privée et annonces — version initiale

## Ce qui est fourni

- Boîte de réception FR/EN `/{locale}/messages`, après connexion. Liens dans l'en-tête
  joueur, l'espace club et l'administration. Conversations privées entre comptes actifs :
  super admin ↔ admin de club, super admin ↔ joueur, admin ↔ joueur de son club et joueur ↔ joueur.
  Les recherches et réponses privées appliquent aussi ce périmètre : un staff de club
  ne contacte pas les joueurs des autres clubs. Entre staffs, un club actif commun est requis.
- Une seule conversation par paire de comptes. Texte brut de 1 à 2 000 caractères ;
  pas de pièce jointe, de HTML actif ou de suppression/modification de message.
- Annonces en lecture seule. Super admin : tous les comptes actifs, administrateurs,
  joueurs ou joueurs d'un club. Staff de club : joueurs de ses clubs gérés uniquement.
  Un joueur de club est ici un profil ayant ce club principal **ou** une adhésion avec
  rôle player à ce club. Audience globale « joueurs » : profils de global_role player
  (certains peuvent aussi avoir un rôle de staff de club).
- Les destinataires sont un instantané à l'envoi ; pas de redistribution rétroactive
  aux nouveaux membres. Le formulaire exige une confirmation pour l'envoi collectif.
  Les annonces officielles restent reçues malgré les blocages privés.
- Notifications **internes seulement** : compteur de non-lus dans l'en-tête (30 s),
  boîte et conversation actualisées toutes les 15 s lorsque la page est visible et au
  retour focus. Pas de son ni toast système, pas de push, SMS ou e-mail.
- Le bouton « Marquer les messages affichés comme lus » avance le curseur seulement
  jusqu'au dernier message affiché. Pas d'accusé de réception/lecture envoyé à l'auteur.
  Envoyer une réponse ne marque pas automatiquement les messages précédents comme lus.
- Blocage bidirectionnel des nouveaux messages privés, déblocage et liste des blocages.
  L'historique reste lisible. Signaler un message transmet son texte et un motif au
  super admin ; sa vue de modération montre seulement ces messages, pas tous les chats.
  Traitement d'un signalement tracé avec auteur/date. Un signalement ne suspend pas
  automatiquement un compte.

## Sécurité et limites

- Tables séparées, RLS activée et **aucun accès direct** public/anon/authenticated aux
  tables et séquences. RPC contrôlées avec search_path vide ; identité exclusivement
  auth.uid(), contrôle d'appartenance pour lecture/réponse, droits de diffusion vérifiés
  en SQL. Un super admin ne peut pas lire un chat privé dont il n'est pas membre.
- Recherche de destinataire : nom et rôle uniquement, pas d'e-mail/téléphone/date de
  naissance. Comptes suspendus et personnes bloquées exclus de la recherche.
- Blocage vérifié dans les deux sens côté base. Les comptes suspendus ne peuvent pas
  utiliser les RPC, même avec une ancienne session valide.
- 30 messages par minute par auteur ; 5 annonces par heure ; 10 signalements par heure.
  Écritures sérialisées par auteur pour les contrôles de quota/idempotence.
- UUID de requête pour dédupliquer un envoi retenté dans le même onglet, message inchangé.
  Même clé avec un autre contenu/cible : refus. Modifier le texte, changer d'onglet ou
  recharger la page crée une nouvelle tentative : ce n'est pas une garantie universelle
  contre tout double envoi volontaire.
- API : session validée, origine des POST identique à l'origine de requête, validation
  de format/tailles, limite de corps 16 000 octets, cache private/no-store, erreurs
  génériques sans journaliser les textes. Service worker : /messages exclu (cache v13).
- Pagination par identifiant : 50 conversations et 50 messages par page ; navigation vers
  les pages anciennes et retour aux plus récents. Liste des 100 signalements non résolus
  les plus anciens : traiter puis actualiser pour avancer.
- Pas de chiffrement de bout en bout : les opérateurs de la base ont techniquement accès
  aux données. Cette version ne modifie pas les politiques légales de conservation.
- La suppression d'un profil peut supprimer ses conversations/messages via les FK ; les
  instantanés de signalement peuvent rester avec identifiants devenus nuls. Définir la
  durée de conservation et mettre à jour l'information utilisateurs avant lancement.

## Migration et mise en ligne

**Ne pas déployer cette version en production avant la migration** : les liens seront
visibles mais la messagerie affichera une indisponibilité faute de RPC/tables.

1. Créer/choisir un projet Supabase de test isolé avec le schéma existant et des comptes
   joueur A, joueur B, admin de club A, admin de club B et super admin.
2. Appliquer `supabase/migrations/20261228140000_private_messaging.sql`. Elle est
   transactionnelle, additive et n'envoie aucune notification externe ni message réel.
3. Pointer la preview vers cette base (jamais vers la production pour les tests).
4. Vérifier la checklist ci-dessous sur mobile et bureau avant de valider la PR.
5. Après validation, appliquer la migration de production puis déployer la même version.
   Le service worker v13 renouvelle le cache. Aucun service externe à provisionner pour
   les notifications internes ; ne pas ajouter de clés push/Resend pour cette fonctionnalité.

Les RPC supposent le schéma canonique `profiles.id`, `club_memberships.user_id` et les
helpers `is_super_admin`/`has_club_role` des migrations existantes.

## Validation

- `npm test`, `npm run typecheck`, `npm run build`.
- SQL **uniquement dans une base PostgreSQL vide jetable**, jamais directement dans
  un projet existant (le script crée ses propres fixtures/rôles) :

```sh
psql -v ON_ERROR_STOP=1 "$DISPOSABLE_TEST_DATABASE_URL" -f tests/integration/private-messaging.sql
```

Le test SQL emploie des fonctions auth factices. Il vérifie les règles métier et permissions
mais ne remplace pas les tests avec les vrais JWT/triggers de Supabase et plusieurs sessions.

Checklist manuelle :
- Les quatre types d'échange privé, notification de non-lu chez le destinataire ; ouvrir,
  actualiser puis marquer comme lu ; envoyer une réponse sans marquer un autre message lu.
- Un compte extérieur et le super admin non participant ne lisent pas le fil.
- Annonce admin A reçue seulement par ses joueurs, tentative vers club B refusée ;
  annonces super admin globales/admins/joueurs/club ; annonce non répondable.
- Blocage dans les deux sens, recherche, déblocage, signalement puis traitement super admin.
- Échec réseau, nouvel essai inchangé : un seul message ; doubles envois simultanés
  et quotas à tester sur deux sessions réelles.
- Pas de contenu de message dans les caches SW/HTTP, journaux ou notifications externes.
- Plusieurs pages d'historique, FR/EN, mobile, compte suspendu et expiration de session.
