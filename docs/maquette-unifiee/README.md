# Maquette unifiée de Calendar+

Un seul widget, une seule barre, qui répond à plusieurs cahiers des charges : agenda d'événements (agenda partagé PUI), congés et présences, instances, bénévoles (Planning+ en extension). Travail de conception du 30 novembre et du 1er décembre 2026 ; rien n'est encore codé dans le widget.

Ce dossier sert aussi aux autres projets de GFS : Tuesday (même module de calendrier), Publipostage+ (exports), Form+ (saisie), Grist-BI (statistiques) et Planning+.

## Ce qu'il contient

| Fichier | Contenu |
| --- | --- |
| [recensement-et-extensions.md](recensement-et-extensions.md) | Le document de travail : réponses du porteur, 34 demandes des forums et de GitHub, paysage des widgets, études des extensions, interop avec les apps de GFS, enjeux, paliers et décisions. |
| [couverture.md](couverture.md) | Chaque fonctionnalité de chaque projet de départ et son état dans le prototype v3 : 74 présentes, 8 partielles, 5 à ajouter (toutes dans Planning+ ou la vue sur 12 mois), 13 confiées ou hors périmètre. |
| [veille-communaute-2026-12-01.md](veille-communaute-2026-12-01.md) | Les demandes de la communauté (12 fils de forum, 12 tickets GitHub) reliées aux fonctions du prototype. |
| [cdc-agenda-evenements-pui.md](cdc-agenda-evenements-pui.md) | Le cahier des charges de l'agenda partagé des événements innovation (PUI Bordeaux). |
| [captures/](captures/) | Les écrans du prototype, données fictives. 01 à 14 : v2 ; 15 à 27 : v3. |
| [prototype/](prototype/) | Les sources : `ProtoComplet.dc.html` (v3, tout se clique), `Prototype.dc.html` (v2) et les planches de la v1. |

## Le prototype v3 (1er décembre 2026)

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

- **Identité et charte** : la couleur, le logo et la police (Bitter) viennent du macro-événement, dans les données ; sans macro-événement, la charte grise et bleue s'applique. Réglages › Affichage permet de revenir à la charte partout. À valider, car la charte ne prévoit qu'un bleu.
- La vue deux colonnes de référence du Suivi projet innovation (hypothèse dans le prototype).
- Les dates et l'identité de la Semaine de l'innovation 2027.
- Le sens de « lien chaf » (thématique).
- D'où viennent les participant·es (annuaire de GFS, table du document, formulaire).

## Le prototype en pratique

Les fichiers `.dc.html` sont au format des maquettes Design de claude.ai et ont besoin de leur moteur pour s'afficher ; la version en ligne est privée. Les captures ci-dessus en donnent l'essentiel. Ce sont des maquettes : elles ne suivent pas les règles du code du widget (couleurs en dur, taille des fichiers, calculs de démonstration). La police Bitter est sous licence SIL OFL (`prototype/fonts/OFL-Bitter.txt`).
