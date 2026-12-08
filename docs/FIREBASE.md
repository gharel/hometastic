# Brancher Firebase (synchronisation et rappels)

Guide pas à pas pour relier Hometastic à **votre** projet Firebase, formule **Spark** (gratuite, sans carte bancaire). Compter 15 minutes. Tout se fait dans la console Firebase (https://console.firebase.google.com) avec votre compte Google, puis dans les réglages du dépôt GitHub `gharel/hometastic`.

Ce que le dépôt attend à la fin :

| Où (Settings → Secrets and variables → Actions) | Nom                        | Valeur                                                 | Étape |
| ----------------------------------------------- | -------------------------- | ------------------------------------------------------ | ----- |
| Onglet **Variables**                            | `FIREBASE_CONFIG`          | l’objet `firebaseConfig` de la console (publique)      | 4, 7  |
| Onglet **Variables**                            | `FIREBASE_VAPID`           | la clé Web Push publique                               | 5, 7  |
| Onglet **Variables**                            | `RAPPELS_ACTIFS`           | `oui`                                                  | 7     |
| Onglet **Secrets**                              | `FIREBASE_SERVICE_ACCOUNT` | tout le fichier JSON du compte de service (**secret**) | 6     |

Les valeurs des étapes 4 et 5 sont **publiques** : elles finissent dans l’app en ligne, et la sécurité vient des règles de l’étape 3. Vous pouvez créer les variables vous-même (étape 7) ou me les envoyer. Le compte de service (étape 6) est **secret** : ne me l’envoyez jamais, déposez-le vous-même dans GitHub.

Sans ces variables, l’app en ligne reste locale : tout fonctionne sur un téléphone, sans partage.

## 1. Créer le projet

1. « Créer un projet », nom : `hometastic`.
2. **Désactiver Google Analytics** (Hometastic n’a aucune télémétrie).
3. Rester en formule **Spark** : ne jamais passer à Blaze (il demanderait une carte bancaire). Contrôle : « Spark » s’affiche en bas du menu de gauche.

## 2. Connexion anonyme

Chaque téléphone a un compte anonyme, invisible pour vous ; il devient membre du foyer en le créant ou avec le lien d’invitation.

1. Menu Build (Créer) → **Authentication** → Commencer.
2. Onglet « Méthode de connexion » → **Anonyme** → Activer → Enregistrer.
3. Onglet « Paramètres » → Domaines autorisés → **Ajouter un domaine** → `gharel.github.io` → Ajouter. Il n’y est jamais par défaut (la liste ne contient que `localhost` et les domaines `firebaseapp.com` et `web.app` du projet) ; sans lui, l’app en ligne ne peut pas se connecter.

## 3. Base Firestore et règles

1. Build → **Firestore Database** → Créer une base de données.
2. Édition Standard, emplacement **`australia-southeast1` (Sydney)**, le plus proche de Nouméa. Ce choix est définitif.
3. Démarrer en **mode production**.
4. Onglet **Règles** : remplacer tout le contenu par celui du fichier [`firestore.rules`](../firestore.rules) du dépôt, puis **Publier**.
5. Contrôle (facultatif) : dans le simulateur de règles, une lecture (`get`) de `/foyers/x` sans authentification est refusée.

## 4. Application web (configuration publique)

1. Roue dentée → Paramètres du projet → Général → « Vos applications » → icône Web `</>`.
2. Surnom : `Hometastic`. Ne pas cocher Firebase Hosting (l’app reste sur GitHub Pages).
3. Copier l’objet `firebaseConfig` affiché, de l’accolade ouvrante à l’accolade fermante. Il contient `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId` et `appId`.

Formats acceptés pour `FIREBASE_CONFIG`, sur une ou plusieurs lignes :

- l’objet tel que la console l’affiche, clés sans guillemets : `{ apiKey: "AIza…", authDomain: "hometastic-….firebaseapp.com", projectId: "…", storageBucket: "…", messagingSenderId: "…", appId: "1:…" }` ;
- le même avec `const firebaseConfig = … ;`, des commentaires, des guillemets simples ou une virgule finale, voire l’extrait entier avec ses lignes `import` et `initializeApp` ;
- le JSON strict : `{"apiKey":"AIza…","authDomain":"…","projectId":"…","storageBucket":"…","messagingSenderId":"…","appId":"1:…"}`.

`apiKey`, `authDomain`, `projectId` et `appId` sont obligatoires ; `measurementId`, s’il apparaît, est ignoré. Une variable renseignée mais illisible ou incomplète **arrête la publication** : l’étape « npm run build » du workflow échoue avec un message qui commence par `VITE_FIREBASE_CONFIG (variable du dépôt FIREBASE_CONFIG)` et dit ce qui ne va pas. Corriger la variable, puis relancer le workflow (étape 7).

## 5. Notifications (clé Web Push publique)

1. Paramètres du projet → onglet **Cloud Messaging**.
2. Vérifier que l’« API Firebase Cloud Messaging (V1) » est activée.
3. Section « Configuration Web » → Certificats Web Push → **Générer une paire de clés**.
4. Copier la clé affichée : une longue chaîne d’environ 87 caractères qui commence par `B`.

## 6. Compte de service pour les rappels (secret)

La tâche GitHub Actions qui envoie les rappels (`outils/rappels.mjs`) a besoin d’un accès serveur.

1. Paramètres du projet → onglet **Comptes de service** → « Générer une nouvelle clé privée » → un fichier JSON se télécharge.
2. Sur GitHub, dépôt `gharel/hometastic` → Settings → Secrets and variables → Actions → onglet **Secrets** → **New repository secret** :
   - Name : `FIREBASE_SERVICE_ACCOUNT`
   - Secret : tout le contenu du fichier JSON.

   Ou, dans un terminal où `gh` est connecté :

   ```powershell
   gh secret set FIREBASE_SERVICE_ACCOUNT --repo gharel/hometastic --body (Get-Content -Raw "$HOME\Downloads\hometastic-xxxx.json")
   ```

3. **Supprimer le fichier JSON** téléchargé.

## 7. Variables du dépôt, publication et vérification

1. Sur GitHub, même page, onglet **Variables** → **New repository variable**, trois fois :

   - `FIREBASE_CONFIG` : l’objet de l’étape 4 ;
   - `FIREBASE_VAPID` : la clé de l’étape 5 ;
   - `RAPPELS_ACTIFS` : `oui` (active la tâche « Rappels » toutes les 15 minutes).

   Ou, dans un terminal PowerShell où `gh` est connecté, avec l’objet de l’étape 4 dans le presse-papiers :

   ```powershell
   gh variable set FIREBASE_CONFIG --repo gharel/hometastic --body (Get-Clipboard -Raw)
   gh variable set FIREBASE_VAPID --repo gharel/hometastic --body "B…"
   gh variable set RAPPELS_ACTIFS --repo gharel/hometastic --body oui
   ```

   Ce sont des **variables**, pas des secrets : le workflow de publication les lit (`vars.FIREBASE_CONFIG`, `vars.FIREBASE_VAPID`) et les passe au build (`VITE_FIREBASE_CONFIG`, `VITE_FIREBASE_VAPID`) ; la tâche « Rappels » lit `vars.RAPPELS_ACTIFS`.

2. Actions → « Publication sur GitHub Pages » → **Run workflow** (ou attendre le prochain envoi sur `main`).
3. Contrôle : une fois la publication finie, l’écran Nous de https://gharel.github.io/hometastic/ propose **Activer la synchronisation**, et non plus « La synchronisation est prête dans l’app : elle s’activera dès que le projet Firebase du foyer sera branché ».
4. Actions → « Rappels » → **Run workflow**. Contrôle : le journal affiche « Rappels : 0 à l’heure, 0 notification(s) remise(s), 0 échec(s). » ; « skipped » signifie que `RAPPELS_ACTIFS` ne vaut pas `oui`, « FIREBASE_SERVICE_ACCOUNT manquant » que le secret de l’étape 6 manque.

## 8. Sur les téléphones

Sur iPhone, Hometastic ajoutée à l’écran d’accueil a **son propre stockage**, séparé de celui de Brave. Tout se fait donc **depuis l’icône**, jamais dans le navigateur : sinon le lien avec le foyer, la clé de santé et les rappels resteraient dans Brave, invisibles pour l’app installée.

1. **Installer d’abord**, sur chaque téléphone : dans Brave, ouvrir https://gharel.github.io/hometastic/, Partager → « Sur l’écran d’accueil » → Ajouter (passer par Safari si Brave ne le propose pas). Ouvrir ensuite Hometastic **depuis l’icône**.
2. **Téléphone de Guillaume**, depuis l’icône : Nous → **Activer la synchronisation**. Si ses données sont restées dans Brave, les exporter d’abord depuis Brave, puis « Restaurer une sauvegarde » au premier lancement de l’app installée. Le foyer est copié dans Firestore (la santé part chiffrée).
3. Nous → **Inviter Hélène** : la feuille de partage s’ouvre ; envoyer le lien par Messages ou WhatsApp. Ce lien donne accès au foyer **et à la clé de santé** : à n’envoyer qu’aux membres du foyer. Au-delà de deux personnes, le bouton s’appelle « Inviter » et le même lien sert pour chacune.
4. **Téléphone d’Hélène** : dans Messages, **appui long sur le lien → Copier**. Ne pas le toucher : il s’ouvrirait dans Brave, pas dans l’app installée.
5. Ouvrir Hometastic **depuis l’icône**. Au premier lancement, taper son prénom et valider : ce foyer provisoire sert seulement à entrer dans l’app et ne sera plus affiché.
6. Nous → champ « Ou collez le lien reçu » → coller → **Rejoindre** → **Rejoindre le foyer** → toucher son prénom. Ce qui était déjà dans l’app de ce téléphone n’est plus affiché (exporter avant si besoin).
7. **Rappels**, sur chaque téléphone, toujours depuis l’icône : Nous → cocher **Rappels des tâches** et accepter les notifications (chaque notification se coche à part, téléphone par téléphone). Sur iPhone, les notifications web ne marchent que dans l’app installée (iOS 16.4 ou plus).

## Bon à savoir

- **Gratuit** : 50 000 lectures et 20 000 écritures par jour, 1 Gio stocké ; un foyer en utilise une infime partie. Si un quota était dépassé, Firestore s’arrête jusqu’au lendemain, sans facture.
- **Rappels** : à l’heure de la tâche (8 h si aucune heure), dans le fuseau du foyer. GitHub lance la tâche toutes les 15 minutes, parfois avec quelques minutes de retard. Un rappel de santé dit seulement « Rappel santé ».
- **GitHub désactive** une tâche programmée après 60 jours sans activité sur le dépôt : un envoi (commit) ou « Enable workflow » dans l’onglet Actions la relance.
- **Quitter** : Nous → « Ne plus synchroniser ce téléphone ». Les données partagées restent pour l’autre téléphone.
- **Option** : dans Google Cloud Console → API et services → Identifiants, restreindre la clé d’API du navigateur aux sites `https://gharel.github.io/*`.
