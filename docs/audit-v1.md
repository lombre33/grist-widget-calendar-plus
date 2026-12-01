# Auto-audit de la V1 de Calendrier+ (1er décembre 2026)

Audit fait après la livraison des lots A à D de la maquette v4.1 (`docs/plan.md`, section 8), à la demande du porteur : sécurité, UI/UX et accessibilité,
fonctions présentes et manquantes, puis l'audit `gwaudit` (dépôt `lombre33/grist-widget-audit`, commit `a870cdd`, lu sans être modifié).
État audité : `main` à la version 0.6.3, kit 0.34.0 (`b595243`), et le même avec les correctifs 0003 à 0005 (`docs/demandes-gfs/`).

> **Mise à jour du 1er décembre au soir** : GFS a publié les correctifs 0003 à 0005 (kit 0.37.0, consigne 002), monté en version 0.7.0. Le passage « kit avec les correctifs »
> (84/100, conforme, axe-core sans faute) décrit donc désormais Calendrier+ tel qu'il est publié.

## En bref

- **gwaudit** : 62/100 au premier passage (sans la passe dynamique). Après les correctifs : **81/100** avec le kit publié, **84/100 « conforme »**
  avec les correctifs 0003 à 0005, **95/100** pour l'app seule (sans le kit). Passe dynamique : aucune requête vers un tiers, 19 charges d'attaque, aucune exécutée.
- **Accessibilité** (axe-core, 20 écrans : six vues, panneau 700 × 400, volet, fiche, création, menus, sombre, anglais) : **0 faute** avec les correctifs 0004 et 0005.
  Sur le kit publié, la grille du module garde deux fautes critiques (rôles de tableau hors d'un tableau) jusqu'à ce que GFS publie le 0004.
- **Corrigé pendant l'audit** : la carte d'importation (83 modules au lieu de 175), six fonctions trop longues ou trop complexes, le README, le repère `<main>`,
  le titre de niveau 1, les menus (enfants interdits, lien des crédits inatteignable au clavier), les flèches des onglets qui changeaient aussi la période,
  la raison d'un geste grisé copiée quatre fois.
- **Reste** : trois correctifs à appliquer par GFS (0003, 0004, 0005) ; deux réglages du dépôt live à activer par le porteur (S7, S9) ; les fonctions V2 listées plus bas.

## 1. Sécurité

| Point | État | Preuve |
|---|---|---|
| Politique de sécurité du contenu | tenue : `default-src 'none'`, aucun `'unsafe-inline'`, la carte d'importation citée par son empreinte | `index.html`, `test/securite.test.mjs` |
| Hôtes extérieurs | un seul, `docs.getgrist.com/grist-plugin-api.js` ; rien ne lui est envoyé par Calendrier+ | README, gwaudit D-RESEAU-00 |
| Injection de HTML | aucun `innerHTML` : tout passe par `h()` du kit (texte) ; 19 charges d'attaque jouées par gwaudit, aucune exécutée | gwaudit D-XSS-03, `test/app.test.mjs` |
| Couleurs venues de Grist | posées en propriétés CSS par le CSSOM ; une valeur `url(…)` serait refusée par `img-src 'self' data:` | `index.html` |
| Écritures | toujours sur un geste ; Début et Fin, une ligne neuve, `RemoveRecord` seulement pour annuler une création ; jamais une colonne absente ni une formule | `app/grist/entries.js`, essais `grist-entries` |
| Structure du document | `AddColumn` au seul geste « Nouvel attribut », Annuler ne retire la colonne que si elle est restée vide ; aucune table créée | `app/grist/attribute-actions.js`, labo Grist |
| Accès `full` | demandé et justifié dans le README (métadonnées, tables référencées, écritures) | gwaudit C-GRIST-03 et C-GRIST-04 : inhérents, documentés |
| Stockage du navigateur | sept clés `cal_*` de choix d'affichage, jamais de donnée ; tout dans un `try/catch` | README, gwaudit C-STOCK-01 (kit) |
| Messages entre cadres | par `GfsLink` du kit : `addEventListener`, source et contrat vérifiés | `kit/js/gfs-link.js` |
| Secrets | aucun dans le dépôt | `git diff --cached` à chaque commit |
| S7 Dependabot, S9 signalement privé | **à activer par le porteur** sur le dépôt live (`grist-factory`) | `GFS-ETAT.md`, section Sécurité |

Constats de gwaudit qui viennent du kit et pas de Calendrier+ (relayés à GFS sans demande) : des caractères de sens d'écriture écrits tels quels dans une classe
de caractères de `kit/js/synchro/logic/descriptions.js` (ligne 24, pour les retirer d'un texte : à écrire en `\u…`) et dans cinq essais de synchro ;
des noms courts dans `kit/js/dom.js` ; des blocs répétés dans les essais du kit. Le code de synchro n'est plus chargé par Calendrier+.

## 2. UI/UX et accessibilité

Corrigé pendant l'audit (chaque correction a son essai, qui échoue sur l'ancien code) :

| Constat | Où | Correction |
|---|---|---|
| `role="row"` et `role="columnheader"` hors d'un tableau (Mois, Semaine, Jour), boutons des jours en `columnheader` | module | correctif **0004** : rôles retirés, chaque jour et chaque événement reste un bouton qui dit sa date |
| Onglets des jours (cadre étroit, mode « Événements ») sans flèches ni tabindex itinérant | module | correctif **0004** : motif des onglets de l'ARIA, le focus suit |
| Titre des fenêtres en `h3` sous le titre de niveau 1 de la page | kit (`ModalBase`) | correctif **0005**, touche toutes les apps : `h2`, même apparence |
| Pas de repère principal, pas de titre de niveau 1 | hôte | `<main id="main">` ; la période de la barre est le titre de niveau 1 (annoncée à chaque changement) |
| Menus : la raison d'une ligne grisée (`role="status"`) et le lien des crédits dans `role="menu"` ; le lien inatteignable au clavier | hôte | la raison passe sous le menu ; le lien est une ligne du menu, atteinte aux flèches |
| ← et → sur un onglet des jours changeaient aussi la période | hôte | une touche déjà prise par le module (`defaultPrevented`) n'est plus un raccourci |

Vérifié et tenu : contraste 4,5:1 de chaque texte du module en clair et en sombre (essais du kit) ; aucune faute axe-core en sombre ni en anglais ;
grisé jamais masqué, avec sa raison au survol et au clic ; panneau 700 × 400 sans débordement ; Annuler / Rétablir de toute écriture de l'app.

Accepté, sans changement :

- **Heures | Événements** disparaît sous 1 340 px et dans le panneau, comme dans la maquette ; le choix reste dans le menu des vues (« Grille des heures »).
- **Les choix d'affichage** ne passent pas par Annuler / Rétablir : ce ne sont pas des écritures dans le document, et chaque case se redéfait d'un clic.
- **Menus ouverts hors d'un repère** (axe-core `region`, bonne pratique, pas un critère du RGAA) : la boîte du menu est posée au niveau du cadre, comme une couche.
- **Démonstration** : à 700 × 400, le bandeau « Démonstration : rien n'est enregistré » couvre le mot « Moins » de la légende de l'Année (hors de Grist seulement).
- **Constat de GFS** (consigne 012), d'avant la barre unique : la sixième semaine du Mois coupée par le bas du panneau 700 × 400 (elle se rejoint à la molette).

## 3. Fonctions présentes et manquantes (maquette v4.1)

Présentes dans la V1 (Année, Liste et Événements dès que GFS a publié le 0003 ; d'ici là grisés avec « Bientôt disponible ») :

- **Vues** Jour, Semaine, Mois, Année, Liste ; grille des heures ou cartes (« Événements ») ; dans un cadre étroit, le Mois passe en Liste et la Semaine en onglets.
- **Barre unique** : ☰, la table, Aujourd'hui, ‹ ›, la période (et « · S49 » en Semaine), la recherche, Annuler et Rétablir, « Sans date » (icône et nombre),
  Heures | Événements, le menu des vues (J S M A L, D W M Y L en anglais) et son « Affichage » (week-ends, numéros de semaine, heure dans le Mois, journée), Créer, la roue, le logo.
- **Volet de gauche** : Créer, le mini-mois, l'agenda relié et son menu, « À venir seulement », une rubrique par attribut (Choix, Choix multiple, Référence,
  Liste de références, Oui / non), masquer une rubrique, « Tout afficher », « Ajouter un attribut » (Tag, Oui / non), « Retirer l'attribut », « Effacer les filtres ».
- **Fiche en bulle** : couleur, titre, date, lieu, personnes, agenda, attributs remplis, « Afficher dans Grist ». **Bulle de création** : titre, durée, catégorie, « Plus d'options ».
- **Gestes** : glisser, étirer (souris ou Maj + ↓ ↑), créer d'un clic dans la grille, l'Année et les cartes, ou par Créer ; T, ← →, Ctrl+Z, Ctrl+Maj+Z ou Ctrl+Y.
- **Colonnes** : Titre et Début obligatoires, Fin, Catégorie, Lieu, Personne, reconnues seules ; le fuseau de la colonne Début dans le coin (« UTC+1 »).
- **Partout** : français et anglais, thème clair, sombre ou système, lecture seule grisée avec sa raison, langue grisée dans GFS.

Manquantes, avec leur palier :

| Fonction de la maquette | Palier | Ce qui manque |
|---|---|---|
| Ligne « Raccourcis clavier » dans la roue | V1.1, hôte | les touches sont dites dans le menu des vues, pas dans une aide à part |
| Événements passés estompés dans la grille | V1.1, module | rien dans le kit aujourd'hui (un correctif de plus) |
| Tâches à cocher dans la ligne « Journée » | V2 | une colonne Oui / non reliée |
| Plusieurs agendas (tables), Masquer, Ne plus relier | lot E, V2 | plusieurs sources dans le module |
| Exporter (`.ics`) | V2 | extension de GFS chargée au premier usage |
| Réponses (Présent·e, Peut-être), « ★ les miens », attributs Action, Indicateur, Lien, Date, Texte, Personne | V2 | table de réponses et annuaire de GFS (les sortes sont grisées avec leur raison) |
| Vues Équipe et Créneaux ; Mon programme et Bilan ; macro-événement et bandeau d'identité | V2 ou question ouverte | hors du plan V1 ; identité contre charte à trancher |
| Liste : grouper par organisateur, deux colonnes, logos, affiche, statut de modération, public, jours fériés | V2 | la Liste groupe par Date ou par Catégorie |
| Récurrence en lecture seule | V2 | `docs/plan.md`, section 4 |
| Liste en petit dans un cadre étroit (réglage `listSmall`) | décision prise | toujours active, sans case |

## 4. gwaudit

| Passage | Score | Verdict | Axes |
|---|---:|---|---|
| Premier passage (avant correctifs, sans la passe dynamique) | 62 | conforme sous réserve | D non lancé |
| Final, kit publié 0.34.0 | 81 | conforme sous réserve, 0 bloquant | A 97, B 94, C 43, D 100, E 100, F 27 |
| Final, kit avec les correctifs 0003 à 0005 | 84 | **conforme**, 0 bloquant | A 97, B 94, C 43, D 100, E 100, F 100 |
| Final, l'app seule (sans le kit, sans la passe dynamique) | 95 | conforme sous réserve | A 97, B 100, C 88, E 100, F 100 |

Lancé avec `GWAUDIT_CHROMIUM_PATH` sur un petit script qui démarre Chromium avec `--no-sandbox` (le conteneur tourne en root), sans toucher à l'outil.
Rapports complets : dans les fichiers du projet (`calendar-plus/audit-v1/`).

Ce qui reste, et pourquoi :

| Règle | Où | Statut |
|---|---|---|
| C-GRIST-03, C-GRIST-04 (majeurs) | `app/grist-host.js`, `app/grist/port.js` | inhérents : Calendrier+ écrit les dates qu'on glisse et crée une colonne sur un geste ; documentés et justifiés dans le README |
| C-INVISIBLE-01 (majeurs, 6) | kit, synchro | du kit, hors de ce que Calendrier+ charge ; relayé à GFS |
| B-VERB-01 (mineur) | tout le code exécuté | 4 600 lignes, kit compris ; carte du code dans le README, carte d'importation réduite |
| B-NOM-01, A-DUP-01, C-STOCK-01 (mineurs) | kit | du kit ; dans l'app, il reste deux petites répétitions dans les essais |
| F, axe-core (critiques, 2) sur le kit publié | module | réglés par le correctif 0004, quand GFS le publie |

## 5. Ce qui reste à faire

- **GFS** : appliquer les correctifs 0003, 0004 et 0005 (`docs/demandes-gfs/LISEZ-MOI.md`) et publier le kit ; Calendrier+ montera la version publiée.
- **Le porteur** : activer Dependabot (S7) et le signalement privé de vulnérabilités (S9) sur le dépôt live ; essayer le glisser sous Firefox (consigne 007).
- **V1.1**, si le porteur le veut : la ligne « Raccourcis clavier » de la roue, les événements passés estompés (correctif du module).
