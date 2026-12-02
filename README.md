# Calendrier+

Le widget de calendrier de [Grist Factory Suite (GFS)](https://github.com/lombre33/grist-widget-GFS) : il marche seul sur n'importe quelle table de Grist,
et Tuesday l'intègre comme sa vue Calendrier. Le module du calendrier est dans le kit commun (`kit/js/calendrier/`) ; cette app le monte et parle à Grist.
Plan : [`docs/plan.md`](docs/plan.md) ; état pour GFS : [`GFS-ETAT.md`](GFS-ETAT.md) ; auto-audit de la V1 : [`docs/audit-v1.md`](docs/audit-v1.md) ; idées pour la suite : [`docs/idees.md`](docs/idees.md).

*In English: Calendrier+ shows the rows of any Grist table on a calendar (day, week, month, year, list), and lets you move, stretch and create events
that are written back to your own columns. The interface speaks French and English.*

## À quoi sert Calendrier+

- Montrer les lignes d'une table qui ont une date : en Jour, Semaine, Mois, Année et Liste, avec la grille des heures ou en cartes (« Événements »).
- Déplacer ou étirer un événement à la souris ou au clavier : Calendrier+ écrit le nouveau Début et la nouvelle Fin dans la ligne.
- Créer un événement d'un clic dans la grille : une ligne s'ajoute à la table, avec son titre et ses dates.
- Lire la fiche d'un événement en bulle (lieu, personnes, attributs remplis) et l'afficher dans Grist pour la modifier.
- Dans Grist Factory Suite : choisir les personnes d'un événement dans l'annuaire de GFS, à la création ou depuis la fiche ; une colonne qui vise l'annuaire (créée par
  « Nouvel attribut › Personne ») reçoit sa ligne, sinon son nom s'écrit dans la colonne Personne.
- Cocher dans la fiche les tâches écrites dans la description (« - [ ] Réserver la salle ») ; Calendrier+ réécrit la seule marque de la tâche.
- Reporter un événement depuis sa fiche : demain, lundi prochain, une semaine plus tard ou un jour choisi (heure et durée gardées).
- Superposer jusqu'à trois autres tables du document (les tâches de Tuesday, par exemple) : leurs lignes s'affichent par-dessus, en gris et en lecture seule.
- Afficher par-dessus jusqu'à cinq agendas en lien (lien .ics de Google Agenda, Outlook, iCloud, Proton), relus à chaque ouverture, en lecture seule.
- Importer un fichier `.ics` dans la table (une fois, sans doubler ce qui y est déjà, avec Annuler).
- Exporter les événements filtrés en fichier `.ics`, pour Google Agenda, Outlook ou un autre agenda (un instantané, pas un abonnement).
- Filtrer par agenda et par attribut dans le volet de gauche ; Annuler et Rétablir tout ce que Calendrier+ a écrit.

Calendrier+ ne calcule rien et ne crée une table que si vous le lui demandez (« Créer la table Événements », quand le document n'en a aucune qui convienne) :
il travaille **avec** les colonnes du document, jamais à leur place.

## Configuration dans Grist

1. Ajouter un widget personnalisé à la page, avec l'adresse GitHub Pages du dépôt (`https://lombre33.github.io/grist-widget-calendar-plus/`).
2. Accorder l'accès complet au document (voir plus bas pourquoi).
3. Choisir la table et ses colonnes dans la fenêtre « Table et colonnes » (le bouton ⚙ de Grist, ou le volet de gauche). Calendrier+ propose de lui-même
   les colonnes dont le nom et le type conviennent ; rien n'est enregistré avant que vous ne confirmiez. Si aucune table n'a un titre et une date, la fenêtre
   propose « Créer la table Événements » (Titre, Début, Fin, Catégorie, Lieu, Personne, Description), avec sa page et sans ligne ; « Annuler la création » la retire tant qu'elle est vide.

| Rôle | Types de colonne acceptés | Obligatoire | Écrit par Calendrier+ |
|---|---|---|---|
| Titre | Texte | oui | à la création d'un événement |
| Début | Date, Date et heure | oui | au déplacement, à la création |
| Fin | Date, Date et heure | non | à l'étirement, au déplacement |
| Catégorie (la couleur) | Choix | non | jamais |
| Lieu | Texte, Choix, Référence | non | jamais |
| Personne | Texte, Choix, Choix multiple, Référence, Liste de références | non | dans GFS : le nom choisi dans l'annuaire (Texte, Choix, Choix multiple), ou sa ligne (Référence vers l'annuaire) |
| Description | Texte | non | quand une tâche (« - [ ] … ») se coche ou se décoche dans la fiche : seule sa marque change |

Les réglages de la vue (`cal_table`, `cal_mapping`, `cal_attributes`, `cal_overlays`, `cal_feeds`) s'enregistrent dans les options du widget de Grist, et seulement sur un geste de votre part.

### Accès au document : `full` (accès complet)

Calendrier+ demande `requiredAccess: 'full'` (`app/grist-host.js`). Ce qu'il en fait :

- **Lecture** : les tables et colonnes du document (`_grist_Tables`, `_grist_Tables_column` : types, choix et leurs couleurs, colonne affichée d'une Référence),
  puis les lignes de la table choisie et des tables qu'elle référence (pour le libellé d'un Lieu ou d'une Personne).
- **Écriture**, toujours sur un geste de la personne : `UpdateRecord` sur Début et Fin (glisser, étirer, « Reporter »), sur Personne (ou une Référence vers l'annuaire) quand on y ajoute quelqu'un de l'annuaire de GFS, et sur Description quand on coche une tâche ;
  `AddRecord` pour un nouvel événement (Titre, Début, Fin, la valeur choisie d'une colonne Choix, la personne choisie dans l'annuaire) ; `RemoveRecord`
  seulement pour annuler une création. Jamais une colonne absente, jamais une formule.
- **Structure** : `AddColumn` seulement au geste « Nouvel attribut » (et `RemoveColumn` seulement pour l'annuler) ; pour une Personne, dans un second lot, `SetDisplayFormula`
  de la seule forme `$colonne.nom` (la colonne d'aide qui fait montrer le nom à Grist) ; `AddTable` seulement au geste « Créer la table
  Événements » (et `RemoveTable` seulement pour l'annuler, tant que la table est vide). Aucune autre table n'est créée ni supprimée.

Pourquoi un accès inférieur ne suffit pas : « lire la table sélectionnée » ne donne ni les métadonnées (types, choix, couleurs) ni les tables référencées,
et ne permet aucune écriture. Calendrier+ choisit sa table lui-même, sans dépendre de la table liée à la vue.

### L'annuaire de Grist Factory Suite

Hébergé par GFS, Calendrier+ demande la fenêtre « Choisir une personne dans l'annuaire » de GFS (`GfsLink.choosePerson`, contrats de GFS 5.4 points 16 et 17).
Il ne reçoit jamais l'annuaire, seulement la personne choisie : son nom, et, pour un annuaire principal qu'il lit, la table et le numéro de sa ligne.

- **« Nouvel attribut › Personne »** (consigne 004 de GFS) : à chaque ouverture, Calendrier+ demande à GFS les annuaires du document (`GfsLink.directories()`) ; un seul est
  pris, plusieurs se choisissent dans une liste. Il crée une **Liste de références** vers la table de l'annuaire, qui montre la colonne du nom (`visibleCol`), puis, dans un second
  lot, sa colonne d'aide `$colonne.nom`, sans quoi Grist montrerait des numéros. Refusée, la colonne neuve repart. « Annuler » la retire tant qu'elle est vide, avec sa colonne d'aide.
- **La fiche** (« Ajouter une personne de l'annuaire ») : la ligne de la personne entre dans la première Référence qui vise son annuaire (la colonne Personne d'abord, puis les
  rubriques) ; sinon son nom s'écrit dans la colonne Personne (Texte : après une virgule ; Choix multiple : un nom de plus ; Choix : à la place). Une personne sans ligne (la copie
  d'un sous-annuaire) n'entre jamais dans une Référence : Calendrier+ ne devine pas une ligne, il le dit. **La bulle de création** fait de même pour la seule colonne Personne.
- Hors de GFS, ou chez un GFS qui ne dit pas ses annuaires, ces gestes restent grisés avec leur raison. Le manifeste au catalogue de GFS déclare
  `actions.personnes: { choisir, reference }` ([`docs/demandes-gfs/manifeste-calendrier.json`](docs/demandes-gfs/manifeste-calendrier.json)).

## Dépendances

- **Le kit commun de GFS**, en sous-module dans `kit/` (`lombre33/grist-factory-kit`, commit `724d82b`, v0.38.0). Après un clone : `git submodule update --init`.
  Les changements du module du calendrier se demandent à GFS en correctifs (`docs/demandes-gfs/`).
- **Le script d'API de Grist**, `https://docs.getgrist.com/grist-plugin-api.js` : le seul hôte extérieur que la page charge. Rien ne lui est envoyé
  par Calendrier+ ; il porte les échanges avec le document Grist qui affiche le widget.
- Aucune autre bibliothèque, aucun framework, aucune étape de construction. Pour les essais : Node 20 ou plus, et Playwright avec Chromium pour ceux du navigateur.

## Stockage du navigateur

Calendrier+ garde des choix d'affichage dans `localStorage` (jamais le contenu d'un document, ni d'un événement) :

| Clé | Ce qu'elle garde |
|---|---|
| `cal_theme` | le thème (clair, sombre, ou celui du système) |
| `cal_lang` | la langue de l'interface |
| `cal_view` | la dernière vue choisie (Jour, Semaine, Mois, Année, Liste) |
| `cal_display` | les choix d'« Affichage » : grille des heures, week-ends, numéros de semaine, heure dans le Mois, début et fin de la journée |
| `cal_side` | le volet de gauche ouvert ou fermé (cadre large) |
| `cal_side_sections` | les rubriques du volet repliées ou dépliées |
| `cal_side_hidden` | les rubriques d'attributs que vous avez masquées dans le volet |

Dans GFS, ces choix partent chez GFS, qui héberge l'app. Calendrier+ n'écrit ni `sessionStorage`, ni IndexedDB, ni cookie.
Tout accès est dans un `try/catch` : l'app marche sans (navigation privée).

## Carte du code

Par où commencer : `app/main.js` choisit entre la démonstration (`demo-host.js`, hors de Grist) et Grist (`grist-host.js`), qui montent tous deux `shell.js`.

| Dossier ou fichier | Rôle |
|---|---|
| `index.html` | la page, sa politique de sécurité et sa carte d'importation (générée par `outils/versionner.mjs`) |
| `app/main.js`, `app/chrome.js`, `app/menu.js`, `app/settings.js`, `app/texts.js` | l'entrée, l'en-tête, le menu, les réglages, les textes FR et EN |
| `app/shell.js`, `app/history.js`, `app/notice.js` | le cadre commun : barre, calendrier du kit, bulles, Annuler / Rétablir, avis |
| `app/bar/` | la barre unique : période, vues et « Affichage », raccourcis, fuseau |
| `app/bubble/` | les bulles : fiche d'un événement, création d'un événement |
| `app/side/` | le volet de gauche : mini-mois, agendas, période, attributs, filtres |
| `app/grist/` | tout ce qui parle à Grist : lecture (`model.js`, `source.js`), lignes du module (`entries.js`), rôles (`mapping.js`), écritures (`port.js`) |
| `app/columns-window.js`, `app/attribute-window.js`, `app/attribute-host.js` | les fenêtres « Table et colonnes » et « Nouvel attribut » |
| `css/` | les styles de l'app (les jetons viennent du kit) |
| `kit/` | le kit commun, dont le module du calendrier (`kit/js/calendrier/`) : jamais modifié ici |
| `test/`, `test/navigateur/`, `test/grist/` | les essais sous Node, dans Chromium, et dans un vrai Grist (labo de GFS) |

## Essayer

```
node --test "test/*.test.mjs"            # essais unitaires
node --test "test/navigateur/*.test.mjs" # essais dans Chromium
node outils/versionner.mjs               # après tout changement de JS ou de CSS (carte d'importation, ?v=, empreinte)
```

## Sécurité

Voir [`SECURITY.md`](SECURITY.md). La page n'appelle que son propre site et le script d'API de Grist ; sa politique de sécurité ferme le reste
(règles S1 à S9 de GFS : `GFS-ETAT.md`).

## Licence

GNU GPL 3.0 (voir `LICENSE`).
