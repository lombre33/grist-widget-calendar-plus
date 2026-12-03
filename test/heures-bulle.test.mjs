// Les heures tapées à la main dans la bulle de création (retour d'Antoine du 03/12 : « il faut aussi pouvoir modifier à la main l'heure de début et de fin ») : le début garde
// la durée, la fin la change, une fin qui ne vient pas après le début est refusée ; les champs se remplissent depuis le brouillon. Les durées toutes faites restent (bubble.test.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { draftFrom, draftTimes, isPicked, pickDuration, requestOf, setEnd, setStart } from '../app/bubble/draft.js';
import { minutesOfTime } from '../app/bubble/time-fields.js';
import { TEXTS } from '../app/texts.js';

const slot = draftFrom({ debut: '2026-12-03T10:00', fin: '2026-12-03T11:00' }, { timed: true });

test('une heure tapée : « 09:30 », « 9h30 », « 930 », « 2 pm »… → minutes ; vide ou illisible → null', () => {
  const read = { '09:30': 570, '23:59': 1439, '9:05': 545, '9h30': 570, '9 h 30': 570, '9H30': 570, '9.30': 570, '930': 570, '0930': 570, '1415': 855, '9': 540, '9h': 540,
    ' 14:15 ': 855, '0:00': 0, '2 pm': 840, '2:30 PM': 870, '12 am': 0, '12 pm': 720, '12:15am': 15, '11pm': 1380 };
  for (const [text, minutes] of Object.entries(read)) assert.equal(minutesOfTime(text), minutes, text);
  for (const text of ['', null, undefined, '24:00', '10:60', '13 pm', '0 am', 'midi', '1:5', '12345', '10:15 AM extra', '-1']) assert.equal(minutesOfTime(text), null, String(text));
});

test('l\'heure de début tapée : la durée reste, la fin suit ; un champ vidé ou illisible est refusé', () => {
  const later = setStart(slot, 14 * 60 + 15);
  assert.deepEqual(requestOf(later), { debut: '2026-12-03T14:15', fin: '2026-12-03T15:15' });
  assert.equal(isPicked(later, 60), true, '« 1 h » reste enfoncée');
  assert.equal(setStart(slot, null), null);
  const fromAllDay = setStart(pickDuration(slot, 0), 8 * 60);
  assert.deepEqual(requestOf(fromAllDay), { debut: '2026-12-03T08:00', fin: '2026-12-03T09:00' }, 'depuis « Journée », un début tapé redonne une heure');
});

test('l\'heure de fin tapée : la durée devient l\'écart (aucune pastille ne la dit forcément) ; une fin avant le début, ou vidée, est refusée', () => {
  const longer = setEnd(slot, 11 * 60 + 45);
  assert.deepEqual(requestOf(longer), { debut: '2026-12-03T10:00', fin: '2026-12-03T11:45' });
  assert.equal([30, 60, 90, 120, 0].some(minutes => isPicked(longer, minutes)), false, '1 h 45 : aucune pastille enfoncée');
  assert.equal(setEnd(slot, 10 * 60), null, 'la même heure que le début');
  assert.equal(setEnd(slot, 9 * 60), null);
  assert.equal(setEnd(slot, null), null);
  assert.deepEqual(requestOf(setEnd(pickDuration(slot, 0), 12 * 60)), { debut: '2026-12-03T10:00', fin: '2026-12-03T12:00' }, 'depuis « Journée » : le début du geste');
  const fromMonth = draftFrom({ debut: '2026-12-03', fin: '2026-12-03' }, { timed: true });
  assert.deepEqual(requestOf(setEnd(fromMonth, 11 * 60)), { debut: '2026-12-03T10:00', fin: '2026-12-03T11:00' }, 'une case du Mois : 10 h, comme les pastilles');
});

test('les valeurs des champs : « HH:MM » du début et de la fin, vides pour une journée ; une fin après minuit s\'écrit à son heure', () => {
  assert.deepEqual(draftTimes(slot), { start: '10:00', end: '11:00' });
  assert.deepEqual(draftTimes(pickDuration(slot, 0)), { start: '', end: '' });
  assert.deepEqual(draftTimes({ day: '2026-12-03', minute: 23 * 60 + 30, duration: 60 }), { start: '23:30', end: '00:30' });
});

test('les textes des champs : français et anglais, vouvoiement', () => {
  for (const key of ['create.startTime', 'create.endTime', 'create.endBefore', 'create.timeUnreadable']) {
    assert.ok(TEXTS[key]?.fr && TEXTS[key]?.en, key);
    assert.doesNotMatch(TEXTS[key].fr, /\b(tu|ton|ta|tes|t')\b/i, key);
  }
});
