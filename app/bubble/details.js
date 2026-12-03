// Ce que les bulles montrent d'une ligne de Grist (maquette v4.1) : dans la fiche, l'agenda (la table lue) et la valeur de la colonne des couleurs, puis une ligne par attribut
// rempli ; dans la bulle de création, les pastilles d'une colonne Choix (la colonne des couleurs, sinon le premier attribut Choix). Pur : aucun DOM, aucun Grist.
import { baseType } from '../grist/dates.js';
import { readChecklist } from '../grist/checklist.js';
import { BLANK, cellKeys } from '../side/attributes.js';
import { fieldRows } from './fields.js';
import { isTagColumn, tagBlock } from '../grist/tags.js';

const MAX_CHIPS = 7;
const isRef = column => ['Ref', 'RefList'].includes(baseType(column.type));

// Le texte d'une cellule d'attribut : ses valeurs séparées par des virgules ; une référence par le texte de la ligne citée ; Oui / non par `words`.
export function cellText(value, column, { labels = null, words = {} } = {}) {
  if (baseType(column.type) === 'Bool') return value === true ? words.yes ?? 'Oui' : words.no ?? 'Non';
  return cellKeys(value, column).filter(key => key !== BLANK).map(key => (isRef(column) ? labels?.get(Number(key)) ?? `#${key}` : key)).join(', ');
}

// table : la table lue ; row : la ligne de Grist ; attributes : les colonnes des rubriques ; labels : Map(colId → Map(id → texte)) des références ; colorColumn : la colonne des couleurs ;
// descriptionColumn : la colonne du rôle Description, dont le texte et les tâches (`notes`, checklist.js) se lisent dans la fiche ; null quand elle est vide ou pas reliée ;
// fields : les champs de la fiche (Indicateur, Lien, Date, Texte, fields.js), après les attributs ; words.language : la langue des dates et des nombres.
// answers : les Actions (responses.js, answerBlocks), rendues telles quelles à la fiche.
// tags : les attributs Choix et Choix multiple de données (tags.js), remplis ou non : la fiche les fait remplir (retour du 03/12) ; les autres attributs restent des lignes, remplies seulement.
// items : l'encadré de la fiche (maquette D, choix du porteur du 03/12) : les attributs dans l'ordre de « Colonnes et attributs » ({ type: 'tag', ...tagBlock } ou { type: 'row', ... }),
// puis les champs remplis ; links : les champs Lien remplis ({ id, label, href }), en boutons dans le pied de la fiche, à côté des Actions.
export function eventDetails({ table, row, attributes = [], fields = [], labels = new Map(), colorColumn = null, descriptionColumn = null, words = {}, answers = [] }) {
  const text = column => cellText(row?.[column.id], column, { labels: labels.get(column.id) ?? null, words });
  const kind = colorColumn && row ? text(colorColumn) : '';
  const shown = column => column.id !== colorColumn?.id && column.id !== descriptionColumn?.id;
  const items = row ? attributes.filter(shown).map(column => (isTagColumn(column) ? { type: 'tag', ...tagBlock(row, column) }
    : { type: 'row', id: column.id, label: column.label, value: text(column), kind: 'tag', href: null })).filter(item => item.type === 'tag' || item.value) : [];
  const tags = items.filter(item => item.type === 'tag').map(({ type, ...tag }) => tag);
  const rows = items.filter(item => item.type === 'row').map(({ type, ...r }) => r);
  const filled = fieldRows(fields.filter(shown), row, words.language ?? 'fr');
  rows.push(...filled);
  items.push(...filled.filter(r => !r.href).map(r => ({ type: 'row', ...r })));
  const links = filled.filter(r => r.href).map(r => ({ id: r.id, label: r.value === r.href ? r.label : r.value, href: r.href }));
  const raw = descriptionColumn && row ? row[descriptionColumn.id] : null;
  const notes = typeof raw === 'string' && raw.trim() ? readChecklist(raw) : null;
  return { agenda: table ?? '', kind, rows, notes, ...(tags.length ? { tags } : {}), ...(answers.length ? { answers } : {}), ...(items.length ? { items } : {}), ...(links.length ? { links } : {}) };
}

const choiceColumn = column => Boolean(column) && baseType(column.type) === 'Choice' && !column.isFormula && (column.choices ?? []).length > 0;

// Les pastilles de la bulle de création : { colId, label, options: [{ value, fill, text }] } ou null.
export function creationChoices({ colorColumn = null, attributes = [] }) {
  const column = choiceColumn(colorColumn) ? colorColumn : attributes.find(choiceColumn);
  if (!column) return null;
  return { colId: column.id, label: column.label, options: column.choices.slice(0, MAX_CHIPS).map(c => ({ value: c.value, fill: c.fill ?? null, text: c.text ?? null })) };
}
