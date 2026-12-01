// La coquille commune aux deux hôtes (Grist et démonstration), lots C et D de la maquette v4.1 : la barre unique, le menu des vues et ses choix d'affichage (dont Heures | Événements),
// la fiche en bulle, la bulle de création, Annuler / Rétablir et les raccourcis. Le module lui laisse sa barre et sa création (`barre: false`, `saisie: 'hote'`, kit 0.34.0 ou après) ;
// elle ne propose que les vues qu'il dit savoir dessiner (`etat().vues`, correctif 0003). Elle ne lit ni n'écrit Grist : l'hôte lui prête ce qu'il sait faire (`adapter`).
import { createBar } from './bar/bar.js';
import { moduleOptions, readDisplay, setHours, writeDisplay } from './bar/display.js';
import { fitHours } from './bar/fit-hours.js';
import { periodTitle } from './bar/period-title.js';
import { shortcutOf } from './bar/shortcuts.js';
import { cardsReady, isTimeView, readyViews, viewMenuItems } from './bar/view-menu.js';
import { openCreateBubble } from './bubble/create-bubble.js';
import { openEventCard } from './bubble/event-card.js';
import { shortWhen } from './bubble/when.js';
import { closeBubble, isBubbleOpen } from './bubble/popover.js';
import { createHistory } from './history.js';
import { isMenuOpen, openMenu } from './menu.js';
import { WIDE_PX } from './side/frame.js';
import { browserZone, utcLabel } from './bar/zone.js';

const isTyping = target => Boolean(target?.closest?.('input, textarea, select, [contenteditable="true"]'));
const modalOpen = () => Boolean(document.querySelector('[aria-modal="true"]'));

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

// adapter : readOnly() → clé de la raison, ou null ; tableName() ; timeZone() → le fuseau des heures, ou null (celui du navigateur) ; demo ; lineOf(id) ; detailsOf(id) ;
//   showInGrist(id) ou null hors de Grist ; creationInfo() ;
//   create(demande, { select }) → promesse de { undo, redo } ; refusal(erreur) → clé de texte ; query() et setQuery(texte) : la recherche du volet ; today().
// flash(clé, { vars, action, text }) : l'avis passager de l'hôte ; redraw() : redessiner le module avec les options neuves.
export function createShell({ root, I18n, storage, side, flash, adapter, redraw }) {
  const t = (key, vars) => I18n.t(key, vars);
  let calendar = null;
  let bar = null;
  let state = null;
  let display = readDisplay(storage);
  let sideCreate = '';
  const history = createHistory({ onChange: () => update() });
  const labelOf = entry => (entry ? t(entry.label.key, entry.label.vars) : '');

  // Annuler ou Rétablir, comme la maquette : l'avis dit ce qui est défait (avec « Rétablir ») ou refait (avec « Annuler ») ; un refus de Grist dit pourquoi.
  async function replay(kind) {
    try {
      const entry = await history[kind]();
      if (!entry) return;
      const undone = kind === 'undo';
      flash(undone ? 'done.undone' : 'done.redone', { vars: { what: labelOf(entry) }, action: { key: undone ? 'bar.redo' : 'app.cancel', run: () => replay(undone ? 'redo' : 'undo') } });
    } catch (error) {
      flash(adapter.refusal(error));
    }
  }

  // Un geste écrit (key : le texte qui le dit, « « Point équipe » déplacé au mer. 25 nov., 10 h ») : il entre dans la pile, et l'avis le dit avec « Annuler ».
  function record({ key, vars, undo, redo }) {
    history.push({ label: { key, vars }, undo, redo });
    flash(key, { vars, action: { key: 'app.cancel', run: () => replay('undo') } });
  }

  function model() {
    const readOnly = adapter.readOnly();
    const next = history.nextUndo();
    const back = history.nextRedo();
    return {
      table: adapter.tableName(),
      period: periodTitle(state, { language: I18n.language, weekNumbers: display.weekNumbers, compact: root.clientWidth < WIDE_PX, today: adapter.today() }),
      viewLabel: t(`views.${state?.vue ?? 'mois'}`),
      timeView: isTimeView(state?.vue),
      mode: { hours: display.hours, ready: cardsReady(state) },
      query: adapter.query(),
      undated: { count: state?.sansDate ?? 0, open: Boolean(state?.plateau) },
      undo: history.canUndo ? { title: t('bar.undoTip', { what: labelOf(next) }) } : { disabled: true, reason: t(history.busy ? 'bar.busy' : 'bar.nothingToUndo') },
      redo: history.canRedo ? { title: t('bar.redoTip', { what: labelOf(back) }) } : { disabled: true, reason: t(history.busy ? 'bar.busy' : 'bar.nothingToRedo') },
      create: readOnly ? { disabled: true, reason: t(readOnly) } : { title: t('bar.createTip') },
    };
  }

  function update() {
    if (!bar) return;
    const shown = model();
    bar.update(shown);
    const create = JSON.stringify(shown.create);
    if (create !== sideCreate) {
      sideCreate = create;
      side.panel.update({ create: { ...shown.create, label: t('bar.create'), onClick: anchor => createFrom(anchor) } });
    }
  }

  const minTop = () => (bar ? Math.round(bar.element.getBoundingClientRect().bottom - root.getBoundingClientRect().top + 4) : 8);
  const show = next => { state = next ?? state; update(); if (bar) fitHours(calendar.element); };

  // Un choix d'affichage (au geste seulement) : retenu dans le navigateur, puis le module redessiné avec ses options neuves.
  function setDisplay(next) {
    display = next;
    writeDisplay(storage, display);
    redraw();
    update();
  }

  function openViews(anchor) {
    openMenu({
      anchor, id: 'app-views-menu', label: t('bar.views'), align: 'end',
      items: viewMenuItems({ t, language: I18n.language, view: state?.vue, display, ready: readyViews(state), cards: cardsReady(state), onView: view => show(calendar.changerVue(view)),
        onDisplay: setDisplay }),
    });
  }

  async function create(request, anchor, point = null) {
    const readOnly = adapter.readOnly();
    if (readOnly) { flash(readOnly); return; }
    const save = select => async demand => {
      try {
        const steps = await adapter.create(demand, { select });
        if (steps?.undo) record({ key: 'done.create', vars: { title: demand.titre.trim(), table: adapter.tableName() ?? '' }, undo: steps.undo, redo: steps.redo });
      } catch (error) {
        throw Object.assign(new Error('refusé'), { reasonText: t(adapter.refusal(error)) });
      }
    };
    await openCreateBubble({ host: root, anchor, point, minTop: minTop(), t, language: I18n.language, request, info: adapter.creationInfo(), save: save(false), more: save(true) });
  }

  const createFrom = anchor => create(defaultRequest(state, adapter.today()), anchor);

  function shortcut(event) {
    const found = shortcutOf(event, { language: I18n.language, typing: isTyping(event.target), blocked: isMenuOpen() || isBubbleOpen() || modalOpen() });
    if (!found || !bar) return;
    event.preventDefault();
    if (found.kind === 'undo' || found.kind === 'redo') replay(found.kind);
    else if (found.kind === 'today') show(calendar.aujourdhui());
    else if (found.kind === 'prev' || found.kind === 'next') show(calendar.naviguer(found.kind === 'prev' ? -1 : 1));
    else if (readyViews(state).includes(found.view)) show(calendar.changerVue(found.view));
    else flash('bar.soon');
  }
  document.addEventListener('keydown', shortcut);

  const actions = {
    today: () => show(calendar.aujourdhui()),
    prev: () => show(calendar.naviguer(-1)),
    next: () => show(calendar.naviguer(1)),
    search: text => adapter.setQuery(text),
    undo: () => replay('undo'),
    redo: () => replay('redo'),
    mode: hours => { if (hours !== display.hours) setDisplay(setHours(display, hours)); },
    undated: () => show(calendar.basculerPlateau()),
    views: anchor => openViews(anchor),
    create: anchor => createFrom(anchor),
    explain: reason => flash(null, { text: reason }),
  };

  return {
    history,
    record,
    // Un déplacement ou un étirement écrit : « « Point équipe » déplacé au mer. 25 nov., 10 h », ou « … finit à … » quand seul le bas du bloc a bougé.
    recordMove(line, { debut, fin }, steps) {
      if (!steps?.undo) return;
      const resized = Boolean(line) && line.debut === debut;
      record({ key: resized ? 'done.resize' : 'done.move', vars: { title: line?.titre || t('card.untitled'), when: shortWhen(resized ? fin : debut, I18n.language) }, ...steps });
    },
    get barEnd() { return bar?.end ?? null; },
    // Après creerCalendrier : la barre de l'hôte, le bouton du volet à sa gauche.
    attach(created) {
      calendar = created;
      bar = createBar({ t, actions });
      root.dataset.bar = 'on';
      root.prepend(bar.element);
      bar.start.append(side.side.toggle);
      // Au redimensionnement : la hauteur des heures, le titre de la période (abrégé en panneau), et la Liste à la place du Mois ou de l'Année quand le cadre devient étroit.
      let wasWide = root.clientWidth >= WIDE_PX;
      globalThis.addEventListener?.('resize', () => {
        const wide = root.clientWidth >= WIDE_PX;
        const view = narrowView(state, { wasWide, wide });
        wasWide = wide;
        if (view) show(created.changerVue(view)); else update();
        fitHours(created.element);
      });
      show(created.etat());
    },
    // Les options du module qui viennent de la coquille : les choix d'affichage, la barre et la création laissées à l'hôte, le fuseau du coin de l'en-tête des jours.
    options: () => ({ ...moduleOptions(display), barre: false, saisie: 'hote', fuseau: utcLabel(adapter.timeZone?.() ?? browserZone()) }),
    // Après un geste du module, son état neuf ; après un nouveau dessin (des lignes filtrées, ajoutées), l'état relu : le nombre « Sans date » en dépend.
    onState: next => show(next ?? calendar?.etat()),
    openEvent(id, anchor) {
      const line = anchor ? adapter.lineOf(id) : null;
      if (!line) return;
      const showInGrist = adapter.showInGrist ? { run: () => adapter.showInGrist(id) } : { disabled: true, reason: t('card.demoGrist') };
      openEventCard({ host: root, anchor, minTop: minTop(), t, language: I18n.language, line, details: adapter.detailsOf(id), showInGrist });
    },
    // onCreer du module : la promesse tient tant que la bulle est ouverte (le module garde la case marquée ou le bloc fantôme).
    create: ({ debut, fin, ancre }) => create({ debut, fin }, ancre),
    refresh() { closeBubble(); update(); },
  };
}
