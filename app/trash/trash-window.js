// La fenêtre « Corbeille » (roue › Corbeille…, comme Google Agenda) : les événements mis à la corbeille, le dernier d'abord, chacun avec sa date, le jour de sa suppression,
// « Restaurer » et « Supprimer définitivement… » ; au-dessus, chercher, l'agenda, le type, le moment et la personne (trash-filters.js) ; en bas, « Vider la corbeille… » (ce que
// la liste montre) et « Fermer ». Au clavier, comme la corbeille de GFS : ↑ ↓ Début Fin pour aller d'un
// événement à l'autre, Entrée restaure, Suppr (ou Retour arrière) supprime définitivement, après confirmation. Supprimer définitivement demande toujours confirmation
// (fenêtre du kit, jamais `confirm()`) ; Annuler sous le calendrier remet la ligne. La fenêtre n'écrit rien elle-même : l'hôte le fait (`onRestore`, `onPurge`).
import { h } from '../../kit/js/dom.js';
import { Dialogs } from '../../kit/js/dialogs.js';
import { emptyScreen } from '../ui/empty.js';
import { createFrame } from '../ui/frame.js';
import { eventWhen } from '../bubble/when.js';
import { reasonLine } from '../reason.js';
import { createTrashFilters } from './trash-filters.js';
import { filterItems, isNarrowed } from './trash-model.js';

const LOCALES = { fr: 'fr-FR', en: 'en-GB' };

// « 3 déc. 2026, 15:20 » : le moment de la suppression, dans le fuseau de la page.
export function deletedLabel(seconds, language, zone = undefined) {
  if (!seconds) return '';
  try {
    return new Intl.DateTimeFormat(LOCALES[language] ?? LOCALES.fr, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: zone }).format(new Date(seconds * 1000));
  } catch (error) {
    return new Date(seconds * 1000).toISOString().slice(0, 16).replace('T', ' ');
  }
}

// La touche tapée sur un événement de la liste → le geste, ou null : 'next', 'prev', 'first', 'last', 'restore', 'purge'. Avec Ctrl, Alt ou ⌘ : rien (au navigateur).
export function trashKey(event) {
  if (event.ctrlKey || event.altKey || event.metaKey) return null;
  return { ArrowDown: 'next', ArrowUp: 'prev', Home: 'first', End: 'last', Enter: 'restore', Delete: 'purge', Backspace: 'purge' }[event.key] ?? null;
}

// info() : { table, column (le nom de la colonne, ou celui qu'elle prendra), known (la colonne existe), items: [{ id, line, deletedAt, by, agenda, problem }] (trash-model.js,
// trash-host.js), agenda (le nom de l'agenda ouvert, ou null), current (son numéro), byAgenda (la table a des agendas), kindLabel, byLabel, zone } ; onRestore(id) et
// onPurge(ids, scope) : des promesses (`scope` : 'one', 'all', 'agenda' ou 'shown', pour l'avis). confirm : la fenêtre de confirmation (celle du kit ; remplaçable dans les essais).
// clock() : { now, midnight } (les essais le fixent).
export function createTrashWindow({ I18n, info, onRestore, onPurge, confirm = options => Dialogs.confirm(options), clock = () => ({ now: Date.now() }) }) {
  const t = (key, vars) => I18n.t(key, vars);
  const win = createFrame({ id: 'app-trash-window', titleId: 'app-trash-title', size: 'lg' });
  const { first: emptyButton, cancel, ok } = win.addButtons('app-trash-empty');
  ok.remove(); // « Vider la corbeille… » à gauche, « Fermer » à droite : pas de bouton principal
  const list = h('ul', { class: 'trash-list', role: 'list' });
  const { element: why, show: explain } = reasonLine('attr-note app-ui-why trash-why');
  const status = h('p', { class: 'attr-note trash-count', role: 'status' });
  const place = h('div', { class: 'trash-place' });
  const filters = createTrashFilters({ t, onChange: () => { explain(''); show(); }, explain });
  win.body.append(filters.element, why, status, place);
  let busy = false;
  let shown = [];
  cancel.addEventListener('click', () => win.hide());
  emptyButton.addEventListener('click', () => purgeShown());

  const titleOf = item => item.line?.titre || t('card.untitled');
  const run = async gesture => {
    if (busy) return;
    busy = true;
    try { await gesture(); } catch (error) { /* l'hôte a dit pourquoi */ } finally { busy = false; }
  };
  // Ce que la confirmation dit quitter : la table, ou, dans une table d'agendas, les agendas des événements. `n` : null pour un seul événement.
  function leaving(current, ids, n = null) {
    const names = current.byAgenda ? [...new Set(current.items.filter(item => ids.includes(item.id)).map(item => item.agenda?.name).filter(Boolean))].map(name => t('trash.quoted', { name })) : [];
    if (!names.length) return t(n === null ? 'trash.purge.text' : 'trash.emptyAll.text', { n, table: current.table });
    let joined;
    try { joined = new Intl.ListFormat(I18n.language, { type: 'conjunction' }).format(names); } catch (error) { joined = names.join(', '); }
    return t(n === null ? 'trash.purgeAgenda.text' : 'trash.emptyAgendas.text', { n, k: names.length, names: joined });
  }
  async function purge(item) {
    if (item.problem) { explain(t(item.problem)); return; }
    const options = { title: t('trash.purge.title', { title: titleOf(item) }), message: leaving(info(), [item.id]), confirmLabel: t('trash.purge.confirm'), cancelLabel: t('app.cancel'), danger: true };
    if (await confirm(options)) await run(() => onPurge([item.id], 'one'));
    if (win.isOpen()) focusAt(0);
  }
  const restore = item => (item.problem ? explain(t(item.problem)) : run(() => onRestore(item.id)));

  // Ce que « Vider la corbeille… » vide : toute la corbeille, celle de l'agenda choisi, ou les événements montrés quand un filtre resserre la liste ; jamais ceux qu'on lit seulement.
  function emptyPlan(current = info()) {
    const filter = filters.current();
    const ids = shown.filter(item => !item.problem).map(item => item.id);
    const name = current.items.find(item => item.agenda?.id === Number(filter.agenda))?.agenda?.name ?? current.agenda ?? '';
    const scope = isNarrowed(filter) ? 'shown' : filter.agenda !== 'all' && current.byAgenda ? 'agenda' : 'all';
    const label = { all: t('trash.emptyAll'), agenda: t('trash.emptyAgenda', { name }), shown: t('trash.purgeShown', { n: ids.length }) }[scope];
    const title = { all: t('trash.emptyAll.title'), agenda: t('trash.emptyAgenda.title', { name }), shown: t('trash.purgeShown.title', { n: ids.length }) }[scope];
    const problem = ids.length ? null : shown.length ? shown[0].problem : current.items.length ? 'trash.noMatch' : 'trash.empty';
    return { ids, scope, label, title, problem, current };
  }
  async function purgeShown() {
    const plan = emptyPlan();
    if (plan.problem) { explain(t(plan.problem)); return; }
    const n = plan.ids.length;
    const options = { title: plan.title, message: leaving(plan.current, plan.ids, n), confirmLabel: t('trash.emptyAll.confirm'), cancelLabel: t('app.cancel'), danger: true };
    if (await confirm(options)) await run(() => onPurge(plan.ids, plan.scope));
    if (win.isOpen()) focusAt(0);
  }

  // Un bouton d'un événement, grisé (jamais masqué) quand la personne lit seulement son agenda.
  const chip = (item, key, label, tip, onClick) => h('button', { type: 'button', class: 'gf-btn gf-btn-sm app-chip', dataset: { trash: key }, 'aria-disabled': item.problem ? 'true' : undefined,
    title: item.problem ? t(item.problem) : tip, on: { click: onClick } }, label);
  function itemRow(item, language, zone, withAgenda) {
    const title = titleOf(item);
    const when = item.line ? eventWhen(item.line, language, { allDay: t('card.allDay'), noDate: t('card.noDate') }) : '';
    const deleted = t('trash.deletedOn', { date: deletedLabel(item.deletedAt, language, zone) });
    // Qui l'y a mis, pour l'administration de l'agenda seule (app/provenance/) : le nom, l'adresse en infobulle.
    const by = item.by ? t('provenance.deletedBy', { who: item.by.name }) : '';
    const agenda = withAgenda && item.agenda ? t('trash.inAgenda', { name: item.agenda.name }) : '';
    const row = h('li', { class: 'trash-item', tabindex: '0', dataset: { id: String(item.id) }, 'aria-label': [title, agenda, when, deleted, by].filter(Boolean).join(' · '),
      on: { keydown: event => onKey(event, item, row) } },
    h('span', { class: 'trash-text' }, h('strong', { class: 'trash-title' }, title), agenda ? h('small', { class: 'trash-agenda' }, agenda) : null,
      h('small', { class: 'trash-when' }, [when, deleted].filter(Boolean).join(' · ')), by ? h('small', { class: 'trash-by', title: item.by.email ?? undefined }, by) : null),
    h('span', { class: 'app-chips' },
      chip(item, 'restore', t('trash.restore'), t('trash.restoreTip', { title }), () => restore(item)),
      chip(item, 'purge', t('trash.purge'), t('trash.purgeTip', { title }), () => purge(item))));
    return row;
  }

  // Les touches d'un événement de la liste ; sur un de ses boutons, Entrée et l'espace restent au bouton.
  function onKey(event, item, row) {
    const gesture = trashKey(event);
    if (!gesture || (event.target !== row && ['restore', 'purge'].includes(gesture))) return;
    event.preventDefault();
    const rows = [...list.children];
    const at = rows.indexOf(row);
    if (gesture === 'restore') restore(item);
    else if (gesture === 'purge') purge(item);
    else focusAt({ next: at + 1, prev: at - 1, first: 0, last: rows.length - 1 }[gesture]);
  }
  const focusAt = index => { const rows = [...list.children]; rows[Math.max(0, Math.min(index, rows.length - 1))]?.focus(); };

  // La liste que le filtre garde, le nombre montré quand il resserre, et « Vider » qui suit.
  function show(current = info()) {
    const filter = filters.current();
    const inAgenda = current.items.filter(item => filter.agenda === 'all' || item.agenda?.id === Number(filter.agenda));
    shown = filterItems(current.items, filter, clock());
    list.setAttribute('aria-label', t('trash.list'));
    list.replaceChildren(...shown.map(item => itemRow(item, I18n.language, current.zone, filter.agenda === 'all' && current.byAgenda)));
    const narrowed = isNarrowed(filter);
    const clear = h('button', { type: 'button', class: 'gf-btn gf-btn-sm app-chip trash-clear', on: { click: () => filters.clear(info()) } }, t('trash.clear'));
    status.replaceChildren(...(narrowed ? [t('trash.count', { n: shown.length, total: inAgenda.length }), ...(shown.length ? [' ', clear] : [])] : []));
    status.hidden = !narrowed;
    const agendaName = current.items.find(item => item.agenda?.id === Number(filter.agenda))?.agenda?.name ?? current.agenda ?? '';
    const none = !current.items.length ? { name: 'trash', title: t('trash.empty'), text: t('trash.empty.text') }
      : narrowed ? { name: 'search', title: t('trash.noMatch'), text: t('trash.noMatch.text'), action: clear } : { name: 'trash', title: t('trash.agendaEmpty', { name: agendaName }) };
    place.replaceChildren(shown.length ? list : emptyScreen({ ...none, className: 'trash-none' }));
    const plan = emptyPlan(current);
    emptyButton.textContent = plan.label;
    emptyButton.setAttribute('aria-disabled', plan.problem ? 'true' : 'false');
    emptyButton.title = plan.problem ? t(plan.problem) : '';
  }

  function fill({ reset = false } = {}) {
    const current = info();
    const intros = current.byAgenda ? ['trash.introAgendas', 'trash.introNoneAgendas'] : ['trash.intro', 'trash.introNone'];
    win.setTexts({ title: t('trash.title'), sub: t('trash.sub'), help: t(intros[current.known ? 0 : 1], { table: current.table, column: current.column }), close: t('app.close') });
    cancel.textContent = t('app.close');
    if (reset) filters.reset(current); else filters.update(current);
    show(current);
  }

  return {
    open() { explain(''); fill({ reset: true }); win.show(() => list.firstElementChild ?? filters.element.querySelector('input') ?? cancel); },
    // La source a changé (un geste, une écriture ailleurs) : la liste suit, le filtre et le clavier restent.
    refresh() {
      if (!win.isOpen()) return;
      const at = [...list.children].indexOf(document.activeElement);
      fill();
      if (at >= 0) focusAt(at);
    },
    retranslate() { if (win.isOpen()) fill(); },
    isOpen: () => win.isOpen(),
  };
}
