// Les agendas de GFS dans l'hôte (consigne 007) : l'ouverture que GFS donne au démarrage (`GfsLink.opening()`) et l'appel `ouvrir` quand l'app est déjà là (`GfsLink.onOpen`) ;
// un agenda de l'explorateur s'ouvre, « Nouveau › Agenda » montre la fenêtre « Nouvel agenda », dont « Créer l'agenda » est le premier enregistrement, un geste d'Annuler et
// Rétablir. Hors de GFS, rien ne change : la table de la vue.
import { createAgendaWindow } from './agenda-window.js';
import { browserZone } from './bar/zone.js';
import { agendaOpening, agendaTablesProblem } from './grist/agenda-files.js';
import { severalShown } from './grist/agenda-views.js';
import { refusalDetail, refusalReason } from './grist/entries.js';
import { templateById } from './templates/catalog.js';
import { withPlaces } from './templates/rooms.js';
import { placeChoices } from './grist/attribute-actions.js';
import { reservationOf } from './reservation/reservation-model.js';

// Un modèle que l'app ne connaît pas ne s'ouvre pas (kit, « Un modèle de départ » : `{ ouvert: false }`, jamais un modèle vierge à la place).
export const knownOpening = asked => (asked && (!asked.template || templateById(asked.template)) ? asked : null);

// source : la source de Grist (docTables, newAgenda, openAgenda, start) ; record(entrée) : la pile Annuler / Rétablir de la coquille ; onOpened() : un agenda vient de s'ouvrir
// (l'hôte referme « Colonnes et attributs », que GFS a pu laisser ouverte : mesuré dans sa copie).
// places() : les tables de lieux que GFS a dites (`GfsLink.places()`, consigne 017), [] hors de GFS : la Réservation de salles pioche dans la première.
// reserve(réservation) : « Réserver » depuis GFS (consigne 020) : la bulle de création préparée avec la salle et le créneau ; rend vrai quand elle est ouverte, faux sinon.
export function attachAgendaFiles({ I18n, source, record, GfsLink, places = () => [], onOpened = () => {}, reserve = () => false }) {
  const window = createAgendaWindow({ I18n, refusal: refusalReason, detail: refusalDetail,
    context: () => ({ tables: source.docTables(), problem: agendaTablesProblem(source.docTables()),
      resolve: template => withPlaces(template, placeChoices(places(), source.docTables())[0] ?? null) }),
    onCreate: async ({ name, template, examples }) => {
      const made = await source.newAgenda({ name, zone: browserZone(), template, examples, lang: I18n.language === 'en' ? 'en' : 'fr' });
      onOpened();
      record({ key: 'done.agenda', vars: { name }, undo: made.undo, redo: made.redo });
    } });
  // « Réserver » : GFS n'ouvre aucun fichier (`fichier: null`) ; sans agenda ouvert (rien retenu d'une visite d'avant), l'app ouvre le premier agenda du document avant de préparer la
  // bulle, au lieu de laisser la réservation sur la table de la vue (mesuré dans la copie de GFS : « Colonnes et attributs » s'ouvrait et la réservation était perdue). Sans aucun
  // agenda, la bulle ne s'ouvre pas et la phrase dit d'en ouvrir un.
  async function bookIn(asked) {
    if (!source.agenda()) {
      const id = await source.firstAgendaId?.();
      if (id) { await source.openAgenda(id); onOpened(); }
    }
    return reserve(asked);
  }
  // Rend vrai quand l'app a ouvert ce que GFS demandait, faux quand la personne annule ou que ce n'est pas un agenda.
  async function answer(opening) {
    const booking = reservationOf(opening);
    if (booking) return bookIn(booking);
    const asked = knownOpening(agendaOpening(opening));
    if (!asked) return false;
    if (asked.kind === 'new') return window.open(asked.template);
    await source.openAgenda(asked.id);
    onOpened();
    return true;
  }
  // L'ouverture que GFS donne au démarrage, lue une fois (GFS ne la rend qu'une fois).
  const first = knownOpening(agendaOpening(GfsLink.opening?.() ?? null));
  // Une réservation demandée au démarrage (« Réserver » dans GFS) : préparée une fois l'app dessinée (`reserveFirst`), jamais gardée : GFS ne la renvoie pas à une réouverture.
  let booking = reservationOf(GfsLink.opening?.() ?? null);
  let starting = first?.kind === 'new';
  return {
    window,
    // Un agenda est ouvert, ou va l'être (« Nouveau » au démarrage, fenêtre ouverte) : la fenêtre « Colonnes et attributs » ne s'ouvre pas d'elle-même (mesuré dans la copie de GFS :
    // sur un document sans table datée, elle passait par-dessus « Nouvel agenda » puis par-dessus l'agenda créé).
    busy: () => starting || window.isOpen() || Boolean(source.agenda()),
    // Le démarrage de la source, avec l'ouverture de GFS : l'agenda demandé est lu dès la première lecture ; « Nouveau » ouvre la fenêtre une fois les tables connues.
    start() {
      if (first?.kind === 'open') source.openAgenda(first.id);
      const started = source.start().then(() => { if (first?.kind === 'new') { const asked = window.open(first.template); starting = false; return asked; } return null; });
      GfsLink.onOpen?.(answer);
      return started;
    },
    answer,
    // La réservation du démarrage, une fois : la bulle s'ouvre quand l'état est lu et la barre dessinée ; vrai quand elle est ouverte.
    reserveFirst() {
      const asked = booking;
      booking = null;
      return asked ? bookIn(asked) : false;
    },
    // « Nouvel agenda… » du volet de gauche (« Ajouter un agenda ») : la même fenêtre, hors de GFS comme dedans.
    create: () => window.open(),
    // « Fermer l'agenda » (menu « … » de l'agenda) : la table de la vue revient, un geste d'Annuler et Rétablir.
    async close() {
      const name = source.agenda()?.name ?? '';
      const steps = await source.closeAgenda();
      record({ key: 'done.agendaClosed', vars: { name }, undo: steps.undo, redo: steps.redo });
    },
    // La vue d'ouverture d'un agenda (Settings.view), une fois, quand il vient de s'ouvrir ; null sinon (la personne garde la vue qu'elle a choisie ensuite).
    openingView: state => openingView(state),
  };
}

let shownAgenda = null;
// `state` : l'état de la source. Rend la vue à montrer quand un agenda prêt n'est pas celui de la dernière fois, sinon null.
export function openingView(state, memory = { get: () => shownAgenda, set: id => { shownAgenda = id; } }) {
  // Un état qui n'est pas prêt (chargement, agenda illisible) ne change rien : la vue d'ouverture ne revient pas à chaque relecture.
  if (state?.status !== 'ready') return null;
  const id = state.agenda?.id ?? null;
  if (id === memory.get()) return null;
  memory.set(id);
  // Avec d'autres agendas affichés (l'agenda passé en tête depuis le volet), la vue de la personne reste : la vue d'ouverture ne joue que pour un agenda qui s'ouvre seul.
  if (severalShown(state)) return null;
  // Un agenda sans affichage d'ouverture, ou plus d'agenda : `mode` null rend à la personne l'affichage qu'elle a retenu.
  const { view = null, mode = null } = state.agenda?.settings ?? {};
  return { view, mode };
}
