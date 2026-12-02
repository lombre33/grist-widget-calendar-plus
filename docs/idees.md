# Idées d'Antoine pour la suite

Le point unique où l'on note les idées d'Antoine pour Calendrier+, au fil de l'eau. Une idée notée ici **n'est pas décidée** : celle qui sort du plan (`docs/plan.md`, section « Hors périmètre ») passe d'abord par une carte de décision, et rien n'est codé avant le choix d'Antoine.

Pour ajouter une idée : une ligne datée dans la section du jour (la plus récente en haut), formulée comme Antoine l'a dite, puis une note « À voir » si elle touche le plan, le kit ou une autre app.

## Tri du 02/12/2026 : où se fait chaque idée

Trié le 02/12 à la demande d'Antoine (« lancer les idées en attente »). Sa réponse à la carte du même jour : « toutes, dans l'ordre le plus cohérent ». Ordre suivi : d'abord ce que Calendrier+ fait seul, puis le module (GFS), puis les liens par la donnée, puis les études.

| Idée | Où elle se fait | Ce qui est possible | État |
|---|---|---|---|
| 02/12-4 Tâches dans la description | **Calendar+ seul** (l'hôte) | Un rôle « Description » (colonne texte existante, jamais créée) ; les lignes `- [ ]` et `- [x]` deviennent des cases à cocher dans la fiche ; cocher réécrit la cellule, avec Annuler / Rétablir. | **Fait** (0.10.0) ; la table Événements proposée gagne la colonne Description |
| 02/12-3 Rappels | **Calendar+ seul** pour le geste, **Automation+** pour l'automatique | Dans la fiche, « Reporter » : demain, lundi prochain, +1 semaine ou un jour choisi (écrit Début et Fin, heure et durée gardées). Le report automatique à une date demande un moteur qui tourne page fermée : Automation+. | **Geste fait** (0.10.0) ; l'automatique va avec Automation+ |
| 02/12-6 Export (ponctuel) | **Calendar+ seul** (V2 du plan) | Exporter la vue filtrée en fichier `.ics`, chargé au premier usage. | **Fait** (0.10.0, roue « Exporter en .ics ») |
| 02/12-5 Vue Gantt | **Demande à GFS** (module du kit) | Codée sur une copie de travail du kit et remise en correctif (voie du 01/12). | **Correctif 0006 prêt** (`docs/demandes-gfs/0006-*.patch`) ; dans Calendrier+ (0.11.0), « Gantt » est dans le menu des vues (touche G), grisé avec sa raison jusqu'au kit publié |
| 02/12-1 Lien avec Tuesday | **Par la donnée**, accord avec Tuesday et GFS | Calendar+ se pose déjà sur n'importe quelle table, donc sur celle des tâches de Tuesday. Voir l'agenda et les tâches ensemble = « plusieurs sources superposées » (V2 du plan). | **Fait** (0.13.0) : roue « Superposer une table », jusqu'à trois tables, en gris et en lecture seule ; une table de tâches avec une seule Échéance se pose sur ce jour. Rien à changer chez Tuesday |
| 02/12-2 Lien avec Automation+ | **Automation+** (via GFS) | Les règles (« déplacer tel élément quand… ») vivent dans Automation+ ; Calendar+ montre le résultat. Une demande à écrire, rien à coder ici. | **Demande écrite** (« Demandes à GFS » de `GFS-ETAT.md`) |
| 02/12-6 Import et export en direct | **Calendar+ seul**, liens directs (choix d'Antoine du 02/12 : pas de relais) | Lire les liens .ics à l'ouverture du widget ; l'export en direct demanderait un récepteur (un webhook de Grist ne parle à aucun agenda). | **Import fait** (0.14.0 « Agendas en lien », 0.15.0 « Importer un fichier .ics ») ; reste à essayer un vrai lien (CORS) ; export en direct impossible sans service (`docs/etudes-idees.md`) |
| 16/11-1 Réservation type Cal.com | **Form+** (via GFS) | Page publique hors Grist ; un champ « créneau » dans Form+. | **Demande écrite** (« Demandes à GFS ») |
| 16/11-2 Agendas Google et Outlook | **Calendar+ seul** | Même voie : leur lien .ics dans « Agendas en lien ». | **Fait** (0.14.0), sous réserve du CORS de chaque agenda |
| 16/11-3 SSO | Rien à construire | Le widget hérite déjà de la session Grist ; les liens .ics se lisent sans connexion. | **Clos** (`docs/etudes-idees.md`) |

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
