// La fenêtre « Corbeille » (roue › Corbeille…, comme Google Agenda) : les événements mis à la corbeille, le dernier d'abord, chacun avec sa date, le jour de sa suppression,
// « Restaurer » et « Supprimer définitivement… » ; en bas, « Vider la corbeille… » et « Fermer ». Au clavier, comme la corbeille de GFS : ↑ ↓ Début Fin pour aller d'un
// événement à l'autre, Entrée restaure, Suppr (ou Retour arrière) supprime définitivement, après confirmation. Supprimer définitivement demande toujours confirmation
// (fenêtre du kit, jamais `confirm()`) ; Annuler sous le calendrier remet la ligne. La fenêtre n'écrit rien elle-même : l'hôte le fait (`onRestore`, `onPurge`).
import { h } from '../../kit/js/dom.js';
import { Dialogs } from '../../kit/js/dialogs.js';
import { ModalBase } from '../../kit/js/modal-base.js';
import { eventWhen } from '../bubble/when.js';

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

// info() : { table, column (le nom de la colonne, ou celui qu'elle prendra), known (la colonne existe), items: [{ id, line, deletedAt, by }] (trash-model.js), agenda (son nom, ou null), zone } ;
// onRestore(id) et onPurge(ids | null) : des promesses (null : toute la corbeille). confirm : la fenêtre de confirmation (celle du kit ; remplaçable dans les essais).
export function createTrashWindow({ I18n, info, onRestore, onPurge, confirm = options => Dialogs.confirm(options) }) {
  const t = (key, vars) => I18n.t(key, vars);
  const win = ModalBase.create({ id: 'app-trash-window', titleId: 'app-trash-title', size: 'lg' });
  const { first: emptyButton, cancel, ok } = win.addButtons('app-trash-empty');
  ok.remove(); // « Vider la corbeille… » à gauche, « Fermer » à droite : pas de bouton principal
  const list = h('ul', { class: 'trash-list', role: 'list' });
  let busy = false;
  cancel.addEventListener('click', () => win.hide());
  emptyButton.addEventListener('click', () => { if (emptyButton.getAttribute('aria-disabled') !== 'true') purge(null); });

  const titleOf = item => item.line?.titre || t('card.untitled');
  const run = async gesture => {
    if (busy) return;
    busy = true;
    try { await gesture(); } catch (error) { /* l'hôte a dit pourquoi */ } finally { busy = false; }
  };
  async function purge(item) {
    const { table, items } = info();
    const n = item ? 1 : items.length;
    if (!n) return;
    const options = item
      ? { title: t('trash.purge.title', { title: titleOf(item) }), message: t('trash.purge.text', { table }), confirmLabel: t('trash.purge.confirm'), cancelLabel: t('app.cancel'), danger: true }
      : { title: t('trash.emptyAll.title'), message: t('trash.emptyAll.text', { n, table }), confirmLabel: t('trash.emptyAll.confirm'), cancelLabel: t('app.cancel'), danger: true };
    if (await confirm(options)) await run(() => onPurge(item ? [item.id] : null));
    if (win.isOpen()) focusAt(0);
  }
  const restore = item => run(() => onRestore(item.id));

  function itemRow(item, language, zone) {
    const title = titleOf(item);
    const when = item.line ? eventWhen(item.line, language, { allDay: t('card.allDay'), noDate: t('card.noDate') }) : '';
    const deleted = t('trash.deletedOn', { date: deletedLabel(item.deletedAt, language, zone) });
    // Qui l'y a mis, pour l'administration de l'agenda seule (app/provenance/) : le nom, l'adresse en infobulle.
    const by = item.by ? t('provenance.deletedBy', { who: item.by.name }) : '';
    const row = h('li', { class: 'trash-item', tabindex: '0', dataset: { id: String(item.id) }, 'aria-label': [title, when, deleted, by].filter(Boolean).join(' · '),
      on: { keydown: event => onKey(event, item, row) } },
    h('span', { class: 'trash-text' }, h('strong', { class: 'trash-title' }, title), h('small', { class: 'trash-when' }, [when, deleted].filter(Boolean).join(' · ')),
      by ? h('small', { class: 'trash-by', title: item.by.email ?? undefined }, by) : null),
    h('span', { class: 'app-chips' },
      h('button', { type: 'button', class: 'app-chip', dataset: { trash: 'restore' }, title: t('trash.restoreTip', { title }), on: { click: () => restore(item) } }, t('trash.restore')),
      h('button', { type: 'button', class: 'app-chip', dataset: { trash: 'purge' }, title: t('trash.purgeTip', { title }), on: { click: () => purge(item) } }, t('trash.purge'))));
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

  function fill() {
    const { table, column, items, agenda, zone, known } = info();
    const language = I18n.language;
    win.title.textContent = t('trash.title');
    cancel.textContent = t('app.close');
    emptyButton.textContent = t('trash.emptyAll');
    emptyButton.setAttribute('aria-disabled', items.length ? 'false' : 'true');
    emptyButton.title = items.length ? '' : t('trash.empty');
    list.setAttribute('aria-label', t('trash.list'));
    list.replaceChildren(...items.map(item => itemRow(item, language, zone)));
    const intro = h('p', { class: 'attr-intro' }, t(known ? 'trash.intro' : 'trash.introNone', { table, column }));
    const scope = agenda ? h('p', { class: 'attr-note' }, t('trash.agendaHint', { name: agenda })) : null;
    win.body.replaceChildren(...[intro, scope].filter(Boolean), items.length ? list : h('p', { class: 'attr-note trash-none' }, t('trash.empty')));
  }

  return {
    open() { fill(); win.show(() => list.firstElementChild ?? cancel); },
    // La source a changé (un geste, une écriture ailleurs) : la liste suit, le clavier reste à la même place.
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
