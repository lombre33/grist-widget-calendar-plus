// Les raccourcis ajoutés le 03/12/2026 (demande d'Antoine : l'état de l'art, Google Agenda d'abord, et les touches de GFS) : chiffres 1 à 6, N et P (J et K en anglais), C, « / »,
// « ? », Suppr et Retour arrière ; la fiche ouverte ne laisse passer que Suppr ; la fenêtre d'aide lit la même table. Les raccourcis de la maquette restent (test/bar.test.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DIGIT_VIEWS, VIEW_KEYS, digitOfView, keyOfView, shortcutList, shortcutOf } from '../app/bar/shortcuts.js';
import { KEYS_TEXTS } from '../app/bar/keys-texts.js';
import { isMac } from '../app/bar/keys-window.js';
import { TEXTS } from '../app/texts.js';

const press = (key, more = {}) => ({ key, code: '', ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...more });

test('les chiffres 1 à 6 choisissent la vue dans les deux langues, comme Google Agenda (1 Jour, 2 Semaine, 3 Mois, 5 Planning = Liste) ; 4 l\'Année, 6 le Gantt', () => {
  assert.deepEqual(DIGIT_VIEWS, ['jour', 'semaine', 'mois', 'annee', 'liste', 'gantt']);
  for (const language of ['fr', 'en']) {
    DIGIT_VIEWS.forEach((view, i) => assert.deepEqual(shortcutOf(press(String(i + 1)), { language }), { kind: 'view', view }, `${language} ${i + 1}`));
  }
  assert.equal(shortcutOf(press('7'), { language: 'fr' }), null);
  assert.equal(shortcutOf(press('0'), { language: 'fr' }), null);
  assert.equal(digitOfView('liste'), '5');
  assert.equal(digitOfView('inconnue'), '');
});

test('les chiffres sur un clavier français : la touche « 1 » donne « & » sans Maj et « 1 » avec ; les deux marchent (par la place de la touche), le pavé numérique aussi', () => {
  assert.deepEqual(shortcutOf(press('&', { code: 'Digit1' }), { language: 'fr' }), { kind: 'view', view: 'jour' });
  assert.deepEqual(shortcutOf(press('é', { code: 'Digit2' }), { language: 'fr' }), { kind: 'view', view: 'semaine' });
  assert.deepEqual(shortcutOf(press('1', { code: 'Digit1', shiftKey: true }), { language: 'fr' }), { kind: 'view', view: 'jour' });
  assert.deepEqual(shortcutOf(press('3', { code: 'Numpad3' }), { language: 'fr' }), { kind: 'view', view: 'mois' });
  assert.equal(shortcutOf(press('&', { code: 'Digit1', ctrlKey: true }), { language: 'fr' }), null, 'Ctrl+1 reste au navigateur (onglets)');
  assert.equal(shortcutOf(press('&', { code: 'Digit1', altKey: true }), { language: 'fr' }), null);
});

test('N et P : période suivante et précédente dans les deux langues ; J et K aussi en anglais (en français, J est le Jour)', () => {
  for (const language of ['fr', 'en']) {
    assert.deepEqual(shortcutOf(press('n'), { language }), { kind: 'next' });
    assert.deepEqual(shortcutOf(press('P'), { language }), { kind: 'prev' }, 'Verr. Maj ne change rien');
  }
  assert.deepEqual(shortcutOf(press('j'), { language: 'en' }), { kind: 'next' });
  assert.deepEqual(shortcutOf(press('k'), { language: 'en' }), { kind: 'prev' });
  assert.deepEqual(shortcutOf(press('j'), { language: 'fr' }), { kind: 'view', view: 'jour' });
  assert.equal(shortcutOf(press('k'), { language: 'fr' }), null);
});

test('C crée, « / » cherche, « ? » ouvre l\'aide ; « / » et « ? » avec ou sans Maj (un clavier français demande Maj), jamais avec Ctrl ou Alt', () => {
  assert.deepEqual(shortcutOf(press('c'), { language: 'fr' }), { kind: 'create' });
  assert.deepEqual(shortcutOf(press('/'), { language: 'fr' }), { kind: 'search' });
  assert.deepEqual(shortcutOf(press('/', { shiftKey: true }), { language: 'fr' }), { kind: 'search' });
  assert.deepEqual(shortcutOf(press('?', { shiftKey: true }), { language: 'en' }), { kind: 'help' });
  assert.equal(shortcutOf(press('/', { ctrlKey: true }), { language: 'fr' }), null);
  assert.equal(shortcutOf(press('?', { altKey: true }), { language: 'fr' }), null);
  assert.equal(shortcutOf(press('C', { shiftKey: true }), { language: 'fr' }), null);
  assert.equal(shortcutOf(press('c', { ctrlKey: true }), { language: 'fr' }), null, 'Ctrl+C reste la copie');
});

test('Suppr et Retour arrière : mettre à la corbeille (Google ; Suppr comme dans GFS) ; rien pendant une saisie', () => {
  assert.deepEqual(shortcutOf(press('Delete'), { language: 'fr' }), { kind: 'trash' });
  assert.deepEqual(shortcutOf(press('Backspace'), { language: 'en' }), { kind: 'trash' });
  assert.equal(shortcutOf(press('Backspace'), { language: 'fr', typing: true }), null, 'dans un champ, Retour arrière efface une lettre');
  assert.equal(shortcutOf(press('Delete', { shiftKey: true }), { language: 'fr' }), null);
});

test('la fiche ouverte : seul Suppr y vaut ; les vues, les flèches et Annuler attendent qu\'elle se ferme ; un menu ou une fenêtre bloque tout', () => {
  assert.deepEqual(shortcutOf(press('Delete'), { language: 'fr', card: true }), { kind: 'trash' });
  assert.deepEqual(shortcutOf(press('Backspace'), { language: 'fr', card: true }), { kind: 'trash' });
  for (const key of ['s', '2', 'ArrowLeft', 't', 'c', '/', '?']) assert.equal(shortcutOf(press(key), { language: 'fr', card: true }), null, key);
  assert.equal(shortcutOf(press('z', { ctrlKey: true }), { language: 'fr', card: true }), null);
  assert.equal(shortcutOf(press('Delete'), { language: 'fr', card: true, blocked: true }), null);
  assert.equal(shortcutOf(press('Delete'), { language: 'fr', card: true, typing: true }), null, 'le champ de date de « Reporter » garde ses touches');
});

test('les touches de la maquette ne changent pas : J S M A L G et T, ← →, Ctrl+Z ; aucune lettre ajoutée n\'en prend une', () => {
  assert.deepEqual(VIEW_KEYS.fr, { j: 'jour', s: 'semaine', m: 'mois', a: 'annee', l: 'liste', g: 'gantt' });
  assert.deepEqual(VIEW_KEYS.en, { d: 'jour', w: 'semaine', m: 'mois', y: 'annee', l: 'liste', g: 'gantt' });
  for (const language of ['fr', 'en']) for (const letter of Object.keys(VIEW_KEYS[language])) assert.equal(shortcutOf(press(letter), { language }).kind, 'view', `${language} ${letter}`);
  assert.equal(keyOfView('semaine', 'fr'), 'S');
});

test('la fenêtre d\'aide : chaque groupe a un titre, chaque touche un texte en français et en anglais ; les vues montrent leur chiffre et leur lettre ; ⌘ sur Mac', () => {
  for (const language of ['fr', 'en']) {
    const list = shortcutList(language);
    assert.deepEqual(list.map(g => g.group), ['navigate', 'views', 'events', 'trash']);
    for (const { group, items } of list) {
      assert.ok(TEXTS[`keys.group.${group}`], group);
      for (const item of items) { assert.ok(TEXTS[item.label]?.fr && TEXTS[item.label]?.en, item.label); assert.ok(item.keys.every(Boolean), item.label); }
    }
  }
  assert.deepEqual(shortcutList('fr').find(g => g.group === 'views').items[1], { keys: ['2', 'S'], label: 'views.semaine' });
  assert.deepEqual(shortcutList('en').find(g => g.group === 'views').items[1], { keys: ['2', 'W'], label: 'views.semaine' });
  const events = language => shortcutList(language, { mac: language === 'en' }).find(g => g.group === 'events').items;
  assert.deepEqual(events('fr').find(i => i.label === 'keys.trash').keys, ['Suppr', 'Retour arrière']);
  assert.deepEqual(events('fr').find(i => i.label === 'keys.redo').keys, ['Ctrl+Y', 'Ctrl+Maj+Z']);
  assert.deepEqual(events('en').find(i => i.label === 'keys.undo').keys, ['⌘+Z']);
  assert.deepEqual(shortcutList('en').find(g => g.group === 'navigate').items.find(i => i.label === 'keys.next').keys, ['→', 'N', 'J']);
  assert.equal(isMac({ platform: 'MacIntel' }), true);
  assert.equal(isMac({ platform: 'Win32' }), false);
  assert.equal(isMac({ userAgentData: { platform: 'macOS' } }), true);
});

test('les textes des raccourcis : français et anglais pour chaque clé, vouvoiement, repris par app/texts.js', () => {
  for (const [key, value] of Object.entries(KEYS_TEXTS)) {
    assert.ok(value.fr && value.en, key);
    assert.doesNotMatch(value.fr, /\b(tu|ton|ta|tes|t')\b/i, key);
    assert.equal(TEXTS[key], value, key);
  }
});

// Recette du 04/12 (point 35) : dans la Corbeille, Début, Fin et Retour arrière marchaient, mais la fenêtre « Raccourcis clavier » ne les disait pas.
test('la fenêtre des raccourcis dit chaque touche de la Corbeille, dans les deux langues', async () => {
  const { trashKey } = await import('../app/trash/trash-window.js');
  const shown = { fr: { ArrowUp: '↑', ArrowDown: '↓', Home: 'Début', End: 'Fin', Enter: 'Entrée', Delete: 'Suppr', Backspace: 'Retour arrière' },
    en: { ArrowUp: '↑', ArrowDown: '↓', Home: 'Home', End: 'End', Enter: 'Enter', Delete: 'Delete', Backspace: 'Backspace' } };
  for (const language of ['fr', 'en']) {
    const listed = shortcutList(language).find(g => g.group === 'trash').items;
    for (const [key, name] of Object.entries(shown[language])) {
      const gesture = trashKey(press(key));
      assert.ok(gesture, key);
      const item = listed.find(i => i.keys.includes(name));
      assert.ok(item, `${language} : ${name} absente`);
      assert.equal(item.label, { next: 'keys.trashMove', prev: 'keys.trashMove', first: 'keys.trashEnds', last: 'keys.trashEnds', restore: 'keys.trashRestore', purge: 'keys.trashPurge' }[gesture], name);
    }
  }
});
