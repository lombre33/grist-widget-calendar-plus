// Les événements périodiques (app/repeat/, demande d'Antoine du 03/12/2026) : les colonnes « Répétition » et « Fin de la répétition » reconnues ou créées au premier geste, les
// occurrences dépliées sur une fenêtre, une occurrence qui ouvre et déplace sa série, Annuler / Rétablir, l'export .ics. Ce que Grist envoie vraiment se mesure dans le labo
// (test/grist/essais-repetition.cjs) ; ici, un port d'essai au format déjà mesuré (fetchTable en colonnes, dates en secondes).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHOIX_DE_REPETITION as REPEAT_CHOICES, regleDe as ruleOf } from '../kit/js/calendrier/noyau/repetitions.js';
import {
  addRuleColumnAction, addUntilColumnAction, choiceLabel, expandAll, expandLine, needsRecenter, occurrenceLine, occurrenceOfId, repeatColumnsOf, repeatColumnsPlan,
  repeatWindow, ruleValue, seriesIdOf, seriesMove, seriesOf, untilOf, withRepeat,
} from '../app/repeat/repeat-model.js';
import { repeatProblem } from '../app/repeat/repeat-source.js';
import { repeatSummary } from '../app/repeat/repeat-card.js';
import { REPEAT_TEXTS } from '../app/repeat/repeat-texts.js';
import { gristShellAdapter, lineOf, moveRefusal, repeatRefusal } from '../app/grist/shell-adapter.js';
import { trashRefusal } from '../app/trash/trash-host.js';
import { filterLines } from '../app/side/filters.js';
import { ruleLine, toIcs } from '../app/export/ics.js';
import { createSource } from '../app/grist/source.js';
import { refusalReason } from '../app/grist/entries.js';
import { TEXTS } from '../app/texts.js';
import { recognize } from '../app/grist/mapping.js';
import { attributeColumns } from '../app/side/attributes.js';

const col = (id, type, more = {}) => ({ id, label: more.label ?? id, type, isFormula: false, choices: [], ...more });
const utc = (y, m, d) => Date.UTC(y, m - 1, d) / 1000;
const weekly = { key: 'weekly', rrule: 'FREQ=WEEKLY', text: 'Chaque semaine', until: null };

test('les colonnes : reconnues par leur nom (français ou anglais) et leur type ; « Jusqu\'au » seul reste la colonne Fin, jamais la fin de la répétition', () => {
  const found = repeatColumnsOf([col('Titre', 'Text'), col('Repetition', 'Choice', { label: 'Répétition' }), col('Fin_de_la_repetition', 'Date', { label: 'Fin de la répétition' })]);
  assert.deepEqual([found.rule.id, found.until.id], ['Repetition', 'Fin_de_la_repetition']);
  assert.deepEqual(Object.values(repeatColumnsOf([col('Repeat', 'Text'), col('RepeatUntil', 'DateTime:UTC')])).map(c => c.id), ['Repeat', 'RepeatUntil']);
  assert.equal(repeatColumnsOf([col('Recurrence', 'Choice')]).rule.id, 'Recurrence');
  assert.deepEqual(repeatColumnsOf([col('Jusqu_au', 'Date', { label: 'Jusqu\'au' }), col('Repetition', 'Date')]), { rule: null, until: null }, 'une Date ne dit pas la règle ; « Jusqu\'au » est un nom de Fin');
  assert.equal(recognize([col('Titre', 'Text'), col('Debut', 'Date'), col('Fin_de_la_repetition', 'Date', { label: 'Fin de la répétition' })]).mapping.end, null, 'la colonne créée n\'est jamais prise pour la Fin');
});

test('la règle d\'une cellule : les choix proposés dans les deux langues, les façons courantes de l\'écrire, une règle RRULE ; un texte inconnu se dit, le vide n\'en est pas une', () => {
  assert.deepEqual(ruleOf('Chaque semaine'), { key: 'weekly', rrule: 'FREQ=WEEKLY', text: 'Chaque semaine' });
  assert.equal(ruleOf('Weekly').key, 'weekly');
  assert.equal(ruleOf('hebdomadaire').key, 'weekly');
  assert.equal(ruleOf('Jours ouvrés').rrule, 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR');
  assert.equal(ruleOf('une semaine sur deux').key, 'biweekly');
  assert.equal(ruleOf('chaque année').key, 'yearly');
  assert.deepEqual(ruleOf('RRULE:FREQ=MONTHLY;BYDAY=1MO'), { key: null, rrule: 'FREQ=MONTHLY;BYDAY=1MO', text: 'RRULE:FREQ=MONTHLY;BYDAY=1MO' });
  assert.equal(ruleOf('freq=daily').key, 'daily', 'une règle qui est un choix proposé en prend la clé');
  assert.deepEqual(ruleOf('Le mardi'), { key: null, rrule: null, text: 'Le mardi', inconnue: true });
  for (const empty of ['', '   ', null, undefined]) assert.equal(ruleOf(empty), null);
  assert.equal(choiceLabel('monthly', 'en'), 'Monthly');
  assert.equal(choiceLabel('monthly', 'fr'), 'Chaque mois');
  assert.equal(untilOf(utc(2027, 3, 31), 'Date'), '2027-03-31');
  assert.equal(untilOf(null, 'Date'), null);
});

test('chaque ligne garde sa répétition (et sa fin) ; sans colonne, rien ne change', () => {
  const rows = [{ id: 1, R: 'Chaque jour', F: utc(2026, 12, 20) }, { id: 2, R: '', F: null }, { id: 3, R: 'Weekly', F: null }];
  const series = seriesOf(rows, { rule: col('R', 'Choice'), until: col('F', 'Date') });
  assert.deepEqual([...series.keys()], [1, 3]);
  assert.equal(series.get(1).until, '2026-12-20');
  const lines = [{ id: 1, debut: '2026-12-01' }, { id: 2, debut: '2026-12-02' }];
  assert.equal(withRepeat(lines, series)[0].repetition.key, 'daily');
  assert.equal(withRepeat(lines, series)[1].repetition, undefined);
  assert.equal(withRepeat(lines, seriesOf(rows, {})), lines);
});

test('le dépliage : la ligne d\'abord (sa date de Grist), puis une occurrence par semaine dans la fenêtre, de la même durée et à la même heure ; la fin de la répétition l\'arrête', () => {
  const base = { id: 7, titre: 'Point équipe', debut: '2026-12-01T09:30', fin: '2026-12-01T10:30', modifiable: true, repetition: weekly };
  const lines = expandLine(base, { from: '2026-11-01', to: '2026-12-31' });
  assert.deepEqual(lines.map(l => l.id), [7, '7@2026-12-08', '7@2026-12-15', '7@2026-12-22', '7@2026-12-29']);
  assert.deepEqual([lines[2].debut, lines[2].fin], ['2026-12-15T09:30', '2026-12-15T10:30']);
  assert.deepEqual(lines[2].serie, { id: 7, debut: '2026-12-01T09:30', fin: '2026-12-01T10:30' });
  assert.equal(lines[2].occurrence, '2026-12-15');
  assert.equal(lines[2].modifiable, true, 'une occurrence se glisse : sa série suit');
  const until = expandLine({ ...base, repetition: { ...weekly, until: '2026-12-15' } }, { from: '2026-11-01', to: '2026-12-31' });
  assert.deepEqual(until.map(l => l.id), [7, '7@2026-12-08', '7@2026-12-15'], 'le dernier jour compte');
});

test('le dépliage : journées de plusieurs jours, jours ouvrés, fin de mois, et une série commencée il y a longtemps montrée seulement dans la fenêtre', () => {
  const days = expandLine({ id: 1, debut: '2026-12-07', fin: '2026-12-08', repetition: weekly }, { from: '2026-12-01', to: '2026-12-20' });
  assert.deepEqual(days.map(l => [l.debut, l.fin]), [['2026-12-07', '2026-12-08'], ['2026-12-14', '2026-12-15']]);
  const work = expandLine({ id: 2, debut: '2026-12-04', fin: null, repetition: ruleOf('Jours ouvrés') }, { from: '2026-12-01', to: '2026-12-10' });
  assert.deepEqual(work.map(l => l.debut), ['2026-12-04', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10'], 'ni samedi ni dimanche');
  const month = expandLine({ id: 3, debut: '2027-01-31', fin: null, repetition: ruleOf('Chaque mois') }, { from: '2027-01-01', to: '2027-05-31' });
  assert.deepEqual(month.map(l => l.debut), ['2027-01-31', '2027-03-31', '2027-05-31'], 'un mois sans 31 n\'en a pas (comme Google et la norme)');
  const old = expandLine({ id: 4, debut: '2020-01-01', fin: null, repetition: ruleOf('Chaque jour') }, repeatWindow('2026-12-03'));
  assert.equal(old[0].id, 4, 'la ligne elle-même reste, même hors de la fenêtre');
  assert.equal(old[1].debut, '2025-10-29', 'la première occurrence montrée ouvre la fenêtre');
  assert.equal(old.at(-1).debut, '2028-01-07');
  assert.deepEqual(expandLine({ id: 5, debut: null, repetition: weekly }, { from: '2026-01-01', to: '2026-12-31' }).length, 1, 'sans date, rien à déplier');
  assert.deepEqual(expandLine({ id: 6, debut: '2026-12-01', repetition: ruleOf('Le mardi') }, { from: '2026-01-01', to: '2026-12-31' }).length, 1, 'un texte inconnu : une fois');
  assert.equal(expandAll([{ id: 8, debut: '2026-12-01' }, { id: 9, debut: '2026-12-01', repetition: ruleOf('Chaque jour') }], { from: '2026-12-01', to: '2026-12-03' }).length, 4);
});

test('une occurrence : son identifiant donne sa ligne et son jour ; refaite depuis sa série ; tout autre identifiant reste tel quel', () => {
  assert.deepEqual(occurrenceOfId('12@2026-12-10'), { rowId: 12, day: '2026-12-10' });
  assert.equal(occurrenceOfId('12@2026-02-30'), null);
  assert.equal(occurrenceOfId(12), null);
  assert.equal(seriesIdOf('12@2026-12-10'), 12);
  assert.equal(seriesIdOf(5), 5);
  assert.equal(seriesIdOf('ics:1:3'), 'ics:1:3');
  const line = occurrenceLine({ id: 12, debut: '2026-12-03T14:00', fin: '2026-12-03T15:00', repetition: weekly }, '2026-12-10');
  assert.deepEqual([line.id, line.debut, line.fin], ['12@2026-12-10', '2026-12-10T14:00', '2026-12-10T15:00']);
});

test('glisser une occurrence : toute la série se décale du même écart, à la nouvelle heure et avec la nouvelle durée ; une ligne simple garde ses dates', () => {
  const occurrence = occurrenceLine({ id: 3, debut: '2026-12-01T09:00', fin: '2026-12-01T10:00', repetition: weekly }, '2026-12-15');
  assert.deepEqual(seriesMove(occurrence, { debut: '2026-12-16T09:00', fin: '2026-12-16T10:00' }), { debut: '2026-12-02T09:00', fin: '2026-12-02T10:00' }, 'un jour plus tard');
  assert.deepEqual(seriesMove(occurrence, { debut: '2026-12-15T11:00', fin: '2026-12-15T12:30' }), { debut: '2026-12-01T11:00', fin: '2026-12-01T12:30' }, 'même jour, autre heure');
  assert.deepEqual(seriesMove(occurrence, { debut: '2026-12-15', fin: null }), { debut: '2026-12-01', fin: null }, 'posée en journée');
  assert.deepEqual(seriesMove({ id: 3, debut: '2026-12-01' }, { debut: '2026-12-05', fin: null }), { debut: '2026-12-05', fin: null });
});

test('la fenêtre dépliée : 400 jours de part et d\'autre du jour montré ; elle se recentre au-delà de 200 jours', () => {
  assert.deepEqual(repeatWindow('2026-12-03'), { from: '2025-10-29', to: '2028-01-07' });
  assert.equal(needsRecenter(null, '2026-12-03'), true);
  assert.equal(needsRecenter('2026-12-03', '2027-06-01'), false);
  assert.equal(needsRecenter('2026-12-03', '2027-07-01'), true);
  assert.equal(needsRecenter('2026-12-03', undefined), false);
});

test('les colonnes à créer : identifiants anglais dans les tables de Calendrier+ (libellé dans la langue), sinon dans la langue ; « Répétition » est une colonne Choix', () => {
  assert.deepEqual(repeatColumnsPlan('Calendrier_Events', 'fr'), { rule: { id: 'Repeat', label: 'Répétition' }, until: { id: 'RepeatUntil', label: 'Fin de la répétition' } });
  assert.deepEqual(repeatColumnsPlan('Calendrier_Events', 'en').rule, { id: 'Repeat', label: 'Repeat' });
  assert.deepEqual(repeatColumnsPlan('Evenements', 'fr'), { rule: { id: 'Repetition', label: 'Répétition' }, until: { id: 'Fin_de_la_repetition', label: 'Fin de la répétition' } });
  assert.deepEqual(repeatColumnsPlan('Events', 'en').until, { id: 'Repeat_until', label: 'Repeat until' });
  const add = addRuleColumnAction('Evenements', { id: 'Repetition', label: 'Répétition' }, 'fr');
  assert.deepEqual(add.slice(0, 3), ['AddColumn', 'Evenements', 'Repetition']);
  assert.deepEqual(JSON.parse(add[3].widgetOptions).choices, ['Chaque jour', 'Jours ouvrés', 'Chaque semaine', 'Toutes les 2 semaines', 'Chaque mois', 'Chaque année']);
  assert.equal(add[3].type, 'Choice');
  assert.equal(add[3].untieColIdFromLabel, undefined, 'Grist l\'ignore dans AddColumn (mesuré dans le labo)');
  assert.deepEqual(addUntilColumnAction('Events', { id: 'Repeat_until', label: 'Repeat until' }), ['AddColumn', 'Events', 'Repeat_until', { type: 'Date', label: 'Repeat until', isFormula: false }]);
});

test('la valeur écrite : le choix de la colonne qui dit cette répétition, dans n\'importe quelle langue, sinon le texte de l\'interface ; « Ne se répète pas » vide la cellule', () => {
  const english = col('Repeat', 'Choice', { choices: [{ value: 'Daily' }, { value: 'Weekly' }] });
  assert.equal(ruleValue(english, 'weekly', 'fr'), 'Weekly', 'la colonne a déjà ses mots');
  assert.equal(ruleValue(english, 'monthly', 'fr'), 'Chaque mois');
  assert.equal(ruleValue(null, 'yearly', 'en'), 'Yearly');
  assert.equal(ruleValue(english, null, 'fr'), '');
  assert.deepEqual(REPEAT_CHOICES.map(c => c.key), ['daily', 'weekdays', 'weekly', 'biweekly', 'monthly', 'yearly']);
});

test('les raisons de refuser : une formule grise la règle (ou la fin) ; la fin demande une règle', () => {
  const rule = col('R', 'Choice');
  assert.equal(repeatProblem({ rule, until: null }, { key: 'daily' }), null);
  assert.equal(repeatProblem({ rule: null, until: null }, { key: 'daily' }), null, 'la colonne naîtra au geste');
  assert.equal(repeatProblem({ rule: { ...rule, isFormula: true }, until: null }, { key: 'daily' }), 'repeat.formula');
  assert.equal(repeatProblem({ rule: null, until: null }, { until: '2027-01-01' }), 'repeat.needRule');
  assert.equal(repeatProblem({ rule, until: col('F', 'Date', { isFormula: true }) }, { until: null }), 'repeat.untilFormula');
  assert.equal(refusalReason(new Error('écriture refusée : repeat.needRule')), 'repeat.needRule');
});

// Le port d'essai : la table Evenements, Titre / Debut / Fin en Date et heure ; `extra` : des colonnes de plus ({ colId, label, type, isFormula, widgetOptions }).
function fakePort({ extra = [], rows = null } = {}) {
  const base = [['Titre', 'Titre', 'Text'], ['Debut', 'Début', 'DateTime:Europe/Paris'], ['Fin', 'Fin', 'DateTime:Europe/Paris']].map(([colId, label, type]) => ({ colId, label, type }));
  const meta = () => {
    const all = [...base, ...port.extra];
    return {
      tables: { id: [1], tableId: ['Evenements'], summarySourceTable: [0] },
      columns: {
        id: all.map((_, i) => 10 + i), parentId: all.map(() => 1), colId: all.map(c => c.colId), label: all.map(c => c.label), type: all.map(c => c.type),
        isFormula: all.map(c => Boolean(c.isFormula)), formula: all.map(c => (c.isFormula ? '"x"' : '')), widgetOptions: all.map(c => c.widgetOptions ?? ''), visibleCol: all.map(() => 0),
        parentPos: all.map((_, i) => i + 1),
      },
    };
  };
  const at = (d, h) => Date.UTC(2026, 11, d, h - 1) / 1000;
  const port = {
    applied: [], extra: [...extra],
    rows: rows ?? [{ id: 1, Titre: 'Point équipe', Debut: at(1, 9), Fin: at(1, 10) }, { id: 2, Titre: 'Salon', Debut: at(9, 9), Fin: null }],
    async metadata() { return meta(); },
    async sectionTable() { return 'Evenements'; },
    async fetchTable() {
      const names = ['id', ...base.map(c => c.colId), ...port.extra.map(c => c.colId)];
      return Object.fromEntries(names.map(name => [name, port.rows.map(row => row[name] ?? null)]));
    },
    async apply(actions) {
      for (const action of actions) port.run(action);
      port.applied.push(...actions);
      return actions.map(() => null);
    },
    run([kind, , rowId, values]) {
      if (kind === 'AddColumn') port.extra.push({ colId: rowId, label: values.label, type: values.type, widgetOptions: values.widgetOptions ?? '' });
      else if (kind === 'RemoveColumn') { port.rows.forEach(row => delete row[rowId]); port.extra = port.extra.filter(c => c.colId !== rowId); }
      else if (kind === 'UpdateRecord') Object.assign(port.rows.find(r => r.id === rowId), values);
    },
    onOptions(fn) { queueMicrotask(() => fn({ cal_table: 'Evenements', cal_mapping: { title: 'Titre', start: 'Debut', end: 'Fin' } })); },
    async saveOptions() { return true; },
    subscribe() {},
    watchOtherTable() {},
  };
  return port;
}
const startSource = async port => { const source = createSource(port, { wait: () => Promise.resolve() }); await source.start(); return source; };
const RULE = { colId: 'Repetition', label: 'Répétition', type: 'Choice', widgetOptions: JSON.stringify({ choices: ['Chaque jour', 'Chaque semaine'] }) };

test('la source : chaque ligne du module porte sa répétition, lue dans la table', async () => {
  const port = fakePort({ extra: [RULE, { colId: 'Fin_de_la_repetition', label: 'Fin de la répétition', type: 'Date' }] });
  port.rows[0].Repetition = 'Chaque semaine';
  port.rows[0].Fin_de_la_repetition = utc(2027, 1, 31);
  const source = await startSource(port);
  assert.deepEqual(source.state.lines[0].repetition, { key: 'weekly', rrule: 'FREQ=WEEKLY', text: 'Chaque semaine', until: '2027-01-31' });
  assert.equal(source.state.lines[1].repetition, undefined);
});

test('« Répéter », la première fois : la colonne Choix « Répétition » et la valeur dans le même lot ; Annuler retire la colonne restée vide ; Rétablir la recrée', async () => {
  const port = fakePort();
  const source = await startSource(port);
  const made = await source.setRepeat(1, { key: 'weekly' }, { language: 'fr' });
  assert.equal(made.createdColumn, 'Répétition');
  assert.equal(port.applied.length, 2);
  assert.deepEqual(port.applied[0].slice(0, 3), ['AddColumn', 'Evenements', 'Repetition']);
  assert.deepEqual(port.applied[1], ['UpdateRecord', 'Evenements', 1, { Repetition: 'Chaque semaine' }]);
  assert.equal(source.state.lines[0].repetition.key, 'weekly');
  await made.undo();
  assert.deepEqual(port.applied.at(-1), ['RemoveColumn', 'Evenements', 'Repetition']);
  assert.equal(source.state.lines[0].repetition, undefined);
  await made.redo();
  assert.equal(port.applied.at(-2)[0], 'AddColumn');
  assert.equal(source.state.lines[0].repetition.key, 'weekly');
});

test('« Répéter » quand la colonne existe : la valeur seule (ses mots à elle) ; le même choix n\'écrit rien ; « Ne se répète pas » vide ; Annuler et Rétablir rejouent', async () => {
  const port = fakePort({ extra: [{ ...RULE, widgetOptions: JSON.stringify({ choices: ['Daily', 'Weekly'] }) }] });
  const source = await startSource(port);
  const made = await source.setRepeat(1, { key: 'daily' }, { language: 'fr' });
  assert.equal(made.createdColumn, undefined);
  assert.deepEqual(port.applied, [['UpdateRecord', 'Evenements', 1, { Repetition: 'Daily' }]]);
  assert.equal(await source.setRepeat(1, { key: 'daily' }), null);
  const stop = await source.setRepeat(1, { key: null });
  assert.deepEqual(port.applied.at(-1), ['UpdateRecord', 'Evenements', 1, { Repetition: '' }]);
  assert.equal(await source.setRepeat(1, { key: null }), null, 'déjà sans répétition');
  await stop.undo();
  assert.equal(port.rows[0].Repetition, 'Daily');
  await made.undo();
  assert.equal(port.rows[0].Repetition, null);
  await made.redo();
  assert.equal(port.rows[0].Repetition, 'Daily');
});

test('la fin de la répétition : refusée sans règle ; la première fois, la colonne Date naît avec le jour ; « Sans fin » la vide', async () => {
  const port = fakePort({ extra: [RULE] });
  port.rows[0].Repetition = 'Chaque jour';
  const source = await startSource(port);
  await assert.rejects(source.setRepeat(2, { until: '2027-01-01' }), /repeat\.needRule/, 'la ligne 2 ne se répète pas');
  assert.equal(await source.setRepeat(1, { until: null }), null, 'déjà sans fin');
  assert.equal(port.applied.length, 0);
  const made = await source.setRepeat(1, { until: '2026-12-20' }, { language: 'fr' });
  assert.equal(made.createdColumn, 'Fin de la répétition');
  assert.deepEqual(port.applied.slice(-2), [['AddColumn', 'Evenements', 'Fin_de_la_repetition', { type: 'Date', label: 'Fin de la répétition', isFormula: false }],
    ['UpdateRecord', 'Evenements', 1, { Fin_de_la_repetition: utc(2026, 12, 20) }]]);
  assert.equal(source.state.lines[0].repetition.until, '2026-12-20');
  await source.setRepeat(1, { until: null });
  assert.deepEqual(port.applied.at(-1), ['UpdateRecord', 'Evenements', 1, { Fin_de_la_repetition: null }]);
  const bare = await startSource(fakePort());
  await assert.rejects(bare.setRepeat(1, { until: '2027-01-01' }), /repeat\.needRule/);
  const formula = await startSource(fakePort({ extra: [{ ...RULE, isFormula: true }] }));
  await assert.rejects(formula.setRepeat(1, { key: 'daily' }), /repeat\.formula/);
});

test('l\'hôte : une occurrence se refait depuis sa série ; « Reporter » s\'y grise (glisser déplace la série) ; « Répéter » se grise sans date, sur une ligne d\'ailleurs, sans règle pour la fin', async () => {
  const port = fakePort({ extra: [RULE] });
  port.rows[0].Repetition = 'Chaque semaine';
  const source = await startSource(port);
  const state = { ...source.state, abilities: { move: true, add: true } };
  const occurrence = lineOf(state, '1@2026-12-15');
  assert.deepEqual([occurrence.id, occurrence.debut, occurrence.titre], ['1@2026-12-15', '2026-12-15T09:00', 'Point équipe']);
  assert.equal(lineOf(state, '2@2026-12-15'), null, 'la ligne 2 ne se répète pas');
  assert.equal(moveRefusal(state, occurrence), 'repeat.postpone');
  assert.equal(moveRefusal(state, lineOf(state, 1)), null, 'la première date se reporte (toute la série suit)');
  assert.equal(repeatRefusal(state, occurrence), null);
  assert.equal(repeatRefusal(state, lineOf(state, 2), 'until'), 'repeat.needRule');
  assert.equal(repeatRefusal(state, { id: 9, debut: null }), 'repeat.noDate');
  assert.equal(repeatRefusal(state, { id: 'ics:1:2', debut: '2026-12-01' }), 'feeds.readOnly');
  assert.equal(repeatRefusal({ status: 'access' }, occurrence), 'status.access');
  assert.equal(trashRefusal(state, occurrence), null, 'Suppr sur une occurrence met la série à la corbeille (vu dans le labo : « lecture seule » avant)');
  assert.equal(trashRefusal(state, { id: 'Taches:3' }), 'overlay.readOnly');
});

test('l\'hôte : l\'heure changée dans la fiche d\'une occurrence change celle de toute la série (sa première date garde son jour) ; Annuler la rend', async () => {
  const port = fakePort({ extra: [RULE] });
  port.rows[0].Repetition = 'Chaque semaine';
  const source = await startSource(port);
  const adapter = gristShellAdapter({ getState: () => ({ ...source.state, abilities: { move: true, add: true } }), source, side: {}, select: () => {}, t: k => k, today: () => '2026-12-03' });
  assert.equal(adapter.timeRefusal(lineOf(source.state, '1@2026-12-15')), null);
  const at = (d, h, m = 0) => Date.UTC(2026, 11, d, h - 1, m) / 1000;
  const steps = await adapter.move('1@2026-12-15', { debut: '2026-12-15T14:00', fin: '2026-12-15T15:30' });
  assert.deepEqual(port.applied.at(-1), ['UpdateRecord', 'Evenements', 1, { Debut: at(1, 14), Fin: at(1, 15, 30) }], 'la ligne de la série, au 1er décembre');
  await adapter.move(1, { debut: '2026-12-01T09:00', fin: '2026-12-01T10:00' });
  assert.deepEqual(port.applied.at(-1), ['UpdateRecord', 'Evenements', 1, { Debut: at(1, 9), Fin: at(1, 10) }], 'la série elle-même : ses dates telles quelles');
  await adapter.move('1@2026-12-15', { debut: '2026-12-15T14:00', fin: '2026-12-15T15:30' });
  await steps.undo();
  assert.deepEqual(port.applied.at(-1), ['UpdateRecord', 'Evenements', 1, { Debut: at(1, 9), Fin: at(1, 10) }]);
});

test('les filtres du volet : une occurrence suit les cases de sa série (sa ligne de Grist)', () => {
  const rows = [{ id: 1, Type: 'Réunion' }, { id: 2, Type: 'Salon' }];
  const lines = [{ id: 1, titre: 'A', debut: '2026-12-01' }, { id: '1@2026-12-08', titre: 'A', debut: '2026-12-08', serie: { id: 1 } }, { id: 2, titre: 'B', debut: '2026-12-02' }];
  const shown = filterLines(lines, rows, { picked: { Type: ['Réunion'] }, query: '', upcoming: false }, { columns: [col('Type', 'Choice')], today: '2026-12-01' });
  assert.deepEqual(shown.map(l => l.id), [1, '1@2026-12-08']);
});

test('l\'export .ics : une série s\'exporte une fois, avec sa règle (et sa fin) ; ses occurrences n\'en font pas d\'autres ; une occurrence seule ramène sa série', () => {
  const base = { id: 4, titre: 'Point', debut: '2026-12-01', fin: null, repetition: { ...weekly, until: '2027-01-31' } };
  const lines = expandLine(base, { from: '2026-12-01', to: '2026-12-31' });
  const { text, count } = toIcs(lines, { zone: 'UTC', source: 'Evenements', now: new Date(Date.UTC(2026, 11, 3)) });
  assert.equal(count, 1);
  assert.match(text, /RRULE:FREQ=WEEKLY;UNTIL=20270131\r\n/);
  assert.match(text, /DTSTART;VALUE=DATE:20261201/);
  const alone = toIcs(lines.slice(2), { zone: 'UTC', source: 'Evenements', now: new Date(Date.UTC(2026, 11, 3)) });
  assert.equal(alone.count, 1);
  assert.match(alone.text, /UID:Evenements-4@/);
  assert.match(alone.text, /DTSTART;VALUE=DATE:20261201/);
  assert.equal(ruleLine({ debut: '2026-12-01T09:00', repetition: { rrule: 'FREQ=DAILY', until: '2026-12-10' } }), 'RRULE:FREQ=DAILY;UNTIL=20261210T235959Z');
  assert.equal(ruleLine({ debut: '2026-12-01', repetition: { rrule: 'FREQ=DAILY;COUNT=3', until: '2026-12-10' } }), 'RRULE:FREQ=DAILY;COUNT=3');
  assert.equal(ruleLine({ debut: '2026-12-01' }), null);
});

test('le résumé de la partie « Répéter » et les textes : français et anglais pour chaque clé, vouvoiement, repris par app/texts.js', () => {
  const t = (key, vars = {}) => TEXTS[key].fr.replace(/\{(\w+)\}/g, (_, name) => vars[name]);
  const format = day => `le ${day}`;
  assert.equal(repeatSummary(null, { t, format }), 'Ne se répète pas');
  assert.equal(repeatSummary({ key: 'weekly', until: '2027-03-31' }, { t, format }), 'Chaque semaine, jusqu\'au le 2027-03-31');
  assert.equal(repeatSummary({ key: null, rrule: 'FREQ=MONTHLY;BYDAY=1MO', text: 'FREQ=MONTHLY;BYDAY=1MO' }, { t, format }), 'FREQ=MONTHLY;BYDAY=1MO');
  assert.match(repeatSummary({ inconnue: true, text: 'Le mardi' }, { t, format }), /non reconnue/);
  for (const [key, value] of Object.entries(REPEAT_TEXTS)) {
    assert.ok(value.fr && value.en, key);
    assert.doesNotMatch(value.fr, /\b(tu|ton|ta|tes|t')\b/i, key);
    assert.equal(TEXTS[key], value, key);
  }
  for (const choice of REPEAT_CHOICES) assert.equal(TEXTS[`repeat.${choice.key}`].en, choice.en);
  assert.ok(TEXTS['ui.el.repeat'].fr && TEXTS['ui.el.repeat'].en);
});
