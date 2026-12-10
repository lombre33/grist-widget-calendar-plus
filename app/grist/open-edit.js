// Toujours enregistré (règle 16 du guide des apps, consigne 013 de GFS) : une valeur tapée dans la fiche d'un événement s'écrit à Entrée ou quand le champ perd le curseur (card-edit.js,
// card-panel.js), pas à chaque frappe (chaque écriture est un geste d'Annuler et Rétablir). Quand la page se cache, se quitte, ou que GFS dit `fermer`, le champ encore ouvert perd donc
// le curseur d'abord : sa valeur s'écrit comme à Entrée, avant que le cadre de l'app soit détruit (`Échap` l'avait déjà abandonnée de plein gré). Rien n'est écrit pour la bulle de création :
// un événement qui n'existe pas encore ne laisse aucune trace (GFS le dit lui-même, consigne 020). Aucun Grist ici.
const FIELD = '.app-bubble:not(.app-create) :is(input, textarea)';

// Fait perdre le curseur au champ de la fiche qui l'a, et rend vrai s'il y en avait un ; sinon rien ne change.
export function commitOpenEdit(doc = globalThis.document) {
  const field = doc?.activeElement;
  if (!field || typeof field.matches !== 'function' || !field.matches(FIELD)) return false;
  field.blur();
  return true;
}

// La page se cache ou se quitte : la saisie ouverte s'écrit. `win` et `doc` : la fenêtre et le document (les essais en passent d'autres).
export function guardOpenEdits(win = globalThis, doc = globalThis.document) {
  const flush = () => { commitOpenEdit(doc); };
  win.addEventListener?.('pagehide', flush);
  doc?.addEventListener?.('visibilitychange', () => { if (doc.visibilityState === 'hidden') flush(); });
  return flush;
}

// La réponse à `fermer` de GFS : la saisie ouverte s'écrit d'abord (un instant pour que son écriture soit suivie), puis on attend que tout soit écrit (pending.js).
export async function closeAnswer(pending, answer, { doc = globalThis.document, tick = () => new Promise(resolve => setTimeout(resolve, 0)) } = {}) {
  if (commitOpenEdit(doc)) await tick();
  return answer(pending);
}
