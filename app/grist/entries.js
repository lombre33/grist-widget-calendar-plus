// Des lignes de Grist aux lignes du module ({ id, titre, debut, fin, avecHeure, couleur, responsables, modifiable, categorie, lieu, description }, docs/plan.md section 3), et des gestes du module aux actions
// de Grist. On n'écrit que Début et Fin à un déplacement, Titre et Début à une saisie rapide ; jamais une colonne absente, à formule, ou non reliée. Pur : aucun Grist, aucun DOM.
import { baseType, fromGrist, toGrist } from './dates.js';
import { verify } from './mapping.js';
import { withTask } from './checklist.js';
import { personCell } from './people.js';
import { createCells } from './create-cells.js';
import { unnamed } from './unnamed.js';

const EMPTY = value => value === null || value === undefined || value === '';
const isList = value => Array.isArray(value) && value[0] === 'L';
const listItems = value => (isList(value) ? value.slice(1) : Array.isArray(value) ? value : EMPTY(value) ? [] : [value]);

// Une valeur de date que Grist garde telle quelle sans pouvoir la lire (texte tapé dans une colonne Date, erreur de formule) : la ligne est écartée et comptée, jamais placée au hasard.
const unreadableDate = value => !EMPTY(value) && typeof value !== 'number';

const dateIn = (row, column) => (column ? fromGrist(row[column.id], column.type) : null);

export function textOf(value) {
  if (EMPTY(value)) return '';
  if (Array.isArray(value)) return isList(value) ? value.slice(1).join(', ') : '';
  return String(value);
}

export function colorOf(value, column) {
  if (!column || EMPTY(value)) return null;
  const choice = column.choices.find(c => c.value === String(value));
  return choice && (choice.fill || choice.text) ? { fond: choice.fill, texte: choice.text } : null;
}

// Le lieu : le texte d'une colonne Texte ou Choix, ou celui de la ligne citée par une Référence (« Sans nom (ligne 4) » quand sa table ne se lit pas).
function placeOf(value, column, labels) {
  if (!column || EMPTY(value)) return '';
  if (baseType(column.type) !== 'Ref') return textOf(value);
  return typeof value === 'number' && value > 0 ? String(labels?.get(value) ?? unnamed(value)) : '';
}

export function peopleOf(value, column, labels) {
  if (!column || EMPTY(value)) return [];
  const base = baseType(column.type);
  const items = listItems(value);
  if (base === 'Ref' || base === 'RefList') return items.filter(id => typeof id === 'number' && id > 0).map(id => labels?.get(id) ?? unnamed(id));
  return items.filter(item => !EMPTY(item)).map(String);
}

// Une ligne de Grist en ligne du module, ou null quand une de ses dates est illisible. cols : la colonne de chaque rôle, ou null (ce rôle n'est pas relié).
function lineFrom(row, { title, start, end, color, person, place, description }, { refLabels, placeLabels, canMove }) {
  const cell = column => (column ? row[column.id] : null);
  if (unreadableDate(cell(start)) || unreadableDate(cell(end))) return null;
  const [debut, fin] = [dateIn(row, start), dateIn(row, end)];
  return {
    id: row.id, titre: textOf(cell(title)), debut, fin, avecHeure: [debut, fin].some(day => Boolean(day?.includes('T'))),
    couleur: colorOf(cell(color), color), responsables: peopleOf(cell(person), person, refLabels), modifiable: canMove,
    categorie: color ? textOf(cell(color)) : '', lieu: placeOf(cell(place), place, placeLabels), description: description ? textOf(cell(description)) : '',
  };
}

// rows : lignes de `fetchTable` ; columns : celles de la table (model.js) ; refLabels, placeLabels : Map(identifiant → texte) des colonnes Personne et Lieu quand ce sont des
// Références. La catégorie est le texte de la colonne des couleurs. Rend { lines, unreadable } : `unreadable` compte les lignes écartées pour une date illisible (l'hôte le dit).
export function toLines(rows, { mapping, columns, refLabels = null, placeLabels = null, canMove = true }) {
  const col = role => (mapping[role] ? columns.find(c => c.id === mapping[role]) ?? null : null);
  const cols = Object.fromEntries(['title', 'start', 'end', 'color', 'person', 'place', 'description'].map(role => [role, col(role)]));
  const lines = [];
  let unreadable = 0;
  for (const row of rows) {
    const line = lineFrom(row, cols, { refLabels, placeLabels, canMove });
    if (line) lines.push(line); else unreadable++;
  }
  return { lines, unreadable };
}

function writableColumn(mapping, columns, role) {
  const colId = mapping[role];
  const column = colId ? columns.find(c => c.id === colId) : null;
  if (!column) throw new Error(`écriture refusée : ${role} (colonne absente)`);
  if (column.isFormula) throw new Error(`écriture refusée : ${role} (colonne à formule)`);
  return column;
}

function assertUsable(mapping, columns) {
  if (!verify(mapping, columns).ok) throw new Error('écriture refusée : correspondance incomplète');
}

// Un déplacement : Début reçoit `debut` ; Fin reçoit `fin` si elle est reliée et que la ligne en avait une, ou que le geste donne une durée (fin différente du début).
// `previous` : la ligne de Grist avant le geste, pour garder l'heure d'une colonne DateTime quand le module rend un jour sans heure.
export function moveAction(tableId, previous, { debut, fin }, { mapping, columns }) {
  assertUsable(mapping, columns);
  const values = {};
  const start = writableColumn(mapping, columns, 'start');
  values[start.id] = toGrist(debut, start.type, previous?.[start.id]);
  if (mapping.end) {
    const hadEnd = typeof previous?.[mapping.end] === 'number' && previous[mapping.end] !== 0;
    if (hadEnd || (!EMPTY(fin) && fin !== debut)) {
      const end = writableColumn(mapping, columns, 'end');
      values[end.id] = toGrist(fin || debut, end.type, previous?.[end.id]);
    }
  }
  return ['UpdateRecord', tableId, previous.id, values];
}

// Une tâche de la description cochée ou décochée dans la fiche : la cellule Description réécrite, seule la marque de cette ligne change (checklist.js). `row` : la ligne relue
// juste avant dans Grist. Rend null quand la tâche est déjà dans cet état (rien à écrire).
export function taskAction(tableId, row, { line, done }, { mapping, columns }) {
  assertUsable(mapping, columns);
  const column = writableColumn(mapping, columns, 'description');
  const next = withTask(textOf(row?.[column.id]), line, done);
  return next === undefined ? null : ['UpdateRecord', tableId, row.id, { [column.id]: next }];
}

// Une saisie rapide : une ligne neuve avec son titre et son début ; rien d'autre n'est écrit (la fiche complète reste à Grist).
export function addAction(tableId, { debut, titre }, { mapping, columns }) {
  assertUsable(mapping, columns);
  const name = typeof titre === 'string' ? titre.trim() : '';
  if (!name) throw new Error('écriture refusée : titre vide');
  const title = writableColumn(mapping, columns, 'title');
  const start = writableColumn(mapping, columns, 'start');
  return ['AddRecord', tableId, null, { [title.id]: name, [start.id]: toGrist(debut, start.type) }];
}

// La bulle de création (lot C) : une ligne neuve avec son titre, son début, sa fin quand Fin est reliée et que le geste donne une durée, la valeur choisie d'une colonne Choix
// (`choice` : { colId, value }, une des valeurs de la colonne) et la personne choisie dans l'annuaire de GFS (`person` : son nom, ou { name, table, ligne } ; dans la colonne
// Personne, sa ligne quand c'est une Référence vers son annuaire), et les attributs remplis dans la bulle (`values` : { colId: valeur }, vérifiés par create-cells.js).
// Rien d'autre n'est écrit ; le reste de la fiche se remplit dans Grist (« Plus d'options »).
export function createAction(tableId, { titre, debut, fin, choice = null, person = null, values: typed = {} }, { mapping, columns }) {
  assertUsable(mapping, columns);
  const name = typeof titre === 'string' ? titre.trim() : '';
  if (!name) throw new Error('écriture refusée : titre vide');
  const title = writableColumn(mapping, columns, 'title');
  const start = writableColumn(mapping, columns, 'start');
  const values = { [title.id]: name, [start.id]: toGrist(debut, start.type) };
  if (mapping.end && !EMPTY(fin) && fin !== debut) {
    const end = writableColumn(mapping, columns, 'end');
    values[end.id] = toGrist(fin, end.type);
  }
  if (choice) {
    const column = columns.find(c => c.id === choice.colId);
    if (!column || column.isFormula || baseType(column.type) !== 'Choice') throw new Error(`écriture refusée : ${choice.colId} (colonne absente)`);
    if (!column.choices.some(c => c.value === choice.value)) throw new Error(`écriture refusée : ${choice.colId} (valeur hors de la liste)`);
    values[column.id] = choice.value;
  }
  Object.assign(values, createCells(typed, columns, Object.keys(values)));
  const named = typeof person === 'string' ? person.trim() : person?.name;
  if (named) {
    const cell = personCell({}, person, { mapping, columns }, { roleOnly: true });
    if (cell && cell.colId in values) throw new Error('écriture refusée : personne (colonne déjà écrite)');
    if (cell) values[cell.colId] = cell.value;
  }
  return ['AddRecord', tableId, null, values];
}

// De quoi défaire une mise à jour : les mêmes colonnes, avec les valeurs que la ligne avait avant (`previous`, telle que Grist la rendait).
export function undoOfUpdate(previous, [, tableId, rowId, values]) {
  return ['UpdateRecord', tableId, rowId, Object.fromEntries(Object.keys(values).map(colId => [colId, previous?.[colId] ?? null]))];
}

// Défaire et refaire une création : retirer la ligne, puis la rajouter avec le même identifiant (comme le fait l'annulation de Grist), pour que les gestes suivants la retrouvent.
export function creationSteps([, tableId, , values], rowId) {
  return { undo: ['RemoveRecord', tableId, rowId], redo: ['AddRecord', tableId, rowId, values] };
}

// Défaire ou refaire sans jamais écraser ce qui a été écrit depuis dans Grist : la ligne doit être telle que le geste l'a laissée. `opposite` est l'action qui l'y a mise : pour un
// déplacement, ses colonnes ont encore ces valeurs ; pour retirer une ligne créée, elle a encore ses valeurs et ses autres colonnes de données sont restées vides (les formules,
// les formules déclenchées et les colonnes `GFS_` de GFS ne comptent pas). `rows` : la table relue juste avant. Rend null quand on peut rejouer, sinon 'changed'.
const untouched = value => value === null || value === undefined || value === '' || value === false || value === 0 || (Array.isArray(value) && (value.length === 0 || (value[0] === 'L' && value.length === 1)));
// Une liste (Choix multiple, Liste de références) se compare par ses valeurs : Grist en rend une neuve à chaque lecture.
const sameList = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => v === b[i]);
const same = (a, b) => a === b || sameList(a, b) || (untouched(a) && untouched(b));
export function replayConflict(action, opposite, rows, columns = []) {
  // Un import retiré d'un coup : chaque ligne passe la même garde qu'une création, avec ses propres valeurs.
  if (action[0] === 'BulkRemoveRecord') {
    const [, tableId, ids] = action;
    const values = opposite?.[3] ?? {};
    const at = i => Object.fromEntries(Object.entries(values).map(([colId, list]) => [colId, list[i]]));
    return ids.some((id, i) => replayConflict(['RemoveRecord', tableId, id], ['AddRecord', tableId, id, at(i)], rows, columns)) ? 'changed' : null;
  }
  const [kind, , rowId] = action;
  if (kind !== 'UpdateRecord' && kind !== 'RemoveRecord') return null;
  const row = (rows ?? []).find(r => r.id === rowId);
  const expected = opposite?.[3] ?? {};
  if (!row || !Object.entries(expected).every(([colId, value]) => same(row[colId], value))) return 'changed';
  if (kind === 'UpdateRecord') return null;
  const others = columns.filter(c => !c.isFormula && !c.trigger && !(c.id in expected) && !c.id.startsWith('GFS_'));
  return others.every(c => untouched(row[c.id])) ? null : 'changed';
}

// Un refus de Grist en clé de message : la personne lit pourquoi, jamais le texte brut de l'erreur.
export function refusalReason(error) {
  const text = String(error?.message ?? error ?? '');
  const person = /personne \((person\.\w+)\)/.exec(text);
  if (person) return person[1];
  const agenda = /écriture refusée : ((?:agenda|trash|repeat|answer|moderation|admins|tuesday|overlay)\.\w+)/.exec(text);
  if (agenda) return agenda[1];
  if (/ligne changée/i.test(text)) return 'refusal.changed';
  // Annuler une colonne créée qui a reçu des valeurs depuis (« Enregistrer » de « Colonnes et attributs », attribute-host.js pour l'ancienne fenêtre) : c'est Calendrier+ qui refuse.
  if (/attribut rempli/.test(text)) return 'refusal.filled';
  if (/formula|formule/i.test(text)) return 'refusal.formula';
  if (/access|permission|denied|read-only|readonly|blocked by access rules/i.test(text)) return 'refusal.rights';
  if (/table introuvable|column .* not found|KeyError|Invalid column|absente/i.test(text)) return 'refusal.column';
  return 'refusal.other';
}

// Le message brut d'un refus que refusalReason ne sait pas nommer (« refusal.other »), coupé à 200 signes, pour que la personne puisse le transmettre (le bug du 03/12 dans GFS
// n'avait que « Grist a refusé le changement ») ; null quand la clé suffit.
export function refusalDetail(error) {
  if (refusalReason(error) !== 'refusal.other') return null;
  const text = String(error?.message ?? error ?? '').replace(/\s+/g, ' ').trim();
  if (!text) return null;
  return text.length > 200 ? `${text.slice(0, 199)}…` : text;
}
