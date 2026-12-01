// La personne choisie dans l'annuaire de GFS (`GfsLink.choosePerson`, contrats de GFS 5.4 point 16) et écrite dans la colonne Personne : son nom seul, ajouté à ce que la cellule
// a déjà. L'app ne reçoit jamais l'annuaire, seulement la personne désignée ; elle n'écrit ni son e-mail ni son téléphone. Pur : aucun Grist, aucun DOM.
import { baseType } from './dates.js';

// Une colonne Texte reçoit les noms séparés par des virgules, une colonne Choix multiple un nom de plus dans sa liste, une colonne Choix le nom à la place de l'ancien.
// Une Référence (ou une liste de références) vise une table du document, pas l'annuaire : la personne s'y choisit dans Grist.
const KINDS = { Text: 'text', Choice: 'choice', ChoiceList: 'list' };

// Où écrire une personne : { column, kind }, ou { reason } (une clé de texte) quand on ne peut pas.
export function personTarget(mapping, columns = []) {
  const column = mapping?.person ? columns.find(c => c.id === mapping.person) ?? null : null;
  if (!column) return { reason: 'person.noColumn' };
  if (column.isFormula) return { reason: 'person.formula' };
  const kind = KINDS[baseType(column.type)];
  return kind ? { column, kind } : { reason: 'person.ref' };
}

const clean = value => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '');

// Le nom à écrire : celui de la fiche, ou son adresse quand l'annuaire n'a pas de nom ; '' quand GFS n'a rien rendu d'utilisable.
export function personName(person) {
  return clean(person?.nom) || clean(person?.email);
}

const same = (a, b) => clean(String(a)).toLocaleLowerCase() === clean(String(b)).toLocaleLowerCase();
const EMPTY = value => value === null || value === undefined || value === '';
const listItems = value => (Array.isArray(value) ? (value[0] === 'L' ? value.slice(1) : []) : EMPTY(value) ? [] : [value]);
const textItems = value => (EMPTY(value) ? [] : String(value).split(/[,;\n]/).map(clean).filter(Boolean));

// La cellule après l'ajout de `name`, ou undefined quand la personne y est déjà (rien à écrire).
export function withPerson(value, name, kind) {
  if (kind === 'list') {
    const items = listItems(value);
    return items.some(item => same(item, name)) ? undefined : ['L', ...items, name];
  }
  if (kind === 'choice') return !EMPTY(value) && same(value, name) ? undefined : name;
  const items = textItems(value);
  if (items.some(item => same(item, name))) return undefined;
  return items.length ? `${String(value).trim()}, ${name}` : name;
}

// L'action de Grist qui ajoute la personne à la ligne `row` (telle que Grist la rend), ou null quand elle y est déjà. Lève une erreur quand la colonne ne le permet pas.
export function personAction(tableId, row, name, { mapping, columns }) {
  const target = personTarget(mapping, columns);
  if (target.reason) throw new Error(`écriture refusée : personne (${target.reason})`);
  if (!clean(name)) throw new Error('écriture refusée : personne sans nom');
  const next = withPerson(row?.[target.column.id], clean(name), target.kind);
  return next === undefined ? null : ['UpdateRecord', tableId, row.id, { [target.column.id]: next }];
}

// Un refus de GFS en clé de texte : la personne lit pourquoi, jamais le texte brut. GFS absent (l'app seule), accès insuffisant, droit non déclaré au catalogue.
export function personRefusalReason(error) {
  const code = typeof error?.code === 'string' ? error.code : '';
  if (code === 'GFS_ACCES') return 'status.access';
  if (code === 'GFS_REFUSE') return 'person.refused';
  if (/GFS absent/.test(String(error?.message ?? ''))) return 'person.notGfs';
  return 'person.failed';
}

// Le titre de la fenêtre de GFS (120 signes au plus, contrats 5.4 point 16).
export function pickTitle(text) {
  const plain = clean(text);
  return plain.length > 120 ? `${plain.slice(0, 119)}…` : plain;
}
