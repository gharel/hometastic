# ADR 0007 : collection « habitudes » du foyer

- Statut : **accepté** (plan validé par l’utilisateur le 9 décembre 2026 : « parfait, vas-y »)
- Date : 2026-12-09

## Contexte

Spec 013 : pour que l’analyse du temps soit juste, il faut compter les petites tâches régulières que personne ne coche (débarrasser, lave-vaisselle, lits). Ce ne sont pas des tâches à faire : elles n’ont ni échéance, ni rappel, ni pastille, et ne doivent pas encombrer À faire.

| Option                                  | Pour                            | Contre                                                                                 |
| --------------------------------------- | ------------------------------- | -------------------------------------------------------------------------------------- |
| **A. Collection `habitudes`** (retenue) | Simple, rien à filtrer ailleurs | Une collection de plus (stockage, sauvegarde)                                          |
| B. Tâches marquées « habitude »         | Aucune collection nouvelle      | À exclure partout (À faire, Aujourd’hui, rappels, pastille, projets, fiches) : fragile |
| C. Réglage dans le document du foyer    | Un seul document                | Deux téléphones qui modifient deux habitudes en même temps s’écrasent                  |

## Décision

- Collection `habitudes` sous `foyers/{id}/` (déjà couverte par les règles : un membre lit et écrit dans son foyer), table Dexie du même nom (version 2 de la base locale), incluse dans la sauvegarde JSON (une ancienne sauvegarde sans habitudes s’importe toujours).
- Document : `{ id, titre, pour: IdMembre | 'tour', fois (par semaine, 1 à 21), duree?, penibilite?, creeeLe }`. Durée et pénibilité absentes : devinées d’après le titre.
- Ce n’est pas une nouvelle brique au sens de l’ADR 0003 : une habitude est une estimation de **Tâche** récurrente, lue seulement par l’analyse.

## Conséquences

- Aucune règle Firestore à recoller.
- Les habitudes ne déclenchent rien (ni rappel, ni alerte, ni pastille).
