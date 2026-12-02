# Correctifs du module du calendrier, prêts pour GFS

Le module du calendrier est dans le kit (`lombre33/grist-factory-kit`, `js/calendrier/`, `css/calendrier.css`) et seul GFS pousse dans le kit. Choix du porteur du 01/12/2026 (« Je code, GFS pousse ») : ce dépôt code et essaie les changements du module sur une copie de travail du kit, puis les remet ici en correctifs `git format-patch`, cités dans « Demandes à GFS » de `GFS-ETAT.md`. Calendrier+ ne monte la nouvelle version qu'une fois le kit publié.

## Appliquer

Depuis le dépôt du kit, sur le commit de base indiqué, dans l'ordre des numéros (chacun suppose le précédent) :

```sh
git checkout f1bdc4f   # kit 0.37.0 : 0001 à 0005 y sont (0.33.0 à 0.37.0, consignes 001 et 002 de GFS)
git am -3 /chemin/vers/grist-widget-calendar-plus/docs/demandes-gfs/0006-*.patch   # le prochain, quand il existera
npm test && npm run test:fuseaux && KIT_ONLY=calendrier npm run test:navigateur
```

Les correctifs 0001 à 0005 sont publiés (kit 0.33.0 à 0.37.0) ; leurs fichiers restent ici pour mémoire.

Le numéro de version, `KIT_VERSION` et l'étiquette restent à GFS : l'entrée du `CHANGELOG.md` est titrée « Prochaine version ».

## Les correctifs

| N° | Base | Ce qui change | Pourquoi | Essais (mesurés ici) |
|---|---|---|---|---|
| 0001 | `bdf0a6a` (kit 0.32.0) | `options.barre: false`, `etat()`, `naviguer`, `changerVue`, `basculerPlateau` ; `onEtat` porte l'état complet (`titre`, `debut`, `fin`, `sansDate`, `plateau` en plus de `vue` et `jourCourant`) ; `onOuvrir(id, { ancre })` ; `options.saisie: 'hote'` et `onCreer({ debut, fin, ancre })` avec la case marquée ou un bloc fantôme dans la grille horaire. Tout est additif : Tuesday ne voit rien changer. | Maquette v4.1 (lots B et C de `docs/plan.md`, section 8) : une barre unique dessinée par l'hôte, la fiche d'un événement en bulle près de lui, la création dans la bulle de l'hôte. | Kit : 812 essais sous Node (811 réussis, 1 sauté), les 80 du calendrier sous trois fuseaux, 96 vérifications du calendrier dans Chromium dont 17 nouvelles (`navigateur/scenarios-calendrier-hote.mjs`) ; 16 des 17 échouent sur la 0.32.0. |
| 0002 | 0001 appliqué | Options `plageHoraire`, `weekEnds: false`, `formatHeure: 'lisible'`, `numerosSemaine: false`, `heureDansLeMois: false` (sans elles, rien ne change). Pour tous les hôtes : lignes de demi-heure, ligne de l'heure, heure de fin dans les blocs d'au moins 45 minutes, étirer un bloc (poignée, ou Maj + ↓ / ↑ ; par `onDeplacer`, refusé il revient), le clavier gardé sur l'événement après un redessin. | Maquette v4.1 : la grille des heures v4 (journée réglable, week-ends, demi-heures, ligne de l'heure, heures « 9 h 30 ») et étirer un bloc, avec les réglages du menu des vues (week-ends, numéros de semaine, heure dans le mois). | Kit : 819 essais sous Node, les 88 du calendrier sous trois fuseaux, 110 vérifications du calendrier dans Chromium dont 14 nouvelles (`navigateur/scenarios-calendrier-grille.mjs`) ; 13 des 14 échouent sur le 0001 seul. |
| 0003 | `b595243` (kit 0.34.0, avec 0001 et 0002) | Lignes : `categorie`, `lieu`. Options : `vue: 'annee'` et `'liste'`, `modeSemaine: 'evenements'` (Semaine et Jour en colonnes de cartes, onglets sous 900 px de large), `fuseau` ; `etat()` et `onEtat` portent `vues`. Pour tous les hôtes : l'en-tête des jours v4 (nom court, numéro en grand, clic vers le jour), le coin sans numéro de semaine quand l'hôte a sa barre, la bande « Journée », la première heure écrite en haut de la grille. La barre du module garde ses trois vues. | Maquette v4.1, lot D de `docs/plan.md` (section 8) : les vues Année et Liste, le mode « Événements » (les cartes de l'agenda des événements innovation), l'en-tête de semaine v4 et l'étiquette de la première heure, coupée en haut de la grille. | Kit : 834 essais sous Node (833 réussis, 1 sauté), les 102 du calendrier sous trois fuseaux (7 échouent sur la 0.34.0), 134 vérifications du calendrier dans Chromium dont 24 nouvelles (`navigateur/scenarios-calendrier-vues.mjs`, contrastes des trois vues dans `scenarios-calendrier-rendu.mjs`) ; 33 des 134 échouent sur la 0.34.0. |
| 0004 | 0003 appliqué | Rien ne change dans l'API. Pour tous les hôtes : le Mois, la Semaine et le Jour ne posent plus `role="row"` ni `role="columnheader"` hors d'un tableau ; les onglets des jours (cadre étroit, mode « Événements ») suivent le motif des onglets de l'ARIA (seul l'onglet courant sur le chemin de Tab ; ←, →, Début, Fin ; le focus suit ; la touche est prise, `preventDefault`). Noyau : `ongletVoisin`. | Auto-audit de la V1 : l'audit gwaudit (axe-core, à l'exécution) relève deux fautes critiques d'accessibilité dans la grille du Mois (`aria-required-parent`, `aria-required-children`), les mêmes en Semaine et en Jour, et des boutons de jour en `columnheader` (`aria-allowed-role`) ; les onglets du 0003 ne se pilotaient pas aux flèches. | Kit : 835 essais sous Node (834 réussis, 1 sauté), les 103 du calendrier sous trois fuseaux, 136 vérifications du calendrier dans Chromium dont 2 nouvelles (`navigateur/scenarios-calendrier-vues.mjs`) ; les 2, et l'essai Node de `ongletVoisin`, échouent sur le 0003 seul. axe-core : 0 faute dans 20 écrans de Calendrier+ (six vues, panneau, bulles, menus, sombre, anglais). |
| 0005 | 0004 appliqué | **Touche toutes les apps** : le titre d'une fenêtre de `ModalBase` est un `<h2>` (il était `<h3>`), même apparence (`.pp-modal-header h2`). Une app qui stylait ou cherchait `.pp-modal-header h3` passe à `h2`. | Auto-audit de la V1 : avec un titre de niveau 1 dans la page (la période de Calendrier+), la fenêtre « Table et colonnes » sautait du niveau 1 au niveau 3 (RGAA 9.1, axe-core `heading-order`, relevé par gwaudit). | Kit : 835 essais sous Node, 1024 vérifications dans Chromium (toute la suite, une nouvelle : la fenêtre libre) ; la nouvelle échoue sans le correctif. Calendrier+ : 45 essais dans Chromium. |

## Hors du kit (01/12/2026)

Deux demandes qui ne touchent pas le kit, mais GFS lui-même (son catalogue, son contrat) :

- `manifeste-calendrier.json` : le manifeste de Calendrier+ au catalogue de GFS (id `calendrier`, inscrit le 02/12, consigne 003), avec `actions.personnes` : `choisir` pour « Choisir dans l'annuaire » (0.8.0) et `reference` pour « Nouvel attribut › Personne » (0.10.0, consigne 004). Il redit celui de GFS.
- `annuaire-reference.md` : l'avenant pour que « Nouvel attribut › Personne » soit une Référence vers la table des personnes d'un annuaire (décision du porteur du 01/12) : **accordé** le 02/12 sous la forme « formule limitée » (consigne 004 de GFS, kit 0.38.0), fait en 0.10.0.
