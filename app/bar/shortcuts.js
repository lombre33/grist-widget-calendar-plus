// Les raccourcis du clavier de la maquette v4.1 : J, S, M, A, L pour les vues (D, W, M, Y, L en anglais), G pour le Gantt (idée du 02/12), T pour aujourd'hui, ← et → pour la période, Ctrl+Z pour annuler,
// Ctrl+Maj+Z ou Ctrl+Y pour rétablir (⌘ sur Mac). Rien pendant une saisie (le champ garde ses propres touches), ni quand un menu ou une fenêtre est ouvert. Pur : aucun DOM.
export const VIEW_KEYS = Object.freeze({
  fr: Object.freeze({ j: 'jour', s: 'semaine', m: 'mois', a: 'annee', l: 'liste', g: 'gantt' }),
  en: Object.freeze({ d: 'jour', w: 'semaine', m: 'mois', y: 'annee', l: 'liste', g: 'gantt' }),
});

const keysOf = language => VIEW_KEYS[language === 'en' ? 'en' : 'fr'];

// La touche d'une vue, telle que le menu des vues l'affiche (« S »), ou ''.
export const keyOfView = (view, language) => (Object.entries(keysOf(language)).find(([, v]) => v === view)?.[0] ?? '').toUpperCase();

// Avec Ctrl ou ⌘ (jamais avec Alt) : Z annule, Maj+Z et Y rétablissent.
const COMMANDS = { z: event => ({ kind: event.shiftKey ? 'redo' : 'undo' }), y: event => (event.shiftKey ? null : { kind: 'redo' }) };
// Sans touche de modification : T, ← et →.
const PLAIN = { t: 'today', arrowleft: 'prev', arrowright: 'next' };

// event : { key, ctrlKey, metaKey, altKey, shiftKey, defaultPrevented } ; typing : la touche part dans un champ ; blocked : un menu, une bulle ou une fenêtre est ouvert.
// Une touche déjà prise (defaultPrevented : les flèches des onglets des jours du module, Maj + ↓ qui étire un bloc) n'est pas un raccourci.
// Rend { kind: 'undo' | 'redo' | 'view' | 'today' | 'prev' | 'next', view } ou null.
export function shortcutOf(event, { language, typing = false, blocked = false } = {}) {
  if (typing || blocked || !event?.key || event.defaultPrevented) return null;
  const key = event.key.toLowerCase();
  if (event.ctrlKey || event.metaKey) return event.altKey ? null : COMMANDS[key]?.(event) ?? null;
  if (event.altKey || event.shiftKey) return null;
  const view = keysOf(language)[key];
  if (view) return { kind: 'view', view };
  return PLAIN[key] ? { kind: PLAIN[key] } : null;
}
