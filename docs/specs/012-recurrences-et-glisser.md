# 012 : récurrences courantes, heures et glisser plus clair

## Contexte

Demandes du 9 décembre 2026 : « ajouter une récurrence en mode tous les jours, tous les 2 jours, les jours ouvrés, 3 fois par semaine, etc. », « améliore les heures, avec 8 h, 13 h, 17 h et sinon un pas de 5 minutes », « ajoute des icônes terminé et reporté quand on glisse les tâches et autres éléments glissables ». Plan validé le même jour, avec les deux formes de « 3 fois par semaine » (jours fixes et « quand on veut »).

## Critères d’acceptation

- [x] **Répéter visible** sous l’heure (plus dans « Plus d’options ») : Jamais, Tous les jours, Un jour sur deux, Jours ouvrés, Certains jours (L M M J V S D), Toutes les semaines, Toutes les 2 semaines, Tous les mois (le même jour, ou le même jour de la semaine : « le 2e mardi »), Tous les ans, X fois par semaine ou par mois (quand on veut), Personnalisé (tous les N jours, semaines, mois, ans), Après la dernière fois, Au kilométrage (véhicules).
- [x] **Prochaine échéance** : jours fixes, le prochain jour coché (toutes les N semaines si demandé) ; jours ouvrés sans samedi ni dimanche ; « 2e mardi » (ou « dernier mardi ») du mois suivant ; le 31 devient le dernier jour d’un mois plus court ; les périodes déjà passées sont sautées.
- [x] **X fois quand on veut** : la tâche reste à faire avec « 1 sur 3 cette semaine » (ou « ce mois-ci ») ; son échéance est la fin de la période (dimanche, ou dernier jour du mois) ; une fois les X faites, elle revient pour la période suivante ; une période ratée ne reste pas en retard, le compteur repart à zéro.
- [x] **Saisie rapide** : « tous les jours », « chaque jour », « un jour sur deux », « tous les 2 jours », « en semaine », « jours ouvrés », « le lundi et le jeudi », « tous les lundis », « 3 fois par semaine », « 2 fois par mois », « toutes les semaines », « tous les mois », « tous les 15 du mois », « tous les ans » ; la règle s’affiche dans « Compris ».
- [x] **Heures** (publié le 9 décembre) : 8 h, 13 h, 17 h d’un geste, sinon heure et minutes de 5 en 5 ; une heure sans date vaut pour aujourd’hui.
- [x] **Glisser avec icônes** : vers la droite, fond vert, coche et « Terminer » (« Terminer, prochaine le … » pour une tâche répétée) ; vers la gauche, fond miel, calendrier et « Reporter » ; une fois le seuil passé, l’icône grossit et le fond passe en couleur pleine : relâcher agit (« Relâchez pour … » ne tenait pas à 320 px, la ligne ne dévoile que 80 à 150 px ; le détail « prochaine le … » n’apparaît qu’à ce moment). Partout où il y a des tâches, et sur les listes à cocher : vers la droite « Cocher », vers la gauche « Retirer » (avec « Annuler »). Mouvement réduit respecté ; les boutons restent pour le clavier et VoiceOver.
- [x] **Compatibilité** : anciennes tâches et sauvegardes inchangées ; règles Firestore et rappels inchangés.
- [x] **Tests** : `recurrence` (jours fixes, jours ouvrés, rang dans le mois, fin de mois, compteur, période ratée), saisie rapide, e2e (Répéter, glisser avec icônes, liste à cocher), axe dans les deux thèmes, 320 px.

## Hors périmètre

Exceptions ponctuelles (sauter une occurrence), fin de récurrence (« jusqu’au »), jours fériés.
