// Retour d'Antoine du 04/12/2026 (point 10) : « quand on clique sur Créer un événement, on ne peut pas changer la date ». La bulle de création a désormais un champ « Jour » et un
// champ « Jusqu'au » (plusieurs jours, journée entière). Ces tests gardent le brouillon (app/bubble/draft.js) ; le geste dans la bulle est gardé par test/navigateur/creation.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { draftFrom, pickDuration, requestOf, setDay, setEnd, setEndDay, setStart } from '../app/bubble/draft.js';
import { weekdayOf } from '../app/bubble/when.js';

const journee = draftFrom({ debut: '2026-12-04', fin: '2026-12-04' }, { timed: true });
const creneau = draftFrom({ debut: '2026-12-04T09:30', fin: '2026-12-04T10:30' }, { timed: true });

test('setDay : un autre jour garde l\'heure et la durée du créneau', () => {
  assert.deepEqual(setDay(creneau, '2026-12-10'), { ...creneau, day: '2026-12-10' });
  assert.deepEqual(requestOf(setDay(creneau, '2026-12-10')), { debut: '2026-12-10T09:30', fin: '2026-12-10T10:30' });
});

test('setDay : un jour vide ou illisible est refusé (null), le brouillon ne change pas', () => {
  for (const day of ['', null, undefined, '04/12/2026', '2026-13-40x']) assert.equal(setDay(creneau, day), null, String(day));
});

test('setDay : plusieurs jours se déplacent ensemble, l\'écart est gardé', () => {
  const trois = setEndDay(journee, '2026-12-06');
  const deplace = setDay(trois, '2026-12-30');
  assert.deepEqual(requestOf(deplace), { debut: '2026-12-30', fin: '2027-01-01' });
});

test('setEndDay : une journée devient plusieurs jours ; le même jour la ramène à une journée', () => {
  const trois = setEndDay(journee, '2026-12-06');
  assert.deepEqual(requestOf(trois), { debut: '2026-12-04', fin: '2026-12-06' });
  assert.deepEqual(setEndDay(trois, '2026-12-04'), journee);
  assert.deepEqual(requestOf(setEndDay(trois, '2026-12-04')), { debut: '2026-12-04', fin: '2026-12-04' });
});

test('setEndDay : une fin avant le début, vide ou illisible est refusée (null)', () => {
  for (const day of ['2026-12-03', '', null, 'demain']) assert.equal(setEndDay(journee, day), null, String(day));
});

test('draftFrom : une sélection de plusieurs cases du Mois garde ses jours', () => {
  const draft = draftFrom({ debut: '2026-12-04', fin: '2026-12-07' }, { timed: true });
  assert.equal(draft.endDay, '2026-12-07');
  assert.deepEqual(requestOf(draft), { debut: '2026-12-04', fin: '2026-12-07' });
  assert.equal(draftFrom({ debut: '2026-12-04', fin: '2026-12-04' }, { timed: true }).endDay, undefined);
});

test('une heure ou une durée choisie ramène plusieurs jours à un seul (un créneau tient dans sa journée)', () => {
  const trois = setEndDay(journee, '2026-12-06');
  assert.equal(pickDuration(trois, 60).endDay, undefined);
  assert.equal(setStart(trois, 600)?.endDay, undefined);
  assert.equal(setEnd(setStart(trois, 600), 660)?.endDay, undefined);
});

test('weekdayOf : le jour de la semaine écrit à côté du champ de date, en français et en anglais', () => {
  assert.equal(weekdayOf('2026-12-04', 'fr'), 'vendredi');
  assert.equal(weekdayOf('2026-12-04', 'en'), 'Friday');
  assert.equal(weekdayOf('', 'fr'), '');
  assert.equal(weekdayOf(null, 'fr'), '');
});
