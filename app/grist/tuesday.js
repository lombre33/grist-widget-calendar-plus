// Les tâches de Tuesday (l'app de tâches de GFS) vues comme des événements (demande d'Antoine du 10/12/2026 : « je crée des tâches sur Tuesday, elles deviennent des événements sur
// Calendar+ que je peux gérer sur le Gantt »). Rien n'est copié, aucune table n'est créée : Tuesday garde, dans `Tuesday_Projects`, une ligne par projet (la table des tâches, `Source`,
// et la colonne choisie pour chaque rôle : `ColTitle`, `ColStart`, `ColDue`…). Calendrier+ lit cette correspondance au lieu de deviner les colonnes par leur nom, montre chaque tâche
// de son début à son échéance et, quand on la déplace ou qu'on l'étire, n'écrit que ces deux dates, avec la règle de la chronologie de Tuesday (jamais une date inventée en déplaçant).
// Pur : aucun Grist, aucun DOM.
import { ajouterJours, ecartEnJours } from '../../kit/js/calendrier/noyau/dates.js';
import { baseType, fromGrist, isDayText, toGrist } from './dates.js';
import { colorOf, peopleOf, textOf } from './entries.js';

export const TUESDAY_TABLE = 'Tuesday_Projects';

// Le rôle de Tuesday → la colonne de `Tuesday_Projects` qui garde le nom de la colonne choisie ; les types que Tuesday accepte pour ce rôle (js/core/mapping.js de Tuesday).
const ROLE_COLUMN = { title: 'ColTitle', status: 'ColStatus', person: 'ColAssignee', start: 'ColStart', due: 'ColDue', group: 'ColGroup', description: 'ColDescription' };
const TYPES = { title: ['Text'], status: ['Choice'], person: ['Ref', 'RefList', 'Text'], start: ['Date', 'DateTime'], due: ['Date', 'DateTime'], group: ['Choice', 'Ref'], description: ['Text'] };
const ROLES = Object.keys(ROLE_COLUMN);

const clean = value => (typeof value === 'string' ? value.trim() : '');
const EMPTY = value => value === null || value === undefined || value === '';

// Les projets de Tuesday : [{ id, name, source, columns: { title, status, person, start, due, group, description } }] (le nom de colonne de chaque rôle, ou null). Une ligne sans
// table des tâches ou sans colonne de titre ne dit rien.
export function projectsOf(rows) {
  return (Array.isArray(rows) ? rows : [])
    .map(row => ({ id: row.id, name: clean(row.Name), source: clean(row.Source), columns: Object.fromEntries(ROLES.map(role => [role, clean(row[ROLE_COLUMN[role]]) || null])) }))
    .filter(project => project.source && project.columns.title);
}

// Le projet qui lit une table : le premier (le plus ancien) avec au moins une date reliée.
export const projectFor = (projects, tableId) => (projects ?? []).find(project => project.source === tableId && (project.columns.start || project.columns.due)) ?? null;

// Les colonnes d'un projet, vérifiées contre celles de la table : { cols: { rôle: colonne | null }, problem }. Une colonne absente ou d'un type que son rôle ne lit pas est écartée ;
// sans titre ou sans aucune date, la table ne se montre pas (`problem`). Une même colonne ne sert pas deux rôles de date.
export function tuesdayColumns(project, columns = []) {
  const cols = Object.fromEntries(ROLES.map(role => {
    const column = project?.columns?.[role] ? columns.find(c => c.id === project.columns[role]) ?? null : null;
    return [role, column && TYPES[role].includes(baseType(column.type)) ? column : null];
  }));
  if (cols.start && cols.start === cols.due) cols.due = null;
  return { cols, problem: cols.title && (cols.start || cols.due) ? null : 'overlay.noColumns' };
}

// Le projet qui sait lire cette table, ou null (sans projet, ou sa correspondance ne va plus avec la table : les noms des colonnes la liront, en lecture seule).
export function usableProject(projects, tableId, columns) {
  const project = projectFor(projects, tableId);
  return project && !tuesdayColumns(project, columns).problem ? project : null;
}

// Le jour d'une cellule de date (« AAAA-MM-JJ », jamais d'heure : une tâche n'a que des jours), null si elle est vide ou illisible.
const dayIn = (row, column) => (column ? fromGrist(row[column.id], column.type)?.slice(0, 10) ?? null : null);
const unreadable = (row, column) => Boolean(column) && !EMPTY(row[column.id]) && typeof row[column.id] !== 'number';

// Les jours que la tâche montre (comme Tuesday) : début → échéance ; une seule date fait un jour ; un début après l'échéance montre l'échéance.
function shownDays(start, due) {
  if (start && due && start > due) return { debut: due, fin: due };
  return { debut: start ?? due, fin: due ?? start };
}

const groupText = (value, column, labels) => (baseType(column.type) === 'Ref' ? (typeof value === 'number' && value > 0 ? String(labels?.get(value) ?? '') : '') : textOf(value));

// Les dates des deux colonnes sont-elles écrites par Calendrier+ ? Au moins une colonne de date qui n'est pas une formule.
const writable = cols => [cols.start, cols.due].some(column => column && !column.isFormula);
const cell = (row, column) => (column ? row[column.id] : undefined);

// La correspondance pour la fiche (les rôles de Calendrier+) : l'échéance seule sert de début.
const mappingOf = cols => ({ title: cols.title.id, start: (cols.start ?? cols.due).id, end: cols.start && cols.due ? cols.due.id : null, color: cols.status?.id ?? null,
  person: cols.person?.id ?? null, place: null, description: cols.description?.id ?? null });

function lineFrom(row, cols, labels) {
  const { debut, fin } = shownDays(dayIn(row, cols.start), dayIn(row, cols.due));
  const status = textOf(cell(row, cols.status));
  const group = cols.group ? groupText(row[cols.group.id], cols.group, labels.groups) : '';
  return { id: row.id, titre: textOf(cell(row, cols.title)), debut, fin, avecHeure: false, statut: status, couleur: colorOf(cell(row, cols.status), cols.status),
    responsables: peopleOf(cell(row, cols.person), cols.person, labels.people), modifiable: writable(cols), categorie: group || status, lieu: '', description: textOf(cell(row, cols.description)),
    tuesday: true };
}

// Les lignes du module d'une table de tâches, d'après le projet de Tuesday : { mapping (pour la fiche), lines (identifiant : le numéro de la ligne), unreadable, problem }.
// refLabels : Map(numéro → texte) de la colonne Responsable quand c'est une Référence ; groupLabels : de la colonne Groupe.
export function readTuesday(rows, { project, columns, refLabels = null, groupLabels = null }) {
  const { cols, problem } = tuesdayColumns(project, columns);
  if (problem) return { mapping: null, lines: [], unreadable: 0, problem };
  const readable = rows.filter(row => !unreadable(row, cols.start) && !unreadable(row, cols.due));
  const labels = { people: refLabels, groups: groupLabels };
  return { mapping: mappingOf(cols), lines: readable.map(row => lineFrom(row, cols, labels)), unreadable: rows.length - readable.length, problem: null };
}

const dayPart = text => (typeof text === 'string' ? text.slice(0, 10) : '');
const shifted = (start, due, delta) => ({ ...(start ? { start: ajouterJours(start, delta) } : {}), ...(due ? { due: ajouterJours(due, delta) } : {}) });

// Les jours à écrire { start?, due? } pour un geste { first, last } sur une tâche aux dates { start, due } ; null quand rien ne change.
//   - tâche sans date déposée sur un jour : l'échéance, sinon le début (règle de Tuesday) ;
//   - déplacer (début et fin du même écart) : seulement les dates que la tâche a déjà, du même écart ;
//   - étirer : la poignée de droite change l'échéance, celle de gauche le début (qui naît ainsi sur une échéance seule).
function wantedDays(cols, { start, due }, { first, last }) {
  const before = shownDays(start, due);
  const [startMoved, endMoved] = [first !== before.debut, last !== before.fin];
  if (!startMoved && !endMoved) return null;
  if (!before.debut) return cols.due ? { due: last } : { start: first };
  if (startMoved && endMoved && ecartEnJours(before.debut, first) === ecartEnJours(before.fin, last)) return shifted(start, due, ecartEnJours(before.debut, first));
  return { ...(startMoved ? { start: first } : {}), ...(endMoved ? { due: last } : {}) };
}

// Les jours en valeurs de Grist, pour les colonnes du projet : refusé quand la colonne manque pour la poignée utilisée, ou que c'est une formule.
function valuesOf(cols, row, wanted) {
  const values = {};
  for (const [role, day] of Object.entries(wanted)) {
    const column = cols[role];
    if (!column) throw new Error(`écriture refusée : tuesday.${role === 'start' ? 'noStart' : 'noDue'}`);
    if (column.isFormula) throw new Error(`écriture refusée : ${column.id} (colonne à formule)`);
    values[column.id] = toGrist(day, column.type, row[column.id]);
  }
  return values;
}

// L'échéance ne passe pas avant le début : sauf une tâche déjà à l'envers, qu'on déplace sans la réparer.
function assertOrder(wanted, { start, due }) {
  const [newStart, newDue] = [wanted.start ?? start, wanted.due ?? due];
  if (newStart && newDue && newStart > newDue && !(start && due && start > due)) throw new Error('écriture refusée : tuesday.order');
}

// Ce que le module demande à Tuesday d'écrire quand une tâche change de jours : { colonne: valeur de Grist } ; null quand rien ne change. `row` : la ligne de Grist relue juste avant.
// Refusé, avec sa raison dans le message (refusalReason) : colonne à formule, colonne absente pour la poignée utilisée, fin avant le début, date illisible.
export function moveValues(cols, row, { debut, fin }) {
  const days = { start: dayIn(row, cols.start), due: dayIn(row, cols.due) };
  const [first, last] = [dayPart(debut), dayPart(fin) || dayPart(debut)];
  if (!isDayText(first) || !isDayText(last)) throw new Error(`écriture refusée : date illisible (${debut})`);
  const wanted = wantedDays(cols, days, { first, last });
  if (!wanted) return null;
  const values = valuesOf(cols, row, wanted);
  assertOrder(wanted, days);
  return values;
}
