// La fenêtre « Raccourcis clavier » (roue › Raccourcis clavier…, ou la touche « ? », comme Google Agenda) : les touches de Calendrier+ par groupe, lues dans la même table que les
// raccourcis eux-mêmes (shortcuts.js) : la fenêtre ne peut pas dire autre chose que ce que font les touches. Elle ne fait que montrer : « Fermer » seul.
import { h } from '../../kit/js/dom.js';
import { createFrame } from '../ui/frame.js';
import { shortcutList } from './shortcuts.js';

export const isMac = (nav = globalThis.navigator) => /Mac|iPhone|iPad/i.test(nav?.userAgentData?.platform ?? nav?.platform ?? '');

function keysCell(keys, t) {
  const parts = [];
  keys.filter(Boolean).forEach((key, i) => {
    if (i) parts.push(h('span', { class: 'keys-or' }, ` ${t('keys.or')} `));
    parts.push(h('kbd', { class: 'keys-key' }, key));
  });
  return h('td', { class: 'keys-keys' }, parts);
}

export function createKeysWindow({ I18n, mac = isMac() }) {
  const t = (key, vars) => I18n.t(key, vars);
  const win = createFrame({ id: 'app-keys-window', titleId: 'app-keys-title', size: 'lg' });
  const { cancel, ok } = win.addButtons();
  ok.remove();
  cancel.addEventListener('click', () => win.hide());

  function fill() {
    win.setTexts({ title: t('keys.title'), sub: t('keys.sub'), note: t('keys.note'), close: t('app.close') });
    cancel.textContent = t('app.close');
    const groups = shortcutList(I18n.language, { mac }).map(({ group, items }) => h('section', { class: 'keys-group', dataset: { group } },
      h('h3', { class: 'keys-group-title' }, t(`keys.group.${group}`)),
      h('table', { class: 'keys-table' }, h('tbody', null, items.map(item => h('tr', null, keysCell(item.keys, t), h('td', { class: 'keys-label' }, t(item.label))))))));
    win.body.replaceChildren(h('p', { class: 'attr-intro' }, t('keys.intro')), h('div', { class: 'keys-groups' }, groups));
  }

  return {
    open() { fill(); win.show(cancel); },
    retranslate() { if (win.isOpen()) fill(); },
    isOpen: () => win.isOpen(),
  };
}
