# 009 : À faire plus rapide, préparatifs de voyage

## Contexte

Analyse UX du 2 décembre 2026 : sur À faire, un avatar et un crayon se répètent sur chaque ligne, « Dans 365 j » se lit mal, les filtres prennent deux lignes (trois à six personnes) et la feuille « Nouvelle tâche » demande de faire défiler huit champs pour une tâche simple. Le plan prévoit aussi les gestes (glisser pour terminer, reporter), les sous-tâches, le nombre de tâches du jour sur l’icône (§ 4.2), la saisie rapide (lot 7) et les préparatifs d’un voyage créés par le modèle (parcours 5). Demande de l’utilisateur : « effectue tout sauf Entete et "plus tard" de fonctions prévues mais absentes ».

## Critères d’acceptation

- [x] Ligne de tâche : case à cocher, titre et détails (toucher ouvre la tâche), avatar ; plus de crayon. Glisser vers la droite termine (avec « Annuler ») ; glisser vers la gauche montre « Demain », « Ce week-end » et « Lundi prochain ». Une astuce le dit une fois (« Compris »), et la feuille de la tâche propose les mêmes reports.
- [x] Dates : « Aujourd’hui », « Demain », « Dans 12 j » jusqu’à 14 jours, puis la date (« 13 déc. », « 1er déc. 2027 ») ; les retards restent « En retard de 3 j ».
- [x] Groupes : En retard, Aujourd’hui, Cette semaine (7 jours), Dans le mois (31 jours), Plus tard, Un jour.
- [x] Filtres sur une ligne : « Tout », « Moi » (mes tâches et celles de tout le monde), puis une liste « Autre filtre » (chaque autre personne, Tout le monde, Au premier libre).
- [x] Feuille de tâche : Quoi, Quand avec les raccourcis « Aujourd’hui », « Demain », « Ce week-end », Heure, Pour ; le reste (rattachement, répétition, étapes, durée, montant, note, santé) sous « Plus d’options », ouvert d’office quand l’un de ces champs est rempli.
- [x] Saisie rapide dans « Quoi » : « RDV garage vendredi à 14h @Hélène » donne le titre « RDV garage », vendredi, 14 h, pour Hélène ; ce qui est compris s’affiche sous le champ, « Ignorer » l’annule. Mots reconnus : aujourd’hui, demain, après-demain, les jours de la semaine, ce week-end, la semaine prochaine, dans N jours ou semaines, le 12 (et le 12/01), à 14h ou 14h30, @prénom.
- [x] Étapes (sous-tâches) : ajoutées, cochées et retirées dans la feuille ; la ligne affiche « 2 sur 5 étapes » ; une tâche récurrente terminée repart avec ses étapes décochées ; les étapes d’une tâche de santé sont chiffrées comme son titre (ADR 0004).
- [x] Icône de l’app (installée) : pastille avec le nombre de tâches en retard ou du jour pour la personne de ce téléphone (Badging API, quand le téléphone le permet).
- [x] Nouveau voyage : « Préparatifs habituels » (coché par défaut) crée les tâches avant le départ (papiers d’identité, assurance voyage, garde des animaux s’il y en a, valises, frigo) datées d’après le début, et une valise à cocher par personne.
- [x] Tests : `taches-rapides.test.ts` (dates, groupes, reports, saisie rapide, étapes, pastille, préparatifs), chiffrement des étapes, `rapidite.spec.ts` (glisser, reporter, filtres, raccourcis, saisie rapide, voyage, axe).

## Hors périmètre

Rappels géolocalisés, Siri, flux ICS, vues Semaine et Par personne, domaines et porteurs, point de la semaine guidé.
