// Les raccourcis du clavier de la maquette v4.1 : J, S, M, A, L pour les vues (D, W, M, Y, L en anglais), T pour aujourd'hui, ← et → pour la période, Ctrl+Z pour annuler,
// Ctrl+Maj+Z ou Ctrl+Y pour rétablir (⌘ sur Mac). Rien pendant une saisie (le champ garde ses propres touches), ni quand un menu ou une fenêtre est ouvert. Pur : aucun DOM.
export const VIEW_KEYS = Object.freeze({
  fr: Object.freeze({ j: 'jour', s: 'semaine', m: 'mois', a: 'annee', l: 'liste' }),
  en: Object.freeze({ d: 'jour', w: 'semaine', m: 'mois', y: 'annee', l: 'liste' }),
});

const keysOf = language => VIEW_KEYS[language === 'en' ? 'en' : 'fr'];

// La touche d'une vue, telle que le menu des vues l'affiche (« S »), ou ''.
export const keyOfView = (view, language) => (Object.entries(keysOf(language)).find(([, v]) => v === view)?.[0] ?? '').toUpperCase();

// event : { key, ctrlKey, metaKey, altKey, shiftKey } ; typing : la touche part dans un champ ; blocked : un menu, une bulle ou une fenêtre est ouvert.
// Rend { kind: 'undo' | 'redo' | 'view' | 'today' | 'prev' | 'next', view } ou null.
export function shortcutOf(event, { language, typing = false, blocked = false } = {}) {
  if (typing || blocked || !event?.key) return null;
  const key = event.key.toLowerCase();
  const command = event.ctrlKey || event.metaKey;
  if (command && !event.altKey) {
    if (key === 'z') return { kind: event.shiftKey ? 'redo' : 'undo' };
    if (key === 'y' && !event.shiftKey) return { kind: 'redo' };
    return null;
  }
  if (command || event.altKey || event.shiftKey) return null;
  const view = keysOf(language)[key];
  if (view) return { kind: 'view', view };
  if (key === 't') return { kind: 'today' };
  if (key === 'arrowleft') return { kind: 'prev' };
  if (key === 'arrowright') return { kind: 'next' };
  return null;
}
