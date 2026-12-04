// « Créé par » et « Mis à la corbeille par » dans les écritures de la source (provenance.js) : seulement dans les événements d'un agenda ouvert (`Calendrier_Events`, que
// Calendar+ a créée), jamais dans une table de la personne. La colonne qui manque naît dans le lot du geste, au clic (jamais une colonne absente écrite en silence) ; Annuler la
// retire quand plus rien ne s'en sert, Rétablir la recrée. Si Grist refuse la colonne (règles d'accès qui ferment la structure aux éditeurs), le geste se fait sans elle :
// créer un événement ne doit jamais dépendre de la provenance. Sans DOM.
import { EVENTS_TABLE } from '../grist/agenda-files.js';
import { rowsOf } from '../grist/model.js';
import { creationSteps, replayConflict } from '../grist/entries.js';
import { addProvenanceAction, provenanceColumnOf, provenanceColumnSpec, stampOf, stampedAction } from './provenance.js';

const refused = reason => new Error(`écriture refusée : ${reason}`);
// La colonne telle qu'elle naîtra, pour savoir si Calendar+ y écrit (dans GFS) ou si Grist la remplit (sa formule).
const born = spec => ({ id: spec.id, label: spec.label, isFormula: false, trigger: Boolean(spec.formula) });

// identity : { hosted() → GFS héberge l'app (pas de formule), who() → « Nom <adresse> » ou l'adresse que GFS dit, ou null } ; lang() : la langue des libellés.
export function provenanceGestures({ state, port, pending, reload, identity, lang = () => 'en' }) {
  const columns = (tableId = state.tableId) => state.model.tables[tableId]?.columns ?? [];
  const active = () => Boolean(state.scope) && state.tableId === EVENTS_TABLE;
  const who = () => identity.who?.() ?? null;
  const spec = (kind, trashColId = null) => provenanceColumnSpec(kind, { trigger: !identity.hosted?.(), lang: lang(), trashColId, taken: columns().map(c => c.id) });
  const fresh = async tableId => rowsOf(await port.fetchTable(tableId));
  // Une colonne refusée une fois ne se redemande pas à chaque geste de la visite.
  let declined = false;

  // Une ligne neuve avec sa colonne « Créé par » neuve, dans le même lot. Rend null quand Grist refuse la colonne (le geste se refait sans elle).
  async function createdWithColumn(action) {
    const tableId = action[1];
    const made = spec('created');
    const add = addProvenanceAction(tableId, made);
    const put = stampedAction(action, born(made), who());
    let answers;
    try { answers = await pending.track(port.apply([add, put])); } catch (error) { declined = true; return null; }
    await reload();
    const rowId = answers?.[1];
    if (typeof rowId !== 'number') return { id: null };
    const { undo, redo } = creationSteps(put, rowId);
    const steps = {
      async undo() {
        const rows = await fresh(tableId);
        if (replayConflict(undo, redo, rows, columns(tableId))) throw refused('ligne changée');
        const alone = rows.every(row => row.id === rowId || !row[made.id]);
        await pending.track(port.apply(alone ? [undo, ['RemoveColumn', tableId, made.id]] : [undo]));
        await reload();
      },
      async redo() {
        if (replayConflict(redo, undo, await fresh(tableId), columns(tableId))) throw refused('ligne changée');
        await pending.track(port.apply(columns(tableId).some(c => c.id === made.id) ? [redo] : [add, redo]));
        await reload();
      },
    };
    return { id: rowId, undo, redo, steps, createdColumn: made.label };
  }

  return {
    // Une ligne neuve (« Créer », la bulle) : avec la colonne quand elle manque, sinon l'action qui porte la personne (dans GFS). Rend { id, undo, redo, steps?, createdColumn? },
    // ou null quand la source écrit l'action telle quelle (`write`).
    async created(action) {
      if (!active() || declined || provenanceColumnOf(columns(), 'created')) return null;
      return createdWithColumn(action);
    },
    // Un ajout (« Créer », un import) qui porte la personne dans « Créé par », quand la colonne est là et que Calendar+ y écrit.
    stamp: action => (active() ? stampedAction(action, provenanceColumnOf(columns(), 'created'), who()) : action),
    // « Mettre à la corbeille » : { add (la colonne à créer, ou null), colId, label, values (à écrire avec la date), clear (à écrire en la vidant) }. Hors agenda : rien.
    // `trashColId` : la colonne de la corbeille, même neuve.
    deleted(trashColId) {
      if (!active()) return { add: null, colId: null, label: null, values: {}, clear: {} };
      const column = provenanceColumnOf(columns(), 'deleted');
      if (column) return { add: null, colId: column.id, label: column.label, values: stampOf(column, who()), clear: column.isFormula ? {} : { [column.id]: '' } };
      if (declined) return { add: null, colId: null, label: null, values: {}, clear: {} };
      const made = spec('deleted', trashColId);
      return { add: addProvenanceAction(state.tableId, made), colId: made.id, label: made.label, values: stampOf(born(made), who()), clear: { [made.id]: '' } };
    },
    // Grist a refusé la colonne neuve : le geste se refait sans elle.
    decline() { declined = true; },
  };
}
