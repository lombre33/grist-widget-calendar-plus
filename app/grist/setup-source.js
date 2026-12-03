// « Enregistrer » de la fenêtre unique d'un agenda (app/setup/) : en un lot de Grist, les colonnes à créer, les noms et les valeurs changés, les colonnes vides supprimées ; puis les
// réglages de la vue (la table, l'essentiel, la liste des attributs dans l'ordre de la fiche), au seul geste de la personne. Rend { undo, redo } pour la pile de la coquille.
// Calendrier+ n'efface jamais une valeur écrite : une colonne remplie n'est que retirée de la fiche, une valeur encore portée reste dans les choix.
import { rowsOf } from './model.js';
import { addAttributeAction, isColumnEmpty } from './attribute-actions.js';
import { cleanMapping, verify } from './mapping.js';
import { attributesToSave, usedValue } from '../setup/setup-model.js';

// Les valeurs à écrire : celles du brouillon, plus celles qu'un événement porte encore (gardées, à la fin).
export function keptValues(column, values, rows) {
  const out = [...values];
  for (let lost = usedValue(column, out, rows); lost; lost = usedValue(column, out, rows)) out.push(lost);
  return out;
}

function choicesAction(tableId, column, values) {
  const base = { ...(column.options ?? {}) };
  const styles = base.choiceOptions && typeof base.choiceOptions === 'object' ? Object.fromEntries(Object.entries(base.choiceOptions).filter(([value]) => values.includes(value))) : undefined;
  return ['ModifyColumn', tableId, column.id, { widgetOptions: JSON.stringify({ ...base, choices: values, ...(styles ? { choiceOptions: styles } : {}) }) }];
}

// Le plan d'un brouillon : { forward, backward } (actions de Grist), et ce que deviennent les clés des colonnes à créer une fois créées (index dans `forward`).
// columns : celles de la table ; rows : ses lignes.
export function setupPlan(draft, columns, rows) {
  const { tableId } = draft;
  const forward = [];
  const backward = [];
  const createdAt = new Map();
  for (const created of draft.created) {
    const action = addAttributeAction(tableId, created.template, { name: created.name, values: created.values }, columns);
    createdAt.set(created.key, forward.length);
    forward.push(action);
  }
  for (const [colId, edit] of Object.entries(draft.edits)) {
    const column = columns.find(c => c.id === colId);
    if (!column || draft.deleted.includes(colId)) continue;
    if ('label' in edit && String(edit.label).trim() !== column.label) {
      forward.push(['ModifyColumn', tableId, colId, { label: String(edit.label).trim(), untieColIdFromLabel: true }]);
      backward.unshift(['ModifyColumn', tableId, colId, { label: column.label }]);
    }
    if ('values' in edit) {
      forward.push(choicesAction(tableId, column, keptValues(column, edit.values, rows)));
      backward.unshift(['ModifyColumn', tableId, colId, { widgetOptions: JSON.stringify(column.options ?? {}) }]);
    }
  }
  for (const colId of draft.deleted) {
    const column = columns.find(c => c.id === colId);
    if (!column || !isColumnEmpty(rows, colId)) continue;
    forward.push(['RemoveColumn', tableId, colId]);
    backward.unshift(['AddColumn', tableId, colId, { type: column.type, label: column.label, isFormula: false, widgetOptions: JSON.stringify(column.options ?? {}) }]);
  }
  return { forward, backward, createdAt };
}

// Les gestes de la source. saveOption(objet) écrit des réglages de la vue ; currentOptions() les rend ; columnsOf(tableId).
// Dans un agenda (`state.scope`), la table est la sienne : seuls ses attributs s'enregistrent, dans ses réglages (saveAttributes ; retour du porteur du 03/12 : l'admin d'un agenda
// né d'un modèle doit pouvoir le faire évoluer).
export function setupGestures({ state, port, pending, reload, saveOption, saveAttributes = null, savedAttributes = () => undefined, currentOptions, columnsOf, keys }) {
  return {
    async saveSetup(draft) {
      const inAgenda = Boolean(state.scope);
      if (inAgenda && (draft.tableId !== state.tableId || !saveAttributes)) throw new Error('écriture refusée : agenda.columns');
      const columns = columnsOf(draft.tableId);
      const check = verify(draft.mapping, columns);
      if (!check.ok) throw new Error(`écriture refusée : col.error.${check.errors[0].reason}`);
      const rows = rowsOf(await port.fetchTable(draft.tableId));
      const plan = setupPlan(draft, columns, rows);
      const before = currentOptions();
      const beforeList = savedAttributes();
      // Écrit le lot puis les réglages ; rend les identifiants que Grist a donnés aux colonnes créées (ils peuvent changer d'un Rétablir à l'autre).
      const forward = async () => {
        const answers = plan.forward.length ? await pending.track(port.apply(plan.forward)) : [];
        const idOf = key => (plan.createdAt.has(key) ? answers?.[plan.createdAt.get(key)]?.colId ?? plan.forward[plan.createdAt.get(key)][2] : key);
        const list = attributesToSave(draft, draft.attributes.map(idOf));
        if (inAgenda) await saveAttributes(list); else await saveOption({ [keys.table]: draft.tableId, [keys.mapping]: cleanMapping(draft.mapping), [keys.attributes]: list });
        await reload();
        return [...plan.createdAt.keys()].map(idOf);
      };
      let createdIds = await forward();
      return {
        undo: async () => {
          const now = rowsOf(await port.fetchTable(draft.tableId));
          if (createdIds.some(colId => !isColumnEmpty(now, colId))) throw new Error('écriture refusée : attribut rempli');
          const back = [...createdIds.map(colId => ['RemoveColumn', draft.tableId, colId]), ...plan.backward];
          if (back.length) await pending.track(port.apply(back));
          if (inAgenda) await saveAttributes(beforeList); else await saveOption(before);
          await reload();
        },
        redo: async () => { createdIds = await forward(); },
      };
    },
  };
}

