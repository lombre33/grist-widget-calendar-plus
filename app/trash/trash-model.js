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
// `byColId` : « Mis à la corbeille par », quand la personne peut la lire (app/provenance/) : `by` vaut alors { name, email } ou null.
export function trashItems(rows = [], lines = [], colId = null, byColId = null) {
  const byId = new Map(lines.map(line => [line.id, line]));
  return rows.map(row => ({ id: row.id, line: byId.get(row.id) ?? null, deletedAt: Number(row[colId]) || 0, by: byColId ? parseWho(row[byColId]) : null }))
    .sort((a, b) => b.deletedAt - a.deletedAt || a.id - b.id);
}
