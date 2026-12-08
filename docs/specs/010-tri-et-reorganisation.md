# 010 : trier et réorganiser articles et tâches, astuce en encart

## Contexte

Demande du 8 décembre 2026 : « La note avec la touche Compris devrait avoir un encart en mode tooltip. Et je voudrais pouvoir réorganiser mes articles avec tri par rayon ou ordre alphabétique ou date d’ajout ou libre et je réorganise moi-même, idem pour les listes de tâches. » Plan validé le même jour avec un **tri partagé partout** (les deux téléphones voient le même ordre), appliqué aussi aux listes à cocher et aux tâches d’une fiche ou d’un projet.

## Critères d’acceptation

- [ ] Astuce : encart à bordure et fond teinté, icône d’information, petite pointe vers ce qu’elle explique, bouton « Compris » dans l’encart ; lisible à 320 px et dans les deux thèmes.
- [ ] Liste de courses : menu → « Trier » : par rayon (par défaut), alphabétique, date d’ajout (ordre d’ajout), libre. Liste à cocher : alphabétique, date d’ajout (par défaut), libre ; les éléments cochés restent en bas. Le choix est enregistré dans la liste, donc partagé.
- [ ] Tâches : menu d’À faire → « Trier » : par échéance (groupes actuels, par défaut), alphabétique, date d’ajout, libre ; hors échéance, une seule liste sans groupes, retards toujours signalés. Le choix est enregistré dans le foyer (partagé) et vaut aussi pour les tâches des fiches et des projets.
- [ ] Ordre libre : « Réorganiser » (menu) ouvre un mode où l’on fait glisser un élément par sa poignée, ou le déplace avec « Avant » et « Après » (clavier, VoiceOver) ; « Terminer » le ferme. Un nouvel élément arrive à la fin. Le mode magasin garde l’ordre des rayons.
- [ ] Synchronisation : un déplacement n’écrit que l’élément déplacé (position entre ses deux voisins) ; quand deux positions sont trop proches, toute la liste est renumérotée en une fois ; hors ligne, le déplacement part au retour du réseau ; règles Firestore inchangées ; un élément sans position (anciennes données, sauvegardes) est rangé d’après sa date d’ajout.
- [ ] Tests : `tri.test.ts` (tris, position entre voisins, renumérotation, éléments sans position) et `tri.spec.ts` (encart, chaque tri, glisser, Avant/Après, axe) ; essai sur l’app en ligne avec deux navigateurs reliés au vrai projet Firebase.

## Hors périmètre

Ordre propre à chaque téléphone, tri de la liste « À voir » (elle garde ses groupes Prévu et À voir un jour), ordre des rayons appris par magasin.
