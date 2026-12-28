# Protection contre les doublons de terrains

## Règle

Dans un même club, deux terrains ne peuvent pas porter le même nom après normalisation :
majuscules/minuscules ignorées, espaces en début/fin retirés, suites d'espaces (y compris
tabulations, retours à la ligne et espaces insécables U+00A0) ramenées à un espace.
Exemples bloqués : `Terrain 1`, ` TERRAIN  1 `, `Terrain\t1`.

- Tous les terrains sont concernés, **même inactifs** : leur nom reste réservé.
- Les mêmes noms dans des clubs différents restent autorisés.
- Les accents et les variantes métier ne sont pas fusionnés : `Terrain 01` et `Terrain 1`,
  ou `Central` et `Céntral`, restent des noms distincts.
- Aucun terrain, lien de réservation ou identifiant n'est supprimé ou fusionné.
- Il s'agit d'une unicité des noms, pas d'une reconnaissance des terrains physiques.
  Deux ajouts intentionnels ou un double clic envoyant deux requêtes peuvent créer
  deux terrains **de noms différents**. Pas de clé d'idempotence ajoutée ici.

## Avant déploiement

1. Exécuter le rapport **en lecture seule** `scripts/report-court-duplicates.sql` sur la base
   concernée. Il liste les noms en conflit et les noms vides par club, avec les identifiants.
2. Examiner chaque cas. Si nécessaire, renommer manuellement le bon terrain après validation
   métier. Ne pas supprimer une fiche liée à des réservations pour contourner la règle.
3. Appliquer `20261228130000_unique_club_court_labels.sql` sur une base de test isolée.
   La migration verrouille brièvement les écritures de `courts` pendant le contrôle et la
   création d'index : prévoir une fenêtre adaptée au volume de production.
4. Si des conflits existent encore, **la migration échoue intégralement sans modification
   de données**. Corriger les noms manuellement et relancer après vérification.
5. Tester ajout, renommage et initialisation de club sur une preview utilisant la base migrée,
   puis appliquer la migration de production **avant** de déployer le code.

L'application ne doit pas être déployée seule : le nouveau bouton Ajouter utilise une RPC
absente de l'ancien schéma, et refuse alors l'ajout plutôt que de retomber sur le calcul non sûr.
Cette modification n'exécute aucune migration distante.

## Numérotation et concurrence

L'ajout via l'administration utilise une RPC serveur autorisée seulement au rôle `service_role`,
après les contrôles de session et de droits du staff sur le club. La fonction reste
`security invoker` : elle ne confère aucun privilège supplémentaire aux clients.

Un verrou transactionnel par club sérialise les allocations automatiques. Le premier numéro
`Terrain N` libre est choisi dans la base, au lieu de `nombre de terrains + 1` : après suppression
de Terrain 2 dans [Terrain 1, Terrain 2, Terrain 3], le prochain est Terrain 2, pas Terrain 3.

L'index unique protège aussi les insertions directes, renommages, réactivations et le
provisionnement initial de club. Si un renommage/insertion hors RPC prend le nom simultanément,
l'allocateur réessaie jusqu'à 10 fois ; les autres erreurs ne sont pas masquées. Le renommage
montre une erreur explicite FR/EN en cas de nom existant. Les chemins de provisionnement
existants conservent leurs retours d'erreur ; aucun renommage automatique de leurs données.

## Validation

- Tests Vitest des autorisations, erreurs et messages : `npm test`.
- SQL sur une **base PostgreSQL vide jetable uniquement**, jamais directement sur Supabase :

```sh
psql -v ON_ERROR_STOP=1 "$DISPOSABLE_TEST_DATABASE_URL" -f tests/integration/court-duplicate-protection.sql
```

Le script crée des rôles/table factices, reproduit l'ancien défaut puis applique la migration
réelle. Vérifie unicité normalisée, renommage, clubs distincts, terrains inactifs, noms vides,
numérotation à trous et refus d'appel direct aux rôles client/anonyme.

Sur un vrai PostgreSQL de test, lancer aussi deux ajouts en parallèle depuis deux sessions,
un renommage concurrent avec un ajout et les parcours de création de club. Le test PostgreSQL
embarqué ne constitue pas un test de charge multi-connexion ni une validation des vrais JWT/RLS.
