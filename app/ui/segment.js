// Des onglets en pastilles groupées, le segment commun des fenêtres (refonte du 04/12/2026) : un choix parmi quelques-uns, au clavier comme à la souris.
// `items` : [{ id, label }] ; `current` : l'identifiant choisi ; onPick(id). Chaque pastille porte data-seg, et aria-checked dans un groupe de boutons radio.
import { h } from '../../kit/js/dom.js';

export function segment({ label, items, current, onPick, cls = '' }) {
  return h('div', { class: `app-seg ${cls}`.trim(), role: 'radiogroup', 'aria-label': label }, items.map(item => h('button', {
    type: 'button', role: 'radio', class: 'app-seg-item', 'aria-checked': String(item.id === current), dataset: { seg: item.id }, on: { click: () => onPick(item.id) },
  }, item.label)));
}
