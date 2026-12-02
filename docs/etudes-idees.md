# Études des idées qui sortent de Calendrier+ (02/12/2026)

Antoine a demandé toutes les idées de `docs/idees.md` « dans l'ordre le plus cohérent ». Ce qui se fait dans Calendrier+ seul est fait (0.10.0 à 0.13.0). Restent ici les idées qui demandent une autre app ou un service hors du widget : pour chacune, ce qui est possible, ce qui bloque, ce qu'il faudrait mesurer, et le premier palier proposé. **Rien n'est codé** : chaque premier palier passe par une carte de décision d'Antoine.

## Ce qui borne toutes ces idées

- **Le widget ne tourne que quand la page Grist est ouverte.** Rien de ce qu'il fait ne peut « servir » un agenda en continu ni déclencher quoi que ce soit page fermée.
- **GitHub Pages ne sert que des fichiers fixes** : ni serveur, ni secret, ni URL de rappel OAuth avec un code côté serveur.
- **La politique de sécurité de la page** (`index.html`) dit `connect-src 'self'` : aucun appel vers un autre domaine n'est permis aujourd'hui. L'ouvrir à un domaine (Google, Microsoft) est une décision, pas un détail : c'est une carte d'abord.
- **Avec la donnée de Grist, jamais à sa place** : la source de vérité reste la table ; un autre agenda en est une copie ou un reflet.

## 1. Lien avec Automation+ : déplacer automatiquement (idées 02/12-2 et 02/12-3)

- **Fait ici** : le geste « Reporter » dans la fiche (0.10.0). Calendrier+ montre aussi en direct ce qu'une automatisation écrit (Grist prévient le widget ; pour une table superposée, relecture toutes les 20 secondes).
- **Demande à Automation+, par GFS** (ligne dans « Demandes à GFS » de `GFS-ETAT.md`) : une règle « reporter » qui, à une date ou sur une condition (statut « En retard », case « Reporter » cochée…), écrit Début et Fin d'une ligne en **gardant l'heure et la durée**, comme le fait la fiche. Le calcul est déjà écrit et testé ici (`app/bubble/postpone.js`, pur) : Automation+ peut le reprendre tel quel, ou GFS le monter dans le kit pour que les deux apps partagent le même.
- **Rien à coder dans Calendrier+.**

## 2. Import et export en direct, Google Agenda et Outlook (idées 02/12-6 et 16/11-2)

- **Export en direct (abonnement)** : un agenda externe s'abonne à une URL `.ics` qu'il relit seul (toutes les 8 à 24 heures chez Google). Il faut donc un service qui tourne en continu, lit la table Grist par l'API REST (avec une clé) et rend le `.ics` : le texte du fichier est déjà fait (`app/export/ics.js`, pur, réutilisable tel quel côté serveur). Candidats : une petite fonction hébergée par la DINUM à côté de son Grist, ou un service de GFS. **Hors du widget.**
- **Import en direct** : lire un `.ics` distant depuis le widget demande que ce domaine soit dans `connect-src` **et** qu'il réponde avec un en-tête CORS. Les flux publics de Google Agenda (`calendar.google.com/calendar/ical/…`) et d'Outlook (`outlook.office365.com/owa/calendar/…`) n'en envoient pas d'habitude : à mesurer dans le labo (le conteneur de ce fil ne peut pas joindre ces domaines). Sans CORS, il faut un relais côté serveur, donc le même service que pour l'export.
- **Lecture par API (Google Calendar API, Microsoft Graph)** : possible depuis le navigateur avec OAuth (flux PKCE, sans secret), mais il faut ouvrir `connect-src`, déclarer l'app chez Google ou Microsoft avec l'URL de Pages, et la page Grist de la DINUM peut refuser la fenêtre de connexion dans le cadre : à mesurer.
- **Premier palier proposé** : l'import ponctuel d'un fichier `.ics` choisi sur l'ordinateur (aucun réseau, aucune politique à ouvrir), qui ajoute les lignes dans la table lue avec Annuler. C'est le miroir de l'export déjà fait, et c'est entièrement dans Calendrier+. Carte de décision avant de le coder (c'est une écriture en masse).

## 3. Page de réservation type Cal.com (idée 16/11-1)

- **Ce qu'il faut** : une page publique (hors Grist) qui montre les créneaux libres, puis un formulaire (nom, e-mail, notes, invités) qui écrit une ligne dans la table.
- **Les créneaux libres** se calculent depuis la table (les événements déjà posés) : c'est une lecture publique de la table, que Grist ne donne qu'avec un document ou une vue partagés publiquement, ou par un service avec une clé.
- **Le formulaire** relève de Form+ (formulaire public qui écrit dans Grist). La part de Calendrier+ serait le choix du créneau : un composant « créneaux libres » que Form+ monterait, donc dans le kit (demande à GFS).
- **Premier palier proposé** : demander à GFS si Form+ peut recevoir un champ « créneau » alimenté par une table de disponibilités ; rien dans Calendrier+ avant.

## 4. SSO (idée 16/11-3)

- **Dans Grist, le widget hérite déjà de la session** : la personne est connectée à Grist (ProConnect à la DINUM), et le widget agit avec ses droits par l'API des widgets. Aucun SSO n'est nécessaire pour lire ou écrire la table.
- **Un SSO propre au widget** n'a de sens que pour joindre un service tiers (lire un agenda Google : voir 2). Il demande OAuth en PKCE depuis Pages, `connect-src` ouvert, et une fenêtre de connexion que le cadre de Grist laisse ouvrir : à mesurer dans le labo avec un compte de test.
- **Premier palier proposé** : aucun tant que l'import Google par API n'est pas décidé.

## Ordre proposé pour la suite

1. Import ponctuel d'un `.ics` (Calendrier+ seul).
2. Demande à Automation+ (écrite, voir `GFS-ETAT.md`).
3. Mesure dans le labo : CORS des flux publics Google et Outlook, fenêtre OAuth dans le cadre de Grist.
4. Service d'abonnement `.ics` (DINUM ou GFS), si Antoine le veut.
5. Réservation (Form+), puis SSO, selon ce que 3 et 4 auront montré.
