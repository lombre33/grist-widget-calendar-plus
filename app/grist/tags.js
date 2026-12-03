// Remplir un Tag depuis la fiche d'un événement (retour d'Antoine du 03/12 : « je ne peux jamais remplir le niveau ») : une colonne Choix (une valeur) ou Choix multiple (plusieurs),
// de données, qui a ses choix ; un clic sur un choix le pose ou le retire. Pur : aucun Grist, aucun DOM.
import { baseType } from './dates.js';

export const isTagColumn = column => Boolean(column) && ['Choice', 'ChoiceList'].includes(baseType(column.type)) && !column.isFormula && (column.choices ?? []).length > 0;
const isMulti = column => baseType(column.type) === 'ChoiceList';

// Les valeurs d'une cellule : Grist rend une Choix multiple sous la forme ['L', a, b].
export function cellValues(value, column) {
  if (isMulti(column)) return Array.isArray(value) ? value.slice(value[0] === 'L' ? 1 : 0).filter(v => typeof v === 'string' && v) : typeof value === 'string' && value ? [value] : [];
  return typeof value === 'string' && value ? [value] : [];
}

// Ce que la fiche montre d'un Tag : { colId, label, multi, values, choices: [{ value, on, fill, text }] } ; une valeur écrite hors de la liste vient après les choix.
export function tagBlock(row, column) {
  const values = cellValues(row?.[column.id], column);
  const listed = column.choices.map(c => ({ value: c.value, on: values.includes(c.value), fill: c.fill ?? null, text: c.text ?? null }));
  const extra = values.filter(v => !column.choices.some(c => c.value === v)).map(value => ({ value, on: true, fill: null, text: null }));
  return { colId: column.id, label: column.label, multi: isMulti(column), values, choices: [...listed, ...extra] };
}

// L'action d'un clic sur un choix : Choix multiple, la valeur s'ajoute ou se retire ; Choix, elle remplace l'autre, ou se retire si c'était elle. Une cellule vidée vaut null.
export function tagAction(tableId, row, column, value) {
  const values = cellValues(row?.[column.id], column);
  const has = values.includes(value);
  let next;
  if (isMulti(column)) {
    const list = has ? values.filter(v => v !== value) : [...values, value];
    next = list.length ? ['L', ...list] : null;
  } else {
    next = has ? null : value;
  }
  return ['UpdateRecord', tableId, row.id, { [column.id]: next }];
}
