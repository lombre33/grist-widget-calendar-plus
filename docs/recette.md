# Recette de l'interface de Calendrier+

Écrite le 04/12/2026 sur `main` à la 0.51.0 : le code de l'app lu est celui du commit `c53db66`.

## 1. À quoi sert la recette

La recette est la liste de tout ce que la personne voit et touche dans Calendrier+, zone par zone, avec le résultat attendu de chaque geste. Elle se passe à la main, dans un vrai Grist.

Les tests passent, et pourtant, le 04/12, tu as trouvé trois défauts qu'ils ne voyaient pas : « Plus d'options » ne faisait rien de visible, « Modifier » non plus, et des intitulés anglais ou techniques (ORGANIZER, STATUS, Registration) se lisaient dans l'app en français. Les tests vérifiaient que le code appelait la bonne fonction ; personne ne vérifiait ce que l'écran montre. La recette comble ce trou.

### Quand la repasser

- Avant chaque livraison (chaque montée de version publiée).
- À chaque nouvelle fonction : on ajoute ses lignes ici, dans la zone où la personne la rencontre, avec un nouveau numéro. Un numéro n'est jamais réutilisé ; une ligne qui ne sert plus est barrée, pas effacée.
- Après une mise à jour du kit (`kit/`) : toute la partie « Vues ».

### Où la passer

1. Lancer le Grist du labo : `sh test/grist/lancer-grist.sh` (Grist 1.7.19, http://localhost:8484, il faut docker).
2. Dans un document neuf, poser Calendrier+ sur une table, avec « Accès complet ».
3. Dans le volet : « Ajouter un agenda › Nouvel agenda… », choisir le modèle « Agenda d'événements innovation » (`evenements-innovation`), cocher « Avec des exemples », puis « Créer l'agenda ». L'agenda s'ouvre avec ses 47 événements d'exemple.
4. Régler le widget à 700 × 400, puis le passer en pleine largeur.
5. Passer chaque zone deux fois : en français, puis en anglais (roue › Langue) ; et en thème Clair, puis Sombre (roue › Thème).

Le modèle PUI masque des éléments pour tous (son profil d'interface) : « Heures | Événements », « Sans date », les vues Jour, Personnalisée et Gantt, la rubrique « Agendas » du volet, « Reporter » et « Ajouter une personne » dans la fiche. On passe donc la recette en deux temps :

1. Tel quel : vérifier que ces éléments sont bien absents, et que rien d'autre ne l'est.
2. Puis roue › « Simplifier l'affichage… » › « Tout réafficher pour tous », et passer les lignes de ces éléments. À la fin, « Annuler » rend le profil de l'agenda.

Quelques lignes se passent aussi sur la démonstration (la page ouverte hors de Grist) : ce sont les états grisés « Dans Grist seulement ».

### Les droits par agenda (0.57.0)

Qui règle un agenda (son interface, ses attributs, la modération) : seule, les propriétaires du document (les éditeurs contribuent) ; dans GFS, l'administration de l'agenda que dit « Partager… » (contributeurs : écriture, visiteurs : lecture). Pour passer W-21, W-22, M-22 et S-26, il faut deux personnes dans un même Grist : `test/grist/essai-droits.cjs` lance le scénario sur un Grist de connexion d'essai (port 8485, commande en tête du fichier). À la main dans le Grist de la DINUM : la propriétaire ouvre l'agenda, puis une personne invitée comme éditrice. Ailleurs (un autre Grist), le rôle n'est pas connu et rien n'est grisé. Dans GFS, W-23 et B-20 attendent que GFS pose `origins()` (correctif du kit 0009).

### Qui a créé, qui a mis à la corbeille (0.67.0)

Dans un agenda, deux colonnes que l'administration seule lit (demande d'Antoine du 04/12, « Oui, partout ») : « Créé par » naît avec les événements de l'agenda (ou au premier « Créer » d'un agenda d'avant), « Mis à la corbeille par » au premier « Mettre à la corbeille ». Seule, Grist les remplit lui-même (formules déclenchées : « Nom <adresse> ») ; dans GFS, Calendar+ écrit ce que GFS dit de la personne (l'adresse ; le nom quand GFS le donnera, demande dans GFS-ETAT.md). Ce ne sont jamais des attributs. Pour passer F-26, W-60, N-14 et N-15 : `test/grist/essai-provenance.cjs`, sur le Grist à deux personnes du port 8485.

### Le circuit de validation (0.74.0)

Dans un agenda modéré, une ou deux étapes (choix d'Antoine du 04/12, « Un groupe par établissement ») : en deux étapes, l'établissement de l'événement (un attribut, Organisateur pour le PUI) le valide (« Validé par l'établissement »), puis l'administration le publie ; chaque étape peut refuser. Tant que GFS ne dit pas les groupes, l'administration de l'agenda décide aux deux étapes. « Modéré par » garde qui a décidé chaque étape (une ligne par décision), lue par l'administration seule, comme « Créé par ». Le modèle PUI naît en deux étapes ; un agenda modéré d'avant la 0.74.0 passe à deux étapes dans « À modérer › Circuit de validation ». Pour passer W-61 à W-63, F-27, N-16, N-17 et L-32 : `test/grist/essai-circuit.cjs` (port 8484), puis la zone « À modérer » de `recette.cjs`.

### Ce qui est automatisé

`test/grist/recette.cjs` (vrai Grist) et `test/navigateur/recette.test.mjs` (démonstration, 700 × 400, français puis anglais) ouvrent chaque zone tour à tour et appliquent les règles T-01 à T-04 à tout ce qu'ils voient ; les règles des libellés sont dans `test/grist/recette-libelles.cjs` (essais : `test/recette-libelles.test.mjs`).

Pour les lancer : `node --test test/recette-libelles.test.mjs test/navigateur/recette.test.mjs` (quelques minutes), puis, Grist du labo lancé, `node test/grist/recette.cjs` (environ 20 minutes : une recharge par bouton). Options : `CAL_ZONES=barre,fiche` (zones par nom), `CAL_CLICS=0` (libellés seuls), `CAL_LANGUE=en`, `CAL_PROFIL=tout` (« Tout réafficher pour tous » d'abord), `CAL_BILAN=<dossier>` (bilan Markdown et JSON, captures des clics sans effet). Ce qui détruit (Supprimer définitivement, Vider la corbeille, Fermer l'agenda), ce qui vide la zone balayée (Publier, Refuser) et les cases de « Simplifier l'affichage » ne se cliquent pas à l'aveugle : leurs essais dédiés sont nommés dans le bilan. Ils sont arrivés dans `main` au commit `26b6007` ; la colonne « Vérifié par » ne les cite pas, puisqu'ils touchent à tout. Ils ne remplacent pas le « Résultat attendu » de chaque ligne : ils disent qu'un clic a changé l'écran, pas qu'il a fait la bonne chose. Une ligne de la roue grisée entre-temps (« Exporter en .ics » quand la période ne montre rien, un vendredi après-midi) se clique quand même et dit sa raison (constat du passage du 04/12, venu de la recette et non de l'app).

La console sous Firefox (règle T-10) : `node test/grist/console-firefox.cjs`, Grist du labo lancé (une minute). Il faut Firefox : `CAL_FIREFOX=<exécutable>`, sinon ses emplacements usuels ; dans le cloud, `bash prototype/labo/installer-firefox.sh` du dépôt de GFS (Firefox de conda-forge, deux minutes ; les hôtes de Mozilla n'y sont pas joignables), que l'outil retrouve de lui-même. Sortie 0 : aucun message venu de Calendrier+ ; il liste à part, sans les compter, ceux de la page de Grist. `CAL_RELIRE=1` relit chaque fichier chargé comme la console le fait pour un fichier libéré (un Firefox neuf n'en libère aucun en quelques minutes) et compte à part les refus : 184 sur 184 tant que `default-src` est `'none'`.

### Comment lire les tableaux

- **N°** : un numéro stable (B-03 : la 3e ligne de la Barre).
- **Élément** : le texte visible en français, et l'anglais entre parenthèses.
- **Où** : le sélecteur CSS ou l'identifiant réel dans la page.
- **Geste** : ce que tu fais.
- **Résultat attendu** : ce que tu dois voir. Ce qui manque, ou ce qui se voit en plus, est un défaut.
- **Vérifié par** : le fichier de test qui touche à cet élément (trouvé en cherchant son sélecteur ou son texte dans `test/`). « à couvrir » : aucun test ne le touche. Un fichier cité ne veut pas dire que tout le résultat attendu est vérifié.

### Règles transversales

Elles valent pour chaque zone qui suit. Une ligne de zone qui les respecte n'a pas besoin de les répéter.

| N° | Élément | Où | Geste | Résultat attendu | Vérifié par |
|---|---|---|---|---|---|
| T-01 | Une seule langue à la fois | toute la page : texte, `title`, `aria-label`, `placeholder` | Passer chaque zone en français, puis en anglais (roue › Langue) | En français, aucun mot anglais d'interface ; en anglais, aucun mot français. Seules exceptions : les données saisies, les noms propres (Grist Factory, iCloud), les mots communs aux deux langues (Agenda, Description, Action, Date, Type, Total). | `test/intitules.test.mjs`, `test/recette-libelles.test.mjs`, `test/navigateur/recette.test.mjs`, `test/grist/recette.cjs` |
| T-02 | Aucun identifiant ni nom technique | toute la page | Lire chaque intitulé, chaque phrase | On lit le libellé de la colonne (« Organisateur »), jamais son identifiant (`Organizer`). Jamais `Calendrier_Events`, `Participation_Going`, `DeletedAt`, une clé de texte (`menu.columns`), `undefined`, `{n}`, `#12`, une date ISO (`2026-12-04`). | `test/intitules.test.mjs` (le volet, la fiche et la bulle) ; `test/recette-libelles.test.mjs`, `test/navigateur/recette.test.mjs`, `test/grist/recette.cjs` (toutes les zones ; pas encore `#12` ni les dates ISO) |
| T-03 | Chaque bouton actif fait quelque chose de visible | tout `button`, `[role="menuitem"]`, `[role="button"]` | Cliquer chaque bouton non grisé | L'écran change : une fenêtre, une bulle, un menu, une vue, un avis. Un clic qui n'écrit qu'en coulisse, ou dont l'effet est hors de l'écran, est un défaut (cas du 04/12 : « Plus d'options » et « Modifier » ne faisaient que sélectionner la ligne dans Grist). | `test/navigateur/recette.test.mjs`, `test/grist/recette.cjs` (capture avant et après chaque clic) |
| T-04 | Grisé, jamais masqué | `[aria-disabled="true"]` | Survoler, puis cliquer un bouton grisé | Il reste visible ; son infobulle dit pourquoi ; le clic affiche la raison sous lui (`.app-bubble-reason`, `.app-menu-reason`, `.side-hint`). Seules exceptions voulues : le profil « Simplifier l'affichage », et Langue et Thème dans GFS. | `test/navigateur/fiche.test.mjs`, `test/navigateur/annuaire.test.mjs`, `test/navigateur/recette.test.mjs`, `test/grist/recette.cjs` (le clic forcé d'un grisé doit changer l'écran) |
| T-05 | Annuler et Rétablir à 100 % | `#app-undo`, `#app-redo`, `.app-notice-action` | Après chaque écriture : Annuler, puis Rétablir | Chaque écriture dans Grist se défait et revient, dans Grist comme à l'écran ; l'avis dit « Annulé : … » puis « Rétabli : … ». | `test/history.test.mjs`, `test/grist/essais-modeles.cjs` |
| T-06 | Panneau de 700 × 400 | le cadre du widget | Régler le widget à 700 × 400 dans Grist, puis l'élargir | Rien ne déborde ; aucun défilement horizontal ; un texte coupé finit par « … » et a son infobulle ; bulles, menus et fenêtres restent dans le cadre. | `test/navigateur/agendas.test.mjs`, `test/navigateur/annuaire.test.mjs` |
| T-07 | Thèmes clair et sombre | roue › Thème | Passer chaque zone en Clair, puis en Sombre | Tout se lit (contraste) ; aucun fond blanc ni texte noir en dur dans le thème sombre ; les couleurs des catégories restent lisibles. | `test/couleurs-vives.test.mjs` |
| T-08 | Tout au clavier | toute la page | Tab, Entrée, Espace, Échap | Le focus se voit ; Échap ferme la couche du dessus et rend le focus au bouton d'où elle vient. | `test/navigateur/accessibilite.test.mjs` |
| T-09 | Vouvoiement | tous les textes | Lire les phrases | L'app vouvoie la personne (« Choisissez », « Vous pourrez annuler »). | à couvrir |
| T-10 | Console propre, sous Firefox et sous Chromium | la console du navigateur (F12), dans Grist et dans GFS | Ouvrir le document, attendre, puis ouvrir la console ; puis ouvrir le volet, une fenêtre de la roue et chaque vue, et la relire | Aucune ligne rouge ni jaune venue de Calendrier+ (son adresse, ses fichiers) : ni refus de la politique de sécurité (style, fichier, adresse), ni erreur de script. Une seule sorte de ligne est connue et attendue : sous Firefox, quand la console s'ouvre longtemps après le chargement, elle relit les fichiers que la page ne garde plus en mémoire (les modules qui ne gardent aucune fonction : `app/texts.js`, les autres `*-texts.js`, `kit/js/violations-start.js`, `violations.js`, `color-strings.js`, `calendrier/lien-kit.js`) sous la politique de la page, et `default-src 'none'` le lui refuse : « blocked the loading of a resource (default-src) ». La politique ne s'assouplit pas pour ça (le porteur, 04/12) ; une règle commune aux apps est demandée à GFS (`GFS-ETAT.md`). Dans GFS, les lignes de la page de GFS (deux styles refusés, des requêtes `/sql` en 403, ses propres fichiers relus) sont à GFS, même demande. | `test/grist/console-firefox.cjs` (vrai Grist, Firefox, console ouverte après coup ; `CAL_RELIRE=1` montre les relectures) ; `test/grist/labo.cjs` (Chromium : toute violation compte, l'API de Grist comprise) |
| T-11 | Marque blanche (`?marque=0`, consignes 014 et 015 de GFS, 0.66.0 et 0.72.0) | l'adresse du widget, seule et dans GFS | Ajouter `?marque=0` à la fin de l'adresse du widget (seule) ou de celle de GFS ; regarder la barre, la roue et ses Crédits, le titre de l'onglet, le Gantt grisé ; exporter un .ics ; en clair et en sombre, en français et en anglais, à 700 × 400 | « Grist Factory » nulle part : pas de logo (la roue au bout de la barre, sans vide), titre « Calendrier+ », Crédits réduits à « Licence GNU GPL v3.0 » (« License… »), raison du Gantt grisé sans le nom, .ics signé `-//Calendrier+//FR` (ses UID gardent leur domaine) ; rien n'est mis à la place. Aucune phrase ne dit « GFS » ni « Grist Factory Suite » : l'hôte s'appelle « Explorateur+ » (« Explorer+ »), par exemple « Dans Explorateur+ seulement, et bientôt… » sous les images et PDF de « Exporter ». Sans le paramètre, tout est comme avant, mot pour mot. | `test/marque.test.mjs`, `test/navigateur/marque.test.mjs`, `test/grist/essai-marque.cjs` |

## 2. Barre

La barre du haut, de gauche à droite (`#app-bar`).

| N° | Élément | Où | Geste | Résultat attendu | Vérifié par |
|---|---|---|---|---|---|
| B-01 | Ouvrir le volet / Fermer le volet (Open the panel / Close the panel) | `#app-side-toggle` | Clic, deux fois | Le volet `#side` s'ouvre, puis se ferme ; l'infobulle dit le geste suivant ; le choix reste à la visite suivante. | `test/navigateur/side.test.mjs`, `test/grist/essais.cjs` |
| B-02 | Nom de l'agenda | `.app-bar-table` | Regarder | Le nom de l'agenda (« Agenda d'événements innovation »), jamais `Calendrier_Events`. | `test/navigateur/bar.test.mjs` |
| B-03 | Aujourd'hui (Today) | `#app-today` | Clic | La période qui contient aujourd'hui. Infobulle « Aujourd'hui (touche T) » (« Today (T) »). | `test/navigateur/bar.test.mjs`, `test/navigateur/app.test.mjs` |
| B-04 | Période précédente (Previous period) | `#app-prev` | Clic | La période d'avant ; le titre `#app-period` change. | `test/navigateur/bar.test.mjs` |
| B-05 | Période suivante (Next period) | `#app-next` | Clic | La période d'après. | `test/navigateur/bar.test.mjs`, `test/navigateur/side.test.mjs` |
| B-06 | Titre de la période | `#app-period` | Regarder dans chaque vue | Semaine : « 23 – 29 novembre 2026 · S48 » (« Nov 23 – 29, 2026 · W48 ») ; Liste : « À partir du 4 décembre » (« From December 4 ») ; sans « S48 » quand « Numéros de semaine » est décoché. | `test/bar.test.mjs`, `test/navigateur/bar.test.mjs` |
| B-07 | Rechercher (Search) | `#app-search` | Taper un mot d'un titre, puis effacer | Seuls les événements qui contiennent le mot (titre ou personnes) restent ; effacer rend tout. | `test/navigateur/bar.test.mjs`, `test/navigateur/raccourcis.test.mjs` |
| B-08 | Annuler (Undo) | `#app-undo` | Clic après une écriture ; clic sans rien à annuler | La dernière écriture est défaite ; l'infobulle dit laquelle (« Annuler : … (Ctrl+Z) »). Sans rien à annuler : grisé, raison « Rien à annuler ». | `test/grist/essais-modeles.cjs`, `test/grist/essais-idees.cjs` |
| B-09 | Rétablir (Redo) | `#app-redo` | Clic après Annuler | L'écriture revient. Sinon grisé, raison « Rien à rétablir ». | `test/grist/essais-idees.cjs`, `test/navigateur/bar.test.mjs` |
| B-10 | Heures, ou Grille (Hours, or Grid) | `#app-mode-hours` | Clic | Jour et Semaine : la grille des heures (« Heures ») ; Mois et Année : la grille des jours, ou les douze petits mois (« Grille »). Le bouton est enfoncé (`aria-pressed`). Masqué par le profil PUI. | `test/navigateur/vues.test.mjs`, `test/navigateur/bar.test.mjs` |
| B-11 | Événements (Events) | `#app-mode-events` | Clic | Les événements seuls, en cartes. Masqué par le profil PUI. | `test/navigateur/vues.test.mjs`, `test/navigateur/bar.test.mjs` |
| B-12 | Masquer ce qui est passé (Hide past events) | `#app-past` | Clic, deux fois | Le passé disparaît, puis revient estompé ; l'infobulle suit. Sous 976 px de large (940 avant la 0.60.0), la case passe dans le menu des vues. | `test/grist/essais-0312.cjs`, `test/navigateur/side.test.mjs` |
| B-13 | Sans date (n) (No date (n)) | `#app-undated` | Clic | Le plateau « Sans date » s'ouvre (`.cal-plateau`). Sans ligne sans date : grisé, raison « Aucune ligne sans date ». Masqué par le profil PUI. | `test/navigateur/bar.test.mjs`, `test/grist/essais.cjs` |
| B-14 | À modérer (n) (To review (n)) | `#app-moderate` | Clic | La fenêtre « À modérer » s'ouvre. Le bouton n'existe que dans un agenda modéré (le PUI l'est). | `test/grist/essais-modeles.cjs` |
| B-15 | Vues ▾ (Views ▾) | `#app-views` | Clic, puis second clic | Le menu des vues s'ouvre (`#app-views-menu`), le second clic le ferme ; l'étiquette dit la vue montrée. | `test/navigateur/vues.test.mjs`, `test/navigateur/bar.test.mjs` |
| B-16 | Créer + (Create +) | `#app-create` | Clic | La bulle de création s'ouvre près du bouton ; le titre a le focus. | `test/navigateur/bar.test.mjs`, `test/grist/essais.cjs` |
| B-17 | Réglages (Settings), la roue | `#app-settings` | Clic, puis second clic | Le menu de la roue s'ouvre (`#app-settings-menu`), le second clic le ferme. | `test/navigateur/app.test.mjs`, `test/grist/essais-idees.cjs` |
| B-18 | Logo Grist Factory | `#app-logo` | Regarder | Le logo en haut à droite ; texte de remplacement « Grist Factory ». Absent avec `?marque=0` (T-11). | `test/navigateur/app.test.mjs`, `test/navigateur/bar.test.mjs` |
| B-19 | La barre entière | `#app-bar` | 700 × 400, puis 1200 px | Tout tient sur une ligne ; rien ne passe sous la roue ; rien n'est coupé sans infobulle. | `test/navigateur/bar.test.mjs` |
| B-20 | Créer + pour un visiteur de l'agenda (0.57.0) | `#app-create` | Dans GFS, un agenda partagé en lecture : clic | Grisé, jamais masqué ; la raison : « Cet agenda est en lecture seule pour vous : la personne qui vous l'a partagé ne vous donne que la lecture. » Un contributeur et l'administration créent. Glisser un événement ne le déplace pas. | `test/droits.test.mjs`, `test/grist/essai-droits.cjs` (contributeur) |
| B-21 | Exporter (Export) | `#app-export` | Clic ; largeur de 1440 px, puis 975 px et 700 × 400 | La fenêtre « Exporter » (`#app-export-window`) s'ouvre sur le mois. Le bouton est juste avant la roue ; infobulle « Exporter : images et PDF pour LinkedIn, fichier .ics ». Sous 976 px, il laisse sa place à la période (« Exporter… » de la roue le garde). Masqué par la case « Exporter » de « Simplifier l'affichage », avec sa ligne de la roue. | `test/navigateur/export.test.mjs`, `test/navigateur/bar.test.mjs`, `test/grist/recette.cjs` |

## 3. Volet latéral

La colonne de gauche (`#side`), de haut en bas. Le modèle PUI masque la rubrique « Agendas » : passe S-06 à S-16 après « Tout réafficher pour tous ».

| N° | Élément | Où | Geste | Résultat attendu | Vérifié par |
|---|---|---|---|---|---|
| S-01 | Créer (Create) | `#side-create` | Clic | La bulle de création s'ouvre. Grisé : la raison s'affiche sous lui (`.side-create-why`). | `test/navigateur/annuaire.test.mjs`, `test/navigateur/bar.test.mjs` |
| S-02 | Rechercher (Search) | `.side-search-input` | Taper un mot | Le même filtre que la recherche de la barre. | `test/navigateur/side.test.mjs`, `test/navigateur/bar.test.mjs` |
| S-03 | Mini-mois : Mois précédent / Mois suivant (Previous month / Next month) | `.side-arrow-prev`, `.side-arrow-next` | Clic | Le mini-mois change de mois ; le calendrier ne bouge pas. | `test/navigateur/side.test.mjs` |
| S-04 | Mini-mois : un jour | `.side-day` | Clic | Le calendrier va à ce jour. Aujourd'hui et les jours montrés sont marqués (`.side-day-today`, `.side-day-shown`). Un lecteur d'écran lit une date en clair. | `test/navigateur/side.test.mjs` |
| S-05 | Mini-mois : numéro de semaine | `.side-week` | Survoler | Infobulle « Semaine 49 » (« Week 49 ») ; en-tête « S » (« W »). | `test/navigateur/side.test.mjs` |
| S-06 | Rubrique Agendas (Calendars) | `.side-section[data-key="agendas"] .side-head` | Clic sur l'en-tête | La rubrique se replie, puis se déplie ; le badge compte les agendas cachés. Masquée par le profil PUI. | `test/grist/essais.cjs` |
| S-07 | Case d'un agenda | `.side-agenda` | Clic, deux fois | Ses événements se cachent, puis reviennent ; l'infobulle dit le geste. | `test/grist/essais-0312.cjs`, `test/grist/essais-modeles.cjs` |
| S-08 | « … » d'un agenda (Calendar "…": options) | `.side-agenda-line .side-more` | Clic | Le menu `#side-agenda-menu` : « Couleur… », « Colonnes et attributs… », puis « Fermer l'agenda » (agenda ouvert) ou « Retirer de la liste ». | `test/grist/essais-0312.cjs`, `test/grist/essais-modeles.cjs` |
| S-09 | Couleur… (Colour…) | `#side-agenda-menu [data-id="color"]` | Clic, choisir une couleur | La palette `#side-agenda-color` s'ouvre ; les événements sans couleur à eux la prennent ; Annuler l'enlève. | `test/grist/essais-0312.cjs` |
| S-10 | Colonnes et attributs… (Columns and attributes…) | `#side-agenda-menu [data-id="columns"]` | Clic | La fenêtre `#app-setup-window` s'ouvre. | `test/navigateur/app.test.mjs` |
| S-11 | Fermer l'agenda (Close the calendar) | `#side-agenda-menu [data-id="close"]` | Clic | Retour à la table de la vue ; l'agenda reste dans Grist et se rouvre depuis le volet. | `test/agendas-fichiers.test.mjs`, `test/modeles.test.mjs` |
| S-12 | Retirer de la liste (Remove from the list) | `#side-agenda-menu [data-id="remove"]` | Clic sur une table superposée ou un agenda en lien | Il quitte le volet ; la table reste dans Grist ; Annuler le remet. | `test/navigateur/side.test.mjs`, `test/grist/essais.cjs` |
| S-13 | Ajouter un agenda (Add a calendar) | `.side-add-agenda` | Clic | Le menu `#side-add-agenda-menu` : « Nouvel agenda… », « Depuis une autre table du document… », « Un agenda en lien (.ics)… ». Grisé (démonstration) : la raison sous le bouton. | `test/grist/essais-0312.cjs`, `test/grist/essais-modeles.cjs` |
| S-14 | Nouvel agenda… (New calendar…) | `#side-add-agenda-menu [data-id="new"]` | Clic | La fenêtre « Nouvel agenda » (`#app-agenda-window`). | `test/navigateur/agendas.test.mjs`, `test/grist/essais-modeles.cjs` |
| S-15 | Depuis une autre table du document… (From another table of the document…) | `#side-add-agenda-menu [data-id="table"]` | Clic | Le menu `#app-overlay-menu` : une case par table ; cochée, la table se montre par-dessus, en lecture seule ; Annuler la retire. | `test/grist/essais-0312.cjs`, `test/grist/essais-idees.cjs` |
| S-16 | Un agenda en lien (.ics)… (A linked calendar (.ics)…) | `#side-add-agenda-menu [data-id="feed"]` | Clic | La fenêtre « Agendas en lien » (`#app-feeds-window`). | `test/grist/essais-idees.cjs` |
| S-17 | En-tête d'une rubrique (Macro-événement, Catégorie, Organisateur, Public cible) | `.side-section[data-key^="attr:"] .side-head-title` | Regarder, puis cliquer | Le libellé de la colonne dans la langue de l'app (« ORGANISATEUR » en français, majuscules par le style ; « ORGANIZER » en anglais) ; le clic replie la rubrique. | `test/grist/essais-modeles.cjs`, `test/grist/essais-0312.cjs` |
| S-18 | Valeur d'une rubrique | `.side-section[data-key^="attr:"] .side-row` | Cocher deux valeurs | Seuls les événements qui ont l'une d'elles restent ; la case porte la couleur du choix. Une référence se lit par son nom, jamais « #3 ». | `test/navigateur/side.test.mjs`, `test/grist/essais.cjs` |
| S-19 | « … » d'une rubrique (Section "…": options) | `.side-section .side-more` › `#side-rubric-menu` | Clic | « Masquer cette rubrique » (pour vous) et « Retirer l'attribut » (pour toute la vue). Le sous-titre nomme la colonne par son libellé. | `test/navigateur/side.test.mjs`, `test/grist/essais.cjs` |
| S-20 | Masquer cette rubrique (Hide this section) | `#side-rubric-menu [data-id="hide"]` | Clic | La rubrique passe dans « Masquées : … » (`.side-hidden`) ; « Tout afficher » la rend. | `test/navigateur/side.test.mjs` |
| S-21 | Retirer l'attribut (Remove the attribute) | `#side-rubric-menu [data-id="remove"]` | Clic | La rubrique quitte la vue pour tous ; la colonne reste dans Grist ; Annuler la remet. | à couvrir |
| S-22 | Effacer les filtres (n) (Clear filters (n)) | `.side-clear` | Clic | Les cases et la recherche se vident ; le bouton disparaît. | `test/navigateur/side.test.mjs`, `test/grist/essais.cjs` |
| S-23 | Sans valeur pour l'instant : … (No value yet: …) | `.side-empty-rubrics` | Regarder | Les rubriques vides, nommées par leur libellé. | `test/grist/essais-0312.cjs` |
| S-24 | Ajouter un attribut (Add an attribute) | `.side-add-line` | Clic | La fenêtre « Nouvel attribut » (`#app-attribute-window`). Jamais masqué : grisé, avec sa raison, pour qui ne peut pas modifier le document. | `test/navigateur/side.test.mjs`, `test/grist/essais-modeles.cjs` |
| S-25 | Temps passé… (Time spent…) | `.side-recap` | Clic | La fenêtre « Temps passé » (`#app-recap-window`). | `test/navigateur/profil.test.mjs`, `test/navigateur/side.test.mjs` |
| S-26 | Retirer l'attribut, sans le droit de régler l'agenda (0.57.0) | `#side-rubric-menu [data-id="remove"]` | Agenda ouvert par un éditeur qui n'est pas propriétaire (seule), ou un contributeur ou un visiteur (GFS) : clic | Grisé ; la raison sous le menu : « Réservé aux propriétaires du document : … » (seule) ou « Réservé à l'administration de cet agenda : … » (GFS). « Masquer cette rubrique » reste. | `test/navigateur/droits.test.mjs` |
| S-27 | Rubrique d'un attribut réservé (0.57.0) | `.side-section[data-key="attr:…"]` | Un attribut dont `Settings.visibility` dit `admins`, vu par qui n'administre pas | La rubrique n'est pas dans le volet, ni le champ dans la fiche et la bulle de création ; l'administration (et tout le monde quand le rôle n'est pas connu) la voit. Un confort d'affichage : la valeur reste lisible dans Grist. | `test/droits.test.mjs` (withRights) ; le choix se règle dans « Colonnes et attributs » (fil des attributs) |

## 4. Vues

Le calendrier lui-même est dessiné par le module du kit (`kit/js/calendrier/`) ; l'app écrit dans Grist et ouvre ses bulles. Chaque vue se passe en Grille, puis en Événements quand le mode existe.

| N° | Élément | Où | Geste | Résultat attendu | Vérifié par |
|---|---|---|---|---|---|
| V-01 | Jour (Day) | `.cal-principal.cal-vue-jour`, `.cal-heures` | Menu des vues › Jour, ou J, ou 1 | La grille des heures d'un jour ; la ligne de l'heure (`.cal-maintenant`) ; la bande « Journée » en haut. Masquée par le profil PUI. | `test/navigateur/vues.test.mjs`, `test/grist/essais-0312.cjs` |
| V-02 | Semaine (Week) | `.cal-principal.cal-vue-semaine` | S, ou 2 | Sept jours (cinq sans les week-ends). Dans l'agenda PUI, la Semaine s'ouvre en cartes. | `test/navigateur/vues.test.mjs`, `test/grist/essais-0312.cjs` |
| V-03 | Personnalisée (Custom) | `.cal-principal.cal-vue-personnalisee` | Menu des vues › Personnalisée | Les seuls jours cochés dans « Jours montrés ». Masquée par le profil PUI. | `test/bar.test.mjs` |
| V-04 | Mois (Month) | `.cal-principal.cal-vue-mois .cal-corps` | M, ou 3 | Quatre à six semaines ; une barre par événement (`.cal-evt`) ; le numéro de semaine (`.cal-sem`). | `test/grist/essais.cjs`, `test/grist/essais-0312.cjs` |
| V-05 | Année (Year) | `.cal-annee` | A (Y en anglais), ou 4 | Douze petits mois, teintés selon le nombre d'événements ; légende « Moins … Plus » (« Less … More »). | `test/navigateur/vues.test.mjs`, `test/navigateur/bar.test.mjs` |
| V-06 | Liste (List) | `.cal-agenda-corps` | L, ou 5 | Les événements à partir du jour, groupés par date ; le titre dit « À partir du … ». | `test/navigateur/vues.test.mjs`, `test/grist/essais.cjs` |
| V-07 | Gantt | `.cal-gantt` | G, ou 6 | Une barre par événement sur les jours du mois. Masqué par le profil PUI. | `test/grist/essais-idees.cjs`, `test/grist/essais-modeles.cjs` |
| V-08 | Mode Événements, Jour et Semaine | `.cal-mode-cartes .cal-carte` | `#app-mode-events` | Une colonne par jour, des cartes (heure, type, titre, lieu, personnes) ; « Rien de prévu », « Week-end » sur un jour vide ; « + Ajouter » par jour. | `test/grist/essais-modeles.cjs`, `test/navigateur/vues.test.mjs` |
| V-09 | Mode Événements, Mois et Année | `.cal-cartes-grille`, `.cal-cartes-annee` | `#app-mode-events` au Mois, puis à l'Année | Les cartes des jours, ou des mois ; l'en-tête ouvre le jour ou le mois. | `test/grist/capture-mois-cartes.cjs` |
| V-10 | Onglets des jours (cadre étroit) | `.cal-cartes-onglets .cal-onglet` | Clic ; ← → Début Fin | Le jour choisi devient le jour courant ; le focus le suit ; le nombre d'événements est sur l'onglet. | `test/grist/essais-modeles.cjs`, `test/navigateur/vues.test.mjs` |
| V-11 | Ouvrir un événement | `.cal-evt`, `.cal-bloc`, `.cal-carte`, `.cal-agenda-ligne`, `.cal-gantt-barre`, `.cal-puce` | Clic, ou Entrée, ou Espace | La fiche de l'événement s'ouvre près de lui. | `test/grist/essais-repetition.cjs`, `test/navigateur/fiche.test.mjs` |
| V-12 | Créer depuis une case vide | `.cal-fond`, `.cal-num`, `.cal-colonne`, `.cal-cartes-ajouter`, `.cal-agenda-date`, `.cal-an-jour` | Clic | La bulle de création, avec le jour (et l'heure, dans la grille des heures) déjà posés. | `test/navigateur/app.test.mjs`, `test/grist/essais-0312.cjs` |
| V-13 | Glisser un événement | `.cal-evt`, `.cal-bloc`, `.cal-carte`, `.cal-gantt-barre` | Glisser sur un autre jour ou une autre heure | Il change de date dans Grist ; l'avis « « Titre » déplacé au … » avec Annuler. Une occurrence déplace toute sa série. | `test/retours-0312.test.mjs`, `test/heures-fiche.test.mjs` |
| V-14 | Étirer un bloc | `.cal-poignee` | Glisser la poignée, ou Maj + ↓ / Maj + ↑ | La fin change par pas ; Annuler la remet. | `test/grist/essais.cjs`, `test/navigateur/bar.test.mjs` |
| V-15 | Décaler une barre du Gantt | `.cal-gantt-barre` | Alt + ← / Alt + → | Un jour plus tôt ou plus tard ; Annuler. | `test/grist/essais-idees.cjs` |
| V-16 | « +n » du Mois | `.cal-plus` | Clic | La liste du jour (`.cal-liste`) s'ouvre ; une ligne ouvre la fiche ; Échap ou × la ferme. Le titre dit « Événements du … », pas « Tâches ». | à couvrir |
| V-17 | En-tête d'un jour | `.cal-tete-jour`, `.cal-cartes-tete` | Clic | Ce jour en vue Jour (infobulle « Ouvrir le … en vue Jour »). | `test/navigateur/vues.test.mjs` |
| V-18 | En-tête d'un mois (Année) | `.cal-an-tete` | Clic | Ce mois en vue Mois. | `test/navigateur/vues.test.mjs` |
| V-19 | Liste : Grouper par Date / Catégorie | `.cal-agenda-choix-groupe button` | Clic | Les groupes changent. | `test/navigateur/vues.test.mjs` |
| V-20 | Liste : Afficher la suite (n) (Show more (n)) | `.cal-agenda-suite` | Clic | Les événements suivants s'ajoutent. | à couvrir |
| V-21 | Plateau Sans date | `.cal-plateau .cal-puce` | Glisser une puce sur un jour | La ligne reçoit cette date et quitte le plateau ; Annuler. L'aide dit « événement », pas « tâche ». | `test/navigateur/bar.test.mjs` |
| V-22 | Lecture seule | `.cal-grise` | Glisser un événement d'une table superposée | Il ne bouge pas ; l'infobulle dit pourquoi (« … · Lecture seule »). | à couvrir |

## 5. Bulle de création

La bulle qui s'ouvre par « Créer », la touche C ou un clic sur une case vide (`.app-create`).

| N° | Élément | Où | Geste | Résultat attendu | Vérifié par |
|---|---|---|---|---|---|
| C-01 | Bandeau « Événement · agenda » (Event · calendar) | `.app-create-head .app-create-kind` | Regarder | « ÉVÉNEMENT · AGENDA D'ÉVÉNEMENTS INNOVATION » (majuscules par le style), jamais un nom de table technique. | à couvrir |
| C-02 | Fermer (Close) × | `.app-create [data-tool="x"]` | Clic, ou Échap | La bulle se ferme sans rien écrire ; le focus revient d'où elle vient. | `test/grist/essais-modeles.cjs`, `test/grist/essais.cjs` |
| C-03 | Titre : « Ajouter un titre » (Add a title) | `.app-create-title` | Taper, puis Entrée | Entrée enregistre, comme « Enregistrer ». | `test/grist/essais.cjs`, `test/navigateur/creation.test.mjs` |
| C-04 | Jour et heures | `.app-create-when .app-create-day`, `.app-time-start`, `.app-time-end` | Taper « 9h30 », « 14 », puis une heure illisible, puis une fin avant le début | Une heure lisible est gardée et la durée suit ; une heure illisible, ou une fin avant le début, est refusée, dite sous la bulle, et l'heure d'avant revient. | `test/navigateur/bar.test.mjs` |
| C-05 | Durées : 30 min, 1 h…, Journée (All day) | `.app-create .app-chips-indent .app-chip` | Clic | La fin suit la durée ; « Journée » retire l'heure. Grisées, avec leur raison, si Début ne garde que le jour ou s'il n'y a pas de colonne Fin. | à couvrir |
| C-06 | Attributs de la fiche (Catégorie, Organisateur, Places…) | `.app-create-fields` | Choisir, taper | Chaque champ porte le libellé de sa colonne dans la langue de l'app. Un nombre illisible est refusé, nommé par son libellé. Le Statut n'y est pas : l'événement naît « Proposé ». | `test/navigateur/creation.test.mjs` |
| C-07 | Se remplit dans la fiche (Filled in on the card) | `.app-create-fields .app-panel-empty` | Survoler | L'infobulle dit que la colonne se remplit dans la fiche, une fois l'événement créé. | `test/navigateur/creation.test.mjs` |
| C-08 | Personne : Choisir dans l'annuaire… (Choose from the directory…) | `.app-create-person .app-link-button` | Clic | Dans GFS : la fenêtre de l'annuaire ; hors de GFS : grisé, la raison au clic. | `test/navigateur/annuaire.test.mjs` |
| C-09 | Retirer {nom} × (Remove {name}) | `.app-create-person-clear` | Clic | La personne choisie s'en va. | `test/navigateur/annuaire.test.mjs` |
| C-10 | Note « S'écrit dans la table … » | `.app-create-note` | Regarder | Le nom de l'agenda, jamais `Calendrier_Events`. | `test/navigateur/bar.test.mjs`, `test/grist/essais.cjs` |
| C-11 | Plus d'options (More options) | `.app-create-foot .app-link-button` | Avec un titre, clic | L'événement est créé, la bulle se ferme et sa fiche s'ouvre aussitôt, pour remplir le reste (F-10, F-11). Sans titre : « Donnez un titre… » dans le pied. Démonstration : grisé, la raison au clic. | `test/navigateur/bar.test.mjs`, `test/navigateur/creation.test.mjs` |
| C-12 | Enregistrer (Save) | `.app-create-foot .app-primary` | Clic | La ligne est écrite ; la bulle se ferme ; l'événement apparaît ; l'avis « « Titre » ajouté… » avec Annuler. Dans l'agenda PUI, l'avis ajoute « Il est proposé… ». | `test/navigateur/creation.test.mjs`, `test/navigateur/annuaire.test.mjs` |
| C-13 | Raison d'un refus | `.app-create-foot .app-bubble-reason` | Enregistrer sans titre | « Donnez un titre : rien n'est écrit sans titre. » dans le pied, toujours visible ; le focus revient au titre. | `test/navigateur/creation.test.mjs`, `test/navigateur/bar.test.mjs` |
| C-14 | Refus de Grist | `.app-create-foot .app-bubble-reason` | Enregistrer avec un compte en lecture seule | La raison en clair (« Non enregistré : vos droits… ») ; la bulle reste ouverte. | `test/navigateur/agendas.test.mjs`, `test/navigateur/annuaire.test.mjs` |
| C-15 | La bulle dans le cadre | `.app-create` | L'ouvrir depuis une case du bas, en 700 × 400 | Elle reste dans le cadre ; le pied (« Plus d'options », « Enregistrer ») reste visible quand elle défile. | `test/navigateur/bar.test.mjs`, `test/navigateur/creation.test.mjs` |
| C-16 | Plus d'options quand l'événement neuf ne se voit pas | `.app-create-foot .app-link-button` | Cocher une Catégorie dans le volet, puis créer par « Plus d'options » un événement d'une autre catégorie ; refaire en vue Année, puis sur un jour du Mois déjà plein (« +n ») | La fiche de l'événement neuf s'ouvre quand même, ou un avis dit pourquoi on ne le voit pas. | à couvrir |
| C-17 | Jour (Day), avec le jour de la semaine à côté | `.app-create input.app-date-start`, `.app-date-weekday` | Changer la date | Le jour change, l'heure du créneau reste ; le jour de la semaine suit. | `test/navigateur/creation.test.mjs`, `test/creation-date.test.mjs`, `test/grist/essais-0312.cjs` |
| C-18 | Jusqu'au (Until) | `.app-create input.app-date-end` | Sur une journée entière, choisir un jour plus tard | L'événement s'étend sur plusieurs jours ; Début et Fin écrits dans Grist (vrai Grist : 14 → 16 décembre). | `test/navigateur/creation.test.mjs`, `test/grist/essais-0312.cjs` |
| C-19 | Jusqu'au grisé | `.app-create input.app-date-end[aria-disabled="true"]` | Avec des heures, ou sans colonne Fin : cliquer | Il reste visible, grisé ; sa raison s'affiche dans le pied. | `test/creation-date.test.mjs` |
| C-20 | Fin avant le début | `.app-create input.app-date-end` | Choisir un jour avant le Jour | Refusé et dit dans le pied ; l'ancienne date revient ; rien n'est écrit. | `test/creation-date.test.mjs` |
| C-21 | Largeur de la bulle | `.app-create` | L'ouvrir en 700 × 400 et en pleine largeur | 480 px, toujours dans le cadre (passe GFS : 480 × 301 dans le cadre de 700 × 400). | `test/navigateur/creation.test.mjs`, `docs/demandes-gfs/passe-cal-creation.mjs` |
| C-22 | Choix en liste : Rechercher un choix… (Search a choice…) (0.58.0) | `.app-create .app-choice-list` | Un attribut réglé « Liste avec recherche » : taper « energie », Entrée ; Échap | La liste cochée filtre sans tenir compte des accents ni des majuscules ; Entrée pose le seul choix trouvé ; Échap vide la recherche sans fermer la bulle ; « Aucun choix ne correspond » quand rien ne va. | `test/navigateur/choix-liste.test.mjs`, `test/choix-en-liste.test.mjs` |
| C-23 | Valeur prise dans une table (0.62.0) | `.app-create .app-create-fields` | Choisir une ligne | Les lignes de la table visée, rangées par leur nom, en boutons ou en liste avec recherche ; le numéro de la ligne s'écrit. | `test/grist/essais-attributs.cjs` (« valeurs prises dans une table ») |

## 6. Fiche d'événement (disposition D)

La fiche qui s'ouvre au clic sur un événement (`.app-event-card`), de haut en bas : bandeau et outils, titre et heures, lieu et personnes, description, encadré des attributs, sections repliables, pied.

| N° | Élément | Où | Geste | Résultat attendu | Vérifié par |
|---|---|---|---|---|---|
| F-01 | Bandeau « Catégorie · agenda » | `.app-event-card .app-bubble-band-text` | Regarder, en clair puis en sombre | La catégorie et l'agenda, sur la couleur de la catégorie, lisibles dans les deux thèmes. | `test/navigateur/creation.test.mjs`, `test/navigateur/fiche.test.mjs` |
| F-02 | Ajouter une personne de l'annuaire (Add a person from the directory) | `.app-event-card [data-tool="person-plus"]` | Clic | Dans GFS : l'annuaire s'ouvre et la fiche se ferme ; hors de GFS : grisé, la raison au clic. Masqué par le profil PUI. | `test/navigateur/annuaire.test.mjs` |
| F-03 | Mettre à la corbeille (Move to trash) | `.app-event-card [data-tool="trash"]` | Clic, ou Suppr | L'événement disparaît, l'avis propose Annuler ; la première fois, l'avis nomme la colonne créée par un libellé lisible. Lecture seule : grisé, la raison au clic. | `test/navigateur/raccourcis.test.mjs`, `test/grist/essais-corbeille.cjs` |
| F-04 | Fermer (Échap) (Close (Esc)) | `.app-event-card [data-tool="x"]` | Clic, ou Échap | La fiche se ferme ; le focus revient à l'événement. | `test/grist/essais-modeles.cjs`, `test/grist/essais.cjs` |
| F-05 | Titre | `.app-bubble-title` | Regarder | Le titre, ou « Sans titre » (« Untitled »). | `test/navigateur/fiche.test.mjs`, `test/grist/essais-modeles.cjs` |
| F-06 | Quand, et les heures | `.app-bubble-when`, `.app-bubble-when-text`, `.app-time-start`, `.app-time-end` | Changer l'heure de début, puis de fin | « jeudi 4 décembre · » puis les heures ; l'heure part dans Grist ; Annuler la remet. Sur plusieurs jours ou sans date : champs grisés, la raison au clic. | `test/navigateur/heures-fiche.test.mjs`, `test/navigateur/bar.test.mjs` |
| F-07 | Lieu, personnes | `.app-bubble-rows .app-bubble-row` | Regarder | Le lieu et les noms des personnes, jamais « #12 ». | `test/navigateur/vues.test.mjs`, `test/navigateur/annuaire.test.mjs` |
| F-08 | Description et tâches (Description and tasks) | `.app-bubble-notes`, `.app-bubble-task input` | Cocher une tâche | La case s'écrit dans la Description ; « 2/5 » se met à jour ; Annuler. | `test/navigateur/fiche.test.mjs`, `test/grist/essais-idees.cjs` |
| F-09 | Intitulé d'un attribut | `.app-bubble-panel .app-panel-label` | Regarder en français, puis en anglais | Le libellé de la colonne dans la langue de l'app : « ORGANISATEUR », « STATUT », « INSCRIPTION », « PLACES » (majuscules par le style) ; en anglais « ORGANIZER », « STATUS »… | `test/navigateur/creation.test.mjs`, `test/navigateur/fiche.test.mjs` |
| F-10 | Valeur d'un Tag (Catégorie, Organisateur, Public cible…) | `.app-bubble-tag .app-panel-value` | Clic, choisir une valeur | Les choix s'ouvrent (`.app-panel-editor`) ; le choix s'écrit ; Annuler. Vide : « à remplir ». Lecture seule : grisé, la raison au clic. | `test/navigateur/fiche.test.mjs`, `test/grist/essais-0312.cjs` |
| F-11 | Valeur texte, nombre, jour ou Oui / Non (Places, Inscription…) : « Modifier « Places » » | `.app-panel-row[data-edit] .app-panel-value`, `.app-panel-input` | Clic ; taper ; Entrée, ou quitter le champ ; Échap ; un nombre illisible | Un champ s'ouvre ; Entrée ou la sortie du champ écrit la valeur, Échap annule ; Oui / Non bascule d'un clic ; un nombre illisible est refusé, nommé par son libellé ; l'avis « « Titre » : Places modifié » propose Annuler. | `test/navigateur/fiche.test.mjs`, `test/grist/essais-modeles.cjs` |
| F-12 | Valeur qui ne se modifie pas ici (Référence comme Macro-événement, formule, date avec heure) | `.app-panel-row[data-edit="locked"] .app-panel-cell` | Survoler | La valeur se lit, par son nom (jamais « #3 ») ; l'infobulle dit qu'elle se modifie dans Grist. | `test/creation-fiche.test.mjs`, `test/agendas-lien.test.mjs` |
| F-13 | Reporter (Postpone) | `.app-bubble-postpone .app-fold-toggle` | Ouvrir ; choisir « Demain », « +1 semaine », « Lundi prochain », ou une date puis « OK » | L'événement change de jour ; Annuler. Une date vide : « Choisissez d'abord un jour. ». Masqué par le profil PUI. | `test/navigateur/fiche.test.mjs`, `test/grist/essais-0312.cjs` |
| F-14 | Répéter (Repeat) | `.app-bubble-repeat .app-fold-toggle` | Ouvrir ; « Chaque semaine » ; « Jusqu'au » + « Appliquer » ; « Sans fin » | Les occurrences apparaissent ; la première fois, l'avis nomme la colonne créée par son libellé ; Annuler. | `test/grist/essais-repetition.cjs` |
| F-15 | Épingler une section | `.app-fold-pin` | Clic | La section reste ouverte sur toutes les fiches ; infobulle « Épingler « Reporter »… ». | `test/navigateur/fiche.test.mjs` |
| F-16 | Action « Participation » : Je participe, Peut-être (Attendance: Going, Maybe) | `.app-bubble-foot .app-foot-action`, `.app-foot-choices .app-answer` | Clic, choisir une réponse | Votre réponse s'écrit ; le nombre change ; Annuler. Les mots suivent la langue de l'app. | `test/navigateur/fiche.test.mjs`, `test/grist/essais-0312.cjs` |
| F-17 | Lien « Inscription » | `.app-foot-link` | Clic | La page s'ouvre dans un nouvel onglet ; le bouton dit « Inscription », jamais « Registration » en français. | `test/grist/essais-0312.cjs`, `test/navigateur/fiche.test.mjs` |
| F-18 | Plus de « Modifier » dans le pied | `.app-bubble-foot` | Regarder | Aucun bouton « Modifier » (retiré en 0.50.0) : tout ce qui se modifie le fait dans la fiche (F-10, F-11). | `test/navigateur/bar.test.mjs`, `test/navigateur/fiche.test.mjs` |
| F-19 | Raison d'un geste refusé | `.app-event-card .app-bubble-reason` | Clic sur un bouton grisé | La raison s'affiche dans la fiche, dans la langue de l'app. | `test/navigateur/fiche.test.mjs`, `test/navigateur/annuaire.test.mjs` |
| F-20 | La fiche dans le cadre | `.app-event-card` | Ouvrir un événement du bas, en 700 × 400 | La fiche reste dans le cadre et défile ; le pied reste visible. | `test/grist/essais-repetition.cjs`, `test/grist/essais-corbeille.cjs` |
| F-21 | Largeur de la fiche | `.app-bubble[role="dialog"]` | L'ouvrir en 700 × 400 et en pleine largeur | 480 px (380 avant la 0.56.0), toujours dans le cadre. | `test/navigateur/creation.test.mjs` |
| F-22 | Choix en liste dans la fiche (0.58.0) | `.app-bubble .app-panel-value[data-edit]` puis `.app-choice-list` | Clic sur la valeur d'un attribut « Liste avec recherche » | Même liste cochée avec recherche que C-22 ; le choix s'écrit, Annuler le rend. | `test/navigateur/choix-liste.test.mjs`, `test/grist/essais-attributs.cjs` |
| F-23 | Valeur prise dans une table, dans la fiche (0.62.0) | `.app-bubble .app-panel-value[data-edit]` | Clic sur la valeur, choisir une ligne ; Annuler | Les lignes rangées par leur nom ; un clic écrit le numéro de la ligne ; l'avis d'Annuler dit le nom, pas le numéro. | `test/grist/essais-attributs.cjs` (« valeurs prises dans une table ») |
| F-24 | En-tête, sous-titre et logo de la fiche (0.65.0) | `.app-bubble[role="dialog"]` | Ouvrir un événement dont des attributs sont placés hors de l'Encadré | Le bandeau montre les valeurs de l'en-tête (« Atelier · Pessac · Agenda ») ; le sous-titre est sous le titre, en gris ; le logo (48 px) à droite du titre ; un attribut placé n'est plus dans l'encadré. Au labo : `CAL_CSP_GRIST=1` pour que le logo se charge. | `test/grist/essai-emplacements.cjs` |
| F-25 | Logo d'une valeur prise dans une table (0.68.0) | `.app-bubble .app-panel-chip`, `.app-choice-list` | Ouvrir un événement ; cliquer la valeur ; Échap | Le logo (16 px) devant le nom, dans la pastille, dans les choix en boutons et dans la liste avec recherche ; rien pour une valeur sans image. Les choix en boutons prennent le focus sur le premier choix ; Échap ferme bien la fiche. | `test/grist/essai-emplacements.cjs` |
| F-26 | Créé par (0.67.0) | `.app-event-card .app-bubble-origin` | Ouvrir un événement d'un agenda, par son administration (seule : une propriétaire du document), puis par un éditeur | « Créé par proprio » au-dessus du pied, l'adresse en infobulle. Un contributeur ou un visiteur ne la voit pas ; un rôle inconnu, si. Un événement créé avant la colonne : aucune ligne. | `test/navigateur/droits.test.mjs`, `test/provenance.test.mjs`, `test/grist/essai-provenance.cjs` |
| F-27 | Modéré par (0.74.0) | `.app-event-card [data-review]` | Ouvrir un événement validé puis publié, par l'administration de l'agenda, puis par un éditeur | Une ligne par décision sous « Créé par » : « Validé par l'établissement : Nom », « Publié : Nom », l'adresse en infobulle. Un contributeur ou un visiteur ne les voit pas. Annuler une décision retire sa ligne. | `test/navigateur/circuit.test.mjs`, `test/circuit.test.mjs`, `test/grist/essai-circuit.cjs` |

## 7. Fenêtres

Les fenêtres de l'app (base `.pp-modal` du kit), dans l'ordre où on les ouvre.

| N° | Élément | Où | Geste | Résultat attendu | Vérifié par |
|---|---|---|---|---|---|
| W-01 | Colonnes et attributs : ouvrir (Columns and attributes) | `#app-setup-window` | Roue › Colonnes et attributs… | La fenêtre s'ouvre ; titre « Agenda « … » » ; Échap la ferme sans rien écrire. | `test/grist/essais.cjs`, `test/grist/essais-idees.cjs` |
| W-02 | Table lue : … (Table read: …) | `#setup-table` | Clic | Hors d'un agenda : le menu `#app-setup-tables` des tables. Dans un agenda : grisé, la raison « Un agenda de GFS a sa table à lui ». | `test/navigateur/colonnes.test.mjs`, `test/grist/essais.cjs` |
| W-03 | L'essentiel (Essentials) : Titre, Début, Fin, Lieu, Personne, Description… | `.setup-grid` (cartes des rôles), `.setup-chips` | Choisir une carte, puis une colonne | La carte dit la colonne choisie, par son libellé ; une colonne qui ne convient pas est grisée, avec sa raison. | `test/navigateur/colonnes.test.mjs` |
| W-04 | Les attributs (Attributes), Nouvel attribut | `.setup-grid`, `.setup-detail` | Choisir un attribut ; renommer ; « Type » ; « Retirer de l'agenda » ; « Supprimer la colonne » | Le détail se met à jour ; le nom suit ; rien n'est écrit avant « Enregistrer ». | à couvrir |
| W-05 | Aperçu : Sur la fiche, dans cet ordre (On the event card, in this order) | `.setup-preview` | Glisser une ligne | L'ordre change ; les intitulés sont les libellés. | `test/navigateur/colonnes.test.mjs`, `test/grist/capture-fenetre.cjs` |
| W-06 | Enregistrer (Save), Annuler (Cancel) | `#app-setup-window .app-primary` | Enregistrer, puis Annuler de la barre | Les réglages s'écrivent en un geste ; Annuler de la barre les défait ; hors d'un agenda, l'avis rappelle « Enregistrer » de la vue de Grist. | à couvrir |
| W-07 | Nouvel attribut (New attribute) | `#app-attribute-window` | Choisir une sorte (Tag, Action, Indicateur, Lien, Date, Oui / non, Texte, Personne, Macro), un nom, des valeurs ; « Créer la colonne » | La phrase dit ce qui sera créé, avec des mots de la langue de l'app ; une sorte grisée porte un mot court et sa raison ; la colonne est créée, l'avis propose Annuler. | `test/navigateur/annuaire.test.mjs`, `test/grist/essais-0312.cjs` |
| W-08 | Nouvel agenda : modèles (New calendar: templates) | `#app-agenda-window #agenda-template .agenda-card` | Flèches, clic | Un modèle choisi à la fois ; le détail (titre, description, étiquettes) suit. | `test/navigateur/agendas.test.mjs`, `test/grist/essais-modeles.cjs` |
| W-09 | Nouvel agenda : Nom, Avec des exemples | `#agenda-name`, `#agenda-examples` | Taper un nom ; cocher | La phrase de résumé suit le nom ; « Ce modèle n'a pas d'exemples. » quand il n'en a pas. | `test/navigateur/agendas.test.mjs`, `test/grist/essais-modeles.cjs` |
| W-10 | Nouvel agenda : la phrase de résumé | `#app-agenda-window .agenda-detail` (le paragraphe sous la case) | Choisir « Agenda d'événements innovation » | La phrase nomme les colonnes ajoutées par leur libellé (« Thématiques, Public cible, Organisateur… »), jamais par leur identifiant. | à couvrir (`test/modeles.test.mjs` attend aujourd'hui les identifiants, voir la dernière partie) |
| W-11 | Créer l'agenda (Create the calendar) | `#app-agenda-window .app-primary` | Clic ; puis Annuler de la barre | L'agenda s'ouvre avec ses exemples ; Annuler retire ce qui a été créé (tables vides, colonnes vides). Sans nom : grisé, la raison. | `test/navigateur/agendas.test.mjs`, `test/agendas-fichiers.test.mjs` |
| W-12 | Agendas en lien (Linked calendars) | `#app-feeds-window`, `#feeds-url`, `#feeds-name` | Coller un lien .ics, un nom, « Ajouter » ; « Retirer » | L'agenda apparaît dans le volet, en lecture seule ; un lien illisible est dit ; Annuler. | `test/grist/essais-idees.cjs` |
| W-13 | Importer un fichier .ics… (Import an .ics file…) | `#feeds-import`, `#feeds-file` | Choisir un fichier | « n événements importés dans … » ; Annuler les retire. | `test/grist/essais-idees.cjs` |
| W-14 | Où trouver le lien (aide) | `.feeds-help summary` | Clic | La liste des fournisseurs (Google, Outlook, iCloud…), chacun avec son nom. | à couvrir |
| W-15 | Temps passé (Time spent) | `#app-recap-window` | Changer la période ; lire le tableau | Les heures par type, et le total ; « 1 h 30 » en français, une durée écrite à l'anglaise en anglais ; rien n'est écrit dans Grist. | `test/grist/essais-0312.cjs`, `test/navigateur/side.test.mjs` |
| W-16 | Corbeille (Trash) | `#app-trash-window` | Ouvrir ; ↑ ↓ ; « Restaurer » ; « Supprimer définitivement… » ; « Vider la corbeille… » | La liste des événements mis à la corbeille ; Restaurer les rend ; supprimer demande une confirmation, puis Annuler les rend tant que la page est ouverte. L'intro nomme la colonne par un libellé lisible. | `test/grist/essais-corbeille.cjs` |
| W-17 | Raccourcis clavier (Keyboard shortcuts) | `#app-keys-window` | Roue › Raccourcis clavier…, ou « ? » | Les quatre groupes (Se déplacer, Vues, Événements, Dans la corbeille), les touches dans la langue du clavier (« Suppr », « Échap », « Maj »). | `test/navigateur/raccourcis.test.mjs` |
| W-18 | Simplifier l'affichage (Simplify the display) | `#app-ui-window` | Cocher « Pour tous » puis « Pour moi » sur une ligne ; « Tout réafficher pour tous » | L'élément disparaît (pour tous : réglage de la vue, avec Annuler ; pour moi : dans le navigateur) ; chaque case cochée masque vraiment quelque chose. | `test/navigateur/profil.test.mjs`, `test/grist/essais-modeles.cjs` |
| W-19 | À modérer (To review) | `#app-moderation-window` | « Voir », « Valider » ou « Publier », « Refuser » sur un événement proposé | Voir : la fenêtre se ferme et la fiche s'ouvre sur l'événement ; Valider, Publier, Refuser : le Statut s'écrit, l'avis propose Annuler (dans la barre, fenêtre fermée : elle est modale). | `test/grist/essais-modeles.cjs`, `test/grist/essai-circuit.cjs` |
| W-20 | Toute fenêtre | `.pp-modal` (fenêtre du kit) | Échap ; Tab ; 700 × 400 | Échap ferme ; le focus reste dans la fenêtre ; elle tient dans le cadre et défile au besoin. | `test/navigateur/profil.test.mjs`, `test/grist/essais-modeles.cjs` |
| W-21 | Simplifier l'affichage, seule, propriétaire du document (0.57.0) | `#app-ui-window` | Agenda ouvert dans Grist sans GFS, par une propriétaire | L'introduction dit « … se règle par les propriétaires du document … Votre rôle dans cet agenda : Administration. » ; les cases « Pour tous » se cochent (réglage de l'agenda, avec Annuler). | `test/grist/essai-droits.cjs` |
| W-22 | Simplifier l'affichage, seule, éditeur non propriétaire (0.57.0) | `#app-ui-window` | Même agenda, ouvert par un éditeur | « Votre rôle dans cet agenda : Contributeur. » ; « Pour tous » et les deux liens « Profil… », « Tout réafficher pour tous » grisés, la raison « Réservé aux propriétaires du document : les éditeurs utilisent l'agenda sans changer ses réglages. » sous les liens ; « Pour moi » marche ; un élément masqué pour tous a sa case « Pour moi » grisée. Rien n'est écrit. | `test/grist/essai-droits.cjs`, `test/navigateur/droits.test.mjs` |
| W-23 | Simplifier l'affichage, dans GFS, par rôle (0.57.0) | `#app-ui-window` thead | Agenda partagé dans GFS (« Partager… » actif), ouvert par son administration | Colonnes « Contributeurs », « Visiteurs », « Pour moi » ; une case « Visiteurs » n'écrit que la liste des visiteurs ; « Tout réafficher pour tous » vide les deux. Un contributeur ou un visiteur : les deux colonnes grisées, « Réservé à l'administration de cet agenda : … » ; un visiteur voit le profil des visiteurs. Demande GFS 0009 (`origins()`) : sans elle, comme W-21 et W-22. | `test/navigateur/droits.test.mjs` ; dans GFS : à passer après 0009 |
| W-24 | À modérer, sans le droit de régler l'agenda (0.57.0) | `#app-moderation-window [data-moderate]` | Un éditeur (seule) ou un contributeur (GFS) : « Valider », « Publier », « Refuser », « Une étape », « Deux étapes », la liste de l'établissement | Grisés, la raison sous l'introduction ; rien n'est décidé ni réglé. « Voir » marche pour tous. | `test/navigateur/droits.test.mjs`, `test/navigateur/circuit.test.mjs` |
| W-25 | Attribut : Type (Choix unique, Choix multiple, Texte, Lien) (0.58.0) | `#app-setup-window .setup-kind` | Sur la carte d'un attribut, cliquer une autre pastille ; puis Annuler de la barre | Le type change ; une pastille grisée dit pourquoi au clic (formule, sert de type, deux valeurs pour un Choix unique, plus de 50 valeurs) ; Annuler rend le type et les valeurs. | `test/grist/essais-attributs.cjs`, `test/attributs-types.test.mjs` |
| W-26 | Attribut : Filtre dans la colonne de gauche (0.58.0) | `#app-setup-window .setup-filter` | Décocher, Enregistrer | La rubrique disparaît du volet ; grisée avec sa raison pour un Texte. | `test/grist/essais-attributs.cjs` |
| W-27 | Attribut : Affichage des choix, Automatique, Boutons, Liste avec recherche (0.58.0) | `#app-setup-window .setup-display` | Choisir « Liste avec recherche » | La fiche et la bulle montrent la liste cochée (C-22, F-22) ; grisé hors des attributs à choix ; par défaut, boutons jusqu'à 5 choix, liste au-delà. | `test/grist/essais-attributs.cjs`, `test/choix-en-liste.test.mjs` |
| W-28 | Nouvel attribut : carte « Choix unique » (0.58.0) | `#app-attribute-window` | Ouvrir en 700 × 400 | Dix cartes sur deux rangées, toutes dans le cadre ; « Choix unique » crée une colonne Choix. | `test/grist/essais-attributs.cjs` |
| W-29 | Ces réglages, dans GFS hors d'un agenda (0.58.0) | `#app-setup-window` | Dans GFS, sur une table qui n'est pas un agenda : Enregistrer, recharger | Gardés seulement quand GFS déclare `cal_presentation` (demande dans `GFS-ETAT.md`) ; dans un agenda, ils vont dans Settings. | à couvrir (labo de GFS) |
| W-30 | Attribut : Visible par (Tout le monde, Administration de l'agenda, Un groupe…) (0.59.0) | `#app-setup-window .setup-visibility`, `.setup-visibility-note` | Réserver « Niveau » à l'administration, Enregistrer ; ouvrir l'agenda avec un compte éditeur ; Annuler | Réservé : la note « un confort d'affichage, pas une protection » ; l'éditeur ne le voit plus (fiche, création) ; « Un groupe… » grisé avec sa raison tant que GFS ne dit pas les groupes ; hors agenda, seul « Tout le monde », les autres grisés (« Réserver un attribut se fait dans un agenda ») ; Annuler rend le choix. | `test/grist/essai-droits.cjs`, `test/visible-par.test.mjs` |
| W-31 | Nouvel attribut, Choix unique ou multiple : Valeurs, Tapées ici ou Prises dans une table (0.62.0) | `#app-setup-window .setup-linked` | Choisir « Prises dans une table » | La table et la colonne des noms se proposent ; grisé, avec sa raison au clic, quand aucune autre table n'a de colonne de noms. | `test/grist/essais-attributs.cjs` (« valeurs prises dans une table »), `test/grist/recette.cjs` |
| W-32 | Table (Table) | `#setup-linked-table` | Ouvrir le menu | D'abord les annuaires de GFS (« Annuaire de GFS · nom »), puis les autres tables ; jamais les tables de Calendrier+. | `test/grist/essais-attributs.cjs` (« valeurs prises dans une table ») |
| W-33 | Nommées par (Named by) | `#setup-linked-column` | Choisir une colonne | La note `.setup-linked-note` dit d'où viendront les choix. | `test/grist/essais-attributs.cjs` (« valeurs prises dans une table ») |
| W-34 | Enregistrer un attribut à valeurs prises dans une table | `#app-setup-window .app-primary` | Enregistrer ; puis Annuler de la barre | Une Référence (ou une Liste de références) qui montre les noms ; Annuler la retire. « Affichage des choix » se règle aussi pour une Référence ou une Personne existante. | `test/grist/essais-attributs.cjs` (« valeurs prises dans une table ») |
| W-35 | Temps passé : Mesurer par (Measure by) (0.63.0) | `#app-recap-window` | Ouvrir depuis le volet (`.side-recap`) | Une pastille « Type » (le nom de la colonne des couleurs), puis une par attribut qui range par valeur (Choix, Choix multiple, Oui / non, Référence, Liste de références) ; la ligne n'apparaît qu'avec au moins un tel attribut en plus du type. | `test/grist/essais-0312.cjs`, `test/navigateur/temps-passe.test.mjs`, `test/grist/recette.cjs` |
| W-36 | Temps passé : une pastille de plus ou de moins | `#app-recap-window` | Cliquer une pastille, puis une autre | Un tableau s'ajoute ou se retire ; les tableaux suivent l'ordre des pastilles, avec un titre quand il y en a plusieurs ; retirer la dernière est refusé : « Gardez au moins un attribut à mesurer. » (« Keep at least one attribute to measure. »). | `test/grist/essais-0312.cjs`, `test/navigateur/temps-passe.test.mjs` |
| W-37 | Temps passé : lignes et note | `#app-recap-window` | Lire les tableaux | « Sans type » pour le type, « Sans valeur » (« No value ») pour un attribut ; dès qu'un attribut est choisi, la note « Un événement à plusieurs valeurs compte pour chacune ; le total compte ses heures une seule fois. » | `test/grist/essais-0312.cjs`, `test/navigateur/temps-passe.test.mjs` |
| W-38 | Temps passé : le choix et la période | `#app-recap-window` | Semaine, Mois, Année, flèches ; fermer, rouvrir | Le choix tient en changeant de période ; il n'est ni gardé ni écrit à la fermeture. L'infobulle de « Temps passé… » dit « …par type d'événement ou par les attributs choisis… ». | `test/grist/essais-0312.cjs`, `test/navigateur/temps-passe.test.mjs` |
| W-39 | Attribut : Dans la fiche, Encadré, En-tête, Sous-titre, Logo (In the event card: Box, Header, Subtitle, Logo) (0.65.0) | `#app-setup-window .setup-detail` | Choisir une pastille, Enregistrer ; Annuler | Le type est sur En-tête par défaut ; En-tête accepte plusieurs attributs, Sous-titre et Logo un seul (l'ancien revient dans l'Encadré) ; Annuler rend l'emplacement. | `test/grist/essai-emplacements.cjs` |
| W-40 | Dans la fiche : grisés | `#app-setup-window .setup-detail` | Cliquer Logo pour un attribut qui n'est pas une Image ; En-tête ou Sous-titre pour une Image | Raison au clic, sous la carte : « Seule une Image peut servir de logo. » ; « Une image ne se lit pas en texte : elle peut servir de logo. » | `test/grist/essai-emplacements.cjs`, `test/grist/recette.cjs` |
| W-41 | Dans la fiche : note hors Encadré | `#app-setup-window .setup-detail` | Placer un attribut en En-tête | « Placé hors de l'encadré, il se lit dans la fiche mais se modifie dans Grist. » | `test/grist/essai-emplacements.cjs` |
| W-42 | Utiliser des colonnes existantes : Pièces jointes | `#app-setup-window` | Ajouter une colonne Pièces jointes | Elle s'ajoute ; dans l'encadré de la fiche, elle se lit « 2 images » ; sa carte ne laisse aucune erreur à la console. | `test/grist/essai-emplacements.cjs` |
| W-43 | Attribut aux valeurs prises dans une table : Logos des valeurs (Value logos) (0.68.0) | `#app-setup-window .setup-detail` | Choisir un attribut en Référence | Une pastille par colonne Image de la table visée, puis « Sans logo » (« No logo ») ; la première colonne Image choisie par défaut. Pour des valeurs tapées, la ligne n'apparaît pas encore. | `test/grist/essai-emplacements.cjs`, `test/grist/recette.cjs` |
| W-44 | Logos des valeurs, sans colonne Image | `#app-setup-window .setup-detail` | Choisir « Macro-événement » (table sans Image) | Seule « Sans logo » ; la note « La table « X » n'a pas de colonne Image : ajoutez-en une dans Grist pour donner un logo à chaque valeur. » | `test/grist/recette.cjs` |
| W-45 | Carte d'une Référence vers une autre table | `#app-setup-window .setup-card` | Regarder la carte | « Choix dans une table » (« Choice from a table »), jamais « Macro-événement » ; aucune clé manquante à la console. | `test/grist/essai-emplacements.cjs` |
| W-46 | Nouvel attribut › Créer une colonne : Image (0.69.0) | `#app-setup-window [data-kind]` | Choisir « Image », Enregistrer ; puis Dans la fiche › Logo | Une colonne Pièces jointes « Affiche » (« Poster ») ; elle peut aussitôt servir de Logo ; elle se remplit dans Grist ; dans l'encadré, « 1 image ». La grille des sortes tient en 700 × 400, en français et en anglais. | `test/grist/essai-emplacements.cjs` |
| W-47 | Logos des valeurs tapées (0.71.0) | `#app-setup-window .setup-detail` | Un Choix unique ou multiple aux valeurs tapées : « Choisir une image… » / « Changer… », « Retirer » | Une ligne par valeur avec sa vignette ; l'état « envoyée à l'enregistrement » ou « retirée à l'enregistrement » ; la note sur la table « Valeurs ». Un fichier qui n'est pas une image, ou de plus de 2 Mo, est refusé avec sa raison ; hors de Grist, « Choisir une image… » est grisé avec sa raison. | `test/grist/essai-emplacements.cjs`, `test/grist/recette.cjs` |
| W-48 | Enregistrer des logos de valeurs | `#app-setup-window .app-primary` | Enregistrer ; puis Annuler de la barre | L'image part dans le document ; `Calendrier_Valeurs` naît au premier logo, sa page rangée sous celle du widget ; la fiche montre le logo dans la pastille (encadré et choix). Annuler retire la ligne et la table née là. | `test/grist/essai-emplacements.cjs` |
| W-49 | Fenêtre « Nouvel attribut » à 480 px (0.71.0) | `#app-attribute-window` | L'ouvrir en 700 × 400, en anglais | Onze sortes sur deux rangées de six, sans défilement. | `test/grist/essai-emplacements.cjs`, `test/navigateur/annuaire.test.mjs` |
| W-50 | Nouvel attribut : sorte « Lieu » (0.73.0, consigne 017 de GFS) | `#app-attribute-window` | Roue › Ajouter un attribut… ; dans GFS avec une table de lieux, puis seule | Douzième sorte, icône d'épingle, entre Personne et Macro-événement. Dans GFS avec des lieux : ligne « Lieux » (une liste s'il y a plusieurs tables), phrase « Calendrier+ va créer la colonne Lieu (Référence vers <table>, qui montre Name)… ». Seule, ou GFS d'avant, ou sans lieux : grisée, badge « Sans lieux », raison au clic « Le document n'a pas encore de lieux : créez un annuaire des lieux ou réglez le plan dans GFS. » Deux rangées de six en 700 × 400. | `test/grist/essai-lieux.cjs`, `test/grist/recette.cjs` (seule) |
| W-51 | Nouvel agenda › Réservation de salles, avec une table de lieux (0.73.0) | `#app-agenda-window` | Créer l'agenda dans GFS avec des lieux | « Salle » (Référence vers les lieux) remplace « Ressource » ; la fiche ne propose que les salles de réunion (Use = Meeting), jamais un bureau ; les exemples sont posés sur les salles ; la rubrique « Salle » du volet filtre les créneaux. Sans table de lieux, le modèle ne change pas (Ressource en Choix). | `test/grist/essai-lieux.cjs` ; dans GFS : à mesurer par GFS |
| W-52 | Lieu absent de « Colonnes et attributs › Nouvel attribut » | `#app-setup-window [data-kind]` | Ouvrir « Nouvel attribut » dans « Colonnes et attributs » | Pas de sorte Lieu (comme Personne). | à couvrir |
| W-31 | Exporter : la période (Export: period) | `#app-export-window [data-period]`, `[data-shift]`, `.export-range`, `.export-count` | Mois (par défaut), Semaine, Trimestre, Année, Dates au choix ; ‹ › | Le mois du calendrier montré (« Décembre 2026 », avec une capitale comme le titre de la barre) ; « 30 nov. – 6 décembre 2026 · S49 », « 4e trimestre 2026 », « 2026 » ; ‹ › changent de période ; le compte suit (« 9 événements sur cette période », filtres compris). En anglais : « December 2026 », « Q4 2026 », « 9 events in this period ». | `test/navigateur/export.test.mjs`, `test/export-periode.test.mjs` |
| W-32 | Exporter : Dates au choix (Custom dates) | `#app-export-from`, `#app-export-to` | Choisir « Dates au choix », changer une date, en effacer une | Les deux dates partent du mois montré ; le compte suit ; une date effacée : « Choisissez les deux dates. » et le .ics grisé. | `test/navigateur/export.test.mjs` |
| W-33 | Exporter : Image, PDF, PDF détaillé (Image, PDF, Detailed PDF) | `.export-format[data-format="image"]`, `"pdf"`, `"detail"`, `.export-pp-note` | Regarder ; clic | Grisés, jamais masqués ; la raison écrite sous eux (dans GFS : « Bientôt : Publipostage+ fabriquera ces fichiers… » ; hors de GFS : « Dans GFS seulement, et bientôt… ») ; au clic, elle est mise en valeur (encadrée, texte plein) et redite aux lecteurs d'écran, sans être doublée en bas de la fenêtre. | `test/navigateur/export.test.mjs`, `test/grist/recette.cjs` |
| W-34 | Exporter : Fichier .ics (.ics file) | `.export-format[data-format="ics"]` | Clic ; puis sur une période vide | Un fichier « <agenda>-<période>.ics » se télécharge avec les événements de la période (jamais `Calendrier_Events` dans son nom) ; la fenêtre se ferme, l'avis dit combien. Période vide : grisé, raison « Aucun événement sur cette période : changez de période ou de filtres. ». | `test/navigateur/export.test.mjs`, `test/grist/essais-idees.cjs`, `test/grist/recette.cjs` |
| W-60 | Corbeille : Mis à la corbeille par (0.67.0) | `#app-trash-window .trash-by` | Ouvrir la corbeille d'un agenda, par son administration, puis par un éditeur | Sous la date, « Mis à la corbeille par editeur », l'adresse en infobulle et dans ce que lit le lecteur d'écran. Un contributeur ne la voit pas. « Restaurer » vide la date et la personne ; Annuler la restauration remet la personne d'avant. | `test/navigateur/droits.test.mjs`, `test/grist/essai-provenance.cjs` |
| W-61 | À modérer, deux étapes (Review steps) (0.74.0) | `#app-moderation-window .mod-step`, `[data-moderate="validate"]` | Ouvrir « À modérer » dans l'agenda PUI ; « Valider », puis « Publier » le même événement | Chaque événement dit son étape : « Étape 1 sur 2 : validation par l'établissement (LaBRI) », « Étape 2 sur 2 : publication » (aussi lue au clavier) ; « Valider » à la première, « Publier » à la seconde, « Refuser » aux deux ; publier avant la validation est refusé. L'introduction dit les deux étapes. En une étape : aucune ligne d'étape, « Publier » seul. | `test/navigateur/circuit.test.mjs`, `test/circuit.test.mjs`, `test/grist/essai-circuit.cjs` |
| W-62 | Circuit de validation : Une étape, Deux étapes (One step, Two steps) (0.74.0) | `#app-moderation-window .mod-circuit [data-moderate="one-step"]`, `[data-moderate="two-steps"]` | Cliquer l'autre pastille ; fermer, Annuler dans la barre ; Rétablir | La pastille choisie est enfoncée ; l'avis « Circuit de validation : une étape » (ou « deux étapes ») propose Annuler. « Une étape » est grisée tant qu'un événement attend la publication (« Des événements attendent la publication : … ») ; « Deux étapes » est grisée sans attribut Choix ou Texte (« Il faut un attribut qui dise l'établissement… »). Passer à deux étapes ajoute « Validé par l'établissement » aux choix du statut s'il manque (seul dans son lot) ; Annuler le retire quand aucun événement ne s'en sert. Si Grist ou GFS refuse ce choix : « Grist n'a pas laissé ajouter… », rien ne change. | `test/navigateur/circuit.test.mjs`, `test/circuit.test.mjs`, `test/grist/essai-circuit.cjs` |
| W-63 | L'établissement est dit par (The organisation is given by) (0.74.0) | `#mod-unit` | En deux étapes, choisir un autre attribut ; Annuler | Les attributs Choix ou Texte de l'agenda, par leur intitulé (« Organisateur », « Catégorie ») ; le choix s'écrit dans les réglages de l'agenda, l'avis « L'établissement est dit par « Catégorie » » propose Annuler. Repasser à une étape garde l'attribut pour le retour. | `test/navigateur/circuit.test.mjs`, `test/grist/essai-circuit.cjs` |

## 8. Menus

La roue (`#app-settings-menu`), le menu des vues (`#app-views-menu`), le menu des tables (`#app-overlay-menu`). Les menus du volet sont dans la partie 3.

| N° | Élément | Où | Geste | Résultat attendu | Vérifié par |
|---|---|---|---|---|---|
| M-01 | Colonnes et attributs… (Columns and attributes…) | `#app-settings-menu [data-id="columns"]` | Clic | La fenêtre `#app-setup-window`. Jamais masqué ; grisé, avec sa raison, en démonstration. | `test/grist/essais.cjs`, `test/grist/essais-idees.cjs` |
| M-02 | Ajouter un attribut… (Add an attribute…) | `#app-settings-menu [data-id="attribute"]` | Clic | La fenêtre `#app-attribute-window`. Jamais masqué ; grisé, avec sa raison, en démonstration ou sans droit d'écriture. | `test/grist/essais-0312.cjs`, `test/grist/essais.cjs` |
| M-03 | Exporter… (Export…) | `#app-settings-menu [data-id="export"]` | Clic | La fenêtre « Exporter » (W-21 à W-24), la même que le bouton de la barre. Jusqu'à la 0.55.0, la ligne s'appelait « Exporter en .ics » et téléchargeait tout de suite. | `test/navigateur/fiche.test.mjs`, `test/navigateur/export.test.mjs`, `test/grist/essais-idees.cjs` |
| M-04 | Simplifier l'affichage… (Simplify the display…) | `#app-settings-menu [data-id="simplify"]` | Clic | La fenêtre `#app-ui-window`. Ne se masque jamais. | `test/grist/essais-ui.cjs`, `test/navigateur/profil.test.mjs` |
| M-05 | Corbeille… (Trash…) | `#app-settings-menu [data-id="trash"]` | Clic | La fenêtre `#app-trash-window`. | `test/grist/essais-corbeille.cjs`, `test/navigateur/raccourcis.test.mjs` |
| M-06 | Raccourcis clavier… (Keyboard shortcuts…) | `#app-settings-menu [data-id="keys"]` | Clic | La fenêtre `#app-keys-window`. | `test/navigateur/raccourcis.test.mjs` |
| M-07 | Langue : Français / English | `#app-settings-menu [role="menuitemradio"]` | Choisir English, puis Français | Toute l'app change de langue, intitulés des colonnes compris (« Organisateur » ↔ « Organizer ») ; le choix reste. Absent dans GFS (c'est GFS qui le règle). | `test/navigateur/app.test.mjs`, `test/navigateur/accessibilite.test.mjs` |
| M-08 | Thème : Auto, Clair, Sombre (Theme: Auto, Light, Dark) | `#app-settings-menu [role="menuitemradio"]` | Choisir chacun | Le thème change ; « Auto » suit Grist ou le système. Absent dans GFS. | `test/navigateur/app.test.mjs` |
| M-09 | Crédits | `#app-settings-menu .app-menu-credits` | Clic sur grist-factory.fr | Le site s'ouvre dans un nouvel onglet ; « Licence GNU GPL v3.0 » (« License… » en anglais). Avec `?marque=0`, la licence seule (T-11). | `test/navigateur/accessibilite.test.mjs` |
| M-10 | Les vues : Jour J, Semaine S, Personnalisée, Mois M, Année A, Liste L, Gantt G | `#app-views-menu [data-id^="view-"]`, `.app-menu-key` | Clic sur chacune | La vue change ; la vue montrée est marquée (`aria-current`) ; la touche est celle de la langue (D, W, Y en anglais). Une vue masquée par le profil n'est pas listée. | `test/profil-ui.test.mjs`, `test/navigateur/bar.test.mjs` |
| M-11 | Grille (Grid) | `#app-views-menu [data-id="hours"]` | Cocher, décocher | Comme `#app-mode-hours` / `#app-mode-events`. | `test/grist/capture-mois-cartes.cjs` |
| M-12 | Week-ends (Weekends) | `#app-views-menu [data-id="weekEnds"]` | Décocher | Samedi et dimanche quittent la Semaine. | `test/bar.test.mjs`, `test/navigateur/bar.test.mjs` |
| M-13 | Numéros de semaine (Week numbers) | `#app-views-menu [data-id="weekNumbers"]` | Décocher | « S48 » quitte le titre et la grille. | `test/bar.test.mjs`, `test/navigateur/bar.test.mjs` |
| M-14 | Heure dans le Mois (Time in the Month) | `#app-views-menu [data-id="hourInMonth"]` | En vue Mois, décocher | L'heure quitte les barres du Mois. N'est là qu'en vue Mois. | `test/bar.test.mjs`, `test/navigateur/bar.test.mjs` |
| M-15 | Jours montrés (Days shown) | `#app-views-menu` (vue Personnalisée) | Décocher un jour | Le jour quitte la vue ; les noms courts suivent la langue. | `test/bar.test.mjs`, `test/navigateur/bar.test.mjs` |
| M-16 | La semaine commence le : Lundi, Dimanche, Samedi (Week starts on) | `#app-views-menu [role="menuitemradio"]` | Choisir Dimanche | La Semaine, le Mois, l'Année et le mini-mois commencent le dimanche. | `test/premier-jour.test.mjs`, `test/bar.test.mjs` |
| M-17 | Journée : Commencer plus tôt / plus tard, Finir plus tôt / plus tard | `#app-views-menu .app-menu-step-button` | Clic | La plage des heures change ; « 8 h à 20 h » (« 8:00 to 20:00 ») ; un pas impossible est grisé. N'est là qu'en Jour et Semaine. | `test/navigateur/bar.test.mjs` |
| M-18 | Masquer ce qui est passé (Hide past events) | `#app-views-menu [data-id="past"]` | Panneau de moins de 976 px | La case est dans le menu, et fait comme `#app-past`. | à couvrir |
| M-19 | Note du menu des vues | `#app-views-menu .app-menu-note` | Regarder | « Ces choix d'affichage restent dans votre navigateur. » | à couvrir |
| M-20 | Une table par-dessus | `#app-overlay-menu [data-id^="overlay-"]` | Cocher une table | Ses lignes datées s'affichent par-dessus, en lecture seule ; la table lue et les tables illisibles sont grisées avec leur raison ; Annuler. | `test/grist/essais-idees.cjs`, `test/grist/essais-0312.cjs` |
| M-21 | Tout menu | `.app-menu-list[role="menu"]` | ↑ ↓, Échap, clic dehors, clic sur une ligne grisée | Le focus passe d'une ligne à l'autre ; Échap et le clic dehors ferment ; une ligne grisée montre sa raison sous le menu (`.app-menu-reason`), entière et dans le cadre, même en 700 × 400. | `test/navigateur/accessibilite.test.mjs`, `test/navigateur/app.test.mjs` |
| M-22 | Colonnes et attributs…, Ajouter un attribut…, sans le droit de régler l'agenda (0.57.0) | `#app-settings-menu [data-id="columns"]`, `[data-id="attribute"]` | Un éditeur qui n'est pas propriétaire (seule), ou un contributeur ou un visiteur (GFS) : clic | Grisés, jamais masqués ; « Réservé aux propriétaires du document : … » ou « Réservé à l'administration de cet agenda : … » sous le menu. La propriétaire, ou l'administration, les ouvre. Rôle inconnu (un autre Grist que la DINUM et docs.getgrist.com, GFS sans partage) : rien n'est grisé, comme avant. | `test/grist/essai-droits.cjs` |
| M-23 | Corbeille…, pour un visiteur (0.57.0) | `#app-settings-menu [data-id="trash"]` | Dans GFS, agenda partagé en lecture : clic | Grisé, la phrase de lecture seule. | `test/droits.test.mjs` |

## 9. Raccourcis clavier

Toutes les touches que l'app connaît (`app/bar/shortcuts.js`, et le module pour les vues). Elles se passent hors d'un champ, sans menu ni fenêtre ouverts, sauf mention.

| N° | Élément | Où | Geste | Résultat attendu | Vérifié par |
|---|---|---|---|---|---|
| K-01 | T : Aujourd'hui (Today) | page, hors d'un champ | T | Comme `#app-today`. | `test/bar.test.mjs`, `test/navigateur/bar.test.mjs` |
| K-02 | ← ou P : période précédente (K aussi en anglais) | page | ←, P ; en anglais K | Comme `#app-prev`. | `test/bar.test.mjs`, `test/raccourcis.test.mjs` |
| K-03 | → ou N : période suivante (J aussi en anglais) | page | →, N ; en anglais J | Comme `#app-next`. En français, J ouvre le Jour. | `test/bar.test.mjs`, `test/navigateur/agendas.test.mjs` |
| K-04 | / : Rechercher (Search) | page | / (Maj + : sur un clavier français) | Le curseur va dans la recherche visible ; si la barre n'en a pas, le volet s'ouvre et sa recherche prend le focus. | `test/raccourcis.test.mjs`, `test/navigateur/raccourcis.test.mjs` |
| K-05 | ? : Raccourcis clavier | page | ? | La fenêtre `#app-keys-window`. | `test/navigateur/raccourcis.test.mjs`, `test/raccourcis.test.mjs` |
| K-06 | 1 ou J (D en anglais) : Jour | page | 1, J | La vue Jour. Sur un clavier français, la touche « 1 » sans Maj (« & ») marche aussi. | `test/raccourcis.test.mjs`, `test/navigateur/raccourcis.test.mjs` |
| K-07 | 2 ou S (W) : Semaine | page | 2, S | La vue Semaine. | `test/navigateur/bar.test.mjs`, `test/navigateur/vues.test.mjs` |
| K-08 | 3 ou M : Mois | page | 3, M | La vue Mois. | `test/navigateur/vues.test.mjs`, `test/navigateur/bar.test.mjs` |
| K-09 | 4 ou A (Y) : Année | page | 4, A | La vue Année. | `test/bar.test.mjs` |
| K-10 | 5 ou L : Liste | page | 5, L | La vue Liste. | `test/raccourcis.test.mjs` |
| K-11 | 6 ou G : Gantt | page | 6, G | La vue Gantt. Une vue masquée par le profil ne s'ouvre pas au clavier non plus. | `test/modeles.test.mjs`, `test/bar.test.mjs` |
| K-12 | C : Créer (Create) | page | C | La bulle de création, comme `#app-create`. | `test/raccourcis.test.mjs`, `test/navigateur/raccourcis.test.mjs` |
| K-13 | Entrée ou Espace : ouvrir | un événement qui a le focus | Tab jusqu'à un événement, Entrée | Sa fiche s'ouvre. | `test/navigateur/fiche.test.mjs`, `test/grist/essais-modeles.cjs` |
| K-14 | Suppr ou Retour arrière : corbeille | fiche ouverte, ou événement qui a le focus | Suppr | L'événement part à la corbeille ; Annuler. Fiche ouverte : seule Suppr marche, les autres touches ne font rien. | `test/raccourcis.test.mjs` |
| K-15 | Échap : fermer | menu, bulle, fiche, fenêtre, liste du jour | Échap | La couche du dessus se ferme, sans rien écrire ; le focus revient d'où elle vient. | `test/navigateur/bar.test.mjs`, `test/navigateur/vues.test.mjs` |
| K-16 | Ctrl + Z (⌘ + Z) : Annuler | page | Ctrl + Z | Comme `#app-undo`. | `test/navigateur/bar.test.mjs`, `test/navigateur/heures-fiche.test.mjs` |
| K-17 | Ctrl + Y, Ctrl + Maj + Z : Rétablir | page | Ctrl + Y ; Ctrl + Maj + Z | Comme `#app-redo`. | `test/bar.test.mjs` |
| K-18 | Corbeille : ↑ ↓ (Début, Fin) | `#app-trash-window` | Flèches | Le focus passe d'un événement à l'autre ; Début et Fin vont au premier et au dernier. | `test/corbeille.test.mjs` |
| K-19 | Corbeille : Entrée, Suppr (Retour arrière) | `#app-trash-window` | Entrée ; Suppr | Entrée restaure ; Suppr demande la confirmation de la suppression définitive. | `test/corbeille.test.mjs` |
| K-20 | Onglets des jours : ← → Début Fin | `.cal-cartes-onglets` | Flèches | Le jour change ; le focus suit. | `test/grist/essais-modeles.cjs`, `test/navigateur/vues.test.mjs` |
| K-21 | Maj + ↓ / Maj + ↑ : étirer | un bloc de la grille des heures | Maj + ↓ | La fin recule ou avance d'un pas ; Annuler. | `test/grist/essais.cjs`, `test/navigateur/bar.test.mjs` |
| K-22 | Alt + ← / Alt + → : décaler | une barre du Gantt | Alt + → | Un jour plus tard ; Annuler. | `test/grist/essais-idees.cjs` |
| K-23 | Pas de raccourci pendant une saisie | un champ, un menu ou une fenêtre ouverts | Taper « m » dans la recherche ; T avec le menu des vues ouvert | La lettre s'écrit, la vue ne change pas ; rien ne se passe sous un menu ou une fenêtre. | `test/bar.test.mjs`, `test/raccourcis.test.mjs` |

## 10. Messages et notices

Les avis sous le calendrier (`.app-notice`), les bandeaux, et les raisons d'un refus.

| N° | Élément | Où | Geste | Résultat attendu | Vérifié par |
|---|---|---|---|---|---|
| N-01 | Avis après une écriture, avec Annuler | `.app-notice`, `.app-notice-action` | Créer, déplacer, colorer, puis cliquer « Annuler » dans l'avis | L'avis dit ce qui a été fait, avec des noms lisibles ; « Annuler » défait et l'avis dit « Annulé : … ». | `test/navigateur/bar.test.mjs`, `test/grist/essais.cjs` |
| N-02 | Rappel « Enregistrer » de la vue de Grist | `.app-notice` | Changer un réglage de la vue (couleur d'un agenda, profil pour tous) hors d'un agenda | Le rappel dit de cliquer « Enregistrer » de Grist, en mots de la langue de l'app. | `test/retours-0312.test.mjs` |
| N-03 | Bandeau de la démonstration | `.demo-banner` | Ouvrir l'app hors de Grist | « Démonstration : rien n'est enregistré. » | `test/navigateur/app.test.mjs` |
| N-04 | Bandeau d'un macro-événement | `.app-macro-banner`, `.app-macro-clear` | Cocher un macro-événement dans le volet ; puis « Voir tous les événements » | Le nom du macro-événement, ses dates et son lieu ; l'infobulle dit « Macro-événement : Semaine de l'innovation » (le libellé, pas `Macro`) ; le bouton efface ce filtre. | `test/navigateur/macros.test.mjs`, `test/grist/essais-macros.cjs` |
| N-05 | Lignes écartées | `.app-notice` | Une ligne à date illisible dans Grist | « 1 ligne écartée : date illisible dans Grist. » | à couvrir |
| N-06 | Accès complet | `.app-notice` | Widget sans « Accès complet » | La phrase dit où le donner dans Grist. | à couvrir (la clé `status.access` n'apparaît que dans des états de test) |
| N-07 | Table et colonnes à choisir | `.app-notice`, `.app-notice-action` | Nouveau widget sans réglage | « Choisissez la table et les colonnes… » ; le bouton ouvre « Colonnes et attributs ». | à couvrir |
| N-08 | Lecture seule | `.app-notice` | Début ou Fin en formule | « Lecture seule : Début ou Fin est une colonne à formule. » | à couvrir |
| N-09 | Table superposée ou agenda en lien illisible | `.app-notice` | Superposer une table, puis supprimer une de ses colonnes | La phrase dit où voir pourquoi, avec un chemin qui existe dans l'app. | `test/agendas-lien.test.mjs`, `test/superposition.test.mjs` |
| N-10 | Refus d'une écriture | `.app-bubble-reason`, `.app-notice` | Écrire avec un compte en lecture seule | « Non enregistré : vos droits… » ; un refus inconnu montre le message de Grist en petit. | `test/grist-entries.test.mjs`, `test/heures-fiche.test.mjs` |
| N-11 | Agenda introuvable ou abîmé | `.app-notice`, volet `.side-label small` | Supprimer la ligne de l'agenda dans Grist | La phrase dit ce qui manque, en mots simples. | `test/agendas-fichiers.test.mjs` |
| N-12 | Événement proposé | `.app-notice` | Créer dans un agenda modéré, en une étape, puis dans l'agenda PUI (deux étapes, 0.74.0) | « Il est proposé : il attend qu'on le publie (« À modérer »). » ; en deux étapes : « Il est proposé : il attend la validation de son établissement, puis sa publication (« À modérer »). » | `test/circuit.test.mjs` (le choix de l'avis) ; le texte à l'écran : à couvrir |
| N-13 | Avis du module (lignes écartées du calendrier) | `.cal-avis` | Une fin avant le début | La phrase parle d'« événement », pas de « tâche ». | à couvrir |
| N-14 | Premier « Créer » dans un agenda d'avant la 0.67.0 | `.app-notice` | Créer un événement, puis « Annuler » | « « Revue » ajouté à l'agenda « Équipe » (colonne « Créé par » ajoutée : l'administration de l'agenda voit qui crée chaque événement) » ; Annuler retire la ligne et la colonne, Rétablir les remet. Si Grist refuse la colonne (règles d'accès), l'événement se crée sans elle. | `test/provenance.test.mjs`, `test/grist/essai-provenance.cjs` |
| N-15 | Première corbeille d'un agenda | `.app-notice` | Mettre un événement à la corbeille | « … mis à la corbeille (colonnes « Supprimé le » et « Mis à la corbeille par » ajoutées à la table Équipe) » ; Annuler retire les deux colonnes. | `test/provenance.test.mjs`, `test/grist/essai-provenance.cjs` |
| N-16 | Première décision d'un agenda modéré (0.74.0) | `.app-notice` | « Valider » (ou « Publier », « Refuser ») le premier événement ; puis Annuler | « « Fresque du numérique » validé (colonne « Modéré par » ajoutée) » ; Annuler rend le statut et retire la colonne quand aucune autre décision ne s'en sert (les événements déjà décidés avant elle portent une marque sans personne, qui ne compte pas). | `test/circuit.test.mjs`, `test/grist/essai-circuit.cjs` |
| N-17 | Réglage du circuit (0.74.0) | `.app-notice` | « Une étape », « Deux étapes », changer l'établissement | « Circuit de validation : une étape », « Circuit de validation : deux étapes », « L'établissement est dit par « Catégorie » » ; chacun propose Annuler. | `test/grist/essai-circuit.cjs` |

## 11. Libellés du modèle PUI

Les colonnes que crée « Agenda d'événements innovation » gardent des identifiants anglais (le code, les autres agendas et GFS s'en servent). Leur libellé, que Grist montre et que l'app reprend, est posé dans la langue de l'app au moment de la création (`app/grist/column-labels.js`). Depuis la 0.49.0, l'app montre en plus le libellé dans sa langue du moment, tant que le libellé est l'un des deux que Calendrier+ pose (`ownLabel`, appliqué aux seules tables `Calendrier_*`) ; rien n'est écrit dans Grist. En anglais, le libellé est l'identifiant.

Où ces libellés se voient : les rubriques du volet (Macro-événement, Catégorie, Organisateur, Public cible, dans cet ordre), les intitulés de la fiche (Catégorie, Organisateur, Partenaires, Public cible, Macro-événement, Places, Statut, Inscription, Thématiques), les champs de la bulle de création (les mêmes, sans le Statut), le bouton du lien au pied de la fiche (Inscription), l'Action au pied de la fiche (Participation), le bandeau d'un macro-événement, la fenêtre « Colonnes et attributs », les avis, et les en-têtes de colonnes dans Grist.

| N° | Identifiant | Table | Libellé français | Libellé anglais | Où il se voit | Alerte |
|---|---|---|---|---|---|---|
| L-01 | `Agenda` | `Calendrier_Events` | Agenda | Agenda | Grist (la Référence vers l'agenda) | — (mot commun aux deux langues) |
| L-02 | `Title` | `Calendrier_Events` | Titre | Title | titre de la fiche et des cartes ; rôle Titre de « Colonnes et attributs » | — |
| L-03 | `Start` | `Calendrier_Events` | Début | Start | rôle Début ; heures de la fiche | — |
| L-04 | `End` | `Calendrier_Events` | Fin | End | rôle Fin | — |
| L-05 | `Category` | `Calendrier_Events` | Catégorie | Category | rubrique du volet, fiche, bulle ; sa valeur est dans le bandeau de la fiche | — |
| L-06 | `Place` | `Calendrier_Events` | Lieu | Place | ligne du lieu dans la fiche, cartes | — |
| L-07 | `Person` | `Calendrier_Events` | Personne | Person | ligne des personnes dans la fiche | — |
| L-08 | `Description` | `Calendrier_Events` | Description | Description | « Description et tâches » de la fiche | Libellé identique à l'identifiant dans les deux langues : mot commun, pas un défaut. |
| L-09 | `Themes` | `Calendrier_Events` | Thématiques | Themes | fiche (dernier attribut), bulle | — |
| L-10 | `Audience` | `Calendrier_Events` | Public cible | Audience | volet, fiche, bulle | — |
| L-11 | `Organizer` | `Calendrier_Events` | Organisateur | Organizer | volet, fiche, bulle | Vu « ORGANIZER » le 04/12 (agenda né avant la 0.36.0) ; montré « Organisateur » depuis la 0.49.0 : à revérifier (S-17, F-09). |
| L-12 | `Partners` | `Calendrier_Events` | Partenaires | Partners | fiche, bulle | — |
| L-13 | `Macro` | `Calendrier_Events` | Macro-événement | Macro | volet (première rubrique), fiche (se lit, ne se modifie pas), bandeau du macro-événement | — |
| L-14 | `Status` | `Calendrier_Events` | Statut | Status | fiche, « À modérer » ; absent de la bulle (l'événement naît « Proposé ») | Vu « STATUS » le 04/12 ; corrigé à la lecture en 0.49.0 : à revérifier (F-09). |
| L-15 | `Registration` | `Calendrier_Events` | Inscription | Registration | bouton du lien au pied de la fiche, fiche | Vu « Registration » le 04/12 ; corrigé à la lecture en 0.49.0. Mais la fenêtre « Nouvel agenda » écrit encore l'identifiant (W-10 et dernière partie). |
| L-16 | `Seats` | `Calendrier_Events` | Places | Seats | fiche, bulle (un nombre) | — |
| L-17 | `Participation_Going` | `Calendrier_Events` | Participation · Je participe | Attendance · Going | bouton « Je participe » au pied de la fiche ; Grist | Absent de `column-labels.js` : le libellé, et le mot « Je participe » écrit dans les options de la colonne, restent dans la langue d'à la création. |
| L-18 | `Participation_Maybe` | `Calendrier_Events` | Participation · Peut-être | Attendance · Maybe | idem | Même alerte que L-17. |
| L-19 | `Participation_By` | `Calendrier_Events` | Participation · par | Attendance · by | Grist seulement (colonne d'aide, hors de GFS) | Même alerte ; jamais nommée dans l'app. |
| L-20 | `Name` | `Calendrier_Agendas` | Nom | Name | Grist ; le nom de l'agenda dans la barre et le volet | Le message `agenda.badAgendas` cite « sa colonne Name » en français. |
| L-21 | `Kind` | `Calendrier_Agendas` | Sorte | Kind | Grist seulement | — |
| L-22 | `ModifiedAt` | `Calendrier_Agendas` | Modifié le | ModifiedAt | Grist seulement | En anglais, le libellé est l'identifiant collé « ModifiedAt », pas un mot. |
| L-23 | `ModifiedBy` | `Calendrier_Agendas` | Modifié par | ModifiedBy | Grist seulement | Même alerte que L-22. |
| L-24 | `Settings` | `Calendrier_Agendas` | Réglages | Settings | Grist seulement | — |
| L-25 | `Name` | `Calendrier_Macros` | Nom | Name | Grist ; nom du macro-événement dans le volet et le bandeau | Les phrases de `app/macro/texts.js` citent « Name » en français. |
| L-26 | `Start` | `Calendrier_Macros` | Début | Start | Grist ; dates du macro-événement | Même remarque (« Start » dans une phrase française). |
| L-27 | `End` | `Calendrier_Macros` | Fin | End | Grist | — |
| L-28 | `Place` | `Calendrier_Macros` | Lieu | Place | Grist ; bandeau du macro-événement | — |
| L-29 | `DeletedAt` | `Calendrier_Events` (au premier « Mettre à la corbeille ») | DeletedAt | DeletedAt | Grist ; intro de la Corbeille ; avis « colonne « DeletedAt » ajoutée… » | Libellé anglais et collé, dans les deux langues (`app/trash/trash-model.js:24`). |
| L-30 | `Repeat` | `Calendrier_Events` (au premier « Répéter ») | Répétition | Repeat | Grist ; avis de « Répéter » | Absent de `column-labels.js` : figé dans la langue d'à la création. |
| L-31 | `RepeatUntil` | `Calendrier_Events` (au premier « Jusqu'au ») | Fin de la répétition | Repeat until | Grist ; avis de « Répéter » | Même alerte que L-30. |
| L-32 | `ReviewedBy` | `Calendrier_Events` (à la première décision) | Modéré par | ReviewedBy | Grist ; fiche, pour l'administration de l'agenda (F-27) | Seule, une formule déclenchée à chaque modification (« <statut> · Nom <adresse> », une ligne par étape) ; dans GFS, Calendar+ l'écrit. |

Les valeurs des choix (Atelier, Conférence, Table ronde…, Proposé, Publié, Refusé, les thématiques, les publics) sont des données en français : elles restent en français dans l'app en anglais. Ce n'est pas un défaut de libellé.

Pour passer cette partie : ouvre la fiche d'un exemple, le volet et la bulle, en français puis en anglais, et compare chaque intitulé à ce tableau. Puis ouvre la table `Calendrier_Events` dans Grist et lis les en-têtes.

## 12. Ce que la lecture du code fait déjà craindre

Relevé en lisant le code à la 0.51.0, sans lancer Grist : chaque point est à confirmer en passant la recette. Les deux boutons du 04/12 sont réglés dans `main` : « Modifier » est retiré (0.50.0) et les valeurs se modifient dans la fiche ; « Plus d'options » ouvre la fiche de l'événement neuf (0.51.0). Ce qui suit, c'est ce qui reste.

Méthode pour les clés de texte : les 690 clés des dix fichiers de textes (app et module du kit) ont été chargées une à une. Toutes ont un français et un anglais, avec les mêmes trous (`{n}`, `{name}`…), et aucune clé appelée dans le code ne manque. Il n'y a donc pas de clé dans une seule langue ; les défauts sont dans le contenu des phrases.

### 12.1 Boutons et cases qui ne font rien de visible

1. `app/ui/profile.js:18` et `app/ui/texts.js:41` : la fenêtre « Simplifier l'affichage » propose de masquer « Superposer », qui n'est plus dans la roue (`app/settings.js:51`) ; cocher la case ne change rien à l'écran (aucune règle `data-hide~="overlay"` dans `css/app.css:207-214`).
2. `app/ui/profile.js:19` et `app/ui/texts.js:44` : même chose pour « Afficher dans Grist », alors que le bouton « Modifier » de la fiche est retiré depuis la 0.50.0.
3. `app/bubble/create-bubble.js:99-100` et `app/texts.js:320` : dans la démonstration, « Plus d'options » reste grisé avec la raison « la démonstration n'a pas de fiche », alors que depuis la 0.51.0 il ouvre la fiche de l'app, que la démonstration a.
4. `app/grist-host.js:164-170` : la fiche de l'événement neuf ne s'ouvre que si l'événement se voit dans le calendrier (un élément `[data-id]` visible) ; en vue Année (la grille n'a pas d'élément par événement), derrière le « +n » d'un jour plein du Mois, ou avec une case cochée dans le volet, une recherche, « Masquer ce qui est passé » ou un agenda caché, « Plus d'options » crée l'événement et ne montre rien de plus.
5. `app/grist-host.js:133`, `:206` et `app/grist/shell-adapter.js:192` : ouvrir une fiche (et « Plus d'options ») appelle toujours `grist.setCursorPos({ rowId })` ; dans un agenda, la ligne vit dans `Calendrier_Events` et non dans la table de la vue, et Grist peut placer son curseur sur la ligne de même numéro de la table de la vue, qui n'a rien à voir (à mesurer dans le labo).
6. `app/shell.js:444-450`, `app/bubble/event-card.js:33` et `:60`, `app/texts.js:286` et `:420` : le geste « Afficher dans Grist » est encore calculé et passé à la fiche, qui ne s'en sert plus (code et textes morts).

### 12.2 Identifiants et noms techniques montrés à la place du libellé

7. `app/agenda-window.js:22` : la phrase de « Nouvel agenda » liste les identifiants des colonnes du modèle (« Themes, Audience, Organizer, Partners, Macro, Status, Registration, Seats, Participation_Going, Participation_Maybe ») ; c'est là que « Registration » se lit encore en français, et `test/modeles.test.mjs:235` attend cette phrase telle quelle.
8. `app/agenda-window.js:16` et `:19` avec `app/grist/agenda-texts.js:9-10` : la même fenêtre nomme `Calendrier_Agendas`, `Calendrier_Events` et `Calendrier_Macros`.
9. `app/grist/agenda-texts.js:14-15` et `:26` : les messages d'un agenda abîmé citent `Calendrier_Agendas`, `Calendrier_Events` et les colonnes `Name`, `Agenda`, `Title`, `Start`.
10. `app/side/rubrics.js:29` avec `app/texts.js:220` : le sous-titre de « Retirer l'attribut » nomme la colonne par son identifiant (« la colonne Organizer reste dans Grist »).
11. `app/setup/setup-parts.js:66` : le détail d'un rôle dit « Colonne « Organizer » de la table Calendrier_Events » (identifiant de colonne et nom de table technique).
12. `app/setup/setup-parts.js:49` : l'infobulle des pastilles de colonnes montre le type de Grist en anglais (`Choice`, `DateTime`, `Ref`).
13. `app/setup/setup-window.js:127` avec `app/setup/setup-texts.js:6` et `:9` : dans un agenda, « Table lue : Calendrier_Events », et la raison du bouton grisé cite « (Calendrier_Events) ».
14. `app/grist/shell-adapter.js:71` avec `app/bubble/create-bubble.js:108` : dans un agenda, la bulle de création dit « S'écrit dans la table Calendrier_Events de ce document Grist. ».
15. `app/overlay-menu.js:10` et `app/grist/overlay.js:54` : « Depuis une autre table du document… » propose toutes les tables par leur identifiant, `Calendrier_Agendas` et `Calendrier_Macros` comprises.
16. `app/attribute-window.js:40` : la phrase de l'Action liste les colonnes à créer par leur identifiant (« Participation_Going »…).
17. `app/attribute-window.js:38` avec `app/macro/texts.js:8`, `:10`, `:12` et `:14` : les phrases du Macro-événement citent `Calendrier_Macros` et les colonnes « (Name, Start, End, Place) », « qui montre Name ».
18. `app/trash/trash-model.js:24` avec `app/trash/trash-host.js:24` et `app/trash/trash-texts.js:8` et `:21` : dans un agenda, la Corbeille et son avis disent « colonne « DeletedAt » » en français ; `test/corbeille.test.mjs:30` attend ce libellé.
19. `app/side/views.js:26` : l'`aria-label` de chaque jour du mini-mois est la date brute (« 2026-12-04 »), lue telle quelle par un lecteur d'écran.
20. Une référence sans nom s'affiche « #12 » : `app/grist/source.js:57`, `app/side/attributes.js:76`, `app/bubble/details.js:15`, `app/grist/entries.js:34` et `:41`, `app/grist/macros.js:86`, `app/grist/agenda-source.js:40`.

### 12.3 Mots anglais, ou mots faux, dans des phrases françaises

21. `app/texts.js:424` (`done.keepHint`) : « cliquez aussi sur « Enregistrer » (Save) » : un mot anglais dans la phrase française.
22. `app/texts.js:168` (`status.overlay`), `:409` (`status.feeds`) et `:191` (`agenda.problem`) : ces messages envoient vers « Superposer » dans la roue, qui n'existe plus ; la table ou l'agenda en lien s'ajoute maintenant par le volet.
23. `app/texts.js:32` (`recap.intro`) : « la valeur de la colonne Couleur », alors que ce rôle s'appelle « Catégorie » (`app/texts.js:138`).
24. `app/texts.js:344` (`done.create`) avec `app/shell.js:152` : dans un agenda, l'avis dit « ajouté dans la table Agenda d'événements innovation » : c'est le nom de l'agenda, pas celui d'une table.

### 12.4 Textes écrits en dur hors des fichiers de textes

25. `app/bar/period-title.js:30-31` : « From … » et « À partir du … » en dur, alors que le module a déjà la clé `cal.aPartirDu` ; `:40` : « W » et « S » en dur.
26. `app/recap/time.js:93-94` : « min » et « h » en dur ; « Temps passé » écrit « 1 h 30 » aussi en anglais.
27. `app/side/attributes.js:74` et `:82`, `app/bubble/details.js:14` : « Oui », « Non », « Sans valeur » en français quand les mots de la langue manquent.
28. `app/repeat/repeat-model.js:140` : les libellés « Répétition » / « Repeat » et « Fin de la répétition » / « Repeat until » sont en dur, hors des fichiers de textes et hors de `column-labels.js`.
29. `app/trash/trash-model.js:24-25` : « DeletedAt », « Deleted at », « Supprimé le » en dur.
30. `app/bar/shortcuts.js:61-64` : les noms des touches (« Entrée », « Suppr », « Échap »…) sont en dur ; ils existent dans les deux langues, c'est un moindre mal.

### 12.5 Libellés qui ne suivent pas la langue de l'app

31. `app/grist/column-labels.js:4-14` : la table des libellés français n'a ni `Participation_Going`, `Participation_Maybe`, `Participation_By`, ni `Repeat`, `RepeatUntil`, ni `DeletedAt` ; `ownLabel` ne peut pas les traduire.
32. `app/grist/agenda-templates.js:124` et `app/grist/responses.js:33` : le nom de l'Action (« Participation ») et ses choix (« Je participe », « Peut-être ») sont écrits dans les options de la colonne à la création ; l'app en anglais les montre en français (et l'inverse).

### 12.6 Du côté du kit (à demander à GFS)

33. `kit/js/calendrier/textes.js:13-15`, `:19-20`, `:22-23`, `:26` et `:63` : le module dit « tâche(s) » (« Tâches sans date », « Tâches du … », « Ajouter une tâche le … », « Une tâche écartée… ») dans un calendrier d'événements. Le module appartient à GFS : c'est une demande à écrire dans « Demandes à GFS » de `GFS-ETAT.md`, pas un changement à faire ici.

### 12.7 Autres

34. `app/templates/catalog.js:43` avec `app/ui/profile.js:28` : le profil PUI masque la rubrique « Agendas », donc « Fermer l'agenda » et « Ajouter un agenda » ; hors de GFS, pour revenir à la table de la vue, il faut passer par « Simplifier l'affichage ». À trancher par une carte de décision.
35. `app/bar/shortcuts.js:89-93` et `app/trash/trash-window.js:25` : dans la Corbeille, Début, Fin et Retour arrière marchent, mais la fenêtre « Raccourcis clavier » ne les dit pas.

## 13. Bilan du passage du 04/12/2026 (0.52.0)

Passée dans le Grist 1.7.19 du labo, sur un agenda créé depuis le modèle PUI avec ses exemples, quatre fois : en français avec le profil PUI, en français profil levé (« Tout réafficher pour tous »), en anglais profil levé (libellés seuls), et sur la démonstration en 700 × 400 (français et anglais). Fenêtre de Grist de 1100 × 760 : le cadre du widget fait environ 810 px de large.

### Ce qui a été testé, et passe

| Zone | Boutons cliqués (vrai Grist) | Sans effet visible | Libellés |
|---|---|---|---|
| Barre | 10/10 (profil PUI et profil levé) | 0 | propres, fr et en |
| Volet | 63/63 | 0 | propres, fr et en |
| Roue | 10/12 (Licence : lien externe ; la langue déjà choisie) | 0 | propres |
| Menu des vues | 16/18 (la vue en cours, déjà choisie) | 0 | propres |
| Ajouter un agenda (profil levé) | 3/3 | 0 | propres |
| Fiche d'un événement | 19/19 (profil levé) | 1, voir plus bas | propres (plus d'ORGANIZER, STATUS ni Registration) |
| Bulle de création | 63/63 | 0 | un nom de table, voir plus bas |
| Nouvel agenda | 13/13 | 0 | noms de tables, voir plus bas |
| Colonnes et attributs | 19/19 | 1, voir plus bas | un nom de table |
| Ajouter un attribut | 11/11 | 0 | propres |
| Corbeille, Raccourcis clavier | 2/3 (Vider la corbeille : essai dédié) | 0 | propres |
| Simplifier l'affichage | libellés seuls (ses cases écrivent le profil : `essais-ui.cjs`) | 1, voir plus bas | propres |
| Vues Jour, Semaine, Personnalisée, Mois, Année, Liste, Gantt | libellés seuls | – | propres, fr et en |

Démonstration 700 × 400 (`test/navigateur/recette.test.mjs`) : libellés propres en français et en anglais ; clics : barre, menu des vues, volet, fiche et bulle propres, roue en défaut (ci-dessous).

### Défauts trouvés (envoyés au fil des corrections)

1. **Roue, en 700 × 400** : la raison d'une ligne grisée (« Colonnes et attributs… », « Ajouter un attribut… », « Corbeille… » dans la démonstration) s'affiche de y = 400 à 431, sous le bord du panneau. Le clic ne montre rien. Essai rouge : « clics (roue) ».
2. **Fiche, hors GFS** : l'icône grisée « Ajouter une personne de l'annuaire » du bandeau ne montre pas sa raison au clic (la fiche du modèle PUI est longue, la raison tombe hors de sa partie visible).
3. **Colonnes et attributs** : la pastille grisée « Table lue : Calendrier_Events » ne dit rien au clic.
4. **Simplifier l'affichage** : « Tout réafficher pour moi » ne change rien à l'écran quand rien n'est masqué pour soi (le griser avec sa raison, ou le dire).
5. **Noms techniques** (tranché le 04/12 par la règle du projet, aucun nom technique à l'écran : le nom de l'agenda les remplace) : « S'écrit dans la table Calendrier_Events » (bulle), « Table lue : Calendrier_Events » (Colonnes et attributs), « à la table Calendrier_Agendas : ses événements dans Calendrier_Events » (Nouvel agenda).
6. Les 35 points de la partie 12, trouvés en lisant le code.

### Corrigé pendant le passage

- Par le fil des corrections : « Plus d'options » crée l'événement et ouvre sa fiche (0.51.0) ; « Modifier » mort retiré, les valeurs se modifient dans la fiche (0.50.0, 0.52.0) ; intitulés Category, Organizer, Registration… dits en français (0.49.0).
- Ici : l'essai « Participation » de `essais-modeles.cjs` échouait certains jours de la semaine (le cadre étroit montre un jour à la fois) ; il passe les onglets des jours (vrai Grist 2/2).

### Corrigé en 0.53.0 (même jour, fil des corrections)

Les défauts 1 à 5 ci-dessus : la raison d'un grisé reste collée en bas du menu et de la fiche ; plus aucun `Calendrier_*` à l'écran (la bulle et « Colonnes et attributs » disent l'agenda, la phrase de « Nouvel agenda » aussi) ; « Tout réafficher » grisé quand rien n'est masqué. De la partie 12 : intitulés au lieu des identifiants (Supprimé le, Répétition, sortes de colonnes, réponses de « Participation »), « Plus d'options » toujours actif, la rubrique « Agendas » jamais masquée (point 34), « Superposer » et « Afficher dans Grist » retirés de « Simplifier l'affichage », superposition sans les tables des agendas ni des macros, le mini-mois dit la date complète ; le point 33 (« tâche » dans le kit) est demandé à GFS dans `GFS-ETAT.md`.

Démonstration repassée à la 0.53.0 : `test/navigateur/recette.test.mjs` 8/8 (la roue est verte), règles des libellés 12/12.

En 0.54.0, la sorte « Macro » se dit « Macro-événement », et dans un agenda « Nouvel attribut » dit « les événements de tous les agendas » au lieu du nom de table. En 0.55.0, la fenêtre des Raccourcis dit les touches de la Corbeille (35) et une ligne citée sans nom s'écrit « Sans nom (ligne 12) » (20).

**Vrai Grist repassé à la 0.54.0** (français, profil PUI, rubrique « Agendas » dépliée par le script) : aucun constat. Barre 10/10, volet 67/67, roue 10/12, menu des vues 13/15, Ajouter un agenda 3/3, fiche 16/16, bulle de création 63/63, À modérer 3/7 (4 laissés à `essais-modeles.cjs`), Nouvel agenda 12/13 (« Créer l'agenda » laissé à son essai), Colonnes et attributs 19/19, Ajouter un attribut 11/11, Corbeille et Raccourcis propres ; vues Semaine, Mois, Année et Liste : libellés propres. Aucun bouton sans effet visible.

**Bulle et fiche de la 0.56.0 repassées dans le vrai Grist** (Jour, Jusqu'au, 480 px) : bulle de création 63/63, fiche 15/16 (« Mettre à la corbeille » laissé à `essais-corbeille.cjs`), aucun constat.

**Éditeur d'attributs de la 0.58.0 dans le vrai Grist** (une zone par sorte : Catégorie, Thématiques, Organisateur, Places) : 8 clics sur des grisés sans raison visible, envoyés au fil des corrections : les pastilles « Choix multiple » et « Texte » du type, « Sert de type » (Thématiques, Places), les trois pastilles « Affichage des choix » d'un Indicateur. Organisateur 25/25 propre ; « Filtre dans la colonne de gauche » grisé a sa raison écrite dessous. **Corrigé en 0.61.0** (la raison s'écrit sous la carte choisie et la fenêtre l'amène dans la vue ; « Sert de type » dit « Seul un Choix unique peut servir de type. ») : repassé dans le vrai Grist, Catégorie 19/19, Thématiques 24/24, Organisateur 28/28 (avec « Visible par »), Places 9/9, aucun grisé muet.

**« Exporter » de la 0.60.0 (B-21, W-31 à W-34, M-03)** : vrai Grist, recette complète en français avant les fusions (barre 10/10, volet 67/67, roue 10/12, menu des vues 13/15, Ajouter un agenda 3/3, bulle 63/63, À modérer 3/7, Nouvel agenda 12/13, Colonnes et attributs 19/19, Ajouter un attribut 11/11, Corbeille et Raccourcis propres), puis barre, roue et ses fenêtres, fiche après les fusions (droits par agenda, éditeur d'attributs de la 0.58.0) : 10/10, 10/12, 15/16, « roue › Exporter… » 11/12 (la période déjà choisie n'est pas recliquée), aucun constat ; essai « Exporter » de `essais-idees.cjs` 1/1. Deux constats du premier passage, corrigés : la fiche ne s'ouvrait pas un jour sans événement (le cadre étroit montre un jour à la fois : le script passe les onglets des jours) ; un clic sur Image, PDF ou PDF détaillé grisés ne changeait plus l'écran (la raison écrite sous eux est maintenant mise en valeur). Dans GFS (labo de GFS, grist-static) : bouton de la barre à 1100 px, mois et compte, raison « Bientôt : … », trois formats grisés et .ics actif, le .ics se télécharge depuis le sous-cadre isolé (« Evenements-Decembre-2026.ics »), fenêtre dans le panneau de 700 × 400, aucun refus ni erreur. Démonstration : `test/navigateur/export.test.mjs` 7/7, zone « Exporter » de `recette.test.mjs` propre en français et en anglais.

**Valeurs prises dans une table (0.62.0) dans le vrai Grist** : « Nouvel attribut, Choix unique » 14/14, « valeurs prises dans une table » 11/11 (deux pastilles déjà choisies, recliquées, ne changent rien : attendu, elles ne sont plus recliquées), fiche 15/16 ; aucun défaut.

**Temps passé (0.63.0) dans le vrai Grist** : 12/12 clics, mais deux défauts envoyés au fil des corrections : « nullnull » écrit sous le tableau (`replaceChildren` reçoit des `null`), et « Proposé · Atelier », « Proposé · Visite » comptés comme des catégories à part (le statut de modération entre dans la clé du type). **Corrigé en 0.64.0**, repassé dans le vrai Grist : 12/12, aucun constat ; Atelier et Visite sans lignes « Proposé ».

**Emplacements de la fiche (0.65.0) dans le vrai Grist** (`CAL_CSP_GRIST=1`) : les six zones de « Colonnes et attributs » et la fiche, aucun constat (les pastilles déjà choisies ne sont pas recliquées : 19/23, 24/28, 28/32, 10/13, 14/18, 11/15 ; fiche 15/16).

**Logos des valeurs (0.68.0) dans le vrai Grist** : fiche 15/16, Macro-événement (Référence) 10/13, la note « n'a pas de colonne Image » se lit ; un défaut envoyé au fil des corrections : dans « Nouvel attribut », valeurs prises dans une table, la case « Sert de type » est active mais ne se coche pas et ne dit rien. **Corrigé en 0.70.0** (c'était pire : la cocher vidait le type d'avant) : grisée avec sa raison ; repassé dans le vrai Grist, « Nouvel attribut » 14/18 et 11/16, aucun constat.

**Logos des valeurs tapées et « Nouvel attribut » à 480 px (0.71.0) dans le vrai Grist** : Catégorie 26/30 (« Choisir une image… » ouvre le sélecteur de fichiers, compté comme un effet), « Nouvel attribut » 13/13, fiche 15/16 ; aucun constat. L'envoi d'une vraie image et la naissance de `Calendrier_Valeurs` sont dans `essai-emplacements.cjs` (7/7).

**Lieux (0.73.0) dans le vrai Grist, seule (sans GFS)** : « Ajouter un attribut » 14/14 (la sorte Lieu grisée dit sa raison au clic), « Nouvel agenda » 12/13, « Nouvel attribut » de « Colonnes et attributs » 17/21 et 11/16 ; aucun constat. Le cas « dans GFS avec une table de lieux » se mesure chez GFS.

Restent ouverts de la partie 12 : textes en dur mais dans la bonne langue (25, 26, 28, 30) ; noms des Actions figés à la création (32) ; `setCursorPos` dans un agenda (5, à mesurer) ; « tâche » dans le kit (33, demandé à GFS).

**Marque blanche de la 0.66.0 (T-11, consigne 014 de GFS)** : démonstration (5/5 : clair, sombre, anglais, .ics, sans le paramètre), vrai Grist 1.7.19 (`test/grist/essai-marque.cjs` 5/5 : le paramètre reste derrière ceux de Grist, fr et en, clair et sombre, 700 × 400, .ics), et dans GFS (labo de GFS, `?marque=0` à la fin de l'adresse de GFS, recopié au cadre de l'app : fr et en, clair et sombre, panneau de 700 × 400, aucune erreur ; sans le paramètre, le logo et les Crédits d'avant). Aucun constat.

**Marque blanche, 2e version (0.72.0, consigne 015)** : le nom de la suite à un seul endroit (`{nom.gfs}`, `{nom.suite}` du kit 0.44.0) dans 32 textes ; `test/marque.test.mjs` refuse « GFS » et « Grist Factory » écrits en dur et le nom derrière un article. Repassé : démonstration 5/5 (« Explorateur+ » dans « Exporter »), vrai Grist 5/5, GFS (fr et en, clair et sombre, 700 × 400 : ni « GFS » ni « Grist Factory » dans le cadre de l'app). Aucun constat.

**Circuit de validation de la 0.74.0 (W-61 à W-63, F-27, N-16, N-17, L-32) dans le vrai Grist**, après les fusions de main (0.71.0 à 0.73.0) : `test/grist/essai-circuit.cjs` 7/7 (le PUI naît en deux étapes ; « Valider » fait naître « Modéré par », formule déclenchée, et marque sans personne les exemples déjà publiés ; « Publier » ajoute la seconde ligne ; la fiche dit les deux décisions ; Annuler, Annuler, Rétablir, Rétablir ; « Une étape » grisée tant qu'un événement attend la publication, puis réglée et annulée ; l'établissement changé puis rendu ; un agenda modéré d'avant passe à deux étapes : la valeur s'ajoute aux choix, Annuler la retire) ; `essais-modeles.cjs` « À modérer » 3/3 mis aux deux étapes ; recette en français (barre 10/10, fiche 15/16, À modérer 5/9, les 4 autres laissés aux essais dédiés) et en anglais (fiche, À modérer) : aucun constat. Un constat du premier passage en anglais, corrigé dans le script : les choix des colonnes (« Refusé », « Validé par l'établissement ») sont des données, que les infobulles citent. Démonstration : `test/navigateur/circuit.test.mjs` 5/5, `droits.test.mjs`, `recette.test.mjs`, `fiche.test.mjs` au vert. La fenêtre « À modérer » est modale : Annuler se fait dans la barre, fenêtre fermée (comme pour la corbeille). Dans GFS (labo de GFS, grist-static, 700 × 400, `test/gfs/run-calendrier-circuit.mjs` copié dans `prototype/labo/`) : 15 vérifications vertes, en français : le modèle PUI naît en deux étapes sans aucun refus du courtier (ni les pages : consigne 011) ; « Valider » puis « Publier » passent, « Modéré par » naît sans formule et porte l'adresse que GFS donne ; la fiche dit les deux décisions ; « Une étape » et « Deux étapes » n'écrivent que les réglages. Sur un agenda modéré d'avant, le courtier refuse le ModifyColumn (« demande la capacité « renommage » ») : l'avis « Grist n'a pas laissé ajouter… » le dit, rien ne change ; un défaut trouvé là et corrigé : après avoir ajouté le choix dans Grist, « réessayez » renvoyait le même ModifyColumn (la colonne n'était pas relue). Sans adresse connue (`LAB_SANS_ADRESSE=1`, consigne 012) : l'agenda à Action naît sans la colonne d'aide `user.Email` ; l'ancien code ne le créait pas. Les groupes (« Un groupe par établissement ») restent à passer quand GFS les dira.

### Ce qui reste à passer à la main

- T-06 et T-07 : le panneau de 700 × 400 dans Grist même, et le thème sombre zone par zone (les captures automatiques sont en clair, cadre de 810 px).
- T-05 : Annuler et Rétablir après chaque écriture (couverts par les essais dédiés, pas par le balayage).
- Les résultats attendus de chaque ligne : le balayage dit qu'un clic change l'écran, pas qu'il fait la bonne chose.
- Dans GFS (labo de GFS) : langue et thème réglés par GFS, annuaire, Exporter.
