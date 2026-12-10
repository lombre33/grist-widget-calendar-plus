# Idées d'Antoine pour la suite

Le point unique où l'on note les idées d'Antoine pour Calendrier+, au fil de l'eau. Une idée notée ici **n'est pas décidée** : celle qui sort du plan (`docs/plan.md`, section « Hors périmètre ») passe d'abord par une carte de décision, et rien n'est codé avant le choix d'Antoine.

Pour ajouter une idée : une ligne datée dans la section du jour (la plus récente en haut), formulée comme Antoine l'a dite, puis une note « À voir » si elle touche le plan, le kit ou une autre app.

## 10/12/2026

1. **Des tâches créées dans Tuesday qui deviennent des événements de Calendar+, gérables dans le Gantt.** Dite par Antoine : « je crée des tâches sur Tuesday et ça devient des événements sur Calendar+ que je peux gérer sur le gantt ».
   - **Déjà possible en partie (0.13.0)** : « Ajouter un agenda › Depuis une autre table du document… » posait la table des tâches de Tuesday par-dessus l'agenda, en gris et **en lecture seule**, à condition que ses colonnes portent des noms reconnus (Titre, Début…). Le Gantt les montrait, sans pouvoir les déplacer.
   - **Fait (0.87.0)** : Calendar+ lit le registre de Tuesday (`Tuesday_Projects`, une ligne par projet : la table des tâches et la colonne de chaque rôle) et pose les tâches d'un projet **modifiables** : glisser dans le Gantt, Alt + flèches, glisser dans le Mois, « Reporter » de la fiche, avec Annuler et Rétablir. Les dates s'écrivent dans les colonnes de Tuesday (Début, Échéance), selon ses règles : jours entiers, fin incluse ; une date seule reste une date seule ; jamais de date inventée. Une tâche créée dans Tuesday apparaît dans les 20 secondes (relecture de la table superposée). Aucune table ni clé de réglage de plus ; une table sans projet dans Tuesday reste en lecture seule.
   - **Pas dans ce lot** : créer une tâche depuis Calendar+ ; les heures (Tuesday ne gère que des jours) ; étirer une barre par ses poignées (fil « Lisibilité des titres dans le Gantt », côté kit : le module appelle déjà `onDeplacer({ id, debut, fin })`, ce lot l'écrit).

## Tri du 02/12/2026 : où se fait chaque idée

Trié le 02/12 à la demande d'Antoine (« lancer les idées en attente »). Sa réponse à la carte du même jour : « toutes, dans l'ordre le plus cohérent ». Ordre suivi : d'abord ce que Calendrier+ fait seul, puis le module (GFS), puis les liens par la donnée, puis les études.

| Idée | Où elle se fait | Ce qui est possible | État |
|---|---|---|---|
| 02/12-4 Tâches dans la description | **Calendar+ seul** (l'hôte) | Un rôle « Description » (colonne texte existante, jamais créée) ; les lignes `- [ ]` et `- [x]` deviennent des cases à cocher dans la fiche ; cocher réécrit la cellule, avec Annuler / Rétablir. | **Fait** (0.10.0) ; la table Événements proposée gagne la colonne Description |
| 02/12-3 Rappels | **Calendar+ seul** pour le geste, **Automation+** pour l'automatique | Dans la fiche, « Reporter » : demain, lundi prochain, +1 semaine ou un jour choisi (écrit Début et Fin, heure et durée gardées). Le report automatique à une date demande un moteur qui tourne page fermée : Automation+. | **Geste fait** (0.10.0) ; l'automatique va avec Automation+ |
| 02/12-6 Export (ponctuel) | **Calendar+ seul** (V2 du plan) | Exporter la vue filtrée en fichier `.ics`, chargé au premier usage. | **Fait** (0.10.0, roue « Exporter en .ics ») |
| 02/12-5 Vue Gantt | **Demande à GFS** (module du kit) | Codée sur une copie de travail du kit et remise en correctif (voie du 01/12). | **Correctif 0006 prêt** (`docs/demandes-gfs/0006-*.patch`) ; dans Calendrier+ (0.11.0), « Gantt » est dans le menu des vues (touche G), grisé avec sa raison jusqu'au kit publié ; **10/12 : poignées à chaque bout des barres, titre en entier à côté d'une barre trop courte** (demande d'Antoine : « où règle-t-on la durée ? », titres coupés) : correctif 0011 prêt, à monter par GFS. Pas fait, à proposer : un Gantt sur plusieurs mois (il ne montre que le mois du titre), une largeur de jour réglable |
| 02/12-1 Lien avec Tuesday | **Par la donnée**, accord avec Tuesday et GFS | Calendar+ se pose déjà sur n'importe quelle table, donc sur celle des tâches de Tuesday. Voir l'agenda et les tâches ensemble = « plusieurs sources superposées » (V2 du plan). | **Fait** (0.13.0) : roue « Superposer une table », jusqu'à trois tables, en gris et en lecture seule ; une table de tâches avec une seule Échéance se pose sur ce jour. Rien à changer chez Tuesday. **Modifiable depuis 0.87.0** pour les tâches d'un projet de Tuesday (voir 10/12/2026) |
| 02/12-2 Lien avec Automation+ | **Automation+** (via GFS) | Les règles (« déplacer tel élément quand… ») vivent dans Automation+ ; Calendar+ montre le résultat. Une demande à écrire, rien à coder ici. | **Demande écrite** (« Demandes à GFS » de `GFS-ETAT.md`) |
| 02/12-6 Import et export en direct | **Calendar+ seul**, liens directs (choix d'Antoine du 02/12 : pas de relais) | Lire les liens .ics à l'ouverture du widget ; l'export en direct demanderait un récepteur (un webhook de Grist ne parle à aucun agenda). | **Import fait** (0.14.0 « Agendas en lien », 0.15.0 « Importer un fichier .ics ») ; reste à essayer un vrai lien (CORS) ; export en direct impossible sans service (`docs/etudes-idees.md`) |
| 16/11-1 Réservation type Cal.com | **Form+** (via GFS) | Page publique hors Grist ; un champ « créneau » dans Form+. | **Demande écrite** (« Demandes à GFS ») |
| 16/11-2 Agendas Google et Outlook | **Calendar+ seul** | Même voie : leur lien .ics dans « Agendas en lien ». | **Fait** (0.14.0), sous réserve du CORS de chaque agenda |
| 16/11-3 SSO | Rien à construire | Le widget hérite déjà de la session Grist ; les liens .ics se lisent sans connexion. | **Clos** (`docs/etudes-idees.md`) |

## 03/12/2026, après-midi : ce qui manque face aux agendas du marché

Liste faite à la demande d'Antoine (« lister le reste des features qui pourraient manquer »), comparée à Google Agenda, Outlook, Apple, Notion Calendar et Cal.com. Sa réponse du même jour : la corbeille et les raccourcis sont faits (0.33.0) ; **les événements périodiques, oui** ; le reste attend.

11. **Événements périodiques.** → Lancé (0.35.0) : colonnes « Répétition » et « Fin de la répétition », ajoutées au premier geste.
12. **Aller à une date** (un clic sur le titre de la période ouvre un petit calendrier ; touche G chez Google). → Expliqué à Antoine, en attente de sa réponse.
13. **Créer en tirant sur la grille** (de 9 h à 11 h, ou sur plusieurs jours dans le Mois). → Expliqué à Antoine, en attente ; correctif du kit, donc demande à GFS.
14. **En attente** : modifier dans la fiche ; dupliquer (Ctrl+D) ; copier-coller un événement ; imprimer ou PDF ; pièces jointes dans la fiche ; chevauchements signalés ; ajout rapide en phrase ; vue à 3 ou 4 jours (kit) ; vue par personne ou par salle (kit) ; trouver un créneau libre ; second fuseau horaire (kit).
15. **Ailleurs, à noter pour la suite** : rappels automatiques et invitations aux participants (Automation+, Form+) ; page de réservation (Form+) ; synchronisation Google ou Outlook dans les deux sens (impossible sans relais) ; vider la corbeille seule après 30 jours (Automation+, si un jour) ; hors ligne et appli mobile (Grist ne les offre pas).

## 03/12/2026

1. **Curseur** : pas fan de la croix. → Carte : « Flèche normale » (fait, 0.16.0).
2. **Couleurs plus punchy, modernes, fluides**, et les thèmes de GFS dans GFS. → Fait (0.16.0, `css/vif.css`) ; les thèmes de GFS passent déjà par l'ambiance du kit.
3. **Plusieurs calendriers**, ajoutés depuis la liste de gauche. → Fait (0.16.0, « Ajouter un agenda »).
4. **Une couleur par agenda**. → Fait (0.16.0, `cal_colors`).
5. **Types d'événements définis par la personne, et récap du temps par type**, par jour, semaine, mois. → Types : une colonne Choix (« Ajouter un attribut »), rôle Couleur ; récap : carte « Dans le widget, affiché », fait (0.16.0, « Temps passé »).
6. **Lien public type formulaire (Form+) pour réserver des créneaux** sur nos disponibilités réelles. → Étude mesurée (`docs/etudes-idees.md`, section 3).
7. **Le bouton « Save » de Grist** : ne pas avoir à cliquer dessus ; le widget gère tout, indépendamment des filtres de Grist. → Fait (0.16.0) : les réglages s'écrivent dans la vue ; les filtres de Grist n'ont jamais compté (lecture par `fetchTable`).
8. **Ne pas afficher les catégories ou étiquettes vides** (« Category : No value »). → Fait (0.16.0).
9. **« Période », c'est quoi ?** → Devenue la case « Masquer ce qui est passé » ; décochée, les événements passés sont estompés (0.16.0).
10. **Notifications** : dans le widget par défaut, push si la personne l'accepte, un format lisible par GFS qui les montre toutes, filtrables. → Proposition (`docs/etudes-idees.md`, section 5) et demande à GFS.

## 02/12/2026

1. **Lien avec Tuesday pour caler des tâches sur l'agenda.** Un moyen de faire le lien avec Tuesday pour placer des tâches dans le calendrier.
2. **Lien avec Automation+ pour déplacer certaines choses.** Se servir d'Automation+ pour déplacer automatiquement certains éléments.
3. **Options de rappels.** Replacer automatiquement une tâche ou un événement à une date donnée.
4. **Les tâches dans la description de l'événement.** Pouvoir mettre des tâches dans la description d'un événement.
5. **Une vue Gantt.** Ajouter une vue Gantt.
6. **Importer et exporter en direct avec d'autres agendas.** Pouvoir importer et exporter en live sur d'autres agendas, avec des liens comme chez Google (liens d'abonnement iCal / `.ics`).

À voir :

- (1) Tuesday monte déjà le module du calendrier comme sa vue Calendrier ; l'idée porte sur le chemin inverse ou croisé (des tâches de Tuesday posées dans l'agenda de Calendrier+). Une app n'importe jamais une autre app : le lien passe par la donnée de Grist (tables, références), à accorder avec Tuesday et GFS.
- (2) et (3) Le plan met les automatisations et les rappels hors périmètre (Form+, Automation+) : carte de décision avant tout cadrage.
- (4) À préciser : une liste de tâches cochables dans la description, ou des références vers des tâches (Tuesday) ?
- (5) Une nouvelle vue touche le module, qui est dans le kit : ce serait une demande à GFS (« Demandes à GFS » de `GFS-ETAT.md`).
- (6) Prolonge l'idée du 16/11 sur les agendas Google et Outlook. Le plan prévoit déjà en V2 un export `.ics` ponctuel ; le « en direct » demande un lien d'abonnement servi en continu, donc un service hors du widget (GitHub Pages ne sert que des fichiers fixes, et le widget ne tourne que quand la page Grist est ouverte). L'import d'un agenda externe se heurte au CORS : à mesurer dans le labo. Carte de décision avant tout cadrage.

## 16/11/2026

1. **Page de réservation publique type Cal.com.** Choisir un créneau, puis remplir un formulaire (nom, e-mail, notes, invités), probablement par un formulaire.
2. **Connexion aux agendas existants.** Étudier le lien avec Google Agenda et Outlook (prolongée le 02/12 : import et export en direct par liens d'abonnement).
3. **SSO.** Étudier la faisabilité (CORS ?), à tester avec un SSO Google.

À voir : hors du périmètre du plan (formulaires et automatisations = Form+ et Automation+) ; carte de décision avant tout cadrage.
