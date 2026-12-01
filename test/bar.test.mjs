// La barre de l'hôte (lot C) : ses parties pures. Les choix d'affichage (app/bar/display.js), le titre de la période (app/bar/period-title.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_DISPLAY, DISPLAY_KEY, canStep, cleanDisplay, moduleOptions, readDisplay, stepDay, toggleFlag, writeDisplay } from '../app/bar/display.js';
import { periodTitle, weekRange } from '../app/bar/period-title.js';

const memory = (initial = {}) => {
  const data = { ...initial };
  return { data, get: key => data[key] ?? null, set: (key, value) => { data[key] = value; } };
};

test('display : par défaut, week-ends, numéros de semaine, heure dans le Mois et la journée de 8 h à 20 h (maquette)', () => {
  assert.deepEqual(readDisplay(memory()), { weekEnds: true, weekNumbers: true, hourInMonth: true, dayStart: 8, dayEnd: 20 });
  assert.equal(DISPLAY_KEY, 'cal_display');
});

test('display : une valeur abîmée ou d\'un autre format reprend les valeurs par défaut, case par case', () => {
  assert.deepEqual(readDisplay(memory({ cal_display: 'pas du json' })), { ...DEFAULT_DISPLAY });
  assert.deepEqual(readDisplay(memory({ cal_display: '[1,2]' })), { ...DEFAULT_DISPLAY });
  assert.deepEqual(cleanDisplay({ weekEnds: false, weekNumbers: 'oui', dayStart: 9, dayEnd: 10 }), { ...DEFAULT_DISPLAY, weekEnds: false }, 'une journée de moins de deux heures reprend 8 h – 20 h');
  assert.deepEqual(cleanDisplay({ dayStart: -1, dayEnd: 30 }), { ...DEFAULT_DISPLAY });
  assert.deepEqual(cleanDisplay({ dayStart: 6.5, dayEnd: 20 }), { ...DEFAULT_DISPLAY });
  assert.deepEqual(cleanDisplay({ dayStart: 0, dayEnd: 24, hourInMonth: false }), { ...DEFAULT_DISPLAY, dayStart: 0, dayEnd: 24, hourInMonth: false });
});

test('display : un navigateur qui refuse son stockage rend les valeurs par défaut, et l\'écriture ne casse rien', () => {
  const refusing = { get: () => { throw new Error('refusé'); }, set: () => { throw new Error('refusé'); } };
  assert.deepEqual(readDisplay(refusing), { ...DEFAULT_DISPLAY });
  assert.doesNotThrow(() => writeDisplay(refusing, DEFAULT_DISPLAY));
});

test('display : écrire puis relire rend les mêmes choix', () => {
  const storage = memory();
  writeDisplay(storage, { ...DEFAULT_DISPLAY, weekEnds: false, dayStart: 7 });
  assert.deepEqual(readDisplay(storage), { ...DEFAULT_DISPLAY, weekEnds: false, dayStart: 7 });
});

test('display : basculer une case ne touche qu\'elle ; une clé inconnue ne change rien', () => {
  assert.deepEqual(toggleFlag(DEFAULT_DISPLAY, 'weekNumbers'), { ...DEFAULT_DISPLAY, weekNumbers: false });
  assert.deepEqual(toggleFlag(DEFAULT_DISPLAY, 'dayStart'), DEFAULT_DISPLAY);
});

test('display : « Journée » − et + gardent au moins deux heures, de 0 h à 24 h', () => {
  assert.equal(stepDay(DEFAULT_DISPLAY, 'start', -1).dayStart, 7);
  assert.equal(stepDay({ ...DEFAULT_DISPLAY, dayStart: 0 }, 'start', -1).dayStart, 0);
  assert.equal(stepDay({ ...DEFAULT_DISPLAY, dayStart: 18 }, 'start', 1).dayStart, 18, '18 h – 20 h : plus tard, la journée ferait moins de deux heures');
  assert.equal(stepDay(DEFAULT_DISPLAY, 'end', 1).dayEnd, 21);
  assert.equal(stepDay({ ...DEFAULT_DISPLAY, dayEnd: 24 }, 'end', 1).dayEnd, 24);
  assert.equal(stepDay({ ...DEFAULT_DISPLAY, dayEnd: 10 }, 'end', -1).dayEnd, 10);
  assert.equal(canStep({ ...DEFAULT_DISPLAY, dayStart: 0 }, 'start', -1), false);
  assert.equal(canStep(DEFAULT_DISPLAY, 'end', 1), true);
});

test('display : les options du module suivent les choix, et les heures sont écrites « 9 h 30 »', () => {
  assert.deepEqual(moduleOptions({ weekEnds: false, weekNumbers: false, hourInMonth: true, dayStart: 7, dayEnd: 19 }),
    { weekEnds: false, numerosSemaine: false, heureDansLeMois: true, plageHoraire: { debut: 7, fin: 19 }, formatHeure: 'lisible' });
});

test('titre : la Semaine de la maquette, mois en entier et numéro ISO (« 23 – 29 novembre 2026 · S48 »)', () => {
  assert.equal(periodTitle({ vue: 'semaine', titre: '23–29 nov. 2026', debut: '2026-11-23', fin: '2026-11-29' }, { language: 'fr' }), '23 – 29 novembre 2026 · S48');
  assert.equal(periodTitle({ vue: 'semaine', debut: '2026-11-23', fin: '2026-11-29' }, { language: 'en' }), 'November 23 – 29, 2026 · W48');
  assert.equal(periodTitle({ vue: 'semaine', debut: '2026-11-23', fin: '2026-11-27' }, { language: 'fr', weekNumbers: false }), '23 – 27 novembre 2026', 'sans les week-ends ni les numéros');
});

test('titre : une semaine à cheval sur deux mois, ou deux années ; la semaine 53', () => {
  assert.equal(weekRange('2026-11-30', '2026-12-06', 'fr'), '30 nov. – 6 décembre 2026');
  assert.equal(weekRange('2026-11-30', '2026-12-06', 'en'), 'Nov 30 – Dec 6, 2026');
  assert.equal(weekRange('2026-12-28', '2027-01-03', 'fr'), '28 déc. 2026 – 3 janvier 2027');
  assert.equal(weekRange('2026-12-28', '2027-01-03', 'en'), 'Dec 28, 2026 – Jan 3, 2027');
  assert.equal(periodTitle({ vue: 'semaine', debut: '2026-12-28', fin: '2027-01-03' }, { language: 'fr' }), '28 déc. 2026 – 3 janvier 2027 · S53');
  // En panneau, le second mois s'abrège aussi quand la semaine en chevauche deux ; une semaine d'un seul mois ne change pas, ni l'anglais (déjà abrégé).
  assert.equal(periodTitle({ vue: 'semaine', debut: '2026-12-28', fin: '2027-01-03' }, { language: 'fr', compact: true }), '28 déc. 2026 – 3 janv. 2027 · S53');
  assert.equal(weekRange('2026-11-30', '2026-12-06', 'fr', { compact: true }), '30 nov. – 6 déc. 2026');
  assert.equal(weekRange('2026-11-23', '2026-11-29', 'fr', { compact: true }), '23 – 29 novembre 2026');
  assert.equal(weekRange('2026-12-28', '2027-01-03', 'en', { compact: true }), 'Dec 28, 2026 – Jan 3, 2027');
});

test('titre : Mois et Jour gardent le titre du module ; sans état, rien', () => {
  assert.equal(periodTitle({ vue: 'mois', titre: 'Novembre 2026', debut: '2026-11-01', fin: '2026-11-30' }, { language: 'fr' }), 'Novembre 2026');
  assert.equal(periodTitle({ vue: 'jour', titre: 'Mardi 24 novembre 2026' }, { language: 'fr' }), 'Mardi 24 novembre 2026');
  assert.equal(periodTitle(null, { language: 'fr' }), '');
});

test('raccourcis : J S M A L en français, D W M Y L en anglais ; T, ← et →', async () => {
  const { keyOfView, shortcutOf } = await import('../app/bar/shortcuts.js');
  const press = (key, more = {}) => ({ key, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...more });
  assert.deepEqual(shortcutOf(press('s'), { language: 'fr' }), { kind: 'view', view: 'semaine' });
  assert.deepEqual(shortcutOf(press('J'), { language: 'fr' }), { kind: 'view', view: 'jour' }, 'Verr. Maj ne change rien');
  assert.deepEqual(shortcutOf(press('a'), { language: 'fr' }), { kind: 'view', view: 'annee' });
  assert.deepEqual(shortcutOf(press('w'), { language: 'en' }), { kind: 'view', view: 'semaine' });
  assert.equal(shortcutOf(press('s'), { language: 'en' }), null);
  assert.deepEqual(shortcutOf(press('t'), { language: 'en' }), { kind: 'today' });
  assert.deepEqual(shortcutOf(press('ArrowLeft'), { language: 'fr' }), { kind: 'prev' });
  assert.deepEqual(shortcutOf(press('ArrowRight'), { language: 'fr' }), { kind: 'next' });
  assert.equal(keyOfView('semaine', 'fr'), 'S');
  assert.equal(keyOfView('annee', 'en'), 'Y');
  assert.equal(keyOfView('inconnue', 'fr'), '');
});

test('raccourcis : Ctrl+Z annule, Ctrl+Maj+Z et Ctrl+Y rétablissent, ⌘ aussi ; Alt et Maj seuls ne déclenchent rien', async () => {
  const { shortcutOf } = await import('../app/bar/shortcuts.js');
  const press = (key, more = {}) => ({ key, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...more });
  assert.deepEqual(shortcutOf(press('z', { ctrlKey: true }), { language: 'fr' }), { kind: 'undo' });
  assert.deepEqual(shortcutOf(press('Z', { metaKey: true, shiftKey: true }), { language: 'fr' }), { kind: 'redo' });
  assert.deepEqual(shortcutOf(press('y', { ctrlKey: true }), { language: 'en' }), { kind: 'redo' });
  assert.equal(shortcutOf(press('s', { ctrlKey: true }), { language: 'fr' }), null, 'Ctrl+S reste au navigateur');
  assert.equal(shortcutOf(press('z', { ctrlKey: true, altKey: true }), { language: 'fr' }), null);
  assert.equal(shortcutOf(press('s', { altKey: true }), { language: 'fr' }), null);
  assert.equal(shortcutOf(press('S', { shiftKey: true }), { language: 'fr' }), null);
  assert.equal(shortcutOf(press('ArrowDown', { shiftKey: true }), { language: 'fr' }), null, 'Maj + ↓ étire un bloc dans le module');
});

test('raccourcis : rien pendant une saisie, ni quand un menu, une bulle ou une fenêtre est ouvert', async () => {
  const { shortcutOf } = await import('../app/bar/shortcuts.js');
  const press = (key, more = {}) => ({ key, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...more });
  assert.equal(shortcutOf(press('s'), { language: 'fr', typing: true }), null);
  assert.equal(shortcutOf(press('z', { ctrlKey: true }), { language: 'fr', typing: true }), null, 'le champ garde son propre Annuler');
  assert.equal(shortcutOf(press('t'), { language: 'fr', blocked: true }), null);
  assert.equal(shortcutOf(null, { language: 'fr' }), null);
});

test('grille des heures : une heure remplit la hauteur visible, jamais moins de 40 px', async () => {
  const { hourHeight } = await import('../app/bar/fit-hours.js');
  assert.equal(hourHeight(680, 12), 56);
  assert.equal(hourHeight(286, 12), 40, 'le panneau de 700 × 400 garde 40 px et défile');
  assert.equal(hourHeight(700, 24), 40);
  assert.equal(hourHeight(0, 12), 40);
  assert.equal(hourHeight(500, 0), 40);
});
