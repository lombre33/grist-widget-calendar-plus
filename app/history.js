// Annuler et Rétablir (charte Grist Factory : à 100 %) : la pile des gestes écrits par Calendrier+ dans cette visite (déplacer, étirer, créer, supprimer). Chaque geste donne de quoi se
// défaire et se refaire (`undo`, `redo` : des promesses) ; la pile ne sait rien de Grist. Un geste neuf efface ce qu'on pouvait rétablir. Un retour qui échoue (la ligne a disparu, Grist
// refuse) sort de la pile et l'erreur remonte : l'hôte dit pourquoi. Un seul retour à la fois.
const LIMIT = 50;

export function createHistory({ limit = LIMIT, onChange = () => {} } = {}) {
  const done = [];
  const undone = [];
  let busy = false;

  async function replay(from, to, run) {
    if (busy || !from.length) return null;
    const entry = from.pop();
    busy = true;
    onChange();
    try {
      await run(entry);
      to.push(entry);
      return entry;
    } finally {
      busy = false;
      onChange();
    }
  }

  return {
    // entry : { label, undo(), redo() } ; `label` : la clé du texte qui nomme le geste (« Déplacer », « Créer »…).
    push(entry) {
      done.push(entry);
      if (done.length > limit) done.shift();
      undone.length = 0;
      onChange();
    },
    get canUndo() { return !busy && done.length > 0; },
    get canRedo() { return !busy && undone.length > 0; },
    get busy() { return busy; },
    // Le geste que « Annuler » défera, et celui que « Rétablir » refera (pour les infobulles).
    nextUndo: () => done.at(-1) ?? null,
    nextRedo: () => undone.at(-1) ?? null,
    undo: () => replay(done, undone, entry => entry.undo()),
    redo: () => replay(undone, done, entry => entry.redo()),
    clear() { done.length = 0; undone.length = 0; onChange(); },
  };
}
