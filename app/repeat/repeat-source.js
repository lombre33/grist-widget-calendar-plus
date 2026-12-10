// Le geste « Répéter » de la fiche dans Grist (repeat-model.js) : choisir la répétition d'un événement, ou la fin de sa répétition. La colonne absente naît au premier geste,
// avec la valeur, dans le même lot (grist/new-column.js). Chaque geste rend de quoi se défaire et se refaire ({ undo(), redo() }), gardé comme les autres : un retour ne
// s'écrit que si la ligne est encore telle que le geste l'a laissée. La source (grist/source.js) prête son état, son port et sa relecture ; ici, aucun DOM.
import { rowsOf } from '../grist/model.js';
import { replayConflict, undoOfUpdate } from '../grist/entries.js';
import { gestureWithNewColumn } from '../grist/new-column.js';
import { freeColumnId } from '../trash/trash-model.js';
import { addRuleColumnAction, addUntilColumnAction, repeatColumnsOf, repeatColumnsPlan, ruleValue, untilOf, untilValue } from './repeat-model.js';
import { regleDe } from '../../kit/js/calendrier/noyau/repetitions.js';

const refused = reason => new Error(`écriture refusée : ${reason}`);

// La raison de refuser le geste `change` ({ key } ou { until }) avec ces colonnes, ou null.
export function repeatProblem({ rule, until }, change) {
  if ('until' in change) {
    if (!rule) return 'repeat.needRule';
    return until?.isFormula ? 'repeat.untilFormula' : null;
  }
  return rule?.isFormula ? 'repeat.formula' : null;
}

export function repeatGestures({ state, port, pending, write, reload }) {
  const columns = tableId => state.model.tables[tableId]?.columns ?? [];
  const fresh = async tableId => rowsOf(await port.fetchTable(tableId));
  async function checked(action, opposite) {
    if (replayConflict(action, opposite, await fresh(action[1]), columns(action[1]))) throw refused('ligne changée');
    return write(action);
  }

  // La colonne existe : la valeur s'écrit seule ; rien quand elle ne change pas.
  async function update(tableId, row, column, value) {
    const action = ['UpdateRecord', tableId, row.id, { [column.id]: value }];
    await write(action);
    const undo = undoOfUpdate(row, action);
    return { undo: () => checked(undo, action), redo: () => checked(action, undo) };
  }

  // La colonne manque : elle naît avec la valeur (« Répétition » en Choix, « Fin de la répétition » en Date).
  async function create(tableId, rowId, which, value, language) {
    const plan = repeatColumnsPlan(tableId, language)[which];
    const spec = { ...plan, id: freeColumnId(plan.id, columns(tableId)) };
    const add = which === 'rule' ? addRuleColumnAction(tableId, spec, language) : addUntilColumnAction(tableId, spec);
    const put = ['UpdateRecord', tableId, rowId, { [spec.id]: value }];
    const clear = ['UpdateRecord', tableId, rowId, { [spec.id]: which === 'rule' ? '' : null }];
    const made = await gestureWithNewColumn({ port, pending, reload, fresh, columns, checked, refused }, { tableId, rowId, colId: spec.id, add, put, clear });
    return { createdColumn: spec.label, ...made };
  }

  return {
    // « Répéter » : change = { key } (une clé de CHOIX_DE_REPETITION (kit), null pour « Ne se répète pas ») ou { until } (« AAAA-MM-JJ », null pour « Sans fin »). Rend null quand rien ne change.
    async setRepeat(id, change, { language = 'fr' } = {}) {
      if (state.status !== 'ready') throw refused('source pas prête');
      const tableId = state.tableId;
      const cols = repeatColumnsOf(columns(tableId));
      const problem = repeatProblem(cols, change);
      if (problem) throw refused(problem);
      const which = 'until' in change ? 'until' : 'rule';
      const column = cols[which];
      const row = (await fresh(tableId)).find(r => r.id === id);
      if (!row) throw new Error('ligne introuvable');
      if (which === 'rule') {
        const current = column ? regleDe(row[column.id]) : null;
        if (change.key ? current?.key === change.key : !current) return null;
        return column ? update(tableId, row, column, ruleValue(column, change.key, language)) : create(tableId, id, 'rule', ruleValue(null, change.key, language), language);
      }
      if (change.until && !regleDe(row[cols.rule.id])?.rrule) throw refused('repeat.needRule');
      if ((column ? untilOf(row[column.id], column.type) : null) === (change.until ?? null)) return null;
      return column ? update(tableId, row, column, untilValue(change.until, column.type)) : create(tableId, id, 'until', untilValue(change.until, 'Date'), language);
    },
  };
}
