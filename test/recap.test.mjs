// Le récap du temps passé (retour 5 du 03/12, carte « Dans le widget, affiché ») : durées, colonnes de la période, regroupement par type. Pur, sous Node.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_TYPE, formatMinutes, minutesByDay, recapRange, shiftRange, timeRecap } from '../app/recap/time.js';
import { periodLabel, rangeLabel } from '../app/recap/recap-window.js';

const ev = (debut, fin, categorie = 'Réunion', extra = {}) => ({ id: Math.random(), titre: 'x', debut, fin, avecHeure: true, categorie, couleur: null, ...extra });

test('durée : le même jour, à cheval sur minuit, sur plusieurs jours ; rien pour une journée entière, une fin avant le début ou sans fin', () => {
  assert.deepEqual([...minutesByDay(ev('2026-12-01T09:00', '2026-12-01T10:30'))], [['2026-12-01', 90]]);
  assert.deepEqual([...minutesByDay(ev('2026-12-01T23:00', '2026-12-02T01:15'))], [['2026-12-01', 60], ['2026-12-02', 75]]);
  assert.deepEqual([...minutesByDay(ev('2026-12-01T22:00', '2026-12-03T02:00'))], [['2026-12-01', 120], ['2026-12-02', 1440], ['2026-12-03', 120]]);
  assert.deepEqual([...minutesByDay(ev('2026-12-01', '2026-12-01', 'x', { avecHeure: false }))], []);
  assert.deepEqual([...minutesByDay(ev('2026-12-01T10:00', '2026-12-01T09:00'))], []);
  assert.deepEqual([...minutesByDay(ev('2026-12-01T10:00', '2026-12-01T10:00'))], []);
  assert.deepEqual([...minutesByDay(ev('2026-12-01T10:00', null))], []);
  assert.deepEqual([...minutesByDay(ev('2026-12-02T10:00', '2026-12-01T11:00'))], []);
});

test('colonnes : sept jours du lundi, les semaines d\'un mois coupées au mois, les douze mois d\'une année', () => {
  const week = recapRange('semaine', '2026-12-03');
  assert.equal(week.from, '2026-11-30');
  assert.equal(week.to, '2026-12-06');
  assert.equal(week.periods.length, 7);
  const month = recapRange('mois', '2026-12-17');
  assert.deepEqual(month.periods.map(p => [p.from, p.to, p.week]), [['2026-12-01', '2026-12-06', 49], ['2026-12-07', '2026-12-13', 50], ['2026-12-14', '2026-12-20', 51], ['2026-12-21', '2026-12-27', 52], ['2026-12-28', '2026-12-31', 53]]);
  const year = recapRange('annee', '2026-06-10');
  assert.equal(year.periods.length, 12);
  assert.deepEqual([year.periods[1].from, year.periods[1].to], ['2026-02-01', '2026-02-28']);
  assert.equal(shiftRange('semaine', '2026-12-03', 1), '2026-12-07');
  assert.equal(shiftRange('mois', '2026-12-17', 1), '2027-01-01');
  assert.equal(shiftRange('annee', '2026-12-17', -1), '2025-01-01');
});

test('récap : par type, par jour ; les types par temps décroissant, « sans type » à la fin ; totaux ; journées entières comptées à part ; hors période ignoré', () => {
  const lines = [
    ev('2026-11-30T09:00', '2026-11-30T10:00', 'Réunion'),
    ev('2026-12-01T09:00', '2026-12-01T12:00', 'Projet', { couleur: { fond: '#eee', texte: '#111' } }),
    ev('2026-12-01T14:00', '2026-12-01T14:30', 'Réunion'),
    ev('2026-12-02T08:00', '2026-12-02T08:45', ''),
    ev('2026-12-03', '2026-12-03', 'Congé', { avecHeure: false }),
    ev('2026-12-09T09:00', '2026-12-09T10:00', 'Réunion'),
    ev('2026-11-29T23:00', '2026-11-30T01:00', 'Projet'),
  ];
  const recap = timeRecap(lines, { scope: 'semaine', day: '2026-12-03' });
  assert.deepEqual(recap.groups.map(g => [g.key, g.total]), [['Projet', 240], ['Réunion', 90], [NO_TYPE, 45]]);
  assert.deepEqual(recap.groups[0].cells, [60, 180, 0, 0, 0, 0, 0], 'la part d\'avant le lundi ne compte pas');
  assert.deepEqual(recap.groups[0].couleur, { fond: '#eee', texte: '#111' });
  assert.deepEqual(recap.totals, [120, 210, 45, 0, 0, 0, 0]);
  assert.equal(recap.total, 375);
  assert.equal(recap.allDay, 1);
  const month = timeRecap(lines, { scope: 'mois', day: '2026-12-03' });
  assert.deepEqual(month.groups.find(g => g.key === 'Réunion').cells, [30, 60, 0, 0, 0]);
  assert.deepEqual(timeRecap([], { scope: 'annee', day: '2026-12-03' }).groups, []);
  assert.deepEqual(timeRecap(undefined, { scope: 'semaine', day: '2026-12-03' }).total, 0);
});

test('affichage : heures et minutes, noms des colonnes et de la période en français et en anglais', () => {
  assert.equal(formatMinutes(0), '–');
  assert.equal(formatMinutes(45), '45 min');
  assert.equal(formatMinutes(60), '1 h');
  assert.equal(formatMinutes(95), '1 h 35');
  assert.equal(formatMinutes(605), '10 h 05');
  const week = recapRange('semaine', '2026-12-03');
  assert.match(periodLabel('semaine', week.periods[0], 'fr'), /lun.*30/);
  assert.match(periodLabel('semaine', week.periods[0], 'en'), /Mon.*30/);
  assert.equal(periodLabel('mois', { week: 49 }, 'fr'), 'S49');
  assert.equal(periodLabel('mois', { week: 49 }, 'en'), 'W49');
  assert.match(periodLabel('annee', { from: '2026-01-01' }, 'fr'), /janv/);
  assert.match(rangeLabel('semaine', week, 'fr'), /30 nov.*6 déc.* 2026/);
  assert.match(rangeLabel('mois', recapRange('mois', '2026-12-03'), 'fr'), /décembre 2026/);
  assert.equal(rangeLabel('annee', recapRange('annee', '2026-12-03'), 'fr'), '2026');
});
