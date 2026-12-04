// Changer le type d'un attribut existant (retour d'Antoine du 04/12, point 4 : « donner des types aux attributs ») : Texte, Lien, Choix unique, Choix multiple, entre eux, sans
// rien perdre de ce qui est écrit. Mesuré dans Grist 1.7.19 (test/grist/sonde-types.cjs) : un ModifyColumn seul ne convertit pas les valeurs (un Texte reste un texte dans un
// Choix multiple, un Choix multiple devient « ('x', 'y') » en Choix), et une réécriture des valeurs dans le même lot que le changement de type est elle aussi convertie de travers.
// Le plan change donc la colonne dans un lot, PUIS réécrit chaque valeur sous sa nouvelle forme dans un second lot ; Annuler fait de même en sens inverse.
// Pur : aucun Grist, aucun DOM.
import { baseType } from '../grist/dates.js';

// Les types vers lesquels un attribut peut passer. Un Choix multiple ne devient pas un Texte (« a, b » ne se relirait pas en deux valeurs).
export const CONVERSIONS = Object.freeze({ text: ['link', 'one', 'tag'], link: ['text'], one: ['tag', 'text'], tag: ['one'] });
const TARGET = { text: 'Text', link: 'Text', one: 'Choice', tag: 'ChoiceList' };
// Le type de Grist d'une sorte (attribute-kinds), ou null.
export const kindType = kind => TARGET[kind] ?? null;
// Au-delà, une liste de choix tirée d'un Texte n'aurait plus de sens (une description, des noms…).
export const CHOICES_MAX = 50;

const listOf = value => (Array.isArray(value) ? value.slice(value[0] === 'L' ? 1 : 0) : value === null || value === undefined || value === '' ? [] : [value]).filter(v => typeof v === 'string' && v !== '');

// Les valeurs distinctes d'une colonne, dans l'ordre où elles apparaissent.
export function distinctValues(rows, colId) {
  const seen = new Set();
  for (const row of rows ?? []) for (const value of listOf(row[colId])) seen.add(value);
  return [...seen];
}

// Pourquoi l'attribut ne peut pas passer à ce type (une clé de texte), ou null. `isType` : la colonne sert de type (couleur), qui doit rester un Choix unique.
export function kindProblem(column, from, to, rows, { isType = false } = {}) {
  if (from === to) return null;
  if (!(CONVERSIONS[from] ?? []).includes(to)) return 'setup.kindNo';
  if (column?.isFormula) return 'setup.kindFormula';
  // Ce qui sert de type reste un Choix unique (retour du 04/12 : un Choix multiple qui passe en Choix unique peut devenir le type au même « Enregistrer »).
  if (isType && to !== 'one') return 'setup.kindIsType';
  if (from === 'tag' && to === 'one' && (rows ?? []).some(row => listOf(row[column.id]).length > 1)) return 'setup.kindMulti';
  if (from === 'text' && ['one', 'tag'].includes(to) && distinctValues(rows, column.id).length > CHOICES_MAX) return 'setup.kindTooMany';
  return null;
}

// Les choix que la carte propose : le type actuel puis ceux où il peut passer, chacun avec sa raison quand il est grisé.
export function kindChoices(column, from, rows, options = {}) {
  return [from, ...(CONVERSIONS[from] ?? [])].map(kind => ({ kind, problem: kindProblem(column, from, kind, rows, options) }));
}

// La valeur d'une cellule sous le nouveau type.
function converted(value, to) {
  const items = listOf(value);
  if (to === 'tag') return items.length ? ['L', ...items] : null;
  return items[0] ?? (to === 'one' ? '' : value ?? null);
}

// Les options de la colonne sous le nouveau type : un Lien a le widget de lien ; un Choix ou un Choix multiple a ses choix (ceux qu'on donne, sinon ceux d'avant, sinon les
// valeurs écrites).
function optionsFor(column, to, rows, choices) {
  const base = { ...(column.options ?? {}) };
  delete base.widget;
  if (to === 'link') base.widget = 'HyperLink';
  if (to === 'one' || to === 'tag') base.choices = choices ?? (Array.isArray(base.choices) && base.choices.length ? base.choices : distinctValues(rows, column.id));
  else { delete base.choices; delete base.choiceOptions; }
  return base;
}

// Le plan d'un changement de type : { forward, rewrite, backward, restore } (actions de Grist) : `forward` change la colonne, `rewrite` (un lot à part, après) réécrit les valeurs ;
// `backward` remet la colonne, `restore` (après) remet les valeurs d'avant. `choices` : les choix voulus (la carte permet de les revoir), sinon ceux d'avant ou les valeurs.
export function kindPlan(tableId, column, from, to, rows, choices = null) {
  const problem = kindProblem(column, from, to, rows);
  if (problem) throw new Error(`écriture refusée : ${problem}`);
  const forward = [['ModifyColumn', tableId, column.id, { type: TARGET[to], widgetOptions: JSON.stringify(optionsFor(column, to, rows, choices)) }]];
  const backward = [['ModifyColumn', tableId, column.id, { type: column.type, widgetOptions: JSON.stringify(column.options ?? {}) }]];
  // Texte et Lien n'ont que le widget qui change : les valeurs restent telles quelles.
  const written = TARGET[from] === TARGET[to] ? [] : (rows ?? []).filter(row => listOf(row[column.id]).length);
  const ids = written.map(row => row.id);
  const rewrite = written.length ? [['BulkUpdateRecord', tableId, ids, { [column.id]: written.map(row => converted(row[column.id], to)) }]] : [];
  const restore = written.length ? [['BulkUpdateRecord', tableId, ids, { [column.id]: written.map(row => row[column.id]) }]] : [];
  return { forward, rewrite, backward, restore };
}

// Le type d'une colonne pour la conversion : le même mot que les cartes (setup-model.js kindOf), ou null quand il ne se convertit pas ici.
export const convertibleKind = column => {
  const base = baseType(column?.type);
  if (base === 'Text') return column.widget === 'HyperLink' ? 'link' : 'text';
  if (base === 'Choice') return 'one';
  if (base === 'ChoiceList') return 'tag';
  return null;
};
