# GFS-ETAT : Calendrier+

Mis à jour le 2026-12-01 (maquette v4.1 : lots A et A2 faits ; correctifs 0001 et 0002 du module dans le kit 0.34.0, consigne 021), au commit `8f4fa9e` (le dernier commit que cette page décrit : `kit/` à `b595243`).

## Consignes
- 006 · lue · voie A : le module s'écrit dans `calendrier/` de ce dépôt, GFS le déplace dans le kit (`js/calendrier/index.js`, `css/calendrier.css`) ; porte d'entrée accordée avec Tuesday : `creerCalendrier(rappels)` rend `{ element, definir({ lignes, options }), aller, aujourdhui, detruire }` (`docs/plan.md`, section 3) ; tous les imports du kit passent par un seul fichier, `calendrier/lien-kit.js`
- 007 · lue · les événements qui glissent ne seront pas des `<button>` (`<div role="button" tabindex="0" draggable="true">`) ; à essayer par le porteur sous Firefox dès le lot 6 du plan

- 009 · lue · le labo sera `test/grist/lancer-grist.sh` du dépôt Tuesday, avec `gristlabs/grist:1.7.19` (la version du Grist du porteur) ; rien d'autre
- 010 · lue · `kit/` est à `8afa569` (kit 0.6.0) ; la feuille du module (`css/calendrier.css`) lira les jetons de la charte et les jetons de forme avec leur valeur d'origine en repli (`var(--radius-md, 10px)`), fond `--bg`, jamais de couleur en dur (essai d'hygiène en place) ; `Ambiance.start()` sera appelé par l'hôte (l'app autonome, au lot 7), pas par le module ; les couleurs de Grist (choix) restent des données, jamais écrites par le module ; « faite » à l'entrée de l'app autonome, avec l'essai de couleurs

- 012 · faite · `9d8fe29` · `kit/` à `336baf4` (0.8.0), `calendrier/` retiré, la page importe `kit/js/calendrier/index.js` et lie `kit/css/calendrier.css?v=`, essais de l'hôte gardés (`test/app.test.mjs`, `test/navigateur/app.test.mjs`) ; la réserve du logo et de la roue à droite de la barre du calendrier est dans `css/app.css`, pas dans le module
- 013 · faite · `3a8a1a9` · Calendrier+ écrit chaque geste tout de suite (déplacement : Début/Fin ; saisie rapide : Titre et Début) ; à « fermer », il attend la fin des écritures en cours (8 s au plus) avant de répondre, et répond « non » si l'une n'a pas fini (`app/grist/pending.js`, essais dans `test/grist-entries.test.mjs`)
- 014 · faite · `3a8a1a9` · `kit/` à `ed0a575` (0.27.0, plus récent que `eaa2ae2`) ; `GfsLink.onClose` branché dans `app/grist-host.js`, l'abonné rend exactement `true` une fois les écritures finies ; reste à le mesurer dans GFS
- 015 · remplacée par la 016 (non lue)
- 016 · lue · aucun code : Calendrier+ n'écrit aucun fichier, aucune colonne `Auteur`, `Visibilite`, `Personnes` ni `Espace` ; quand l'adaptateur existera, elle tolérera `GFS_Auteur` (ni lue ni écrite) et dira le refus d'écriture d'une ligne qu'on ne fait que lire
- 017 à 019 · faites par choix du porteur (25/11) · elles sont posées à Tuesday ; Calendrier+ en tient les règles : `kit/` à `ed0a575` (kit 0.27.0, commit à part `d4bce4c`), relais S8 en tête de `app/main.js`, `.github/dependabot.yml`, `SECURITY.md`, phrase `localStorage` dans un `README.md` nouveau, sections ci-dessous ; essais : `test/securite.test.mjs` (11) ; Calendrier+ 0.1.2
- 020 · faite · `4954599` · posée à Tuesday ; pour Calendrier+ (guide 1.1, point 15) : **aucune table ni colonne à renommer**, l'app n'en crée, n'en nomme ni n'en écrit aucune (elle lit et écrit les colonnes que la personne choisit, sous leur nom à elle). Liste complète des noms que le code crée, lit ou écrit : clés de stockage du navigateur `cal_theme` et `cal_lang` (déjà anglaises) ; réglages de la vue (options du widget, écrits au seul clic « Enregistrer ») `cal_table` et `cal_mapping` (rôles `title`, `start`, `end`, `color`, `person`) ; clé de stockage `cal_view` (`3a8a1a9`). Réponse à la question (point 4) : aucun document de personne ne porte de nom de Calendrier+ (l'app n'est pas au catalogue). Le code de `app/` est en français (le module du kit aussi) : décision du porteur (25/11) : le code neuf s'écrit en anglais (l'adaptateur, `app/grist/`, l'est déjà), et `app/` passe à l'anglais en un seul lot quand l'adaptateur Grist sera fusionné ; le module du kit reste tel que GFS le tient ; **fait** (`4954599`) : `app/` passe à l'anglais en un seul lot (fichiers `settings.js`, `texts.js`, `demo-rows.js`, noms des fonctions et variables, clés de textes, id et classes de la page) ; l'interface reste en français et en anglais ; les noms du module du kit (`creerCalendrier`, `definir`, `lignes`, `titre`, `debut`…) restent ceux du kit ; aucun nom vu par Grist ne change
- 021 · faite · `8f4fa9e` · `kit/` à `b595243` (kit 0.34.0 : les correctifs 0001 et 0002 du calendrier, appliqués tels quels ; relu, commit à part) ; relais S8 toujours en tête de `app/main.js`, rien d'autre ne change dans la page ; les deux lignes de « Demandes à GFS » sont retirées ; le lot C monte la barre de l'hôte sur ce kit, le correctif 0003 (vues Année et Liste, lot D) suivra le même circuit

## Changements qui touchent GFS
- 2026-11-25 · `77591f8` · `kit/` à `ed0a575` ; relais S8 démarré ; `.github/dependabot.yml`, `SECURITY.md` et `README.md` ajoutés ; version 0.1.2 ; rien d'autre (pas de `gfs.json`, pas de table)
- 2026-11-25 · `3a8a1a9` · adaptateur Grist : la page charge le script d'API de Grist, l'app lit la table choisie et écrit Début/Fin (et Titre + Début à la saisie rapide) dans les colonnes que la personne relie ; réglages de la vue `cal_table`, `cal_mapping` ; réponse à `fermer` par `GfsLink.onClose` ; version 0.2.0 ; toujours pas de `gfs.json` ni de table créée
- 2026-11-25 · `4954599` · code de `app/` en anglais (consigne 020) ; id et classes de la page renommés ; version 0.2.1 ; aucune table, colonne ni clé de réglage ne change
- 2026-12-01 · `e46aa34` · lot A de la maquette v4.1 (`docs/plan.md`, section 8) : le volet de gauche de l'hôte (mini-mois, agenda relié, « À venir seulement », recherche, une rubrique par colonne Choix, Choix multiple, Référence, Liste de références ou Oui / non) ; les filtres s'appliquent aux lignes avant `definir`, **le module du kit ne change pas** ; clés de stockage neuves `cal_side` et `cal_side_sections` (par `GfsLink.storageGet` / `storageSet`) ; clé de réglage de la vue réservée `cal_attributes` (lue seulement, écrite au geste au lot A2) ; aucune écriture dans le document (mesuré dans Grist 1.7.19) ; sous 900 px l'hôte resserre les écarts de `.cal-barre` pour tenir sur une ligne avec le bouton ☰ (à retirer quand l'hôte dessinera la barre, lots B et C) ; version 0.3.0 ; toujours pas de `gfs.json` ni de table créée
- 2026-12-01 · `d7adc34` · lot A2 : la roue devient un petit menu (Table et colonnes, Ajouter un attribut, langue grisée dans GFS, thème, crédits), plus de fenêtre des Réglages ; **« Ajouter un attribut » crée une colonne dans la table que lit la vue** (au seul clic « Créer la colonne », une `AddColumn` : colonne de données, Choix multiple avec ses choix ou Oui / non, au nom que la personne donne ; un nom déjà pris est refusé avant Grist) ; « Annuler » juste après fait une `RemoveColumn` **seulement si la colonne est restée vide** (une valeur écrite depuis la protège) ; aucune table créée ; le menu « … » d'une rubrique : la masquer pour soi (clé de stockage neuve `cal_side_hidden`) ou retirer l'attribut pour la vue (réglage `cal_attributes` écrit au geste, Grist le garde en attente de son « Enregistrer » ; la colonne reste) ; mesuré dans Grist 1.7.19 (10 essais sur 10) ; le module du kit ne change pas ; version 0.4.0
- 2026-12-01 · `8f4fa9e` · `kit/` à `b595243` (0.34.0, consigne 021) ; version 0.4.1 ; sans option nouvelle, le module garde sa barre et sa saisie : rien ne change à l'écran ni dans le document
- Aucun autre (pas de `gfs.json` ni de table ; Calendrier+ n'en crée aucune ; clés de réglages préfixées `cal_`, clés de stockage `cal_*`)

## Questions pour GFS
- Aucune pour l'instant

## Demandes à GFS
- Constats de GFS (012, point 4), sans changement demandé pour l'instant : à 658 px la barre d'outils passe sur deux lignes en vue Jour ; la sixième semaine du mois est coupée par le bas du panneau à 700 × 400 (elle se rejoint à la molette). Si le porteur veut les changer : demande ici, avec le commit.

## Adresses que l'app appelle
- https://docs.getgrist.com/grist-plugin-api.js · script · le script d'API des widgets de Grist, chargé par la page pour l'adaptateur Grist (`3a8a1a9`) · envoie des données de la personne : non (il parle au Grist qui contient le widget, par messages)
- aucune autre : `connect-src` et `img-src` (avec `data:`) n'ouvrent que `'self'` ; le reste est fermé par `default-src 'none'`

## Bibliothèques que l'app charge elle-même
- le script d'API des widgets de Grist (ci-dessus), le seul ; le module du calendrier est dans le kit, sous-module de ce dépôt servi par notre site

## Sécurité
- S1 · tenue · balise `<meta http-equiv="Content-Security-Policy">` dans `index.html`, empreinte refaite par `outils/versionner.mjs` ; essais dans `test/securite.test.mjs`
- S2 · tenue · `default-src 'none'`, `object-src`, `base-uri`, `form-action` et `frame-src` à `'none'`
- S3 · tenue · aucune adresse ouverte hors `'self'` et `data:` ; Calendrier+ n'appelle pas le serveur de Grist avec un jeton
- S4 · tenue · `script-src` : `'self'`, `'unsafe-eval'` (règle 11), l'adresse entière du script d'API de Grist et l'empreinte de la carte d'importation ; aucun `'unsafe-inline'`
- S5 · tenue · aucune bibliothèque de l'extérieur aujourd'hui
- S6 · tenue · aucune donnée envoyée ailleurs : l'app lit et écrit seulement le document Grist qui la contient (par l'API des widgets), ni mesure d'audience, ni journal d'erreurs ; aucun secret dans le dépôt
- S7 · en cours, prévue le 26/11 · `.github/dependabot.yml` suit le sous-module du kit chaque semaine ; le porteur l'active sur le dépôt live (`grist-factory`)
- S8 · tenue · kit 0.27.0 (25/11/2026), import en tête de `app/main.js` ; reste à le mesurer dans GFS
- S9 · en cours, prévue le 26/11 · `SECURITY.md` est à la racine ; le porteur active « Private vulnerability reporting » sur le dépôt live
