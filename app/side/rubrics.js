// Les rubriques des attributs dans le volet : leurs cases, leur menu « … » (masquer pour soi, retirer pour la vue), la ligne des rubriques masquées, et « Ajouter un attribut ».
// Des morceaux de DOM sans état : panel.js les redessine.
import { h } from '../../kit/js/dom.js';
import { openMenu } from '../menu.js';
import { valuesOf } from './attributes.js';
import { togglePick } from './filters.js';
import { checkbox } from './views.js';

// Les cases d'une rubrique, et ce qu'il faut pour son titre (nombre de cases cochées, nombre de valeurs).
export function rubricRows({ column, data, filters, t, onFilters }) {
  const words = { yes: t('side.yes'), no: t('side.no'), blank: t('side.blank') };
  const picked = filters.picked[column.id] ?? [];
  const values = valuesOf(column, data.rows, { labels: data.labels.get(column.id), words, keep: picked });
  const rows = values.length
    ? values.map(v => checkbox({ label: v.label, on: picked.includes(v.key), swatch: v.fill, ink: v.text, focus: `${column.id}|${v.key}`, onClick: () => onFilters(togglePick(filters, column.id, v.key)) }))
    : [h('p', { class: 'side-empty' }, t('side.noValue'))];
  return { rows, badge: picked.length, count: values.length };
}

// Le bouton « … » d'une rubrique et son menu. onRemove : null hors de Grist (la ligne reste, grisée, avec sa raison).
const removeItem = ({ column, t, onRemove, problem }) => ({ id: 'remove', label: t('side.remove'), sub: t('side.removeSub', { col: column.label ?? column.id }), disabled: Boolean(problem),
  reason: problem ? t(problem) : '', onPick: () => onRemove(column) });

// onRemove(column) : « Retirer l'attribut », ou null hors de Grist ; removeProblem() : la raison de le griser (l'agenda se règle par son administration), ou null.
export function rubricMore({ column, t, onHide, onRemove, removeProblem = () => null }) {
  const name = t('side.more', { name: column.label });
  const button = h('button', { type: 'button', class: 'side-more', 'aria-label': name, title: name, 'aria-haspopup': 'menu', 'aria-expanded': 'false', dataset: { focus: `more:${column.id}` } },
    h('span', { class: 'side-icon side-icon-more', 'aria-hidden': 'true' }));
  button.addEventListener('click', () => openMenu({
    anchor: button, label: name, id: 'side-rubric-menu',
    items: [
      { id: 'hide', label: t('side.hide'), sub: t('side.hideSub'), onPick: () => onHide(column.id) },
      removeItem({ column, t, onRemove, problem: onRemove ? removeProblem() : 'menu.gristOnly' }),
    ],
  }));
  return button;
}

// « Vides pour l'instant : Catégorie » : les rubriques sans aucune valeur ne prennent pas de place, mais on sait qu'elles sont là (un attribut tout juste créé, par exemple).
export function emptyLine({ columns, t }) {
  if (!columns.length) return null;
  return h('p', { class: 'side-hint side-empty-rubrics' }, t('side.emptyRubrics', { names: columns.map(c => c.label).join(', ') }));
}

// « Masquées : Public, Membres · Tout afficher ».
export function hiddenLine({ columns, t, onShowAll }) {
  if (!columns.length) return null;
  return h('p', { class: 'side-hidden' }, h('span', null, t('side.hidden', { names: columns.map(c => c.label).join(', ') })),
    h('button', { type: 'button', class: 'side-link', dataset: { focus: 'show-all' }, on: { click: onShowAll } }, t('side.showAll')));
}

// « + Ajouter un attribut » : grisé avec sa raison quand on ne peut pas (hors de Grist, table pas encore choisie), la raison dite sous lui au clic.
export function addLine({ t, addAttribute }) {
  const problem = addAttribute ? addAttribute.problem() : 'menu.gristOnly';
  const why = h('p', { class: 'side-hint' });
  why.hidden = true;
  const button = h('button', {
    type: 'button', class: 'side-add', 'aria-disabled': problem ? 'true' : undefined, title: problem ? t(problem) : t('menu.addAttributeSub'), dataset: { focus: 'add-attribute' },
    on: { click: () => { if (problem) { why.textContent = t(problem); why.hidden = false; return; } addAttribute.open(); } },
  }, h('span', { class: 'side-icon side-icon-plus', 'aria-hidden': 'true' }), t('side.add'));
  return h('div', { class: 'side-add-line' }, button, why);
}
