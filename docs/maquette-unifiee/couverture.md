# Couverture des fonctionnalités par la maquette unifiée

État au 1er décembre 2026 après-midi, prototype v4 (`prototype/ProtoV4.dc.html`, cinq jeux de données, même code). Ce tableau reprend chaque fonctionnalité de chaque projet de départ et dit où elle en est dans le prototype. Les états v2 et v3 du même jour sont dans l'historique de git.

**Légende de l'état :**
- **Oui** : présente et cliquable ;
- **Partiel** : visible, mais une partie manque ;
- **À ajouter** : prévue dans Calendar+, absente du prototype ;
- **Confié à X** : une autre app de GFS s'en charge, Calendar+ n'y donne que l'accès ;
- **Hors** : hors du périmètre actuel.

La colonne « Jeu » dit dans quel jeu de données la voir le mieux : **Ag.** (Mon agenda), **PUI** (Agenda PUI), **Éq.** (Congés et présences), **Inst.** (Instances), **Fest.** (Festival, avec Planning+).

## Bilan

| Projet | Oui | Partiel | À ajouter | Confié ou hors |
| --- | --- | --- | --- | --- |
| Cœur (forums et GitHub) | 19 | 1 | 0 | 2 |
| Agenda des événements (CDC PUI) | 17 | 2 | 0 | 5 |
| Planning+ (extension, sans le moteur) | 7 | 4 | 4 | 2 |
| Congés et présences | 12 | 0 | 1 | 1 |
| Instances (vue deux colonnes) | 5 | 0 | 0 | 0 |
| Interop GFS | 7 | 0 | 0 | 3 |
| Retours et demandes du 1er décembre | 7 | 1 | 0 | 0 |
| Retours sur la v3 (1er décembre, 13 h) | 7 | 1 | 0 | 0 |
| **Total** | **81** | **9** | **5** | **13** |

En v2 : 33 oui, 15 partiels, 36 à ajouter. Les cinq « à ajouter » restants sont tous dans Planning+ et dépendent de son moteur ou de son CDC (binômes, glisser un bénévole, algorithme, vues équipe et artistes), plus la vue des absences sur 12 mois.

## 1. Le cœur : demandes des forums et de GitHub

| Fonctionnalité | État | Jeu | Remarque |
| --- | --- | --- | --- |
| Semaine au lundi, numéros de semaine ISO | Oui | tous | colonne S. du Mois, réglage « Numéros de semaine » |
| Ouverture sur aujourd'hui, bouton Aujourd'hui | Oui | tous | |
| Mois, Semaine | Oui | Ag., PUI | Semaine en grille des heures, ou en cartes avec « Événements » (les jours vides se réduisent) |
| Vue Jour (heures) | Oui | Ag. | même grille que la Semaine, sur un jour : chevauchements côte à côte, ligne de l'heure, clic sur une demi-heure pour créer |
| Liste en continu (mobile, impression) | Oui | Inst. | affiches de dates ; groupée par date, instance, catégorie, organisateur ou macro-événement |
| Liste par défaut sur petit écran | Oui | tous | à 700 × 400, Mois et Année passent en Liste (réglage « Liste sur petit écran ») |
| Vue Année | Oui | PUI | intensité par jour, absences comprises si la source est reliée |
| « +n autres » qui ouvre la liste du jour | Oui | PUI | ouvre la vue Jour |
| Couleur par catégorie (Choix de Grist) | Oui | tous | |
| Ligne secondaire dans l'événement (lieu, personne) | Oui | PUI | réglage « Heure dans le Mois » |
| Filtres, recherche | Oui | PUI | cases à cocher dans la colonne de gauche, une section repliable par champ ; recherche dans la barre |
| Jours ouvrés, week-end grisé, plage horaire | Oui | Éq. | réglages « Jours ouvrés seulement », début et fin de la journée |
| Glisser un événement | Oui | Ag. | sur un autre jour (Mois) ou une autre heure (Jour, Semaine), écrit le début, avec Annuler |
| Étirer un événement par ses bords | Partiel | PUI | poignée du bas dans le Jour, de 15 minutes ; le module du kit ne le fait pas encore (demande à GFS) |
| Pas de 15 minutes, réglable | Oui | tous | Réglages › Affichage |
| Saisie rapide (titre + début) | Oui | tous | bulle de création sur un clic dans n'importe quelle vue, ou le bouton « Créer » ; « Plus d'options » ouvre le formulaire complet |
| Ouvrir la fiche Grist de la ligne | Oui | tous | « Ouvrir dans Grist » |
| Lecture seule grisée avec sa raison | Oui | tous | rôle Visite : chaque bouton d'écriture grisé, sa raison au survol |
| Plusieurs tables sur un calendrier | Oui | Éq. | Sources : événements, absences, séances, tâches, créneaux ; chacune reliée ou non |
| Export .ics (fichier) | Oui | PUI | onglet .ics de l'export, et « Mon programme » |
| Abonnement CalDAV, Outlook, Google | Confié à Automation+ | | demande un serveur |
| Fuseau horaire choisi | Hors | | fuseau de la colonne Grist |

## 2. Agenda des événements innovation (CDC PUI)

| Fonctionnalité | État | Jeu | Remarque |
| --- | --- | --- | --- |
| Vues Semaine, Mois, Année | Oui | PUI | Semaine refaite en cartes avec affiche, d'après `grist-widget_AgendaPartage` |
| Carte : titre, dates, heures, lieu | Oui | PUI | |
| Lien vers la carte (Maps) | Oui | PUI | « Ouvrir le plan » avec l'adresse ; absent pour un événement en visio |
| Organisateur, partenaires et leurs logos | Partiel | PUI | organisateur et sa couleur ; logos remplacés par des initiales, faute d'images |
| Public cible | Oui | PUI | pastilles de filtre en tête |
| Visuels : logo, affiche, bannière | Oui | PUI | affiches générées, logo de la Semaine de l'innovation, dépôt d'une image à la saisie |
| Macro-événement (Semaine de l'innovation) | Oui | PUI | bandeau d'identité, filtre global, cadre la vue sur ses dates ; le Forum Innovation Santé en second |
| Macro-événement qui change la DA de l'export | Oui | PUI | couleur, logo et police du macro-événement ; sinon la charte grise et bleue (Réglages › Affichage). À valider |
| Description, lien d'inscription | Oui | PUI | dans la fiche |
| Catégorie | Oui | PUI | |
| Thématique | Partiel | PUI | étiquettes et filtre « Thématique » ; le sens de « lien chaf » reste à préciser |
| Filtres par chaque champ | Oui | PUI | public, catégorie, thématique, organisateur, statut, à venir seulement |
| Aperçu de l'export avant de le produire | Oui | PUI | |
| Export image LinkedIn, deux formats, texte du post | Oui | PUI | mois et semaine, fabriqués par Publipostage+ |
| PDF détaillé | Confié à Publipostage+ | | grisé avec sa raison si l'app manque |
| Statut Proposé / Publié | Oui | PUI | Publier ou Refuser, avec Annuler (rôle Gestion) |
| Récap et statistiques (rapport d'activité) | Confié à Grist-BI | PUI | la vue Bilan montre des comptes de lignes ; le tableau de bord complet s'ouvre dans Grist-BI |
| Vue admin : participant·es et indicateurs | Oui | PUI | Bilan, et « Qui vient ? » dans la fiche |
| Réponses Présent·e, Peut-être… enregistrées dans Grist | Oui | PUI | choix tirés de la colonne de la table Participations ; places et liste d'attente |
| Saisie par formulaire | Confié à Form+ | PUI | bouton « Proposer » dans la barre |
| Modération avec liste blanche | Hors | | règles d'accès, chantier dédié |
| Lecture publique sans compte, embed | Hors | | chantier dédié |
| Communication interne partenaires et fondateurs | Oui | PUI | onglet « Interne » de l'export |
| Communication sur place (in situ) | Oui | PUI | onglet « Sur place » : écran du jour, en cours et à suivre |

## 3. Planning+ (extension de Calendar+, sans le moteur)

Source : `lombre33/planningPlus`, `docs/cahier-des-charges.md` (parcours §1.1, vues §8, anomalies §7.4).

| Fonctionnalité | État | Jeu | Remarque |
| --- | --- | --- | --- |
| Extension désactivée par défaut, activée depuis les Réglages | Oui | PUI | l'activer ouvre la vue Créneaux ; déjà active dans Festival |
| Macro-créneau comme filtre global de toutes les vues | Oui | Fest. | jours du festival en onglets ; le macro-événement filtre toutes les vues |
| Agenda des macro-créneaux et sous-créneaux (création, découpage automatique) | Partiel | Fest. | créneaux lus dans la table ; ni création ni découpage depuis le widget |
| Grille mission × sous-créneau en frise au quart d'heure | Partiel | Fest. | frise à la demi-heure, sans glisser ni étirer |
| Besoins, effectif minimum et maximum, places | Oui | Fest. | besoin et maximum, couleurs de tension |
| Indicatifs (binômes) positionnés sur les besoins | À ajouter | | |
| Disponibilités et souhaits des bénévoles (saisie en grille) | Partiel | Fest. | lues pour classer les candidat·es ; pas de saisie en grille |
| Affectation manuelle, candidats classés | Oui | Fest. | « Choisir une personne » : recommandé·es, disponibles, déjà pris·es, indisponibles |
| Glisser un bénévole, échanger deux personnes | À ajouter | | |
| Algorithme d'affectation (un jour à la fois) | À ajouter | Fest. | moteur de Planning+, plus tard ; bouton grisé avec sa raison |
| Vue tension (couverture, trous, sur-effectifs) | Oui | Fest. | couleurs des créneaux, « places à pourvoir seulement » |
| Vue anomalies (8 types, deux gravités) | Partiel | Fest. | 3 types (personne, sous-effectif, deux créneaux en même temps), deux gravités |
| Feuille de route par bénévole, imprimable | Oui | Fest. | depuis la fiche d'un créneau ou d'une personne |
| Vue équipe, vue artistes | À ajouter | | |
| Vue jour J (maintenant, absences, remplacements) | Oui | Fest. | bouton « Jour J » : ligne de maintenant, postes vides à remplacer |
| Versions et journal des modifications | Confié à Grist | | historique du document ; à confirmer |
| Notifications aux bénévoles | Confié à Automation+ | | hors v1 de Planning+ |

## 4. Congés et présences

| Fonctionnalité | État | Jeu | Remarque |
| --- | --- | --- | --- |
| Une ligne par personne, les jours en colonnes | Oui | Éq. | vue Équipe, 28 demi-journées |
| Types d'absence en couleurs (Choix de Grist) | Oui | Éq. | |
| Demi-journées | Oui | Éq. | |
| Demandée, validée, refusée | Oui | Éq. | et « validée N+1 » ; hachuré, plein, barré |
| Valider ou refuser, écrit dans Grist, avec Annuler | Oui | Éq. | rôle Gestion |
| Ressources (salles, matériel), conflit signalé | Oui | Éq. | |
| Absents par jour | Oui | Éq. | présent·es par jour et seuil, au pied de la vue |
| Motif masqué sans droit de lecture | Oui | Éq. | motif caché hors rôle Gestion |
| Jours fériés grisés (table reliée) | Oui | Éq. | dans toutes les vues |
| Soldes (formules de Grist affichées) | Oui | Éq. | colonne de formule lue, jamais calculée par le widget |
| Circuit de validation N+1 puis RH | Oui | Éq. | étapes dans la fiche de l'absence |
| Demander une absence (saisie rapide) | Oui | Éq. | bouton « Demander » dans la vue Équipe |
| Vue sur 12 mois | À ajouter | | l'Année montre la charge par jour, pas une ligne par personne |
| Formulaire de demande | Confié à Form+ | | |

## 5. Instances (vue deux colonnes du Suivi projet innovation)

| Fonctionnalité | État | Jeu | Remarque |
| --- | --- | --- | --- |
| Instances à gauche, séances à droite | Oui | Inst. | hypothèse, sans la vue de référence |
| Bande des 12 mois | Oui | Inst. | |
| Bascule une ou deux colonnes | Oui | Inst. | les deux ont leur écran |
| Ordre du jour, documents de séance | Oui | Inst. | ordre du jour, documents, décisions et quorum dans la fiche ; à confirmer avec la vue de référence |
| Ajouter une séance | Oui | Inst. | bouton « Ajouter », réponses Présent·e / Représenté·e / Excusé·e |

## 6. Interopérabilité avec les apps de GFS

| Fonctionnalité | État | Jeu | Remarque |
| --- | --- | --- | --- |
| Extensions dans les Réglages | Oui | tous | Planning+, Publipostage+, Form+, Grist-BI, Automation+ |
| Export par Publipostage+ en fond, « Modifier le modèle » | Oui | PUI | |
| Grisé avec sa raison quand l'app manque | Oui | tous | chaque extension |
| Choisir une personne (`GfsLink.choosePerson`) | Oui | Fest. | fenêtre de GFS ; Calendar+ ne reçoit que le nom et l'e-mail |
| Proposer un événement, demander un congé (Form+) | Oui | PUI, Éq. | |
| Statistiques (Grist-BI) | Oui | PUI | depuis le Bilan |
| Tuesday : échéances de ses tâches | Oui | Éq. | source « Tâches » |
| Rappels, invitations, flux .ics vivant | Confié à Automation+ | | |
| Agréger plusieurs documents | Confié à Sync+ | | |
| Langue, ambiance, rangement (GFS) | Confié à GFS | | |

## 7. Retours et demandes du 1er décembre

| Retour | État | Jeu | Ce qui est fait |
| --- | --- | --- | --- |
| Plus de choix d'usage en quatre cases, quelque chose de plus fluide | Partiel | tous | les sources reliées allument les vues, les autres sont grisées avec leur raison ; la carte « les vues suivent les colonnes reliées » attend les tests |
| Plus chaleureux | Oui | PUI | affiches, identité du macro-événement, états vides qui disent pourquoi |
| Une Semaine qui donne envie, comme le widget de la Semaine de l'innovation | Oui | PUI | cartes avec affiche, d'après `grist-widget_AgendaPartage` |
| Actions enregistrées dans Grist (Présent·e, Peut-être…) | Oui | tous | dans la fiche et la carte ; les choix viennent de la colonne |
| Attributs sur mesure (action, indicateur, tag), modèles comme l'annuaire de GFS | Oui | tous | décision : colonnes Grist créées sur geste, rôle Gestion, avec Annuler |
| Jeux de données par cas d'usage, même code | Oui | tous | Agenda PUI, Congés et présences, Instances, Festival |
| Tests d'UI/UX | Oui | tous | panneau Scénarios, chaque étape se coche quand le geste est fait |
| Demandes de la communauté reliées aux fonctions | Oui | | [veille-communaute-2026-12-01.md](veille-communaute-2026-12-01.md) |

## 8. Retours sur la v3 (1er décembre, 13 h) : la v4

| Retour | État | Jeu | Ce qui est fait |
| --- | --- | --- | --- |
| Moins d'options et de menus imbriqués, une interface plus légère | Oui | tous | une seule barre de 52 px au lieu de quatre bandeaux ; filtres, agendas et macro-événements dans la colonne de gauche, repliable ; un menu des vues à plat, avec ses raccourcis ; plus de « Plus de filtres » |
| Semaine et Jour en heures, comme Google Agenda | Oui | Ag. | grille des heures, ligne « Journée » (tâches à cocher, absences), ligne de l'heure, chevauchements, glisser sur une autre heure, étirer |
| Un clic dans n'importe quelle vue crée un événement | Oui | tous | demi-heure (Jour, Semaine), ligne Journée, jour (Mois, Année, Liste), demi-journée d'une personne (Équipe : absence), case vide (Créneaux, gestion), mois d'une instance (séance) |
| Option « ne montrer que les événements positionnés » | Oui | Ag., PUI | « Heures / Événements » en haut à droite, pour Jour et Semaine ; « Événements » reprend les cartes de l'agenda PUI, et le jeu PUI s'ouvre ainsi |
| Jeu de données d'agenda classique : rendez-vous, tâches | Oui | Ag. | « Mon agenda » : rendez-vous, réunions récurrentes, tâches à cocher, invitations à accepter, jours fériés |
| Partager son agenda à des collègues, agendas d'équipe (groupes et espaces de GFS) | Partiel | Ag. | partage en trois niveaux (disponibilités, détails, modifier) avec un groupe, un espace ou une personne de GFS ; agenda d'équipe rattaché à un groupe ; agenda d'un·e collègue ajouté. Reste à décider où vivent les tables Agendas et Partages (le widget n'en crée pas) et comment les règles d'accès de Grist s'en servent |
| Quatre propositions pour la fiche d'un événement | Oui | tous | Volet (v3), Bulle (près de l'événement), Carte (fenêtre au centre), Pleine page ; bande du bas « Fiche » |
| Voir la maquette en grand | Oui | | maquette fluide : elle prend toute la fenêtre ; le panneau de 700 × 400 reste dans la bande du bas |

