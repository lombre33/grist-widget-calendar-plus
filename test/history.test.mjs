// Annuler et Rétablir (app/history.js) : la pile des gestes de la visite, sans Grist.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHistory } from '../app/history.js';

// Un geste qui note ce qu'on lui fait faire.
function gesture(name, log, { failUndo = false } = {}) {
  return {
    label: name,
    undo: async () => { if (failUndo) throw new Error('ligne disparue'); log.push(`undo ${name}`); },
    redo: async () => { log.push(`redo ${name}`); },
  };
}

test('vide au départ : rien à annuler ni à rétablir, et undo/redo ne font rien', async () => {
  const history = createHistory();
  assert.equal(history.canUndo, false);
  assert.equal(history.canRedo, false);
  assert.equal(await history.undo(), null);
  assert.equal(await history.redo(), null);
  assert.equal(history.nextUndo(), null);
});

test('annuler défait le dernier geste, rétablir le refait, dans l\'ordre', async () => {
  const log = [];
  const history = createHistory();
  history.push(gesture('a', log));
  history.push(gesture('b', log));
  assert.equal(history.nextUndo().label, 'b');
  await history.undo();
  await history.undo();
  assert.deepEqual(log, ['undo b', 'undo a']);
  assert.equal(history.canUndo, false);
  assert.equal(history.nextRedo().label, 'a');
  await history.redo();
  assert.deepEqual(log, ['undo b', 'undo a', 'redo a']);
  assert.equal(history.nextUndo().label, 'a');
  assert.equal(history.nextRedo().label, 'b');
});

test('un geste neuf efface ce qu\'on pouvait rétablir', async () => {
  const log = [];
  const history = createHistory();
  history.push(gesture('a', log));
  await history.undo();
  assert.equal(history.canRedo, true);
  history.push(gesture('c', log));
  assert.equal(history.canRedo, false);
  assert.equal(history.nextUndo().label, 'c');
});

test('la pile garde au plus `limit` gestes : les plus anciens tombent', async () => {
  const log = [];
  const history = createHistory({ limit: 2 });
  for (const name of ['a', 'b', 'c']) history.push(gesture(name, log));
  await history.undo();
  await history.undo();
  assert.equal(await history.undo(), null);
  assert.deepEqual(log, ['undo c', 'undo b']);
});

test('un retour qui échoue sort de la pile, l\'erreur remonte, et rien ne reste à rétablir de lui', async () => {
  const log = [];
  const history = createHistory();
  history.push(gesture('a', log));
  history.push(gesture('b', log, { failUndo: true }));
  await assert.rejects(history.undo(), /ligne disparue/);
  assert.equal(history.canRedo, false);
  assert.equal(history.nextUndo().label, 'a');
  assert.equal(history.busy, false);
});

test('un seul retour à la fois : pendant qu\'il court, ni annuler ni rétablir', async () => {
  let release;
  const history = createHistory();
  history.push({ label: 'a', undo: () => new Promise(resolve => { release = resolve; }), redo: async () => {} });
  history.push({ label: 'b', undo: () => new Promise(resolve => { release = resolve; }), redo: async () => {} });
  const first = history.undo();
  assert.equal(history.busy, true);
  assert.equal(history.canUndo, false);
  assert.equal(history.canRedo, false);
  assert.equal(await history.undo(), null, 'le second clic ne part pas');
  release();
  assert.equal((await first).label, 'b');
  assert.equal(history.canUndo, true);
  assert.equal(history.canRedo, true);
});

test('onChange prévient à chaque changement (geste, début et fin d\'un retour, effacement)', async () => {
  let calls = 0;
  const history = createHistory({ onChange: () => { calls++; } });
  history.push(gesture('a', []));
  assert.equal(calls, 1);
  await history.undo();
  assert.equal(calls, 3);
  history.clear();
  assert.equal(calls, 4);
  assert.equal(history.canRedo, false);
});
