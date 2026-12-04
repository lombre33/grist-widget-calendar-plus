// Les macro-événements (« go » du porteur du 03/12, la maquette de l'agenda PUI : une Semaine de l'innovation qui regroupe des événements). Une macro est une ligne de la table
// dédiée `Calendrier_Macros` (accord du porteur du 03/12 : une macro n'est pas un événement, elle ne se dessine pas en bloc ni ne compte dans les filtres), créée au premier
// « Nouvel attribut › Macro-événement », jamais avant ; chaque événement la désigne par une Référence. Calendrier+ reconnaît aussi une table à soi : toute Référence vers une table
// qui a une date est un macro-événement (avec la donnée de Grist, jamais à sa place). La Référence est une rubrique comme une autre (ses cases filtrent) ; une seule macro cochée
// donne le bandeau et le saut à sa semaine. Pur : aucun Grist, aucun DOM.
import { baseType, fromGrist, isDateType } from './dates.js';
import { AGENDAS_TABLE } from './agenda-files.js';
import { columnLabel } from './column-labels.js';
import { unnamed } from './unnamed.js';

const NAMES = {
  start: ['start', 'debut', 'début', 'date', 'startdate', 'datedebut'],
  end: ['end', 'fin', 'enddate', 'datefin'],
  name: ['name', 'nom', 'titre', 'title', 'label', 'libelle', 'libellé'],
  place: ['place', 'lieu', 'location', 'adresse'],
};
const named = (columns, role) => columns.find(c => NAMES[role].includes(String(c.id).toLowerCase()) || NAMES[role].includes(String(c.label ?? '').toLowerCase()));

export const MACROS_TABLE = 'Calendrier_Macros';
export const MACRO_COLUMNS = Object.freeze({ name: 'Name', start: 'Start', end: 'End', place: 'Place' });

// La table la première fois : son nom, ses dates (des jours, sans heure), son lieu ; Grist ajoute sa page comme « Ajouter une table ».
export function macrosTableAction(lang = 'en') {
  return ['AddTable', MACROS_TABLE, [
    { id: MACRO_COLUMNS.name, label: columnLabel(MACRO_COLUMNS.name, lang), type: 'Text', isFormula: false },
    { id: MACRO_COLUMNS.start, label: columnLabel(MACRO_COLUMNS.start, lang), type: 'Date', isFormula: false },
    { id: MACRO_COLUMNS.end, label: columnLabel(MACRO_COLUMNS.end, lang), type: 'Date', isFormula: false },
    { id: MACRO_COLUMNS.place, label: columnLabel(MACRO_COLUMNS.place, lang), type: 'Text', isFormula: false },
  ]];
}

// Ce que sait le document de la table des macros : { exists, nameRef (le numéro de la colonne Name, pour `visibleCol`), refusal (une clé de texte, ou null) }. `tables` : model.js.
// Une table du même nom sans Name (Texte) et Start (date) n'est pas la nôtre : Calendrier+ n'y touche pas.
export function macrosInfo(tables) {
  const table = tables?.[MACROS_TABLE];
  if (!table) return { exists: false, nameRef: null, refusal: null };
  const name = table.columns.find(c => c.id === MACRO_COLUMNS.name && baseType(c.type) === 'Text');
  const start = table.columns.find(c => c.id === MACRO_COLUMNS.start && isDateType(c.type));
  return name && start ? { exists: true, nameRef: name.ref ?? null, refusal: null } : { exists: true, nameRef: null, refusal: 'attr.reason.macrosOther' };
}

// La table s'il le faut, seule dans son lot ; sinon la Référence (une colonne de données) dans la table lue, qui montre le nom (`nameRef`) dès son AddColumn. Jamais un ModifyColumn
// de `visibleCol` après coup : le courtier de GFS a refusé une écriture des modèles le 03/12 (essai du porteur), on n'envoie que des gestes qu'il accepte déjà (« Personne »,
// consigne 004). La colonne d'aide suit (displayAction d'attribute-actions.js).
export function macroActions(tableId, colId, label, { exists, nameRef = null }, lang = 'en') {
  if (!exists) return [macrosTableAction(lang)];
  return [['AddColumn', tableId, colId, { type: `Ref:${MACROS_TABLE}`, label, isFormula: false, ...(Number.isInteger(nameRef) ? { visibleCol: nameRef } : {}) }]];
}

const role = (cols, id) => cols.find(c => c.id === id) ?? null;

// Les rôles d'une table cible : sur la table lue, ceux de la vue (titre, début, fin, lieu) ; ailleurs, d'après les noms des colonnes (début : la colonne qui s'appelle ainsi, sinon la
// première date ; fin : la suivante ; nom : celui que la Référence montre).
function rolesOf(column, cols, { tableId, mapping }) {
  if (column.target === tableId && mapping?.start) {
    return { start: role(cols, mapping.start), end: role(cols, mapping.end), name: role(cols, mapping.title), place: role(cols, mapping.place) };
  }
  const dates = cols.filter(c => isDateType(c.type));
  const start = named(dates, 'start') ?? dates[0] ?? null;
  const end = named(dates.filter(c => c !== start), 'end') ?? dates.find(c => c !== start) ?? null;
  const name = cols.find(c => c.id === column.visible) ?? named(cols, 'name') ?? cols.find(c => baseType(c.type) === 'Text') ?? null;
  return { start, end, name, place: named(cols.filter(c => c !== name), 'place') ?? null };
}

// Les Références de la table lue qui sont des macro-événements : vers une table qui a une date (la table lue comprise). { colId, label, target, name, start, end, place, types }
// (des identifiants de colonnes ; `end`, `name` et `place` peuvent manquer). `columns` : celles de la table lue ; `tables` : model.js. La Référence d'un événement vers son agenda
// (Calendrier_Agendas, consigne 007) n'en est jamais une, bien que la table ait une date (ModifiedAt).
export function macroSpecs(columns, tables, { tableId = null, mapping = null } = {}) {
  return (columns ?? []).filter(c => baseType(c.type) === 'Ref' && c.target && c.target !== AGENDAS_TABLE).map(column => {
    const { start, end, name, place } = rolesOf(column, tables?.[column.target]?.columns ?? [], { tableId, mapping });
    if (!start || !isDateType(start.type)) return null;
    return { colId: column.id, label: column.label ?? column.id, target: column.target, name: name?.id ?? null, start: start.id, end: end?.id ?? null, place: place?.id ?? null,
      types: { start: start.type, end: end?.type ?? null } };
  }).filter(Boolean);
}

const dayOf = text => (typeof text === 'string' ? text.slice(0, 10) : null);
const filled = value => value !== null && value !== undefined && value !== '';

// Les macros d'une table, triées par début : { id, name, start, end, place } (des jours `AAAA-MM-JJ` ; sans fin, la fin est le début ; une fin avant le début est ignorée).
// Une ligne sans début n'est pas gardée (elle reste une case de la rubrique, sans bandeau). `ids` : seulement ces lignes (celles que la table lue désigne), ou toutes.
export function macroItems(rows, spec, ids = null) {
  const wanted = ids ? new Set([...ids].map(Number)) : null;
  return (rows ?? []).filter(row => !wanted || wanted.has(row.id)).map(row => {
    const start = dayOf(fromGrist(row[spec.start], spec.types.start));
    const end = spec.end ? dayOf(fromGrist(row[spec.end], spec.types.end)) : null;
    const name = spec.name && filled(row[spec.name]) ? String(row[spec.name]) : unnamed(row.id);
    const place = spec.place && typeof row[spec.place] === 'string' && row[spec.place].trim() ? row[spec.place].trim() : null;
    return start ? { id: row.id, name, start, end: end && end >= start ? end : start, place } : null;
  }).filter(Boolean).sort((a, b) => a.start.localeCompare(b.start) || a.id - b.id);
}

// Les lignes désignées par la Référence `colId` dans `rows` (une référence vide vaut 0).
export const referenced = (rows, colId) => new Set((rows ?? []).map(row => Number(row[colId])).filter(id => Number.isInteger(id) && id > 0));

// La macro cochée seule : { colId, label, item } quand une rubrique de macros a exactement une case cochée (hors « Sans valeur ») et que cette macro a un début, sinon null.
// `macros` : [{ colId, label, items }] ; `picked` : les cases cochées par colonne (filters.js).
export function pickedMacro(macros, picked) {
  for (const macro of macros ?? []) {
    const keys = (picked?.[macro.colId] ?? []).filter(key => key !== '');
    if (keys.length !== 1) continue;
    const item = macro.items.find(i => String(i.id) === keys[0]);
    if (item) return { colId: macro.colId, label: macro.label, item };
  }
  return null;
}

const DAY_MS = 86400000;
export const spanDays = item => Math.round((Date.parse(`${item.end}T00:00:00Z`) - Date.parse(`${item.start}T00:00:00Z`)) / DAY_MS) + 1;

// Le saut quand une macro vient d'être cochée : son premier jour, en Semaine si elle tient en sept jours, sinon en Mois ; une vue que le module ne dessine pas ou que le profil masque
// n'est pas prise (la vue reste alors celle de la page). `ready` : les vues du module ; `hidden` : les clés masquées (profile.js).
export function jumpOf(item, ready = [], hidden = new Set()) {
  const allowed = view => ready.includes(view) && !hidden.has(`view-${view}`);
  const wanted = spanDays(item) <= 7 ? ['semaine', 'mois'] : ['mois', 'semaine'];
  return { day: item.start, view: wanted.find(allowed) ?? null };
}

// « 23–27 nov. 2026 », « 23 nov. – 2 déc. 2026 », « 23 nov. 2026 » : la période d'une macro dans la langue de la page.
export function spanText(item, language = 'fr') {
  const at = text => new Date(`${text}T12:00:00Z`);
  const format = new Intl.DateTimeFormat(language, { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
  return item.start === item.end ? format.format(at(item.start)) : format.formatRange(at(item.start), at(item.end));
}
