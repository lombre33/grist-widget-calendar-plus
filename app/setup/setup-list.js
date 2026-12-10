// La liste de gauche de « Colonnes et attributs » (maquette A+ choisie par Antoine le 04/12/2026) : les champs de base (Titre, Début…), puis les attributs dans l'ordre de la fiche,
// chacun avec ses marques (nouveau, type, filtre, réservé) et sa place dans la fiche ; « Nouvel attribut » au bout. Un clic ouvre son réglage au milieu ; glisser une ligne change
// son rang, ou la pose sur une place de la fiche, à droite ; au clavier, Alt + flèche haut ou bas change le rang. Sans état : setup-window.js redessine à chaque geste.
import { h } from '../../kit/js/dom.js';
import { placeOf } from '../grist/presentation.js';
import { choiceOf } from '../rights/visibility.js';

const ROLE_ICONS = { title: 'text', start: 'date', end: 'date', place: 'place', person: 'person', description: 'text' };
const iconOf = name => h('span', { class: `setup-li-icon attr-icon-${name}`, 'aria-hidden': 'true' }, h('span', { class: 'attr-card-icon' }));
const mark = (cls, title) => h('span', { class: `setup-mark ${cls}`, title, 'aria-label': title, role: 'img' });

// Une ligne de rôle : son nom, la colonne qu'il lit (ou « à choisir »), « requis », et une alerte quand il ne va pas.
function roleRow(info, { t, selected, onPick }) {
  const sub = info.label ?? t('setup.unset');
  return h('button', { type: 'button', class: `setup-li${info.problem ? ' is-problem' : ''}`, 'aria-pressed': String(selected === info.key), dataset: { card: info.key, col: info.colId ?? '' },
    title: info.problem ? t(info.problem, { role: t(`col.role.${info.role}`) }) : t('setup.roleTip', { role: t(`col.role.${info.role}`), column: sub }), on: { click: () => onPick(info.key) } },
  iconOf(ROLE_ICONS[info.role] ?? 'text'), h('span', { class: 'setup-card-name' }, t(`col.role.${info.role}`)), info.required ? h('span', { class: 'setup-badge' }, t('setup.required')) : null,
  h('small', { class: 'setup-card-sub' }, sub));
}

// Une ligne d'attribut. `drag` : { start(clé), over(clé), drop(clé) } ; `onKey(clé, pas)` : Alt + flèche.
function attributeRow(info, { t, selected, typeId, presentation, visibility, filtered, onPick, drag, onKey }) {
  const id = info.colId ?? info.key;
  const isType = Boolean(info.colId) && info.colId === typeId;
  const place = placeOf(presentation, id, typeId);
  const hidden = choiceOf(visibility?.[id]) !== 'all';
  const row = h('button', { type: 'button', class: 'setup-li setup-li-attr', draggable: 'true', 'aria-pressed': String(selected === info.key), dataset: { card: info.key, col: info.colId ?? '', place, ...(isType ? { type: 'true' } : {}) },
    title: t('setup.attrTip', { kind: t(`attr.tpl.${info.kind}`), place: t(`setup.place.${place}`) }), on: { click: () => onPick(info.key) } },
  h('span', { class: 'setup-grip', 'aria-hidden': 'true' }), iconOf(info.kind === 'ref' ? 'one' : info.kind), h('span', { class: 'setup-card-name' }, info.label || '…'),
  info.isNew ? h('span', { class: 'setup-badge is-new' }, t('setup.newBadge')) : null,
  isType ? h('span', { class: 'setup-badge' }, t('setup.typeBadge')) : null,
  filtered ? mark('setup-mark-filter', t('setup.markFilter')) : null,
  hidden ? mark('setup-mark-hidden', t('setup.markHidden')) : null,
  h('small', { class: 'setup-card-sub setup-li-place' }, t(`setup.place.${place}`)));
  row.addEventListener('dragstart', event => { event.dataTransfer?.setData('text/plain', info.key); drag.start(info.key); });
  row.addEventListener('dragover', event => { event.preventDefault(); row.classList.add('is-target'); });
  row.addEventListener('dragleave', () => row.classList.remove('is-target'));
  row.addEventListener('drop', event => { event.preventDefault(); row.classList.remove('is-target'); drag.drop(info.key, event.dataTransfer?.getData('text/plain')); });
  row.addEventListener('keydown', event => {
    if (!event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;
    event.preventDefault();
    onKey(info.key, event.key === 'ArrowUp' ? -1 : 1);
  });
  return row;
}

// roles, attributes : les cartes (setup-model.js) ; filteredOf(carte) : vrai quand l'attribut est un filtre de la colonne de gauche ; drag, onKey : comme ci-dessus.
export function listBlock({ t, roles, attributes, selected, typeId, presentation, visibility, filteredOf, onPick, drag, onKey }) {
  return h('nav', { class: 'setup-list', 'aria-label': t('setup.listLabel') },
    h('h3', { class: 'setup-heading' }, t('setup.essentials')),
    h('div', { class: 'setup-li-group', role: 'group', 'aria-label': t('setup.essentials') }, roles.map(info => roleRow(info, { t, selected, onPick }))),
    h('h3', { class: 'setup-heading' }, t('setup.attributesCount', { n: attributes.length })),
    h('div', { class: 'setup-li-group setup-grid', role: 'group', 'aria-label': t('setup.attributes') },
      attributes.map(info => attributeRow(info, { t, selected, typeId, presentation, visibility, filtered: filteredOf(info), onPick, drag, onKey }))),
    h('button', { type: 'button', class: 'setup-li setup-li-new', 'aria-pressed': String(selected === 'new'), dataset: { card: 'new' }, on: { click: () => onPick('new') } },
      iconOf('plus'), h('span', { class: 'setup-card-name' }, t('setup.new'))),
    h('p', { class: 'attr-note setup-list-hint' }, t('setup.listHint')));
}
