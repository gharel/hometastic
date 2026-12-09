# 014 : fiche de tâche repensée, tâche faite à plusieurs, analyse plus lisible

## Contexte

Demande du 9 décembre 2026 : « revois l’écran de modification de tâche au niveau design et UX », « ajoute de pouvoir attribuer la résolution de la tâche aux personnes du foyer : Hélène m’a aidé à finir une tâche, donc le temps doit être réparti entre nous deux », « revois les détails d’analyse, qui est bof niveau design ». Plan validé le même jour (« Oui, vas-y »).

## Critères d’acceptation

- [x] **Fiche d’une tâche** : titre en grand ; pour une tâche existante, bloc « Faite » avec « Fait par » (une pastille par personne, plusieurs possibles, moi coché d’office) et « Terminer » ; « Quand » (raccourcis de date, autre date, heure, Répéter) ; « Pour » ; « Étapes » visibles dès qu’il y en a, avec l’initiale de qui a coché ; « Détails » replié (rattachement, durée, pénibilité, montant, note, santé) ; « Dernières fois » pour une tâche répétée (date, qui, durée), un passage se corrige d’un geste (qui l’a fait) ; barre du bas toujours visible avec « Enregistrer » en pleine largeur ; « Supprimer » en lien rouge discret. La création garde le même ordre, sans « Faite » ni historique.
- [x] **Faite à plusieurs** : le temps est partagé à parts égales entre les personnes choisies, sauf étapes cochées par chacun (spec 013). Après un glisser ou une case cochée, le message propose « Annuler » et « À plusieurs ? », qui ouvre le choix des personnes. Un passage déjà noté peut être réattribué.
- [x] **Analyse** : « Ce mois-ci », une carte par personne (temps en grand, charge, part de la barre) et une phrase d’équilibre ; « Tâche par tâche », un tableau (une ligne par tâche, une colonne par personne, plus gros écarts en haut, valeur la plus forte en gras, habitudes marquées) qui remplace « Le détail » et « Ce qui fait la différence » (au-delà de trois personnes : une liste par personne) ; « Pour rééquilibrer » aéré ; charge mentale et domaines plus sobres ; six derniers mois en petites colonnes, mois vides masqués. Plus de carte dans une carte.
- [x] Accessibilité : tableau avec en-têtes, pastilles « Fait par » en boutons à état, focus visible, axe sans erreur dans les deux thèmes, rien ne déborde à 320 px.
- [x] Tests : domaine (parts égales, réattribution, tableau par tâche), e2e (fiche, fait par, À plusieurs, analyse).

## Hors périmètre

- Parts inégales saisies à la main (au-delà des étapes).
- Historique au-delà des 10 derniers passages dans la fiche.
