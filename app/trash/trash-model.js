// La corbeille des événements (demande d'Antoine du 03/12/2026, sur le modèle de celle de GFS et de Google Agenda) : « Mettre à la corbeille » ne retire pas la ligne, il écrit la
// date du geste dans une colonne « Supprimé le » de la table lue. Aucune table de plus (règle d'Antoine : le moins de tables possible) ; la colonne naît au premier geste, au clic,
// avec Annuler. Une ligne dont cette colonne est remplie n'est plus montrée ; la fenêtre « Corbeille » la restaure (la colonne se vide) ou la supprime définitivement (la ligne
// quitte la table, Annuler la remet telle quelle tant que la page reste ouverte). Rien n'est supprimé tout seul. Pur : aucun Grist, aucun DOM.
import { columnLabel } from '../grist/column-labels.js';
import { baseType } from '../grist/dates.js';
import { normalize } from '../grist/mapping.js';
import { parseWho } from '../provenance/provenance.js';

// Les noms qui désignent la colonne de la corbeille (accents, casse et ponctuation ignorés), en français et en anglais.
export const TRASH_NAMES = Object.freeze(['supprime le', 'supprime', 'supprimee le', 'date de suppression', 'mis a la corbeille', 'corbeille', 'deletedat', 'deleted at', 'deleted on', 'deleted',
  'trashed', 'trashed at', 'trash']);
const TYPES = ['DateTime', 'Date'];

const named = column => TRASH_NAMES.includes(normalize(column.label)) || TRASH_NAMES.includes(normalize(column.id));

// La colonne de la corbeille d'une table : la première colonne Date ou Date et heure qui porte un de ces noms. Rend { column, problem } : `problem` est la clé de texte qui grise
// « Mettre à la corbeille » (une colonne à formule se lit, mais ne s'écrit pas), ou null.
export function trashColumnOf(columns = []) {
  const column = columns.find(c => named(c) && TYPES.includes(baseType(c.type))) ?? null;
  return { column, problem: column?.isFormula ? 'trash.formula' : null };
}

// La colonne à créer au premier geste : en anglais dans les tables de Calendrier+ (`Calendrier_Events`, comme ses autres colonnes), sinon dans la langue de l'interface.
export function trashColumnPlan(tableId, language = 'fr') {
  // Le libellé suit la langue (recette du 04/12 : « colonne « DeletedAt » » se lisait dans une phrase française).
  if (/^Calendrier_/.test(String(tableId))) return { id: 'DeletedAt', label: columnLabel('DeletedAt', String(language).startsWith('en') ? 'en' : 'fr') };
  return String(language).startsWith('en') ? { id: 'Deleted_at', label: 'Deleted at' } : { id: 'Supprime_le', label: 'Supprimé le' };
}

// Un identifiant libre dans la table, comme Grist le ferait (« Supprime_le », puis « Supprime_le2 »…), pour envoyer la colonne et la date dans le même lot.
export function freeColumnId(base, columns = []) {
  const taken = new Set(columns.map(c => String(c.id).toLowerCase()));
  if (!taken.has(base.toLowerCase())) return base;
  let n = 2;
  while (taken.has(`${base}${n}`.toLowerCase())) n += 1;
  return `${base}${n}`;
}

export function addTrashColumnAction(tableId, { id, label }, zone = 'UTC') {
  return ['AddColumn', tableId, id, { type: `DateTime:${zone}`, label, isFormula: false }];
}

// Une ligne est-elle à la corbeille ? Sa colonne a une valeur (une date ; Grist rend un nombre de secondes).
export function isTrashed(row, colId) {
  if (!colId || !row) return false;
  const value = row[colId];
  return value !== null && value !== undefined && value !== '' && value !== 0 && value !== false;
}

// Les lignes montrées et celles de la corbeille.
export function splitTrash(rows = [], colId = null) {
  if (!colId) return { live: rows, trashed: [] };
  const live = [];
  const trashed = [];
  for (const row of rows) (isTrashed(row, colId) ? trashed : live).push(row);
  return { live, trashed };
}

// La valeur à écrire au geste : l'instant (secondes) pour une colonne Date et heure, le jour (minuit UTC, comme Grist garde une Date) pour une colonne Date.
export function trashValue(type, now = Date.now()) {
  if (baseType(type) !== 'Date') return Math.floor(now / 1000);
  const day = new Date(now);
  return Date.UTC(day.getFullYear(), day.getMonth(), day.getDate()) / 1000;
}

export const trashAction = (tableId, rowId, column, now = Date.now()) => ['UpdateRecord', tableId, rowId, { [column.id]: trashValue(column.type, now) }];
export const restoreAction = (tableId, rowId, colId) => ['UpdateRecord', tableId, rowId, { [colId]: null }];

// Supprimer définitivement (une ligne ou toute la corbeille) : `BulkRemoveRecord`, et de quoi la remettre telle quelle (`BulkAddRecord` avec les mêmes numéros et les valeurs de ses
// colonnes de données ; les formules se recalculent, les colonnes `GFS_` de GFS ne s'écrivent pas). Une liste de Grist (['L', …]) se remet comme elle est venue.
const kept = column => !column.isFormula && !String(column.id).startsWith('GFS_');
export function purgeSteps(tableId, rows = [], columns = []) {
  const ids = rows.map(row => row.id);
  const values = Object.fromEntries(columns.filter(kept).map(column => [column.id, rows.map(row => row[column.id] ?? null)]));
  return { action: ['BulkRemoveRecord', tableId, ids], undo: ['BulkAddRecord', tableId, ids, values] };
}

// La liste de la fenêtre : la dernière mise à la corbeille d'abord. `lines` : les lignes du module des mêmes lignes de Grist (titre, dates) ; `colId` : la colonne de la corbeille ;
// `byColId` : « Mis à la corbeille par », quand la personne peut la lire (app/provenance/) : `by` vaut alors { name, email } ou null. `agendas` : les agendas de la table
// (`Calendrier_Events`, par sa Référence `Agenda`) : [{ id, name }] ; chaque événement dit alors le sien (`agenda` : { id, name }, ou null). `byOf(item)` : la colonne « Mis à la
// corbeille par » que la personne lit pour cet événement (celle de son agenda), si elle diffère d'un agenda à l'autre.
export function trashItems(rows = [], lines = [], colId = null, byColId = null, { agendas = null, agendaColId = 'Agenda', byOf = null } = {}) {
  const byId = new Map(lines.map(line => [line.id, line]));
  const names = new Map((agendas ?? []).map(agenda => [agenda.id, agenda]));
  return rows.map(row => {
    const agenda = agendas ? names.get(Number(row[agendaColId])) ?? null : null;
    const by = byOf ? byOf(agenda) : byColId;
    return { id: row.id, line: byId.get(row.id) ?? null, deletedAt: Number(row[colId]) || 0, by: by ? parseWho(row[by]) : null, agenda: agenda ? { id: agenda.id, name: agenda.name } : null };
  }).sort((a, b) => b.deletedAt - a.deletedAt || a.id - b.id);
}

// Ce que la fenêtre filtre (demande d'Antoine du 04/12 : « la corbeille doit permettre de filtrer, rechercher et voir par agenda ») : `query` (le texte cherché), `agenda`
// ('all' ou le numéro d'un agenda), `kind` (le type, '' pour tous), `when` (le moment de la suppression : 'all', 'today', 'week', 'month', 'older'), `by` (qui l'a mis à la
// corbeille, par son adresse ou son nom, '' pour tout le monde).
export const NO_FILTER = Object.freeze({ query: '', agenda: 'all', kind: '', when: 'all', by: '' });
export const WHEN_CHOICES = Object.freeze(['all', 'today', 'week', 'month', 'older']);
const DAY = 86400;

// Un texte pour chercher : minuscules, sans accents, espaces resserrés.
export const searchable = text => String(text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const personKey = by => (by ? by.email || by.name || '' : '');

// Le moment de la suppression dans le choix `when` ; `now` : l'instant (millisecondes), `midnight` : le début du jour de la personne (millisecondes).
export function deletedWithin(seconds, when, { now = Date.now(), midnight = null } = {}) {
  if (when === 'all' || !WHEN_CHOICES.includes(when)) return true;
  const at = Number(seconds) * 1000;
  if (!at) return when === 'older';
  if (when === 'today') return at >= (midnight ?? new Date(new Date(now).setHours(0, 0, 0, 0)).getTime());
  if (when === 'week') return at >= now - 7 * DAY * 1000;
  if (when === 'month') return at >= now - 30 * DAY * 1000;
  return at < now - 30 * DAY * 1000;
}

// Ce qu'un événement de la corbeille donne à la recherche : titre, lieu, type, description, agenda, qui l'y a mis.
const haystack = item => searchable([item.line?.titre, item.line?.lieu, item.line?.categorie, item.line?.description, item.agenda?.name, item.by?.name, item.by?.email].filter(Boolean).join(' '));

// Les événements que le filtre garde, dans le même ordre ; chaque mot cherché doit s'y trouver.
export function filterItems(items = [], filter = NO_FILTER, clock = {}) {
  const words = searchable(filter.query).split(' ').filter(Boolean);
  return items.filter(item => (filter.agenda === 'all' || item.agenda?.id === Number(filter.agenda))
    && (!filter.kind || (item.line?.categorie ?? '') === filter.kind)
    && (!filter.by || personKey(item.by) === filter.by)
    && deletedWithin(item.deletedAt, filter.when, clock)
    && words.every(word => haystack(item).includes(word)));
}

// Le filtre resserre-t-il la liste au-delà de l'agenda choisi ? (la recherche, le type, le moment, la personne)
export const isNarrowed = (filter = NO_FILTER) => Boolean(searchable(filter.query) || filter.kind || filter.by || (filter.when && filter.when !== 'all'));

// Les choix des listes de la fenêtre, d'après tous les événements de la corbeille : les agendas, les types et les personnes, chacun avec son nombre, dans l'ordre des noms.
export function filterChoices(items = []) {
  const count = (key, label) => (map, item) => {
    const k = key(item);
    if (k === null || k === undefined || k === '') return map;
    const entry = map.get(k) ?? { value: k, label: label(item), count: 0 };
    entry.count += 1;
    return map.set(k, entry);
  };
  const sorted = map => [...map.values()].sort((a, b) => String(a.label).localeCompare(String(b.label), 'fr'));
  return {
    agendas: sorted(items.reduce(count(item => item.agenda?.id, item => item.agenda?.name), new Map())),
    kinds: sorted(items.reduce(count(item => item.line?.categorie, item => item.line?.categorie), new Map())),
    people: sorted(items.reduce(count(item => personKey(item.by), item => item.by?.name || item.by?.email), new Map())),
  };
}
