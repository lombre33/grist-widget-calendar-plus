// Les tables et colonnes du document, lues dans `_grist_Tables` et `_grist_Tables_column` (accès complet) : type, choix et leurs couleurs, colonne affichée d'une Référence, formule ou non.
// `fetchTable` rend des colonnes ({ id: [...], colId: [...] }) ; `rowsOf` les remet en lignes. Pur : aucun Grist, aucun DOM.
import { baseType } from './dates.js';
import { ownLabel } from './column-labels.js';

export function rowsOf(table) {
  if (Array.isArray(table)) return table;
  if (!table || typeof table !== 'object' || !Array.isArray(table.id)) return [];
  const names = Object.keys(table);
  return table.id.map((_, i) => Object.fromEntries(names.map(name => [name, table[name]?.[i]])));
}

export function parseOptions(raw) {
  if (raw && typeof raw === 'object') return raw;
  if (typeof raw !== 'string' || !raw) return {};
  try {
    const value = JSON.parse(raw);
    return value && typeof value === 'object' ? value : {};
  } catch (error) {
    return {};
  }
}

// Les colonnes que l'app ne propose jamais : celles de Grist (tri manuel, aides) et celles que GFS pose lui-même (`GFS_Auteur`, consigne 016 : ni lues ni écrites).
export const isHidden = colId => colId === 'manualSort' || /^gristHelper_/.test(String(colId)) || /^GFS_/.test(String(colId));
export const targetTable = type => (/^(Ref|RefList):/.test(String(type || '')) ? String(type).slice(String(type).indexOf(':') + 1) : null);

function choicesOf(options) {
  const list = Array.isArray(options.choices) ? options.choices.map(String) : [];
  const styles = options.choiceOptions && typeof options.choiceOptions === 'object' ? options.choiceOptions : {};
  return list.map(value => ({ value, fill: styles[value]?.fillColor ?? null, text: styles[value]?.textColor ?? null }));
}

// Une colonne de `_grist_Tables_column` telle que l'app la lit ; byId : les colonnes par leur numéro, pour retrouver la colonne affichée d'une Référence.
function columnFrom(meta, byId) {
  const visible = meta.visibleCol ? byId.get(meta.visibleCol) : null;
  return {
    // trigger : une colonne de données à formule déclenchée (remplie par Grist à la création ou à un changement).
    // ref : le numéro de la colonne dans `_grist_Tables_column` (`visibleCol` d'une Référence vers elle).
    id: meta.colId, ref: meta.id, label: meta.label || meta.colId, gristLabel: meta.label || meta.colId, type: meta.type || 'Any', isFormula: Boolean(meta.isFormula) && Boolean(meta.formula), trigger: !meta.isFormula && Boolean(meta.formula),
    choices: ['Choice', 'ChoiceList'].includes(baseType(meta.type)) ? choicesOf(parseOptions(meta.widgetOptions)) : [],
    target: targetTable(meta.type), visible: visible ? visible.colId : null, position: meta.parentPos ?? 0,
    // widget : le widget de cellule (« HyperLink » pour un Lien), ou null.
    widget: typeof parseOptions(meta.widgetOptions).widget === 'string' ? parseOptions(meta.widgetOptions).widget : null,
    // options : les options de cellule telles que Grist les garde (couleurs des choix, alignement…), pour qu'une modification des valeurs n'en perde aucune.
    options: parseOptions(meta.widgetOptions),
  };
}

const isShownTable = table => Boolean(table.tableId) && !table.summarySourceTable && !/^GristHidden_/.test(table.tableId);

// { tables: { [tableId]: { id, ref, columns: [{ id, ref, label, type, isFormula, choices, target, visible }] } } }. Les tables de synthèse et les colonnes cachées sont écartées.
export function docModel(tablesMeta, columnsMeta) {
  const columnRows = rowsOf(columnsMeta);
  const byRef = new Map();
  const tables = {};
  for (const table of rowsOf(tablesMeta).filter(isShownTable)) {
    byRef.set(table.id, table.tableId);
    tables[table.tableId] = { id: table.tableId, ref: table.id, columns: [] };
  }
  const byId = new Map(columnRows.map(meta => [meta.id, meta]));
  for (const meta of columnRows) {
    const tableId = byRef.get(meta.parentId);
    if (tableId && !isHidden(meta.colId)) tables[tableId].columns.push(columnFrom(meta, byId));
  }
  for (const t of Object.values(tables)) t.columns.sort((a, b) => a.position - b.position);
  return { tables };
}

// Les tables que Calendrier+ garde pour ses agendas (Calendrier_Agendas, Calendrier_Events…) et celles que GFS tient pour lui (GFS_Filing, GFS_Directories…) ne se proposent pas : un agenda
// se crée par « Partir d'un modèle d'agenda », et leur nom n'est pas à l'écran. « Notes_GFS » (une table de la personne) se propose.
export const isOwnTable = tableId => /^(Calendrier|GFS)_/.test(String(tableId));

// Les tables que Calendrier+ crée (Calendrier_Events, Calendrier_Agendas, Calendrier_Macros…) : leurs colonnes à lui prennent l'intitulé de la langue de l'app (column-labels.js).
// Les colonnes sont changées sur place : les attributs et les champs lus en gardent les mêmes objets.
export function relabel(model, lang) {
  for (const table of Object.values(model?.tables ?? {})) {
    if (!/^Calendrier_/.test(table.id)) continue;
    for (const column of table.columns) column.label = ownLabel(column.id, column.gristLabel ?? column.label, lang);
  }
  return model;
}

export const columnOf = (model, tableId, colId) => model?.tables?.[tableId]?.columns.find(c => c.id === colId) ?? null;
