// L'attribut Action (choix du porteur du 03/12 : « Calendrier+, au clic ») : la table Calendrier_Responses, les comptes et la réponse de chacun.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RESPONSES_TABLE, answerAction, answerBlocks, responsesActions, responsesInfo, tally } from '../app/grist/responses.js';
import { addAttributeAction, templateOf } from '../app/grist/attribute-actions.js';
import { detailsOf, answerRefusal } from '../app/grist/shell-adapter.js';
import { createSource } from '../app/grist/source.js';

const col = (id, type, extra = {}) => ({ id, label: id, type, isFormula: false, choices: [], ...extra });
const CHOIX = [{ value: 'Présent·e' }, { value: 'Peut-être' }, { value: 'Absent·e' }];
const REPONSE = col('Reponse', 'Choice', { choices: CHOIX });
const TABLE = { columns: [col('Event', 'Ref:Agenda'), col('Person', 'Text', { trigger: true }), REPONSE, col('Calcul', 'Choice', { isFormula: true }), col('GFS_Lecteurs', 'Choice')] };

test('la table des réponses : absente, elle se propose ; présente pour la table lue, ses colonnes Choix de données sont les Actions ; pour une autre table, refusée', () => {
  assert.deepEqual(responsesInfo({}, 'Agenda'), { exists: false, fits: true, columns: [], all: [], refusal: null });
  assert.equal(responsesInfo({}, null).refusal, 'menu.notReady');
  const info = responsesInfo({ [RESPONSES_TABLE]: TABLE }, 'Agenda');
  assert.deepEqual([info.exists, info.fits, info.refusal, info.columns.map(c => c.id)], [true, true, null, ['Reponse']], 'ni Event, ni Person, ni une formule, ni une colonne de GFS');
  const autre = responsesInfo({ [RESPONSES_TABLE]: TABLE }, 'Conges');
  assert.deepEqual([autre.fits, autre.refusal, autre.columns], [false, 'attr.reason.responsesOther', []]);
});

test('créer une Action : la table entière la première fois (Event en Référence, Person remplie par Grist), une colonne de plus ensuite ; le nom pris est refusé', () => {
  const [, , colId, info] = addAttributeAction(RESPONSES_TABLE, templateOf('act'), { name: 'Réponse', values: 'Présent·e, Peut-être' }, []);
  assert.deepEqual(responsesActions('Agenda', { id: colId, ...info }, { exists: false }), [['AddTable', RESPONSES_TABLE, [
    { id: 'Event', label: 'Event', type: 'Ref:Agenda', isFormula: false },
    { id: 'Person', label: 'Person', type: 'Text', isFormula: false, formula: 'user.Email', recalcWhen: 0 },
    { id: 'Reponse', type: 'Choice', label: 'Réponse', isFormula: false, widgetOptions: '{"choices":["Présent·e","Peut-être"]}' },
  ]]]);
  assert.deepEqual(responsesActions('Agenda', { id: colId, ...info }, { exists: false, trigger: false })[0][2][1], { id: 'Person', label: 'Person', type: 'Text', isFormula: false }, 'dans GFS : sans formule, l\'app écrit l\'adresse');
  assert.deepEqual(responsesActions('Agenda', { id: 'Presence', type: 'Choice', label: 'Présence', isFormula: false }, { exists: true }),
    [['AddColumn', RESPONSES_TABLE, 'Presence', { type: 'Choice', label: 'Présence', isFormula: false }]]);
  assert.throws(() => addAttributeAction(RESPONSES_TABLE, templateOf('act'), { name: 'Person', values: 'a' }, TABLE.columns), /attr\.error\.exists/);
});

const ROWS = [
  { id: 1, Event: 7, Person: 'ada@ex.fr', Reponse: 'Peut-être' },
  { id: 2, Event: 7, Person: 'bob@ex.fr', Reponse: 'Présent·e' },
  { id: 3, Event: 7, Person: 'ADA@ex.fr', Reponse: 'Présent·e' },
  { id: 4, Event: 8, Person: 'bob@ex.fr', Reponse: 'Absent·e' },
  { id: 5, Event: 7, Person: 'cy@ex.fr', Reponse: null },
  { id: 6, Event: 7, Person: 'dee@ex.fr', Reponse: 'Ailleurs' },
];

test('les comptes : la dernière ligne de chaque personne (sans la casse), dans l\'ordre des choix, une valeur hors liste à la fin ; ma réponse quand l\'app sait mon adresse', () => {
  const current = tally(ROWS, 7, REPONSE, 'ada@EX.fr');
  assert.deepEqual(current, { mineRow: 3, mine: 'Présent·e', counts: [{ value: 'Présent·e', count: 2 }, { value: 'Peut-être', count: 0 }, { value: 'Absent·e', count: 0 }, { value: 'Ailleurs', count: 1 }] });
  assert.deepEqual([tally(ROWS, 7, REPONSE, null).mineRow, tally(ROWS, 7, REPONSE).mine], [null, null], 'sans mon adresse, pas de « mienne »');
  assert.deepEqual(tally(ROWS, 7, REPONSE, 'cy@ex.fr'), { ...tally(ROWS, 7, REPONSE), mineRow: 5, mine: null }, 'une ligne vidée : la mienne, sans réponse');
  assert.deepEqual(tally([], 9, REPONSE).counts.map(c => c.count), [0, 0, 0]);
});

test('un clic : remplacer ma réponse, la retirer (même choix : la cellule se vide, la ligne reste), ou une ligne neuve (avec mon adresse seulement quand GFS l\'a dite)', () => {
  const mine = tally(ROWS, 7, REPONSE, 'ada@ex.fr');
  assert.deepEqual(answerAction(7, REPONSE, 'Absent·e', mine), ['UpdateRecord', RESPONSES_TABLE, 3, { Reponse: 'Absent·e' }]);
  assert.deepEqual(answerAction(7, REPONSE, 'Présent·e', mine), ['UpdateRecord', RESPONSES_TABLE, 3, { Reponse: null }]);
  assert.deepEqual(answerAction(7, REPONSE, 'Présent·e', tally(ROWS, 7, REPONSE)), ['AddRecord', RESPONSES_TABLE, null, { Event: 7, Reponse: 'Présent·e' }]);
  assert.deepEqual(answerAction('7', REPONSE, 'Présent·e', tally(ROWS, 7, REPONSE), 'eve@ex.fr'), ['AddRecord', RESPONSES_TABLE, null, { Event: 7, Reponse: 'Présent·e', Person: 'eve@ex.fr' }]);
});

test('la fiche : une rangée par Action, mes choix marqués ; grisée en lecture seule, sur une ligne d\'ailleurs, ou quand la table ne se lit pas', () => {
  const blocks = answerBlocks({ columns: [REPONSE], rows: ROWS }, 7, 'bob@ex.fr');
  assert.deepEqual(blocks, [{ colId: 'Reponse', label: 'Reponse', mine: 'Présent·e', choices: [
    { value: 'Présent·e', count: 2, mine: true }, { value: 'Peut-être', count: 0, mine: false }, { value: 'Absent·e', count: 0, mine: false }, { value: 'Ailleurs', count: 1, mine: false }] }]);
  assert.deepEqual(answerBlocks(null, 7), []);
  const state = { status: 'ready', tableId: 'Agenda', mapping: {}, model: { tables: { Agenda: { columns: [] } } }, rows: [{ id: 7 }], attributes: [], responses: { columns: [REPONSE], rows: ROWS, problem: null } };
  assert.equal(detailsOf(state, 7, {}, 'ada@ex.fr').answers[0].mine, 'Présent·e');
  assert.equal(detailsOf({ ...state, responses: null }, 7, {}).answers, undefined, 'sans Action, rien dans la fiche');
  assert.equal(answerRefusal(state), null);
  assert.equal(answerRefusal({ status: 'access' }), 'status.access');
  assert.equal(answerRefusal(state, { id: 'Conges:3' }), 'overlay.readOnly');
  assert.equal(answerRefusal({ ...state, responses: { ...state.responses, problem: 'answer.unreadable' } }), 'answer.unreadable');
});

// Un faux port pour la source seule (les écritures sont mesurées dans Grist par test/grist/essais-0312.cjs) : la table Ev et, si `avecReponses`, la table des réponses.
function fakePort({ avecReponses = true } = {}) {
  const tables = { id: [1, 2], tableId: ['Ev', RESPONSES_TABLE], summarySourceTable: [0, 0] };
  const columns = { id: [10, 11, 20, 21, 22], parentId: [1, 1, 2, 2, 2], colId: ['Titre', 'Debut', 'Event', 'Person', 'Reponse'], label: ['Titre', 'Début', 'Event', 'Person', 'Réponse'],
    type: ['Text', 'Date', 'Ref:Ev', 'Text', 'Choice'], isFormula: [false, false, false, false, false], formula: ['', '', '', 'user.Email', ''],
    widgetOptions: ['', '', '', '', JSON.stringify({ choices: ['Oui', 'Non'] })], visibleCol: [0, 0, 0, 0, 0], parentPos: [1, 2, 1, 2, 3] };
  const keep = n => Object.fromEntries(Object.entries(columns).map(([k, v]) => [k, v.slice(0, n)]));
  const port = {
    applied: [],
    data: { Ev: { id: [7], Titre: ['Atelier'], Debut: [Date.UTC(2026, 11, 3) / 1000] }, [RESPONSES_TABLE]: { id: [], Event: [], Person: [], Reponse: [] } },
    async metadata() { return avecReponses ? { tables, columns } : { tables: { id: [1], tableId: ['Ev'], summarySourceTable: [0] }, columns: keep(2) }; },
    async sectionTable() { return 'Ev'; },
    async fetchTable(id) { return port.data[id]; },
    async apply(actions) {
      port.applied.push(...actions);
      const r = port.data[RESPONSES_TABLE];
      const [kind, , rowId, values] = actions[0];
      if (kind === 'AddRecord') { const id = r.id.length + 1; r.id.push(id); r.Event.push(values.Event); r.Person.push(values.Person ?? 'moi@ex.fr'); r.Reponse.push(values.Reponse); return [id]; }
      if (kind === 'UpdateRecord') r.Reponse[r.id.indexOf(rowId)] = values.Reponse;
      if (kind === 'RemoveRecord') { const i = r.id.indexOf(rowId); for (const k of Object.keys(r)) r[k].splice(i, 1); }
      return [null];
    },
    onOptions(fn) { queueMicrotask(() => fn({ cal_table: 'Ev', cal_mapping: { title: 'Titre', start: 'Debut' } })); },
    async saveOptions() {},
    subscribe() {},
    watchOtherTable() {},
  };
  return port;
}

test('la source : sans mon adresse, une ligne neuve dont Grist donne l\'adresse, apprise ; ensuite ma ligne change ; Annuler et Rétablir', async () => {
  const port = fakePort();
  let me = null;
  const source = createSource(port, { wait: () => Promise.resolve(), identity: { me: () => me, known: () => false, learn: email => { me = email; } } });
  await source.start();
  assert.deepEqual(source.state.responses.columns.map(c => c.id), ['Reponse']);
  const first = await source.respond(7, 'Reponse', 'Oui');
  assert.deepEqual(port.applied.at(-1), ['AddRecord', RESPONSES_TABLE, null, { Event: 7, Reponse: 'Oui' }], 'l\'adresse n\'est pas écrite : Grist la met');
  assert.equal(me, 'moi@ex.fr', 'apprise sur la ligne que Grist a remplie');
  assert.deepEqual(first, { undo: ['RemoveRecord', RESPONSES_TABLE, 1], redo: ['AddRecord', RESPONSES_TABLE, 1, { Event: 7, Reponse: 'Oui' }] });
  const second = await source.respond(7, 'Reponse', 'Non');
  assert.deepEqual(port.applied.at(-1), ['UpdateRecord', RESPONSES_TABLE, 1, { Reponse: 'Non' }]);
  assert.deepEqual(second.undo, ['UpdateRecord', RESPONSES_TABLE, 1, { Reponse: 'Oui' }]);
  await source.respond(7, 'Reponse', 'Non');
  assert.deepEqual(port.applied.at(-1), ['UpdateRecord', RESPONSES_TABLE, 1, { Reponse: null }], 'le même choix retire ma réponse');
  await assert.rejects(source.respond(7, 'Absente', 'Oui'), /action absente/);
  assert.deepEqual(answerBlocks(source.state.responses, 7, me)[0].choices.map(c => c.count), [0, 0]);
});

test('la source : dans GFS (adresse connue), la ligne neuve porte mon adresse ; sans table des réponses, rien dans l\'état ; l\'Action se crée puis s\'annule tant que la table est vide', async () => {
  const port = fakePort();
  const source = createSource(port, { wait: () => Promise.resolve(), identity: { me: () => 'gfs@ex.fr', known: () => true, learn: () => {} } });
  await source.start();
  await source.respond(7, 'Reponse', 'Oui');
  const enGfs = fakePort({ avecReponses: false });
  const dansGfs = createSource(enGfs, { wait: () => Promise.resolve(), identity: { me: () => 'gfs@ex.fr', known: () => true, learn: () => {} } });
  await dansGfs.start();
  await dansGfs.addAttribute(templateOf('act'), { name: 'Réponse', values: 'Oui' });
  assert.equal(enGfs.applied[0][2][1].formula, undefined, 'dans GFS, la table se crée sans formule');
  assert.deepEqual(port.applied.at(-1), ['AddRecord', RESPONSES_TABLE, null, { Event: 7, Reponse: 'Oui', Person: 'gfs@ex.fr' }]);
  const bare = fakePort({ avecReponses: false });
  const seule = createSource(bare, { wait: () => Promise.resolve() });
  await seule.start();
  assert.equal(seule.state.responses, null);
  const made = await seule.addAttribute(templateOf('act'), { name: 'Réponse', values: 'Oui, Non' });
  assert.equal(bare.applied[0][0], 'AddTable');
  assert.deepEqual(made, { tableId: RESPONSES_TABLE, colId: 'Reponse', label: 'Réponse', createdTable: true, responses: true });
  assert.ok(!bare.applied.some(a => a[0] === 'AddColumn' && a[1] === 'Ev'), 'la table lue ne change pas');
  await seule.undoAttribute(made);
  assert.deepEqual(bare.applied.at(-1), ['RemoveTable', RESPONSES_TABLE]);
  bare.data[RESPONSES_TABLE] = { id: [1], Event: [7], Person: ['x'], Reponse: ['Oui'] };
  await assert.rejects(seule.undoAttribute(made), /attribut rempli/, 'une table qui a des réponses reste');
});

test('la fiche prête « répondre » : active quand l\'hôte ne dit aucune raison (null n\'est pas « hors de Grist ») ; grisée avec la raison de l\'hôte, ou hors de Grist', async () => {
  const { cardGestures } = await import('../app/shell.js');
  const ctx = (adapter) => ({ t: key => key, I18n: { language: 'fr' }, adapter: { today: () => '2026-12-03', ...adapter } });
  const details = { answers: [{ colId: 'Reponse', label: 'Réponse', mine: null, choices: [] }] };
  assert.equal(cardGestures(ctx({ answerRefusal: () => null }), { id: 7 }, details).answer.disabled, false);
  assert.deepEqual((({ disabled, reason }) => ({ disabled, reason }))(cardGestures(ctx({ answerRefusal: () => 'status.access' }), { id: 7 }, details).answer), { disabled: true, reason: 'status.access' });
  assert.equal(cardGestures(ctx({}), { id: 7 }, details).answer.reason, 'card.demoGrist');
  assert.equal(cardGestures(ctx({}), { id: 7 }, {}).answer.disabled, false, 'sans Action, rien à griser');
});
