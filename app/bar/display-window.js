// La fenêtre « Options d'affichage » (menu des vues › Options d'affichage…, audit de l'interface du 23/12/2026) : ce que le menu des vues portait sous ses vues, en deux groupes, comme
// les réglages de GFS. « Pour moi » : les heures ou les événements, le passé, les week-ends, les numéros de semaine, l'heure dans le Mois, le premier jour, la journée, les jours de la
// vue Personnalisée ; chaque geste agit tout de suite et ne change que l'écran de la personne. « Pour ce document » : ce que chacun voit, réglé par « Simplifier l'affichage… ».
// Tous les choix sont là quelle que soit la vue montrée ; leur nom dit la vue qu'ils règlent.
import { h } from '../../kit/js/dom.js';
import { createFrame } from '../ui/frame.js';
import { segment } from '../ui/segment.js';
import { FIRST_DAYS, canStep, setFirstDay, setHours, stepDay, toggleCustomDay, toggleFlag } from './display.js';
import { isTimeView } from './view-menu.js';

const MONDAY = Date.UTC(2026, 10, 2);
// Les jours de la semaine, lundi d'abord (1 à 7) : leur nom court et leur nom long, dans la langue de l'interface. Pur.
export function weekDays(language) {
  const name = (i, weekday) => new Intl.DateTimeFormat(language, { weekday, timeZone: 'UTC' }).format(new Date(MONDAY + i * 86400000));
  return [1, 2, 3, 4, 5, 6, 7].map(day => ({ day, short: name(day - 1, 'short').replace('.', ''), long: name(day - 1, 'long') }));
}

// Une ligne : son nom, puis son réglage.
const line = (label, control) => h('div', { class: 'display-line' }, h('span', { class: 'display-name' }, label), control);

function checkLine({ label, on, focus, onToggle }) {
  return h('label', { class: 'display-check' }, h('input', { type: 'checkbox', checked: on, dataset: { focus }, on: { click: onToggle } }), label);
}

// « Journée » : − 8 h + à − 20 h +. Le bouton qui n'a plus de place pour agir est grisé, avec sa raison.
function dayLine({ t, display, onDisplay, explain }) {
  const step = (which, sign, key) => {
    const can = canStep(display, which, sign);
    const label = t(`views.${which}${key}`);
    return h('button', { type: 'button', class: 'gf-btn gf-btn-sm display-step', 'aria-label': label, title: can ? label : t('display.dayLimit'), 'aria-disabled': can ? undefined : 'true', dataset: { focus: `${which}:${sign}` },
      on: { click: () => (can ? onDisplay(stepDay(display, which, sign)) : explain(t('display.dayLimit'))) } }, sign < 0 ? '−' : '+');
  };
  const side = (which, hour) => h('span', { class: 'display-steps' }, step(which, -1, 'Earlier'), h('span', { class: 'display-hour', 'aria-live': 'polite', dataset: { hour: which } }, t('views.hour', { h: hour })), step(which, 1, 'Later'));
  return line(t('views.day'), h('span', { class: 'display-day', role: 'group', 'aria-label': t('views.day') }, side('start', display.dayStart), h('span', { class: 'display-to' }, t('views.to')), side('end', display.dayEnd)));
}

function customDaysLine({ t, language, display, onDisplay, explain }) {
  const only = display.customDays.length === 1 ? display.customDays[0] : null;
  const chips = weekDays(language).map(({ day, short, long }) => h('button', {
    type: 'button', class: 'gf-btn gf-btn-sm app-chip display-custom', 'aria-pressed': String(display.customDays.includes(day)), 'aria-label': long, title: long, dataset: { focus: `day:${day}`, day: String(day) },
    on: { click: () => (day === only ? explain(t('display.lastDay')) : onDisplay(toggleCustomDay(display, day))) },
  }, short));
  return line(t('views.customDays'), h('span', { class: 'app-chips', role: 'group', 'aria-label': t('views.customDays') }, chips));
}

// state() : { view, display, past, hides(clé) } ; onDisplay(choix) ; onPast() ; simplify() : ouvre « Simplifier l'affichage » ; mineKey() : la clé qui dit où vont les choix « Pour moi ».
export function createDisplayWindow({ I18n, state, onDisplay, onPast, simplify, mineKey = () => 'ui.mineBrowser' }) {
  const t = (key, vars) => I18n.t(key, vars);
  const win = createFrame({ id: 'app-display-window', titleId: 'app-display-title', size: 'md' });
  const { cancel, ok } = win.addButtons();
  ok.remove(); // chaque choix agit tout de suite : « Fermer » seul
  cancel.addEventListener('click', () => win.requestClose());
  const why = h('p', { class: 'attr-note display-why', role: 'status', hidden: true });
  const explain = reason => { why.textContent = reason; why.hidden = !reason; };

  function mine({ view, display, past, hides }) {
    const change = next => { explain(''); onDisplay(next); fill(); };
    const flag = (id, label) => checkLine({ label: t(label), on: display[id], focus: id, onToggle: () => change(toggleFlag(display, id)) });
    const grid = !isTimeView(view);
    const mode = segment({ label: t('bar.mode'), current: display.hours ? 'hours' : 'events', onPick: id => change(setHours(display, id === 'hours')),
      items: [{ id: 'hours', label: t(grid ? 'bar.grid' : 'bar.hours') }, { id: 'events', label: t('bar.events') }] });
    const firstDay = segment({ label: t('views.firstDay'), current: String(display.firstDay), onPick: day => change(setFirstDay(display, Number(day))),
      items: FIRST_DAYS.map(day => ({ id: String(day), label: t(`views.firstDay${day}`) })) });
    const context = { t, language: I18n.language, display, onDisplay: change, explain };
    return [
      h('h3', { class: 'gf-section-title' }, t('ui.forMe')),
      line(t('display.show'), mode),
      h('div', { class: 'display-checks' },
        flag('weekEnds', 'views.weekEnds'), flag('weekNumbers', 'views.weekNumbers'), flag('hourInMonth', 'views.hourInMonth'),
        hides('past') ? null : checkLine({ label: t('side.upcoming'), on: past, focus: 'past', onToggle: () => { explain(''); onPast(); fill(); } })),
      line(t('views.firstDay'), firstDay), dayLine(context), customDaysLine(context),
    ];
  }

  function everyone() {
    return [
      h('h3', { class: 'gf-section-title display-document' }, t('display.document')),
      line(t('display.everyone'), h('button', { type: 'button', class: 'gf-btn', dataset: { focus: 'simplify' }, title: t('menu.simplifySub'), on: { click: () => { win.hide(); simplify(); } } }, t('menu.simplify'))),
    ];
  }

  // Redessinée à chaque geste ; le clavier reste sur le même réglage.
  function fill() {
    const active = win.body.contains(document.activeElement) ? document.activeElement : null;
    const wanted = active && (active.dataset.focus ? `[data-focus="${active.dataset.focus}"]` : active.dataset.seg ? `[data-seg="${active.dataset.seg}"]` : null);
    win.setTexts({ title: t('display.title'), sub: t('display.sub'), help: t(mineKey()), note: t('display.note'), close: t('app.close') });
    cancel.textContent = t('app.close');
    win.body.replaceChildren(h('div', { class: 'display-options' }, ...mine(state()), why, ...everyone()));
    if (wanted) win.body.querySelector(wanted)?.focus();
  }

  return {
    open() { explain(''); fill(); win.show(() => win.body.querySelector('[aria-checked="true"]') ?? cancel); },
    retranslate() { if (win.isOpen()) fill(); },
    isOpen: () => win.isOpen(),
  };
}
