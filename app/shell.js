// La coquille commune aux deux hôtes (Grist et démonstration), lots C et D de la maquette v4.1 : la barre unique, le menu des vues et ses choix d'affichage (dont Heures | Événements),
// la fiche en bulle, la bulle de création, Annuler / Rétablir et les raccourcis. Le module lui laisse sa barre et sa création (`barre: false`, `saisie: 'hote'`, kit 0.34.0 ou après) ;
// elle ne propose que les vues qu'il dit savoir dessiner (`etat().vues`, correctif 0003). Elle ne lit ni n'écrit Grist : l'hôte lui prête ce qu'il sait faire (`adapter`).
import { createBar } from './bar/bar.js';
import { cardPins } from './bubble/fold.js';
import { moduleOptions, readDisplay, setHours, writeDisplay } from './bar/display.js';
import { fitHours } from './bar/fit-hours.js';
import { periodTitle } from './bar/period-title.js';
import { shortcutOf } from './bar/shortcuts.js';
import { createDisplayWindow } from './bar/display-window.js';
import { createKeysWindow } from './bar/keys-window.js';
import { cardsReady, hasCardMode, isTimeView, readyViews, viewMenuItems } from './bar/view-menu.js';
import { openCreateBubble } from './bubble/create-bubble.js';
import { reservationProblem, slotOf } from './reservation/reservation-model.js';
import { openEventCard } from './bubble/event-card.js';
import { postponed } from './bubble/postpone.js';
import { chosenPerson, pickTitle } from './grist/people.js';
import { minutesOf, readableHour, shortWhen } from './bubble/when.js';
import { closeBubble, isBubbleOpen } from './bubble/popover.js';
import { createHistory } from './history.js';
import { isMenuOpen, openMenu } from './menu.js';
import { WIDE_PX } from './side/frame.js';
import { browserZone, zoneLabel } from './bar/zone.js';
import { jumpOf } from './grist/macros.js';
import { allowedView, viewKey } from './ui/profile.js';

const isTyping = target => Boolean(target?.closest?.('input, textarea, select, [contenteditable="true"]'));
// Une fenêtre ouverte : une fenêtre du kit existe dès sa création (cachée) ; seule compte celle qui se voit. (Avant le 03/12, une fenêtre cachée bloquait tous les raccourcis.)
const modalOpen = () => [...document.querySelectorAll('[aria-modal="true"]')].some(element => element.getClientRects().length > 0);

// La demande du bouton Créer : aujourd'hui s'il est dans la période montrée, sinon son premier jour ; une journée (la bulle propose les durées).
export function defaultRequest(state, today) {
  const day = state?.debut && state?.fin && (today < state.debut || today > state.fin) ? state.debut : today;
  return { debut: day, fin: day };
}

// Le cadre passe de large à étroit (le panneau de 700 × 400) : le Mois et l'Année y deviennent la Liste, comme dans la maquette, quand le module sait la dessiner. Rend la vue
// à montrer, ou null pour ne rien changer.
export function narrowView(state, { wasWide, wide }) {
  if (!wasWide || wide || !state) return null;
  return (state.vue === 'mois' || state.vue === 'annee') && readyViews(state).includes('liste') ? 'liste' : null;
}

// L'avis d'un événement créé dans un agenda modéré : il attend qu'on le publie (une étape), ou sa validation puis sa publication (deux étapes) ; hors modération, rien.
export const proposedHint = moderation => (moderation?.shown ? (moderation.steps === 2 ? 'mod.proposedHintTwo' : 'mod.proposedHint') : null);

// Le profil d'interface (app/ui/) masque-t-il cet élément ? Sans profil (essais), rien n'est masqué.
const hides = (ctx, key) => Boolean(ctx.ui?.has(key));
// Pour un outil de la fiche (Reporter, Personne, Corbeille, Répéter, Heures) : la fiche suit l'agenda de son événement (lot 2 de la conception des agendas multiples, 04/12). Un
// événement d'un autre agenda affiché que l'agenda ouvert prend les outils masqués de cet agenda (`adapter.cardHidden`), plus ce que la personne masque pour elle ; sinon, le profil
// de la page, comme avant.
function hidesOn(ctx, line, key) {
  const own = line ? ctx.adapter?.cardHidden?.(line) ?? null : null;
  return own ? own.has(key) || Boolean(ctx.ui?.mine?.().includes(key)) : hides(ctx, key);
}

// Le contexte que partagent les morceaux de la coquille (ci-dessous) : ce que l'hôte prête, et ce qui change en route (le module, la barre, l'état, les choix d'affichage).
const labelOf = (ctx, entry) => (entry ? ctx.t(entry.label.key, entry.label.vars) : '');

// Annuler ou Rétablir, comme la maquette : l'avis dit ce qui est défait (avec « Rétablir ») ou refait (avec « Annuler ») ; un refus de Grist dit pourquoi.
export async function replay(ctx, kind) {
  try {
    const entry = await ctx.history[kind]();
    if (!entry) return;
    const undone = kind === 'undo';
    const key = undone ? 'done.undone' : 'done.redone';
    const vars = { what: labelOf(ctx, entry) };
    const action = { key: undone ? 'bar.redo' : 'app.cancel', run: () => replay(ctx, undone ? 'redo' : 'undo') };
    if (entry.hint) ctx.flash(null, { text: withHint(ctx, ctx.t(key, vars), entry.hint), long: true, action });
    else ctx.flash(key, { vars, action });
  } catch (error) {
    ctx.flash(ctx.adapter.refusal(error));
  }
}

// `hint` : une clé de texte ajoutée après (« pour le garder, cliquez sur Enregistrer dans Grist » quand le geste change un réglage de la vue, que Grist garde en attente).
const withHint = (ctx, said, hint) => (hint ? `${said} ${ctx.t(hint)}` : said);

// Un geste écrit (key : le texte qui le dit, « « Point équipe » déplacé au mer. 25 nov., 10 h ») : il entre dans la pile, et l'avis le dit avec « Annuler ».
export function record(ctx, { key, vars, undo, redo, hint = null }) {
  ctx.history.push({ label: { key, vars }, undo, redo, hint });
  const action = { key: 'app.cancel', run: () => replay(ctx, 'undo') };
  if (hint) ctx.flash(null, { text: withHint(ctx, ctx.t(key, vars), hint), long: true, action });
  else ctx.flash(key, { vars, action });
}

// Un bouton Annuler ou Rétablir : son infobulle dit ce qu'il fera, ou pourquoi il est grisé.
function historyButton(ctx, which) {
  const { history, t } = ctx;
  const [can, next, tip, none] = which === 'undo' ? [history.canUndo, history.nextUndo(), 'bar.undoTip', 'bar.nothingToUndo'] : [history.canRedo, history.nextRedo(), 'bar.redoTip', 'bar.nothingToRedo'];
  return can ? { title: t(tip, { what: labelOf(ctx, next) }) } : { disabled: true, reason: t(history.busy ? 'bar.busy' : none) };
}

// Ce que la barre affiche (bar.js, `update`).
function barModel(ctx) {
  const { adapter, state, display, t } = ctx;
  const readOnly = adapter.readOnly();
  return {
    table: adapter.tableName(),
    period: periodTitle(state, { language: ctx.I18n.language, weekNumbers: display.weekNumbers, compact: ctx.root.clientWidth < WIDE_PX, today: adapter.today() }),
    viewLabel: t(`views.${state?.vue ?? 'mois'}`),
    timeView: isTimeView(state?.vue),
    mode: { hours: display.hours, ready: cardsReady(state), shown: hasCardMode(state), grid: !isTimeView(state?.vue) },
    query: adapter.query(),
    past: { hidden: Boolean(ctx.side?.panel?.filters?.upcoming) },
    undated: { count: state?.sansDate ?? 0, open: Boolean(state?.plateau) },
    moderation: adapter.moderation?.() ?? { shown: false, count: 0 },
    undo: historyButton(ctx, 'undo'),
    redo: historyButton(ctx, 'redo'),
    create: readOnly ? { disabled: true, reason: t(readOnly) } : { title: t('bar.createTip') },
  };
}

function update(ctx) {
  if (!ctx.bar) return;
  const shown = barModel(ctx);
  ctx.bar.update(shown);
  const create = JSON.stringify(shown.create);
  if (create === ctx.sideCreate) return;
  ctx.sideCreate = create;
  ctx.side.panel.update({ create: { ...shown.create, label: ctx.t('bar.create'), onClick: anchor => createFrom(ctx, anchor) } });
}

const minTop = ctx => (ctx.bar ? Math.round(ctx.bar.element.getBoundingClientRect().bottom - ctx.root.getBoundingClientRect().top + 4) : 8);

function show(ctx, next) {
  ctx.state = next ?? ctx.state;
  // Une vue masquée par le profil (la vue retenue, le passage en Liste d'un cadre étroit) laisse la place à la première que le profil laisse.
  const allowed = ctx.ui && ctx.calendar ? allowedView(ctx.state?.vue, readyViews(ctx.state), ctx.ui.hidden()) : null;
  if (allowed) ctx.state = ctx.calendar.changerVue(allowed);
  update(ctx);
  if (ctx.bar) fitHours(ctx.calendar.element);
}

// Un choix d'affichage (au geste seulement) : retenu dans le navigateur, puis le module redessiné avec ses options neuves.
function setDisplay(ctx, next) {
  ctx.display = next;
  writeDisplay(ctx.storage, next);
  ctx.side?.panel?.update?.({ firstDay: next.firstDay });
  ctx.redraw();
  update(ctx);
}

function openViews(ctx, anchor) {
  const items = viewMenuItems({ t: ctx.t, language: ctx.I18n.language, view: ctx.state?.vue, ready: readyViews(ctx.state), onView: view => show(ctx, ctx.calendar.changerVue(view)), onOptions: () => ctx.options.open() });
  openMenu({ anchor, id: 'app-views-menu', label: ctx.t('bar.views'), align: 'end', items: items.filter(item => !hides(ctx, item.id)) });
}

// L'avis d'un événement créé, avec Annuler. Dans un agenda modéré, l'événement naît « Proposé » : l'avis le dit (app/moderation/). La première fois dans un agenda d'avant la
// 0.67.0, l'avis dit aussi la colonne « Créé par » ajoutée (app/provenance/). Plusieurs agendas affichés : l'avis dit l'agenda choisi dans la bulle, et son circuit
// (`steps.agenda`, `steps.moderation`).
function createdEntry(adapter, demand, steps) {
  const key = steps.createdColumn ? 'done.createAgendaNew' : adapter.inAgenda?.() ? 'done.createAgenda' : 'done.create';
  return { key, vars: { title: demand.titre.trim(), table: steps.agenda ?? adapter.tableName() ?? '', column: steps.createdColumn ?? '' }, undo: steps.undo, redo: steps.redo,
    hint: proposedHint(steps.moderation ?? adapter.moderation?.()) };
}

// La bulle de création : « Enregistrer » (ou « Plus d'options », qui sélectionne la ligne neuve dans Grist) écrit par l'hôte, et le geste entre dans la pile.
// reservation : { lieu } quand GFS ouvre l'app depuis « Réserver » (consigne 020) : la salle est dite et posée dans la bulle, et revérifiée libre à l'écriture.
async function create(ctx, request, anchor, point = null, { reservation = null } = {}) {
  const { adapter, t } = ctx;
  if (hides(ctx, 'create')) return; // la page n'offre pas la création (profil d'interface) : un clic dans une case vide ne fait rien
  const readOnly = adapter.readOnly();
  if (readOnly) { ctx.flash(readOnly); return; }
  const save = select => async demand => {
    if (reservation && demand.room) await checkRoom(ctx, demand, reservation);
    try {
      const steps = await adapter.create(demand, { select });
      if (steps?.undo) record(ctx, createdEntry(adapter, demand, steps));
      // « Plus d'options » : la fiche de l'événement neuf s'ouvre une fois la bulle fermée, ses valeurs à remplir (retour du 04/12).
      if (select && steps?.id != null) setTimeout(() => showNew(ctx, steps.id, anchor), 0);
    } catch (error) {
      throw Object.assign(new Error('refusé'), { reasonText: t(adapter.refusal(error)) });
    }
  };
  await openCreateBubble({ host: ctx.root, anchor, point, minTop: minTop(ctx), t, language: ctx.I18n.language, request, info: adapter.creationInfo(), save: save(false), more: save(true),
    pickPerson: () => choosePerson(ctx, t('person.pickTitleNew')), reservation });
}

// « Réserver » : la salle est-elle encore libre au moment d'écrire ? Quelqu'un a pu la prendre depuis que GFS l'a dite libre. Les événements de la table sont relus à cet instant
// (corbeille exceptée) ; une salle prise refuse l'écriture avec sa phrase, la bulle reste ouverte pour changer de créneau ou de salle. Rien n'est écrit dans ce cas.
export async function checkRoom(ctx, demand, reservation) {
  const { adapter, t, I18n } = ctx;
  const refuse = reasonText => Object.assign(new Error('refusé'), { reasonText });
  let taken;
  try {
    taken = await adapter.roomTaken(demand);
  } catch (error) {
    throw refuse(t('reserve.checkFailed'));
  }
  if (!taken) return;
  const field = adapter.creationInfo().fields.find(f => f.colId === demand.room.colId);
  const room = field?.choices?.find(choice => choice.value === taken.room)?.label ?? reservation.lieu.nom;
  const when = `${shortWhen(taken.debut, I18n.language)} – ${readableHour(minutesOf(taken.fin), I18n.language)}`;
  throw refuse(t(taken.titre ? 'reserve.taken' : 'reserve.takenUntitled', { room, when, title: taken.titre }));
}

// « Réserver » (consigne 020 de GFS) : GFS ouvre l'app avec la salle et le créneau ; la bulle de création s'ouvre déjà remplie (début, fin, salle ; le titre reste à la personne) et
// rien n'est écrit sans « Enregistrer ». Rend vrai quand la bulle est ouverte, faux sinon (la raison est dite sous le calendrier).
function reserve(ctx, reservation) {
  const { adapter } = ctx;
  const problem = reservationProblem({ info: adapter.creationInfo?.() ?? null, readOnly: adapter.readOnly?.() ?? null });
  const slot = problem ? null : slotOf(reservation, adapter.timeZone?.());
  if (problem || !slot) { ctx.flash(problem ?? 'reserve.noHour'); return false; }
  create(ctx, slot, ctx.root.querySelector('#app-create'), null, { reservation });
  if (!isBubbleOpen()) ctx.flash('reserve.hidden');
  return isBubbleOpen();
}

// La fenêtre de l'annuaire de GFS : la personne choisie ({ name, table, ligne, annuaire }, people.js), ou null quand la personne annule. Un refus de GFS part avec sa raison
// (`reasonText`).
export async function choosePerson(ctx, title) {
  try {
    return chosenPerson(await ctx.adapter.choosePerson(pickTitle(title)));
  } catch (error) {
    throw Object.assign(new Error('refusé'), { reasonText: ctx.t(ctx.adapter.personReason(error)) });
  }
}

// « Ajouter une personne de l'annuaire » dans la fiche : la fenêtre de GFS, puis la personne ajoutée à la ligne (sa ligne de l'annuaire dans une Référence vers lui, sinon son nom
// dans la colonne Personne) ; le geste entre dans la pile.
export async function addPerson(ctx, line) {
  const title = line.titre || ctx.t('card.untitled');
  let person;
  try {
    person = await choosePerson(ctx, ctx.t('person.pickTitle', { title }));
  } catch (error) {
    ctx.flash(null, { text: error.reasonText });
    return;
  }
  if (!person) return;
  const vars = { name: person.name, title, directory: person.annuaire || '' };
  try {
    const steps = await ctx.adapter.addPerson(line.id, person);
    if (steps?.undo) record(ctx, { key: 'done.person', vars: { name: person.name, title }, undo: steps.undo, redo: steps.redo });
    else ctx.flash('person.already', { vars });
  } catch (error) {
    ctx.flash(ctx.adapter.refusal(error), { vars });
  }
}

const createFrom = (ctx, anchor) => create(ctx, defaultRequest(ctx.state, ctx.adapter.today()), anchor);

// Les raccourcis du clavier (shortcuts.js) : rien pendant une saisie, ni quand un menu, une bulle de création ou une fenêtre est ouvert ; une fiche ouverte ne laisse passer que
// Suppr. Une vue que le module ne dessine pas dit pourquoi ; ce que le profil d'interface masque ne répond pas.
const cardOpen = () => Boolean(document.querySelector('.app-bubble.app-event-card'));
function onShortcut(ctx, event) {
  const card = cardOpen();
  const found = shortcutOf(event, { language: ctx.I18n.language, typing: isTyping(event.target), blocked: isMenuOpen() || (isBubbleOpen() && !card) || modalOpen(), card });
  if (!found || !ctx.bar) return;
  const target = found.kind === 'trash' ? trashTarget(ctx, event, card) : null;
  if (found.kind === 'trash' && !target) return;
  event.preventDefault();
  const run = KEY_ACTIONS[found.kind];
  if (run) run(ctx, found, target);
  else if (hides(ctx, viewKey(found.view))) return;
  else if (readyViews(ctx.state).includes(found.view)) show(ctx, ctx.calendar.changerVue(found.view));
  else ctx.flash('bar.soon');
}

// L'événement que vise Suppr : celui de la fiche ouverte, sinon celui où est le clavier (un bloc, une barre, une carte du module portent son numéro).
function trashTarget(ctx, event, card) {
  let line = null;
  if (card) {
    line = ctx.cardLine ?? null;
  } else {
    const id = event.target?.closest?.('[data-id]')?.dataset.id;
    if (id === undefined || !ctx.calendar?.element.contains(event.target)) return null;
    line = ctx.adapter.lineOf(/^\d+$/.test(id) ? Number(id) : id);
  }
  return hidesOn(ctx, line, 'trash') ? null : line;
}

// « / » : la recherche de la barre quand elle se voit, sinon celle du volet (ouvert au besoin).
function focusSearch(ctx) {
  if (hides(ctx, 'search')) return;
  const bar = ctx.bar.search;
  if (bar?.getClientRects().length) { bar.focus(); bar.select(); return; }
  if (ctx.side?.side && !ctx.side.side.open) ctx.side.side.toggle.click();
  const field = ctx.root.querySelector('.side-search-input');
  field?.focus();
  field?.select?.();
}

const KEY_ACTIONS = {
  undo: ctx => replay(ctx, 'undo'),
  redo: ctx => replay(ctx, 'redo'),
  today: ctx => show(ctx, ctx.calendar.aujourdhui()),
  prev: ctx => show(ctx, ctx.calendar.naviguer(-1)),
  next: ctx => show(ctx, ctx.calendar.naviguer(1)),
  create: ctx => createFrom(ctx, ctx.bar.create),
  search: ctx => focusSearch(ctx),
  help: ctx => ctx.keys.open(),
  trash: (ctx, found, line) => trashLine(ctx, line),
};

// Les gestes de la barre (bar.js, `actions`).
const barActions = ctx => ({
  today: () => show(ctx, ctx.calendar.aujourdhui()),
  prev: () => show(ctx, ctx.calendar.naviguer(-1)),
  next: () => show(ctx, ctx.calendar.naviguer(1)),
  search: text => ctx.adapter.setQuery(text),
  undo: () => replay(ctx, 'undo'),
  redo: () => replay(ctx, 'redo'),
  mode: hours => { if (hours !== ctx.display.hours) setDisplay(ctx, setHours(ctx.display, hours)); },
  past: () => { ctx.side.panel.setUpcoming(!ctx.side.panel.filters.upcoming); update(ctx); },
  undated: () => show(ctx, ctx.calendar.basculerPlateau()),
  moderate: () => ctx.adapter.openModeration?.(),
  views: anchor => openViews(ctx, anchor),
  create: anchor => createFrom(ctx, anchor),
  explain: reason => ctx.flash(null, { text: reason }),
});

// Le profil a changé : la vue, la recherche, « Masquer ce qui est passé » et les cases des rubriques qu'il masque ne doivent plus agir sans se voir.
// Une macro vient d'être cochée seule : le calendrier va à son premier jour, en Semaine ou en Mois selon sa durée et les vues que le profil laisse (macros.js).
export function macroJump(ctx, item) {
  const { day, view } = jumpOf(item, readyViews(ctx.state), ctx.ui?.hidden() ?? new Set());
  if (view && view !== ctx.state?.vue) ctx.state = ctx.calendar.changerVue(view);
  show(ctx, ctx.calendar.aller(day));
}

export function applyUi(ctx) {
  const hidden = ctx.ui.hidden();
  if (hidden.has('search') && ctx.adapter.query()) ctx.adapter.setQuery('');
  if (hidden.has('past') && ctx.side?.panel?.filters?.upcoming) ctx.side.panel.setUpcoming(false);
  if (hidden.has('rubrics')) ctx.side?.panel?.clearPicked?.();
  show(ctx);
}

// Après creerCalendrier : la barre de l'hôte, le bouton du volet à sa gauche. Au redimensionnement : la hauteur des heures, le titre de la période (abrégé en panneau), et la
// Liste à la place du Mois ou de l'Année quand le cadre devient étroit.
function attach(ctx, created) {
  const { root } = ctx;
  ctx.calendar = created;
  ctx.bar = createBar({ t: ctx.t, actions: barActions(ctx) });
  root.dataset.bar = 'on';
  root.prepend(ctx.bar.element);
  ctx.bar.start.append(ctx.side.side.toggle);
  let wasWide = root.clientWidth >= WIDE_PX;
  globalThis.addEventListener?.('resize', () => {
    const wide = root.clientWidth >= WIDE_PX;
    const view = narrowView(ctx.state, { wasWide, wide });
    wasWide = wide;
    if (view) show(ctx, created.changerVue(view)); else update(ctx);
    fitHours(created.element);
  });
  show(ctx, created.etat());
}

// Une tâche de la description cochée ou décochée dans la fiche : le geste entre dans la pile ; un refus de Grist le dit et la case revient (l'erreur remonte à la fiche).
export async function toggleTask(ctx, line, task) {
  const title = line.titre || ctx.t('card.untitled');
  try {
    const steps = await ctx.adapter.toggleTask(line.id, task);
    if (steps?.undo) record(ctx, { key: task.done ? 'done.task' : 'done.untask', vars: { title }, undo: steps.undo, redo: steps.redo });
  } catch (error) {
    ctx.flash(ctx.adapter.refusal(error));
    throw error;
  }
}

// Un choix d'un Tag cliqué dans la fiche (retour du 03/12) : le geste entre dans la pile ; un refus de Grist le dit.
export async function setTag(ctx, line, colId, value) {
  try {
    // Le nom montré du choix : une Référence a pour valeur un numéro de ligne, son nom vient de la fiche (tags.js).
    const shown = ctx.adapter.detailsOf(line.id)?.tags?.find(tag => tag.colId === colId)?.choices.find(choice => choice.value === value)?.label ?? value;
    const steps = await ctx.adapter.setTag(line.id, colId, value);
    if (steps?.undo) record(ctx, { key: 'done.tag', vars: { title: line.titre || ctx.t('card.untitled'), value: shown }, undo: steps.undo, redo: steps.redo });
  } catch (error) {
    ctx.flash(ctx.adapter.refusal(error));
  }
}

// Une valeur modifiée dans l'encadré de la fiche (retour du 04/12) : le geste entre dans la pile ; un refus de Grist le dit.
export async function setCell(ctx, line, colId, value, shownLabel = null) {
  try {
    const steps = await ctx.adapter.setCell(line.id, colId, value);
    const label = shownLabel ?? ctx.adapter.detailsOf(line.id)?.items?.find(item => item.colId === colId)?.label ?? colId;
    if (steps?.undo) record(ctx, { key: 'done.edit', vars: { title: line.titre || ctx.t('card.untitled'), label }, undo: steps.undo, redo: steps.redo });
    return true;
  } catch (error) {
    ctx.flash(ctx.adapter.refusal(error));
    return false;
  }
}

// Une réponse à une Action dans la fiche (Présent·e, Peut-être…) : le geste entre dans la pile, comme les autres ; un refus de Grist le dit.
export async function respond(ctx, line, colId, value) {
  try {
    const steps = await ctx.adapter.respond(line.id, colId, value);
    if (steps?.undo) record(ctx, { key: 'done.answer', vars: { value, title: line.titre || ctx.t('card.untitled') }, undo: steps.undo, redo: steps.redo });
  } catch (error) {
    ctx.flash(ctx.adapter.refusal(error));
    throw error;
  }
}

// « Reporter » : l'événement part au jour choisi, son heure et sa durée gardées ; la fiche se ferme et l'avis dit où il est allé, avec « Annuler ».
export async function postponeTo(ctx, line, day) {
  const dates = postponed(line, day);
  if (!dates) { ctx.flash('postpone.same'); return; }
  closeBubble();
  try {
    recordMove(ctx, line, dates, await ctx.adapter.move(line.id, dates));
  } catch (error) {
    ctx.flash(ctx.adapter.refusal(error));
  }
}

// « Mettre à la corbeille » (la fiche, Suppr) : la fiche se ferme, l'événement part à la corbeille, et l'avis le dit avec « Annuler » (la première fois, il dit aussi la colonne
// ajoutée à la table). Grisé avec sa raison quand l'hôte ne peut pas l'écrire.
export async function trashLine(ctx, line) {
  const refused = ctx.adapter.trashRefusal ? ctx.adapter.trashRefusal(line) : 'card.demoGrist';
  if (refused) { ctx.flash(refused); return; }
  closeBubble();
  try {
    const made = await ctx.adapter.trash(line.id);
    const vars = { title: line.titre || ctx.t('card.untitled'), column: made.createdColumn ?? '', by: made.createdBy ?? '', table: ctx.adapter.tableName() ?? '' };
    // Une ligne périodique part avec toutes ses occurrences : l'avis le dit (app/repeat/). Dans un agenda, « Mis à la corbeille par » peut naître avec la corbeille (app/provenance/).
    const key = made.createdBy ? 'trash.movedNewBy' : made.createdColumn ? 'trash.movedNew' : line.repetition?.rrule ? 'repeat.trashed' : 'trash.moved';
    record(ctx, { key, vars, undo: made.undo, redo: made.redo });
  } catch (error) {
    ctx.flash(ctx.adapter.refusal(error));
  }
}

// « Répéter » (app/repeat/) : la fiche se ferme, la série change, et l'avis le dit avec « Annuler » (la première fois, il dit aussi la colonne ajoutée à la table).
export async function setRepeat(ctx, line, change) {
  closeBubble();
  const language = ctx.I18n.language;
  try {
    const made = await ctx.adapter.setRepeat(line.id, change);
    if (!made) return;
    const until = 'until' in change;
    const key = until ? (change.until ? 'repeat.untilSet' : 'repeat.untilCleared') : (change.key ? 'repeat.set' : 'repeat.cleared');
    const vars = { title: line.titre || ctx.t('card.untitled'), rule: change.key ? ctx.t(`repeat.${change.key}`) : '', date: change.until ? shortWhen(change.until, language) : '',
      column: made.createdColumn ?? '', table: ctx.adapter.tableName() ?? '' };
    record(ctx, { key: made.createdColumn ? `${key}New` : key, vars, undo: made.undo, redo: made.redo });
  } catch (error) {
    ctx.flash(ctx.adapter.refusal(error));
  }
}

// La partie « Répéter » de la fiche : grisée avec sa raison hors de Grist, sur une ligne d'ailleurs, sans date ou devant une colonne à formule.
function repeatGesture(ctx, line) {
  if (hidesOn(ctx, line, 'repeat')) return null;
  const { adapter, t } = ctx;
  const [refused, untilRefused] = adapter.repeatRefusal ? ['rule', 'until'].map(which => adapter.repeatRefusal(line, which)) : ['card.demoGrist', 'card.demoGrist'];
  return { disabled: Boolean(refused), reason: refused ? t(refused) : '', untilDisabled: Boolean(untilRefused), untilReason: untilRefused ? t(untilRefused) : '',
    format: day => shortWhen(day, ctx.I18n.language), set: change => setRepeat(ctx, line, change) };
}

// Une heure de début ou de fin changée dans la fiche (bubble/card-times.js) : la fiche reste ouverte, le geste entre dans la pile et l'avis dit la nouvelle heure, avec
// « Annuler ». Rend true quand c'est écrit, false quand l'hôte refuse (l'avis dit pourquoi, la fiche remet l'heure d'avant).
export async function retime(ctx, line, dates) {
  try {
    recordMove(ctx, line, dates, await ctx.adapter.move(line.id, dates));
    return true;
  } catch (error) {
    ctx.flash(ctx.adapter.refusal(error));
    return false;
  }
}

// Les heures de la fiche : grisées avec leur raison hors de Grist, sur une ligne d'ailleurs ou à formule ; la colonne Début sans heure et l'absence de colonne Fin viennent
// de la bulle de création (creationInfo). Une occurrence change l'heure de sa série : l'hôte l'y ramène.
function timesGesture(ctx, line) {
  if (hidesOn(ctx, line, 'times')) return null;
  const { adapter } = ctx;
  const refused = adapter.timeRefusal ? adapter.timeRefusal(line) : (adapter.move ? adapter.moveRefusal?.(line) ?? null : 'card.demoGrist');
  const info = adapter.creationInfo?.() ?? null;
  return { refused, timed: info?.timed ?? true, withEnd: info?.withEnd ?? true, move: (current, dates) => retime(ctx, current, dates) };
}

// Ce que la fiche prête aux tâches, aux heures, à « Reporter » et à « Répéter » : grisés avec leur raison quand l'hôte ne peut pas les écrire.
export function cardGestures(ctx, line, details) {
  const { adapter, t } = ctx;
  const taskRefused = details.notes?.total ? (adapter.taskRefusal ? adapter.taskRefusal(line) : 'card.demoGrist') : null;
  const moveRefused = adapter.moveRefusal?.(line) ?? null;
  const answerRefused = details.answers?.length ? (adapter.answerRefusal ? adapter.answerRefusal(line) : 'card.demoGrist') : null;
  const tagRefused = details.tags?.length ? (adapter.tagRefusal ? adapter.tagRefusal(line) : 'card.demoGrist') : null;
  const cellRefused = adapter.setCell ? adapter.tagRefusal?.(line) ?? null : 'card.demoGrist';
  return {
    cell: { disabled: Boolean(cellRefused), reason: cellRefused ? t(cellRefused) : '', set: (colId, value, label) => setCell(ctx, line, colId, value, label), latest: () => adapter.detailsOf(line.id)?.items ?? null },
    tag: { disabled: Boolean(tagRefused), reason: tagRefused ? t(tagRefused) : '', set: (colId, value) => setTag(ctx, line, colId, value), latest: () => adapter.detailsOf(line.id)?.tags ?? null },
    answer: { disabled: Boolean(answerRefused), reason: answerRefused ? t(answerRefused) : '', respond: (colId, value) => respond(ctx, line, colId, value), latest: () => adapter.detailsOf(line.id)?.answers ?? null },
    tasks: { disabled: Boolean(taskRefused), reason: taskRefused ? t(taskRefused) : '', toggle: task => toggleTask(ctx, line, task) },
    postpone: hidesOn(ctx, line, 'postpone') ? null : { disabled: Boolean(moveRefused), reason: moveRefused ? t(moveRefused) : '', today: adapter.today(), format: day => shortWhen(day, ctx.I18n.language), run: day => postponeTo(ctx, line, day) },
    repeat: repeatGesture(ctx, line),
    times: timesGesture(ctx, line),
  };
}

// Les outils de la fiche qui dépendent de l'hôte : « Ajouter une personne de l'annuaire », grisé avec la raison que rend
// `personRefusal(ligne)`. Une raison `null` veut dire « actif » (consigne 003 de GFS) ; un adaptateur sans `personRefusal` est hors de GFS.
export function cardTools(ctx, line) {
  const { adapter, t } = ctx;
  const refused = typeof adapter.personRefusal === 'function' ? adapter.personRefusal(line) : 'person.notGfs';
  const person = refused ? { disabled: true, reason: t(refused) } : { run: () => addPerson(ctx, line) };
  const trashRefused = adapter.trashRefusal ? adapter.trashRefusal(line) : 'card.demoGrist';
  const trash = trashRefused ? { disabled: true, reason: t(trashRefused) } : { run: () => trashLine(ctx, line) };
  return { person: hidesOn(ctx, line, 'person') ? null : person, trash: hidesOn(ctx, line, 'trash') ? null : trash };
}

// « Plus d'options » : la fiche de l'événement neuf, près de lui quand il se voit (le calendrier va à son jour) ; sinon (vue Année, « +n », filtre, recherche, agenda caché),
// près de l'endroit de la création, pour qu'elle s'ouvre toujours (recette du 04/12).
function showNew(ctx, id, fallback) {
  const day = String(ctx.adapter.lineOf(id)?.debut ?? '').slice(0, 10);
  if (day && ctx.calendar) show(ctx, ctx.calendar.aller(day));
  requestAnimationFrame(() => {
    const element = [...ctx.root.querySelectorAll(`#calendar [data-id="${CSS.escape(String(id))}"]`)].find(el => el.offsetParent);
    const anchor = element ?? (fallback?.isConnected ? fallback : ctx.root.querySelector('#app-create'));
    if (anchor) openEvent(ctx, id, anchor);
  });
}

// La fiche d'un événement en bulle, près de l'élément cliqué.
function openEvent(ctx, id, anchor) {
  const { adapter, t } = ctx;
  const line = anchor ? adapter.lineOf(id) : null;
  if (!line) return;
  const details = adapter.detailsOf(id);
  ctx.cardLine = line;
  openEventCard({ host: ctx.root, anchor, minTop: minTop(ctx), pins: ctx.pins, t, language: ctx.I18n.language, line, details, image: adapter.image ?? null, ...cardTools(ctx, line), ...cardGestures(ctx, line, details) });
}

// Un déplacement ou un étirement écrit : « « Point équipe » déplacé au mer. 25 nov., 10 h », « … finit le … » quand seul le bas du bloc ou la poignée de droite du Gantt a bougé, « … commence
// le … » quand seule la poignée de gauche du Gantt a bougé (une Fin absente vaut le jour du Début).
function recordMove(ctx, line, { debut, fin }, steps) {
  if (!steps?.undo) return;
  const endOnly = Boolean(line) && line.debut === debut;
  const startOnly = Boolean(line) && !endOnly && (line.fin || line.debut) === fin;
  const key = endOnly ? 'done.resize' : startOnly ? 'done.resizeStart' : 'done.move';
  record(ctx, { key, vars: { title: line?.titre || ctx.t('card.untitled'), when: shortWhen(endOnly ? fin : debut, ctx.I18n.language) }, ...steps });
}

// adapter : readOnly() → clé de la raison, ou null ; tableName() ; timeZone() → le fuseau des heures, ou null (celui du navigateur) ; demo ; lineOf(id) ; detailsOf(id) ;
//   creationInfo() ; personRefusal(ligne) → la raison de griser l'annuaire de GFS, ou null ; choosePerson(titre) → la personne ou null ;
//   personReason(erreur) → clé de texte ; addPerson(id, nom) → promesse de { undo, redo }, ou null quand la personne y était déjà ;
//   create(demande, { select }) → promesse de { undo, redo } ; refusal(erreur) → clé de texte ; query() et setQuery(texte) : la recherche du volet ; today() ;
//   taskRefusal(ligne) → la raison de griser les tâches, ou null ; toggleTask(id, { line, done }) → promesse de { undo, redo } ou null ; moveRefusal(ligne) → la raison de griser
//   « Reporter », ou null ; move(id, { debut, fin }) → promesse de { undo, redo }.
// flash(clé, { vars, action, text }) : l'avis passager de l'hôte ; redraw() : redessiner le module avec les options neuves.
// ui : le profil d'interface (app/ui/apply.js), ou null ; simplify() ouvre « Simplifier l'affichage », et mineKey() dit où vont les choix « Pour moi » (display-window.js).
export function createShell({ root, I18n, storage, side, flash, adapter, redraw, ui = null, simplify = () => {}, mineKey }) {
  const ctx = { root, I18n, storage, side, flash, adapter, redraw, ui, t: (key, vars) => I18n.t(key, vars), calendar: null, bar: null, state: null, display: readDisplay(storage), sideCreate: '' };
  ctx.history = createHistory({ onChange: () => update(ctx) });
  ctx.keys = createKeysWindow({ I18n });
  ctx.options = createDisplayWindow({ I18n, simplify, mineKey, onDisplay: next => setDisplay(ctx, next), onPast: () => barActions(ctx).past(),
    state: () => ({ view: ctx.state?.vue, display: ctx.display, past: ctx.side.panel.filters.upcoming, hides: key => hides(ctx, key) }) });
  // Le mini-mois du volet commence la semaine au même jour que le calendrier.
  side?.panel?.update?.({ firstDay: ctx.display.firstDay });
  // Les parties épinglées ouvertes de la fiche (fold.js) : le temps de la page, en attendant les préférences dans Grist.
  ctx.pins = cardPins();
  ui?.onChange(() => applyUi(ctx));
  document.addEventListener('keydown', event => onShortcut(ctx, event));
  return {
    history: ctx.history,
    record: entry => record(ctx, entry),
    recordMove: (line, moved, steps) => recordMove(ctx, line, moved, steps),
    get barEnd() { return ctx.bar?.end ?? null; },
    // Ce que montre le calendrier (la fenêtre « Exporter » en part) : son jour courant, ses bornes, le premier jour de la semaine.
    shown: () => ({ jourCourant: ctx.state?.jourCourant, debut: ctx.state?.debut, fin: ctx.state?.fin, firstDay: ctx.display.firstDay }),
    attach: created => attach(ctx, created),
    // Les options du module qui viennent de la coquille : les choix d'affichage, la barre et la création laissées à l'hôte, le fuseau du coin de l'en-tête des jours.
    options: () => ({ ...moduleOptions(ctx.display), barre: false, saisie: 'hote', fuseau: zoneLabel(adapter.timeZone?.() ?? browserZone()) }),
    // Après un geste du module, son état neuf ; après un nouveau dessin (des lignes filtrées, ajoutées), l'état relu : le nombre « Sans date » en dépend.
    onState: next => show(ctx, next ?? ctx.calendar?.etat()),
    openEvent: (id, anchor) => openEvent(ctx, id, anchor),
    // onCreer du module : la promesse tient tant que la bulle est ouverte (le module garde la case marquée ou le bloc fantôme).
    create: ({ debut, fin, ancre }) => create(ctx, { debut, fin }, ancre),
    // « Réserver » de GFS : la bulle de création préparée (consigne 020).
    reserve: reservation => reserve(ctx, reservation),
    refresh() { closeBubble(); update(ctx); ctx.keys.retranslate(); ctx.options.retranslate(); },
    // « Raccourcis clavier… » (roue) : la même fenêtre que la touche « ? ».
    openKeys: () => ctx.keys.open(),
    goToMacro: item => macroJump(ctx, item),
    // La vue d'ouverture d'un agenda (agenda-open.js) : seulement une vue que le module dessine ; le profil peut encore la remplacer (show).
    // Son affichage d'ouverture (`mode` : les heures ou les cartes) vaut le temps de la page, sans être retenu dans le navigateur : ce n'est pas un geste de la personne.
    openView({ view = null, mode = null } = {}) {
      const hours = { heures: true, evenements: false }[mode] ?? readDisplay(ctx.storage).hours;
      if (hours !== ctx.display.hours) { ctx.display = setHours(ctx.display, hours); ctx.redraw(); update(ctx); }
      if (view && ctx.calendar && readyViews(ctx.state).includes(view) && view !== ctx.state?.vue) show(ctx, ctx.calendar.changerVue(view));
    },
  };
}
