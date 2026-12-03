# Études des idées qui sortent de Calendrier+ (02/12/2026)

Antoine a demandé toutes les idées de `docs/idees.md` « dans l'ordre le plus cohérent ». Ce qui se fait dans Calendrier+ seul est fait (0.10.0 à 0.15.0). Restent ici les idées qui demandent une autre app ou un service hors du widget : pour chacune, ce qui est possible, ce qui bloque, ce qu'il faudrait mesurer, et le premier palier proposé. Antoine a ensuite donné son feu vert pour tout (« tu peux lancer toutes les idées évoquées ce matin ») et choisi les liens directs, sans relais.

## Ce qui borne toutes ces idées

- **Le widget ne tourne que quand la page Grist est ouverte.** Rien de ce qu'il fait ne peut « servir » un agenda en continu ni déclencher quoi que ce soit page fermée.
- **GitHub Pages ne sert que des fichiers fixes** : ni serveur, ni secret, ni URL de rappel OAuth avec un code côté serveur.
- **La politique de sécurité de la page** (`index.html`) n'ouvre `connect-src` qu'aux hôtes des agendas courants (0.14.0), déclarés dans `GFS-ETAT.md` : jamais `https:` en entier.
- **Avec la donnée de Grist, jamais à sa place** : la source de vérité reste la table ; un autre agenda en est une copie ou un reflet.

## 1. Lien avec Automation+ : déplacer automatiquement (idées 02/12-2 et 02/12-3)

- **Fait ici** : le geste « Reporter » dans la fiche (0.10.0). Calendrier+ montre aussi en direct ce qu'une automatisation écrit (Grist prévient le widget ; pour une table superposée, relecture toutes les 20 secondes).
- **Demande à Automation+, par GFS** (ligne dans « Demandes à GFS » de `GFS-ETAT.md`) : une règle « reporter » qui, à une date ou sur une condition (statut « En retard », case « Reporter » cochée…), écrit Début et Fin d'une ligne en **gardant l'heure et la durée**, comme le fait la fiche. Le calcul est déjà écrit et testé ici (`app/bubble/postpone.js`, pur) : Automation+ peut le reprendre tel quel, ou GFS le monter dans le kit pour que les deux apps partagent le même.
- **Rien à coder dans Calendrier+.**

## 2. Import et export en direct, Google Agenda, Outlook et les autres (idées 02/12-6 et 16/11-2)

**Choix d'Antoine du 02/12** : pas de relais ; liens directs seulement, relus à l'ouverture du widget ; un webhook pour l'export si c'est possible.

- **Import en direct : fait (0.14.0).** « Superposer… › Agendas en lien… » : jusqu'à cinq liens .ics (Google, Outlook et Microsoft 365, iCloud en `webcal://`, Proton), lus par `fetch` à chaque ouverture du widget et au retour sur la page après un quart d'heure, affichés par-dessus en lecture seule, répétitions comprises. La politique de la page (`connect-src`) ne s'ouvre qu'à ces six hôtes ; un autre hôte (un Nextcloud, par exemple) est refusé et le widget le dit.
- **La limite qui reste : le CORS.** Le navigateur ne laisse une page lire un lien d'un autre site que si ce site le permet (en-tête `Access-Control-Allow-Origin`). Google, Outlook et iCloud ne l'envoient sans doute pas pour leurs liens .ics. Ça ne se mesure pas depuis le labo (ces hôtes sont injoignables d'ici) : il faut un vrai lien, essayé dans le widget publié. Quand un lien est refusé, le widget dit « bloqué » sans rien casser.
- **Le repli : fait (0.15.0).** Dans la même fenêtre, « Importer un fichier .ics… » ajoute les événements d'un fichier téléchargé comme lignes de la table, en une seule action, sans doubler ceux qui y sont déjà (même titre, même début), avec Annuler et Rétablir.
- **Export en direct par webhook : pas possible sans service.** Grist sait envoyer un webhook (Paramètres du document › Webhooks) : un POST de JSON avec les lignes changées, vers une adresse. Aucun agenda ne sait recevoir ce JSON. Google Calendar et Microsoft Graph demandent un jeton OAuth qui expire au bout d'une heure, et CalDAV (Nextcloud, iCloud) demande un PUT au format .ics. Il faudrait donc un récepteur entre les deux, c'est-à-dire un relais, que le choix du 02/12 exclut. Automation+ est un widget lui aussi : il ne tourne que page ouverte, comme Calendrier+.
- **Ce qui reste possible pour l'export** : le fichier .ics (fait, 0.10.0), à réimporter dans l'agenda ; ou, si Antoine le veut un jour, une connexion Google ou Microsoft dans le widget (OAuth sans secret, une app à déclarer chez chacun), qui écrirait dans l'agenda à chaque ouverture du widget. C'est l'option écartée le 02/12, à rouvrir seulement sur sa demande.

## 3. Page de réservation type Cal.com (idée 16/11-1)

- **Ce qu'il faut** : une page publique (hors Grist) qui montre les créneaux libres, puis un formulaire (nom, e-mail, notes, invités) qui écrit une ligne dans la table.
- **Les créneaux libres** se calculent depuis la table (les événements déjà posés) : c'est une lecture publique de la table, que Grist ne donne qu'avec un document ou une vue partagés publiquement, ou par un service avec une clé.
- **Le formulaire** relève de Form+ (formulaire public qui écrit dans Grist). La part de Calendrier+ serait le choix du créneau : un composant « créneaux libres » que Form+ monterait, donc dans le kit (demande à GFS).
- **Fait le 02/12** : la demande est écrite pour Form+, par GFS (« Demandes à GFS » de `GFS-ETAT.md`). Rien dans Calendrier+ avant sa réponse.
- **Mesuré le 03/12, sans serveur** (retour 6 du porteur : « un lien public type formulaire, basé sur Form+, pour réserver des créneaux sur nos disponibilités réelles ») : un formulaire natif de Grist propose, pour une question Référence, **les seules lignes dont le libellé n'est pas vide** (lu dans `DocApi` de Grist 1.7.19, puis mesuré : `test/grist/essai-creneaux-form.cjs`). D'où un montage tout dans Grist :
  1. une table **Créneaux** (Début, Fin) : les plages ouvertes à la réservation ;
  2. une colonne à formule **Pris** : `bool(Reservations.lookupOne(Creneau=$id)) or any(e.Debut < $Fin and e.Fin > $Debut for e in Agenda.all)` (réservé, ou couvert par un événement de l'agenda : nos disponibilités réelles) ;
  3. une colonne à formule **Libellé** : `"" if $Pris else $Debut.strftime("%d/%m %H:%M")`, colonne affichée de la Référence ;
  4. une table **Réservations** (Nom, E-mail, Créneau en Référence vers Créneaux), et son formulaire publié par Grist (lien public).
  Mesuré : sur trois créneaux, l'un chevauché par une réunion, l'autre déjà réservé, le formulaire n'en propose qu'un ; une réservation le retire du formulaire suivant. **Pas encore mesuré** : l'ouverture par le lien public sans compte (le labo force la connexion) ; deux personnes qui réservent le même créneau dans la même minute (Grist ne l'empêche pas : une règle d'accès ou Automation+ peut refuser la seconde).
- **Part de chacun** : Form+ habille ce formulaire (son lien public, sa page) et peut proposer le champ « créneau » ; Calendrier+ pourrait proposer, au clic, de créer Créneaux et Réservations (deux tables : carte de décision avant), puis montrer les réservations comme un agenda superposé, ce qu'il sait déjà faire.

## 4. SSO (idée 16/11-3)

- **Dans Grist, le widget hérite déjà de la session** : la personne est connectée à Grist (ProConnect à la DINUM), et le widget agit avec ses droits par l'API des widgets. Aucun SSO n'est nécessaire pour lire ou écrire la table.
- **Un SSO propre au widget** n'a de sens que pour joindre un service tiers (lire un agenda Google : voir 2). Il demande OAuth en PKCE depuis Pages, `connect-src` ouvert, et une fenêtre de connexion que le cadre de Grist laisse ouvrir : à mesurer dans le labo avec un compte de test.
- **Conclusion du 02/12** : rien à construire. Les liens .ics se lisent sans connexion, et la connexion Google ou Microsoft a été écartée avec le relais.

## Où en est chaque idée (02/12, fin de journée)

1. Agendas en lien, relus à l'ouverture : fait (0.14.0). Reste à essayer un vrai lien Google, Outlook ou iCloud dans le widget publié (CORS).
2. Importer un fichier .ics : fait (0.15.0).
3. Export : fichier .ics (fait) ; en direct, impossible sans service (voir 2).
4. Automation+ et Form+ : demandes écrites (`GFS-ETAT.md`).
5. SSO : rien à construire.

## 5. Notifications (point 10 du porteur, 03/12)

- **Demande** : un module de notifications ; par défaut dans le widget, et, si la personne l'accepte, des notifications du navigateur (« push ») ; un type de notification lisible aussi par GFS : Calendrier+ ne montre que les siennes, GFS montre celles de toutes les apps, avec un filtre.
- **Ce que permet un widget** : l'API `Notification` du navigateur marche dans le cadre du widget **seulement page ouverte** (pas de service en tâche de fond sans serveur ni service worker sur notre site, et le cadre de Grist peut refuser la permission : à mesurer). Un vrai « push » page fermée demande un serveur : exclu par le choix du porteur du 02/12 (pas de relais).
- **Proposition** : (1) un format commun `{ app, id, titre, texte, quand, lien, gravite }`, défini par GFS dans le kit (un module « notifications » que chaque app monte, comme l'ambiance) ; (2) dans Calendrier+, une cloche dans la barre : « dans 15 min : Point équipe », les rappels du jour, au geste « Me prévenir » d'un événement ; (3) la case « Notifications du navigateur » demande la permission au seul clic ; (4) dans GFS, la même file, toutes apps confondues, filtrable. Rien n'est codé avant le cadrage de GFS (demande dans `GFS-ETAT.md`) et le choix du porteur.

## 6. Agendas personnels, d'Espace et partagés, dans GFS (porteur, 03/12)

Ce que le porteur veut (03/12, 11 h 04 et 11 h 05) : pas d'agenda de Groupe (les groupes servent aux permissions) ; des agendas **personnels** ou **d'Espace**, un agenda d'Espace prenant tout seul les
permissions de l'Espace ; un agenda se crée depuis Calendrier+ (« Personnel » ou « Espace ») **ou depuis l'explorateur de GFS**, dans un Espace (à sa racine, par exemple) ; dans GFS seulement, un agenda
**se partage** avec trois droits, **lecture, écriture, admin**, et seul l'admin partage ; le partage vise une **personne** (l'agenda arrive dans « Agendas partagés »), un **groupe** (les groupes de GFS)
ou un **Espace** (l'agenda devient un agenda de cet Espace). Le porteur est seul à tester : on peut revoir les colonnes, rester simple et avancer par petits pas (03/12, 11 h 06).

Ce qui existe : Calendrier+ lit une table de la personne (zone de données, contrats de GFS 11.1 point 2 : GFS n'y pose aucune règle). GFS a ses Espaces (`GFS_Espaces` : responsables, membres), ses
groupes (`GFS_Groupes`), sa fenêtre « Partager » (personne, groupe ou catégorie, un droit, une date de fin) et ses règles par étiquette sur les tables **d'app** déclarées en `classes` (11.2 : `reserve`
et `derivee`), encore « forme d'exemple, noms à fixer » (11.2, point 1).

**La proposition, la plus simple qui tienne** : dans GFS, un agenda devient **un fichier de Calendrier+**, et ses événements suivent l'agenda.

1. **Deux tables de l'app** (préfixe `Calendrier_`), créées au premier « Nouvel agenda » avec l'accord de la personne :
   - `Calendrier_Agendas`, la table de fichiers (`fichiers` du manifeste, contrats 2.4) : `Nom`, `Type` (`agenda`), `Dossier`, `Couleur`, plus l'étiquette de 11.2 (`Visibilite`, `Personnes`, `Auteur`,
     `Espace`) ; classe `reserve` ;
   - `Calendrier_Evenements` : les colonnes de la table Événements d'aujourd'hui (Titre, Début, Fin, Catégorie, Lieu, Personne, Description) plus `Agenda` (Référence vers `Calendrier_Agendas`) ; classe
     `derivee` (`de` : `Calendrier_Agendas`, `lien` : `Agenda`). Un événement suit son agenda : qui ne voit pas l'agenda ne voit pas ses événements, et c'est Grist qui l'impose.
2. **Créer** : dans Calendrier+, « Nouvel agenda… » demande un nom et « Personnel » ou un Espace (ceux de la personne) ; dans l'explorateur de GFS, « Nouveau › Agenda » dans un Espace pose la même
   ligne avec `Espace` rempli. Un agenda personnel : `Visibilite` vide (privé : l'auteur). Un agenda d'Espace : `Visibilite` = `espace`.
3. **Partager** (GFS seulement) : la fenêtre « Partager » de GFS, sur le fichier de l'agenda : lecture, écriture ou admin ; seul l'admin partage. Une personne ou un groupe : `nommees`, l'agenda arrive
   chez elle dans « Agendas partagés ». Un Espace : l'agenda devient un agenda de cet Espace.
4. **Le volet de gauche, dans GFS** : « Mes agendas », « Agendas partagés », « Agendas d'espace » avec, dessous, les Espaces où la personne a accès et qui ont un agenda ; chaque agenda a sa case et sa
   couleur, comme aujourd'hui. Hors de GFS, rien ne change : une table au choix, ses superpositions et ses agendas en lien.
5. **Droits dans l'app** : lecture : rien ne se déplace ni ne se crée (grisé, avec la raison) ; écriture : tout ; admin : en plus, « Partager… » et renommer. L'app ne fait que lire le droit que GFS lui
   dit ; c'est Grist qui refuse vraiment.

Ce que cela demande à GFS (dans la demande groupée de `GFS-ETAT.md`) : déclarer les deux tables et leurs `classes` ; un droit **admin** par fichier (s'il n'existe pas) et la règle « seul l'admin
partage » ; « Nouveau › Agenda » dans l'explorateur ; dire à l'app, dans son contexte, les Espaces de la personne et son droit sur chaque agenda ; fixer les noms de l'étiquette (11.2, point 1). Ce que
cela demande à Calendrier+, une fois GFS d'accord : les deux tables, « Nouvel agenda », le volet en trois groupes, le grisé selon le droit. Rien n'est codé avant la réponse de GFS.
