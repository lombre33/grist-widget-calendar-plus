// Un petit menu flottant de l'app (la roue des Réglages, une rubrique du volet) : ancré sous son bouton, au-dessus des autres couches (Layers du kit), fermé à Échap (le clavier revient
// au bouton), d'un clic à côté, à Tab ou au choix d'une ligne. Les flèches vont d'une ligne à l'autre. Une ligne indisponible reste visible et atteignable, grisée : la choisir montre
// sa raison au pied du menu (charte : grisé jamais masqué, raison en infobulle et après un clic). Un seul menu ouvert à la fois.
// items : { label, sub, key, current, disabled, reason, onPick } · { radios: { label, value, options: [{ value, label, title }], disabled, reason, onPick } }
//   · { content: élément } (un contenu tout fait : la palette de couleurs du kit) · { check: { label, sub, on, disabled, reason, onPick } } (la case suit, le menu reste ouvert)
//   · { separator: true } · { note } (un lien d'une note est une ligne du menu : role="menuitem")
import { h } from '../kit/js/dom.js';
import { Layers } from '../kit/js/layers.js';
import { reasonLine } from './reason.js';
import { NO_INSET, insetOf } from './gutters.js';

const GAP = 4;
const MARGIN = 8;
// Sous son bouton tant qu'il reste au moins cette place : un menu plus long y défile (la roue dans le panneau de 700 × 400) au lieu de remonter sur le bouton.
const MIN_BELOW = 200;
let current = null;

export function closeMenu({ focusAnchor = false } = {}) {
  if (!current) return;
  const { element, anchor, cleanup } = current;
  current = null;
  cleanup();
  element.remove();
  anchor?.setAttribute('aria-expanded', 'false');
  if (focusAnchor) anchor?.focus();
}

export const isMenuOpen = () => Boolean(current);

function actionRow(item, showReason) {
  const text = h('span', { class: 'app-menu-text' }, h('span', { class: 'app-menu-label' }, item.label), item.sub ? h('small', { class: 'app-menu-sub' }, item.sub) : null);
  return h('button', {
    type: 'button', class: `app-menu-item${item.key ? ' app-menu-keyed' : ''}`, role: 'menuitem', 'aria-disabled': item.disabled ? 'true' : undefined, 'aria-current': item.current ? 'true' : undefined,
    'aria-keyshortcuts': item.key || undefined, title: item.disabled ? item.reason : item.title, dataset: { id: item.id ?? '' },
    on: { click: () => { if (item.disabled) { showReason(item.reason); return; } closeMenu({ focusAnchor: true }); item.onPick?.(); } },
  }, text, item.key ? h('kbd', { class: 'app-menu-key' }, item.key) : null);
}

// Une case à cocher (les choix d'affichage) : elle suit le clic, le menu reste ouvert.
function checkRow({ label, sub, on, disabled, reason, onPick, id }, showReason) {
  const row = h('button', {
    type: 'button', class: 'app-menu-check', role: 'menuitemcheckbox', 'aria-checked': String(Boolean(on)), 'aria-disabled': disabled ? 'true' : undefined, title: disabled ? reason : undefined, dataset: { id: id ?? '' },
    on: { click: () => {
      if (disabled) { showReason(reason); return; }
      row.setAttribute('aria-checked', String(row.getAttribute('aria-checked') !== 'true'));
      onPick();
    } },
  }, h('span', { class: 'app-menu-box', 'aria-hidden': 'true' }), h('span', { class: 'app-menu-text' }, h('span', { class: 'app-menu-label' }, label), sub ? h('small', { class: 'app-menu-sub' }, sub) : null));
  return row;
}

// Un choix parmi quelques-uns (la langue, le thème) : le menu reste ouvert, la case cochée suit.
function radiosRow({ label, value, options, disabled, reason, onPick }, showReason) {
  const pick = (event, option) => {
    if (disabled) { showReason(reason); return; }
    for (const item of buttons) item.setAttribute('aria-checked', String(item === event.currentTarget));
    onPick(option.value);
  };
  const buttons = options.map(option => h('button', {
    type: 'button', class: 'app-seg-item app-menu-radio', role: 'menuitemradio', 'aria-checked': String(option.value === value), 'aria-disabled': disabled ? 'true' : undefined, title: disabled ? reason : option.title,
    on: { click: event => pick(event, option) },
  }, option.label));
  return h('div', { class: 'app-menu-group', role: 'group', 'aria-label': label },
    h('span', { class: 'app-menu-group-label' }, label), h('span', { class: 'app-menu-seg' }, buttons), disabled && reason ? h('small', { class: 'app-menu-sub app-menu-why' }, reason) : null);
}

function row(item, showReason) {
  if (item.content) return item.content;
  if (item.separator) return h('div', { class: 'app-menu-sep', role: 'separator' });
  if (item.note) return h('div', { class: 'app-menu-note' }, item.note);
  if (item.radios) return radiosRow(item.radios, showReason);
  if (item.check) return checkRow(item.check, showReason);
  return actionRow(item, showReason);
}

// Où poser un menu : sous le bouton, calé à gauche (ou à droite, `align: 'end'`), remonté s'il dépasse le bas du cadre. `inset` : la gouttière de la barre de GFS, que le menu ne franchit
// pas ; il défile avant elle. Le plafond vaut toujours la place sous le haut du menu : une raison qui s'ajoute plus tard (une ligne grisée cliquée) fait défiler le menu au lieu de le
// pousser hors du cadre (mesuré à 700 × 400 avec la roue de la 0.60.0, assez courte pour s'ouvrir sans défiler).
export function menuSpot({ frame, box, width, height, align = 'start', inset = NO_INSET }) {
  const floor = frame.height - inset.bottom;
  const under = box.bottom - frame.top + GAP;
  const below = floor - under - MARGIN;
  const scrolls = height > below && below >= MIN_BELOW;
  const top = scrolls ? under : Math.max(inset.top + MARGIN, Math.min(under, floor - height - MARGIN));
  const side = align === 'end'
    ? { right: Math.round(Math.max(MARGIN + inset.right, frame.right - box.right)) }
    : { left: Math.round(Math.max(MARGIN + inset.left, Math.min(box.left - frame.left, frame.width - inset.right - width - MARGIN))) };
  return { top: Math.round(top), max: Math.round(scrolls ? below : floor - top - MARGIN), ...side };
}

function place(element, anchor, host, align) {
  const spot = menuSpot({ frame: host.getBoundingClientRect(), box: anchor.getBoundingClientRect(), width: element.offsetWidth, height: element.offsetHeight, align, inset: insetOf(host) });
  element.style.setProperty('--menu-max', `${spot.max}px`);
  element.style.setProperty('--menu-top', `${spot.top}px`);
  if (align === 'end') element.style.setProperty('--menu-right', `${spot.right}px`);
  else element.style.setProperty('--menu-left', `${spot.left}px`);
}

function moveFocus(element, step) {
  const list = [...element.querySelectorAll('[role^="menuitem"]')];
  if (!list.length) return;
  const at = list.indexOf(document.activeElement);
  list[(at + step + list.length) % list.length].focus();
}

export function openMenu({ anchor, items, label, id, align = 'start', host = document.getElementById('app') ?? document.body }) {
  closeMenu();
  const { element: reason, show: showReason } = reasonLine('app-menu-reason');
  // Le menu (role="menu") ne porte que des lignes, des groupes et des séparateurs ; la raison d'une ligne grisée (role="status") se lit sous lui, dans la même boîte (axe-core,
  // aria-required-children).
  const list = h('div', { class: 'app-menu-list', role: 'menu', 'aria-label': label, id }, items.filter(Boolean).map(item => row(item, showReason)));
  const element = h('div', { class: 'app-menu', dataset: { menu: id ?? '' } }, list, reason);
  host.append(element);
  place(element, anchor, host, align);
  Layers.raise(element);
  anchor.setAttribute('aria-expanded', 'true');

  const onKey = event => {
    if (event.defaultPrevented) return; // une palette de couleurs a déjà pris la flèche
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeMenu({ focusAnchor: true }); } else if (event.key === 'ArrowDown') { event.preventDefault(); moveFocus(element, 1); } else if (event.key === 'ArrowUp') { event.preventDefault(); moveFocus(element, -1); } else if (event.key === 'Tab') closeMenu();
  };
  const onPointer = event => { if (!element.contains(event.target) && !anchor.contains(event.target)) closeMenu(); };
  element.addEventListener('keydown', onKey);
  document.addEventListener('pointerdown', onPointer, true);
  current = { element, anchor, cleanup: () => document.removeEventListener('pointerdown', onPointer, true) };
  (element.querySelector('[role^="menuitem"][aria-current="true"]') ?? element.querySelector('[role^="menuitem"]:not([aria-disabled="true"])'))?.focus();
  return { element, close: closeMenu };
}
