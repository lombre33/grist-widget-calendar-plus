// Sur quoi « Temps passé » mesure (retour d'Antoine du 04/12/2026 : « il faut pouvoir définir sur quel(s) attribut se fait la mesure. On laisse libre choix ») : le type (la colonne
// des couleurs), puis chaque attribut qui range les événements par valeur (Choix, Choix multiple, Oui / non, Référence, Liste de références). Pour une ligne du calendrier, `keysOf`
// rend ses valeurs ({ key, couleur }) ; un événement à plusieurs valeurs compte pour chacune. Pur : aucun Grist, aucun DOM.
import { baseType } from '../grist/dates.js';
import { cellValues, isRefTagColumn, isTagColumn, refValues } from '../grist/tags.js';
import { seriesIdOf } from '../repeat/repeat-model.js';
import { unnamed } from '../grist/unnamed.js';

const colorOfChoice = (column, value) => {
  const choice = (column.choices ?? []).find(c => c.value === value);
  return choice && (choice.fill || choice.text) ? { fond: choice.fill ?? null, texte: choice.text ?? null } : null;
};

// Les valeurs d'une cellule, rangées : un Choix ou Choix multiple (avec la couleur de son choix), Oui / non (`words.yes`), une Référence (le nom de la ligne visée).
function valuesOf(row, column, labels, words) {
  const value = row?.[column.id];
  if (isTagColumn(column)) return cellValues(value, column).map(key => ({ key, couleur: colorOfChoice(column, key) }));
  if (isRefTagColumn(column)) return refValues(value, column).map(id => ({ key: String(labels?.get(id) ?? unnamed(id)), couleur: null }));
  if (baseType(column.type) === 'Bool') return value === true ? [{ key: words.yes, couleur: null }] : [];
  return [];
}

export const isMeasurable = column => Boolean(column) && !column.isFormula && (isTagColumn(column) || isRefTagColumn(column) || baseType(column.type) === 'Bool');

// state : celui de la source (rows, attributes, attributeLabels, mapping) ; colorColumn : la colonne des couleurs (le type), ou null. Rend [{ id, label, keysOf(line) }], le type en
// tête : il mesure par la catégorie de la ligne, comme avant (une ligne d'un agenda superposé aussi). Un autre attribut ne range que les lignes de la table lue.
export function measuresOf(state, colorColumn, words = { yes: 'Oui' }) {
  const rows = new Map((state?.rows ?? []).map(row => [row.id, row]));
  const type = { id: 'type', label: colorColumn?.label ?? null, keysOf: line => (String(line?.categorie ?? '').trim() ? [{ key: String(line.categorie).trim(), couleur: line.couleur ?? null }] : []) };
  const others = (state?.attributes ?? []).filter(column => column.id !== colorColumn?.id && isMeasurable(column)).map(column => ({
    id: column.id, label: column.label ?? column.id,
    keysOf: line => valuesOf(rows.get(seriesIdOf(line?.id)), column, state.attributeLabels?.get(column.id), words),
  }));
  return [type, ...others];
}
