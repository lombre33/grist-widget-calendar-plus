// « Temps passé » à la manière de Google Agenda (maquette E v2 d'Antoine, 04/12/2026) : les totaux d'abord (comparés à la période précédente, moyenne, événements comptés),
// la répartition par valeur (part, écart), le détail ensuite. Pur, sous Node.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { timeRecap, shiftRange } from '../app/recap/time.js';
import { AVERAGE_UNITS, compare, distributionOf, summaryOf } from '../app/recap/summary.js';
import { totalLabel, versusText } from '../app/recap/recap-window.js';
import { I18n } from '../kit/js/i18n.js';
import { TEXTS } from '../app/texts.js';

I18n.add(TEXTS);

const ev = (debut, fin, categorie, extra = {}) => ({ id: Math.random(), debut, fin, avecHeure: true, categorie, couleur: null, ...extra });
const lines = [
  ev('2026-12-01T09:00', '2026-12-01T11:30', 'Réunion'), ev('2026-12-02T14:00', '2026-12-02T17:00', 'Atelier'), ev('2026-12-03T10:00', '2026-12-03T10:30', 'Réunion'),
  ev('2026-12-03', '2026-12-03', 'Congé', { avecHeure: false }), ev('2026-11-24T09:00', '2026-11-24T10:00', 'Réunion'), ev('2026-11-25T09:00', '2026-11-25T15:00', 'Projet'),
  ev('2026-12-01T10:00', '2026-12-01T10:00', 'Vide'),
];
const week = day => timeRecap(lines, { scope: 'semaine', day });

test('l\'écart à la période précédente : en plus, en moins, pareil, rien avant, rien du tout ; le pourcentage n\'a de sens qu\'avec une période d\'avant', () => {
  assert.deepEqual(compare(540, 420), { kind: 'up', minutes: 120, percent: 29 });
  assert.deepEqual(compare(300, 360), { kind: 'down', minutes: 60, percent: 17 });
  assert.deepEqual(compare(60, 60), { kind: 'same', minutes: 0, percent: 0 });
  assert.deepEqual(compare(90, 0), { kind: 'new', minutes: 90, percent: null });
  assert.deepEqual(compare(0, 0), { kind: 'none', minutes: 0, percent: null });
});

test('les totaux : le total, la moyenne par jour, semaine ou mois, les événements comptés (une durée nulle ne compte pas), les journées entières à part', () => {
  const now = week('2026-12-03');
  assert.equal(now.events, 3, 'trois événements à heures ; la journée entière et la durée nulle ne comptent pas');
  const summary = summaryOf(now, week(shiftRange('semaine', '2026-12-03', -1)), 'semaine');
  assert.deepEqual(summary, { total: 360, events: 3, allDay: 1, unit: 'day', average: 51, versus: { kind: 'down', minutes: 60, percent: 14 } }, 'six heures contre sept la semaine d\'avant');
  const month = summaryOf(timeRecap(lines, { scope: 'mois', day: '2026-12-03' }), null, 'mois');
  assert.equal(month.unit, 'week');
  assert.equal(month.average, Math.round(360 / 5), 'décembre 2026 tient sur cinq semaines');
  assert.equal(month.versus.kind, 'new', 'sans période d\'avant, aucun pourcentage inventé');
  assert.deepEqual(AVERAGE_UNITS, { semaine: 'day', mois: 'week', annee: 'month' });
  assert.equal(summaryOf(timeRecap([], { scope: 'annee', day: '2026-12-03' }), null, 'annee').average, 0);
  assert.equal(timeRecap([ev('2026-12-01T23:00', '2026-12-02T01:00', 'x')], { scope: 'semaine', day: '2026-12-03' }).events, 1, 'un événement sur deux jours compte une fois');
});

test('la répartition : part du total, longueur de barre face à la plus grosse valeur, écart à la période précédente par valeur', () => {
  const rows = distributionOf(week('2026-12-03'), week('2026-11-24'));
  assert.deepEqual(rows.map(r => [r.key, r.minutes, r.share]), [['Atelier', 180, 50], ['Réunion', 180, 50]], 'à égalité, par ordre alphabétique');
  const byKey = Object.fromEntries(rows.map(row => [row.key, row]));
  assert.equal(byKey.Réunion.ratio, 1, 'la plus grosse valeur a la barre pleine');
  assert.deepEqual(byKey.Réunion.versus, { kind: 'up', minutes: 120, percent: 200 });
  assert.equal(byKey.Atelier.versus.kind, 'new');
  assert.deepEqual(distributionOf(timeRecap([], { scope: 'semaine', day: '2026-12-03' }), null), []);
  const multi = timeRecap([{ ...ev('2026-12-01T09:00', '2026-12-01T10:00', 'x'), id: 1 }], { scope: 'semaine', day: '2026-12-01', keysOf: () => [{ key: 'A', couleur: null }, { key: 'B', couleur: null }] });
  assert.deepEqual(distributionOf(multi, null).map(r => r.share), [100, 100], 'une ligne à plusieurs valeurs compte pour chacune : chaque part est celle du total, une fois');
});

test('les phrases d\'écart sont dites en français et en anglais, avec la période précédente nommée ; rien à dire quand il n\'y a rien', () => {
  const dit = (versus, scope, short) => versusText(versus, { t: (key, vars) => I18n.t(key, vars), scope, short });
  I18n.setLanguage('fr');
  assert.equal(dit({ kind: 'up', minutes: 120, percent: 29 }, 'semaine'), '+2 h (29 %) par rapport à la semaine précédente');
  assert.equal(dit({ kind: 'down', minutes: 90, percent: 10 }, 'annee'), '−1 h 30 (10 %) par rapport à l\'année précédente');
  assert.equal(dit({ kind: 'up', minutes: 120, percent: 29 }, 'mois', true), '+2 h par rapport au mois précédent');
  assert.equal(dit({ kind: 'new', minutes: 60, percent: null }, 'mois'), 'Aucune heure le mois précédent');
  assert.equal(dit({ kind: 'same', minutes: 0, percent: 0 }, 'semaine'), 'Comme la semaine précédente');
  assert.equal(dit({ kind: 'none', minutes: 0, percent: null }, 'semaine'), '');
  I18n.setLanguage('en');
  assert.equal(dit({ kind: 'up', minutes: 120, percent: 29 }, 'semaine'), '+2 h (29%) compared with the previous week');
  assert.equal(dit({ kind: 'new', minutes: 60, percent: null }, 'annee'), 'No hours the previous year');
  I18n.setLanguage('fr');
});

test('l\'étiquette de la carte « Total » ne dit « Cette semaine » que sur la période en cours : une autre période est nommée sans mentir', () => {
  const dit = (scope, here) => totalLabel({ t: (key, vars) => I18n.t(key, vars), scope, here });
  I18n.setLanguage('fr');
  assert.equal(dit('semaine', true), 'Total · Cette semaine');
  assert.equal(dit('mois', true), 'Total · Ce mois');
  assert.equal(dit('semaine', false), 'Total · Semaine');
  assert.equal(dit('annee', false), 'Total · Année');
  I18n.setLanguage('en');
  assert.equal(dit('mois', true), 'Total · This month');
  assert.equal(dit('mois', false), 'Total · Month');
  I18n.setLanguage('fr');
});
