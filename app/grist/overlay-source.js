// Les tables superposées, côté Grist : leur lecture (une par table, jamais une erreur de toute la source), les projets de Tuesday qui savent lire leurs tâches, et le geste d'écrire
// les dates d'une tâche de Tuesday quand on la déplace ou qu'on l'étire sur le calendrier ou le Gantt (tuesday.js). Une autre table superposée ne s'écrit jamais.
import { columnOf, rowsOf } from './model.js';
import { overlayMapping, overlayProblem, readOverlay, splitId } from './overlay.js';
import { refReads } from './ref-labels.js';
import { TUESDAY_TABLE, moveValues, projectsOf, tuesdayColumns, usableProject } from './tuesday.js';
import { undoOfUpdate } from './entries.js';
import { splitTrash, trashColumnOf } from '../trash/trash-model.js';

// Les projets de Tuesday du document : [] quand il n'y a pas de `Tuesday_Projects` ou qu'elle ne se lit pas (la table se lit alors par les noms de ses colonnes, en lecture seule).
async function readProjects(state, port) {
  if (!state.model.tables[TUESDAY_TABLE]) return [];
  try { return projectsOf(rowsOf(await port.fetchTable(TUESDAY_TABLE))); } catch (error) { return []; }
}

// Une table de tâches de Tuesday (le projet `project`) : ses lignes, avec le texte du responsable et du groupe quand ce sont des Références.
async function readTasks(state, port, tableId, rows, project) {
  const columns = state.model.tables[tableId].columns;
  const { cols } = tuesdayColumns(project, columns);
  const { labels } = await refReads(state, port, [cols.person, cols.group]);
  return readOverlay(splitTrash(rows, trashColumnOf(columns).column?.id).live, { tableId, columns, project, refLabels: cols.person ? labels.get(cols.person.id) : null, groupLabels: cols.group ? labels.get(cols.group.id) : null });
}

// Les tables superposées (overlay.js) : chacune lue à part ; une table disparue, sans Titre ou Début reconnus, ou illisible donne une liste vide et sa raison, jamais une erreur
// de toute la source. Les projets de Tuesday sont lus d'abord (`state.tuesday`) : le menu s'en sert aussi pour les tables pas encore superposées.
export async function readOverlays(state, port, chosen) {
  state.tuesday = await readProjects(state, port);
  const overlays = [];
  for (const tableId of chosen) {
    const problem = tableId === state.tableId ? 'overlay.main' : overlayProblem(state.model, state.tableId, tableId, [], state.tuesday);
    if (problem) { overlays.push({ tableId, mapping: null, rows: [], lines: [], unreadable: 0, problem }); continue; }
    const columns = state.model.tables[tableId].columns;
    try {
      const rows = rowsOf(await port.fetchTable(tableId));
      const project = usableProject(state.tuesday, tableId, columns);
      if (project) { overlays.push(await readTasks(state, port, tableId, rows, project)); continue; }
      const mapping = overlayMapping(columns);
      const [person, place] = ['person', 'place'].map(role => (mapping[role] ? columnOf(state.model, tableId, mapping[role]) : null));
      const { labels } = await refReads(state, port, [person, place]);
      overlays.push(readOverlay(splitTrash(rows, trashColumnOf(columns).column?.id).live, { tableId, columns, refLabels: person ? labels.get(person.id) : null, placeLabels: place ? labels.get(place.id) : null }));
    } catch (error) {
      overlays.push({ tableId, mapping: null, rows: [], lines: [], unreadable: 0, problem: 'overlay.unreadable' });
    }
  }
  state.overlays = overlays;
  if (chosen.length) port.watchOtherTable?.(true);
}

// Déplacer ou étirer une tâche de Tuesday (`id` : « Table:7 ») : ses dates, et elles seules, écrites dans la table de Tuesday, la ligne relue juste avant ; rend { undo, redo }, ou null
// quand rien ne change. Une table superposée sans projet de Tuesday, ou qui n'est pas superposée, se lit seulement.
export async function moveTask({ state, port, write }, id, dates) {
  const split = splitId(id);
  const overlay = split ? (state.overlays ?? []).find(o => o.tableId === split.tableId) : null;
  if (!overlay?.tuesday) throw new Error('écriture refusée : overlay.readOnly');
  const { cols } = tuesdayColumns(overlay.tuesday, state.model.tables[split.tableId]?.columns ?? []);
  const previous = rowsOf(await port.fetchTable(split.tableId)).find(row => row.id === split.rowId);
  if (!previous) throw new Error('ligne introuvable');
  const values = moveValues(cols, previous, dates);
  if (!values) return null;
  const action = ['UpdateRecord', split.tableId, previous.id, values];
  await write(action);
  return { undo: undoOfUpdate(previous, action), redo: action };
}

// Les gestes du calendrier, avec « move » aiguillé : une tâche de Tuesday superposée (« Table:7 ») s'écrit dans la table de Tuesday (moveTask) ; tout le reste suit son chemin.
export function withOverlayMove(gestures, ctx) {
  return { ...gestures, move: (id, dates) => (splitId(id) ? moveTask(ctx, id, dates) : gestures.move(id, dates)) };
}
