// « Jamais d'impasse » (consigne 019 de GFS) : quel geste sous quelle raison de « Personne » grisée, et ce que l'app fait de la réponse de `GfsLink.createDirectory()`.
// L'écran lui-même est dans test/navigateur/annuaire-impasse.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { directoryCreated, directoryHelp } from '../app/kind-lists.js';
import { directoryRefusal } from '../app/grist/attribute-actions.js';
import { directoryOf } from '../app/grist-host.js';
import { TEXTS } from '../app/texts.js';

test('directoryHelp : « Créer un annuaire » sans annuaire, « Réessayer » quand GFS n\'a pas répondu, grisé hors de GFS ; rien pour ce que l\'app ne peut pas faire', () => {
  assert.deepEqual(directoryHelp('attr.reason.directoryNone'), { action: 'create', label: 'attr.help.create', off: false });
  assert.deepEqual(directoryHelp('attr.reason.directoryFailed'), { action: 'retry', label: 'attr.help.retry', off: false });
  assert.deepEqual(directoryHelp('person.notGfs'), { action: 'create', label: 'attr.help.create', off: true }, 'hors de GFS : grisé, jamais masqué');
  for (const reason of ['attr.reason.directoryOld', 'attr.reason.directoryRefused', 'status.access', 'attr.reason.directoryWait', 'attr.reason.placesNone', null, undefined]) {
    assert.equal(directoryHelp(reason), null, String(reason));
  }
});

test('directoryCreated : créé ou déjà là = relire ; fermé = rien de plus ; écriture, accès, inconnue ou réponse illisible = une phrase', () => {
  assert.deepEqual(directoryCreated({ cree: true }), { refresh: true, say: null });
  assert.deepEqual(directoryCreated({ cree: false, raison: 'existe' }), { refresh: true, say: null });
  assert.deepEqual(directoryCreated({ cree: false, raison: 'annule' }), { refresh: false, say: null });
  assert.deepEqual(directoryCreated({ cree: false, raison: 'acces' }), { refresh: false, say: 'status.access' });
  assert.deepEqual(directoryCreated({ cree: false, raison: 'ecriture' }), { refresh: false, say: 'attr.help.writeRefused' });
  assert.deepEqual(directoryCreated({ cree: false, raison: 'inconnue' }), { refresh: false, say: 'attr.help.notCreated' });
  for (const illisible of [null, undefined, {}, 'oui', { cree: 'oui' }, { raison: 'autre' }]) assert.deepEqual(directoryCreated(illisible), { refresh: false, say: 'attr.help.notCreated' }, JSON.stringify(illisible));
});

test('chaque texte du geste existe en français et en anglais, et les raisons sans geste disent qui prévenir', () => {
  for (const key of ['attr.help.create', 'attr.help.retry', 'attr.help.busy', 'attr.help.offGfs', 'attr.help.retryFailed', 'attr.help.writeRefused', 'attr.help.notCreated']) {
    assert.ok(TEXTS[key]?.fr && TEXTS[key]?.en, key);
  }
  for (const key of ['attr.reason.directoryOld', 'attr.reason.directoryRefused']) {
    assert.match(TEXTS[key].fr, /Prévenez la personne qui administre/);
    assert.match(TEXTS[key].en, /Tell the person who administers/);
  }
  assert.doesNotMatch(TEXTS['attr.reason.directoryNone'].fr, /rouvrez cette fenêtre|dans \{nom\.gfs\}, puis/, 'la phrase n\'envoie plus ailleurs : le bouton le fait');
  assert.doesNotMatch(TEXTS['attr.reason.directoryFailed'].fr, /rouvrez/);
});

test('un GFS d\'avant (GFS_INCONNU) garde son chemin d\'aujourd\'hui : sa raison, sans bouton', () => {
  assert.equal(directoryRefusal({ code: 'GFS_INCONNU' }), 'attr.reason.directoryOld');
  assert.equal(directoryHelp(directoryRefusal({ code: 'GFS_INCONNU' })), null);
  assert.equal(directoryRefusal(new Error('GFS absent')), 'person.notGfs');
});

test('directoryOf.create : refusé hors de GFS, rend la réponse de GfsLink.createDirectory() dans GFS, laisse passer GFS_INCONNU', async () => {
  const hors = directoryOf({ context: () => null, createDirectory: async () => ({ cree: true }) });
  await assert.rejects(() => hors.create(), /GFS absent/);
  const sans = directoryOf({ context: () => ({}), directories: async () => [] });
  await assert.rejects(() => sans.create(), /GFS absent/, 'un kit d\'avant n\'a pas createDirectory');
  const dans = directoryOf({ context: () => ({}), directories: async () => [], createDirectory: async () => ({ cree: false, raison: 'annule' }) });
  assert.deepEqual(await dans.create(), { cree: false, raison: 'annule' });
  const vieux = directoryOf({ context: () => ({}), directories: async () => [], createDirectory: async () => { throw Object.assign(new Error('GFS'), { code: 'GFS_INCONNU' }); } });
  await assert.rejects(() => vieux.create(), error => error.code === 'GFS_INCONNU');
});
