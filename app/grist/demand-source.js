// L'écriture des événements qu'une autre app demande de créer (consigne 028 de GFS, app/demande/) : dans l'agenda ouvert, comme les saisies de la personne (la bulle de création :
// `createAction`), avec sa Référence `Agenda`, le statut « Proposé » d'un agenda modéré et « Créé par » quand la colonne est là. Jusqu'à deux cents événements arrivent d'un coup et
// l'app a deux minutes pour répondre : ils partent en UN lot (Grist le garde en bloc ou le rejette en bloc), puis une seule relecture ; si le lot est refusé, chaque événement est
// réessayé seul, pour que seuls ceux que Grist refuse restent dehors. Aucune colonne n'est créée (« Créé par » qui manque reste absente : la personne n'a fait aucun geste ici).
// Elle ne connaît Grist que par son port ; aucun DOM.
import { createAction } from './entries.js';
import { scopedAction } from './agenda-files.js';
import { moderationOf, proposedAction } from '../moderation/moderation-model.js';

// state : l'état de la source ; columns() : les colonnes de la table lue ; provenance : « Créé par » (app/provenance/) ; reload() : relire Grist.
export function demandGestures({ state, port, pending, columns, provenance, reload }) {
  // Une écriture par demande, dans l'ordre : l'action de Grist, ou l'erreur qui la refuse avant même de partir (colonne à formule, valeur hors de la liste).
  function build(request) {
    const { index, ...asked } = request;
    try {
      const context = { mapping: state.mapping, columns: columns(), attributes: state.attributes ?? [] };
      const action = createAction(state.tableId, asked, context);
      return { index, action: provenance.stamp(proposedAction(scopedAction(action, state.scope), moderationOf(state))) };
    } catch (error) {
      return { index, error };
    }
  }
  return {
    // `requests` : [{ index, titre, debut, fin, values }] pour l'agenda ouvert. Rend [{ index, id }] (le numéro de la ligne créée) ou [{ index, error }], dans l'ordre des demandes.
    async createMany(requests) {
      if (state.status !== 'ready' || !state.scope || state.tableId == null) throw new Error('écriture refusée : agenda.none');
      const built = requests.map(build);
      const results = built.filter(item => item.error).map(item => ({ index: item.index, error: item.error }));
      const todo = built.filter(item => item.action);
      if (todo.length) {
        let answers = null;
        try { answers = await pending.track(port.apply(todo.map(item => item.action))); } catch (error) { answers = null; }
        if (Array.isArray(answers)) {
          todo.forEach((item, i) => results.push(Number.isInteger(answers[i]) ? { index: item.index, id: answers[i] } : { index: item.index, error: new Error('écriture refusée : ligne sans numéro') }));
        } else {
          for (const item of todo) {
            try {
              const [id] = await pending.track(port.apply([item.action]));
              results.push(Number.isInteger(id) ? { index: item.index, id } : { index: item.index, error: new Error('écriture refusée : ligne sans numéro') });
            } catch (error) {
              results.push({ index: item.index, error });
            }
          }
        }
      }
      await reload();
      return results.sort((a, b) => a.index - b.index);
    },
  };
}
