// La fenêtre « Simplifier l'affichage » (roue) : chaque élément qu'on peut masquer, rangé par endroit, avec deux cases : « Pour tous » (le réglage de la vue, au geste de qui peut
// modifier le document, avec Annuler) et « Pour moi » (le navigateur). Une case cochée = l'élément se voit. Le profil « agenda d'événements » coche d'un clic la maquette de
// l'agenda PUI. Une case indisponible reste visible, grisée, avec sa raison (charte).
import { h } from '../../kit/js/dom.js';
import { ModalBase } from '../../kit/js/modal-base.js';
import { reasonLine } from '../reason.js';
import { ELEMENTS, EVENTS_PROFILE, GROUPS, toggled } from './profile.js';

// La case d'une ligne ; `disabled` : grisée, le clic dit pourquoi.
function box({ on, label, disabled, reason, onToggle, focus, explain }) {
  return h('input', {
    type: 'checkbox', checked: on, 'aria-label': label, 'aria-disabled': disabled ? 'true' : undefined, title: disabled ? reason : undefined, dataset: { focus },
    on: { click: event => { if (disabled) { event.preventDefault(); explain(reason); return; } onToggle(); } },
  });
}

function rows({ t, profile, problem, setPage, explain }) {
  const forAll = profile.page();
  const mine = profile.mine();
  const hidden = profile.hidden();
  return GROUPS.flatMap(group => [
    h('tr', { class: 'app-ui-group' }, h('th', { scope: 'colgroup', colspan: '3' }, t(`ui.group.${group}`))),
    ...ELEMENTS.filter(element => element.group === group).map(({ key }) => {
      const label = t(`ui.el.${key}`);
      const all = box({ on: !forAll.includes(key), label: t('ui.forAllOf', { label }), disabled: Boolean(problem), reason: problem ? t(problem) : '', onToggle: () => setPage(toggled(forAll, key)),
        focus: `all:${key}`, explain });
      const me = box({ on: !hidden.has(key), label: t('ui.forMeOf', { label }), disabled: forAll.includes(key), reason: t('ui.hiddenForAll'), onToggle: () => profile.setMine(toggled(mine, key)),
        focus: `me:${key}`, explain });
      return h('tr', null, h('th', { scope: 'row' }, label), h('td', null, all), h('td', null, me));
    }),
  ]);
}

// profile : createUiProfile (apply.js) ; page : { problem() → clé | null, set(liste) → promesse (l'hôte écrit et entre le geste dans la pile), refusal(erreur) → clé }.
export function createUiWindow({ I18n, profile, page }) {
  const t = (key, vars) => I18n.t(key, vars);
  const win = ModalBase.create({ id: 'app-ui-window', titleId: 'app-ui-title', size: 'md' });
  const { cancel, ok } = win.addButtons();
  ok.remove(); // chaque case agit tout de suite : « Fermer » seul
  cancel.addEventListener('click', () => win.hide());
  const { element: why, show: explain } = reasonLine('attr-note app-ui-why');
  let busy = false;

  async function setPage(list) {
    const problem = page.problem();
    if (problem) { explain(t(problem)); return; }
    busy = true;
    fill();
    try {
      await page.set(list);
    } catch (error) {
      explain(t(page.refusal(error)));
    } finally {
      busy = false;
      fill();
    }
  }

  function fill() {
    const active = win.body.contains(document.activeElement) ? document.activeElement.dataset?.focus : null;
    const problem = busy ? 'ui.busy' : page.problem();
    win.title.textContent = t('ui.title');
    cancel.textContent = t('app.close');
    const action = (label, run, disabled, focus) => h('button', { type: 'button', class: 'app-link-button app-ui-action', 'aria-disabled': disabled ? 'true' : undefined, title: disabled ? t(disabled) : undefined,
      dataset: { focus }, on: { click: () => (disabled ? explain(t(disabled)) : run()) } }, label);
    const actions = h('div', { class: 'app-ui-actions' },
      action(t('ui.events'), () => setPage(EVENTS_PROFILE), problem, 'events'),
      // Rien à réafficher : grisé, avec sa raison (recette du 04/12 : le clic ne changeait rien à l'écran).
      action(t('ui.showAllForAll'), () => setPage([]), problem ?? (profile.page().length ? null : 'ui.nothingForAll'), 'all'),
      action(t('ui.showAllForMe'), () => profile.setMine([]), profile.mine().length ? null : 'ui.nothingForMe', 'mine'));
    const head = h('tr', null, h('th', { scope: 'col' }, t('ui.element')), h('th', { scope: 'col' }, t('ui.forAll')), h('th', { scope: 'col' }, t('ui.forMe')));
    const table = h('div', { class: 'app-ui-scroll' }, h('table', { class: 'app-ui-table' }, h('thead', null, head), h('tbody', null, rows({ t, profile, problem, setPage, explain }))));
    // La raison d'un clic grisé se dit sous les boutons, visible sans défiler (recette du 04/12).
    win.body.replaceChildren(h('p', { class: 'attr-intro' }, t('ui.intro')), actions, why, table);
    if (active) [...win.body.querySelectorAll('[data-focus]')].find(el => el.dataset.focus === active)?.focus();
  }

  profile.onChange(() => { if (win.isOpen()) fill(); });
  return {
    open() { fill(); win.show(); },
    retranslate() { if (win.isOpen()) fill(); },
  };
}
