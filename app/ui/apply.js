// Le profil d'interface appliqué au cadre : l'attribut `data-hide` de #app porte les éléments masqués (les règles de css/app.css les cachent), et les gestes qui doivent le
// savoir (créer, une vue, un menu) le demandent par `has`. « Pour tous » vient de l'hôte (le réglage de la vue, ou la mémoire de la démonstration) ; « Pour moi » du navigateur.
import { cleanHidden, combined, readMine, writeMine } from './profile.js';

export function createUiProfile({ root, storage }) {
  let scope = null;
  let page = [];
  let mine = readMine(storage, scope);
  let hidden = combined(page, mine);
  const listeners = new Set();

  function apply() {
    const next = combined(page, mine);
    const changed = [...next].join(' ') !== [...hidden].join(' ');
    hidden = next;
    if (hidden.size) root.dataset.hide = [...hidden].join(' '); else delete root.dataset.hide;
    if (changed) for (const fn of [...listeners]) fn(hidden);
  }

  apply();
  return {
    has: key => hidden.has(key),
    hidden: () => new Set(hidden),
    page: () => [...page],
    mine: () => [...mine],
    // « Pour tous », relu à chaque changement des réglages de la vue.
    setPage(list) { page = cleanHidden(list); apply(); },
    // La table lue : « Pour moi » se garde par table.
    setScope(next) {
      if (next === scope) return;
      scope = next;
      mine = readMine(storage, scope);
      apply();
    },
    // « Pour moi », au geste de la personne : gardé dans son navigateur.
    setMine(list) {
      mine = cleanHidden(list);
      writeMine(storage, scope, mine);
      apply();
    },
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };
}
