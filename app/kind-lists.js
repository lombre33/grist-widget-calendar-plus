// Ce que « Nouvel attribut » demande à GFS avant de proposer Personne et Lieu (consignes 004 et 017 de GFS), et pourquoi une sorte reste grisée. Partagé par la fenêtre
// « Colonnes et attributs » (app/setup/) et la fenêtre « Nouvel attribut » (attribute-window.js).
import { h } from '../kit/js/dom.js';

// Une liste pas encore lue.
export const WAITING = Object.freeze({ status: 'wait', list: [] });

// Les annuaires ou les tables de lieux de GFS, d'une ouverture : { status: 'wait' | 'ready' | 'off', list, reason }. `none` : la raison d'une liste vide ; `refusal(erreur)`.
export async function readList(ask, none, refusal) {
  try {
    const list = await ask();
    return list.length ? { status: 'ready', list } : { status: 'off', list: [], reason: none };
  } catch (error) {
    return { status: 'off', list: [], reason: refusal(error) };
  }
}

// Pourquoi une sorte est grisée (une clé de texte), ou null. Personne et Lieu attendent la réponse de GFS (`lists` : { people, places }, celle de `directories()` et de `places()`).
// Un Macro-événement attend une table Calendrier_Macros qui soit la nôtre, ou aucune (`macros`, macros.js).
export function kindReason(template, lists, macros = null) {
  if (template.macro) return macros?.refusal ?? null;
  if (!template.directory) return template.ready ? null : template.reason;
  const dirs = lists[template.directory] ?? WAITING;
  return dirs.status === 'ready' ? null : dirs.reason ?? (template.directory === 'places' ? 'attr.reason.placesWait' : 'attr.reason.directoryWait');
}

// L'annuaire d'une Personne, la table des lieux d'un Lieu (`word` : la clé du mot de la ligne) : dit quand il n'y en a qu'un, choisi dans la liste quand GFS en dit plusieurs
// (onPick(entrée)). `id` : celui de la liste, propre à chaque fenêtre.
export function listRow({ t, list, chosen, onPick, word = 'attr.directory', id = 'attr-directory' }) {
  if (list.length < 2) return h('p', { class: 'attr-row attr-directory' }, h('span', null, t(word)), h('span', { class: 'attr-directory-name' }, chosen?.name ?? ''));
  const select = h('select', { id, class: 'attr-input', on: { change: () => onPick(list[Number(select.value)] ?? null) } },
    list.map((entry, index) => h('option', { value: String(index) }, entry.name)));
  select.value = String(Math.max(0, list.findIndex(entry => entry.table === chosen?.table)));
  return h('label', { class: 'attr-row', for: id }, h('span', null, t(word)), select);
}

// Ce que la personne peut faire pour continuer quand « Personne » ou « Lieu » est grisé (consigne 019 de GFS, règle 17 du guide des apps : jamais d'impasse) : la raison (une clé de texte) dit
// pourquoi, ce bouton dit quoi faire. `create` : « Créer un annuaire » (GFS ouvre sa fenêtre « Nouvel annuaire ») ; `retry` : « Réessayer » (GFS n'a pas répondu) ; hors de GFS, le
// bouton est grisé et un clic dit pourquoi (`off`). Les autres raisons (un GFS trop ancien, une déclaration qui manque, l'accès à Grist) n'ont aucun geste que l'app puisse faire :
// elles disent qui prévenir (liste des impasses de GFS-ETAT.md). « Lieu » (consigne 023) : « Créer la table des lieux », la fenêtre de GFS du même nom. `off` : la phrase d'un bouton grisé.
const HELP = Object.freeze({
  'attr.reason.directoryNone': { kind: 'person', action: 'create', label: 'attr.help.create', off: null },
  'attr.reason.directoryFailed': { kind: 'person', action: 'retry', label: 'attr.help.retry', off: null },
  'person.notGfs': { kind: 'person', action: 'create', label: 'attr.help.create', off: 'attr.help.offGfs' },
  'attr.reason.placesNone': { kind: 'place', action: 'create', label: 'attr.help.createPlaces', off: null },
  'attr.reason.placesOff': { kind: 'place', action: 'create', label: 'attr.help.createPlaces', off: 'attr.help.offPlaces' },
});
export const directoryHelp = reason => HELP[reason] ?? null;

// Pourquoi `GfsLink.createPlaces()` rejette (une clé de texte) : un GFS d'avant la 0.49.0 ne connaît pas le geste.
export function createPlacesRefusal(error) {
  if (error?.code === 'GFS_INCONNU') return 'attr.help.placesOld';
  return error?.code === 'GFS_ACCES' ? 'status.access' : 'attr.help.placesNotCreated';
}

// Ce que fait l'app de la réponse de `GfsLink.createDirectory()` ou de `GfsLink.createPlaces()` ({ cree: true } ou { cree: false, raison }) : relire les annuaires (`refresh`) quand il est créé ou qu'il existait déjà,
// ne rien dire d'une fenêtre fermée (`annule`), sinon la phrase (`say`, une clé de texte) ; une réponse illisible vaut « pas créé ».
export function directoryCreated(answer, kind = 'person') {
  const words = kind === 'place' ? { write: 'attr.help.placesRefused', failed: 'attr.help.placesNotCreated' } : { write: 'attr.help.writeRefused', failed: 'attr.help.notCreated' };
  const reason = answer?.raison;
  if (answer?.cree === true || reason === 'existe') return { refresh: true, say: null };
  if (reason === 'annule') return { refresh: false, say: null };
  if (reason === 'acces') return { refresh: false, say: 'status.access' };
  if (reason === 'ecriture') return { refresh: false, say: words.write };
  return { refresh: false, say: words.failed };
}
