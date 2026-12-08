# 011 : alertes du foyer (courses en cours, articles ajoutés)

## Contexte

Demande du 8 décembre 2026 : « peut-on ajouter des notifications quand un élément est ajouté ou que quelqu’un commence les courses ? ». La formule Spark de Firebase n’a pas de Cloud Functions et la tâche GitHub des rappels (ADR 0005) passe toutes les 15 minutes, trop tard pour « je pars faire les courses ». Option retenue le même jour : un petit relais gratuit sur Cloudflare Workers (ADR 0006), appelé par l’app, qui envoie la notification aux autres téléphones par Firebase Cloud Messaging, comme les rappels.

## Critères d’acceptation

- [x] **Faire les courses** : quand un membre touche « Faire les courses », les téléphones des autres membres reçoivent en quelques secondes « Hélène fait les courses », avec le nom de la liste ; un toucher ouvre la liste. Rien n’est envoyé si quelqu’un d’autre était déjà en magasin.
- [x] **Courses terminées** : « Courses terminées » envoie « Hélène a fini les courses : 7 articles, 1 pas trouvé ». Cette notification remplace celle du début (même étiquette) ; « Quitter » le mode magasin n’envoie rien.
- [x] **Articles ajoutés** : les ajouts à une liste de courses sont regroupés, puis envoyés 2 minutes après le dernier ajout, ou dès que l’app passe en arrière-plan : « Guillaume a ajouté 3 articles », « Pain, lait, café » (cinq noms au plus, puis « et 2 autres »). Ni les listes à cocher, ni la liste « À voir », ni un article déjà sur la liste ne déclenchent d’alerte.
- [x] **Jamais à soi-même** : l’auteur ne reçoit pas sa propre alerte, sur aucun de ses téléphones.
- [x] **Réglages individuels**, dans Nous → « Notifications sur ce téléphone » (demande du 8 décembre 2026 : « les notifications doivent être individuelles pour l’activation ou la désactivation ») : trois cases indépendantes, « Rappels des tâches », « Quand quelqu’un fait les courses », « Quand un article est ajouté », qui remplacent le bouton « Recevoir les rappels ». Tout est décoché sur un téléphone jamais enregistré ; un téléphone enregistré avant garde rappels et courses, sans les ajouts. Le choix est enregistré avec le téléphone (`foyers/{id}/appareils`, champ `alertes`), lu par le relais et par la tâche des rappels (`outils/rappels.mjs`), qui n’envoie plus rien à un téléphone qui a décoché les rappels.
- [x] **Relais** (`relais/worker.js`, un seul fichier sans dépendance) : n’accepte que les appels venant de https://gharel.github.io (et de `localhost` pour le développement), avec le jeton de connexion Firebase du téléphone. Il lit les téléphones du foyer **avec ce jeton** : les règles Firestore refusent donc tout appel qui ne vient pas d’un membre, sans rien changer aux règles. Le compte de service ne sert qu’à envoyer par Cloud Messaging. Un jeton de téléphone périmé est supprimé, comme pour les rappels.
- [x] **Sobriété** : titre et texte limités (80 et 200 caractères), type d’alerte contrôlé ; le relais n’écrit aucun journal contenant un nom, un article ou un identifiant.
- [x] **Sans relais configuré** (variable du dépôt `RELAIS_URL` absente) ou hors ligne : l’app fonctionne comme avant, sans message d’erreur ; les deux réglages de Nous n’apparaissent pas.
- [x] **Tests** : `alertes.test.ts` (textes, regroupement des ajouts, envoi au passage en arrière-plan) et `relais.test.ts` (refus d’une origine, d’un type ou d’un appel sans jeton, filtrage de l’auteur et des réglages, envoi Cloud Messaging, suppression d’un jeton périmé) ; essai le 8 décembre 2026 avec le vrai projet Firebase et un relais simulé : l’app envoie « fait les courses » puis les ajouts regroupés au passage en arrière-plan, et Firestore accepte le jeton pour son foyer (200) et le refuse pour un autre (403).
- [x] **Le bon membre** (constat du 8 décembre 2026 : les deux téléphones enregistrés au nom du même membre, donc aucune alerte) : changer « Ce téléphone est celui de » dans Nous met aussi à jour l’enregistrement du téléphone ; un téléphone relié qui ne sait pas à qui il est demande « Qui utilise ce téléphone ? » sur Aujourd’hui, au lieu de passer en silence pour le premier membre. Diagnostic sans donnée personnelle : `.github/workflows/diagnostic.yml`.
- [ ] Essai réel avec deux téléphones, une fois le relais déployé par l’utilisateur (`docs/RELAIS.md`) et `RELAIS_URL` renseignée.

## Hors périmètre

Alertes pour les tâches (ajout, fin), le choix des listes suivies, les heures calmes, les alertes à soi-même sur un autre téléphone, les notifications sur ordinateur quand l’app n’est pas installée.
