// L'aperçu de la fiche dans la fenêtre unique d'un agenda (idée d'Antoine du 03/12 : « en bas de cette fenêtre, un aperçu sur un événement des attributs, et on peut les faire
// glisser pour réagencer leur ordre sur la carte ») : le titre d'un vrai événement, puis une ligne par attribut avec sa valeur. Glisser une ligne la déplace ; au clavier,
// Alt + flèche haut ou bas fait de même (la souris n'est jamais seule). Sans état : onMove(clé, place) rend la main à la fenêtre, qui redessine.
import { h } from '../../kit/js/dom.js';

// La valeur d'un attribut sur la ligne d'exemple, en texte court (une liste : ses valeurs séparées par des virgules ; une Référence : son numéro faute de mieux ; rien : un tiret).
export function sampleValue(row, colId) {
  const cell = row?.[colId];
  if (cell === null || cell === undefined || cell === '' || cell === false) return '—';
  if (cell === true) return '✓';
  if (Array.isArray(cell)) return (cell[0] === 'L' ? cell.slice(1) : cell).join(', ') || '—';
  return String(cell);
}

// La ligne d'exemple : la première qui a un titre (et le plus d'attributs remplis), sinon aucune.
export function sampleRow(rows, titleId, colIds) {
  const filled = row => colIds.filter(id => sampleValue(row, id) !== '—').length;
  return [...(rows ?? [])].filter(row => titleId && row[titleId]).sort((a, b) => filled(b) - filled(a))[0] ?? null;
}

// cards : les cartes des attributs (setup-model.js, attributeCards), dans l'ordre de la fiche.
export function previewBlock({ t, cards, row, titleId, onMove }) {
  const title = row && titleId ? t('setup.previewSample', { title: String(row[titleId]) }) : t('setup.previewNone');
  if (!cards.length) return h('section', { class: 'setup-preview' }, h('p', { class: 'setup-preview-title' }, title), h('p', { class: 'attr-note' }, t('setup.previewEmpty')));
  let dragged = null;
  const list = h('ol', { class: 'setup-preview-list', 'aria-label': t('setup.preview') });
  cards.forEach((info, index) => {
    const item = h('li', { class: 'setup-preview-row', draggable: 'true', tabindex: '0', dataset: { key: info.key }, title: t('setup.previewHint') },
      h('span', { class: 'setup-grip', 'aria-hidden': 'true' }), h('span', { class: 'setup-preview-name' }, info.label || '…'),
      h('span', { class: 'setup-preview-value' }, info.isNew ? '—' : sampleValue(row, info.colId)));
    item.addEventListener('dragstart', event => { dragged = info.key; event.dataTransfer?.setData('text/plain', info.key); item.classList.add('is-dragged'); });
    item.addEventListener('dragend', () => item.classList.remove('is-dragged'));
    item.addEventListener('dragover', event => { event.preventDefault(); item.classList.add('is-target'); });
    item.addEventListener('dragleave', () => item.classList.remove('is-target'));
    item.addEventListener('drop', event => { event.preventDefault(); const key = dragged ?? event.dataTransfer?.getData('text/plain'); if (key && key !== info.key) onMove(key, index); });
    item.addEventListener('keydown', event => {
      if (!event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;
      event.preventDefault();
      const to = index + (event.key === 'ArrowUp' ? -1 : 1);
      if (to >= 0 && to < cards.length) onMove(info.key, to, true);
    });
    list.append(item);
  });
  return h('section', { class: 'setup-preview' }, h('p', { class: 'setup-preview-title' }, title), list, h('p', { class: 'attr-note' }, t('setup.previewHint')));
}
