// La modération dans l'hôte de Grist : le bouton « À modérer » de la barre (son nombre ; caché à 0, comme « Sans date »), la fenêtre, et chaque décision ou réglage du circuit
// dans la pile Annuler / Rétablir. La source (grist/source.js, moderation-source.js) écrit.
import { moderationOf, pendingItems } from './moderation-model.js';
import { createModerationWindow } from './moderation-window.js';
import { adminRefusal } from '../rights/rights.js';
import { baseType } from '../grist/dates.js';
import { severalShown, stateFor } from '../grist/agenda-views.js';

const UNIT_TYPES = ['Choice', 'Text'];
const NOTICES = { validated: 'mod.validated', published: 'mod.published', refused: 'mod.refused' };

// Ce que la fenêtre montre de l'agenda ouvert : ses événements en attente et son circuit (`candidates` : les attributs qui peuvent dire l'établissement, Choix ou Texte, sauf
// le statut ; `busy` : des événements attendent la publication, après la validation) ; `refusal` : la raison de griser ses décisions et son circuit (son administration seule).
// Plusieurs agendas affichés (lot 3) : les événements en attente de tous les agendas modérés affichés, chacun avec son agenda, ses valeurs et la raison de griser ses
// décisions d'après les droits de son agenda (`several`, `names`) ; le circuit est celui de l'agenda `circuitId` (sinon l'agenda ouvert, sinon le premier modéré), et
// `circuit.agendas` dit ceux qu'on peut régler.
export function moderationInfo(state, circuitId = null) {
  const moderated = severalShown(state) && state.views?.size ? [...state.views.keys()].map(id => stateFor(state, id)).filter(own => moderationOf(own)) : [];
  if (!moderated.length) return { ...agendaInfo(state), refusal: adminRefusal(state?.rights) };
  const chosen = moderated.find(own => own.scope.id === circuitId) ?? moderated.find(own => own.scope.id === state.scope.id) ?? moderated[0];
  const items = moderated.flatMap(own => {
    const moderation = moderationOf(own);
    const values = { published: moderation.published, validated: moderation.validated ?? '', refused: moderation.refused };
    return pendingItems(own.rows, own.lines, moderation).map(item => ({ ...item, agendaId: own.scope.id, agendaName: own.agenda?.name ?? '', values, twoSteps: Boolean(moderation.validated),
      refusal: adminRefusal(own.rights) }));
  }).sort((a, b) => (a.debut ? 0 : 1) - (b.debut ? 0 : 1) || String(a.debut ?? '').localeCompare(String(b.debut ?? '')) || a.id - b.id);
  const base = agendaInfo(chosen);
  return { ...base, several: true, names: moderated.map(own => own.agenda?.name ?? ''), items, refusal: adminRefusal(chosen.rights),
    circuit: { ...base.circuit, agendaId: chosen.scope.id, agendas: moderated.map(own => ({ id: own.scope.id, name: own.agenda?.name ?? '' })) } };
}

// Ce que la fenêtre montre d'un agenda (l'agenda ouvert, ou un agenda affiché vu par stateFor).
function agendaInfo(state) {
  const moderation = moderationOf(state);
  const columns = state?.model?.tables?.[state?.tableId]?.columns ?? [];
  const column = moderation ? columns.find(c => c.id === moderation.column) : null;
  const items = pendingItems(state?.rows, state?.lines, moderation);
  const shown = new Set([...(state?.attributes ?? []), ...(state?.fields ?? [])].map(c => c.id));
  const candidates = columns.filter(c => c.id !== moderation?.column && !c.isFormula && UNIT_TYPES.includes(baseType(c.type)) && (shown.has(c.id) || c.id === moderation?.establishment))
    .map(c => ({ id: c.id, label: c.label ?? c.id }));
  return {
    name: state?.agenda?.name ?? '',
    column: column?.label ?? moderation?.column ?? '',
    published: moderation?.published ?? '',
    validated: moderation?.validated ?? '',
    refused: moderation?.refused ?? '',
    items,
    circuit: { steps: moderation?.validated ? 2 : 1, establishment: moderation?.establishment ?? null, candidates, busy: Boolean(moderation?.validated) && items.some(i => i.step === 'publish') },
  };
}

// getState() : l'état de la source ; record(geste) : la pile Annuler / Rétablir ; flash(clé) ; refusal(erreur) → clé ; show(id) : aller à l'événement et ouvrir sa fiche.
// Plusieurs agendas affichés : régler le circuit d'un autre agenda le met d'abord en tête (`source.leadAgenda`, comme ses autres réglages).
export function createModerationHost({ I18n, source, getState, record, flash, refusal, show }) {
  const guarded = gesture => async (...args) => {
    try { return await gesture(...args); } catch (error) { flash(refusal(error)); throw error; }
  };
  const window = createModerationWindow({
    I18n,
    info: circuitId => moderationInfo(getState(), circuitId),
    onView: id => show(id),
    // Décider et régler le circuit : l'administration de l'agenda (maquette du 03/12) ; les autres voient la liste, grisée, avec la raison.
    problem: circuitId => moderationInfo(getState(), circuitId).refusal,
    onDecide: guarded(async (id, decision) => {
      const title = getState()?.lines?.find(line => line.id === id)?.titre || I18n.t('card.untitled');
      const made = await source.moderate(id, decision);
      const steps = made.steps ?? { undo: () => source.replay(made.undo, made.redo), redo: () => source.replay(made.redo, made.undo) };
      record({ key: `${NOTICES[decision]}${made.createdColumn ? 'New' : ''}`, vars: { title, column: made.createdColumn ?? '' }, undo: steps.undo, redo: steps.redo });
    }),
    onCircuit: guarded(async ({ agendaId = null, ...wanted }) => {
      if (agendaId !== null && agendaId !== getState()?.scope?.id && !(await source.leadAgenda(agendaId))) return;
      const made = await source.setCircuit(wanted);
      if (!made) return;
      const unit = moderationInfo(getState(), agendaId).circuit.candidates.find(c => c.id === wanted.establishment)?.label ?? '';
      record({ key: made.key, vars: { unit }, undo: made.undo, redo: made.redo });
    }),
  });
  return {
    window,
    // Pour la barre : { count, shown, steps } ; shown faux hors d'un agenda modéré ; steps : 1 ou 2 (le circuit).
    // Plusieurs agendas affichés : le nombre de tous les agendas modérés affichés.
    bar: () => {
      const info = moderationInfo(getState());
      const shown = info.several || Boolean(moderationOf(getState()));
      return { shown, count: info.items.length, steps: info.circuit.steps };
    },
  };
}
