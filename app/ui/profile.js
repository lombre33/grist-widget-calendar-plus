// Le profil d'interface (fil « Simplifier l'agenda pour un usage métier », décisions d'Antoine du 03/12/2026) : sur une page de Grist dédiée (l'agenda des événements innovation
// du PUI, par exemple), on masque ce qui ne sert pas. Deux listes d'éléments masqués :
// - « Pour tous » : un réglage de la vue (`cal_ui`), écrit au seul geste de qui peut modifier le document, avec Annuler ; chaque widget posé sur une page garde le sien.
// - « Pour moi » : dans le navigateur de la personne (`cal_ui_me`), par table lue ; il ne fait que masquer davantage.
// Le bouton « Simplifier l'affichage… » de la roue ne se masque jamais : on peut toujours revenir en arrière. Pur : aucun Grist, aucun DOM, sauf la lecture et l'écriture du navigateur.
import { isPlainObject, readStore, writeStore } from '../side/store.js';

export const OPTION_UI = 'cal_ui';
export const MINE_KEY = 'cal_ui_me';

// Les éléments qu'on peut masquer, rangés par endroit (l'ordre de la fenêtre).
export const ELEMENTS = Object.freeze([
  { key: 'search', group: 'bar' }, { key: 'undo', group: 'bar' }, { key: 'mode', group: 'bar' }, { key: 'past', group: 'bar' }, { key: 'undated', group: 'bar' }, { key: 'create', group: 'bar' }, { key: 'export', group: 'bar' },
  { key: 'view-jour', group: 'views' }, { key: 'view-semaine', group: 'views' }, { key: 'view-personnalisee', group: 'views' }, { key: 'view-mois', group: 'views' }, { key: 'view-annee', group: 'views' }, { key: 'view-liste', group: 'views' },
  { key: 'view-gantt', group: 'views' },
  { key: 'side', group: 'side' }, { key: 'month', group: 'side' }, { key: 'rubrics', group: 'side' },
  { key: 'recap', group: 'side' },
  { key: 'trashBin', group: 'gear' },
  { key: 'postpone', group: 'card' }, { key: 'person', group: 'card' }, { key: 'trash', group: 'card' }, { key: 'repeat', group: 'card' }, { key: 'times', group: 'card' },
]);
export const GROUPS = Object.freeze(['bar', 'views', 'side', 'gear', 'card']);
const KEYS = ELEMENTS.map(element => element.key);
const VIEW_KEYS = KEYS.filter(key => key.startsWith('view-'));

// Le profil « agenda d'événements » (la maquette de l'agenda PUI) : les cartes et la liste, sans les outils de l'agenda de tous les jours.
// « Superposer » (quitté la roue le 03/12) et « Afficher dans Grist » (quitté la fiche le 04/12) ne sont plus proposés : leur case ne changeait rien (recette du 04/12).
// Les outils de qui gère l'agenda (« Colonnes et attributs… », « Ajouter un attribut », la rubrique « Agendas » et son « Ajouter un agenda », recette du 04/12) ne se masquent jamais (retour du porteur du 04/12 : « Gérer les attributs a disparu ») :
// ils se grisent, avec leur raison, pour qui n'a pas le droit de modifier le document. Une liste enregistrée qui les nomme encore est lue sans eux (cleanHidden).
export const EVENTS_PROFILE = Object.freeze(['mode', 'undated', 'view-jour', 'view-personnalisee', 'view-gantt', 'recap', 'postpone', 'person']);

// Une liste lue (réglage de la vue, navigateur, d'une autre version) : les seules clés connues, sans doublon, dans l'ordre de la fenêtre. Toutes les vues masquées ne se peut pas :
// les vues retombent toutes visibles.
export function cleanHidden(raw) {
  const list = Array.isArray(raw) ? raw : [];
  const kept = KEYS.filter(key => list.includes(key));
  return VIEW_KEYS.every(key => kept.includes(key)) ? kept.filter(key => !VIEW_KEYS.includes(key)) : kept;
}

// Montrer ou masquer un élément ; masquer la dernière vue visible ne fait rien (rend la même liste).
export function toggled(list, key) {
  const clean = cleanHidden(list);
  if (!KEYS.includes(key)) return clean;
  if (clean.includes(key)) return clean.filter(k => k !== key);
  const next = cleanHidden([...clean, key]);
  return next.includes(key) ? next : clean;
}

// Une liste dont seuls les éléments `keys` changent : ceux de `next` y remplacent ceux qu'elle avait, les autres restent (la roue et le « ⋯ » d'un agenda règlent chacun leurs endroits).
export const scoped = (list, keys, next) => cleanHidden([...cleanHidden(list).filter(key => !keys.includes(key)), ...cleanHidden(next).filter(key => keys.includes(key))]);

export const sameList = (a, b) => JSON.stringify(cleanHidden(a)) === JSON.stringify(cleanHidden(b));

// Ce qui est masqué à l'écran : « Pour tous » et « Pour moi » ensemble. Jamais toutes les vues : les vues de « Pour moi » tombent alors.
export function combined(page, mine) {
  const forAll = cleanHidden(page);
  let own = cleanHidden(mine);
  if (VIEW_KEYS.every(key => forAll.includes(key) || own.includes(key))) own = own.filter(key => !VIEW_KEYS.includes(key));
  return new Set([...forAll, ...own]);
}

export const viewKey = view => `view-${view}`;

// La vue à montrer : celle demandée si elle n'est pas masquée, sinon la première vue que le module dessine et que le profil laisse ; null quand rien ne change.
export function allowedView(view, ready, hidden) {
  if (!view || !hidden.has(viewKey(view))) return null;
  return ready.find(v => !hidden.has(viewKey(v))) ?? null;
}

// « Pour moi », par table lue (`scope` : la table, ou « demo ») : { table: [clés] } dans le navigateur.
const readAll = storage => readStore(storage, MINE_KEY, isPlainObject, {});
export const readMine = (storage, scope) => cleanHidden(readAll(storage)[scope ?? 'demo']);
export function writeMine(storage, scope, list) {
  const all = { ...readAll(storage) };
  const clean = cleanHidden(list);
  if (clean.length) all[scope ?? 'demo'] = clean; else delete all[scope ?? 'demo'];
  writeStore(storage, MINE_KEY, all);
}

// Pourquoi « Pour tous » est grisé : la vue n'est pas prête, ou Grist ne donne pas l'accès complet (mesuré dans le labo : en « Lire la table », la vue n'est jamais prête).
export function pageProblem(status) {
  if (status === 'ready') return null;
  return status === 'access' ? 'status.access' : 'menu.notReady';
}
