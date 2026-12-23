// La barre unique de l'hôte (maquette v4.1, lot C), quand le module la lui laisse (`barre: false`) : ☰, la table, Aujourd'hui, ‹ ›, la période, la recherche, Annuler et Rétablir,
// Heures | Événements, « Sans date », le menu des vues, Créer, puis la roue et le logo (posés par main.js dans `end`). Elle ne décide rien : l'hôte lui donne de quoi s'afficher (`update`) et
// reçoit les gestes (`actions`). Un bouton indisponible reste visible, grisé, avec sa raison en infobulle et au clic (charte : grisé jamais masqué), sauf « Sans date » à 0 (décision
// d'Antoine du 03/12 : il ne sert alors à rien et prend de la place ; il revient dès qu'une ligne n'a pas de date).
import { h } from '../../kit/js/dom.js';

export const icon = name => h('span', { class: `app-icon app-icon-${name}`, 'aria-hidden': 'true' });

// Un bouton de la barre : `state` ({ disabled, reason, title }) décide de son infobulle et de ce que fait le clic.
function barButton({ id, className, content, run, explain }) {
  let state = {};
  const button = h('button', { type: 'button', id, class: className, on: { click: event => (state.disabled ? explain(state.reason) : run(event.currentTarget)) } }, content);
  return {
    button,
    set(next, label) {
      state = next;
      button.setAttribute('aria-disabled', next.disabled ? 'true' : 'false');
      if (label !== undefined) button.setAttribute('aria-label', label);
      button.title = next.disabled ? next.reason ?? '' : next.title ?? label ?? '';
    },
  };
}

// actions : { today, prev, next, search(texte), undo, redo, mode(heures), past, undated, moderate, views(ancre), create(ancre), explain(raison) }.
export function createBar({ t, actions }) {
  const explain = actions.explain;
  const start = h('div', { class: 'app-bar-start' });
  const end = h('div', { class: 'app-bar-end' });
  const table = h('span', { class: 'app-bar-table' });
  // La période est le titre de la page (niveau 1) : un lecteur d'écran la trouve par les titres, et l'entend changer (aria-live).
  const period = h('span', { class: 'app-bar-period', id: 'app-period', role: 'heading', 'aria-level': '1', 'aria-live': 'polite', 'aria-atomic': 'true' });
  const today = barButton({ id: 'app-today', className: 'gf-btn app-bar-pill', content: '', run: actions.today, explain });
  const prev = barButton({ id: 'app-prev', className: 'gf-btn gf-btn-quiet app-bar-icon', content: icon('left'), run: actions.prev, explain });
  const next = barButton({ id: 'app-next', className: 'gf-btn gf-btn-quiet app-bar-icon', content: icon('right'), run: actions.next, explain });
  const undo = barButton({ id: 'app-undo', className: 'gf-btn gf-btn-quiet app-bar-icon', content: icon('undo'), run: actions.undo, explain });
  const redo = barButton({ id: 'app-redo', className: 'gf-btn gf-btn-quiet app-bar-icon', content: icon('redo'), run: actions.redo, explain });
  const hours = barButton({ id: 'app-mode-hours', className: 'app-seg-item app-bar-mode-button', content: '', run: () => actions.mode(true), explain });
  const cards = barButton({ id: 'app-mode-events', className: 'app-seg-item app-bar-mode-button', content: '', run: () => actions.mode(false), explain });
  // « Sans date » : le plateau des lignes sans date, comme la barre du module (grisé quand il n'y en a aucune). La maquette n'a pas de place pour lui : l'icône et le nombre
  // seulement, le nom en infobulle et pour les lecteurs d'écran.
  const undatedCount = h('span', { class: 'app-bar-count' });
  const undated = barButton({ id: 'app-undated', className: 'gf-btn app-bar-pill app-bar-undated', content: [icon('tray'), undatedCount], run: actions.undated, explain });
  // « À modérer » (maquette « Agenda PUI » : un agenda modéré, app/moderation/) : l'icône et le nombre d'événements proposés ; caché hors d'un agenda modéré et à 0, comme « Sans date ».
  const moderateCount = h('span', { class: 'app-bar-count' });
  const moderate = barButton({ id: 'app-moderate', className: 'gf-btn app-bar-pill app-bar-undated', content: [icon('check'), moderateCount], run: actions.moderate, explain });
  // « Masquer ce qui est passé » (retour du 03/12 : une icône à bascule dans la barre, plus une case entre les agendas du volet) : enfoncée, le passé est caché ; relâchée, il est estompé.
  const past = barButton({ id: 'app-past', className: 'gf-btn gf-btn-quiet app-bar-icon app-bar-past', content: icon('history'), run: actions.past, explain });
  const viewLabel = h('span', { class: 'app-bar-view-label' });
  const views = barButton({ id: 'app-views', className: 'gf-btn app-bar-pill app-bar-views', content: [viewLabel, icon('down')], run: actions.views, explain });
  const create = barButton({ id: 'app-create', className: 'gf-btn gf-btn-primary app-bar-create', content: icon('plus'), run: actions.create, explain });
  const input = h('input', { type: 'search', class: 'app-bar-search-input', id: 'app-search', on: { input: () => actions.search(input.value) } });
  const search = h('label', { class: 'app-bar-search' }, icon('search'), input);
  const mode = h('div', { class: 'app-bar-mode app-seg', role: 'group' }, hours.button, cards.button);
  views.button.setAttribute('aria-haspopup', 'menu');
  views.button.setAttribute('aria-expanded', 'false');
  const element = h('header', { class: 'app-bar', id: 'app-bar' }, start, table, today.button, prev.button, next.button, period, h('span', { class: 'app-bar-grow' }),
    search, undo.button, redo.button, mode, past.button, undated.button, moderate.button, views.button, create.button, end);

  // model : { table, period, viewLabel, timeView, mode: { hours, ready }, query, past: { hidden }, undated: { count, open }, moderation: { shown, count }, undo, redo, create } (undo, redo, create : { disabled, reason, title }).
  // mode.ready : le module sait les cartes (correctif 0003) ; sinon Événements reste grisé, avec sa raison.
  function update(model) {
    table.textContent = model.table ?? '';
    table.hidden = !model.table;
    period.textContent = model.period;
    period.title = model.period;
    viewLabel.textContent = model.viewLabel;
    mode.hidden = !(model.mode?.shown ?? model.timeView);
    if (document.activeElement !== input && input.value !== model.query) input.value = model.query ?? '';
    undo.set(model.undo, t('bar.undo'));
    redo.set(model.redo, t('bar.redo'));
    create.set(model.create, t('bar.create'));
    past.button.setAttribute('aria-pressed', String(Boolean(model.past?.hidden)));
    past.set({ title: t(model.past?.hidden ? 'bar.pastShow' : 'bar.pastHide') }, t('side.upcoming'));
    undatedCount.textContent = String(model.undated.count);
    undated.button.setAttribute('aria-pressed', String(model.undated.open));
    // Caché à 0 : le module ne montre pas non plus de plateau vide.
    undated.button.hidden = !model.undated.count;
    undated.set(model.undated.count ? { title: t('bar.undatedTip', { count: model.undated.count }) } : { disabled: true, reason: t('bar.undatedNone') }, `${t('bar.undated')} (${model.undated.count})`);
    const pending = model.moderation?.shown ? model.moderation.count : 0;
    moderateCount.textContent = String(pending);
    moderate.button.hidden = !pending;
    moderate.set({ title: t('mod.barTip', { count: pending }) }, `${t('mod.bar')} (${pending})`);
    today.button.textContent = t('bar.today');
    today.set({ title: t('bar.todayTip') });
    prev.set({ title: t('bar.prevTip') }, t('bar.prev'));
    next.set({ title: t('bar.nextTip') }, t('bar.next'));
    views.set({ title: t('bar.viewsTip') });
    const showHours = model.mode?.hours !== false || !model.mode?.ready;
    hours.button.textContent = t(model.mode?.grid ? 'bar.grid' : 'bar.hours');
    hours.button.setAttribute('aria-pressed', String(showHours));
    hours.set({ title: t(model.mode?.grid ? 'bar.gridTip' : 'bar.hoursTip') });
    cards.button.textContent = t('bar.events');
    cards.button.setAttribute('aria-pressed', String(!showHours));
    cards.set(model.mode?.ready ? { title: t('bar.eventsTip') } : { disabled: true, reason: t('bar.soon') });
    mode.setAttribute('aria-label', t('bar.mode'));
    input.placeholder = t('side.search');
    input.setAttribute('aria-label', t('side.searchLabel'));
  }

  return { element, start, end, views: views.button, create: create.button, search: input, update };
}
