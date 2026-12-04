// Une bulle près de ce qu'on vient de toucher (maquette v4.1 : la fiche d'un événement, la bulle de création) : à droite de l'ancre, sinon à gauche, sinon centrée sur elle ; jamais
// sous la barre ni hors du cadre. Une bulle à la fois ; Échap ou un clic à côté la ferme, et le clavier revient à l'ancre quand elle est encore là. Au-dessus des autres couches
// (Layers du kit).
import { h } from '../../kit/js/dom.js';
import { Layers } from '../../kit/js/layers.js';
import { NO_INSET, insetOf } from '../gutters.js';

const GAP = 8;
const MARGIN = 8;
let current = null;

// anchor et frame : des rectangles ({ left, top, right, bottom, width, height }) ; minTop : le haut permis dans le cadre (sous la barre) ; inset : la gouttière de la barre de GFS (app/gutters.js),
// que la bulle ne franchit pas. Rend { left, top } dans le cadre.
// Une ancre presque aussi large que la bulle (une journée entière, une case du Mois) se réduit au point touché (`point`, son centre sans lui).
export function placeBubble({ anchor, frame, width, height, minTop = MARGIN, point = null, inset = NO_INSET }) {
  const wide = anchor.width > width * 0.9;
  const cx = point?.x ?? anchor.left + anchor.width / 2;
  const box = wide ? { left: cx - 6, right: cx + 6, top: point?.y ?? anchor.top } : anchor;
  const [near, far, floor] = [MARGIN + inset.left, frame.width - inset.right - MARGIN, frame.height - inset.bottom];
  let left = box.right + GAP - frame.left;
  if (left + width > far) left = box.left - frame.left - width - GAP;
  if (left < near) left = Math.max(near, Math.min(far - width, cx - frame.left - width / 2));
  let top = Math.max(minTop, Math.min(floor - height - MARGIN, box.top - frame.top));
  if (floor < height + minTop + MARGIN) top = MARGIN;
  return { left: Math.round(left), top: Math.round(Math.max(MARGIN + inset.top, top)) };
}

export const isBubbleOpen = () => Boolean(current);

export function closeBubble({ focusAnchor = false } = {}) {
  if (!current) return;
  const { element, anchor, cleanup, onClose } = current;
  current = null;
  cleanup();
  element.remove();
  if (focusAnchor && anchor?.isConnected) anchor.focus?.();
  onClose?.();
}

// La bulle elle-même : `content` (des éléments) dans un dialogue ancré. host : le cadre de l'app ; minTop : le bas de la barre, dans le cadre.
export function openBubble({ anchor, host, label, className, content, minTop = MARGIN, point = null, onClose = null, focus = null }) {
  closeBubble();
  const element = h('div', { class: `app-bubble ${className ?? ''}`, role: 'dialog', 'aria-label': label }, content);
  host.append(element);
  const frame = host.getBoundingClientRect();
  const inset = insetOf(host);
  const box = anchor?.isConnected ? anchor.getBoundingClientRect() : { left: frame.left + frame.width / 2, right: frame.left + frame.width / 2, top: frame.top + minTop, width: 0, height: 0 };
  const place = () => {
    const at = placeBubble({ anchor: box, frame, width: element.offsetWidth, height: element.offsetHeight, minTop, point, inset });
    element.style.setProperty('--bubble-left', `${at.left}px`);
    element.style.setProperty('--bubble-top', `${at.top}px`);
  };
  place();
  Layers.raise(element);
  // Une partie de la fiche qui s'ouvre (fold.js) la grandit : elle se replace pour rester dans le cadre.
  const resized = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { if (element.isConnected) place(); }) : null;
  resized?.observe(element);

  const onKey = event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeBubble({ focusAnchor: true }); } };
  const onPointer = event => { if (!element.contains(event.target) && !(anchor && anchor.contains?.(event.target))) closeBubble(); };
  element.addEventListener('keydown', onKey);
  document.addEventListener('pointerdown', onPointer, true);
  current = { element, anchor, onClose, cleanup: () => { document.removeEventListener('pointerdown', onPointer, true); resized?.disconnect(); } };
  (focus ?? element.querySelector('input, button:not([aria-disabled="true"])'))?.focus();
  return { element, close: closeBubble };
}
