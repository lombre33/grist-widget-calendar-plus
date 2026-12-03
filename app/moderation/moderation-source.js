// Les gestes de la modération dans Grist (moderation-model.js) : « Publier » et « Refuser » écrivent le statut d'un événement de l'agenda ouvert. Chacun rend { undo, redo } (des
// actions de Grist), que l'hôte rejoue par `source.replay` (qui refuse quand la ligne a changé entre-temps). Ici, aucun DOM.
import { rowsOf } from '../grist/model.js';
import { undoOfUpdate } from '../grist/entries.js';
import { moderationOf } from './moderation-model.js';

const refused = reason => new Error(`écriture refusée : ${reason}`);

export function moderationGestures({ state, port, write }) {
  return {
    // `decision` : 'published' ou 'refused'. Refusé hors d'un agenda modéré, ou pour une ligne qui n'est pas (ou plus) de l'agenda ouvert.
    async moderate(id, decision) {
      const moderation = moderationOf(state);
      if (!moderation) throw refused('moderation.none');
      if (!['published', 'refused'].includes(decision)) throw refused('moderation.none');
      if (!(state.rows ?? []).some(row => row.id === id)) throw refused('ligne changée');
      const previous = rowsOf(await port.fetchTable(state.tableId)).find(row => row.id === id);
      if (!previous) throw refused('ligne changée');
      const action = ['UpdateRecord', state.tableId, id, { [moderation.column]: moderation[decision] }];
      await write(action);
      return { undo: undoOfUpdate(previous, action), redo: action };
    },
  };
}
