// Les gestes de la modération dans Grist (moderation-model.js) : « Valider », « Publier » et « Refuser » écrivent le statut d'un événement de l'agenda ouvert, à l'étape où il
// attend. La première décision d'un agenda fait naître « Modéré par » (app/moderation/review.js) dans le même lot ; Annuler la retire tant qu'aucune autre ligne ne s'en sert.
// Chaque geste rend { undo, redo } (des actions de Grist), que l'hôte rejoue par `source.replay` (qui refuse quand la ligne a changé entre-temps), et `steps` quand la colonne
// est née (ses propres Annuler et Rétablir). Ici, aucun DOM.
import { rowsOf } from '../grist/model.js';
import { replayConflict, undoOfUpdate } from '../grist/entries.js';
import { gestureWithNewColumn } from '../grist/new-column.js';
import { canDecide, circuitChange, moderationOf } from './moderation-model.js';

const refused = reason => new Error(`écriture refusée : ${reason}`);
const DECISIONS = ['validated', 'published', 'refused'];
const NO_PROVENANCE = Object.freeze({ reviewed: () => ({ add: null, colId: null, label: null, values: {}, used: null }), decline: () => {} });

// settings(moderation) : écrit la modération dans les réglages de l'agenda ouvert (agenda-source.js), rend { undo, redo } ou null. scopeOf(id) : l'état vu depuis l'agenda de
// l'événement `id` (plusieurs agendas affichés, app/grist/agenda-views.js) ; l'état entier par défaut.
export function moderationGestures({ state, port, pending, write, reload, provenance = NO_PROVENANCE, settings = async () => null, scopeOf = () => state }) {
  const columns = tableId => state.model.tables[tableId]?.columns ?? [];
  const fresh = async tableId => rowsOf(await port.fetchTable(tableId));
  async function checked(action, opposite) {
    if (replayConflict(action, opposite, await fresh(action[1]), columns(action[1]))) throw refused('ligne changée');
    return write(action);
  }
  const deps = { port, pending, reload, fresh, columns, checked, refused };

  // La décision, avec « Modéré par » neuve quand il le faut ; Grist refuse la colonne (règles d'accès) : la décision se fait sans elle.
  async function decide(moderation, rows, id, status) {
    const review = provenance.reviewed(moderation, rows, id, status);
    const put = ['UpdateRecord', state.tableId, id, { [moderation.column]: status, ...review.values }];
    const undo = undoOfUpdate(rows.find(row => row.id === id), put);
    if (review.add) {
      try {
        const steps = await gestureWithNewColumn(deps, { tableId: state.tableId, rowId: id, colId: review.colId, add: review.add, put, clear: undo, used: review.used });
        return { undo, redo: put, steps, createdColumn: review.label };
      } catch (error) {
        provenance.decline();
        return decide(moderation, rows, id, status);
      }
    }
    await write(put);
    return { undo, redo: put };
  }

  return {
    // `decision` : 'validated' (étape de l'établissement), 'published' ou 'refused'. Refusé hors d'un agenda modéré, pour une ligne qui n'est pas (ou plus) de l'agenda ouvert, ou
    // qui n'attend plus cette décision (une autre personne l'a prise entre-temps).
    async moderate(id, decision) {
      const scoped = scopeOf(id);
      const moderation = moderationOf(scoped);
      if (!moderation || !DECISIONS.includes(decision)) throw refused('moderation.none');
      if (!(scoped.rows ?? []).some(row => row.id === id)) throw refused('ligne changée');
      const rows = await fresh(state.tableId);
      const previous = rows.find(row => row.id === id);
      if (!previous) throw refused('ligne changée');
      if (!canDecide(moderation, previous[moderation.column], decision)) throw refused('moderation.changed');
      return decide(moderation, rows, id, moderation[decision]);
    },
    // « Circuit de validation » : { steps: 1 | 2, establishment }. Rend { key (l'avis), undo, redo }, ou null quand rien ne change. Repasser à une étape attend qu'aucun
    // événement n'attende la publication ; deux étapes demandent la colonne de l'établissement.
    async setCircuit({ steps, establishment = null }) {
      // Relire d'abord : la personne a pu ajouter la valeur aux choix dans Grist (ce que dit « moderation.noChoice »), ou une autre administration changer le circuit.
      await reload();
      const moderation = moderationOf(state);
      const raw = state.agenda?.settings?.moderation;
      if (!moderation || !raw || ![1, 2].includes(steps)) throw refused('moderation.none');
      if (steps === 1 && moderation.validated && (state.rows ?? []).some(row => row[moderation.column] === moderation.validated)) throw refused('moderation.stepsBusy');
      if (steps === 2 && !columns(state.tableId).some(c => c.id === establishment)) throw refused('moderation.noUnit');
      const change = circuitChange(state.tableId, raw, columns(state.tableId).find(c => c.id === moderation.column), { steps, establishment });
      const apply = async action => { await pending.track(port.apply([action])); await reload(); };
      // La valeur d'étape manque aux choix du statut et Grist (ou le courtier de GFS) refuse de l'ajouter : la personne lit quoi faire, rien n'a changé.
      if (change.choice) { try { await apply(change.choice); } catch (error) { throw refused('moderation.noChoice'); } }
      let made;
      try { made = await settings(change.moderation); } catch (error) { if (change.choice) await apply(change.restore); throw error; }
      if (!made) return null;
      const unused = async () => (await fresh(state.tableId)).every(row => row[moderation.column] !== change.moderation.validated);
      const has = () => (columns(state.tableId).find(c => c.id === moderation.column)?.choices ?? []).some(c => c.value === change.moderation.validated);
      return {
        key: steps === 1 ? 'mod.circuitOne' : moderation.validated ? 'mod.unitSet' : 'mod.circuitTwo',
        async undo() { await made.undo(); if (change.choice && await unused()) await apply(change.restore); },
        async redo() { if (change.choice && !has()) await apply(change.choice); await made.redo(); },
      };
    },
  };
}
