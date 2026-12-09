# AGENTS.md : Hometastic (organisation du foyer)

Consignes pour les agents de code (Claude Code, Codex, Copilot…) et pour les humains qui travaillent sur ce dépôt. Le produit est décrit dans `docs/PLAN.md`, l’analyse des applications existantes dans `docs/BENCHMARK.md`, **toutes les décisions dans `docs/DECISIONS.md`** (registre) et les décisions structurantes dans `docs/adr/`.

Les demandes explicites de l’utilisateur priment sur ce document.

## État du projet

**Cadrage validé** le 25 novembre 2026 : plan, conception (briques, ADR 0003), santé chiffrée (ADR 0004), charte et maquette (`maquette/index.html`). Exigence n°1 : liste de courses et tâches synchronisées entre les deux téléphones dès le lot 1. **Livré le 25 novembre 2026** : les quatre briques, puis animaux, finances et sorties (specs 001 et 002), sur un téléphone à la fois (stockage local IndexedDB via le dépôt, santé chiffrée), **en ligne** sur https://gharel.github.io/hometastic/ (dépôt public `gharel/hometastic`). **Synchronisation (26 novembre 2026)** : Firebase Spark validé (ADR 0002, spec 004), `StockageFirestore` derrière l’interface `Stockage`, invitation par lien, règles dans `firestore.rules` ; rappels par GitHub Actions (ADR 0005). Le projet Firebase est créé **par l’utilisateur** en suivant `docs/FIREBASE.md` ; ses valeurs publiques vont dans les variables du dépôt (`FIREBASE_CONFIG`, `FIREBASE_VAPID`, `RAPPELS_ACTIFS` ; `FIREBASE_CONFIG` accepte l’objet copié de la console ou du JSON, et une valeur invalide arrête le build, décision 77), le compte de service dans le secret `FIREBASE_SERVICE_ACCOUNT` (jamais dans la conversation ni le dépôt). Sans ces variables, l’app reste locale. **Renommée Hometastic le 26 novembre 2026** (spec 006, logo « maison étincelante ») avec un bouton « Installer » (écran d’accueil d’iPhone et d’Android) ; dossier `www/hometastic`. Les identifiants internes gardent `nid` (base IndexedDB, clés locales `nid:`, format de sauvegarde, illustrations `nid-…`, fichiers `src/styles/nid.css` et `src/icones/nid.ts`) : ne pas les renommer, les données des téléphones en dépendent. **Foyers d’une à six personnes** (« Ajouter une personne » au premier lancement ; spec 007). **Courses et À faire plus rapides (2 décembre 2026)** : menu « Plus d’actions », grille unique, « Annuler », mode magasin et « Faire les courses » (spec 008) ; glisser pour terminer ou reporter, saisie rapide, étapes, pastille de l’icône, préparatifs de voyage (spec 009). **Alertes du foyer (8 décembre 2026, spec 011, ADR 0006)** : « fait les courses », courses terminées et articles ajoutés, envoyés par un relais Cloudflare Workers (`relais/worker.js`, déployé par l’utilisateur avec `docs/RELAIS.md`, secret `FIREBASE_SERVICE_ACCOUNT` dans le Worker) ; adresse dans la variable du dépôt `RELAIS_URL` ; sans elle, rien ne change. Reste l’essai sur les deux iPhone. **Récurrences courantes et glisser plus clair (9 décembre 2026, spec 012)** : jours ouvrés, certains jours, Ne jour du mois, X fois par semaine « quand on veut », saisie rapide ; icône et verbe sous le doigt en glissant, aussi sur les listes à cocher. **Durées et charge (9 décembre 2026, spec 013, ADR 0007)** : tableau des durées courantes, durées apprises, pénibilité, lessive à deux, courses chronométrées, « Nos habitudes » dans Analyse (collection `habitudes`, base locale en version 2). **Fiche de tâche, tâche à plusieurs, Analyse en tableau (9 décembre 2026, spec 014)** : « Fait par » plusieurs personnes (`Passage.avec`, temps partagé), « À plusieurs ? » après avoir coché, Dernières fois corrigeables.

## Git et publication

- Dépôt public `gharel/hometastic`. La branche `main` est publiée sur https://gharel.github.io/hometastic/ par `.github/workflows/pages.yml` (check, tests e2e, build puis publication) : **un envoi sur `main` est une publication**. Vérifier le workflow et la page publiée avant d’annoncer un déploiement réussi.
- Actions épinglées par SHA (commentaire avec la version), comme dans Fournée.
- `.github/workflows/rappels.yml` tourne toutes les 15 minutes quand `RAPPELS_ACTIFS` vaut `oui` ; ses journaux sont publics : `outils/rappels.mjs` n’y écrit que des nombres, jamais un titre, un nom ni un identifiant de foyer.
- Ne pas committer `node_modules/`, `dist/`, rapports de tests, `.env`, identifiants ni réglages d’IDE ; aucune donnée réelle (foyer fictif « Guillaume et Hélène », animaux Martine et Rookie).
- Fins de ligne LF (`.gitattributes`). Pas de `push --force`, de `reset --hard` ni de réécriture d’historique sans demande explicite.

## Le produit

Une application web responsive (téléphone d’abord), installable (PWA), partagée en temps réel entre les membres d’un foyer : liste de courses à tuiles illustrées, tâches du foyer (échéances, rappels, récurrences, assignation), fiches suivies dans le temps (maison, véhicules, personnes et enfants, papiers) et projets datés (voyages, travaux), répartition de la charge mentale. Tout se construit avec quatre briques : Liste, Tâche, Fiche, Projet (plus Document, Modèle, Domaine). Fonctionne hors ligne. Sans publicité ni télémétrie. Interface et contenus en français.

## Organisation

```
maquette/index.html   Maquette de cadrage (DM Sans, crème), gardée pour mémoire : plus la référence visuelle (décision 73)
src/main.tsx          Entrée : styles, choix du stockage (IndexedDB, ou Firestore si le téléphone est relié), service worker
src/app/              Coque (en-têtes, navigation, bouton Ajouter), état (signaux), routage, thème, installation, icônes Lucide
src/ecrans/           Un composant Preact par écran : Aujourdhui, Courses, Catalogue, AFaire, Foyer, Fiche, Projet, Nous, Analyse, Synchro, Rejoindre
src/composants/       Formulaires et feuilles de saisie, choix d’icônes, carte « Installer », composants communs
src/domaine/          Logique pure, sans DOM ni réseau : types des briques, catalogue (produits, synonymes, rayons), tâches et projets, dates, durées et récurrences, rappels, analyse et équilibre, membres, modèles, sorties, montants, typographie
src/donnees/          Interface Stockage (Dexie, mémoire, Firestore) et dépôt (export et import JSON) ; synchro/ : configuration Firebase, connexion, invitation, notifications
src/chiffrement/      Chiffrement de la santé (Web Crypto, AES-GCM), clé du foyer, code de secours (ADR 0004)
src/icones/           Illustrations du catalogue : Fluent (fluent.json, généré) et dessinées pour Hometastic (nid.ts)
src/styles/           socle-shadcn.css (copie du maître, à ne pas modifier ici), nid.css (marque, jetons, composants), app.css (composants propres à l’app)
public/               Favicon et notifications-sw.js (rappels reçus par le service worker)
outils/               Scripts : icônes du catalogue, espaces insécables, envoi des rappels, ancienne extraction de la charte
tests/domaine/        Vitest + fast-check : logique pure, dépôt et chiffrement de la santé, invitation, configuration Firebase
tests/e2e/            Playwright + axe-core : parcours, écrans × 2 thèmes, captures de docs/captures/
docs/                 PLAN.md, BENCHMARK.md, FIREBASE.md, DECISIONS.md (registre), adr/ (décisions structurantes), specs/ (une par fonctionnalité), captures/
relais/worker.js      Relais Cloudflare des alertes du foyer (ADR 0006), collé dans le tableau de bord Cloudflare
firestore.rules       Règles d’accès de Firestore, à coller dans la console Firebase (ADR 0002)
.github/workflows/    pages.yml (check, e2e, build, publication) et rappels.yml (toutes les 15 minutes)
```

## Commandes

Outils : `node outils/icones.mjs` (télécharge les icônes Fluent du catalogue dans `src/icones/fluent.json`, sauf les `nid-…` dessinées à la main), `node outils/espaces.mjs <fichiers>` (échappe les espaces insécables écrites en dur), `node outils/extraire-css.mjs` (reprenait la charte de la maquette ; obsolète depuis le socle commun : ne plus le relancer, il écraserait `src/styles/nid.css`), `node outils/rappels.mjs` (envoi des rappels, lancé par GitHub Actions ; exige `FIREBASE_SERVICE_ACCOUNT`).

| Commande           | Rôle                                                                        |
| ------------------ | --------------------------------------------------------------------------- |
| `npm run dev`      | Serveur de développement Vite                                               |
| `npm run check`    | ESLint, Prettier, TypeScript, Vitest (avant commit)                         |
| `npm run test:e2e` | Build puis Playwright + axe, 5 écrans et les fiches × 2 thèmes (avant push) |
| `npm run build`    | Build de production dans `dist/`                                            |

`npm run test:e2e` régénère les captures `docs/captures/app-*.png` : les regarder, puis les committer avec le changement d’interface qui les modifie (commit à part s’il y a plusieurs sujets).

## Façon de travailler

1. **Lire avant d’écrire** : `docs/PLAN.md`, la spec concernée dans `docs/specs/` et les fichiers touchés.
2. **Une fonctionnalité = une spec courte** (`docs/specs/NNN-nom.md` : contexte, critères d’acceptation vérifiables, hors périmètre), validée par l’utilisateur, **puis les tests, puis le code**.
3. **Toute décision** (nouvelle ou changée) = une ligne datée dans `docs/DECISIONS.md` ; une décision structurante (dépendance d’exécution, service hébergé, format de données, sécurité, hébergement) a aussi son ADR dans `docs/adr/NNNN-titre.md`. Ne pas rediscuter une décision validée sans demande de l’utilisateur.
4. **Briques d’abord** : une fonctionnalité s’exprime avec Liste, Tâche, Fiche, Projet, Document, Modèle, Domaine (ADR 0003) ; une nouvelle brique demande un ADR.
5. **Petits changements ciblés**, un sujet par commit. Fonctions pures dans `src/domaine/`, effets de bord aux bords. L’interface ne parle jamais directement au service de synchronisation : elle passe par le dépôt.
6. **Sous-agents** seulement si l’utilisateur le demande ; leur attribuer des fichiers distincts.
7. **Ce fichier est la mémoire partagée du projet** : le mettre à jour quand une règle ou une commande change, en restant court. `CLAUDE.md` ne fait que l’importer.
8. **Rendre compte honnêtement** : ce qui a changé, ce qui a été vérifié, ce qui ne l’a pas été. Ne jamais annoncer un parcours navigateur, un test, une notification reçue ou un déploiement non exécuté.

## Règles

- **Français partout** : identifiants, commentaires, textes affichés, messages de commit (Conventional Commits : `feat(courses): …`, `fix(taches): …`).
- **Typographie** : apostrophe ’, guillemets « », points de suspension … ; pas de tiret cadratin ni demi-cadratin. Espaces ordinaires dans les sources : la fonction de typographie (`src/app/typographie-dom.ts`) les rend insécables à l’affichage, dans le texte comme dans les attributs `aria-label`, `title` et `placeholder` (2 décembre 2026).
- **Socle commun des applis perso** (décidé le 1er décembre 2026 : les six applis de https://gharel.github.io/perso/ harmonisées sur shadcn/ui ; remplace la charte propre à l’appli) : `src/styles/socle-shadcn.css` est une copie du maître `perso/socle/socle-shadcn.css`, à ne pas modifier ici (le modifier dans `perso`, puis le recopier dans les six applis). Inter (`@fontsource-variable/inter`, choisie le 1er décembre 2026 pour sa sobriété), fond neutre blanc ou presque noir, contrôles de 36 px (44 px au doigt), rayons 8 px (contrôles), 14 px (cartes) et 12 px (pastilles), boutons principal, contour, fantôme et destructif, onglets shadcn pour les choix exclusifs, libellés en casse de phrase (aucun surtitre en capitales), barre latérale dès 900 px et onglets en bas sur téléphone, bouton de thème fantôme en haut à droite. L’appli ne pose que sa couleur de marque (`--marque`, `--marque-sombre`) et ses couleurs de données. Liste des corrections : `perso/docs/harmonisation-shadcn.md`. Hometastic garde son bleu nuit `#22416A` (marque et tuiles à acheter), le miel `#F2B33D` en accent et les couleurs des membres (six au plus, spec 007) ; décision n° 73. La maquette n’est plus la référence visuelle.
- **Icônes** : interface en Lucide (ISC), décoratives (`aria-hidden`). Articles de courses en illustrations **Fluent Emoji Flat** (MIT), extraites au build dans un sprite SVG : c’est la seule exception à la règle « pas d’emoji », et il ne s’agit jamais de caractères emoji dans le texte. Quand Fluent n’a pas l’objet (vis, colle, mastic, déodorant…), illustration **dessinée pour Hometastic** dans le même style (aplats, 32 × 32, teintes Fluent) dans `src/icones/nid.ts`, préfixe `nid-`. **Chaque produit du catalogue a une illustration** (test) et chaque illustration dessinée sert à un produit. Chaque tuile a un nom lisible par les lecteurs d’écran.
- **Couleurs** : uniquement des jetons (`--fond`, `--texte`, `--primaire`, `--rayon-<nom>`, `--membre-<n>`…), définis en clair et en sombre. Contraste AA vérifié pour tout texte (4,5:1) et toute bordure de contrôle (3:1). La couleur d’un membre n’est jamais la seule information (initiale ou nom à côté).
- **Thème commun aux outils de gharel.github.io** (règle « Thème commun aux outils » de `www/pro/AGENTS.md`) : clé `skazy-outils:theme`, bouton `#bouton-theme` à trois états, `<meta name="darkreader-lock" />` après `<meta name="color-scheme" content="light dark" />` contre le mode nuit de Brave sur iPhone.
- **Responsive** : barre d’onglets en bas sur téléphone (zones sûres `env(safe-area-inset-*)`), barre latérale à partir de 900 px. Cibles d’au moins 44 px. Aucun défilement horizontal de la page.
- **Accessibilité** : WCAG 2.2 AA, navigation au clavier, focus visible, `prefers-reduced-motion` respecté, une seule `h1` par écran, focus sur la `h1` après un changement d’écran, essai VoiceOver sur iPhone.
- **Données et vie privée** : aucune publicité, aucune télémétrie, aucune ressource distante à l’exécution hors service de synchronisation (polices et icônes auto-hébergées). Règles d’accès côté serveur : un membre ne lit et n’écrit que dans son foyer. Export et import JSON versionnés ; un import invalide est refusé sans rien écraser. Aucun secret dans le dépôt.
- **Santé chiffrée (ADR 0004)** : tout contenu de santé (rendez-vous médicaux, vaccins, traitements, allergies, mesures, ordonnances, notes) est chiffré sur le téléphone (AES-GCM, clé du foyer) **avant** tout envoi ; le serveur ne reçoit jamais de texte santé lisible, seulement l’heure des rappels. Notifications et flux ICS : « Rappel santé », sans détail. Jamais de donnée de santé réelle dans le dépôt, les tests, les journaux ou les captures. Les informations sont saisies par les parents ; ne jamais présenter l’application comme un avis médical ou un calendrier officiel.
- **Pilules** : rayons du socle, 8 px (`--radius-md`) pour une pilule qui est un contrôle (choix, filtre, membre) et 12 px (`--radius-pastille`) pour une pastille d’information, jamais `999px` ; hauteur des contrôles du socle (44 px au doigt) ; vérifier à 360 px qu’un libellé long passe proprement sur deux lignes (marge intérieure, rien de collé aux bords, aucun débordement).
- **Ton** : l’équilibre du foyer est montré sans classement ni reproche ; pas de compétition par défaut.
