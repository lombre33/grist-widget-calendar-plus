# Couverture des fonctionnalités par la maquette unifiée

État au 1er décembre 2026, prototype v2 (`prototype/Prototype.dc.html`). Ce tableau reprend chaque fonctionnalité de chaque projet de départ et dit où elle en est dans le prototype.

**Légende de l'état :**
- **Oui** : présente et cliquable ;
- **Partiel** : visible, mais une partie manque ;
- **À ajouter** : prévue dans Calendar+, absente du prototype ;
- **Confié à X** : une autre app de GFS s'en charge, Calendar+ n'y donne que l'accès ;
- **Hors** : hors du périmètre actuel.

## Bilan

| Projet | Oui | Partiel | À ajouter | Confié ou hors |
| --- | --- | --- | --- | --- |
| Cœur (forums et GitHub) | 10 | 3 | 7 | 2 |
| Agenda des événements (CDC PUI) | 9 | 4 | 6 | 5 |
| Planning+ (extension) | 3 | 3 | 9 | 2 |
| Congés et présences | 7 | 2 | 4 | 1 |
| Instances (vue deux colonnes) | 2 | 1 | 2 | 0 |
| Interop GFS | 2 | 1 | 4 | 3 |
| Retours du 1er décembre | 0 | 1 | 4 | 0 |
| **Total** | **33** | **15** | **36** | **13** |

## 1. Le cœur : demandes des forums et de GitHub

| Fonctionnalité | État | Remarque |
| --- | --- | --- |
| Semaine au lundi, numéros de semaine ISO | Oui | colonne S. du Mois |
| Ouverture sur aujourd'hui, bouton Aujourd'hui | Oui | |
| Mois, Semaine | Oui | |
| Vue Jour (heures) | À ajouter | absente depuis la v1 de la maquette |
| Liste en continu (mobile, impression) | Oui | Liste en cartes |
| Liste par défaut sur petit écran | À ajouter | |
| Vue Année | Oui | |
| « +n autres » qui ouvre la liste du jour | Oui | |
| Couleur par catégorie (Choix de Grist) | Oui | |
| Ligne secondaire dans l'événement (lieu, personne) | Partiel | dans la Semaine et la Liste, pas dans le Mois |
| Filtres en pastilles, recherche | Oui | |
| Jours ouvrés, week-end grisé, plage horaire | Partiel | week-end grisé ; ni réglage ni plage horaire |
| Glisser un événement | À ajouter | existe dans le widget, pas dans le prototype |
| Étirer un événement par ses bords | À ajouter | demande à GFS (module du kit) |
| Pas de 15 minutes, réglable | À ajouter | |
| Saisie rapide (titre + début) | Oui | clic sur un jour ou « + » |
| Ouvrir la fiche Grist de la ligne | Oui | « Ouvrir dans Grist » |
| Lecture seule grisée avec sa raison | Partiel | « + » grisé ; pas d'écran de droits |
| Plusieurs tables sur un calendrier | À ajouter | palier 4 |
| Export .ics (fichier) | À ajouter | palier 4 |
| Abonnement CalDAV, Outlook, Google | Confié à Automation+ | demande un serveur |
| Fuseau horaire choisi | Hors | fuseau de la colonne Grist |

## 2. Agenda des événements innovation (CDC PUI)

| Fonctionnalité | État | Remarque |
| --- | --- | --- |
| Vues Semaine, Mois, Année | Oui | la Semaine « donne moins envie » (retour du 1er décembre) |
| Carte : titre, dates, heures, lieu | Oui | |
| Lien vers la carte (Maps) | Partiel | « Ouvrir le plan » affiché, sans lien |
| Organisateur, partenaires et leurs logos | Partiel | logos en emplacements gris |
| Public cible | Oui | |
| Visuels : logo, affiche, bannière | Partiel | emplacements gris, aucune image |
| Macro-événement (Semaine de l'innovation) | Oui | pastille qui cadre la vue sur ses dates |
| Macro-événement qui change la DA de l'export | À ajouter | question ouverte du CDC |
| Description, lien d'inscription | Oui | dans la fiche |
| Catégorie | Oui | |
| Thématique | À ajouter | sens de « lien chaf » à préciser |
| Filtres par chaque champ | Partiel | catégorie et macro seulement |
| Aperçu de l'export avant de le produire | Oui | |
| Export image LinkedIn, deux formats, texte du post | Oui | fabriqué par Publipostage+ |
| PDF détaillé | Confié à Publipostage+ | |
| Statut Proposé / Publié | Oui | Publier, avec Annuler |
| Récap et statistiques (rapport d'activité) | Confié à Grist-BI | aucun accès depuis le prototype : à ajouter |
| Vue admin : participant·es et indicateurs | À ajouter | dépend des réponses (section 7) |
| Réponses Présent·e, Peut-être… enregistrées dans Grist | À ajouter | retour du 1er décembre |
| Saisie par formulaire | Confié à Form+ | bouton « Proposer un événement » à ajouter |
| Modération avec liste blanche | Hors | règles d'accès, chantier dédié |
| Lecture publique sans compte, embed | Hors | chantier dédié |
| Communication interne partenaires et fondateurs | À ajouter | même export, gabarit interne |
| Communication sur place (in situ) | À ajouter | affichage plein écran du jour, à préciser |

## 3. Planning+ (extension de Calendar+)

Source : `lombre33/planningPlus`, `docs/cahier-des-charges.md` (parcours §1.1, vues §8, anomalies §7.4).

| Fonctionnalité | État | Remarque |
| --- | --- | --- |
| Extension désactivée par défaut, activée depuis les Réglages | Oui | |
| Macro-créneau comme filtre global de toutes les vues | Partiel | pastille de la Semaine de l'innovation ; pas un bandeau des jours |
| Agenda des macro-créneaux et sous-créneaux (création, découpage automatique) | À ajouter | |
| Grille mission × sous-créneau en frise au quart d'heure | Partiel | vue Créneaux à la demi-heure, sans glisser ni étirer |
| Besoins, effectif minimum et maximum, places | Partiel | places « n / besoin » ; pas de min ni de max |
| Indicatifs (binômes) positionnés sur les besoins | À ajouter | |
| Disponibilités et souhaits des bénévoles (saisie en grille) | À ajouter | |
| Affectation manuelle, candidats classés | Oui | affecter et retirer depuis la fiche, avec Annuler ; pas de classement |
| Glisser un bénévole, échanger deux personnes | À ajouter | |
| Algorithme d'affectation (un jour à la fois) | À ajouter | moteur de Planning+, à porter |
| Vue tension (couverture, trous, sur-effectifs) | Oui | couleurs des créneaux et pied « places à pourvoir » |
| Vue anomalies (8 types, deux gravités) | À ajouter | |
| Feuille de route par bénévole, imprimable | À ajouter | seule la feuille du jour existe, via Publipostage+ |
| Vue équipe, vue artistes | À ajouter | |
| Vue jour J (maintenant, absences, remplacements) | À ajouter | |
| Versions et journal des modifications | Confié à Grist | historique du document ; à confirmer |
| Notifications aux bénévoles | Confié à Automation+ | hors v1 de Planning+ |

## 4. Congés et présences

| Fonctionnalité | État | Remarque |
| --- | --- | --- |
| Une ligne par personne, les jours en colonnes | Oui | vue Équipe |
| Types d'absence en couleurs (Choix de Grist) | Oui | |
| Demi-journées | Oui | |
| Demandée, validée, refusée | Oui | hachuré, plein, barré |
| Valider ou refuser, écrit dans Grist, avec Annuler | Oui | |
| Ressources (salles, matériel), conflit signalé | Oui | |
| Absents par jour | Partiel | pas les présents, pas de seuil |
| Motif masqué sans droit de lecture | Partiel | dans la logique, sans écran pour le voir |
| Jours fériés grisés (table reliée) | À ajouter | |
| Soldes (formules de Grist affichées) | À ajouter | |
| Circuit de validation N+1 puis RH | À ajouter | aujourd'hui une seule étape |
| Demander une absence (saisie rapide) | Oui | « + » dans l'usage Équipe |
| Vue sur 12 mois | À ajouter | |
| Formulaire de demande | Confié à Form+ | |

## 5. Instances (vue deux colonnes du Suivi projet innovation)

| Fonctionnalité | État | Remarque |
| --- | --- | --- |
| Instances à gauche, séances à droite | Oui | hypothèse, sans la vue de référence |
| Bande des 12 mois | Oui | |
| Bascule une ou deux colonnes | Partiel | la vue « une colonne » n'a pas d'écran propre |
| Ordre du jour, documents de séance | À ajouter | à confirmer avec la vue de référence |
| Ajouter une séance | À ajouter | aujourd'hui « dans Grist » |

## 6. Interopérabilité avec les apps de GFS

| Fonctionnalité | État | Remarque |
| --- | --- | --- |
| Extensions dans les Réglages (Planning+, Publipostage+) | Oui | |
| Export par Publipostage+ en fond, « Modifier le modèle » | Oui | |
| Grisé avec sa raison quand l'app manque | Partiel | Publipostage+ seulement |
| Choisir une personne (`GfsLink.choosePerson`) | À ajouter | pour affecter un bénévole, demander un congé |
| Proposer un événement, demander un congé (Form+) | À ajouter | |
| Statistiques (Grist-BI) | À ajouter | lien depuis la barre ou l'admin |
| Tuesday : échéances de ses tâches | À ajouter | même module, pas montré |
| Rappels, invitations, flux .ics vivant | Confié à Automation+ | |
| Agréger plusieurs documents | Confié à Sync+ | |
| Langue, ambiance, rangement (GFS) | Confié à GFS | |

## 7. Retours du 1er décembre

| Retour | État | Ce qui est prévu |
| --- | --- | --- |
| Plus de choix d'usage en quatre cases, quelque chose de plus fluide | Partiel | carte ouverte : les vues suivraient les colonnes reliées ; tests d'abord |
| Plus chaleureux | À ajouter | visuels présents, cartes plus aérées, état vide accueillant |
| Une Semaine qui donne envie, comme le widget de la Semaine de l'innovation | À ajouter | en attente du widget de référence |
| Actions enregistrées dans Grist (Présent·e, Peut-être…) | À ajouter | boutons de réponse dans la fiche et la carte, choix tirés de la colonne |
| Tests d'UI/UX | À ajouter | scénarios courts à faire passer sur le prototype |
