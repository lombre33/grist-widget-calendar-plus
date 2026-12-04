// Ce que la fiche et le volet montrent des lignes citées par une Référence (Personne, Lieu, attributs aux valeurs prises dans une table) : leur texte, et pour un attribut, le logo
// de chaque valeur (retour d'Antoine du 04/12, point 6 : « définir les attributs qui peuvent être ou avoir un logo rattaché à eux » ; une valeur prise dans une table a son logo
// dans une colonne Image de cette table, règle d'interopérabilité du 04/12). Une lecture par table visée. Sorti de source.js.
import { rowsOf } from './model.js';
import { baseType } from './dates.js';
import { unnamed } from './unnamed.js';
import { VALUES_TABLE, readValueLogos, valuesInfo } from './value-logos.js';

// La colonne affichée d'une Référence, ou la première colonne de texte de la table visée.
export function shownColumn(model, column) {
  const target = model.tables[column.target];
  if (!target) return null;
  if (column.visible && target.columns.some(c => c.id === column.visible)) return column.visible;
  return target.columns.find(c => baseType(c.type) === 'Text')?.id ?? null;
}

export function labelsOf(rows, colId) {
  const labels = new Map();
  for (const row of rows) {
    const value = colId ? row[colId] : null;
    labels.set(row.id, value === null || value === undefined || value === '' ? unnamed(row.id) : String(value));
  }
  return labels;
}

// Les colonnes Image (Pièces jointes, de données) d'une table.
export const imageColumns = (model, tableId) => (model?.tables?.[tableId]?.columns ?? []).filter(c => baseType(c.type) === 'Attachments' && !c.isFormula);

// La colonne des logos des valeurs d'un attribut à Référence : celle réglée (presentation.logos, '' : aucune), sinon la première colonne Image de la table visée, sinon aucune.
export function logoColumnOf(model, column, presentation) {
  const images = imageColumns(model, column?.target);
  const chosen = presentation?.logos?.[column?.id];
  if (chosen === '') return null;
  return images.find(c => c.id === chosen)?.id ?? images[0]?.id ?? null;
}

// La première image de chaque ligne : Map(numéro de ligne → numéro de pièce jointe).
export function logosOf(rows, colId) {
  const logos = new Map();
  for (const row of rows) {
    const value = row[colId];
    const id = (Array.isArray(value) ? value.slice(value[0] === 'L' ? 1 : 0) : [value]).find(item => Number.isInteger(item) && item > 0);
    if (id) logos.set(row.id, id);
  }
  return logos;
}

// Les lignes qu'un attribut propose quand ses choix sont limités (`rule` : { column, value }, choiceFilters d'agenda-templates.js) : Set des numéros, ou null (toutes). Une colonne
// absente de la table visée ne limite rien.
export function allowedRows(rows, rule) {
  if (!rule || !(rows ?? []).some(row => Object.hasOwn(row, rule.column))) return null;
  return new Set(rows.filter(row => row[rule.column] === rule.value).map(row => row.id));
}

// Le texte des lignes citées par chaque colonne Référence donnée, et les logos des valeurs des attributs (`withLogos` : les colonnes qui en ont). Une table illisible donne null.
// `filters` : { colId : { column, value } }, les choix limités (les salles d'une table des lieux, consigne 017).
// Rend { labels: Map(colId → Map(id → texte) | null), logos: Map(colId → Map(id → pièce jointe)), allowed: Map(colId → Set(id)) }.
export async function refReads(state, port, columns, withLogos = new Set(), filters = {}) {
  const rowsByTable = new Map();
  const read = async tableId => {
    if (!rowsByTable.has(tableId)) {
      try { rowsByTable.set(tableId, rowsOf(await port.fetchTable(tableId))); } catch (error) { rowsByTable.set(tableId, null); }
    }
    return rowsByTable.get(tableId);
  };
  const labels = new Map();
  const logos = new Map();
  const allowed = new Map();
  for (const column of columns) {
    if (!column?.target) continue;
    const rows = await read(column.target);
    labels.set(column.id, rows ? labelsOf(rows, shownColumn(state.model, column)) : null);
    const logo = withLogos.has(column.id) ? logoColumnOf(state.model, column, state.presentation) : null;
    if (rows && logo) logos.set(column.id, logosOf(rows, logo));
    const only = rows ? allowedRows(rows, filters?.[column.id]) : null;
    if (only) allowed.set(column.id, only);
  }
  return { labels, logos, allowed };
}

// Les logos des valeurs tapées (value-logos.js), lus dans la table des valeurs quand elle existe et qu'elle est la nôtre : { rows, logos: Map(colId → Map(valeur → pièce jointe)) }.
// Illisible ou absente : rien, sans erreur.
export async function typedLogos(state, port) {
  const info = valuesInfo(state.model?.tables);
  if (!info.exists || info.refusal) return { rows: [], logos: new Map() };
  try {
    const rows = rowsOf(await port.fetchTable(VALUES_TABLE));
    return { rows, logos: readValueLogos(rows) };
  } catch (error) {
    return { rows: [], logos: new Map() };
  }
}
