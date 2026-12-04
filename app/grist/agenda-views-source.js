// Ce que la source lit pour chaque agenda affiché (agenda-views.js, lot 1 des agendas multiples) : ses attributs, ses champs, sa présentation, et ce que sa fiche lit des
// Références (étiquettes, logos, choix limités d'un modèle), d'après ses réglages. Les tables visées sont lues une fois pour tous les agendas (`cachedPort`). Elle ne connaît Grist
// que par son port ; aucun DOM.
import { agendaView } from './agenda-views.js';
import { refReads } from './ref-labels.js';
import { isRefTagColumn, isTagColumn } from './tags.js';

// Un port qui ne lit chaque table qu'une fois le temps d'une lecture (la même promesse pour tous ; un refus se redit à chacun).
export function cachedPort(port) {
  const reads = new Map();
  return { ...port, fetchTable: tableId => { if (!reads.has(tableId)) reads.set(tableId, port.fetchTable(tableId)); return reads.get(tableId); } };
}

// state : l'état de la source, ses agendas lus (`agendas`) et affichés (`scope.ids`) ; columns : les colonnes de `Calendrier_Events` ; typed : les logos des valeurs tapées
// (ref-labels.js `typedLogos`) ; roles : les colonnes Personne et Lieu (leurs noms dans la fiche). Rend Map(numéro → vue), dans l'ordre des agendas affichés ; un agenda que
// la source n'a pas lu n'en a pas.
export async function readViews(state, port, columns, typed, roles = []) {
  const views = new Map();
  for (const id of state.scope?.ids ?? []) {
    const agenda = (state.agendas ?? []).find(entry => entry.id === id);
    if (!agenda) continue;
    const view = agendaView(agenda, columns, state.mapping);
    const withLogos = new Set(view.attributes.filter(isRefTagColumn).map(column => column.id));
    const reads = await refReads({ ...state, presentation: view.presentation }, port, [...roles.filter(Boolean), ...view.attributes], withLogos, agenda.settings?.choices);
    for (const column of view.attributes.filter(isTagColumn)) if (typed?.logos?.has(column.id)) reads.logos.set(column.id, typed.logos.get(column.id));
    views.set(id, { ...view, labels: reads.labels, logos: reads.logos, allowed: reads.allowed });
  }
  return views;
}

// Les cases « Agendas » du volet (lot 1 des agendas multiples) : afficher ou retirer un agenda du document, et mettre un agenda affiché en tête de la page (ses réglages s'ouvrent
// ensuite sur lui). Rien ne s'écrit dans Grist ni dans le navigateur : `remember(agenda ouvert, cases)` les garde pour la personne (shown-store.js : par GFS, sinon la visite) ;
// `lead(numéro)` : l'agenda en tête, gardé par la source.
export function shownGestures({ state, reload, remember, lead }) {
  const known = id => (state.agendas ?? []).some(agenda => agenda.id === id);
  return {
    async showAgenda(id, on) {
      if (state.status !== 'ready' || !state.scope) throw new Error('écriture refusée : agenda.none');
      if (!known(id)) throw new Error('écriture refusée : agenda.missing');
      const next = new Set(state.scope.ids ?? [state.scope.id]);
      if (on) next.add(id); else next.delete(id);
      remember(state.scope.id, next);
      await reload();
    },
    // Rend vrai quand l'agenda est en tête (et lisible).
    async leadAgenda(id) {
      if (!state.scope) throw new Error('écriture refusée : agenda.none');
      if (id === state.scope.id) return true;
      if (!known(id)) throw new Error('écriture refusée : agenda.missing');
      remember(id, new Set([...(state.scope.ids ?? [state.scope.id]), id]));
      lead(id);
      await reload();
      return !state.agenda?.problem;
    },
  };
}
