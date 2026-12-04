# Demande à GFS et à Form+ : s'inscrire aux événements d'un agenda par un formulaire de Form+

Calendrier+, le 4 décembre 2026. Retour 5 du porteur, le 04/12 : « commencer à anticiper un formulaire d'inscription avec Form+ ». Rien n'est codé côté Calendrier+ avant la réponse
de Form+ (points 1 et 2). **Choix du porteur, le 04/12** : quand un agenda a un formulaire, **tout le monde passe par lui**, personnes de l'annuaire comprises (« le formulaire public va
souvent récupérer plus d'information que la simple présence ») ; le bouton d'Action qui dit la présence est complémentaire, autre chose, **sans cumul** avec les inscrits. Note de conception pour le porteur : https://claude.ai/artifact/2hQZfCS6dj3NU9M2MwUuYK.

## Le parcours voulu

1. L'administrateur d'un agenda crée, **une fois**, un formulaire dans Form+, depuis le modèle « Inscription à un événement » (`inscription-evenement`, déjà au catalogue de Form+). Form+ crée
   sa table de réception (une table de la personne, sans préfixe : un lien public n'écrit jamais dans `Calendrier_…`, contrats 11.9 point 4c) et publie le formulaire, avec l'accord de GFS.
2. Dans Calendrier+, « Gérer les attributs › Inscription », il colle l'adresse du formulaire (« Copier le lien » de Form+) et choisit sa table de réception. Calendrier+ y ajoute la colonne
   `Evenement` (`Ref:Calendrier_Events`, montrée par le titre) et, dans GFS, la colonne `Personne` (`Ref:<table de l'annuaire>`, montrée par le nom), si elles manquent, et rien d'autre. L'adresse et la table vont dans `Calendrier_Agendas.Settings` (`registration`), pas dans
   un réglage de la vue : aucune clé `cal_` de plus au manifeste.
3. La fiche d'un événement donne son lien : l'adresse du formulaire suivie de `?Evenement=<numéro de la ligne>`. La personne du public remplit le formulaire sans compte ; la ligne arrive dans
   la table de réception, `Evenement` = la Référence. Calendrier+ compte les lignes de chaque événement à l'affichage (« 12 inscrits · 30 places ») et n'écrit rien.
4. Une personne de l'annuaire passe par le même formulaire. Le lien que Calendrier+ lui ouvre porte en plus sa ligne de l'annuaire (`&Personne=34`) : Form+ l'écrit dans `Personne`,
   hors des champs, et ne lui pose pas les questions de coordonnées ; rien n'est copié de l'annuaire. Le lien qu'on copie pour le public n'a pas `Personne`.
5. Le bouton d'Action (« Je participe ») reste à part, avec son propre compte ; il ne s'ajoute pas aux inscrits.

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

1. **Des valeurs reçues par l'adresse, hors des champs** (bloquant). Un réglage de question ou de formulaire, « Valeur de l'adresse » : la page publique lit des paramètres de
   l'adresse (`location.search`, leur nom = l'identifiant de la colonne, `Evenement` et `Personne`, comme le pré-remplissage natif de Grist) et les écrit dans ces colonnes de la table de
   réception, **qui ne sont pas des champs du formulaire natif, même cachés** (mesure 1). Un entier positif seulement, sinon rien n'est écrit ; rien n'est montré. Les colonnes peuvent avoir
   été ajoutées après la création du formulaire (par Calendrier+, point 4) : l'éditeur de Form+ les montre comme « remplies par l'adresse ».
2. **Sans coordonnées quand l'adresse donne `Personne`** (bloquant pour l'annuaire). Les questions de coordonnées du modèle (nom, prénom, e-mail, organisation) ne sont pas posées ; les
   autres (sur place ou à distance, repas, besoins) le sont. Comme toute valeur d'un lien, ce numéro n'est pas une preuve (contrats 11.9, point 3) : Calendrier+ le montre pour ce qu'il est.
3. **Le titre de l'événement et le nom de la personne en tête** (confort, non bloquant). Les paramètres `titre`, `date` et `nom` de l'adresse, montrés en texte seul (échappés, jamais en
   HTML) sous le titre du formulaire. Le formulaire ne peut lire ni l'événement ni l'annuaire (mesure 6) ; Calendrier+ les met dans l'adresse qu'il donne. Un lien trafiqué ne change que ce
   texte : la ligne vise toujours les numéros.

### Pour GFS

4. **Dire si le courtier laisse passer**, pour Calendrier+, dans une table de la personne qu'un formulaire publié remplit : `AddColumn` d'un `Ref:Calendrier_Events` avec `visibleCol`
   (la colonne `Title`) et d'un `Ref:<table de l'annuaire>` avec `visibleCol` (`colonneNom`), puis, dans un second lot, `SetDisplayFormula` des formes `$Evenement.Title` et
   `$Personne.<colonneNom>` (la forme accordée pour la Personne, consigne 004) ; si l'accord de publication (contrats 3.3, point 9) s'ouvre alors (« le lien pourrait remplir ces
   colonnes sans les montrer »), et qu'une Référence **hors des champs** n'y compte pas comme une lecture (mesure 3).
5. **Ma ligne dans l'annuaire** (bloquant pour l'annuaire). Calendrier+ connaît l'adresse de la personne (`identite`) mais pas sa ligne : `annuaires` rend `{ nom, table, colonneNom }`,
   sans la colonne de l'adresse. Demande : un appel qui rende `{ table, ligne }` de la personne courante dans les annuaires qu'elle lit (ou `null`), sur le modèle de `choisirPersonne`.
6. **Plus tard, sans urgence** : « Créer le formulaire » depuis Calendrier+ (un `ouvrir` d'une app vers un modèle d'une autre app, avec des paramètres : l'agenda, la colonne) ; « choisir »
   un formulaire de Form+ (`actions.choisir: ["formulaire"]`) qui rende aussi son adresse publique quand il est publié. Sans eux, l'administrateur colle l'adresse : la version 1 n'en a pas besoin.

## Si Form+ tarde

Le repli marche déjà (mesure 2) : `Evenement` en **numéro**, champ caché du formulaire qui prend sa valeur dans l'adresse. Le lien est le même (`?Evenement=12`) et le code de Calendrier+
aussi ; seul défaut, Grist montre un numéro dans la table de réception au lieu du titre de l'événement. Pour l'annuaire, il n'y a pas de repli propre : sans les points 2 et 5, la
personne de l'annuaire remplit ses coordonnées comme le public.
