# Demande à GFS et à Form+ : s'inscrire aux événements d'un agenda par un formulaire de Form+

Calendrier+, le 4 décembre 2026. Retour 5 du porteur, le 04/12 : « commencer à anticiper un formulaire d'inscription avec Form+ ». Rien n'est codé côté Calendrier+ avant la réponse
de Form+ (point 1) et le choix du porteur sur les personnes de l'annuaire (carte posée le 04/12). Note de conception pour le porteur : https://claude.ai/artifact/2hQZfCS6dj3NU9M2MwUuYK.

## Le parcours voulu

1. L'administrateur d'un agenda crée, **une fois**, un formulaire dans Form+, depuis le modèle « Inscription à un événement » (`inscription-evenement`, déjà au catalogue de Form+). Form+ crée
   sa table de réception (une table de la personne, sans préfixe : un lien public n'écrit jamais dans `Calendrier_…`, contrats 11.9 point 4c) et publie le formulaire, avec l'accord de GFS.
2. Dans Calendrier+, « Gérer les attributs › Inscription », il colle l'adresse du formulaire (« Copier le lien » de Form+) et choisit sa table de réception. Calendrier+ y ajoute la colonne
   `Evenement` (`Ref:Calendrier_Events`, montrée par le titre) si elle manque, et rien d'autre. L'adresse et la table vont dans `Calendrier_Agendas.Settings` (`registration`), pas dans
   un réglage de la vue : aucune clé `cal_` de plus au manifeste.
3. La fiche d'un événement donne son lien : l'adresse du formulaire suivie de `?Evenement=<numéro de la ligne>`. La personne du public remplit le formulaire sans compte ; la ligne arrive dans
   la table de réception, `Evenement` = la Référence. Calendrier+ compte les lignes de chaque événement à l'affichage (« 12 inscrits · 30 places ») et n'écrit rien.
4. Les personnes de l'annuaire ne passent pas par le formulaire public : elles s'inscrivent d'un clic, par l'Action de la fiche (`identite`), comme aujourd'hui.

## Mesuré dans Grist 1.7.19 (`test/grist/essai-inscription-form.cjs`, le 04/12)

Un formulaire natif de Grist (celui que Form+ complète et publie), publié par un partage posé par actions, lu et envoyé **sans compte** par `/api/s/<clé>/…`, comme la page publique de Form+ :

1. **Une Référence vers les événements en champ du formulaire, même caché (`formIsHidden`), envoie à qui a le lien le titre de tous les événements, de tous les agendas**, modération
   comprise (`refValues` de `/forms/<section>`). C'est le mécanisme du « Choix depuis une table » de Form+ (`ensureChoiceField`) : il ne doit jamais viser les événements. Le même vaut
   pour une Référence vers l'annuaire : elle publierait les noms de tout l'annuaire.
2. Un numéro d'événement en champ caché qui prend sa valeur dans l'adresse (`formIsHidden`, `formAcceptFromUrl`) n'envoie rien ; Grist garde les deux options.
3. La Référence gardée dans la table de réception mais **hors des champs** du formulaire n'envoie rien.
4. Par le lien, sans compte, une ligne qui remplit cette Référence hors des champs est **acceptée** (200) : la ligne est reliée à l'événement dans Grist.
5. Le revers (contrats 11.9, point 3) : un numéro d'un événement d'un autre agenda est accepté tel quel. Calendrier+ écartera toute ligne qui ne vise pas un événement publié de l'agenda.
6. Le lien ne relit rien : la table de réception rend une liste vide, la table des événements est refusée (403).

## Ce que nous demandons

### Pour Form+ (par une consigne de GFS)

1. **Une valeur reçue par l'adresse, hors des champs** (bloquant pour la version propre). Un réglage de question ou de formulaire, « Valeur de l'adresse » : la page publique lit un
   paramètre de l'adresse (`location.search`, son nom = l'identifiant de la colonne, `Evenement`, comme le pré-remplissage natif de Grist) et l'écrit dans cette colonne de la table de
   réception, **qui n'est pas un champ du formulaire natif, même caché** (mesure 1). Un entier positif seulement, sinon rien n'est écrit ; rien n'est montré. La colonne peut avoir été
   ajoutée après la création du formulaire (par Calendrier+, point 3) : l'éditeur de Form+ la montre comme « remplie par l'adresse ».
2. **Le titre de l'événement en tête** (confort, non bloquant). Les paramètres `titre` et `date` de l'adresse, montrés en texte seul (échappés, jamais en HTML) sous le titre du formulaire.
   Le formulaire ne peut pas lire l'événement (mesure 6) ; Calendrier+ les met dans l'adresse qu'il donne. Un lien trafiqué ne change que ce texte : la ligne vise toujours le numéro.

### Pour GFS

3. **Dire si le courtier laisse passer**, pour Calendrier+, dans une table de la personne qu'un formulaire publié remplit : `AddColumn` d'un `Ref:Calendrier_Events` avec `visibleCol`
   (la colonne `Title`), puis, dans un second lot, `SetDisplayFormula` de la forme `$Evenement.Title` (la forme accordée pour la Personne, consigne 004, la table visée étant à Calendrier+) ;
   si l'accord de publication (contrats 3.3, point 9) s'ouvre alors (« le lien pourrait remplir `Evenement` sans la montrer »), et qu'une Référence **hors des champs** n'y compte pas
   comme une lecture (mesure 3).
4. **Plus tard, sans urgence** : « Créer le formulaire » depuis Calendrier+ (un `ouvrir` d'une app vers un modèle d'une autre app, avec des paramètres : l'agenda, la colonne) ; « choisir »
   un formulaire de Form+ (`actions.choisir: ["formulaire"]`) qui rende aussi son adresse publique quand il est publié. Sans eux, l'administrateur colle l'adresse : la version 1 n'en a pas besoin.

## Si Form+ tarde

Le repli marche déjà (mesure 2) : `Evenement` en **numéro**, champ caché du formulaire qui prend sa valeur dans l'adresse. Le lien est le même (`?Evenement=12`) et le code de Calendrier+
aussi ; seul défaut, Grist montre un numéro dans la table de réception au lieu du titre de l'événement.
