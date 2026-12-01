// Un petit menu flottant de l'app (la roue des Réglages, une rubrique du volet) : ancré sous son bouton, au-dessus des autres couches (Layers du kit), fermé à Échap (le clavier revient
// au bouton), d'un clic à côté, à Tab ou au choix d'une ligne. Les flèches vont d'une ligne à l'autre. Une ligne indisponible reste visible et atteignable, grisée : la choisir montre
// sa raison au pied du menu (charte : grisé jamais masqué, raison en infobulle et après un clic). Un seul menu ouvert à la fois.
// items : { label, sub, disabled, reason, onPick } · { radios: { label, value, options: [{ value, label, title }], disabled, reason, onPick } } · { separator: true } · { note }
import { h } from '../kit/js/dom.js';
import { Layers } from '../kit/js/layers.js';

const GAP = 4;
const MARGIN = 8;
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
  return h('button', {
    type: 'button', class: 'app-menu-item', role: 'menuitem', 'aria-disabled': item.disabled ? 'true' : undefined, title: item.disabled ? item.reason : item.title, dataset: { id: item.id ?? '' },
    on: { click: () => { if (item.disabled) { showReason(item.reason); return; } closeMenu(); item.onPick?.(); } },
  }, h('span', { class: 'app-menu-label' }, item.label), item.sub ? h('small', { class: 'app-menu-sub' }, item.sub) : null);
}

// Un choix parmi quelques-uns (la langue, le thème) : le menu reste ouvert, la case cochée suit.
function radiosRow({ label, value, options, disabled, reason, onPick }, showReason) {
  const buttons = options.map(option => h('button', {
    type: 'button', class: 'app-menu-radio', role: 'menuitemradio', 'aria-checked': String(option.value === value), 'aria-disabled': disabled ? 'true' : undefined, title: disabled ? reason : option.title,
    on: { click: event => {
      if (disabled) { showReason(reason); return; }
      for (const b of buttons) b.setAttribute('aria-checked', String(b === event.currentTarget));
      onPick(option.value);
    } },
  }, option.label));
  return h('div', { class: 'app-menu-group', role: 'group', 'aria-label': label },
    h('span', { class: 'app-menu-group-label' }, label), h('span', { class: 'app-menu-seg' }, buttons), disabled && reason ? h('small', { class: 'app-menu-sub app-menu-why' }, reason) : null);
}

function row(item, showReason) {
  if (item.separator) return h('div', { class: 'app-menu-sep', role: 'separator' });
  if (item.note) return h('div', { class: 'app-menu-note' }, item.note);
  if (item.radios) return radiosRow(item.radios, showReason);
  return actionRow(item, showReason);
}

// Sous le bouton, calé à gauche (ou à droite, `align: 'end'`), remonté s'il dépasse le bas du cadre.
function place(element, anchor, host, align) {
  const frame = host.getBoundingClientRect();
  const box = anchor.getBoundingClientRect();
  const height = element.offsetHeight;
  const top = Math.max(MARGIN, Math.min(box.bottom - frame.top + GAP, frame.height - height - MARGIN));
  const vars = align === 'end'
    ? { '--menu-top': `${Math.round(top)}px`, '--menu-right': `${Math.round(Math.max(MARGIN, frame.right - box.right))}px` }
    : { '--menu-top': `${Math.round(top)}px`, '--menu-left': `${Math.round(Math.max(MARGIN, Math.min(box.left - frame.left, frame.width - element.offsetWidth - MARGIN)))}px` };
  for (const [name, v] of Object.entries(vars)) element.style.setProperty(name, v);
}

function moveFocus(element, step) {
  const list = [...element.querySelectorAll('[role^="menuitem"]')];
  if (!list.length) return;
  const at = list.indexOf(document.activeElement);
  list[(at + step + list.length) % list.length].focus();
}

export function openMenu({ anchor, items, label, id, align = 'start', host = document.getElementById('app') ?? document.body }) {
  closeMenu();
  const reasonLine = h('p', { class: 'app-menu-reason', role: 'status' });
  reasonLine.hidden = true;
  const showReason = text => { reasonLine.textContent = text ?? ''; reasonLine.hidden = !text; };
  const element = h('div', { class: 'app-menu', role: 'menu', 'aria-label': label, id }, items.filter(Boolean).map(item => row(item, showReason)), reasonLine);
  host.append(element);
  place(element, anchor, host, align);
  Layers.raise(element);
  anchor.setAttribute('aria-expanded', 'true');

  const onKey = event => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeMenu({ focusAnchor: true }); } else if (event.key === 'ArrowDown') { event.preventDefault(); moveFocus(element, 1); } else if (event.key === 'ArrowUp') { event.preventDefault(); moveFocus(element, -1); } else if (event.key === 'Tab') closeMenu();
  };
  const onPointer = event => { if (!element.contains(event.target) && !anchor.contains(event.target)) closeMenu(); };
  element.addEventListener('keydown', onKey);
  document.addEventListener('pointerdown', onPointer, true);
  current = { element, anchor, cleanup: () => document.removeEventListener('pointerdown', onPointer, true) };
  element.querySelector('[role^="menuitem"]:not([aria-disabled="true"])')?.focus();
  return { element, close: closeMenu };
}
