// Les logos des valeurs tapées à la main (point 6 d'Antoine, 04/12/2026 ; choix sur carte : « Une table Valeurs pour tous ») : une seule table `Calendrier_Valeurs` pour tous les
// attributs, créée au premier logo, jamais avant ; une ligne par valeur qui a un logo (l'attribut, la valeur, l'image). Une valeur prise dans une table a son logo dans cette table
// (ref-labels.js) : celle-ci ne sert qu'aux valeurs tapées. Pur : aucun Grist, aucun DOM.
import { baseType } from './dates.js';
import { columnLabel } from './column-labels.js';

export const VALUES_TABLE = 'Calendrier_Valeurs';
export const VALUE_COLUMNS = Object.freeze({ attribute: 'Attribute', value: 'Value', logo: 'Logo' });

// La table la première fois ; Grist ajoute sa page, que Calendrier+ range sous celle du widget (pages.js).
export function valuesTableAction(lang = 'en') {
  return ['AddTable', VALUES_TABLE, [
    { id: VALUE_COLUMNS.attribute, label: columnLabel(VALUE_COLUMNS.attribute, lang), type: 'Text', isFormula: false },
    { id: VALUE_COLUMNS.value, label: columnLabel(VALUE_COLUMNS.value, lang), type: 'Text', isFormula: false },
    { id: VALUE_COLUMNS.logo, label: columnLabel(VALUE_COLUMNS.logo, lang), type: 'Attachments', isFormula: false },
  ]];
}

// Ce que sait le document : { exists, refusal } ; une table du même nom sans ces trois colonnes n'est pas la nôtre, Calendrier+ n'y touche pas.
export function valuesInfo(tables) {
  const table = tables?.[VALUES_TABLE];
  if (!table) return { exists: false, refusal: null };
  const has = (id, type) => table.columns.some(c => c.id === id && baseType(c.type) === type && !c.isFormula);
  const ours = has(VALUE_COLUMNS.attribute, 'Text') && has(VALUE_COLUMNS.value, 'Text') && has(VALUE_COLUMNS.logo, 'Attachments');
  return { exists: true, refusal: ours ? null : 'valueLogo.notOurs' };
}

const firstImage = value => (Array.isArray(value) ? value.slice(value[0] === 'L' ? 1 : 0) : [value]).find(id => Number.isInteger(id) && id > 0) ?? null;

// Les logos lus : Map(colId → Map(valeur → pièce jointe)) ; une ligne sans image ne compte pas.
export function readValueLogos(rows) {
  const out = new Map();
  for (const row of rows ?? []) {
    const colId = row[VALUE_COLUMNS.attribute];
    const value = row[VALUE_COLUMNS.value];
    const logo = firstImage(row[VALUE_COLUMNS.logo]);
    if (typeof colId !== 'string' || !colId || typeof value !== 'string' || !value || !logo) continue;
    if (!out.has(colId)) out.set(colId, new Map());
    if (!out.get(colId).has(value)) out.get(colId).set(value, logo);
  }
  return out;
}

// Les actions d'un changement de logos : changes [{ colId, value, logo: pièce jointe | null }] (null : retirer). Rend { forward, backward, added } : `added` dit, pour chaque
// AddRecord de `forward` (par son rang), la ligne que Grist créera, que l'appelant retire pour défaire. rows : les lignes de la table (vide si elle n'existe pas encore).
export function valueLogoPlan(rows, changes) {
  const forward = [];
  const backward = [];
  const added = [];
  const T = VALUES_TABLE;
  for (const { colId, value, logo } of changes ?? []) {
    const found = (rows ?? []).find(row => row[VALUE_COLUMNS.attribute] === colId && row[VALUE_COLUMNS.value] === value);
    if (logo === null) {
      if (!found) continue;
      forward.push(['RemoveRecord', T, found.id]);
      backward.unshift(['AddRecord', T, found.id, { [VALUE_COLUMNS.attribute]: colId, [VALUE_COLUMNS.value]: value, [VALUE_COLUMNS.logo]: found[VALUE_COLUMNS.logo] ?? null }]);
    } else if (found) {
      forward.push(['UpdateRecord', T, found.id, { [VALUE_COLUMNS.logo]: ['L', logo] }]);
      backward.unshift(['UpdateRecord', T, found.id, { [VALUE_COLUMNS.logo]: found[VALUE_COLUMNS.logo] ?? null }]);
    } else {
      added.push(forward.length);
      forward.push(['AddRecord', T, null, { [VALUE_COLUMNS.attribute]: colId, [VALUE_COLUMNS.value]: value, [VALUE_COLUMNS.logo]: ['L', logo] }]);
    }
  }
  return { forward, backward, added };
}
