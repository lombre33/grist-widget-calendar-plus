// L'avis sous le calendrier (Grist et démonstration) : un texte, et un bouton quand un geste règle la chose ou la défait (« Annuler »). Un avis passager (`flash`) prend la place de
// l'avis de l'état le temps de sa lecture, puis celui-ci revient.
import { h } from '../kit/js/dom.js';

const FLASH_MS = 6000;
const LONG_FLASH_MS = 15000;

// action : 'col.open' (la fenêtre des colonnes, par `openColumns`) ou { key, run }.
export function createNotice(main, t, openColumns = () => {}) {
  const text = h('span');
  let run = null;
  const button = h('button', { type: 'button', class: 'gf-btn gf-btn-sm app-notice-action', on: { click: () => run?.() } });
  const element = h('div', { class: 'app-notice', role: 'status' }, text, button);
  element.hidden = true;
  main.append(element);
  return {
    element,
    show(shown) {
      element.hidden = !shown;
      if (!shown) return;
      const action = typeof shown.action === 'string' ? { key: shown.action, run: openColumns } : shown.action;
      text.textContent = shown.text ?? t(shown.key, shown.vars ?? {});
      button.hidden = !action;
      run = action?.run ?? null;
      if (action) button.textContent = t(action.key);
    },
  };
}

// Les avis passagers : `flash(key, { vars, action, long })` ; `current` est l'avis à montrer tant qu'il dure ; `onChange` redessine.
export function createFlash(onChange, { timers = globalThis } = {}) {
  let current = null;
  let timer = null;
  return {
    get current() { return current; },
    flash(key, { vars, action, long = false, text } = {}) {
      current = { key, vars, action, text };
      timers.clearTimeout(timer);
      timer = timers.setTimeout(() => { current = null; onChange(); }, long ? LONG_FLASH_MS : FLASH_MS);
      onChange();
    },
    clear() { timers.clearTimeout(timer); current = null; onChange(); },
  };
}
