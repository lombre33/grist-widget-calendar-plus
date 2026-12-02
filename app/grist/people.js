// La personne choisie dans l'annuaire de GFS (`GfsLink.choosePerson`, contrats de GFS 5.4 points 16 et 17) et écrite sur une ligne du calendrier : sa ligne de l'annuaire dans une
// Référence vers lui (consigne 004 de GFS), sinon son nom seul dans la colonne Personne, ajouté à ce que la cellule a déjà. L'app ne reçoit jamais l'annuaire, seulement la personne
// désignée ; elle n'écrit ni son e-mail ni son téléphone, et ne devine jamais une ligne (une personne sans `ligne` n'entre pas dans une Référence). Pur : aucun Grist, aucun DOM.
import { baseType } from './dates.js';

// Une colonne Texte reçoit les noms séparés par des virgules, une colonne Choix multiple un nom de plus dans sa liste, une colonne Choix le nom à la place de l'ancien.
const KINDS = { Text: 'text', Choice: 'choice', ChoiceList: 'list' };
// Une Référence reçoit le numéro de la ligne (à la place de l'ancien), une Liste de références un numéro de plus.
const REF_KINDS = { Ref: 'ref', RefList: 'refs' };
const isRefColumn = column => Boolean(column) && !column.isFormula && Boolean(REF_KINDS[baseType(column.type)]) && Boolean(column.target);
const roleColumn = ({ mapping, columns = [] }) => (mapping?.person ? columns.find(c => c.id === mapping.person) ?? null : null);

// Où écrire le nom d'une personne : la colonne Personne quand elle est Texte, Choix ou Choix multiple, { column, kind }, ou { reason } (une clé de texte) quand on ne peut pas.
export function personTarget(mapping, columns = []) {
  const column = roleColumn({ mapping, columns });
  if (!column) return { reason: 'person.noColumn' };
  if (column.isFormula) return { reason: 'person.formula' };
  const kind = KINDS[baseType(column.type)];
  return kind ? { column, kind } : { reason: 'person.ref' };
}

// Les colonnes de données Référence ou Liste de références qui visent une des tables `tables` (celles des annuaires) : la colonne Personne d'abord, puis les rubriques (`attributes`),
// dans leur ordre. `context` : { mapping, columns, attributes }.
export function directoryColumns(context, tables = []) {
  const seen = new Set();
  return [roleColumn(context), ...(context.attributes ?? [])].filter(c => isRefColumn(c) && tables.includes(c.target) && !seen.has(c.id) && seen.add(c.id));
}

// Pourquoi on ne peut pas ajouter une personne de l'annuaire (une clé de texte), ou null : une Référence vers un annuaire que GFS a dit (`tables`) suffit, sinon la colonne Personne
// en texte. `roleOnly` : la colonne Personne seule (la bulle de création n'écrit qu'elle).
export function personRefusalOf(context, tables = [], { roleOnly = false } = {}) {
  if (directoryColumns(roleOnly ? { ...context, attributes: [] } : context, tables).length) return null;
  return personTarget(context.mapping, context.columns).reason ?? null;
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

// La personne telle que l'app la garde : { name, table, ligne, annuaire }, ou null quand GFS n'a rien rendu d'utilisable (annulé). `table` et `ligne` vont ensemble (kit 0.38.0).
export function chosenPerson(raw) {
  const name = personName(raw);
  if (!name) return null;
  const known = typeof raw.table === 'string' && raw.table !== '' && Number.isInteger(raw.ligne) && raw.ligne > 0;
  return { name, table: known ? raw.table : null, ligne: known ? raw.ligne : null, annuaire: clean(raw.annuaire) };
}

// La cellule d'une Référence après l'ajout de la ligne `line`, ou undefined quand elle y est déjà.
export function withLine(value, line, kind) {
  if (kind === 'ref') return value === line ? undefined : line;
  const items = Array.isArray(value) && value[0] === 'L' ? value.slice(1) : [];
  return items.includes(line) ? undefined : ['L', ...items, line];
}

const refusal = reason => new Error(`écriture refusée : personne (${reason})`);
const asPerson = person => (typeof person === 'string' ? { name: person, table: null, ligne: null } : person ?? {});

// Ce qui s'écrit sur la ligne `row` (telle que Grist la rend ; {} pour une ligne neuve) : { colId, value }, ou null quand la personne y est déjà. La ligne de l'annuaire va dans la
// première Référence qui vise sa table ; sinon le nom va dans la colonne Personne en texte. Lève une erreur (avec sa clé de texte) quand rien ne le permet : une personne sans ligne
// (la copie d'un sous-annuaire) ou d'un annuaire qu'aucune Référence ne vise, quand la ligne n'a que des Références.
export function personCell(row, person, context, { roleOnly = false } = {}) {
  const chosen = asPerson(person);
  const name = clean(chosen.name);
  if (!name) throw new Error('écriture refusée : personne sans nom');
  const scope = roleOnly ? { ...context, attributes: [] } : context;
  const column = chosen.table && chosen.ligne ? directoryColumns(scope, [chosen.table])[0] : null;
  if (column) {
    const value = withLine(row?.[column.id], chosen.ligne, REF_KINDS[baseType(column.type)]);
    return value === undefined ? null : { colId: column.id, value };
  }
  const target = personTarget(context.mapping, context.columns);
  if (target.reason) {
    const refs = [roleColumn(scope), ...(scope.attributes ?? [])].some(isRefColumn);
    throw refusal(refs ? (chosen.ligne ? 'person.otherDirectory' : 'person.noLine') : target.reason);
  }
  const value = withPerson(row?.[target.column.id], name, target.kind);
  return value === undefined ? null : { colId: target.column.id, value };
}

// L'action de Grist qui ajoute la personne à la ligne `row`, ou null quand elle y est déjà. `context` : { mapping, columns, attributes }.
export function personAction(tableId, row, person, context) {
  const cell = personCell(row, person, context);
  return cell ? ['UpdateRecord', tableId, row.id, { [cell.colId]: cell.value }] : null;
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
