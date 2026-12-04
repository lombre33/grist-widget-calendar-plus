// Les gestes de la corbeille dans Grist (trash-model.js) : mettre à la corbeille, restaurer, supprimer définitivement, vider. Chacun rend de quoi se défaire et se refaire
// ({ undo(), redo() } : des promesses), que l'hôte garde pour Annuler / Rétablir ; un retour ne s'écrit que si la ligne est encore telle que le geste l'a laissée (sinon « ligne
// changée », dit à la personne). La source (grist/source.js) prête son état, son port et sa relecture ; ici, aucun DOM.
import { rowsOf } from '../grist/model.js';
import { replayConflict, undoOfUpdate } from '../grist/entries.js';
import { gestureWithNewColumn } from '../grist/new-column.js';
import { addTrashColumnAction, freeColumnId, purgeSteps, restoreAction, trashAction, trashColumnOf, trashColumnPlan } from './trash-model.js';
import { AGENDA, AGENDAS_TABLE, AGENDA_COLUMNS } from '../grist/agenda-files.js';
import { unnamedAgenda } from '../grist/unnamed.js';
import { adminsState } from '../rights/groups.js';

const refused = reason => new Error(`écriture refusée : ${reason}`);

// Ce que la source garde de la corbeille de la table lue : sa colonne, la raison de griser le geste, ses lignes (de tous les agendas de la table) et leurs lignes du module ;
// `agendas` : les agendas de la table des événements de Calendrier+ ([{ id, name, admins }]), null pour une autre table.
export const emptyTrash = () => ({ column: null, problem: null, rows: [], lines: [], agendas: null });

// Les agendas de la corbeille (« voir par agenda », demande d'Antoine du 04/12) : seulement quand la table lue porte la Référence `Agenda` de Calendrier+, et lus seulement quand la
// corbeille a des événements. `admins` : ce que la cellule `Admins` de chacun dit de la personne (app/rights/groups.js).
export async function trashAgendas(port, columns, trashed) {
  if (!columns.some(c => c.id === AGENDA && c.type === `Ref:${AGENDAS_TABLE}`)) return null;
  if (!trashed.length) return [];
  try {
    return rowsOf(await port.fetchTable(AGENDAS_TABLE)).map(row => ({ id: row.id, name: String(row[AGENDA_COLUMNS.name] ?? '').trim() || unnamedAgenda(row.id), admins: adminsState(row) }));
  } catch (error) {
    return [];
  }
}

// Sans agenda ouvert, « Mis à la corbeille par » n'existe pas (app/provenance/provenance-source.js).
const NO_PROVENANCE = Object.freeze({ deleted: () => ({ add: null, colId: null, label: null, values: {}, clear: {} }), decline: () => {} });
const withValues = (action, values) => (Object.keys(values).length ? [action[0], action[1], action[2], { ...action[3], ...values }] : action);

// provenance : « Mis à la corbeille par » (provenance-source.js) : la personne écrite avec la date (dans GFS), la colonne créée au premier geste d'un agenda, vidée à la restauration.
export function trashGestures({ state, port, pending, write, reload, provenance = NO_PROVENANCE }) {
  const columns = tableId => state.model.tables[tableId]?.columns ?? [];
  const fresh = async tableId => rowsOf(await port.fetchTable(tableId));
  const rowOf = async (tableId, id) => {
    const row = (await fresh(tableId)).find(r => r.id === id);
    if (!row) throw new Error('ligne introuvable');
    return row;
  };
  async function checked(action, opposite) {
    if (replayConflict(action, opposite, await fresh(action[1]), columns(action[1]))) throw refused('ligne changée');
    return write(action);
  }
  const steps = (undo, redo) => ({ undo: () => checked(undo, redo), redo: () => checked(redo, undo) });
  const ready = () => { if (state.status !== 'ready') throw refused('source pas prête'); };

  const deps = { port, pending, reload, fresh, columns, checked, refused };
  // La première fois : la colonne et la date dans le même lot (grist/new-column.js), avec « Mis à la corbeille par » dans un agenda. Annuler vide la date et retire les colonnes si
  // plus rien ne les utilise ; Rétablir les recrée au besoin.
  async function trashWithNewColumn(tableId, id, { language, zone, now }) {
    const plan = trashColumnPlan(tableId, language);
    const column = { id: freeColumnId(plan.id, columns(tableId)), label: plan.label, type: 'DateTime' };
    const by = provenance.deleted(column.id);
    const gesture = by2 => ({ tableId, rowId: id, colId: column.id, add: [addTrashColumnAction(tableId, column, zone), ...(by2.add ? [by2.add] : [])],
      put: withValues(trashAction(tableId, id, column, now), by2.values), clear: withValues(restoreAction(tableId, id, column.id), by2.clear),
      removes: [...(by2.add ? [by2.colId] : []), column.id] });
    const made = await withoutRefusedColumn(by, by2 => gestureWithNewColumn(deps, gesture(by2)));
    return { createdColumn: column.label, ...(made.by ? { createdBy: made.by } : {}), ...made.steps };
  }
  // La corbeille est là, « Mis à la corbeille par » manque (un agenda d'avant la 0.67.0) : elle naît avec la date ; Annuler la retire tant qu'elle ne sert qu'à cette ligne.
  async function trashWithNewBy(tableId, id, column, by, now) {
    const gesture = { tableId, rowId: id, colId: by.colId, add: by.add, put: withValues(trashAction(tableId, id, column, now), by.values),
      clear: withValues(restoreAction(tableId, id, column.id), by.clear) };
    return { createdColumn: by.label, ...(await gestureWithNewColumn(deps, gesture)) };
  }
  // Grist refuse la colonne neuve de provenance (règles d'accès) : le geste se refait sans elle, et ne la redemande plus de la visite.
  async function withoutRefusedColumn(by, run) {
    if (!by.add) return { steps: await run(by), by: null };
    try { return { steps: await run(by), by: by.label }; } catch (error) {
      provenance.decline();
      return { steps: await run(provenance.deleted(null)), by: null };
    }
  }

  return {
    // « Mettre à la corbeille » (la fiche, Suppr) : la date du geste dans la colonne de la corbeille, créée au premier geste. `options` : { language, zone, now }.
    async trash(id, options = {}) {
      ready();
      const tableId = state.tableId;
      const { column, problem } = trashColumnOf(columns(tableId));
      if (problem) throw refused(problem);
      if (!column) return trashWithNewColumn(tableId, id, options);
      const by = provenance.deleted(column.id);
      if (by.add) {
        try { return await trashWithNewBy(tableId, id, column, by, options.now); } catch (error) { provenance.decline(); }
      }
      const previous = await rowOf(tableId, id);
      const action = withValues(trashAction(tableId, id, column, options.now), by.add ? {} : by.values);
      await write(action);
      return steps(undoOfUpdate(previous, action), action);
    },
    // « Restaurer » : la colonne de la corbeille se vide, l'événement revient à sa place.
    async restore(id) {
      ready();
      const colId = state.trash?.column?.id;
      if (!colId) throw refused('trash.none');
      const previous = await rowOf(state.tableId, id);
      // « Mis à la corbeille par » se vide avec la date : Annuler la restauration remet la personne d'avant, pas celle qui annule.
      const by = provenance.deleted(colId);
      const action = withValues(restoreAction(state.tableId, id, colId), by.add ? {} : by.clear);
      await write(action);
      return steps(undoOfUpdate(previous, action), action);
    },
    // « Supprimer définitivement » (une ligne de la corbeille, ou toutes avec `ids` absent) : les lignes quittent la table. Annuler les remet avec leurs numéros et leurs valeurs, si
    // ces numéros sont encore libres ; Rétablir les retire de nouveau, si elles n'ont pas changé entre-temps.
    async purge(ids = null) {
      ready();
      const tableId = state.tableId;
      const colId = state.trash?.column?.id;
      const wanted = new Set(ids ?? (state.trash?.rows ?? []).map(row => row.id));
      const rows = (await fresh(tableId)).filter(row => wanted.has(row.id) && colId && row[colId]);
      if (!rows.length) throw refused('trash.gone');
      const { action, undo } = purgeSteps(tableId, rows, columns(tableId));
      await write(action);
      const present = async () => new Set((await fresh(tableId)).map(row => row.id));
      return {
        count: rows.length,
        async undo() {
          const now = await present();
          if (action[2].some(rowId => now.has(rowId))) throw refused('ligne changée');
          return write(undo);
        },
        async redo() {
          const now = await fresh(tableId);
          const same = rows.every(row => !replayConflict(['UpdateRecord', tableId, row.id, {}], ['UpdateRecord', tableId, row.id, pick(row, undo[3])], now, columns(tableId)));
          if (!same) throw refused('ligne changée');
          return write(action);
        },
      };
    },
  };
}

// Les valeurs de données d'une ligne, telles que `purgeSteps` les a gardées (les colonnes de `values`).
const pick = (row, values) => Object.fromEntries(Object.keys(values).map(colId => [colId, row[colId] ?? null]));
