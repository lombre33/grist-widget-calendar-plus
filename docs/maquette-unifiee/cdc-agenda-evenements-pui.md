<!-- Cahier des charges tiré des notes de cadrage du 30/11/2026. Rédigé dans le fil de conception de la maquette unifiée. -->
# CDC : Agenda partagé des événements innovation (PUI Bordeaux)

**1. Objectif**
Rassembler et communiquer en un seul endroit tous les événements des fondateurs et des partenaires du PUI, en interne comme en externe (LinkedIn).

**2. Accès**
- **Public, lecture seule, sans compte** : l'agenda se consulte librement.
- **Intégrable** (embed) dans un site ou une page partenaire.
- **Back-office authentifié**, réservé à une liste blanche.

**3. Rôles**
- *Visiteur* : consulte, filtre.
- *Contributeur* : saisit un événement. Surtout les communicants, mais la saisie reste ouverte à d'autres.
- *Administrateur* : modère (si la modération est retenue), tient la liste blanche, voit la vue admin.

**4. Contenu d'un événement**
*Carte (ce qui se voit d'abord) :*
- Titre
- Date(s) et heure(s), plusieurs créneaux possibles
- Lieu, avec un lien vers la carte (Maps)
- Organisateur et son logo ; partenaires et leurs logos
- Public cible
- Visuels : logo, affiche, bannière
- Macro-événement de rattachement (ex. la Semaine de l'innovation)

*Détails (au clic) :*
- Description
- Lien d'inscription
- Catégorie : conférence, webinaire, salon…
- Thématique

**5. Vues**
- Agenda **Semaine**, **Mois**, **Année**.
- **Filtres** sur chaque champ (catégorie, thématique, organisateur, cible, macro-événement…).
- **Aperçu de l'export** avant de le produire.
- **Récap et statistiques**, pour le rapport d'activité.
- **Vue admin** : participant·es et indicateurs.

**6. Livrables (exports)**
- **PDF visuel « light »** pour LinkedIn : les cartes, sans fond, dans l'esprit des exemples donnés.
- **PDF détaillé** : tous les champs, sauf les champs techniques (catégorie, etc.).
- **Communication interne** vers les partenaires et les fondateurs.

**7. Parcours de saisie**
Saisie par formulaire, avec deux pistes à trancher : publication directe pour la liste blanche, ou modération avant publication.

**8. Participation**
- Retenu : la communication sur place (« com in situ »).
- A priori écartés : le suivi de la couverture et de la com ; « qui y va, pour soi et pour les autres ».

**9. Points à trancher**
1. **Macro-événement** : change-t-il la mise en page de l'export (DA propre à la Semaine de l'innovation) ? Est-il lui-même un événement, avec ses sessions dedans ?
2. **« Thématique lien chaf »** : je ne comprends pas « chaf ». Un référentiel de thématiques existant ?
3. **Participant·es** dans la vue admin : d'où viennent-ils ? Si l'inscription passe par un lien externe, l'agenda ne les connaît pas. Inscription dans Grist, ou simple nombre saisi ?
4. **Indicateurs** attendus : nombre d'événements par mois, par organisateur, par catégorie, participant·es ? À lister.
5. **Modération** : avec ou sans ?
6. **Lecture publique sans compte** : il faut un document Grist partagé publiquement en lecture, ou une page publiée à part. À vérifier sur l'instance de la DINUM.

**10. Ce que Calendar+ couvre, et ce qu'il confie**
- *Calendar+* : Semaine et Mois (déjà là) ; Année et Liste en cartes (nouvelles vues) ; fiche riche ; filtres ; aperçu de l'export.
- *Form+* : la saisie et la modération.
- *Publipostage+* : les PDF visuel et détaillé.
- *Grist-BI* : le récap et les statistiques.
- *Grist* : la liste blanche (règles d'accès) et le partage public.

## Mises à jour du 1er décembre 2026

- **Lecture publique sans compte et règles d'accès** (section 2, point 6) : hors du périmètre de Calendar+ pour l'instant ; ce sera un chantier dédié.
- **PDF et image des exports** (section 6) : fabriqués par Publipostage+ en fond, sans ouvrir son interface, sur un modèle par défaut installé avec Calendar+ (« Agenda du mois », « Agenda de la semaine ») que chacun peut remplacer (« Modifier le modèle »). Deux formats d'image, d'après les captures LinkedIn : *Mois en liste* et *Semaine en grille*, chacun avec son texte de post.
- **Statut** (modération) : Calendar+ écrit ce dont il a besoin, sur un geste et avec Annuler, sans dupliquer ce que font les autres apps.
- Points encore ouverts : 1 à 5 de la section 9.
