// La période de la fenêtre « Exporter » (app/export/period.js, point 9 du porteur du 04/12 : le mois par défaut, la semaine, le trimestre, l'année ou des dates au choix) et
// l'export .ics d'une période (export-host.js : les lignes passées, le nom de l'agenda et de la période dans le fichier). La fenêtre elle-même se mesure dans le navigateur
// (test/navigateur/export.test.mjs) et dans un vrai Grist (test/grist/recette.cjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PERIOD, PERIODS, anchorDay, linesIn, periodName, periodRange, shiftPeriod } from '../app/export/period.js';
import { createIcsExport } from '../app/export/export-host.js';
import { toIcs } from '../app/export/ics.js';
import { EXPORT_TEXTS } from '../app/export/texts.js';
import { TEXTS } from '../app/texts.js';
import { ELEMENTS } from '../app/ui/profile.js';

test('les périodes : le mois par défaut, puis la semaine, le trimestre, l\'année et les dates au choix', () => {
  assert.equal(DEFAULT_PERIOD, 'mois');
  assert.deepEqual(PERIODS, ['semaine', 'mois', 'trimestre', 'annee', 'dates']);
});

test('periodRange : le mois, la semaine (lundi, dimanche ou samedi en premier), le trimestre, l\'année', () => {
  assert.deepEqual(periodRange('mois', '2026-12-04'), { from: '2026-12-01', to: '2026-12-31' });
  assert.deepEqual(periodRange('mois', '2028-02-10'), { from: '2028-02-01', to: '2028-02-29' }, 'février d\'une année bissextile');
  assert.deepEqual(periodRange('semaine', '2026-12-04'), { from: '2026-11-30', to: '2026-12-06' });
  assert.deepEqual(periodRange('semaine', '2026-12-04', { firstDay: 0 }), { from: '2026-11-29', to: '2026-12-05' });
  assert.deepEqual(periodRange('semaine', '2026-12-04', { firstDay: 6 }), { from: '2026-11-28', to: '2026-12-04' });
  assert.deepEqual(periodRange('trimestre', '2026-12-04'), { from: '2026-10-01', to: '2026-12-31' });
  assert.deepEqual(periodRange('trimestre', '2027-01-01'), { from: '2027-01-01', to: '2027-03-31' });
  assert.deepEqual(periodRange('trimestre', '2026-06-30'), { from: '2026-04-01', to: '2026-06-30' });
  assert.deepEqual(periodRange('trimestre', '2026-08-15'), { from: '2026-07-01', to: '2026-09-30' });
  assert.deepEqual(periodRange('annee', '2026-12-04'), { from: '2026-01-01', to: '2026-12-31' });
  assert.deepEqual(periodRange('inconnue', '2026-12-04'), { from: '2026-12-01', to: '2026-12-31' }, 'une période inconnue vaut le mois');
  assert.equal(periodRange('mois', null), null, 'sans jour, pas de période');
});

test('periodRange : les dates au choix, remises dans l\'ordre ; null tant qu\'il en manque une', () => {
  assert.deepEqual(periodRange('dates', '2026-12-04', { custom: { from: '2026-12-03', to: '2026-12-18' } }), { from: '2026-12-03', to: '2026-12-18' });
  assert.deepEqual(periodRange('dates', null, { custom: { from: '2026-12-18', to: '2026-12-03' } }), { from: '2026-12-03', to: '2026-12-18' });
  assert.equal(periodRange('dates', '2026-12-04', { custom: { from: '2026-12-03', to: '' } }), null);
  assert.equal(periodRange('dates', '2026-12-04', { custom: null }), null);
});

test('shiftPeriod : la période d\'avant ou d\'après, à cheval sur deux années ; les dates au choix ne bougent pas', () => {
  assert.equal(shiftPeriod('mois', '2026-12-31', 1), '2027-01-01');
  assert.equal(shiftPeriod('mois', '2026-01-31', -1), '2025-12-01');
  assert.equal(shiftPeriod('semaine', '2026-12-04', 1), '2026-12-07');
  assert.equal(shiftPeriod('semaine', '2026-12-04', -1, { firstDay: 0 }), '2026-11-22');
  assert.equal(shiftPeriod('trimestre', '2026-11-20', 1), '2027-01-01');
  assert.equal(shiftPeriod('trimestre', '2026-02-20', -1), '2025-10-01');
  assert.equal(shiftPeriod('annee', '2026-12-04', -1), '2025-01-01');
  assert.equal(shiftPeriod('dates', '2026-12-04', 1), '2026-12-04');
});

test('periodName : le nom de la période dans la langue de l\'app', () => {
  const name = (kind, day, language, options) => periodName(kind, periodRange(kind, day, options), language);
  assert.equal(name('mois', '2026-12-04', 'fr'), 'Décembre 2026', 'une capitale, comme le titre de la barre');
  assert.equal(name('mois', '2026-12-04', 'en'), 'December 2026');
  assert.equal(name('semaine', '2026-12-04', 'fr'), '30 nov. – 6 décembre 2026 · S49');
  assert.equal(name('semaine', '2026-12-04', 'en'), 'Nov 30 – Dec 6, 2026 · W49');
  assert.equal(name('trimestre', '2026-12-04', 'fr'), '4e trimestre 2026');
  assert.equal(name('trimestre', '2027-02-04', 'fr'), '1er trimestre 2027');
  assert.equal(name('trimestre', '2026-12-04', 'en'), 'Q4 2026');
  assert.equal(name('annee', '2026-12-04', 'fr'), '2026');
  assert.equal(periodName('dates', { from: '2026-12-03', to: '2026-12-18' }, 'fr'), '3 – 18 décembre 2026');
  assert.equal(periodName('dates', { from: '2026-12-03', to: '2027-01-08' }, 'fr'), '3 déc. 2026 – 8 janvier 2027');
  assert.equal(periodName('dates', { from: '2026-12-04', to: '2026-12-04' }, 'fr'), '4 décembre 2026');
  assert.equal(name('mois', '2027-04-01', 'fr'), 'Avril 2027');
  assert.equal(periodName('dates', { from: '2026-12-04', to: '2026-12-04' }, 'en'), 'December 4, 2026');
  assert.equal(periodName('dates', null, 'fr'), '');
});

test('linesIn : les événements qui touchent la période ; un « Sans date » n\'est d\'aucune période ; une fin avant le début vaut le premier jour', () => {
  const lines = [
    { id: 1, debut: '2026-11-30T09:00', fin: '2026-12-01T10:00' }, // à cheval : dedans
    { id: 2, debut: '2026-12-31', fin: null }, // dernier jour : dedans
    { id: 3, debut: '2027-01-01', fin: '2027-01-02' }, // après
    { id: 4, debut: '2026-11-28', fin: '2026-11-30' }, // avant
    { id: 5, debut: null, fin: null }, // Sans date
    { id: 6, debut: '2026-12-10', fin: '2026-12-02' }, // fin avant le début
    { id: '7@2026-12-15', debut: '2026-12-15T10:00', fin: '2026-12-15T11:00', occurrence: true }, // une occurrence
  ];
  assert.deepEqual(linesIn(lines, { from: '2026-12-01', to: '2026-12-31' }).map(l => l.id), [1, 2, 6, '7@2026-12-15']);
  assert.deepEqual(linesIn(lines, null), []);
  assert.deepEqual(linesIn(null, { from: '2026-12-01', to: '2026-12-31' }), []);
});

test('anchorDay : le jour courant du calendrier ; à défaut aujourd\'hui s\'il est montré, sinon le milieu de la période montrée', () => {
  assert.equal(anchorDay({ jourCourant: '2027-01-15', debut: '2026-12-28', fin: '2027-02-07' }, '2026-12-04'), '2027-01-15');
  assert.equal(anchorDay({ debut: '2026-11-30', fin: '2027-01-10' }, '2026-12-04'), '2026-12-04');
  assert.equal(anchorDay({ debut: '2026-12-28', fin: '2027-02-07' }, '2026-12-04'), '2027-01-17', 'la grille de janvier commence en décembre : son milieu est en janvier');
  assert.equal(anchorDay(null, '2026-12-04'), '2026-12-04');
  assert.equal(anchorDay({ debut: '2026-12-10', fin: '2026-12-01' }, '2026-12-04'), '2026-12-04');
});

test('l\'export .ics d\'une période : les lignes passées, le nom de l\'agenda dans le fichier, et la période dans son nom ; l\'identifiant reste celui de la table', async () => {
  const saved = [];
  const flashes = [];
  const all = [{ id: 1, titre: 'A', debut: '2026-12-02' }, { id: 2, titre: 'B', debut: '2027-01-05' }];
  const exporter = createIcsExport({ lines: () => all, zone: () => 'UTC', source: () => 'Calendrier_Events', name: () => 'Agenda d\'événements innovation',
    flash: (key, options = {}) => flashes.push([key, options.vars ?? null]), save: (text, file) => saved.push([file, text]) });
  assert.equal(exporter.problem([]), 'export.empty');
  assert.equal(exporter.problem([all[0]]), null);
  await exporter.run({ lines: [all[0]], label: 'décembre 2026' });
  const [file, text] = saved[0];
  assert.equal(file, 'Agenda-d-evenements-innovation-decembre-2026.ics');
  assert.ok(text.includes('X-WR-CALNAME:Agenda d\'événements innovation\r\n'), 'le nom que la personne voit, jamais Calendrier_Events');
  assert.ok(!text.includes('X-WR-CALNAME:Calendrier_Events'));
  assert.ok(text.includes('UID:Calendrier_Events-1@'), 'l\'identifiant stable ne change pas : un nouvel import met à jour au lieu de doubler');
  assert.equal((text.match(/BEGIN:VEVENT/g) ?? []).length, 1, 'seule la ligne de la période');
  assert.deepEqual(flashes.at(-1), ['export.done', { n: 1, skipped: 0 }]);
  assert.ok(toIcs([], { source: 'T' }).text.includes('X-WR-CALNAME:T'), 'sans nom, celui de la table');
  await exporter.run({ lines: [all[0]], label: '30 nov. – 6 décembre 2026 · S49' });
  assert.equal(saved[1][0], 'Agenda-d-evenements-innovation-30-nov-6-decembre-2026-S49.ics', 'ni point ni tiret doublé dans le nom');
});

test('les textes de « Exporter » : en français et en anglais, sans nom technique ; l\'élément « Exporter » du profil est dans la barre', () => {
  for (const [key, value] of Object.entries(EXPORT_TEXTS)) {
    assert.ok(value.fr && value.en, key);
    assert.doesNotMatch(value.fr + value.en, /Calendrier_|cal_|undefined/, key);
    assert.equal(TEXTS[key], value, `${key} est repris par app/texts.js`);
  }
  for (const p of PERIODS) assert.ok(EXPORT_TEXTS[`export.p.${p}`], p);
  assert.equal(TEXTS['menu.export'].fr, 'Exporter…');
  assert.deepEqual(ELEMENTS.find(e => e.key === 'export'), { key: 'export', group: 'bar' });
});
