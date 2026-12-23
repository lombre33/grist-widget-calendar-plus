// Le bandeau d'un macro-événement (maquette de l'agenda PUI) : quand une seule macro est cochée dans sa rubrique, son nom, ses dates et son lieu au-dessus du calendrier, et
// « Voir tous les événements », qui décoche la case. Un morceau de DOM sans état : l'hôte le place dans #main et l'appelle à chaque dessin.
import { h } from '../../kit/js/dom.js';
import { pickedMacro, spanText } from '../grist/macros.js';

// main : #main (le bandeau va devant le calendrier) ; onClear(colId) : décocher la macro.
export function createMacroBanner({ I18n, main, onClear }) {
  const t = (key, vars) => I18n.t(key, vars);
  const title = h('strong', { class: 'app-macro-name' });
  const when = h('span', { class: 'app-macro-when' });
  const clear = h('button', { type: 'button', class: 'gf-btn gf-btn-sm gf-btn-quiet app-link-button app-macro-clear' });
  const element = h('div', { class: 'app-macro-banner', role: 'status', hidden: true },
    h('span', { class: 'app-macro-icon', 'aria-hidden': 'true' }), h('span', { class: 'app-macro-text' }, title, when), clear);
  let current = null;
  clear.addEventListener('click', () => { if (current) onClear(current.colId); });
  main.prepend(element);

  // picked : pickedMacro() (macros.js), ou null.
  function update(picked) {
    current = picked;
    element.hidden = !picked;
    if (picked) main.dataset.macro = 'on'; else delete main.dataset.macro;
    if (!picked) return;
    // Le nom seul se lit dans un cadre étroit ; la rubrique (« Macro-événement : … ») est dans l'infobulle.
    title.textContent = picked.item.name;
    element.title = t('macro.banner', { label: picked.label, name: picked.item.name });
    when.textContent = [spanText(picked.item, I18n.language), picked.item.place].filter(Boolean).join(' · ');
    clear.textContent = t('macro.clear');
    clear.setAttribute('aria-label', t('macro.clearOf', { name: picked.item.name }));
  }
  // Après un changement des filtres ou un nouveau dessin : le bandeau suit la macro cochée seule ; rend la macro quand elle vient d'être cochée (l'hôte saute alors à ses dates),
  // sinon null. `macros` : la source (state.macros) ; `picked` : les cases cochées (filters.js).
  let lastKey = null;
  function follow(macros, picked) {
    const next = pickedMacro(macros, picked);
    const key = next ? `${next.colId}:${next.item.id}` : null;
    const fresh = Boolean(key) && key !== lastKey;
    lastKey = key;
    update(next);
    return fresh ? next.item : null;
  }
  return { element, update, follow, picked: () => current };
}
