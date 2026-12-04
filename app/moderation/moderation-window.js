// La fenêtre « À modérer » (maquette « Agenda PUI » du 03/12) : les événements proposés de l'agenda ouvert, le plus proche d'abord, chacun avec sa date, son lieu, et « Voir »,
// « Publier », « Refuser ». La fenêtre n'écrit rien elle-même : l'hôte le fait (`onDecide`), et chaque décision entre dans la pile Annuler / Rétablir.
import { h } from '../../kit/js/dom.js';
import { ModalBase } from '../../kit/js/modal-base.js';
import { eventWhen } from '../bubble/when.js';
import { reasonLine } from '../reason.js';

// info() : { name (l'agenda), column (la colonne du statut), published, refused (ses valeurs), items: [ligne du module] } ; onDecide(id, 'published' | 'refused') et onView(id) :
// des promesses ; problem() : la raison de griser « Publier » et « Refuser » (la modération est à l'administration de l'agenda, app/rights/), ou null. « Voir » reste à tous.
export function createModerationWindow({ I18n, info, onDecide, onView, problem = () => null }) {
  const t = (key, vars) => I18n.t(key, vars);
  const win = ModalBase.create({ id: 'app-moderation-window', titleId: 'app-moderation-title', size: 'lg' });
  const { cancel, ok } = win.addButtons();
  ok.remove(); // une liste de décisions : pas de bouton principal, « Fermer » seul
  cancel.addEventListener('click', () => win.hide());
  const list = h('ul', { class: 'trash-list', role: 'list' });
  const { element: why, show: explain } = reasonLine('attr-note app-ui-why');
  let busy = false;
  const run = async gesture => {
    if (busy) return;
    busy = true;
    try { await gesture(); } catch (error) { /* l'hôte a dit pourquoi */ } finally { busy = false; }
  };

  function itemRow(item, current) {
    const title = item.titre || t('card.untitled');
    const when = eventWhen(item, I18n.language, { allDay: t('card.allDay'), noDate: t('card.noDate') });
    // Grisée (jamais masquée) : le clic dit pourquoi, sous l'introduction.
    const refused = problem();
    const chip = (key, tip, run, guarded = false) => h('button', { type: 'button', class: 'app-chip', dataset: { moderate: key }, 'aria-disabled': guarded && refused ? 'true' : undefined,
      title: guarded && refused ? t(refused) : tip, on: { click: guarded && refused ? () => explain(t(refused)) : run } }, t(`mod.${key}`));
    return h('li', { class: 'trash-item', dataset: { id: String(item.id) }, 'aria-label': `${title} · ${when}` },
      h('span', { class: 'trash-text' }, h('strong', { class: 'trash-title' }, title), h('small', { class: 'trash-when' }, [when, item.lieu].filter(Boolean).join(' · '))),
      h('span', { class: 'app-chips' },
        chip('view', t('mod.viewTip', { title }), () => { win.hide(); onView(item.id); }),
        chip('publish', t('mod.publishTip', { title, value: current.published }), () => run(() => onDecide(item.id, 'published')), true),
        chip('refuse', t('mod.refuseTip', { title, value: current.refused }), () => run(() => onDecide(item.id, 'refused')), true)));
  }

  function fill() {
    const current = info();
    win.title.textContent = t('mod.title');
    cancel.textContent = t('app.close');
    list.setAttribute('aria-label', t('mod.list'));
    list.replaceChildren(...current.items.map(item => itemRow(item, current)));
    const intro = h('p', { class: 'attr-intro' }, t('mod.intro', { name: current.name, column: current.column }));
    win.body.replaceChildren(intro, why, current.items.length ? list : h('p', { class: 'attr-note trash-none' }, t('mod.empty')));
  }

  return {
    open() { fill(); win.show(() => list.querySelector('button') ?? cancel); },
    // La source a changé (une décision, une écriture ailleurs) : la liste suit, le clavier reste sur la même ligne quand elle est encore là.
    refresh() {
      if (!win.isOpen()) return;
      const at = [...list.children].indexOf(document.activeElement?.closest?.('li'));
      fill();
      if (at >= 0) (list.children[Math.min(at, list.children.length - 1)]?.querySelector('[data-moderate="publish"]') ?? cancel).focus();
    },
    retranslate() { if (win.isOpen()) fill(); },
    isOpen: () => win.isOpen(),
  };
}
