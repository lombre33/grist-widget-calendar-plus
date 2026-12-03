# Calendrier+ : plan de développement (proposition du 02/11/2026)

Statut : **proposition**, à valider par Antoine avant tout code (règle du projet : une décision qui sort du cahier passe par une carte de décision). Ce plan tient lieu de cahier des charges en attendant ; une fois validé, il devient `docs/cahier-des-charges.md`.

## 1. Ce que c'est

Un widget Grist de calendrier, de la suite Grist Factory (GFS), qui marche **seul** sur n'importe quelle table et que **Tuesday intègre** comme sa vue Calendrier. Il corrige les trois défauts du calendrier officiel signalés par les francophones (forum, fil 3215) :

1. la semaine commence le **lundi** ;
2. il s'ouvre sur **aujourd'hui** (pas sur la date du premier enregistrement) ;
3. il affiche les **numéros de semaine** (ISO 8601).

Il travaille **avec** la donnée de Grist : il ne crée aucune table, n'écrit jamais une colonne qu'on ne lui a pas reliée, ne calcule rien qui doive rester dans Grist.

Références : Tuesday `docs/cahier-des-charges.md` 6.3 et `docs/integration-suite.md` 1 ; écran cible : onglet Calendrier de `maquettes/index.html` de Tuesday ; règles : `CLAUDE.md` de ce dépôt.

> **Mise à jour du 04/11 (consigne 012 de GFS).** Le dossier `calendrier/` décrit ci-dessous est désormais celui du kit (`kit/js/calendrier/`, version 0.8.0, commit `336baf4`) : ce dépôt ne garde que l'hôte (`app/`, `css/`, `index.html`). Pour changer le module : une demande dans « Demandes à GFS ».

## 2. Architecture : un noyau qui ne connaît pas Grist

Une seule règle structure tout : **le module de calendrier ne parle jamais à Grist**. L'hôte (l'app Calendrier+ seule, ou Tuesday) lui donne des lignes et écrit dans Grist à sa place.

```
calendrier/              le module (ce qui ira dans le kit, voie A) : n'importe que kit/
  noyau/                 logique pure, sans DOM, testée sous Node
    dates.js             jours civils, lundi, numéros ISO, grille mois/semaine, fuseaux sans effet
    evenements.js        lignes normalisées -> événements ; sans date, début seul, fin seule
    placement.js         barres multi-jours par ligne de semaine, « +n », ordre stable
    deplacement.js       déplacer un jour : l'écart Début -> Fin est conservé
    horaire.js           blocs horaires d'un jour : colonnes des blocs qui se chevauchent, pas de 15 min, déplacement d'heure
  vue/                   DOM par `h()` du kit (jamais d'HTML interprété), glisser-déposer, clavier
  index.js               la porte d'entrée (section 3) : creerCalendrier(rappels) -> { element, definir, aller, aujourdhui, detruire }
  lien-kit.js            le seul fichier qui importe le kit (GFS n'y réécrit que ces chemins au déplacement)
app/                     l'hôte autonome : adaptateur Grist, correspondance de colonnes, GfsLink
index.html, gfs.json     la page publiée sur GitHub Pages, le manifeste de GFS
test/                    node --test (noyau, normalisation, adaptateur) ; navigateur/ (Playwright)
```

Le dossier `calendrier/` n'importe **rien** hors de `kit/` : il se déplace tel quel dans le kit si GFS choisit la voie A, et reste dans l'app si c'est la voie B. Le choix (question 11 de Tuesday) ne change donc pas le code.

## 3. Le contrat du module (réponse au fil Tuesday)

**Porte d'entrée unique** (accordée avec le fil Tuesday le 03/11, consigne 006 de GFS, point 4) :

```js
import { creerCalendrier } from './calendrier/index.js';   // dans le kit : js/calendrier/index.js
const calendrier = creerCalendrier({ onOuvrir, onDeplacer, onAjouter, onEtat });
conteneur.append(calendrier.element);                       // le module rend son élément, l'hôte le pose
calendrier.definir({ lignes, options });                    // peut être rappelé à chaque changement de données
```

`creerCalendrier(rappels)` rend `{ element, definir({ lignes, options }), aller(jour), aujourdhui(), detruire() }`. Le module ne touche ni `document.body` ni `window` : tout vit dans `element`. Sa feuille est `css/calendrier.css` (liée par l'hôte, après `tokens.css`).

Entrée : `definir({ lignes, options })`.

```
ligne = { id, titre, debut, fin, avecHeure, statut, couleur, responsables, modifiable }
```

- `debut` / `fin` : texte `AAAA-MM-JJ` (jour sans heure, **cas par défaut**) ou `AAAA-MM-JJTHH:mm` (si `avecHeure`). Le **module ignore les fuseaux** : l'hôte convertit les secondes de Grist (Date UTC, DateTime avec fuseau de la colonne) en jours civils. Une seule fonction le fait, testée avec les décalages d'été et d'hiver.
- **`fin` inclusive** pour un jour sans heure (une tâche du 3 au 5 couvre trois jours), comme l'échéance de Tuesday.
- Début seul ou fin seule : un événement d'un jour. Ni l'un ni l'autre : plateau « Sans date ».
- `couleur` : `{ fond, texte }` tels que Grist les donne (ce sont des données, pas des couleurs écrites dans le code) ; absente, un jeton du kit.
- `modifiable: false` sur une ligne ou `lectureSeule` en option : glisser grisé, avec la raison dite en infobulle.
- `options` : `debutSemaine` (1 = lundi, par défaut), `vue` (`mois` | `semaine`), `jourCourant`, `langue`, `maintenant` (une horloge injectée : c'est ce qui rend « s'ouvre sur aujourd'hui » testable).

Sortie (les rappels donnés à `creerCalendrier`, l'hôte répond) :

- `onOuvrir(id)` : clic sur un événement.
- `onDeplacer({ id, debut, fin })` : renvoie une promesse ; si l'hôte la refuse, l'événement **revient à sa place** (le module ne garde aucun état faux). **Annuler / Rétablir est à l'hôte** (Tuesday a le sien ; seul, Calendrier+ branche celui de Grist par `UpdateRecord`).
- `onAjouter({ debut, titre })` : clic sur un jour vide, ou bouton « + Tâche ». **Saisie rapide (choix d'Antoine, 04/11)** : le module ouvre sur place un champ de titre dans le jour (ou à l'heure cliquée dans les vues Semaine et Jour) ; Entrée envoie `{ debut, titre }`, Échap annule, un titre vide n'envoie rien. L'hôte crée la ligne et rend une promesse ; refusée, le champ revient avec le titre gardé.
- `onEtat({ vue, jourCourant })` : pour que l'hôte retienne la vue par `GfsLink.storageSet` (jamais écrit dans les réglages de la vue sans geste).

Deux ajouts à proposer au fil Tuesday par rapport à leur brouillon : `avecHeure` et `modifiable`, et la promesse de retour sur `onDeplacer`.

## 4. Périmètre par paliers

**V1 : « Voir ce qui tombe quand » (Tuesday en a besoin)**
- Mois, Semaine et **Jour**, lundi, aujourd'hui, numéros de semaine, navigation et « Aujourd'hui ».
- **Heures (choix d'Antoine, 04/11)** : les lignes avec heure (`AAAA-MM-JJTHH:mm`, colonne DateTime) s'affichent en blocs horaires dans les vues Semaine et Jour, au-dessus d'une bande « Toute la journée » pour les jours entiers ; les blocs qui se chevauchent se partagent la largeur ; glisser un bloc change le jour et l'heure (pas de 15 minutes, durée conservée) ; dans le mois, l'heure précède le titre.
- Événements d'un jour et multi-jours (barres), « +n » avec liste du jour.
- Glisser un événement sur un autre jour (écart conservé) ; plateau « Sans date » et dépôt sur un jour.
- « + Tâche » et clic sur un jour : demander à l'hôte d'ajouter.
- Clair / sombre, français / anglais ensemble, 700 × 400, clavier complet, grisé jamais masqué.
- App autonome : choix de la table par la liste avec recherche de la charte, correspondance de colonnes (Titre, Début, Fin, Couleur, Personne ; obligatoires signalés, colonnes reconnues déjà choisies, conséquences dites en une phrase), écritures Début/Fin seulement.
- `gfs.json`, `GfsLink` (langue, zone de la barre, stockage), page publiée sur Pages.

**V1.1** : étirer une barre ou un bloc par ses bords (changer Fin ou Début) ; filtre par personne ; recherche.

**V2** : plusieurs sources superposées (deux tables, une couleur chacune : le « calendrier d'équipe » de Monday) ; export `.ics` (extension GFS, donc chargée au premier usage) ; récurrence en lecture seule (l'écriture reste à Grist).

**Hors périmètre** : créer des tables, formulaires, automatisations, rappels automatiques (Form+, Automation+). Le 02/12/2026, Antoine a demandé toutes les idées de `docs/idees.md` : les tâches de la description, « Reporter » (le geste, pas le rappel automatique) et l'export `.ics` sont faits dans l'app (0.10.0) ; la superposition d'autres tables (V2) est faite en lecture seule (0.13.0) ; les études des idées qui demandent un service hors du widget sont dans `docs/etudes-idees.md` ; le reste suit `docs/idees.md`.

## 5. Tests (dès la première ligne de code)

- **Noyau sous Node** (`node --test`), exhaustif, chaque correction avec son test qui échoue sur l'ancien code : semaine au lundi et au dimanche ; numéros ISO aux bornes (S53, 29-31 décembre en S1, 1er-3 janvier en S52/53) ; années bissextiles ; mois de 28 à 31 jours, grilles de 4, 5 et 6 semaines ; changements d'heure (aucune dérive d'un jour) ; barres qui traversent les semaines ; « +n » ; déplacement qui conserve l'écart, y compris sur fin de mois ; lignes sans date, début seul, fin seule, fin avant début (refusée, jamais « réparée » en silence) ; `maintenant` injecté.
- **Hygiène** automatique (celle du kit) : ni `console.log`, ni couleur ou `z-index` en dur, ni `window.onmessage =`, ni fichier de plus de 600 lignes, ni fonction de plus de 80, complexité 15 au plus.
- **Navigateur** (Playwright, comme le kit) : rendu 700 × 400 clair et sombre, glisser-déposer, clavier.
- **Dans un vrai Grist** (labo de GFS), jamais contre un faux Grist écrit ici : ce que Grist envoie pour Date et DateTime, les couleurs des choix, le curseur, les lignes ajoutées. L'adaptateur est un fichier mince, vérifié là ; je demanderai au fil GFS comment lancer le labo.

## 6. Ordre des lots

1. **Socle** : `CLAUDE.md`, `LICENSE`, `.nojekyll`, `kit/` en sous-module (v0.2.0), `package.json` (`GPL-3.0-only`, scripts de test), hygiène, workflow Pages. *(fait : `LICENSE`, `.nojekyll`, ce plan)*
2. **Noyau + tests** : `dates`, `evenements`, `placement`, `deplacement` *(fait, 79913e1)* ; `horaire` (blocs horaires, déplacement d'heure) avec ses essais *(fait)*.
3. **Vue mois** sur données de démonstration (page sans Grist), charte, clair/sombre, fr/en.
4. **Premier module prêt pour le kit, tôt** (choix d'Antoine du 04/11 : « module du kit tout de suite », pas de sous-cadre) : dès que la vue mois tient (lot 3) avec la porte d'entrée de la section 3, `GFS-ETAT.md` dit « module prêt » (commit, dossier `calendrier/`, `css/calendrier.css`, essais) ; GFS le déplace dans le kit (`js/calendrier/index.js`) et Tuesday l'affiche dans sa vue Calendrier, même en POC. Les vues semaine et jour, le glisser et le reste arrivent ensuite par versions du kit.
5. **Vues semaine et jour** (blocs horaires, bande « Toute la journée »), « +n », clavier *(fait, avec le glisser du lot 6 ; reste le clavier complet dans la grille)*.
6. **Glisser-déposer** et plateau « Sans date ».
7. **App autonome** : adaptateur Grist, correspondance de colonnes, écritures, lecture seule.
8. **GFS** : `gfs.json`, `GfsLink`, `GFS-ETAT.md`, mesure dans un vrai Grist.
9. **Tuesday** : module monté dans la vue Calendrier de Tuesday (voie A ou B selon la réponse de GFS).

Chaque lot : une passe de tests ciblée, push sur `main`, `?v=` monté, run Pages vert et changement vu en ligne.

## 7. Questions ouvertes et défauts pris

| # | Question | Défaut pris |
|---|---|---|
| 1 | Nom | Calendrier+ / Calendar+, id GFS `calendrier`, clés de réglages préfixées `cal_` |
| 2 | Heures en V1 | **Oui (carte d'Antoine, 04/11)** : vue Jour et blocs horaires dès la V1 ; pas de 15 minutes ; fuseau : l'hôte convertit, le module ne voit que des heures locales |
| 3 | Voie A ou B pour Tuesday | **A, module du kit, tout de suite** (GFS, 03/11 ; Antoine, 04/11) : pas de sous-cadre ni de page `?embarque=1` |
| 4 | Correspondance de colonnes | La fenêtre de la charte, la même que Tuesday ; réglages écrits seulement par un geste (rappel « Enregistrer ») |
| 5 | Fin inclusive | Oui |
| 6 | Ajout depuis un jour vide | **Saisie rapide du titre** sur place (carte d'Antoine, 04/11) ; la fiche complète reste chez l'hôte (clic sur l'événement créé) |

## 8. Mise en œuvre de la maquette v4 (1er décembre 2026)

Antoine a validé la maquette v4.1 (`docs/maquette-unifiee/`, « incroyable ») et donné le feu vert. Deux cartes de décision du même jour cadrent la suite : la fiche d'un événement est **la bulle** ; pour faire évoluer le module du kit, **le fil Calendar+ code et teste les changements sur une copie du kit et les remet à GFS en correctifs prêts** (`git format-patch`, commités dans `docs/demandes-gfs/` et cités dans « Demandes à GFS ») ; GFS reste seul à pousser dans le kit, et Calendar+ ne monte la nouvelle version qu'une fois le kit publié.

Par lots, l'hôte d'abord (visible tout de suite sur Pages), le module ensuite (visible quand GFS a publié) :

| Lot | Où | Contenu |
|---|---|---|
| A | hôte | **La colonne de gauche** : mini-mois (clic = aller au jour), l'agenda relié et son menu (Colonnes reliées), **une rubrique par attribut** (colonne Choix, Choix multiple, Référence ou Oui / non de la table ; reconnues seules, la liste enregistrée `cal_attributes` au seul geste les remplace), « À venir seulement », recherche, « Effacer les filtres ». Repliable (☰), fermée par défaut sous 900 px. Les filtres s'appliquent aux lignes avant `definir`. |
| A2 | hôte | La roue en petit menu (Tables et colonnes, langue et thème grisés dans GFS, crédits) ; « Ajouter un attribut » (`AddColumn` sur un geste, rôle propriétaire ou éditeur de structure, avec Annuler) ; masquer ou retirer une rubrique. |
| B | module (correctifs à GFS) | Contrat additif : `options.barre: false` et l'état complet dans `onEtat` (titre de la période) pour que l'hôte dessine **la barre unique** ; `onOuvrir(id, { ancre })` pour la bulle ; `options.saisie: 'hote'` et `onCreer({ debut, fin, ancre })` pour la bulle de création ; grille des heures v4 (demi-heures, ligne de l'heure, journée réglable, week-ends), étirer un bloc (V1.1). |
| C | hôte | La barre unique (Aujourd'hui, ‹ ›, période, recherche, Annuler / Rétablir, Heures / Événements, menu des vues, roue, logo), la fiche en bulle, la bulle de création. |
| D | module puis hôte | Vues Année et Liste, mode « Événements » (cartes de l'agenda PUI). |
| E | hôte | Plusieurs agendas (V2 : plusieurs tables, une couleur chacune) ; le partage attend la réponse sur les tables Agendas et Partages (le widget n'en crée pas). |

Chaque lot : essais unitaires d'abord, passe ciblée avant le push, mesure dans un vrai Grist 1.7.19 pour ce qui dépend de ce que Grist envoie.

État : **lot A fait le 1er décembre 2026** (`e46aa34`, version 0.3.0). Le menu de l'agenda relié ouvre la fenêtre « Table et colonnes ». Les rubriques se reconnaissent seules ; la liste `cal_attributes` est lue mais rien ne l'écrit encore (lot A2). À 700 × 400, la barre du module tient sur une ligne en vue Mois grâce à un resserrement posé par l'hôte ; en vues Semaine et Jour elle passait déjà sur deux lignes en français, ce que règle la barre de l'hôte (lots B et C).

État : **lot A2 fait le 1er décembre 2026** (`d7adc34`, version 0.4.0). La roue est un petit menu ; la langue y est grisée dans GFS, le thème reste au choix de la personne (comme avant). « Nouvel attribut » montre les huit sortes de la maquette : Tag et Oui / non se créent ; Action, Indicateur, Lien, Date, Texte et Personne restent grisées avec leur raison jusqu'à la fiche (lot C), la table de réponses et l'annuaire de GFS. « Annuler » ne retire la colonne que si elle est restée vide. Une fois une rubrique retirée, la liste `cal_attributes` est enregistrée : une colonne ajoutée ensuite directement dans Grist ne devient plus une rubrique d'elle-même (celles créées par « Ajouter un attribut » s'y ajoutent).

État : **lot B, premier correctif remis à GFS le 1er décembre 2026** (`1415666`, `docs/demandes-gfs/0001-*.patch` sur le kit 0.32.0) : la barre de l'hôte (`barre: false`, `etat()`, `naviguer`, `changerVue`, `basculerPlateau`, `onEtat` complet), l'ancre de `onOuvrir`, la création par l'hôte (`saisie: 'hote'`, `onCreer`, case marquée ou bloc fantôme). Le lot C s'écrit contre une copie du kit qui le contient et garde la barre du module tant que le kit publié ne l'a pas (l'hôte regarde si `etat()` existe). Restent pour le module : la grille des heures v4 et étirer un bloc, puis les vues Année et Liste (lot D).

État : **lot B fait** : les correctifs 0001 et 0002 sont dans le kit 0.34.0 (consigne 021 de GFS), monté le 1er décembre 2026 (`8f4fa9e`). **Lot C fait le 1er décembre 2026** (`8dcda49`, version 0.5.0) : la barre unique, le menu des vues et ses choix d'affichage (clé `cal_display`), les raccourcis, la fiche en bulle, la bulle de création, Annuler / Rétablir pour créer, déplacer et étirer. Choix d'application pris en route, sans changer la maquette : « Sans date » reste dans la barre (icône et nombre, la barre du module l'offrait) ; plus le cadre est étroit, plus la période passe avant le reste (Heures | Événements part sous 1340 px, la recherche sous 1150 px, reprise par le volet, le nom de la table sous 1020 px ; en panneau, le second mois s'abrège) ; un retour (Annuler, Rétablir) ne touche jamais une ligne changée depuis dans Grist. Mesuré dans Grist 1.7.19 (13 essais sur 13). Restent pour le module (correctif 0003, lot D) : les vues Année et Liste, le mode Événements, l'en-tête de semaine v4 (grands numéros) et l'étiquette de la première heure, coupée en haut de la grille.

État : **lot D, correctif 0003 remis à GFS le 1er décembre 2026** (`docs/demandes-gfs/0003-*.patch` sur le kit 0.34.0) : les vues Année et Liste, le mode « Événements » (cartes, onglets sous 900 px), `categorie`, `lieu`, `fuseau`, `etat().vues`, l'en-tête des jours v4 et la première heure écrite. Choix pris en route, dans la maquette : le numéro de semaine passe dans le titre de la barre de l'hôte (le coin de l'en-tête dit le fuseau) ; une carte se glisse sur un autre jour ; un jour de l'Année et une colonne de cartes reçoivent une puce « Sans date » ; l'en-tête d'un mois de l'Année compte les événements distincts ; la Liste groupe par Date ou par Catégorie (Organisateur et les deux colonnes de la maquette restent en V2) et s'allonge par « Afficher la suite » (40 de plus). L'hôte s'écrit contre une copie du kit qui le contient et ne propose que les vues de `etat().vues`, pour tourner sur la 0.34.0 d'ici la publication.

État : **lot D, côté hôte, fait le 1er décembre 2026** (version 0.6.0) : le menu des vues ouvre les vues que le module dit savoir dessiner (`etat().vues`), Heures | Événements et « Grille des heures » sont un seul choix (`hours` dans `cal_display`, l'option `modeSemaine` du module), la fenêtre des colonnes appelle « Catégorie » la colonne des couleurs (son texte va sur les cartes et dans la Liste) et ajoute le rôle Lieu (`place` : texte, choix ou référence, lu seulement ; aussi dans la fiche en bulle), le coin de l'en-tête des jours dit le fuseau de la colonne Début (« UTC+1 », celui du navigateur pour une colonne Date), la Liste a pour titre « À partir du 23 novembre » (l'année quand ce n'est pas celle d'aujourd'hui), et le cadre qui devient étroit passe du Mois ou de l'Année à la Liste. Sur le kit 0.34.0 publié, Année, Liste et Événements restent grisés avec leur raison. Mesuré dans Grist 1.7.19 avec le kit corrigé (14 essais sur 14). À faire quand GFS publie le correctif 0003 : monter le kit, relancer `outils/versionner.mjs` (la carte d'importation suit le kit monté), les essais et le labo.

État : **auto-audit de la V1 fait le 1er décembre 2026** (versions 0.6.1 à 0.6.3, [`docs/audit-v1.md`](audit-v1.md)) : sécurité, UI/UX et accessibilité, fonctions présentes et manquantes, puis gwaudit (81/100 sur le kit publié, 84 « conforme » avec les correctifs 0003 à 0005, 95 pour l'app seule). Deux correctifs de plus remis à GFS : 0004 (la grille du module sans faux tableau, les onglets des jours au clavier) et 0005 (le titre des fenêtres du kit en `h2`, touche toutes les apps).

État : **kit 0.37.0 monté le 1er décembre 2026** (`8d86adf`, version 0.7.0, consigne 002 de GFS) : les correctifs 0003 à 0005 sont publiés ; l'Année, la Liste et « Événements » s'ouvrent dans le menu des vues. Labo Grist 14 sur 14.

État : **l'annuaire de GFS pour la colonne Personne, fait le 1er décembre 2026** (version 0.8.0, demande du porteur du soir : « pour les Personnes, si servi dans GFS, ça prend les éléments de l'annuaire »). Dans GFS, la fiche a « Ajouter une personne de l'annuaire » et la bulle de création « Choisir dans l'annuaire… » : la fenêtre est celle de GFS (`GfsLink.choosePerson`), seul le nom s'écrit dans la colonne Personne (Texte : après une virgule, Choix multiple : un nom de plus, Choix : à la place ; la ligne est relue juste avant), et Annuler le défait. Ailleurs (hors de GFS, sans colonne Personne, Référence, formule) les deux restent grisés avec leur raison. GFS doit inscrire Calendrier+ à son catalogue avec `actions.personnes.choisir` (manifeste proposé : `docs/demandes-gfs/manifeste-calendrier.json`, validé par le validateur de GFS). Décisions du porteur du même soir : la sorte « Personne » de Nouvel attribut sera une **Référence vers la table des personnes de l'annuaire**, à négocier avec GFS (rien n'est codé avant sa réponse) ; la fenêtre « Table et colonnes » propose de **créer la table Événements** quand le document n'a pas de table qui convienne (au clic, avec Annuler).

État : **« Créer la table Événements » fait le 1er décembre 2026** (version 0.9.0, carte du porteur « Proposer la table Événements ») : la fenêtre « Table et colonnes » dit quand aucune table n'a un titre et une date, et propose toujours « Créer la table Événements » (grisé avec sa raison quand la table existe déjà ou sans l'accès complet). Le clic écrit une `AddTable` : la table et sa page, six colonnes de données nommées dans la langue de l'interface (Titre, Début, Fin en Date et heure au fuseau du navigateur, Catégorie en Choix sans choix inventé, Lieu, Personne en Texte), aucune ligne ; la reconnaissance les relie seule et les réglages attendent « Enregistrer ». « Annuler la création » la retire (`RemoveTable`, sa page part avec elle) tant qu'elle n'a aucune ligne. Mesuré dans Grist 1.7.19 (2 essais du labo).

État : **consignes 003 et 004 de GFS faites le 2 décembre 2026** (versions 0.9.1, 0.9.2 et 0.12.0). Calendrier+ est au catalogue de GFS (pastille « Alpha »), la table Événements est approuvée, et l'outil de la fiche n'est plus grisé à tort dans GFS (0.9.1). L'avenant « Personne » est accordé (kit 0.38.0, monté en 0.9.2) : **« Nouvel attribut › Personne »** demande à GFS les annuaires du document à chaque ouverture (un seul est pris, plusieurs se choisissent dans une liste ; aucun, un GFS d'avant ou la déclaration absente : grisée avec sa raison) et crée une Liste de références vers la table de l'annuaire, qui montre la colonne du nom, puis sa colonne d'aide dans un second lot ; la fiche y ajoute la ligne de la personne choisie (la colonne Personne en Référence d'abord, puis les rubriques), sinon son nom en texte ; une personne d'un sous-annuaire n'a pas de ligne, Calendrier+ le dit sans rien écrire. Choix pris en route : la liste des annuaires est une liste déroulante, comme celle des tables (un document en a peu) ; la phrase « Un attribut est une vraie colonne… » passe sous la grille tant qu'aucune sorte n'est choisie, pour que la fenêtre tienne dans 700 × 400 sans défiler. Mesuré dans Grist 1.7.19 (les lots, le nom montré, la colonne d'aide retirée avec la colonne) ; GFS rejoue sa passe avec l'app.

## 9. Modèles de calendrier (3 décembre 2026, 0.30.0)

Demande d'Antoine : « des templates, avec les attributs, pour différents cas d'usage », dans les modèles de GFS, avec et sans données. Choix du porteur : **pas de table par modèle** (« rationaliser le nombre de tables ») ; les réglages d'un agenda dans **une colonne `Settings`** de `Calendrier_Agendas` ; hors de GFS, « Nouvel agenda… » dans « Ajouter un agenda » du volet, pas dans la roue.

- Catalogue : `app/templates/catalog.js` (vierge, agenda d'événements innovation de la maquette PUI, puis `others.js` : agenda simple, congés et absences, salles et matériel, suivi de projet, formations, réunions et instances, plan de communication, permanences). Chaque modèle : les colonnes qu'il ajoute à `Calendrier_Events` (partagées ; un statut propre à un cas a son nom : Status, Approval, Booking, Stage, Editorial), ses champs, son profil d'interface, sa vue d'ouverture, ses exemples (jours comptés depuis le lundi de la semaine en cours).
- Écritures (`app/grist/agenda-templates.js`) : colonnes qui manquent, choix complétés sans rien perdre, `Calendrier_Macros` au besoin, la ligne de l'agenda avec `Settings` ; puis la Référence Macro qui montre le nom ; puis les exemples. Annuler retire tout ce qui est né avec lui et reste vide, et rend leurs choix aux colonnes complétées.
- Palier 2 : un agenda ouvert montre ses champs (`Settings.fields`), son profil (`Settings.ui`, « Simplifier l'affichage › Pour tous » l'écrit), sa vue d'ouverture (`Settings.view`) ; sa couleur est sa catégorie.
- Hors de GFS : la page retient l'agenda (`cal_agenda`), « Fermer l'agenda » dans son menu « … ». Dans GFS : « Nouveau › Depuis un modèle » (`modeles/modeles.json`, généré par `node outils/modeles.mjs`, vignettes prises dans un vrai Grist par `test/grist/essais-modeles.cjs`).
