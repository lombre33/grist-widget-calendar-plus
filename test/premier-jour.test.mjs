// Le premier jour de la semaine (retour d'Antoine du 03/12) : un choix d'affichage (lundi, dimanche, samedi), donné au module (`debutSemaine`) et au mini-mois du volet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_DISPLAY, FIRST_DAYS, cleanDisplay, moduleOptions, setFirstDay } from '../app/bar/display.js';
import { viewMenuItems } from '../app/bar/view-menu.js';
import { miniMonth, shownDays } from '../app/side/month.js';
import { weekdayLetters } from '../app/side/views.js';

test('choix d\'affichage : lundi par défaut ; lundi, dimanche ou samedi gardés ; un autre jour, une valeur abîmée reprennent lundi', () => {
  assert.equal(DEFAULT_DISPLAY.firstDay, 1);
  assert.deepEqual(FIRST_DAYS, [1, 0, 6]);
  assert.equal(cleanDisplay({ firstDay: 0 }).firstDay, 0);
  assert.equal(cleanDisplay({ firstDay: 6 }).firstDay, 6);
  assert.equal(cleanDisplay({ firstDay: 3 }).firstDay, 1);
  assert.equal(cleanDisplay({ firstDay: '0' }).firstDay, 1);
  assert.equal(setFirstDay(DEFAULT_DISPLAY, 0).firstDay, 0);
  assert.equal(setFirstDay(DEFAULT_DISPLAY, 4), DEFAULT_DISPLAY, 'un jour non proposé : rien ne change');
  assert.equal(moduleOptions(DEFAULT_DISPLAY).debutSemaine, 1);
  assert.equal(moduleOptions(setFirstDay(DEFAULT_DISPLAY, 0)).debutSemaine, 0);
});

test('le menu des vues : « La semaine commence le » avec ses trois jours, le choix rend les choix d\'affichage neufs', () => {
  const t = (key, vars) => (vars ? `${key} ${JSON.stringify(vars)}` : key);
  const seen = [];
  const items = viewMenuItems({ t, language: 'fr', view: 'semaine', display: DEFAULT_DISPLAY, onView: () => {}, onDisplay: next => seen.push(next) });
  const row = items.find(item => item.radios?.label === 'views.firstDay');
  assert.ok(row, 'la ligne est là');
  assert.equal(row.radios.value, '1');
  assert.deepEqual(row.radios.options.map(o => [o.value, o.label]), [['1', 'views.firstDay1'], ['0', 'views.firstDay0'], ['6', 'views.firstDay6']]);
  row.radios.onPick('0');
  assert.equal(seen.at(-1).firstDay, 0);
});

test('le mini-mois : la semaine commence au jour choisi (lignes, initiales, semaine montrée)', () => {
  const lundi = miniMonth('2026-12-03', { today: '2026-12-03', view: 'semaine', current: '2026-12-03' });
  assert.equal(lundi.weeks[0].days[0].day, '2026-11-30', 'décembre 2026 commence un mardi : la ligne part du lundi 30 novembre');
  const dimanche = miniMonth('2026-12-03', { today: '2026-12-03', view: 'semaine', current: '2026-12-03', firstDay: 0 });
  assert.equal(dimanche.weeks[0].days[0].day, '2026-11-29');
  assert.deepEqual(shownDays('semaine', '2026-12-03', 0), ['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
  assert.deepEqual(weekdayLetters('fr'), ['L', 'M', 'M', 'J', 'V', 'S', 'D']);
  assert.deepEqual(weekdayLetters('fr', 0), ['D', 'L', 'M', 'M', 'J', 'V', 'S']);
  assert.deepEqual(weekdayLetters('en', 6), ['S', 'S', 'M', 'T', 'W', 'T', 'F']);
});
