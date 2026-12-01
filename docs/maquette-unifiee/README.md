# Maquette unifiée de Calendar+

Un seul widget, une seule barre, qui répond à plusieurs cahiers des charges : agenda d'événements (agenda partagé PUI), congés et présences, instances, bénévoles (Planning+ en extension). Travail de conception du 30 novembre et du 1er décembre 2026 ; rien n'est encore codé dans le widget.

Ce dossier sert aussi aux autres projets de GFS : Tuesday (même module de calendrier), Publipostage+ (exports), Form+ (saisie), Grist-BI (statistiques) et Planning+.

## Ce qu'il contient

| Fichier | Contenu |
| --- | --- |
| [recensement-et-extensions.md](recensement-et-extensions.md) | Le document de travail : réponses du porteur, 34 demandes des forums et de GitHub, paysage des widgets, études des extensions, interop avec les apps de GFS, enjeux, paliers et décisions. |
| [couverture.md](couverture.md) | Chaque fonctionnalité de chaque projet de départ et son état dans le prototype v4 : 81 présentes, 9 partielles, 5 à ajouter (toutes dans Planning+ ou la vue sur 12 mois), 13 confiées ou hors périmètre. |
| [veille-communaute-2026-12-01.md](veille-communaute-2026-12-01.md) | Les demandes de la communauté (12 fils de forum, 12 tickets GitHub) reliées aux fonctions du prototype. |
| [cdc-agenda-evenements-pui.md](cdc-agenda-evenements-pui.md) | Le cahier des charges de l'agenda partagé des événements innovation (PUI Bordeaux). |
| [captures/](captures/) | Les écrans du prototype, données fictives. 01 à 14 : v2 ; 15 à 27 : v3 ; 28 à 41 : v4. |
| [prototype/](prototype/) | Les sources : `ProtoV4.dc.html` (v4, la version à regarder), `ProtoComplet.dc.html` (v3), `Prototype.dc.html` (v2) et les planches de la v1. |

## Le prototype v4 (1er décembre 2026, après-midi)

Les fonctions de la v3, avec une interface allégée et le confort d'un agenda que tout le monde connaît déjà.

**Ce qui alourdissait la v3.**
- Quatre bandeaux empilés avant le calendrier : la barre, l'identité, les filtres, la sous-barre de la vue.
- Des filtres à trois endroits (pastilles, « Plus de filtres », colonne de gauche).
- Deux navigations parallèles (les vues, puis Mon programme et Bilan).
- Des boutons en texte partout, une fiche à neuf sections.

**Les principes de la v4.**
- **Une seule barre**, de 52 px : Aujourd'hui, la période, la recherche, Annuler et Rétablir, « Heures / Événements », la vue, Exporter, Réglages, puis le logo.
- **La colonne de gauche** porte tout ce qui trie : le bouton « Créer », le mini-calendrier, les agendas, les macro-événements, puis une section repliable par filtre (Pour qui ?, catégories, thématiques, statut, période). Elle se replie d'un clic.
- **Un menu des vues à plat** : Jour, Semaine, Mois, Année, Liste ; Équipe, Créneaux ; Mon programme, Bilan. Chaque vue a son raccourci (J, S, M, A, L) ; une vue indisponible reste grisée avec sa raison. Le même menu règle les week-ends, les numéros de semaine et la grille des heures.
- **Le bandeau d'identité** n'apparaît qu'avec un macro-événement, en une ligne, avec « Mon programme » et la croix pour en sortir.
- **Jour et Semaine en grille des heures**, comme Google Agenda : ligne « Journée » (tâches à cocher, absences), chevauchements côte à côte, ligne de l'heure, événements passés estompés, invitations sans réponse en contour.
- **« Événements »**, en haut à droite, ne montre que les événements, en cartes : c'est la vue de l'agenda PUI. Le jeu PUI s'ouvre ainsi.
- **Un clic sur une case vide crée**, dans toutes les vues : une bulle s'ouvre à côté (titre, durée, agenda ou catégorie), Entrée enregistre, « Plus d'options » ouvre le formulaire complet. Dans Équipe, une demi-journée crée une absence ; dans Créneaux, un créneau ; dans les Instances, une séance.
- **Quatre fiches à comparer** (bande du bas, « Fiche ») : Volet (celui de la v3), Bulle (près de l'événement, comme Google), Carte (fenêtre au centre avec l'affiche), Pleine page (deux colonnes). Elles montrent les mêmes informations.
- **Clavier** : J, S, M, A, L pour les vues, T pour aujourd'hui, les flèches pour la période, Échap pour fermer, Ctrl+Z et Ctrl+Maj+Z pour Annuler et Rétablir.
- **Maquette fluide** : elle prend toute la fenêtre ; « 700 × 400 » montre le panneau de Grist.

**Nouveau jeu de données, « Mon agenda ».** Un agenda classique : rendez-vous, réunions qui reviennent chaque semaine, tâches à cocher, invitations à accepter (Oui, Peut-être, Non), jours fériés d'une table reliée. Les agendas se rangent en trois groupes : les miens, ceux des équipes, ceux que des collègues partagent. On partage un agenda avec un groupe, un espace ou une personne de GFS, à trois niveaux (disponibilités, détails, modifier) ; on crée un agenda d'équipe rattaché à un groupe ou un espace ; on ajoute l'agenda d'un·e collègue. Un collègue qui ne partage que ses disponibilités apparaît en « Occupé », sans le détail.

## Les écrans v4

| | |
| --- | --- |
| ![Semaine en heures, Mon agenda](captures/28-v4-semaine-heures.png) | ![Création rapide au clic](captures/29-v4-creation-rapide.png) |
| ![Fiche en bulle](captures/30-v4-fiche-bulle.png) | ![Fiche en carte](captures/31-v4-fiche-carte.png) |
| ![Fiche en pleine page](captures/32-v4-fiche-pleine-page.png) | ![Fiche en volet](captures/33-v4-fiche-volet.png) |
| ![Menu des vues](captures/34-v4-menu-des-vues.png) | ![Partager un agenda](captures/35-v4-partage.png) |
| ![Agenda PUI, événements seulement](captures/36-v4-pui-evenements-seulement.png) | ![Agenda PUI en heures](captures/37-v4-pui-heures.png) |
| ![Congés : un clic crée une absence](captures/38-v4-conges-creation-absence.png) | ![Mois](captures/39-v4-mois.png) |
| ![Panneau de 700 × 400](captures/40-v4-panneau-700x400.png) | ![Fiche en bulle dans le panneau](captures/41-v4-panneau-fiche-bulle.png) |

## Le prototype v3 (1er décembre 2026, matin)

Toutes les fonctions prévues par les cahiers des charges, sauf le moteur d'affectation de Planning+, dans un seul fichier. Une bande de démonstration, sous le widget, change ce qu'il montre sans changer le code :

- **Données** : quatre jeux, même widget et mêmes fonctions.
  - *Agenda PUI* : la Semaine de l'innovation 2026 (30 événements réels du programme), des événements partenaires d'octobre à janvier, le Forum Innovation Santé, deux propositions en attente ; réponses Présent·e / Peut-être / Absent·e.
  - *Congés et présences* : une équipe de dix, absences avec circuit N+1 puis RH, ressources et conflits, jours fériés, soldes, échéances de Tuesday ; réponses Sur site / En visio / Absent·e.
  - *Instances* : cinq instances et leurs séances, ordre du jour, documents, décisions, quorum ; réponses Présent·e / Représenté·e / Excusé·e.
  - *Festival* : trois jours, seize bénévoles, six missions, Planning+ activé, Jour J.
- **Rôle** : Visite (lecture seule, tout grisé avec sa raison), Participation (répondre), Contribution (proposer), Gestion (publier, valider, créer des attributs).
- **Taille** : page entière ou panneau de 700 × 400.
- **Scénarios** : quelques gestes à faire par jeu de données ; chacun se coche quand il est fait. Ce sont les tests d'UI/UX demandés.

Vues : Jour, Semaine, Mois, Année, Liste (affiches, une ou deux colonnes), Équipe, Créneaux, Mon programme, Bilan. Chaque écriture (réponse, publication, déplacement, validation, affectation, attribut) passe par Annuler et Rétablir.

## Les écrans v3

| | |
| --- | --- |
| ![Semaine, Agenda PUI](captures/15-v3-semaine-agenda-pui.png) | ![Fiche d'un événement et réponses](captures/16-v3-fiche-evenement.png) |
| ![Liste en affiches](captures/17-v3-liste-affiches.png) | ![Mois](captures/18-v3-mois.png) |
| ![Mon programme](captures/19-v3-mon-programme.png) | ![Bilan](captures/20-v3-bilan.png) |
| ![Export LinkedIn](captures/21-v3-export-linkedin.png) | ![Attributs créés sur geste](captures/22-v3-attributs-sur-geste.png) |
| ![Créneaux (Planning+)](captures/23-v3-creneaux-planning-plus.png) | ![Congés et présences](captures/24-v3-conges-equipe.png) |
| ![Instances en deux colonnes](captures/25-v3-instances-deux-colonnes.png) | ![Festival, Jour J](captures/26-v3-festival-jour-j.png) |
| ![Panneau de 700 × 400](captures/27-v3-panneau-700x400.png) | |

Les écrans de la v2 (01 à 14) restent dans `captures/` pour comparer.

## Décisions prises (1er décembre 2026)

- Planning+ devient une extension GFS de Calendar+, désactivée par défaut, installée depuis l'app store de GFS ; elle remplace Planning+ avec une UI refaite. Son moteur d'affectation viendra après.
- Calendar+ écrit les colonnes dont il a besoin (Statut, réponses, affectations), sur un geste, avec Annuler, sans duplication avec les autres apps.
- **Attributs sur mesure** (action, indicateur, tag…, comme l'annuaire de GFS) : ce sont des colonnes Grist, créées sur un geste de la personne en rôle Gestion, à partir d'un modèle, avec Annuler. Pas de table d'attributs à part.
- L'accès public sans compte et les règles d'accès sont un chantier à part.
- Image et PDF des exports : Publipostage+ en moteur de fond, modèle par défaut, « Modifier le modèle » en option.
- Le choix d'un usage parmi quatre cases est écarté (« ça met dans des cases »). Dans la v3, ce sont les sources reliées qui allument les vues ; la carte « les vues suivent les colonnes reliées » attend des tests.

## Questions ouvertes

- **La fiche** : laquelle des quatre garder (ou laquelle par défaut, selon la taille).
- **Le partage d'agendas** : où vivent les tables Agendas et Partages (modèle de document de GFS ?), puisque le widget n'en crée pas ; comment les règles d'accès de Grist s'en servent.

- **Identité et charte** : la couleur, le logo et la police (Bitter) viennent du macro-événement, dans les données ; sans macro-événement, la charte grise et bleue s'applique. Réglages › Affichage permet de revenir à la charte partout. À valider, car la charte ne prévoit qu'un bleu.
- La vue deux colonnes de référence du Suivi projet innovation (hypothèse dans le prototype).
- Les dates et l'identité de la Semaine de l'innovation 2027.
- Le sens de « lien chaf » (thématique).
- D'où viennent les participant·es (annuaire de GFS, table du document, formulaire).

## Le prototype en pratique

Les fichiers `.dc.html` sont au format des maquettes Design de claude.ai et ont besoin de leur moteur pour s'afficher ; la version en ligne est privée. Les captures ci-dessus en donnent l'essentiel. Ce sont des maquettes : elles ne suivent pas les règles du code du widget (couleurs en dur, taille des fichiers, calculs de démonstration). La police Bitter est sous licence SIL OFL (`prototype/fonts/OFL-Bitter.txt`).
