# ADR 0006 : relais Cloudflare Workers pour les alertes immédiates

- Statut : **accepté** (choix de l’utilisateur le 8 décembre 2026 : « ok pour l’option A »)
- Date : 2026-12-08

## Contexte

Spec 011 : prévenir les autres membres en quelques secondes quand quelqu’un fait les courses ou ajoute des articles. Envoyer une notification par Firebase Cloud Messaging exige le compte de service du projet, qui ne doit jamais se trouver dans l’app (dépôt public, code lisible par tous). La formule Spark n’a pas de Cloud Functions (ADR 0002) et la tâche GitHub des rappels ne passe que toutes les 15 minutes (ADR 0005).

| Option                               | Délai             | Coût et contraintes                                                             |
| ------------------------------------ | ----------------- | ------------------------------------------------------------------------------- |
| **A. Cloudflare Worker** (retenue)   | Quelques secondes | Gratuit (100 000 appels par jour), sans carte bancaire ; un compte Cloudflare   |
| B. Tâche GitHub des rappels          | 15 minutes et +   | Gratuit, rien à créer ; trop tard pour « je fais les courses »                  |
| C. Firebase Blaze et Cloud Functions | Quelques secondes | Carte bancaire obligatoire, aucun plafond de dépense garanti (contraire à 0002) |

## Décision

- Un Worker Cloudflare, `relais/worker.js` (un seul fichier, aucune dépendance, Web Crypto), reçoit `POST /alerte` de l’app : identifiant du foyer, type (`courses-debut`, `courses-fin`, `ajouts`), auteur, titre, texte, lien, étiquette.
- **Preuve d’appartenance sans nouvelle règle** : l’app joint son jeton de connexion Firebase (compte anonyme) ; le relais lit `foyers/{id}/appareils` par l’API REST de Firestore **avec ce jeton**, donc sous les règles existantes : un téléphone qui n’est pas membre reçoit un refus. Le compte de service n’est utilisé que pour obtenir un accès Cloud Messaging (portée `firebase.messaging`).
- Destinataires : les téléphones des autres membres dont le réglage accepte ce type d’alerte (`alertes.courses`, `alertes.ajouts`). Jetons périmés supprimés avec le jeton de l’appelant.
- Origines acceptées : `https://gharel.github.io` et `http://localhost:*`. Corps limité à 4 Ko, titre 80 caractères, texte 200.
- Secret `FIREBASE_SERVICE_ACCOUNT` déposé **par l’utilisateur** dans les réglages du Worker (jamais dans la conversation ni le dépôt). L’adresse publique du Worker va dans la variable du dépôt `RELAIS_URL`, passée au build en `VITE_RELAIS_URL`.
- Déploiement par copier-coller dans le tableau de bord Cloudflare (`docs/RELAIS.md`) ; une mise à jour du relais se fait de la même façon.

## Conséquences

- Gratuit à cette échelle, sans moyen de paiement. Un deuxième service hébergé à surveiller, mais sans état ni base : le perdre coupe seulement les alertes immédiates, l’app et les rappels continuent.
- Les textes (prénom, nom de liste, noms d’articles) passent par Cloudflare puis Google pour l’envoi ; aucune donnée de santé (les courses n’en contiennent pas, ADR 0004).
- Un membre peut envoyer des alertes à son propre foyer, pas à un autre.
- Le même relais pourra servir d’autres alertes (tâches) ou remplacer la tâche GitHub des rappels avec un déclencheur programmé Cloudflare.
