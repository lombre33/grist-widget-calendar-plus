// « Superposer une table » (V2 du plan ; idée d'Antoine du 02/12/2026 : les tâches de Tuesday sur l'agenda) : overlay.js (pur), la source sur un port d'essai, l'adaptateur de la
// coquille (fiche en lecture seule) et le menu. Ce que Grist envoie se mesure dans le labo (test/grist/essais-idees.cjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanOverlays, MAX_OVERLAYS, overlayChoices, overlayId, overlayProblem, readOverlay, splitId, withOverlay, OPTION_OVERLAYS } from '../app/grist/overlay.js';
import { createSource, OPTION_MAPPING, OPTION_TABLE } from '../app/grist/source.js';
import { detailsOf, lineOf, moveRefusal, personRefusal, taskRefusal, gristShellAdapter } from '../app/grist/shell-adapter.js';
import { overlayItems } from '../app/overlay-menu.js';
import { noticeFor, overlayTint } from '../app/grist-host.js';

const utc = (y, m, d) => Date.UTC(y, m - 1, d) / 1000;
const col = (id, type, extra = {}) => ({ id, label: id, type, isFormula: false, choices: [], target: null, visible: null, ...extra });
const MODEL = {
  tables: {
    Evenements: { id: 'Evenements', columns: [col('Titre', 'Text'), col('Debut', 'Date')] },
    Taches: { id: 'Taches', columns: [col('Tache', 'Text'), col('Echeance', 'Date'), col('Statut', 'Choice', { choices: [{ value: 'Fait', fill: '#00ff00', text: '#000000' }] }), col('Notes', 'Text')] },
    Gens: { id: 'Gens', columns: [col('Nom', 'Text')] },
  },
};

test('overlayId et splitId : « Table:7 » aller et retour ; un nombre ou un texte quelconque n\'en est pas un', () => {
  assert.equal(overlayId('Taches', 7), 'Taches:7');
  assert.deepEqual(splitId('Taches:7'), { tableId: 'Taches', rowId: 7 });
  assert.deepEqual(splitId('A:B:12'), { tableId: 'A:B', rowId: 12 });
  for (const id of [7, 'Taches', ':7', 'Taches:0', 'Taches:x', 'Taches:1.5', null]) assert.equal(splitId(id), null, String(id));
});

test('cleanOverlays et withOverlay : sans double, trois au plus ; rien ne change → undefined', () => {
  assert.deepEqual(cleanOverlays(['A', 'A', '', 3, 'B', 'C', 'D']), ['A', 'B', 'C']);
  assert.deepEqual(cleanOverlays('A'), []);
  assert.deepEqual(withOverlay([], 'A', true), ['A']);
  assert.equal(withOverlay(['A'], 'A', true), undefined);
  assert.equal(withOverlay([], 'A', false), undefined);
  assert.deepEqual(withOverlay(['A', 'B'], 'A', false), ['B']);
  assert.equal(withOverlay(['A', 'B', 'C'], 'D', true), undefined, `${MAX_OVERLAYS} au plus`);
});

test('overlayProblem et overlayChoices : la table lue en tête, grisée ; sans Titre et Début reconnus, grisée ; la limite grise les autres, pas celles cochées', () => {
  assert.equal(overlayProblem(MODEL, 'Evenements', 'Evenements'), 'overlay.main');
  assert.equal(overlayProblem(MODEL, 'Evenements', 'Partie'), 'overlay.gone');
  assert.equal(overlayProblem(MODEL, 'Evenements', 'Gens'), 'overlay.noColumns');
  assert.equal(overlayProblem(MODEL, 'Evenements', 'Taches'), null);
  assert.equal(overlayProblem(MODEL, 'Evenements', 'Taches', ['X', 'Y', 'Z']), 'overlay.limit');
  assert.deepEqual(overlayChoices(MODEL, 'Evenements', ['Taches']), [
    { tableId: 'Evenements', on: false, problem: 'overlay.main' },
    { tableId: 'Gens', on: false, problem: 'overlay.noColumns' },
    { tableId: 'Taches', on: true, problem: null },
  ]);
});

test('readOverlay : les lignes de la table, d\'identifiant « Table:id », jamais modifiables, de la couleur de la source ; sans colonnes reconnues, aucune ligne et la raison', () => {
  const rows = [{ id: 1, Tache: 'Relire', Echeance: utc(2026, 12, 3), Statut: 'Fait', Notes: '- [ ] a' }, { id: 2, Tache: 'Sans date', Echeance: null, Statut: null, Notes: '' }, { id: 3, Tache: 'Cassée', Echeance: 'demain', Statut: null, Notes: '' }];
  const tint = { fond: '#eef1f6', texte: '#5f6b7e' };
  const read = readOverlay(rows, { tableId: 'Taches', columns: MODEL.tables.Taches.columns, tint });
  assert.equal(read.problem, null);
  assert.equal(read.unreadable, 1);
  assert.deepEqual(read.lines.map(l => [l.id, l.titre, l.debut, l.modifiable, l.couleur, l.source]), [['Taches:1', 'Relire', null, false, tint, 'Taches'], ['Taches:2', 'Sans date', null, false, tint, 'Taches']].map((r, i) => (i === 0 ? ['Taches:1', 'Relire', '2026-12-03', false, tint, 'Taches'] : r)));
  assert.equal(read.lines[0].description, '- [ ] a');
  assert.deepEqual([read.mapping.start, read.mapping.end], ['Echeance', null], 'seule, l\'Échéance sert de Début');
  assert.deepEqual(readOverlay(rows, { tableId: 'Taches', columns: MODEL.tables.Taches.columns }).lines[0].couleur, { fond: '#00ff00', texte: '#000000' }, 'sans teinte : la couleur de son choix');
  const none = readOverlay([{ id: 1, Nom: 'Ada' }], { tableId: 'Gens', columns: MODEL.tables.Gens.columns });
  assert.deepEqual([none.lines, none.problem], [[], 'overlay.noColumns']);
});

// La source sur un port d'essai au format mesuré (fetchTable en colonnes, dates en secondes).
const META = {
  tables: { id: [1, 2, 3], tableId: ['Evenements', 'Taches', 'Gens'], summarySourceTable: [0, 0, 0] },
  columns: {
    id: [10, 11, 20, 21, 22, 30], parentId: [1, 1, 2, 2, 2, 3], colId: ['Titre', 'Debut', 'Tache', 'Echeance', 'Qui', 'Nom'], label: ['Titre', 'Début', 'Tâche', 'Échéance', 'Qui', 'Nom'],
    type: ['Text', 'Date', 'Text', 'Date', 'Ref:Gens', 'Text'], isFormula: [false, false, false, false, false, false], formula: ['', '', '', '', '', ''],
    widgetOptions: ['', '', '', '', '', ''], visibleCol: [0, 0, 0, 0, 30, 0], parentPos: [1, 2, 1, 2, 3, 1],
  },
};

function fakePort(options) {
  const port = {
    applied: [], saved: [], watching: false, refuse: null,
    data: { Evenements: { id: [1], Titre: ['Atelier'], Debut: [utc(2026, 12, 2)] }, Taches: { id: [1, 2], Tache: ['Relire', 'Envoyer'], Echeance: [utc(2026, 12, 3), null], Qui: [1, 0] }, Gens: { id: [1], Nom: ['Ada'] } },
    async metadata() { return META; },
    async sectionTable() { return 'Evenements'; },
    async fetchTable(id) { if (id === port.refuse) throw new Error('boom'); return port.data[id]; },
    async apply(actions) { port.applied.push(...actions); return [1]; },
    onOptions(fn) { queueMicrotask(() => fn(options)); },
    async saveOptions(next) { port.saved.push(next); },
    subscribe() {},
    watchOtherTable(on) { port.watching = on; },
  };
  return port;
}
const READY = { [OPTION_TABLE]: 'Evenements', [OPTION_MAPPING]: { title: 'Titre', start: 'Debut' } };
const start = async port => { const source = createSource(port, { wait: () => Promise.resolve() }); await source.start(); return source; };

test('source : une table superposée enregistrée se lit (personnes comprises), la relecture à intervalle s\'allume ; rien ne s\'écrit dans les tables', async () => {
  const port = fakePort({ ...READY, [OPTION_OVERLAYS]: ['Taches'] });
  const source = await start(port);
  assert.equal(source.state.status, 'ready');
  assert.deepEqual(source.state.overlays.map(o => [o.tableId, o.problem, o.lines.map(l => [l.id, l.titre, l.debut, l.responsables])]),
    [['Taches', null, [['Taches:1', 'Relire', '2026-12-03', ['Ada']], ['Taches:2', 'Envoyer', null, []]]]]);
  assert.equal(port.watching, true);
  assert.deepEqual(port.applied, []);
});

test('source : une table superposée disparue, sans colonnes reconnues ou illisible garde sa raison, la table lue reste prête', async () => {
  const port = fakePort({ ...READY, [OPTION_OVERLAYS]: ['Partie', 'Gens', 'Taches', 'Evenements'] });
  port.refuse = 'Taches';
  const source = await start(port);
  assert.equal(source.state.status, 'ready');
  assert.deepEqual(source.state.overlays.map(o => [o.tableId, o.problem, o.lines.length]), [['Partie', 'overlay.gone', 0], ['Gens', 'overlay.noColumns', 0], ['Taches', 'overlay.unreadable', 0]]);
  assert.deepEqual(noticeFor({ ...source.state, abilities: { move: true } }), { key: 'status.overlay', vars: { table: 'Partie' } });
});

test('setOverlay : un geste écrit le seul réglage cal_overlays, rend de quoi Annuler et Rétablir ; refusé pour une table impossible ou une source pas prête', async () => {
  const port = fakePort(READY);
  const source = await start(port);
  const steps = await source.setOverlay('Taches', true);
  assert.deepEqual(port.saved.at(-1)[OPTION_OVERLAYS], ['Taches']);
  assert.equal(source.state.overlays[0].lines.length, 2);
  assert.equal(await source.setOverlay('Taches', true), null, 'déjà superposée : rien');
  await steps.undo();
  assert.deepEqual(port.saved.at(-1)[OPTION_OVERLAYS], []);
  assert.deepEqual(source.state.overlays, []);
  await steps.redo();
  assert.deepEqual(port.saved.at(-1)[OPTION_OVERLAYS], ['Taches']);
  await assert.rejects(source.setOverlay('Gens', true), /écriture refusée/);
  await assert.rejects(source.setOverlay('Evenements', true), /écriture refusée/);
  assert.deepEqual(port.applied, []);
  const notReady = await start(fakePort(null));
  await assert.rejects(notReady.setOverlay('Taches', true), /pas prête/);
});

test('adaptateur : une ligne superposée se trouve, sa fiche dit sa table et lit sa description ; tâches, report, annuaire et « Afficher dans Grist » grisés avec leur raison', async () => {
  const port = fakePort({ ...READY, [OPTION_OVERLAYS]: ['Taches'] });
  port.data.Taches.Notes = ['- [ ] Relire le plan', ''];
  META.columns.id.push(23); META.columns.parentId.push(2); META.columns.colId.push('Notes'); META.columns.label.push('Notes'); META.columns.type.push('Text');
  META.columns.isFormula.push(false); META.columns.formula.push(''); META.columns.widgetOptions.push(''); META.columns.visibleCol.push(0); META.columns.parentPos.push(4);
  const source = await start(port);
  const state = { ...source.state, abilities: { move: true, add: true } };
  const line = lineOf(state, 'Taches:1');
  assert.equal(line.titre, 'Relire');
  assert.equal(lineOf(state, 'Taches:9'), null);
  assert.equal(lineOf(state, 1).titre, 'Atelier', 'la table lue reste trouvée par son nombre');
  const details = detailsOf(state, 'Taches:1', {});
  assert.equal(details.agenda, 'Taches');
  assert.equal(details.notes.total, 1);
  assert.equal(taskRefusal(state, line), 'overlay.readOnly');
  assert.equal(taskRefusal(state, lineOf(state, 1)), 'tasks.noColumn');
  assert.equal(moveRefusal(state, line), 'overlay.readOnly');
  assert.equal(personRefusal(state, true, [], { line }), 'overlay.readOnly');
  const adapter = gristShellAdapter({ getState: () => state, source, side: {}, select: () => {}, t: k => k, today: () => '2026-12-02' });
  assert.equal(adapter.showRefusal(line), 'overlay.noShow');
  assert.equal(adapter.showRefusal(lineOf(state, 1)), null);
  for (const list of Object.values(META.columns)) list.length = 6;
});

test('le menu « Superposer une table » : une case par table, cochée ou grisée avec sa raison ; sans autre table, une note', () => {
  const picked = [];
  const items = overlayItems([{ tableId: 'Evenements', on: false, problem: 'overlay.main' }, { tableId: 'Taches', on: true, problem: null }], k => `«${k}»`, (id, on) => picked.push([id, on]));
  assert.deepEqual(items.map(i => [i.check.label, i.check.on, i.check.disabled, i.check.reason, i.check.sub]), [['Evenements', false, true, '«overlay.main»', ''], ['Taches', true, false, '', '«overlay.onSub»']]);
  items[1].check.onPick();
  assert.deepEqual(picked, [['Taches', false]]);
  assert.deepEqual(overlayItems([], k => k, () => {}), [{ note: 'overlay.none' }]);
  let opened = 0;
  const withFeeds = overlayItems([], k => k, () => {}, () => { opened += 1; });
  assert.deepEqual(withFeeds.slice(0, 2), [{ note: 'overlay.none' }, { separator: true }]);
  withFeeds[2].onPick();
  assert.equal(opened, 1, 'la dernière ligne ouvre « Agendas en lien »');
});

test('overlayTint : la couleur des tables superposées vient des jetons du kit (fond creusé, texte gris) ; sans eux ou sans navigateur, rien', () => {
  const tokens = { '--surface-sunken': ' #eef1f6', '--text-muted': '#5f6b7e ' };
  globalThis.getComputedStyle = () => ({ getPropertyValue: name => tokens[name] ?? '' });
  try {
    assert.deepEqual(overlayTint({}), { fond: '#eef1f6', texte: '#5f6b7e' });
    tokens['--surface-sunken'] = '';
    assert.deepEqual(overlayTint({}), { fond: null, texte: '#5f6b7e' });
    tokens['--text-muted'] = '';
    assert.equal(overlayTint({}), null);
  } finally {
    delete globalThis.getComputedStyle;
  }
  assert.equal(overlayTint({}), null, 'sans navigateur');
});

test('setColor (retours du 03/12) : un geste écrit le seul réglage cal_colors, rend de quoi Annuler et Rétablir ; rien quand rien ne change ; refusé quand la source n\'est pas prête', async () => {
  const port = fakePort(READY);
  const source = await start(port);
  const steps = await source.setColor('table:Taches', '#EF4444');
  assert.deepEqual(port.saved.at(-1).cal_colors, { 'table:Taches': '#ef4444' });
  assert.deepEqual(source.colors(), { 'table:Taches': '#ef4444' });
  assert.equal(await source.setColor('table:Taches', '#ef4444'), null, 'même couleur : rien');
  await steps.undo();
  assert.deepEqual(port.saved.at(-1).cal_colors, {});
  await steps.redo();
  assert.deepEqual(source.colors(), { 'table:Taches': '#ef4444' });
  const back = await source.setColor('table:Taches', null);
  assert.deepEqual(source.colors(), {});
  await back.undo();
  assert.deepEqual(source.colors(), { 'table:Taches': '#ef4444' });
  assert.deepEqual(port.applied, [], 'aucune écriture dans les tables');
  const notReady = await start(fakePort(null));
  await assert.rejects(notReady.setColor('table:Taches', '#ef4444'), /pas prête/);
});

test('recette du 04/12 : « Depuis une autre table » ne propose ni Calendrier_Agendas ni Calendrier_Macros', () => {
  const model = { tables: { Calendrier_Agendas: { columns: [] }, Calendrier_Macros: { columns: [] }, Calendrier_Events: { columns: [] }, Taches: { columns: [] } } };
  assert.deepEqual(overlayChoices(model, 'Calendrier_Events', []).map(c => c.tableId), ['Taches'], 'dans un agenda : pas de ligne grisée au nom technique de la table commune');
  const ailleurs = overlayChoices(model, 'Taches', []);
  assert.deepEqual(ailleurs.map(c => [c.tableId, Boolean(c.common)]), [['Taches', false], ['Calendrier_Events', true]], 'hors d\'un agenda, les événements des agendas se superposent encore');
  assert.equal(overlayItems(ailleurs, key => key, () => {})[1].check.label, 'overlay.common', 'sans nom technique à l\'écran');
});
