# 013 : durées par défaut, pénibilité et habitudes du foyer

## Contexte

Demande du 9 décembre 2026 : « adapte les durées par défaut en fonction de la tâche » (lessive, ranger le linge, faire à manger, ménage, changer le gaz, poubelles…), puis « certaines tâches sont plus pénibles que d’autres » et « certaines tâches ne seront pas indiquées à chaque fois, comme débarrasser ou lancer le lave-vaisselle : que proposes-tu pour que l’analyse soit pertinente ? ». Tableau et plan validés le même jour (« parfait, vas-y »).

Une durée est le **temps passé à faire** la tâche, pas le temps où la machine tourne.

## Critères d’acceptation

- [x] **Durées par défaut** reprises du tableau validé (environ 70 tâches courantes, `src/domaine/durees.ts`) : lessive 25 min (lancer 10, étendre 15), ranger le linge 10, faire à manger 30, ménage 15, grand ménage 2 h, changer la bouteille de gaz 5, sortir les poubelles 10, toilettes 10, payer une facture 5… ; tâche non reconnue 15 min. Le plus précis l’emporte (« grand ménage » avant « ménage », « ranger le linge » avant « ranger »).
- [x] **Durées apprises** : une durée saisie dans une tâche sert d’estimation pour les tâches suivantes du même nom (majuscules, accents et espaces ignorés).
- [x] **Pénibilité** : légère (× 0,75), normale (× 1) ou pénible (× 1,5), devinée d’après le titre (toilettes, poubelles, litière, couches, four, frigo, repassage, vitres, impôts, désherber… pénibles ; arroser, réserver, menus… légères), modifiable dans « Plus d’options » de la tâche.
- [x] **Lessive à deux** : une nouvelle tâche « Lessive » dans un foyer de deux personnes ou plus reçoit deux étapes, « Lancer la machine » et « Étendre le linge ». Une étape cochée retient qui l’a cochée ; à la fin, chacun reçoit la part de ses étapes (10 et 15 min), au prorata de la durée de la tâche.
- [x] **Courses mesurées** : « Terminer les courses » enregistre la durée réelle depuis « Faire les courses » (au plus 2 h) ; sans ce mode, un passage de courses compte 45 min.
- [x] **Nos habitudes** (Analyse) : petites tâches régulières qu’on ne coche pas (débarrasser, lave-vaisselle, lits, repas du soir, poubelles, litière, coucher les enfants…) avec qui s’en charge d’habitude (une personne ou « tour à tour »), combien de fois par semaine, durée et pénibilité devinées. « Proposer les habitudes courantes » remplit la liste d’un geste ; chaque ligne se règle ou se retire. Stockées dans la collection `habitudes` du foyer, synchronisées, sauvegardées (ADR 0007).
- [x] **Analyse** : temps réel et **charge** (temps × pénibilité) par personne ; les habitudes s’ajoutent en estimation, au prorata des jours du mois, et sont présentées comme « d’habitude », pas comme « fait » ; une semaine où une tâche cochée porte le nom d’une habitude, l’habitude n’est pas comptée en plus. L’équilibre se calcule sur la charge. « Comment c’est calculé » le dit.
- [x] **Le détail** (ajouté le 9 décembre 2026, « il me dit 2 h de plus mais je ne sais pas quoi ») : par personne, tâche par tâche (regroupées par nom, nombre de fois, temps, charge, habitudes signalées), de la plus lourde à la plus légère ; dans Équilibre, « Ce qui fait la différence » : les tâches où le plus chargé a le plus de charge en plus.
- [x] Tests : `durees.test.ts` (tableau, ordre, apprises, pénibilité), analyse (charge, habitudes, doublons, étapes partagées, courses mesurées), e2e (habitudes, pénibilité, lessive à deux, axe dans les deux thèmes, 320 px).

## Hors périmètre

- Chronométrer toutes les tâches.
- Pénibilité différente selon la personne.
- Habitudes au mois (seulement par semaine).
