# 008 : courses plus rapides et mode magasin

## Contexte

Analyse UX du 2 décembre 2026 : sur l’écran Courses, sept éléments passent avant la première tuile (à 60 % de l’écran à 390 px), un rayon occupe toute une rangée même avec un seul article, deux boutons « + » se répètent, et cocher par erreur n’a pas d’« Annuler ». Le mode magasin, les ajouts de l’autre mis en évidence et « Je pars faire les courses » sont prévus au lot 1 du plan (§ 4.1, parcours 2) mais absents. Demande de l’utilisateur : « effectue tout sauf Entete et "plus tard" de fonctions prévues mais absentes ».

## Critères d’acceptation

- [x] En tête de l’écran : le titre, les listes (sans « + Liste », passé dans le menu), puis directement la saisie. « Modifier la liste », « Nouvelle liste », « Modifier les articles » et « Toutes les icônes du catalogue » sont dans le menu « Plus d’actions » (bouton à trois points, Échap et clic à côté le ferment).
- [x] L’aide « Touchez un article pour le cocher… » ne s’affiche que jusqu’à « Compris » (retenu sur ce téléphone) ; l’aide du mode modification reste.
- [x] À acheter : une seule grille, triée par rayon puis par nom ; le rayon est dit aux lecteurs d’écran sur chaque tuile. Les rayons séparés, avec leur titre, ne reviennent qu’en mode magasin.
- [x] Cocher un article affiche « Acheté : Bananes », avec « Annuler » qui le remet tel quel sur la liste ; même chose pour terminer une tâche.
- [x] Un article ajouté par une autre personne depuis moins de 24 heures porte un anneau miel et l’initiale de cette personne (« ajouté par Hélène » pour les lecteurs d’écran).
- [x] « Faire les courses » ouvre le mode magasin : grandes tuiles rangées par rayon, articles achetés et saisie masqués, bandeau avec la progression (« 3 sur 8 »), « Annuler » le dernier geste et « Courses terminées » ; l’écran reste allumé quand le téléphone le permet (Wake Lock).
- [x] En mode magasin, « Pas trouvé » sur une tuile la garde sur la liste avec la mention « Pas trouvé » ; la mention disparaît à l’achat ou aux courses suivantes.
- [x] Les autres téléphones du foyer voient « Hélène fait les courses » en tête de la liste et d’Aujourd’hui pendant les courses (au plus 3 heures), puis « Courses faites par Hélène : 7 articles, 1 pas trouvé » pendant 12 heures.
- [x] Le bouton flottant « Ajouter » n’apparaît que sur Aujourd’hui, À faire et Foyer ; les annonces se placent au-dessus de lui.
- [x] « Billets à acheter » (À voir) passe du rouge des retards à une pastille miel.
- [x] Tests : `courses.test.ts` (tri par rayon, ajouts récents des autres, bilan des courses) et `rapidite.spec.ts` (menu, grille, Annuler, mode magasin, pas trouvé, axe).

## Hors périmètre

Notification push « Je pars faire les courses » et « Courses terminées » (il faudrait un serveur toujours allumé ; l’information passe par la synchronisation et s’affiche à l’ouverture), ordre des rayons appris par magasin, prix et budget, photo d’un article.
