// Le volet de gauche dans la page : le bouton ☰ en haut à gauche, et deux façons d'ouvrir le volet selon la largeur du cadre (docs/plan.md, section 8, lot A).
// À 900 px et plus, le volet pousse le calendrier, et son état (ouvert ou fermé) reste dans le navigateur de la personne (`cal_side`, par le stockage du kit).
// Sous 900 px (le panneau de 700 × 400 de Grist), il passe par-dessus le calendrier, commence fermé à chaque visite, et se referme au choix d'un jour, à Échap ou d'un clic à côté.
import { h } from '../../kit/js/dom.js';

export const SIDE_KEY = 'cal_side';
export const WIDE_PX = 900;

// Ouvert au départ ? Large : sauf si la personne l'a fermé ; étroit : jamais.
export const openAtStart = (stored, wide) => (wide ? stored !== 'closed' : false);

function readStored(storage) {
  try { return storage.get(SIDE_KEY) ?? null; } catch (error) { return null; }
}

function writeStored(storage, open) {
  try { storage.set(SIDE_KEY, open ? 'open' : 'closed'); } catch (error) { /* le navigateur refuse : le choix vaut pour cette visite */ }
}

export function mountSide({ app, panel, I18n, storage, media = globalThis.matchMedia?.(`(min-width: ${WIDE_PX}px)`) }) {
  let wide = media ? media.matches : true;
  let open = openAtStart(readStored(storage), wide);
  const toggle = h('button', { type: 'button', id: 'app-side-toggle', class: 'gf-btn gf-btn-quiet', 'aria-controls': 'side', on: { click: () => set(!open, { gesture: true }) } });
  app.prepend(panel.element);
  app.append(toggle);

  function apply() {
    app.dataset.side = open ? 'open' : 'closed';
    app.dataset.sideMode = wide ? 'push' : 'over';
    panel.element.hidden = !open;
    const label = I18n.t(open ? 'side.close' : 'side.open');
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
  }

  function set(next, { gesture = false, focusToggle = false } = {}) {
    open = next;
    if (gesture && wide) writeStored(storage, open);
    apply();
    if (focusToggle) toggle.focus();
  }

  const overOpen = () => !wide && open;
  media?.addEventListener?.('change', event => { wide = event.matches; open = openAtStart(readStored(storage), wide); apply(); });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && overOpen() && panel.element.contains(document.activeElement)) set(false, { focusToggle: true });
  });
  document.addEventListener('pointerdown', event => {
    if (overOpen() && !panel.element.contains(event.target) && !toggle.contains(event.target)) set(false);
  });
  apply();

  return {
    toggle,
    get open() { return open; },
    // Un jour choisi dans le mini-mois : par-dessus le calendrier, le volet laisse voir le résultat.
    afterGoTo() { if (overOpen()) set(false); },
    retranslate: apply,
  };
}
