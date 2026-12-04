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
