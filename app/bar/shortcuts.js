// Les raccourcis du clavier. Ceux de la maquette v4.1 : J, S, M, A, L pour les vues (D, W, M, Y, L en anglais), G pour le Gantt (idée du 02/12), T pour aujourd'hui, ← et → pour la
// période, Ctrl+Z pour annuler, Ctrl+Maj+Z ou Ctrl+Y pour rétablir (⌘ sur Mac). Ajoutés le 03/12/2026 (demande d'Antoine : l'état de l'art, Google Agenda d'abord, et les touches
// de GFS) : les chiffres 1 à 6 pour les vues dans les deux langues (1 Jour, 2 Semaine, 3 Mois, 5 Liste comme le Planning de Google ; 4, la vue personnalisée de Google, est l'Année ;
// 6 le Gantt), N et P pour la période suivante et précédente (J et K aussi en anglais), C pour créer, « / » pour la recherche (comme Google et l'explorateur de GFS), « ? » pour
// l'aide des raccourcis, Suppr ou Retour arrière pour mettre à la corbeille l'événement ouvert ou sous le clavier (Google ; Suppr comme dans GFS). G reste le Gantt (chez Google,
// « aller à une date »). Rien pendant une saisie (le champ garde ses propres touches), ni quand un menu ou une fenêtre est ouvert ; une fiche ouverte ne laisse passer que Suppr.
// Pur : aucun DOM.
export const VIEW_KEYS = Object.freeze({
  fr: Object.freeze({ j: 'jour', s: 'semaine', m: 'mois', a: 'annee', l: 'liste', g: 'gantt' }),
  en: Object.freeze({ d: 'jour', w: 'semaine', m: 'mois', y: 'annee', l: 'liste', g: 'gantt' }),
});
// Les vues des chiffres 1 à 6, les mêmes dans les deux langues.
export const DIGIT_VIEWS = Object.freeze(['jour', 'semaine', 'mois', 'annee', 'liste', 'gantt']);

const keysOf = language => VIEW_KEYS[language === 'en' ? 'en' : 'fr'];

// La touche d'une vue, telle que le menu des vues l'affiche (« S »), ou ''.
export const keyOfView = (view, language) => (Object.entries(keysOf(language)).find(([, v]) => v === view)?.[0] ?? '').toUpperCase();
// Son chiffre (« 2 »), ou ''.
export const digitOfView = view => (DIGIT_VIEWS.includes(view) ? String(DIGIT_VIEWS.indexOf(view) + 1) : '');

// Avec Ctrl ou ⌘ (jamais avec Alt) : Z annule, Maj+Z et Y rétablissent.
const COMMANDS = { z: event => ({ kind: event.shiftKey ? 'redo' : 'undo' }), y: event => (event.shiftKey ? null : { kind: 'redo' }) };
// Sans touche de modification, dans les deux langues.
const PLAIN = { t: 'today', arrowleft: 'prev', arrowright: 'next', n: 'next', p: 'prev', c: 'create', delete: 'trash', backspace: 'trash' };
// En anglais seulement, comme Google Agenda (en français, J est le Jour).
const PLAIN_EN = { j: 'next', k: 'prev' };
// Avec ou sans Maj : sur un clavier français, « / » et « ? » demandent Maj.
const SIGNS = { '/': 'search', '?': 'help' };

// Le chiffre 1 à 6 d'une touche, par sa place sur le clavier (`code`) : sur un clavier français, la touche « 1 » donne « & » sans Maj, et doit marcher quand même.
function digitOf(event) {
  const placed = /^(?:Digit|Numpad)([1-6])$/.exec(event.code ?? '');
  if (placed) return Number(placed[1]);
  return /^[1-6]$/.test(event.key) ? Number(event.key) : null;
}

const plainKey = event => !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey;

// event : { key, code, ctrlKey, metaKey, altKey, shiftKey, defaultPrevented } ; typing : la touche part dans un champ ; blocked : un menu, une bulle de création ou une fenêtre est
// ouvert ; card : la fiche d'un événement est ouverte (seul Suppr y vaut : il met cet événement à la corbeille).
// Une touche déjà prise (defaultPrevented : les flèches des onglets des jours du module, Maj + ↓ qui étire un bloc) n'est pas un raccourci.
// Rend { kind: 'undo' | 'redo' | 'view' | 'today' | 'prev' | 'next' | 'create' | 'search' | 'help' | 'trash', view } ou null.
export function shortcutOf(event, { language, typing = false, blocked = false, card = false } = {}) {
  if (typing || blocked || !event?.key || event.defaultPrevented) return null;
  const key = event.key.toLowerCase();
  if (card) return plainKey(event) && PLAIN[key] === 'trash' ? { kind: 'trash' } : null;
  if (event.ctrlKey || event.metaKey) return event.altKey ? null : COMMANDS[key]?.(event) ?? null;
  if (event.altKey) return null;
  if (SIGNS[event.key]) return { kind: SIGNS[event.key] };
  const digit = digitOf(event);
  if (digit) return { kind: 'view', view: DIGIT_VIEWS[digit - 1] };
  if (event.shiftKey) return null;
  const view = keysOf(language)[key];
  if (view) return { kind: 'view', view };
  const plain = PLAIN[key] ?? (language === 'en' ? PLAIN_EN[key] : undefined);
  return plain ? { kind: plain } : null;
}

// Les noms des touches, tels qu'un clavier français ou anglais les écrit.
const KEY_NAMES = {
  fr: { enter: 'Entrée', delete: 'Suppr', backspace: 'Retour arrière', escape: 'Échap', shift: 'Maj', home: 'Début', end: 'Fin' },
  en: { enter: 'Enter', delete: 'Delete', backspace: 'Backspace', escape: 'Esc', shift: 'Shift', home: 'Home', end: 'End' },
};

// La liste de la fenêtre « Raccourcis clavier » : des groupes { group, items: [{ keys: [texte…], label: clé de texte }] }, tirés des mêmes tables que `shortcutOf`. `mac` : ⌘ à la
// place de Ctrl.
export function shortcutList(language, { mac = false } = {}) {
  const en = language === 'en';
  const name = KEY_NAMES[en ? 'en' : 'fr'];
  const mod = mac ? '⌘' : 'Ctrl';
  return [
    { group: 'navigate', items: [
      { keys: ['T'], label: 'keys.today' },
      { keys: en ? ['←', 'P', 'K'] : ['←', 'P'], label: 'keys.prev' },
      { keys: en ? ['→', 'N', 'J'] : ['→', 'N'], label: 'keys.next' },
      { keys: ['/'], label: 'keys.search' },
      { keys: ['?'], label: 'keys.help' },
    ] },
    { group: 'views', items: DIGIT_VIEWS.map(view => ({ keys: [digitOfView(view), keyOfView(view, language)], label: `views.${view}` })) },
    { group: 'events', items: [
      { keys: ['C'], label: 'keys.create' },
      { keys: [name.enter], label: 'keys.open' },
      { keys: [name.delete, name.backspace], label: 'keys.trash' },
      { keys: [name.escape], label: 'keys.close' },
      { keys: [`${mod}+Z`], label: 'keys.undo' },
      { keys: [`${mod}+Y`, `${mod}+${name.shift}+Z`], label: 'keys.redo' },
    ] },
    { group: 'trash', items: [
      // Toutes les touches de trashKey (trash-window.js), recette du 04/12 : Début, Fin et Retour arrière manquaient.
      { keys: ['↑', '↓'], label: 'keys.trashMove' },
      { keys: [name.home, name.end], label: 'keys.trashEnds' },
      { keys: [name.enter], label: 'keys.trashRestore' },
      { keys: [name.delete, name.backspace], label: 'keys.trashPurge' },
    ] },
  ];
}
