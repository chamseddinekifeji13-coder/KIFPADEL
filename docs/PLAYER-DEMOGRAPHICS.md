# Localités et âge des joueurs

## Déploiement (migration obligatoire avant le code)

1. Sur une base **de test isolée**, appliquer les migrations existantes puis
   `supabase/migrations/20261228120000_player_locality_private_age.sql` avec le processus
   habituel du projet. La migration est transactionnelle, n'ajoute aucune date fictive
   et ne modifie ni les villes ni les profils existants.
2. Tester avec deux joueurs et un super administrateur. Vérifier les scénarios ci-dessous.
3. Après validation, appliquer la même migration sur la base de production **avant**
   de déployer le code. Cette PR ne l'applique à aucune base distante.

Sans la migration, la nouvelle rubrique de profil affiche une indisponibilité ;
les nouvelles requêtes d'annuaire/admin (colonnes ajoutées) ne sont pas compatibles
avec l'ancien schéma. Ne pas déployer le code seul sur un projet de preview utilisant
la base de production. Pour revenir à l'ancienne version de l'application, conserver
la migration additive ; ne pas supprimer les données privées pendant un rollback.

## Données et confidentialité

- Ville/délégation libre (80 caractères maximum) et gouvernorat parmi les 24 de Tunisie,
  facultatifs et modifiables dans Profil → Modifier. Affichés aux joueurs connectés.
- Le club principal reste indépendant du domicile. Aucun gouvernorat n'est déduit du club
  ou de la ville, et les anciennes villes `Tunis` par défaut ne sont pas considérées comme vérifiées.
- Date de naissance facultative dans **player_private_demographics**, pas dans `profiles`
  (dont la politique d'annuaire existante permet la lecture directe entre joueurs).
- RLS : seul le joueur et le super administrateur peuvent lire une date. Seul le joueur
  peut modifier ses données via la session authentifiée ; aucune cible arbitraire dans la RPC.
- L'administration calcule l'âge exact côté serveur et ne transmet pas la date pour cet affichage.
  Âge déclaratif, sans vérification de pièce d'identité.
- Annuaire : aucune date ni âge exact, seulement la tranche d'âge adulte après opt-in explicite.
  Partage désactivé par défaut. Aucun partage d'âge pour les moins de 18 ans.
- Tranches : 18–24, 25–34, 35–44, 45–54, 55–64, 65+. Calcul à la date courante en Tunisie,
  pas d'âge stocké. Pour une naissance le 29 février, l'âge change le 1er mars les années non bissextiles.
- Pour effacer une date, vider le champ et décocher le partage, puis enregistrer.
- Filtres combinables : nom, ville (recherche partielle littérale), gouvernorat, tranche d'âge,
  catégorie et licence. Le filtre d'âge exclut les dates absentes et les non-partageants sans
  supposer leur âge. Les paramètres de réservation/invitation sont conservés.
- La fonction publique de tranche d'âge n'expose rien pour les comptes suspendus et exige
  une identité connectée ; accès anonyme à la table privée et à l'annuaire refusé.

## Vérifications

Tests métier/actions : `npm test`.

Tests PostgreSQL reproductibles **uniquement dans une base vide jetable**, jamais sur Supabase :

```sh
psql -v ON_ERROR_STOP=1 "$DISPOSABLE_TEST_DATABASE_URL" -f tests/integration/player-demographics.sql
```

Le script crée ses propres rôles et schémas factices (auth.uid/is_super_admin), charge la
vue précédente puis la vraie migration, et teste les permissions, l'opt-in, les limites
adultes, le retrait, les champs invalides, le rollback atomique et l'accès anonyme.
Il ne remplace pas la validation sur un projet Supabase de test avec ses vrais triggers/JWT.

Validation navigateur requise sur une base de test migrée :
- Joueur A : renseigner ville/gouvernorat/date, partage décoché ; sauvegarder puis rouvrir.
- Joueur B : voit la localité mais aucune date ni tranche ; ne peut lire la table privée d'A.
- A active le partage : B voit la tranche (jamais la date), les filtres la retrouvent.
- A retire le partage ou efface sa date : B ne voit plus de tranche.
- Moins de 18 ans : date enregistrable en privé, partage refusé.
- Super admin : localité et âge exact calculé ; compte sans date : tiret, pas d'âge inventé.
- Tester anniversaire, 29 février, FR/EN et préservation du contexte d'invitation.
