# Maquette unifiée de Calendar+

Un seul widget, une seule barre, qui répond à plusieurs cahiers des charges : agenda d'événements (agenda partagé PUI), congés et présences, instances, bénévoles (Planning+ en extension). Travail de conception du 30 novembre et du 1er décembre 2026 ; rien n'est encore codé.

Ce dossier sert aussi aux autres projets de GFS : Tuesday (même module de calendrier), Publipostage+ (exports), Form+ (saisie), Grist-BI (statistiques) et Planning+.

## Ce qu'il contient

| Fichier | Contenu |
| --- | --- |
| [recensement-et-extensions.md](recensement-et-extensions.md) | Le document de travail : réponses du porteur, 34 demandes des forums et de GitHub, paysage des widgets, études des extensions, interop avec les apps de GFS, enjeux, paliers et décisions. |
| [couverture.md](couverture.md) | Chaque fonctionnalité de chaque projet de départ et son état dans le prototype : présente, partielle, à ajouter, confiée à une autre app. |
| [cdc-agenda-evenements-pui.md](cdc-agenda-evenements-pui.md) | Le cahier des charges de l'agenda partagé des événements innovation (PUI Bordeaux). |
| [captures/](captures/) | Les écrans du prototype à 700 × 400 (taille du panneau de Grist), données fictives. |
| [prototype/](prototype/) | Les sources du prototype (`Prototype.dc.html` : tout se clique) et des planches de la première version. |

## Les écrans

| | |
| --- | --- |
| ![Mois, usage Événements](captures/01-mois-evenements.png) | ![Macro-événement](captures/02-macro-semaine-innovation.png) |
| ![Liste en cartes](captures/04-liste-cartes.png) | ![Fiche d'un événement](captures/05-fiche-evenement.png) |
| ![Année](captures/06-annee.png) | ![Export LinkedIn, mois](captures/07-export-mois.png) |
| ![Export LinkedIn, semaine](captures/08-export-semaine.png) | ![Réglages](captures/09-reglages-usage.png) |
| ![Créneaux (Planning+)](captures/10-creneaux-planning-plus.png) | ![Équipe](captures/12-equipe-conges.png) |

## Décisions prises (1er décembre 2026)

- Planning+ devient une extension GFS de Calendar+, désactivée par défaut, installée depuis l'app store de GFS ; elle remplace Planning+ avec une UI refaite.
- Calendar+ écrit les colonnes dont il a besoin (Statut, affectations), sur un geste, avec Annuler, sans duplication avec les autres apps.
- L'accès public sans compte et les règles d'accès sont un chantier à part.
- Image et PDF des exports : Publipostage+ en moteur de fond, modèle par défaut, « Modifier le modèle » en option.
- Le choix d'un usage parmi quatre cases est écarté (« ça met dans des cases ») ; la piste en cours : les vues et filtres suivent les colonnes reliées.

## Le prototype

Les fichiers `.dc.html` sont au format des maquettes Design de claude.ai et ont besoin de leur moteur pour s'afficher ; la version en ligne est privée. Les captures ci-dessus en donnent l'essentiel. Ce sont des maquettes : elles ne suivent pas les règles du code du widget (couleurs en dur, taille des fichiers).
