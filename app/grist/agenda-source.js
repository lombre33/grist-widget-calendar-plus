// Ce que la source fait d'un agenda de GFS (agenda-files.js, consigne 007) : l'ouvrir (la table `Calendrier_Events`, ses seules lignes qui le désignent), le créer au premier
// « Créer l'agenda » (les tables qui manquent et sa ligne, en un lot), défaire cette création tant qu'il n'a aucun événement, et revenir à la table de la vue. Elle ne connaît
// Grist que par son port ; aucun réglage de la vue n'est écrit : l'agenda ouvert ne vit que dans la page.
import { rowsOf } from './model.js';
import { recognize, verify } from './mapping.js';
import { nestCreatedPages } from './pages.js';
import { AGENDAS_TABLE, AGENDA_COLUMNS, EVENTS_TABLE, agendaEvents, agendaRow, agendaTablesProblem, newAgendaActions } from './agenda-files.js';

// La table lue quand un agenda est ouvert : `Calendrier_Events`, reconnue par ses noms (Title, Start…), jamais un réglage de la vue. `state.scope` : { id } de l'agenda.
export function chooseAgendaTable(state, id, port) {
  state.tableId = state.model.tables[EVENTS_TABLE] ? EVENTS_TABLE : null;
  state.saved = true;
  state.mapping = recognize(state.model.tables[EVENTS_TABLE]?.columns ?? []).mapping;
  state.scope = { id };
  port.watchOtherTable?.(Boolean(state.tableId && state.tableId !== state.sectionTable));
}

// Lit la ligne de l'agenda ouvert : state.agenda = { id, name, problem }. `problem` (une clé de texte) : des tables qui ne sont pas celles de Calendrier+, ou un agenda que Grist
// ne donne pas (supprimé, ou que son partage ne vous ouvre pas : la brique « refus », contrats 11.6). Rend vrai quand l'agenda se lit.
export async function readAgenda(state, port, id) {
  const tables = state.model.tables;
  const fail = problem => { state.agenda = { id, name: '', problem }; return false; };
  if (!id) return fail('agenda.missing');
  const problem = agendaTablesProblem(tables);
  if (problem) return fail(problem);
  if (!tables[AGENDAS_TABLE] || !tables[EVENTS_TABLE]) return fail('agenda.missing');
  if (!verify(state.mapping, tables[EVENTS_TABLE].columns).ok) return fail('agenda.badEvents');
  const row = agendaRow(rowsOf(await port.fetchTable(AGENDAS_TABLE)), id);
  if (!row) return fail('agenda.missing');
  state.agenda = { id, name: String(row[AGENDA_COLUMNS.name] ?? '').trim() || `#${id}`, problem: null };
  return true;
}

// current : { get() → l'id de l'agenda ouvert ou null, set(id) } ; identity : qui écrit (ModifiedBy).
export function agendaGestures({ state, port, pending, reload, identity, current }) {
  async function open(id) {
    current.set(id);
    if (state.status !== 'loading') await reload();
    return !state.agenda?.problem;
  }
  async function create({ name, zone }) {
    if (state.status === 'loading') throw new Error('écriture refusée : source pas prête');
    const { actions, createdTables } = newAgendaActions(state.model.tables, { name, zone, me: identity.me() });
    const answers = await pending.track(port.apply(actions));
    // Les tables neuves vont sous la page du widget (règle du 03/12, pages.js).
    await pending.track(nestCreatedPages(port, answers));
    const id = answers?.[actions.length - 1];
    if (!Number.isInteger(id)) { await reload(); throw new Error('écriture refusée : agenda.noId'); }
    await open(id);
    return { id, createdTables };
  }
  return {
    agenda: () => (current.get() ? state.agenda ?? null : null),
    openAgenda: open,
    async closeAgenda() { current.set(null); state.agenda = null; state.scope = null; await reload(); },
    // « Créer l'agenda » : rend { id, undo, redo } ; Annuler retire l'agenda (et les tables créées pour lui, si elles sont restées vides) tant qu'il n'a aucun événement, et
    // revient à la table de la vue ; Rétablir le recrée sous le même nom.
    async newAgenda({ name, zone }) {
      let made = await create({ name, zone });
      const undo = async () => {
        if (agendaEvents(rowsOf(await port.fetchTable(EVENTS_TABLE)), made.id).length) throw new Error('écriture refusée : agenda.filled');
        const after = rowsOf(await port.fetchTable(AGENDAS_TABLE)).filter(row => row.id !== made.id);
        const events = rowsOf(await port.fetchTable(EVENTS_TABLE));
        const empty = { [AGENDAS_TABLE]: after.length === 0, [EVENTS_TABLE]: events.length === 0 };
        await pending.track(port.apply([['RemoveRecord', AGENDAS_TABLE, made.id], ...made.createdTables.filter(t => empty[t]).reverse().map(t => ['RemoveTable', t])]));
        current.set(null);
        state.agenda = null;
        state.scope = null;
        await reload();
      };
      const redo = async () => { made = await create({ name, zone }); };
      return { id: made.id, undo, redo };
    },
  };
}
