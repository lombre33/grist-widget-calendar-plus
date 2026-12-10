// « Toujours enregistré » (règle 16, consigne 013 de GFS) : une valeur tapée dans la fiche s'écrit à Entrée ou quand le champ perd le curseur ; quand la page se cache, se quitte ou que GFS
// dit `fermer`, le champ ouvert perd le curseur d'abord et s'écrit. La bulle de création, elle, n'écrit rien tant que « Enregistrer » n'est pas pressé. Pur, sous Node (faux document).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { closeAnswer, commitOpenEdit, guardOpenEdits } from '../app/grist/open-edit.js';
import { answerClose, createPending } from '../app/grist/pending.js';

// Un faux document : le champ actif répond `matches` comme le ferait le sélecteur de la fiche (hors bulle de création).
const champ = ({ fiche = true, creation = false } = {}) => {
  const vu = { blur: 0 };
  return { vu, matches: selecteur => selecteur.includes('.app-bubble:not(.app-create)') && fiche && !creation, blur() { vu.blur += 1; } };
};
const document = actif => ({ activeElement: actif, visibilityState: 'visible', listeners: {}, addEventListener(type, fn) { this.listeners[type] = fn; } });

test('commitOpenEdit : le champ de la fiche qui a le curseur le perd (sa valeur s\'écrit) ; la bulle de création, une page sans champ ou un autre champ ne bougent pas', () => {
  const dans = champ();
  assert.equal(commitOpenEdit(document(dans)), true);
  assert.equal(dans.vu.blur, 1);
  const creation = champ({ creation: true });
  assert.equal(commitOpenEdit(document(creation)), false, 'la bulle de création n\'écrit rien : aucune trace d\'un événement qui n\'existe pas');
  assert.equal(creation.vu.blur, 0);
  const ailleurs = champ({ fiche: false });
  assert.equal(commitOpenEdit(document(ailleurs)), false);
  assert.equal(ailleurs.vu.blur, 0);
  for (const doc of [document(null), document({}), {}, null, undefined]) assert.equal(commitOpenEdit(doc), false);
});

test('guardOpenEdits : la page qui se quitte (pagehide) ou se cache (visibilitychange) valide la saisie ouverte ; une page qui redevient visible ne fait rien', () => {
  const dans = champ();
  const doc = document(dans);
  const win = { listeners: {}, addEventListener(type, fn) { this.listeners[type] = fn; } };
  guardOpenEdits(win, doc);
  win.listeners.pagehide();
  assert.equal(dans.vu.blur, 1, 'pagehide');
  doc.visibilityState = 'visible';
  doc.listeners.visibilitychange();
  assert.equal(dans.vu.blur, 1, 'visible : rien');
  doc.visibilityState = 'hidden';
  doc.listeners.visibilitychange();
  assert.equal(dans.vu.blur, 2, 'cachée');
});

test('fermer (GFS) : la saisie ouverte s\'écrit d\'abord, son écriture est attendue, et la réponse est exactement true quand tout est écrit', async () => {
  const pending = createPending();
  let ecrit = false;
  const dans = champ();
  dans.blur = function blur() { this.vu.blur += 1; setTimeout(() => { pending.track(new Promise(resolve => setTimeout(() => { ecrit = true; resolve(); }, 20))); }, 0); };
  assert.equal(await closeAnswer(pending, answerClose, { doc: document(dans) }), true);
  assert.equal(ecrit, true, 'l\'écriture de la saisie ouverte était finie avant la réponse');
  const bloquee = createPending();
  bloquee.track(new Promise(() => {}));
  assert.equal(await closeAnswer(bloquee, (p) => answerClose(p, 20), { doc: document(null) }), false, 'une écriture qui n\'a pas fini : non');
  assert.equal(await closeAnswer(createPending(), answerClose, { doc: document(null) }), true, 'rien à écrire : oui, tout de suite');
});
