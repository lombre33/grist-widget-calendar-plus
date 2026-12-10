// « Enregistrer » de la fenêtre unique d'un agenda (app/setup/) : en un lot de Grist, les colonnes à créer, les noms et les valeurs changés, les colonnes vides supprimées ; puis les
// réglages de la vue (la table, l'essentiel, la liste des attributs dans l'ordre de la fiche), au seul geste de la personne. Rend { undo, redo } pour la pile de la coquille.
// Calendrier+ n'efface jamais une valeur écrite : une colonne remplie n'est que retirée de la fiche, une valeur encore portée reste dans les choix.
import { rowsOf } from './model.js';
import { addAttributeAction, displayAction, isColumnEmpty } from './attribute-actions.js';
import { cleanMapping, verify } from './mapping.js';
import { attributesToSave, draftedColumns, kindOf, usedValue } from '../setup/setup-model.js';
import { kindPlan } from '../setup/attribute-kinds.js';
import { renamedPresentation } from './presentation.js';
import { cleanVisibility } from '../rights/visibility.js';
import { logoChanges, saveValueLogos } from './value-logos-source.js';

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
  // Un changement de type réécrit ses valeurs dans un second lot, après le premier (attribute-kinds.js, mesuré dans Grist 1.7.19) ; Annuler les remet après le sien.
  const rewrite = [];
  const restore = [];
  const createdAt = new Map();
  // Une colonne aux valeurs prises dans une table : la colonne d'aide qui montre leur nom vient dans un second lot, par le numéro que Grist rend (displayAction).
  const shownBy = new Map();
  for (const created of draft.created) {
    // Une Action, un Macro-événement : créés par leurs propres gestes (isSpecial), pas dans ce lot.
    if (isSpecial(created.template)) continue;
    const action = addAttributeAction(tableId, created.template, { name: created.name, values: created.values, linked: created.linked ?? null, directory: created.directory ?? null }, columns);
    createdAt.set(created.key, forward.length);
    // Une Personne, un Lieu : la colonne d'aide qui montre le nom, comme des valeurs prises dans une table.
    if (created.linked || created.directory) shownBy.set(created.key, created.linked?.column ?? created.directory.column);
    forward.push(action);
  }
  for (const [colId, edit] of Object.entries(draft.edits)) {
    const column = columns.find(c => c.id === colId);
    if (!column || draft.deleted.includes(colId)) continue;
    if ('label' in edit && String(edit.label).trim() !== column.label) {
      forward.push(['ModifyColumn', tableId, colId, { label: String(edit.label).trim(), untieColIdFromLabel: true }]);
      backward.unshift(['ModifyColumn', tableId, colId, { label: column.label }]);
    }
    // Un changement de type (attribute-kinds.js) : la colonne, puis chaque valeur sous sa nouvelle forme ; ses choix sont ceux de la carte.
    if ('kind' in edit && edit.kind !== kindOf(column)) {
      const plan = kindPlan(tableId, column, kindOf(column), edit.kind, rows, edit.values ? keptValues(column, edit.values, rows) : null);
      forward.push(...plan.forward);
      backward.unshift(...plan.backward);
      rewrite.push(...plan.rewrite);
      restore.push(...plan.restore);
      continue;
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
  return { forward, backward, rewrite, restore, createdAt, shownBy };
}

// Une colonne créée est-elle restée vide ? Une Référence vide vaut 0 dans Grist (un Lieu, des valeurs prises dans une table) : 0 n'y est pas une valeur.
function createdEmpty(rows, colId, action) {
  return String(action?.[3]?.type ?? '').startsWith('Ref:') ? (rows ?? []).every(row => !Number(row?.[colId])) : isColumnEmpty(rows, colId);
}

// Une Action (plusieurs colonnes, responses.js) et un Macro-événement (sa table, macros.js) gardent leurs gestes à eux (source.js : addSpecial, undoAttribute).
export const isSpecial = template => Boolean(template?.responses || template?.macro);

// Les gestes de la source. saveOption(objet) écrit des réglages de la vue ; currentOptions() les rend ; columnsOf(tableId).
// Dans un agenda (`state.scope`), la table est la sienne : seuls ses attributs et leur présentation s'enregistrent, dans ses réglages (saveAgenda(liste, présentation) ; retour du
// porteur du 03/12 : l'admin d'un agenda né d'un modèle doit pouvoir le faire évoluer). Hors agenda, la présentation est le réglage de la vue `keys.presentation`.
// upload(fichier) → numéro de pièce jointe, et lang() : pour les logos des valeurs tapées (value-logos-source.js).
// special : { add(template, draft) → ce qui est créé, undo(ce qui est créé) } pour une Action et un Macro-événement ; sans lui, « Enregistrer » les refuse.
export function setupGestures({ state, port, pending, reload, saveOption, saveAgenda = null, savedAttributes = () => undefined, savedPresentation = () => ({}), currentOptions, columnsOf, keys,
  upload = null, lang = () => 'en', special = null }) {
  return {
    async saveSetup(draft) {
      const inAgenda = Boolean(state.scope);
      if (inAgenda && (draft.tableId !== state.tableId || !saveAgenda)) throw new Error('écriture refusée : agenda.columns');
      const columns = columnsOf(draft.tableId);
      const check = verify(draft.mapping, draftedColumns(columns, draft));
      if (!check.ok) throw new Error(`écriture refusée : col.error.${check.errors[0].reason} (${check.errors[0].role})`);
      const rows = rowsOf(await port.fetchTable(draft.tableId));
      const plan = setupPlan(draft, columns, rows);
      const before = currentOptions();
      const beforeList = savedAttributes();
      const beforeShown = savedPresentation();
      const beforeVisibility = cleanVisibility(state.agenda?.settings?.visibility);
      // Les logos des valeurs tapées : ce qu'il faut pour les défaire, et les images déjà envoyées (Rétablir ne les renvoie pas).
      let logos = null;
      const sent = new Map();
      const specials = draft.created.filter(created => isSpecial(created.template));
      if (specials.length && (!special || draft.tableId !== state.tableId)) throw new Error('écriture refusée : setup.specialTable');
      let made = new Map();
      // Écrit le lot puis les réglages ; rend les identifiants que Grist a donnés aux colonnes créées (ils peuvent changer d'un Rétablir à l'autre).
      // Une Action, un Macro-événement d'abord, par leurs gestes (chacun défait ce qu'il a commencé s'il est refusé) ; le lot refusé ensuite, ils repartent.
      const forward = async () => {
        made = new Map();
        for (const created of specials) made.set(created.key, await special.add(created.template, { name: created.name, values: created.values, lang: lang() }));
        let answers;
        try {
          answers = plan.forward.length ? await pending.track(port.apply(plan.forward)) : [];
        } catch (error) {
          for (const done of [...made.values()].reverse()) await special.undo(done).catch(() => {});
          throw error;
        }
        if (plan.rewrite.length) await pending.track(port.apply(plan.rewrite));
        const idOf = key => (made.has(key) ? made.get(key).colId : plan.createdAt.has(key) ? answers?.[plan.createdAt.get(key)]?.colId ?? plan.forward[plan.createdAt.get(key)][2] : key);
        const names = [...plan.shownBy].map(([key, column]) => displayAction(draft.tableId, answers?.[plan.createdAt.get(key)]?.colRef, idOf(key), column));
        if (names.some(action => !Number.isInteger(action[3]))) throw new Error('écriture refusée : numéro de colonne absent');
        if (names.length) await pending.track(port.apply(names));
        logos = await saveValueLogos({ state, port, pending, reload, upload, lang: lang(), changes: logoChanges(draft.valueLogos, idOf), sent });
        // Une Action n'est pas un attribut de la fiche : ses colonnes se reconnaissent seules (responses.js).
        const list = attributesToSave(draft, draft.attributes.filter(key => !made.get(key)?.responses).map(idOf));
        const shown = renamedPresentation(draft.presentation ?? {}, new Map([...plan.createdAt.keys()].map(key => [key, idOf(key)])));
        const seen = cleanVisibility(Object.fromEntries(Object.entries(draft.visibility ?? {}).map(([key, value]) => [idOf(key), value])));
        if (inAgenda) await saveAgenda(list, shown, seen);
        else await saveOption({ [keys.table]: draft.tableId, [keys.mapping]: cleanMapping(draft.mapping), [keys.attributes]: list, [keys.presentation]: Object.keys(shown).length ? shown : null });
        await reload();
        return [...plan.createdAt.keys()].map(idOf);
      };
      let createdIds = await forward();
      return {
        undo: async () => {
          const now = rowsOf(await port.fetchTable(draft.tableId));
          if (createdIds.some((colId, index) => !createdEmpty(now, colId, plan.forward[[...plan.createdAt.values()][index]]))) throw new Error('écriture refusée : attribut rempli');
          // Une Action, un Macro-événement : leur « Annuler » vérifie lui-même qu'ils sont vides.
          for (const done of [...made.values()].reverse()) await special.undo(done);
          await logos?.undo();
          const back = [...createdIds.map(colId => ['RemoveColumn', draft.tableId, colId]), ...plan.backward];
          if (back.length) await pending.track(port.apply(back));
          if (plan.restore.length) await pending.track(port.apply(plan.restore));
          if (inAgenda) await saveAgenda(beforeList, beforeShown, beforeVisibility); else await saveOption(before);
          await reload();
        },
        redo: async () => { createdIds = await forward(); },
      };
    },
  };
}

