# Calendar+ : recensement, extensions et maquette unifiée

30 novembre 2026, mis à jour le 1er décembre 2026.

## Mise à jour du 1er décembre : tes réponses

Ces réponses priment sur ce que disent les sections plus bas.

- **Planning+** devient une extension GFS de Calendar+, désactivée par défaut et installée depuis l'app store de GFS. Elle remplace Planning+ complètement, avec une UI refaite : pas seulement ses affichages, l'affectation aussi. Dans le prototype, c'est la vue Créneaux (missions, créneaux, places, affecter un bénévole).
- **Statut et autres colonnes** : Calendar+ écrit ce dont il a besoin, sur un geste et avec Annuler. La règle est l'interopérabilité, sans aucune duplication avec les autres apps (les personnes viennent de la table partagée par GFS, sans copie).
- **Agenda public sans compte et règles d'accès** : hors du périmètre de ce chantier, ce sera un chantier dédié. L'aperçu public est retiré du prototype.
- **Image et PDF des exports** : Publipostage+ est le moteur, en fond, sans ouvrir son interface. Calendar+ fournit les données de la période filtrée et le texte du post, et installe un modèle par défaut (« Agenda du mois », « Agenda de la semaine »). « Modifier le modèle » ouvre Publipostage+ pour qui veut sa propre mise en page. Sans Publipostage+, l'aperçu et le texte restent disponibles, l'image et le PDF sont grisés avec leur raison. Demande à PP+ : sortir aussi une image PNG. Piste encore ouverte de ton côté.
- **Principe « un cœur, des usages »** : pas encore tranché, on y revient après ton test du prototype.

**Prototype à jour** : [Calendar+ maquette unifiée](https://claude.ai/artifact/LG2pn1BWRPR96tSEneV7Ef), qui s'ouvre directement sur le prototype de bout en bout. Les planches écran par écran plus bas sont la première version.

## En bref

**Un calendrier, des usages.** Calendar+ reste un calendrier simple (Mois, Semaine, Jour) qui marche sur n'importe quelle table. Chaque cahier des charges devient un **usage** qu'on choisit une fois, à la configuration : il ajoute une vue, quelques colonnes reliées et des champs dans la fiche, jamais une nouvelle barre d'outils.

- **Le cœur** répond déjà aux trois demandes les plus fréquentes des forums : semaine au lundi, ouverture sur aujourd'hui, numéros de semaine. Depuis Grist 1.7.18, le calendrier officiel est devenu natif et des correctifs européens ont été perdus en route (issue grist-core #2661) : la raison d'être de Calendar+ se renforce.
- **Quatre usages** couvrent tes enjeux : *Équipe* (congés, présences, planning de ressources, reprise de Planning+), *Événements* (calendrier des événements innovation, Agenda Partagé PUI), *Instances* (vue deux colonnes du Suivi projet innovation) et *Projet* (échéances, lien avec Tuesday).
- **Deux vues nouvelles suffisent** pour tout couvrir : *Liste* (l'agenda, lisible sur mobile et à l'impression) et *Équipe* (une ligne par personne ou ressource, les jours en colonnes). La vue deux colonnes est une disposition de Liste.
- **L'interop GFS** passe par les portes existantes du contrat (ouvrir, choisir, insérer, choisir une personne) : Calendar+ ne fait ni formulaire, ni rappel, ni courriel ; il les confie à Form+, Automation+ et Publipostage+.

**Ce qui me manque** pour finir sans inventer : le CDC des événements innovation, la vue deux colonnes de ce matin, la source de Planning+, le périmètre de l'Agenda Partagé PUI. Les sections concernées le disent et prennent une hypothèse marquée comme telle.

**Décisions à prendre** (section 7) : le principe des usages ; où vivent les nouvelles vues (app ou kit) ; l'écriture de colonnes au-delà de Début et Fin (Statut d'une demande de congé).

## 1. Recensement des demandes

**34 demandes distinctes**, relevées dans 60 fils du forum anglais, 40 du forum français et 70 issues ou PR GitHub (gristlabs/grist-widget, gristlabs/grist-core). Les deux tiers portent sur la lisibilité et les réglages européens, pas sur des fonctions nouvelles. Statut Calendar+ : **fait** (V1 livrée), **prévu** (plan actuel, V1.1 ou V2), **usage** (proposé dans ce document), **hors** (confié à une autre app).

### Réglages européens et ouverture

| Demande | Où | Officiel aujourd'hui | Calendar+ |
| --- | --- | --- | --- |
| Semaine au lundi | [EN 5478](https://community.getgrist.com/t/5478) (14 likes), [EN 6101](https://community.getgrist.com/t/6101), [EN 12744](https://community.getgrist.com/t/12744), [#153](https://github.com/gristlabs/grist-widget/issues/153) | PR #199 fusionnée puis perdue au passage en natif ([#2661](https://github.com/gristlabs/grist-core/issues/2661)) | fait |
| Ouvrir sur aujourd'hui | [EN 6253](https://community.getgrist.com/t/6253), [FR 308](https://forum.grist.libre.sh/t/308), [FR 767](https://forum.grist.libre.sh/t/767), [#193](https://github.com/gristlabs/grist-widget/issues/193) | même sort (PR #198 perdue) | fait |
| Numéros de semaine | [FR 3215](https://forum.grist.libre.sh/t/3215) | absent | fait |
| Heures sur 24 h | [EN 5478](https://community.getgrist.com/t/5478), PR #200 ouverte | 12 h selon la langue | fait (fr) ; à vérifier en anglais |
| Traduction des libellés | [FR 1608](https://forum.grist.libre.sh/t/1608), [grist-core #2103](https://github.com/gristlabs/grist-core/issues/2103) | bug ouvert | fait (fr et en ensemble) |
| Décalage au changement d'heure | [FR 879](https://forum.grist.libre.sh/t/879), [EN 8802](https://community.getgrist.com/t/8802), [EN 14180](https://community.getgrist.com/t/14180) (jour entier affiché la veille) | corrigé puis régressé (#2661) | fait (hôte, testé sous 3 fuseaux) |
| Choisir le fuseau | [grist-core #1608](https://github.com/gristlabs/grist-core/issues/1608) | absent | prévu : fuseau de la colonne Grist, rien de plus |

### Lisibilité

| Demande | Où | Officiel aujourd'hui | Calendar+ |
| --- | --- | --- | --- |
| « +n » trop discret, voir tous les événements | [EN 7083](https://community.getgrist.com/t/7083), [FR 4531](https://forum.grist.libre.sh/t/4531), [EN 14079](https://community.getgrist.com/t/14079), [FR 920](https://forum.grist.libre.sh/t/920) | dépend de la hauteur du cadre | fait (« +n » ouvre la liste du jour) ; usage : vue Liste |
| Afficher plusieurs champs dans l'événement | [EN 4709](https://community.getgrist.com/t/4709), [FR 4373](https://forum.grist.libre.sh/t/4373) | une seule colonne de titre | usage : une ligne secondaire (Lieu, Personne) |
| Couleur par catégorie | [FR 4517](https://forum.grist.libre.sh/t/4517), [grist-core #1645](https://github.com/gristlabs/grist-core/issues/1645) | couleur d'un Choix seulement | fait (couleurs des choix de Grist) |
| Masquer le week-end, heures de bureau | [EN 8133](https://community.getgrist.com/t/8133), [FR 3073](https://forum.grist.libre.sh/t/3073) | absent (forks) | usage : réglage « Jours ouvrés » et plage horaire |
| Vue deux semaines, défilement continu | [EN 5358](https://community.getgrist.com/t/5358), [EN 3833](https://community.getgrist.com/t/3833) | absent | usage : la Liste défile en continu |
| Vue année | [EN 5458](https://community.getgrist.com/t/5458) | absent | plus tard (Équipe sur 12 mois) |
| Pas fin (10 ou 20 min) | [EN 5478](https://community.getgrist.com/t/5478) | 30 min | prévu : pas de 15 min, réglable |
| Mobile | [EN 5358](https://community.getgrist.com/t/5358), [EN 10481](https://community.getgrist.com/t/10481) | mois illisible | usage : Liste par défaut sous 500 px |

### Édition

| Demande | Où | Officiel aujourd'hui | Calendar+ |
| --- | --- | --- | --- |
| Étirer un événement par ses bords | [EN 8486](https://community.getgrist.com/t/8486) (« a must ») | oui | prévu V1.1 (demande à GFS) |
| Choisir la fiche ouverte au double-clic | [grist-core #1645](https://github.com/gristlabs/grist-core/issues/1645), [EN 14180](https://community.getgrist.com/t/14180) | carte de Grist depuis 1.7.18 | fait (l'hôte ouvre) ; usage : fiche selon l'usage |
| Titre en colonne formule | [grist-core #2036](https://github.com/gristlabs/grist-core/issues/2036) (échec silencieux) | bug ouvert | fait : refus dit, jamais silencieux |
| Marcher en lecture seule | PR [#233](https://github.com/gristlabs/grist-widget/pull/233), [grist-core #1780](https://github.com/gristlabs/grist-core/issues/1780) | casse sans accès complet | fait (grisé avec sa raison) |

### Plusieurs sources et monde extérieur

| Demande | Où | Officiel aujourd'hui | Calendar+ |
| --- | --- | --- | --- |
| Plusieurs tables sur un calendrier | [EN 12629](https://community.getgrist.com/t/12629), [FR 2211](https://forum.grist.libre.sh/t/2211), [EN 3415](https://community.getgrist.com/t/3415) | impossible | prévu V2 (sources superposées) |
| Export .ics | [EN 4200](https://community.getgrist.com/t/4200), [FR 4563](https://forum.grist.libre.sh/t/4563) | « on our radar » depuis 2024 | prévu V2 (fichier téléchargé) |
| Abonnement Outlook, Google, Zimbra, CalDAV | [FR 2674](https://forum.grist.libre.sh/t/2674), [FR 4540](https://forum.grist.libre.sh/t/4540), [FR 1557](https://forum.grist.libre.sh/t/1557) (n8n), [EN 13809](https://community.getgrist.com/t/13809) (Radicale), [EN 7495](https://community.getgrist.com/t/7495) | absent | hors : un flux vivant demande un serveur (Automation+) |
| Ne pas dépendre d'un CDN, d'un bloqueur | [grist-core #1514](https://github.com/gristlabs/grist-core/issues/1514), [#2376](https://github.com/gristlabs/grist-core/issues/2376), [FR 2088](https://forum.grist.libre.sh/t/2088) (Privacy Badger) | bibliothèque tierce, peu maintenue ([#166](https://github.com/gristlabs/grist-widget/issues/166)) | fait : aucune dépendance, politique de sécurité stricte |

### Usages métier (ce que les gens bâtissent autour)

| Usage | Où | Ce qui existe | Calendar+ |
| --- | --- | --- | --- |
| Congés, absences, présence | [FR 1757](https://forum.grist.libre.sh/t/1757) (modèle DINUM et ANCT), [FR 3595](https://forum.grist.libre.sh/t/3595) (« une ligne par personne »), [FR 3559](https://forum.grist.libre.sh/t/3559), [FR 4531](https://forum.grist.libre.sh/t/4531) | modèle Grist + Gantt détourné | usage Équipe |
| Réservation de salles et de matériel | [FR 3239](https://forum.grist.libre.sh/t/3239), [FR 2088](https://forum.grist.libre.sh/t/2088), [FR 4054](https://forum.grist.libre.sh/t/4054) | documents partagés, règles d'accès | usage Équipe (ressources) ; conflits signalés |
| Événements et préparation | [FR 4530](https://forum.grist.libre.sh/t/4530), [FR 2027](https://forum.grist.libre.sh/t/2027) | calendrier officiel | usage Événements |
| Projet, Gantt, frise | [EN 1863](https://community.getgrist.com/t/1863), [EN 7424](https://community.getgrist.com/t/7424), [FR 2337](https://forum.grist.libre.sh/t/2337) | plusieurs widgets (section 2) | hors : Tuesday ; Calendar+ montre les échéances |
| Feuille de temps | [EN 5287](https://community.getgrist.com/t/5287) | formules | hors |

Lecture : les demandes « plusieurs tables », « .ics » et « une ligne par personne » reviennent dans les deux langues depuis 2024 sans réponse de l'officiel. Ce sont les trois vrais différenciateurs après le cœur européen.

## 2. Paysage des widgets et place de Calendar+

Calendar+ ne doit pas devenir un Gantt : la place libre est celle du **calendrier simple, européen, sans dépendance, intégré à GFS**, qui sait aussi montrer une équipe et publier un agenda.

| Widget | Ce qu'il fait | Ce qu'on en retient |
| --- | --- | --- |
| [Calendrier officiel](https://community.getgrist.com/t/14172) (natif depuis 1.7.18) | Mois, Semaine, Jour ; glisser, étirer ; carte de Grist au double-clic | régressions européennes ouvertes ([#2661](https://github.com/gristlabs/grist-core/issues/2661)) ; bibliothèque tierce |
| [Fork européen lmzr](https://forum.grist.libre.sh/t/3215) | aujourd'hui, lundi, 24 h, traductions | prouve la demande ; lundi encore cassé chez certains |
| [Innovmandie](https://forum.grist.libre.sh/t/3073) | jours ouvrés, heures de bureau | réglage « Jours ouvrés » à reprendre |
| [Plan Studio (Anupress)](https://community.getgrist.com/t/14232) | 8 vues d'une table : Gantt, frise par personne, tableau, calendrier, grille de réservation, charge, agenda mobile, synthèse ; .ics ; français | concurrent le plus complet ; sa « frise par personne » et son « agenda » valident nos vues Équipe et Liste ; il lit les colonnes par leur nom, comme notre correspondance |
| [Taskflow (nic01asfr)](https://forum.grist.libre.sh/t/2337) | Kanban, Gantt, Calendrier, tableau de bord sur les mêmes données | très suivi (102 messages) ; c'est le terrain de Tuesday |
| [ws-timeline](https://community.getgrist.com/t/7424), [ChromaGantt](https://forum.grist.libre.sh/t/4214) | frise rapide, groupes par machine ou équipe, droits par rôle | hors de notre périmètre |
| [Modèle Gestion des congés](https://forum.grist.libre.sh/t/1757) | demandes, soldes, validation, 11 types d'absence ; sur les instances DINUM et ANCT | la donnée existe déjà : notre usage Équipe doit s'y brancher sans rien changer |
| [Espace Agent RH](https://forum.grist.libre.sh/t/3559) | congés, formations, missions, validation N+1 puis RH | montre la pente « application RH » à éviter : le circuit reste dans Grist |

Trois choses que personne ne fait bien : les **deux tables sur un calendrier**, la **vue équipe lisible pour les congés** sur le modèle existant, et un **agenda public** prêt à intégrer et à exporter.

## 3. Étude des extensions

Tes six enjeux se ramènent à **trois usages et un socle d'interop**. Un usage = une vue en plus, quelques colonnes reconnues, des champs dans la fiche, des réglages par défaut. Aucun ne crée de table ni ne calcule à la place de Grist.

### 3.1 Usage Équipe : congés, présences, planning de ressources (et Planning+)

**Vue Équipe** : une ligne par personne (ou par salle, par matériel), les jours en colonnes, sur une semaine ou un mois. C'est la demande exacte du [forum (3595)](https://forum.grist.libre.sh/t/3595) : « une ligne par personne ».

- **Types d'absence** : la couleur vient du Choix de Grist (CA, RTT, Télétravail, Sur site…). Branché tel quel sur le [modèle Gestion des congés](https://forum.grist.libre.sh/t/1757) de la DINUM, colonnes reconnues sans réglage.
- **Demi-journées** : matin ou après-midi, lues dans une colonne Choix ou dans l'heure d'une colonne DateTime.
- **Statut d'une demande** : demandée (hachurée), validée (pleine), refusée (barrée, jamais masquée). Valider ou refuser depuis la fiche écrit la colonne Statut : **écriture nouvelle, à décider** (le plan n'écrit que Début et Fin).
- **Week-ends et jours fériés grisés** : les fériés viennent d'une table de Grist reliée (facultative), jamais d'un calcul du widget.
- **Qui est là** : un compteur par jour (présents, absents) en pied de colonne. Les soldes restent des formules de Grist, affichés si une colonne est reliée.
- **Confidentialité** : la vue montre « Absent » sans le motif quand la colonne Type n'est pas lisible (règles d'accès de Grist). Un arrêt maladie est une donnée de santé.
- **Ressources** (salles, matériel) : même vue, la colonne Ressource remplace Personne ; deux réservations qui se chevauchent sur la même ressource sont **signalées** en rouge, jamais refusées par le widget (le refus est aux règles d'accès, comme dans [3239](https://forum.grist.libre.sh/t/3239)).

**Planning+** (lu le 30/11 : [README](https://github.com/lombre33/planningPlus/blob/main/README.md), [cahier des charges](https://github.com/lombre33/planningPlus/blob/main/docs/cahier-des-charges.md) §8) : c'est un outil d'**affectation** de personnes sur des missions découpées en créneaux (bénévoles de festival), avec un algorithme, un brouillon d'affectation et seize tables qu'il crée lui-même. Calendar+ ne peut pas tout reprendre : il ne crée aucune table et ne calcule rien. Ce qu'il peut reprendre, ce sont les **affichages** :

- la **frise** (une piste par ligne, un axe commun au quart d'heure, glisser pour décaler, étirer pour redimensionner) : c'est la vue Équipe avec des heures ;
- le **macro-créneau comme filtre global de toutes les vues** (décision d'Antoine du 23/09 sur Planning+) : c'est exactement notre macro-événement ;
- la **feuille de route imprimable** par personne ou par équipe, et la **vue jour J** (qui doit être où maintenant).

L'affectation, l'algorithme, les anomalies et les bénévoles restent à Planning+, qui pourrait un jour monter la frise depuis le kit. À trancher (carte).

### 3.2 Usage Événements : agenda partagé PUI et événements innovation

Les notes du 30/11 (CDC rendu dans le fil) font de l'agenda partagé et du calendrier des événements innovation **un seul usage**.

- **Vue Liste en cartes** : titre, dates, lieu avec lien Maps, organisateur et logos, cible, visuel. C'est la vue par défaut du public et du mobile.
- **Vue Année** : douze mois en grille, un point par jour occupé ; clic = la liste du jour. Demandée aussi sur le [forum (5458)](https://community.getgrist.com/t/5458).
- **Fiche riche** : description, lien d'inscription (bouton), catégorie, thématique, partenaires. Les logos et visuels viennent d'une colonne Pièces jointes.
- **Filtres par champ** : des pastilles au-dessus de la vue (catégorie, thématique, organisateur, cible), et un sélecteur de macro-événement.
- **Macro-événement** (Semaine de l'innovation) : une colonne Référence vers l'événement parent. Choisi dans le sélecteur, il cadre la vue sur ses dates et ne montre que ses sessions.
- **Mode public** : lecture seule, sans barre d'édition ; c'est l'embed. Le compte n'est demandé que pour le back-office, qui reste Grist.
- **Aperçu d'export** : la Liste en mise en page imprimable (cartes sans fond). Le PDF lui-même est produit par Publipostage+ (section 3.4).
- **Statut** : Proposé, Publié. Seul « Publié » sort en mode public si la modération est retenue.

**Exports LinkedIn : une image et son texte** (captures fournies le 30/11). Deux mises en page, chacune avec « Télécharger l'image » et « Copier le texte » :

| Mise en page | L'image | Le texte du post |
| --- | --- | --- |
| Mois en liste (format PUI) | le mois en grand sur le côté ; une ligne par événement : jour, titre, une phrase, logo de l'organisateur, catégorie en bandeau vertical | un événement détaillé : date, titre, description, lieu, horaires, lien d'inscription, hashtags |
| Semaine en grille (format French Tech) | les jours en lignes, une carte par événement avec logo, une rangée « À venir », le macro-événement en pastille | la liste de la semaine, les dates à venir, le lien de l'agenda |

Le texte suit un gabarit modifiable (hashtags compris). Point à décider : l'image est faite par Calendar+ (aperçu imprimable, capture en PNG) ou par Publipostage+ (vrai PDF et PNG, avec la charte du PUI).

### 3.3 Usage Instances : la vue deux colonnes du Suivi projet innovation

*En attente de ta capture.* Je ne l'ai pas vue, donc je ne dessine pas « une vue identique ». Ce que je prépare, à ajuster : une disposition **deux colonnes** de la vue Liste, à gauche les instances (comités, COPIL, jurys) avec leur prochaine séance, à droite le détail ou le mois de l'instance choisie. Une instance = une colonne Référence, comme le macro-événement : le même mécanisme sert les deux.

### 3.4 Interopérabilité avec les apps de GFS

Calendar+ affiche et déplace ; les autres apps saisissent, rappellent, publient, mesurent. Tout passe par les portes déjà écrites dans les [contrats de GFS](https://github.com/lombre33/grist-widget-GFS/blob/main/docs/contrats.md) (5.4 Les actions).

| App | Ce que Calendar+ lui demande | Ce qu'elle rend | Porte |
| --- | --- | --- | --- |
| Tuesday | rien : Tuesday monte le module | les échéances de ses tâches | module du kit (contrat `creerCalendrier`) |
| Form+ | « Proposer un événement », « Demander un congé » | une ligne ajoutée dans la table | ouvrir (le formulaire de la table) |
| Automation+ | rappels, invitations par courriel, flux .ics vivant | rien à afficher | aucune : Automation+ lit la même table |
| Publipostage+ | PDF visuel « light » et PDF détaillé des événements ; convocations | un fichier rangé | insérer (la liste filtrée) puis ranger |
| Grist-BI | récap et statistiques du rapport d'activité ; taux d'absence | un tableau de bord | aucune : même table |
| Sync+ | agréger les agendas de plusieurs documents | une table locale | moteur du kit, avant les sources superposées |
| GFS | personne à choisir, langue, ambiance, rangement de l'export .ics | `GfsLink.choosePerson` (kit, en cours), `contexte` | choisir, ranger |

Une demande à GFS sera nécessaire pour qu'un filtre de Calendar+ soit transmis à Publipostage+ (insérer avec un filtre).

## 4. Autres enjeux à prendre en compte dès maintenant

Huit enjeux pèsent sur l'architecture avant toute vue nouvelle ; les ignorer maintenant coûterait une réécriture.

| Enjeu | Pourquoi maintenant | Ce que je propose |
| --- | --- | --- |
| Où vivent les vues nouvelles | le module est dans le kit et seul GFS y pousse ; Tuesday n'a besoin ni d'Équipe ni d'Année | les vues d'usage vivent dans `app/` (dossier `extensions/`), chargées au premier usage, et réutilisent le noyau du kit (dates, placement) ; on les propose au kit seulement si Tuesday les veut |
| Contrat du module | une ligne aura besoin de `personne`, `lieu`, `categorie`, `parent`, `visuel` | les vues d'usage lisent ces champs dans l'hôte ; le contrat `creerCalendrier` ne bouge pas tant que le module ne les affiche pas |
| Écritures au-delà de Début et Fin | valider un congé ou publier un événement écrit Statut | une seule colonne de plus, Statut, sur un geste, avec Annuler ; jamais une colonne absente (décision) |
| Accessibilité (RGAA) | l'instance DINUM et les services publics y sont tenus | Liste = la vue accessible de référence ; tout au clavier ; la couleur n'est jamais seule (hachures, libellés) |
| Données personnelles | présences et motifs d'absence (santé) ; mode public d'un agenda | motif jamais affiché sans droit de lecture ; le mode public ne montre que les lignes publiées et les colonnes choisies |
| Volume | un agenda annuel, une équipe de 200 personnes | dessiner seulement la période visible ; essai à 5 000 lignes |
| Récurrence | réunions d'instances, permanences | lecture seule (V2 du plan) : la répétition s'affiche, les occurrences ne s'écrivent pas |
| Simplicité qui tient | chaque usage ajoute des réglages | un usage se choisit une fois dans « Table et colonnes » ; la barre ne change jamais de forme ; ce qui n'est pas activé est grisé avec sa raison, jamais masqué |

**Ce que le kit com (`widgets/`) ajoute** (lu le 30/11, [consignes de dev](https://github.com/lombre33/grist-factory-com-kit/blob/main/widgets/consignes-dev/consignes-dev-widget-grist.md) 7.7 et 9.6) :

- **Agenda public sans compte** : un lien public de Grist ne lit **aucune table de données** par défaut ; une section de formulaire publiée ouvre une table à l'ajout, pas à la lecture. La lecture publique de l'agenda PUI ne viendra donc pas toute seule : document dédié en accès public, ou page publiée à part (carte).
- **Liste blanche** : griser dans le widget n'est qu'un verrou d'interface ; le vrai verrou, ce sont les règles d'accès de Grist posées une fois, les droits variant ensuite par des données (une table des contributeurs).
- **Démarrage** : jamais d'écran vide ; une fenêtre dit la cause (hors de Grist, réseau, attente, erreur) en français et en anglais. À prévoir pour le mode public et l'embed.
- **Accessibilité renforcée** (option du thème) : texte à 7:1, cibles de 36 px ; la vue Équipe ne doit jamais dépendre de la seule couleur (hachures et libellés, déjà dans la maquette).

## 5. La maquette unifiée

**La maquette est en ligne : [Calendar+ maquette unifiée](https://claude.ai/artifact/LG2pn1BWRPR96tSEneV7Ef)**, huit écrans à 700 × 400, cliquables en mode Play (la barre des vues mène d'un écran à l'autre). Une seule barre partout : navigation, période, vues, recherche, ajout, Réglages et logo. Ce qui change d'un usage à l'autre, c'est la dernière vue de la barre et les pastilles de filtre.

&#91;embedded content: architecture · cœur du kit, hôte, usages, apps de GFS\]

Le module du kit ne change pas : les vues d'usage vivent dans l'hôte et la donnée reste dans la table, que les autres apps lisent aussi.

| Écran | Ce qu'il montre | Usage |
| --- | --- | --- |
| [Mois](https://claude.ai/artifact/LG2pn1BWRPR96tSEneV7Ef#artboard-Main) | le cœur, avec un macro-événement en barre et les pastilles de filtre | tous |
| [Liste en cartes](https://claude.ai/artifact/LG2pn1BWRPR96tSEneV7Ef#artboard-Liste) | l'agenda par jour : visuel, lieu, logos, cible, catégorie, « S'inscrire » ; vue publique et mobile | tous (palier 1) |
| [Fiche](https://claude.ai/artifact/LG2pn1BWRPR96tSEneV7Ef#artboard-Fiche) | bannière, détails, inscription, export, « Ouvrir la ligne dans Grist » | Événements |
| [Année](https://claude.ai/artifact/LG2pn1BWRPR96tSEneV7Ef#artboard-Annee) | douze mois, jours occupés et macro-événement | Événements |
| [Équipe](https://claude.ai/artifact/LG2pn1BWRPR96tSEneV7Ef#artboard-Equipe) | une ligne par personne et par salle ; validée, demandée, refusée ; demi-journées ; conflit de salle ; absents par jour | Équipe |
| [Deux colonnes](https://claude.ai/artifact/LG2pn1BWRPR96tSEneV7Ef#artboard-Instances) | instances à gauche, séances à droite (hypothèse) | Instances |
| [Table et colonnes](https://claude.ai/artifact/LG2pn1BWRPR96tSEneV7Ef#artboard-Usage) | le choix de l'usage (cliquable) et les colonnes reconnues qui en découlent | configuration |
| [Export LinkedIn](https://claude.ai/artifact/LG2pn1BWRPR96tSEneV7Ef#artboard-Export) | les deux mises en page des captures, avec le texte du post à copier | Événements |

**Colonnes par usage** (reconnues par leur nom anglais, consigne 020 de GFS ; \* obligatoire) :

| Usage | Colonnes |
| --- | --- |
| Calendrier simple | Title\*, Start\*, End, Category (couleur), Person |
| Événements | Title\*, Start\*, End, Place, Organizer, Category, Parent\_event, Visual, Signup\_link, Status |
| Équipe | Person\*, Start\*, End, Type, Half\_day, Status, Resource |
| Instances | Title\*, Start\*, Body\*, Room, Status |

## 6. Paliers et décisions

**Ordre proposé** : finir le plan en cours, puis un palier qui sert tous les usages, puis les usages par ordre d'urgence. L'agenda PUI passe avant les congés parce qu'il a un public et une échéance (la Semaine de l'innovation).

1. **Palier 0, plan en cours** : `gfs.json` et Pages, étirement des barres (demande à GFS).
2. **Palier 1, cœur enrichi** (sert tout le monde) : vue Liste en cartes, filtres en pastilles, recherche, réglage « Jours ouvrés » et plage horaire, ligne secondaire dans l'événement, choix de l'usage dans « Table et colonnes ».
3. **Palier 2, usage Événements** : vue Année, macro-événement, fiche riche, mode public, aperçu d'export avec ses deux mises en page et le texte du post, colonne Statut.
4. **Palier 3, usage Équipe** : vue Équipe, demi-journées, statut d'une demande, fériés, conflits de ressources, branchement sur le modèle Gestion des congés.
5. **Palier 4** : usage Instances (après ta capture), sources superposées, export .ics.

**Décisions à prendre** (une carte chacune, rien n'est codé avant) :

| # | Décision | Ma recommandation |
| --- | --- | --- |
| D1 | Le principe « un cœur, des usages choisis à la configuration » | oui : c'est ce qui garde une seule barre |
| D2 | Les vues d'usage vivent dans `app/`, pas dans le kit | oui, tant que Tuesday ne les demande pas |
| D3 | Calendar+ écrit aussi la colonne Statut (sur un geste, avec Annuler) | oui, Statut seulement |
| D4 | L'image d'export : faite par Calendar+ ou par Publipostage+ | Calendar+ pour l'aperçu et le PNG simple ; Publipostage+ pour le PDF à la charte |
| D5 | L'ordre des paliers 2 et 3 | Événements d'abord |

**Ce que j'attends de toi** : la capture de la vue deux colonnes, la source de Planning+, la date de la Semaine de l'innovation, et le sens de « thématique lien chaf ».

## 7. Sources

Forums lus le 30/11/2026 par leur moteur de recherche (19 requêtes en anglais, 17 en français), puis le premier message et les réponses de 53 fils.

- [Forum anglais de Grist](https://community.getgrist.com) : fils cités dans les sections 1 et 2.
- [Forum français de Grist](https://forum.grist.libre.sh) : fils cités dans les sections 1 et 2, dont [3215](https://forum.grist.libre.sh/t/3215) (référence du plan).
- [Issues et PR de gristlabs/grist-widget](https://github.com/gristlabs/grist-widget/issues?q=calendar) : 56 résultats.
- [Issues de gristlabs/grist-core](https://github.com/gristlabs/grist-core/issues?q=calendar) : 48 résultats, dont [#2661](https://github.com/gristlabs/grist-core/issues/2661).
- [Contrats de GFS](https://github.com/lombre33/grist-widget-GFS/blob/main/docs/contrats.md) (2.6 Les extensions, 5.4 Les actions) et [charte Grist Factory](https://github.com/lombre33/publipostageGrist/blob/main/planning/identite-ui-ux-grist-factory.md).
- Notes de cadrage de l'agenda partagé PUI et deux captures LinkedIn, données par Antoine le 30/11.
