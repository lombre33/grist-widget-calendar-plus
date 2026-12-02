# Idées d'Antoine pour la suite

Le point unique où l'on note les idées d'Antoine pour Calendrier+, au fil de l'eau. Une idée notée ici **n'est pas décidée** : celle qui sort du plan (`docs/plan.md`, section « Hors périmètre ») passe d'abord par une carte de décision, et rien n'est codé avant le choix d'Antoine.

Pour ajouter une idée : une ligne datée dans la section du jour (la plus récente en haut), formulée comme Antoine l'a dite, puis une note « À voir » si elle touche le plan, le kit ou une autre app.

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
