# Publication honnête : premier correctif de l'audit

- Suppression intégrale du bloc « Communauté de 10,000+ joueurs » / « Trusted by
  10,000+ elite players » et des cinq avatars A–E de l'accueil. Pas de remplacement
  par une autre statistique, note ou témoignage non vérifié.
- Les listes de clubs destinées aux joueurs (`/clubs`, `/book`, choix de club pour
  création de match) filtrent les noms comportant un marqueur explicite de test :
  « club test », « club de test », « test club », « (test) » ou « [test] », sans tenir
  compte de la casse et en normalisant les caractères Unicode compatibles.
  Exemple : `PADELINAS (club Test)` n'est plus proposé. `Club Testour` reste visible.
- Même règle sur le repli de lecture serveur et les fiches de réservation par URL directe
  (y compris leurs métadonnées), ainsi que les listes de matchs/tournois en découverte.
- Aucune écriture ou migration : club, terrains, réservations, matchs, tournois et
  identifiants sont conservés. Les lectures de gestion (paramètres de club, administration)
  et historiques personnels ne sont pas filtrées. Un joueur peut donc encore voir une
  ancienne participation à un match du club test : ne pas effacer son historique.

## Limites explicites

C'est un filtre de **publication de l'interface**, pas une restriction de sécurité RLS :
une API existante ou des pages d'historique peuvent encore exposer ces enregistrements.
Ce correctif ne désactive pas le club et ne change pas les autorisations de réservation.
Il ne détecte pas un club de test non étiqueté, et renommer un club pour retirer le marqueur
le rend à nouveau publiable. Avant de promouvoir un vrai club, faire valider son identité,
ses horaires et ses prix. Un futur statut de publication explicite en base permettra une
modération plus fine, mais nécessiterait une migration distincte.

Les notes de club, le partenaire Decathlon, les autres preuves commerciales, le contraste,
les pages légales, le sitemap, les données structurées et l'ouverture des créneaux sans
compte ne sont **pas** modifiés dans cette PR : ce sont des points distincts de l'audit.

## Contrôles

- FR/EN : accueil sans le bloc communautaire et sans avatars de substitution.
- `/clubs` et `/book` : pas de club marqué test, état vide existant si aucun club réel.
- Fiche de réservation d'un club test : aucune métadonnée avec son nom, retour à la liste.
- Gestion club et historique personnel : toujours accessibles aux comptes autorisés.
- Les tests couvrent la règle de nommage, les lectures normales et de repli, les fiches
  publiques/internes, la découverte de tournois et celle des matchs vs matchs personnels.
