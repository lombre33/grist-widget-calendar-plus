# Demande à GFS : la sorte « Personne » de Calendrier+, une Référence vers l'annuaire

Calendrier+, le 1er décembre 2026. Une demande d'avenant au contrat (contrats de GFS 3.2, 3.4 et 5.4 point 16), à négocier avec GFS : rien n'est codé côté Calendrier+ avant la réponse.

**Réponse de GFS, le 2 décembre 2026 (consigne 004) : accordé**, sous la forme « formule limitée » (voie C.1). A : un appel, `GfsLink.directories()`, et non un champ du contexte (les sous-annuaires
n'y figurent jamais) ; B : `choosePerson()` rend `table` et `ligne`, ou `null` et `null` ; C : `SetDisplayFormula` de la seule forme `$colonne.colonne`, dans un second lot qui nomme la colonne par
son numéro. Kit 0.38.0 (`724d82b`). Fait dans Calendrier+ 0.10.0 : « Nouvel attribut › Personne », la fiche et la bulle de création (`README.md`, section de l'annuaire).

## Ce que le porteur a décidé

« Nouvel attribut › Personne » (maquette v4.1 : « Référence (annuaire) », remplie dans la fiche) crée **une colonne Référence vers la table des personnes d'un annuaire**,
et non une colonne de noms. Le porteur, le 01/12 : « à négocier avec GFS ; l'annuaire doit déjà servir aux autres tables et peut être référence, donc tu dois pouvoir le lire ».

## Ce que Calendrier+ peut déjà faire (lu dans les contrats, mesuré dans Grist 1.7.19)

- **Lire la table des personnes** : c'est une table du document (`Directory_People` quand GFS la crée, sinon celle que la personne a choisie), pas une table `GFS_`.
  Le motif `*` de `permissions.lit` la couvre (contrats 3.2, point 2) ; Calendrier+ lit déjà le texte des lignes citées par une Référence (`app/grist/source.js`).
- **Créer la colonne** : `AddColumn` d'un `Ref:<table>` avec `visibleCol` dans la table du calendrier (couverte par `ecrit: ["*"]`).
  Mesuré le 01/12 : Grist garde `visibleCol` mais laisse `displayCol` à 0, et montre alors des numéros de ligne ; `SetDisplayFormula` (`$Intervenant.Name`)
  crée la colonne d'aide `gristHelper_Display` et Grist montre le nom (même constat que GFS pour `Directory_Places`, faits vérifiés 200).

## Ce qui manque, et ce que nous demandons

**A. Savoir quelle table est un annuaire.** La définition des annuaires est dans `GFS_Directories`, que les apps ne lisent jamais (contrats 3.2, point 3) : Calendrier+ ne
peut pas savoir laquelle des tables du document est l'annuaire, ni quelle colonne porte le nom. Demande : pour une app qui déclare `actions.personnes.reference: true`,
le contexte (5.2) donne `annuaires : [{ nom, table, colonneNom }]`, les annuaires principaux que la personne lit, et rien d'autre de leur définition (`Config` reste à GFS).
Question : un sous-annuaire (sa copie verrouillée) n'y figure pas, ou y figure sous sa table principale ?

**B. La ligne de la personne choisie.** `choisirPersonne` rend `{ nom, email, titre, telephone, annuaire }`, jamais une table ni une ligne (5.4, point 16). Demande : pour
une app qui déclare `actions.personnes.reference: true`, la réponse porte aussi `table` et `ligne` (la table principale de l'annuaire et le numéro de la ligne), ou `null`
pour les deux quand la personne vient d'une table que l'app ne lit pas. Sans B, Calendrier+ devrait retrouver la ligne par l'adresse e-mail : fragile (doublons, adresse vide).

**C. La colonne d'aide.** `SetDisplayFormula` est refusé sans la capacité `formules` (3.4, point 2), et sans lui Grist montre des numéros (mesuré). Deux voies :
1. (proposée) le courtier accepte `SetDisplayFormula` sans `formules` quand la formule est exactement `$<colonne>.<colonne de la table visée>`, sur une Référence du même
   lot ou déjà là : une simple lecture, rien de libre ;
2. Calendrier+ déclare `formules`, avec sa raison en français et en anglais (« la colonne d'aide d'une Référence, pour que Grist montre le nom de la personne »).

## Le manifeste

`manifeste-calendrier.json` (dans ce dossier, valide pour le validateur de GFS au 01/12) garde `actions.personnes: { "choisir": true }` tant que l'avenant n'existe pas ;
après lui, `{ "choisir": true, "reference": true }` (et `formules` si la voie C.2 est choisie).

## Ce que Calendrier+ fera ensuite

- « Nouvel attribut › Personne » dans GFS : le nom de l'attribut, l'annuaire (choisi quand il y en a plusieurs), puis un lot `AddColumn` (`RefList:<table>`, plusieurs
  personnes par événement, `visibleCol` sur `colonneNom`) et `SetDisplayFormula` ; « Annuler » retire la colonne tant qu'elle est vide, comme les autres attributs.
- La fiche : « Ajouter une personne de l'annuaire » propose cette colonne ; la personne choisie y entre par sa `ligne` (B), avec Annuler.
- Le volet de gauche : la colonne devient une rubrique (filtre par personne), comme toute Liste de références.
- Hors de GFS, la sorte « Personne » reste grisée avec sa raison (pas d'annuaire). La colonne Personne de « Table et colonnes » garde « Choisir dans l'annuaire »
  pour une colonne Texte, Choix ou Choix multiple (0.8.0) ; une Référence vers l'annuaire s'y ajoutera par B.
