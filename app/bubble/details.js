// Ce que les bulles montrent d'une ligne de Grist (maquette v4.1) : dans la fiche, l'agenda (la table lue) et la valeur de la colonne des couleurs, puis une ligne par attribut
// rempli ; dans la bulle de création, les pastilles d'une colonne Choix (la colonne des couleurs, sinon le premier attribut Choix). Pur : aucun DOM, aucun Grist.
import { baseType } from '../grist/dates.js';
import { BLANK, cellKeys } from '../side/attributes.js';

const MAX_CHIPS = 7;
const isRef = column => ['Ref', 'RefList'].includes(baseType(column.type));

// Le texte d'une cellule d'attribut : ses valeurs séparées par des virgules ; une référence par le texte de la ligne citée ; Oui / non par `words`.
export function cellText(value, column, { labels = null, words = {} } = {}) {
  if (baseType(column.type) === 'Bool') return value === true ? words.yes ?? 'Oui' : words.no ?? 'Non';
  return cellKeys(value, column).filter(key => key !== BLANK).map(key => (isRef(column) ? labels?.get(Number(key)) ?? `#${key}` : key)).join(', ');
}

// table : la table lue ; row : la ligne de Grist ; attributes : les colonnes des rubriques ; labels : Map(colId → Map(id → texte)) des références ; colorColumn : la colonne des couleurs.
export function eventDetails({ table, row, attributes = [], labels = new Map(), colorColumn = null, words = {} }) {
  const text = column => cellText(row?.[column.id], column, { labels: labels.get(column.id) ?? null, words });
  const kind = colorColumn && row ? text(colorColumn) : '';
  const rows = row ? attributes.filter(column => column.id !== colorColumn?.id).map(column => ({ id: column.id, label: column.label, value: text(column) })).filter(r => r.value) : [];
  return { agenda: table ?? '', kind, rows };
}

const choiceColumn = column => Boolean(column) && baseType(column.type) === 'Choice' && !column.isFormula && (column.choices ?? []).length > 0;

// Les pastilles de la bulle de création : { colId, label, options: [{ value, fill, text }] } ou null.
export function creationChoices({ colorColumn = null, attributes = [] }) {
  const column = choiceColumn(colorColumn) ? colorColumn : attributes.find(choiceColumn);
  if (!column) return null;
  return { colId: column.id, label: column.label, options: column.choices.slice(0, MAX_CHIPS).map(c => ({ value: c.value, fill: c.fill ?? null, text: c.text ?? null })) };
}
