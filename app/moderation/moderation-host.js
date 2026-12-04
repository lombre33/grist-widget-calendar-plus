// La modération dans l'hôte de Grist : le bouton « À modérer » de la barre (son nombre ; caché à 0, comme « Sans date »), la fenêtre, et chaque décision dans la pile Annuler /
// Rétablir. La source (grist/source.js, moderation-source.js) écrit.
import { moderationOf, pendingItems } from './moderation-model.js';
import { createModerationWindow } from './moderation-window.js';
import { adminRefusal } from '../rights/rights.js';

// Ce que la fenêtre montre de l'agenda ouvert.
export function moderationInfo(state) {
  const moderation = moderationOf(state);
  const column = moderation ? (state.model.tables[state.tableId]?.columns ?? []).find(c => c.id === moderation.column) : null;
  return {
    name: state?.agenda?.name ?? '',
    column: column?.label ?? moderation?.column ?? '',
    published: moderation?.published ?? '',
    refused: moderation?.refused ?? '',
    items: pendingItems(state?.rows, state?.lines, moderation),
  };
}

// getState() : l'état de la source ; record(geste) : la pile Annuler / Rétablir ; flash(clé) ; refusal(erreur) → clé ; show(id) : aller à l'événement et ouvrir sa fiche.
export function createModerationHost({ I18n, source, getState, record, flash, refusal, show }) {
  const window = createModerationWindow({
    I18n,
    info: () => moderationInfo(getState()),
    onView: id => show(id),
    // Publier et Refuser : l'administration de l'agenda (maquette du 03/12) ; les autres voient la liste, grisée, avec la raison.
    problem: () => adminRefusal(getState()?.rights),
    onDecide: async (id, decision) => {
      const title = getState()?.lines?.find(line => line.id === id)?.titre || I18n.t('card.untitled');
      try {
        const made = await source.moderate(id, decision);
        record({ key: decision === 'published' ? 'mod.published' : 'mod.refused', vars: { title },
          undo: () => source.replay(made.undo, made.redo), redo: () => source.replay(made.redo, made.undo) });
      } catch (error) {
        flash(refusal(error));
        throw error;
      }
    },
  });
  return {
    window,
    // Pour la barre : { count, shown } ; shown faux hors d'un agenda modéré.
    bar: () => {
      const state = getState();
      return { shown: Boolean(moderationOf(state)), count: moderationInfo(state).items.length };
    },
  };
}
