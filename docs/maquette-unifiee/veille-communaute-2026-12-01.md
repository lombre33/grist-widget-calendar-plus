# Veille de la communauté : demandes reliées aux fonctions de Calendar+

Relevé du 1er décembre 2026, en complément des 34 demandes déjà recensées dans [recensement-et-extensions.md](recensement-et-extensions.md). Celui-ci cherche surtout ce qui touche aux nouveautés du prototype v3 : réponses (Présent·e, Peut-être…), inscrits, attributs sur mesure, créneaux à pourvoir, présences d'équipe, exports.

Sources : le forum francophone (forum.grist.libre.sh), le forum de Grist Labs (community.getgrist.com) et les tickets GitHub de `gristlabs/grist-widget` et `gristlabs/grist-core`. Les fils ont été lus en entier ; les besoins sont résumés, pas cités.

## Ce que la communauté demande, et où le voir dans le prototype

| Besoin | Fils et tickets | Dans le prototype v3 | Jeu |
| --- | --- | --- | --- |
| Inscriptions et réponses, nombre et liste des inscrits en temps réel | F1, F2, F3 | boutons de réponse dans la carte et la fiche, compteurs, « Qui vient ? » ; écrits dans la table des réponses | PUI, Inst. |
| N'afficher que les sessions à venir | F2 | filtre « À venir seulement » | PUI |
| Places limitées, liste d'attente | F1, F2 | places « n / max », liste d'attente quand c'est plein | PUI |
| Réserver des créneaux, des stands ou des salles, voir les places vacantes | F3, E4 | vue Créneaux, « places à pourvoir seulement » ; ressources et conflits dans Équipe | Fest., Éq. |
| Invitation à ajouter à son agenda : .ics, QR code | F3, E7 | export .ics, « Mon programme » en .ics, QR code dans la fiche | PUI |
| Une ligne par personne et une colonne par jour pour les congés | F11 | vue Équipe | Éq. |
| Vues de planning sur une période (Gantt, absences) | F8, F9 | Équipe, Créneaux, Année ; le Gantt reste à Tuesday | Éq., Fest. |
| Étiquettes, couleurs, marques sur une ligne | E12 | attributs sur mesure (modèle Tag), colonnes Grist créées sur geste ; couleurs des Choix | tous |
| Comptages et indicateurs (par créneau, par événement) | F1, F11 | Bilan (comptes de lignes), tension des créneaux, présent·es par jour ; Grist-BI pour le reste | PUI, Éq. |
| Semaine au lundi, ouverture sur aujourd'hui, 24 h, langue | E10, G153, G193 | réglages d'affichage ; ouverture sur aujourd'hui | tous |
| Choisir la fiche ouverte au double clic | G1645 | « Ouvrir dans Grist » depuis la fiche ; le choix de la page reste à prévoir | tous |
| Habiller le calendrier (CSS, lisibilité d'un événement seul) | G187, G1756 | jetons du kit, identité du macro-événement | PUI |
| Événements récurrents, tâches planifiées, rappels | E5, E6, G1401 | hors du prototype : récurrence en lecture au palier 4, rappels confiés à Automation+ | |
| Heures d'été et d'hiver, fuseaux | G159, G1556, G2689 | hors du prototype : à tester dans le labo de GFS (vrai Grist) | |
| Formulaires de saisie pré-remplis par l'URL | F2, G1544 | « Proposer un événement » et « Demander une absence » ouvrent Form+ | PUI, Éq. |

Ce qui ressort : les réponses et les inscrits (trois fils, dont le plus aimé du relevé) et les créneaux à pourvoir sont des demandes réelles. Aucune n'a aujourd'hui de widget qui les couvre sans formule ; c'est l'endroit où Calendar+ apporte le plus.

## Les fils lus

**Forum francophone**

- **F1** [Sondage de réunion type Doodle, avec nombre et liste des inscrits en temps réel](https://forum.grist.libre.sh/t/comment-creer-un-sondage-de-reunion-type-doodle-dans-grist-avec-nombre-et-liste-des-inscrits-en-temps-reel/4128) (juillet 2026, 3 réponses, 6 « J'aime ») : chaque créneau affiche le nombre et les noms des inscrits ; fait avec des formules, une réponse demande un modèle prêt à l'emploi.
- **F2** [Inscriptions à des formations, avec questionnaire de satisfaction](https://forum.grist.libre.sh/t/modele-grist-pour-des-inscriptions-a-des-formations-avec-questionnaire-de-satisfaction/2368) (décembre 2025, 4 réponses) : sessions à venir dans le formulaire, sessions passées dans le questionnaire, session pré-remplie par l'URL.
- **F3** [Demandes de rendez-vous par e-mail](https://forum.grist.libre.sh/t/creation-de-demandes-de-rendez-vous-par-email/1933) (octobre 2025, 3 réponses) : activité, salle, intervenant et créneau ; envoyer une invitation prête (.ics, .eml).
- **F8** [Simple Gantt, widget de planning basé sur vos tables](https://forum.grist.libre.sh/t/simple-gantt-widget-de-planning-base-sur-vos-tables/3401) (mars 2026) : Gantt sans bibliothèque, trait d'aujourd'hui, dépendances ; un outil de tâches, pas un agenda.
- **F9** [Widget Gantt, Grist dans un CHU](https://forum.grist.libre.sh/t/widget-gantt-grist-dans-un-chu-organisation-des-donnees/2123) (novembre 2025) : planning de projets, gestion des congés, organisation des espaces dans un établissement public.
- **F11** [Liste de présence](https://forum.grist.libre.sh/t/liste-de-presence/3595) (avril 2026, 2 réponses) : congés de l'équipe, une ligne par personne et une colonne par jour sur six mois, plutôt qu'un calendrier.

**Forum de Grist Labs**

- **E4** [Creating a booking plan](https://community.getgrist.com/t/creating-a-booking-plan/12396) (octobre 2025, 4 réponses) : réserver des stands par week-end et par événement, grille des places vacantes ; résolu avec un widget de frise.
- **E5** [My top 5 requested features](https://community.getgrist.com/t/my-top-5-requested-features-for-grist/14112) (août 2026) : déclencher une automatisation à une date (rappels d'échéance), listes de choix réutilisables, formulaires internes.
- **E6** [Repeating tasks](https://community.getgrist.com/t/repeating-tasks/3241) (septembre 2023) : tâches périodiques créées d'elles-mêmes ; pas de planification native.
- **E7** [Issue with widget and vCalendar](https://community.getgrist.com/t/issue-with-widget-and-vcalendar/14029) (juillet 2026, sans réponse) : un QR code « Ajouter à l'agenda » fabriqué par formule s'affiche comme du texte.
- **E10** [Calendar improvements for European locales](https://community.getgrist.com/t/widget-calendar-improvements-for-european-non-us-locales/13756) (mars 2026, 3 réponses) : ouverture sur aujourd'hui, lundi en premier, 24 h ; PR #198 à #201 sur `gristlabs/grist-widget`.
- **E12** [Mark, symbol, color or tag for a table entry](https://community.getgrist.com/t/mark-symbol-color-or-tag-marking-for-a-specific-table-entry/5479) (juin 2024) : marquer une ligne ; réponse : Choix, Liste de choix et mise en forme conditionnelle.

**Tickets GitHub**

- `gristlabs/grist-widget` : **G153** semaine qui commence le lundi (ouvert, 4 réactions) ; **G193** pas d'ouverture sur aujourd'hui (ouvert) ; **G187** CSS du calendrier (ouvert) ; **G159** décalage d'heure été/hiver (fermé) ; #166 bibliothèque du calendrier plus maintenue (ouvert).
- `gristlabs/grist-core` : **G1645** choisir la page ouverte au double clic (ouvert) ; **G1756** un événement seul mal lisible (ouvert) ; **G1401** CRON, SCHEDULE, REPEAT (ouvert) ; **G1556** heure d'été dans le calendrier (fermé) ; **G1544** passer les paramètres de l'URL au widget (ouvert) ; **G2689** filtre de dates à l'ouest de UTC (ouvert).

## Ce que ça change

- Rien à retirer du prototype : chaque fonction nouvelle de la v3 répond à au moins un fil.
- À ajouter au backlog : choisir la page ouverte depuis la fiche (G1645) et tester les changements d'heure dans le labo (G159, G1556, G2689).
- Les fils F1 et F11 sont de bons terrains de test : leurs auteurs décrivent exactement les vues Réponses et Équipe.
