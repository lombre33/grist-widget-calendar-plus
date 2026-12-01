# Correctifs du module du calendrier, prêts pour GFS

Le module du calendrier est dans le kit (`lombre33/grist-factory-kit`, `js/calendrier/`, `css/calendrier.css`) et seul GFS pousse dans le kit. Choix du porteur du 01/12/2026 (« Je code, GFS pousse ») : ce dépôt code et essaie les changements du module sur une copie de travail du kit, puis les remet ici en correctifs `git format-patch`, cités dans « Demandes à GFS » de `GFS-ETAT.md`. Calendrier+ ne monte la nouvelle version qu'une fois le kit publié.

## Appliquer

Depuis le dépôt du kit, sur le commit de base indiqué, dans l'ordre des numéros (chacun suppose le précédent) :

```sh
git checkout <base>
git am -3 /chemin/vers/grist-widget-calendar-plus/docs/demandes-gfs/0001-*.patch /chemin/vers/grist-widget-calendar-plus/docs/demandes-gfs/0002-*.patch
npm test && npm run test:fuseaux && KIT_ONLY=calendrier npm run test:navigateur
```

Le numéro de version, `KIT_VERSION` et l'étiquette restent à GFS : l'entrée du `CHANGELOG.md` est titrée « Prochaine version ».

## Les correctifs

| N° | Base | Ce qui change | Pourquoi | Essais (mesurés ici) |
|---|---|---|---|---|
| 0001 | `bdf0a6a` (kit 0.32.0) | `options.barre: false`, `etat()`, `naviguer`, `changerVue`, `basculerPlateau` ; `onEtat` porte l'état complet (`titre`, `debut`, `fin`, `sansDate`, `plateau` en plus de `vue` et `jourCourant`) ; `onOuvrir(id, { ancre })` ; `options.saisie: 'hote'` et `onCreer({ debut, fin, ancre })` avec la case marquée ou un bloc fantôme dans la grille horaire. Tout est additif : Tuesday ne voit rien changer. | Maquette v4.1 (lots B et C de `docs/plan.md`, section 8) : une barre unique dessinée par l'hôte, la fiche d'un événement en bulle près de lui, la création dans la bulle de l'hôte. | Kit : 812 essais sous Node (811 réussis, 1 sauté), les 80 du calendrier sous trois fuseaux, 96 vérifications du calendrier dans Chromium dont 17 nouvelles (`navigateur/scenarios-calendrier-hote.mjs`) ; 16 des 17 échouent sur la 0.32.0. |
| 0002 | 0001 appliqué | Options `plageHoraire`, `weekEnds: false`, `formatHeure: 'lisible'`, `numerosSemaine: false`, `heureDansLeMois: false` (sans elles, rien ne change). Pour tous les hôtes : lignes de demi-heure, ligne de l'heure, heure de fin dans les blocs d'au moins 45 minutes, étirer un bloc (poignée, ou Maj + ↓ / ↑ ; par `onDeplacer`, refusé il revient), le clavier gardé sur l'événement après un redessin. | Maquette v4.1 : la grille des heures v4 (journée réglable, week-ends, demi-heures, ligne de l'heure, heures « 9 h 30 ») et étirer un bloc, avec les réglages du menu des vues (week-ends, numéros de semaine, heure dans le mois). | Kit : 819 essais sous Node, les 88 du calendrier sous trois fuseaux, 110 vérifications du calendrier dans Chromium dont 14 nouvelles (`navigateur/scenarios-calendrier-grille.mjs`) ; 13 des 14 échouent sur le 0001 seul. |
