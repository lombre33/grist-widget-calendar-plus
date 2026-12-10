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
// `logos` : Map(valeur → pièce jointe) des logos des valeurs tapées (value-logos.js) ; un choix qui en a un le porte (`logo`).
export function tagBlock(row, column, logos = null) {
  const values = cellValues(row?.[column.id], column);
  const logoOf = value => (logos instanceof Map && logos.has(value) ? { logo: logos.get(value) } : {});
  const listed = column.choices.map(c => ({ value: c.value, on: values.includes(c.value), fill: c.fill ?? null, text: c.text ?? null, ...logoOf(c.value) }));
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

// Un attribut dont les valeurs viennent d'une autre table (règle d'interopérabilité d'Antoine du 04/12 : « indiquer une colonne de n'importe quelle table pour référence », l'annuaire
// de GFS d'abord) : une Référence (une valeur) ou une Liste de références (plusieurs), de données, vers une table qui n'est ni les macro-événements ni les agendas (ils ont leurs
// gestes à eux). Ses choix sont les lignes de la table visée, nommées par la colonne montrée ; la valeur d'un choix est le numéro de la ligne.
const OWN_TARGETS = ['Calendrier_Macros', 'Calendrier_Agendas'];
export const refTarget = column => (/^(Ref|RefList):/.test(String(column?.type ?? '')) ? String(column.type).split(':')[1] : null);
export const isRefTagColumn = column => Boolean(column) && !column.isFormula && Boolean(refTarget(column)) && !OWN_TARGETS.includes(refTarget(column));
const isRefMulti = column => baseType(column.type) === 'RefList';

// Les numéros d'une cellule de Référence : un nombre, ou ['L', 1, 2] ; 0 est le vide.
export function refValues(value, column) {
  const list = isRefMulti(column) ? (Array.isArray(value) ? value.slice(value[0] === 'L' ? 1 : 0) : [value]) : [value];
  return list.filter(id => Number.isInteger(id) && id > 0);
}

// Ce que la fiche montre d'un attribut à Référence : comme un Tag, ses choix sont les lignes de la table visée ({ value: numéro, label: texte, on }), rangées par leur texte.
// `labels` : Map(numéro → texte) de la colonne montrée ; null quand la table visée ne se lit pas (l'attribut se lit alors seulement).
// `logos` : Map(numéro → pièce jointe) des logos des valeurs (ref-labels.js) ; un choix qui en a un le porte (`logo`).
// `allowed` : Set des lignes proposées quand les choix sont limités (les salles de la table des lieux, consigne 017), ou null ; une valeur déjà portée reste montrée.
export function refTagBlock(row, column, labels, logos = null, allowed = null) {
  if (!(labels instanceof Map)) return null;
  const values = refValues(row?.[column.id], column);
  const logoOf = id => (logos instanceof Map && logos.has(id) ? { logo: logos.get(id) } : {});
  const offered = id => !(allowed instanceof Set) || allowed.has(id) || values.includes(id);
  const choices = [...labels].filter(([id, text]) => String(text ?? '').trim() && offered(id)).map(([id, text]) => ({ value: id, label: String(text), on: values.includes(id), fill: null, text: null, ...logoOf(id) }))
    .sort((a, b) => a.label.localeCompare(b.label, 'fr', { sensitivity: 'base' }));
  return { colId: column.id, label: column.label, multi: isRefMulti(column), values, choices };
}

// L'action d'un clic sur un choix d'un attribut à Référence : comme tagAction, avec le numéro de la ligne visée.
export function refTagAction(tableId, row, column, id) {
  if (!Number.isInteger(id) || id <= 0) throw new Error(`écriture refusée : ${column.id} (ligne visée illisible)`);
  const values = refValues(row?.[column.id], column);
  const has = values.includes(id);
  if (!isRefMulti(column)) return ['UpdateRecord', tableId, row.id, { [column.id]: has ? 0 : id }];
  const list = has ? values.filter(v => v !== id) : [...values, id];
  return ['UpdateRecord', tableId, row.id, { [column.id]: list.length ? ['L', ...list] : null }];
}
