// Les gestes de la corbeille dans Grist (trash-model.js) : mettre à la corbeille, restaurer, supprimer définitivement, vider. Chacun rend de quoi se défaire et se refaire
// ({ undo(), redo() } : des promesses), que l'hôte garde pour Annuler / Rétablir ; un retour ne s'écrit que si la ligne est encore telle que le geste l'a laissée (sinon « ligne
// changée », dit à la personne). La source (grist/source.js) prête son état, son port et sa relecture ; ici, aucun DOM.
import { rowsOf } from '../grist/model.js';
import { replayConflict, undoOfUpdate } from '../grist/entries.js';
import { addTrashColumnAction, freeColumnId, purgeSteps, restoreAction, trashAction, trashColumnOf, trashColumnPlan } from './trash-model.js';

const refused = reason => new Error(`écriture refusée : ${reason}`);

// Ce que la source garde de la corbeille de la table lue : sa colonne, la raison de griser le geste, ses lignes (dans l'agenda ouvert seulement) et leurs lignes du module.
export const emptyTrash = () => ({ column: null, problem: null, rows: [], lines: [] });

export function trashGestures({ state, port, pending, write, reload }) {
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

  // La première fois : la colonne et la date dans le même lot. Annuler vide la date et retire la colonne si plus rien ne l'utilise ; Rétablir la recrée au besoin.
  async function trashWithNewColumn(tableId, id, { language, zone, now }) {
    const plan = trashColumnPlan(tableId, language);
    const column = { id: freeColumnId(plan.id, columns(tableId)), label: plan.label, type: 'DateTime' };
    const add = addTrashColumnAction(tableId, column, zone);
    const put = trashAction(tableId, id, column, now);
    const create = async () => { await pending.track(port.apply([add, put])); await reload(); };
    await create();
    return {
      createdColumn: column.label,
      async undo() {
        const rows = await fresh(tableId);
        if (replayConflict(restoreAction(tableId, id, column.id), put, rows, columns(tableId))) throw refused('ligne changée');
        const alone = rows.every(row => row.id === id || !row[column.id]);
        await pending.track(port.apply([alone ? ['RemoveColumn', tableId, column.id] : restoreAction(tableId, id, column.id)]));
        await reload();
      },
      async redo() {
        if (!columns(tableId).some(c => c.id === column.id)) return create();
        return checked(put, restoreAction(tableId, id, column.id));
      },
    };
  }

  return {
    // « Mettre à la corbeille » (la fiche, Suppr) : la date du geste dans la colonne de la corbeille, créée au premier geste. `options` : { language, zone, now }.
    async trash(id, options = {}) {
      ready();
      const tableId = state.tableId;
      const { column, problem } = trashColumnOf(columns(tableId));
      if (problem) throw refused(problem);
      if (!column) return trashWithNewColumn(tableId, id, options);
      const previous = await rowOf(tableId, id);
      const action = trashAction(tableId, id, column, options.now);
      await write(action);
      return steps(undoOfUpdate(previous, action), action);
    },
    // « Restaurer » : la colonne de la corbeille se vide, l'événement revient à sa place.
    async restore(id) {
      ready();
      const colId = state.trash?.column?.id;
      if (!colId) throw refused('trash.none');
      const previous = await rowOf(state.tableId, id);
      const action = restoreAction(state.tableId, id, colId);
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
