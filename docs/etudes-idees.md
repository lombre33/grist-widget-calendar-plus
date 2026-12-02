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
