# Brancher le relais des alertes (Cloudflare Workers)

Le relais envoie tout de suite « Hélène fait les courses », « a fini les courses » et les articles ajoutés aux autres téléphones du foyer (spec 011, ADR 0006). Gratuit, sans carte bancaire. Compter 10 minutes, sur un ordinateur.

Il faut que la synchronisation Firebase marche déjà (`docs/FIREBASE.md`).

## 1. Préparer la clé du compte de service

C’est le même fichier JSON que celui déposé dans le secret GitHub `FIREBASE_SERVICE_ACCOUNT`.

- Si tu l’as encore, garde-le sous la main.
- Sinon : console Firebase (https://console.firebase.google.com), projet **hometastic-a6321**, roue dentée en haut à gauche → **Paramètres du projet** → onglet **Comptes de service** → **Générer une nouvelle clé privée** → **Générer la clé**. Un fichier `.json` est téléchargé. L’ancienne clé reste valable : rien à changer côté GitHub.

Ne l’envoie à personne, ni dans la conversation : tu vas le coller toi-même dans Cloudflare.

## 2. Créer le compte Cloudflare

1. Va sur https://dash.cloudflare.com/sign-up, saisis ton e-mail et un mot de passe, puis confirme l’e-mail reçu.
2. Si Cloudflare propose d’ajouter un domaine ou de choisir une offre, passe : aucun domaine n’est nécessaire, l’offre **Free** suffit.

## 3. Créer le Worker

1. Dans le menu de gauche : **Compute (Workers)** → **Workers & Pages** (selon la version : **Workers et Pages**).
2. **Create** (Créer) → **Start with Hello World!** (Commencer avec « Hello World »).
3. Nom du Worker : `hometastic-relais`. Bouton **Deploy** (Déployer).
4. Au premier Worker, Cloudflare peut demander un sous-domaine `workers.dev` : choisis-en un (par exemple ton pseudo), il fera partie de l’adresse.

## 4. Coller le code du relais

1. Sur la page du Worker : **Edit code** (Modifier le code), en haut à droite.
2. Dans l’éditeur, sélectionne tout le contenu de `worker.js` (Ctrl + A) et efface-le.
3. Ouvre le code du relais : https://github.com/gharel/hometastic/blob/main/relais/worker.js, bouton **Copy raw file** (icône de copie au-dessus du code). Colle-le dans l’éditeur Cloudflare.
4. Bouton **Deploy** (Déployer) en haut à droite, puis reviens à la page du Worker (flèche en haut à gauche).

## 5. Déposer le secret

1. Page du Worker → onglet **Settings** (Paramètres) → section **Variables and Secrets** (Variables et secrets) → **Add** (Ajouter).
2. **Type** : **Secret**. **Variable name** : `FIREBASE_SERVICE_ACCOUNT` (exactement, en majuscules).
3. **Value** : ouvre le fichier `.json` de l’étape 1 avec le Bloc-notes, copie **tout** son contenu (de la première `{` à la dernière `}`) et colle-le.
4. **Deploy** (Déployer).

## 6. Vérifier et m’envoyer l’adresse

1. Onglet **Settings** → **Domains & Routes** : l’adresse ressemble à `https://hometastic-relais.<ton-sous-domaine>.workers.dev`.
2. Ouvre-la dans le navigateur : la page doit afficher `{"relais":"Hometastic","pret":true}`. `"pret":false` veut dire que le secret n’est pas pris : reprends l’étape 5.
3. Envoie-moi cette adresse (elle est publique, ce n’est pas un secret). Je la mets dans la variable du dépôt `RELAIS_URL` et je publie l’app.

## 7. Sur chaque téléphone, après la publication

Ouvre Hometastic depuis l’icône de l’écran d’accueil → **Nous** → **Notifications sur ce téléphone** : chacun coche ce qu’il veut recevoir, indépendamment des autres (**Rappels des tâches**, **Quand quelqu’un fait les courses**, **Quand un article est ajouté**). Accepter les notifications à la première case cochée.

## Mettre à jour le relais plus tard

Quand `relais/worker.js` change, refaire l’étape 4 (le secret reste en place).
