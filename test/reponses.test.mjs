// L'attribut Action (choix du porteur du 03/12, 13 h 38) : les réponses vont dans la ligne de l'événement, une colonne Texte par choix (les adresses de qui a choisi, une par ligne),
// et la table Calendrier_Responses disparaît. Hors de GFS, une colonne d'aide à formule déclenchée `user.Email` apprend à l'app qui répond (mesuré dans Grist 1.7.19).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTION_KEY, BY_KEY, CHOICE_KEY, PROBE, actionColumnId, actionColumns, actionsOf, answerBlocks, answerCells, isActionColumn, peopleIn } from '../app/grist/responses.js';
import { templateOf } from '../app/grist/attribute-actions.js';
import { detailsOf, answerRefusal } from '../app/grist/shell-adapter.js';
import { createSource } from '../app/grist/source.js';
import { canBeAttribute } from '../app/setup/setup-model.js';
import { fieldColumns } from '../app/side/attributes.js';

const col = (id, type, options = {}, extra = {}) => ({ id, label: id, type, isFormula: false, choices: [], options, ...extra });
const OUI = col('Participation_Je_participe', 'Text', { [ACTION_KEY]: 'Participation', [CHOICE_KEY]: 'Je participe', wrap: true });
const PEUT = col('Participation_Peut_etre', 'Text', { [ACTION_KEY]: 'Participation', [CHOICE_KEY]: 'Peut-être', wrap: true });
const PAR = col('Participation_By', 'Text', { [BY_KEY]: 'Participation' }, { trigger: true });
const COLUMNS = [col('Titre', 'Text'), OUI, col('Note', 'Text'), PEUT, PAR];

test('l\'identifiant d\'une colonne d\'Action : lettres sans accent, chiffres et « _ », jamais un chiffre en tête', () => {
  assert.equal(actionColumnId('Participation', 'Je participe'), 'Participation_Je_participe');
  assert.equal(actionColumnId('Présence', 'Peut-être !'), 'Presence_Peut_etre');
  assert.equal(actionColumnId('1er tour', 'Oui'), 'A_1er_tour_Oui');
});

test('créer une Action : une colonne Texte par choix dans la table lue, puis, hors de GFS, la colonne d\'aide déclenchée ; aucune table créée ; un identifiant pris est refusé', () => {
  const actions = actionColumns('Ev', { label: 'Participation', choices: ['Je participe', 'Peut-être'], byLabel: 'par' });
  assert.deepEqual(actions, [
    ['AddColumn', 'Ev', 'Participation_Je_participe', { type: 'Text', label: 'Participation · Je participe', isFormula: false, widgetOptions: JSON.stringify({ calAction: 'Participation', calChoice: 'Je participe', wrap: true }) }],
    ['AddColumn', 'Ev', 'Participation_Peut_etre', { type: 'Text', label: 'Participation · Peut-être', isFormula: false, widgetOptions: JSON.stringify({ calAction: 'Participation', calChoice: 'Peut-être', wrap: true }) }],
    ['AddColumn', 'Ev', 'Participation_By', { type: 'Text', label: 'Participation · par', isFormula: false, formula: 'user.Email', recalcWhen: 2, widgetOptions: JSON.stringify({ calActionBy: 'Participation' }) }],
  ]);
  assert.ok(!actions.some(a => a[0] === 'AddTable'), 'plus de table Calendrier_Responses');
  assert.equal(actionColumns('Ev', { label: 'Participation', choices: ['Oui'], trigger: false }).length, 1, 'dans GFS : pas de formule, l\'app sait qui répond');
  assert.throws(() => actionColumns('Ev', { label: 'Participation', choices: ['Oui'], taken: ['participation_oui'] }), /attr\.error\.exists/);
  assert.throws(() => actionColumns('Ev', { label: 'P', choices: ['Oui'], taken: ['P_By'] }), /attr\.error\.exists/, 'la colonne d\'aide ne remplace rien non plus');
  assert.throws(() => actionColumns('Ev', { label: 'P', choices: ['Été', 'Ete'] }), /attr\.error\.exists/, 'deux choix au même identifiant');
});

test('les Actions de la table lue : d\'après les options des colonnes, dans leur ordre, avec la colonne d\'aide ; une formule ou une colonne non Texte n\'en est pas une', () => {
  assert.deepEqual(actionsOf(COLUMNS), [{ key: 'Participation', label: 'Participation', by: 'Participation_By', choices: [
    { value: 'Je participe', colId: 'Participation_Je_participe' }, { value: 'Peut-être', colId: 'Participation_Peut_etre' }] }]);
  assert.deepEqual(actionsOf([{ ...OUI, isFormula: true }, { ...PEUT, type: 'Choice' }]), []);
  assert.deepEqual(actionsOf([OUI]).map(a => a.by), [null], 'dans GFS, sans aide');
  assert.deepEqual(actionsOf(null), []);
  assert.deepEqual(COLUMNS.map(isActionColumn), [false, true, false, true, true]);
});

test('une colonne d\'Action n\'est jamais un attribut : ni dans « Colonnes et attributs », ni un champ de la fiche', () => {
  assert.deepEqual(COLUMNS.filter(canBeAttribute).map(c => c.id), ['Titre', 'Note']);
  assert.deepEqual(fieldColumns(COLUMNS, {}, ['Note', 'Participation_Je_participe']).map(c => c.id), ['Note']);
});

test('les adresses d\'une cellule : une par ligne, sans doublon (sans la casse), sans ligne vide ni la marque d\'apprentissage', () => {
  assert.deepEqual(peopleIn('ada@ex.fr\n\n BOB@ex.fr \nAda@EX.fr\n' + PROBE), ['ada@ex.fr', 'BOB@ex.fr']);
  assert.deepEqual([peopleIn(null), peopleIn('')], [[], []]);
});

const ROW = { id: 7, Participation_Je_participe: 'ada@ex.fr\nbob@ex.fr', Participation_Peut_etre: 'cy@ex.fr' };

test('la fiche : une rangée par Action, ses choix comptés, le mien marqué quand l\'app sait mon adresse', () => {
  const actions = actionsOf(COLUMNS);
  assert.deepEqual(answerBlocks(actions, ROW, 'BOB@ex.fr'), [{ colId: 'Participation', label: 'Participation', mine: 'Je participe', choices: [
    { value: 'Je participe', count: 2, mine: true }, { value: 'Peut-être', count: 1, mine: false }] }]);
  assert.equal(answerBlocks(actions, ROW).at(0).mine, null);
  assert.deepEqual(answerBlocks(actions, null)[0].choices.map(c => c.count), [0, 0]);
  assert.deepEqual(answerBlocks(null, ROW), []);
});

test('un clic : mon adresse quitte l\'autre choix et rejoint celui-ci ; le même choix la retire ; seules les cellules qui changent s\'écrivent', () => {
  const [action] = actionsOf(COLUMNS);
  assert.deepEqual(answerCells(action, ROW, 'Peut-être', 'ada@ex.fr'), { Participation_Je_participe: 'bob@ex.fr', Participation_Peut_etre: 'cy@ex.fr\nada@ex.fr' });
  assert.deepEqual(answerCells(action, ROW, 'Je participe', 'ADA@ex.fr'), { Participation_Je_participe: 'bob@ex.fr' }, 'le même choix retire ma réponse');
  assert.deepEqual(answerCells(action, ROW, 'Je participe', 'dee@ex.fr'), { Participation_Je_participe: 'ada@ex.fr\nbob@ex.fr\ndee@ex.fr' });
  assert.deepEqual(answerCells(action, { id: 7 }, 'Peut-être', 'dee@ex.fr'), { Participation_Peut_etre: 'dee@ex.fr' });
});

test('l\'adaptateur : la fiche montre les Actions de la ligne ; répondre est grisé en lecture seule ou sur une ligne d\'ailleurs', () => {
  const state = { status: 'ready', tableId: 'Ev', mapping: {}, model: { tables: { Ev: { columns: COLUMNS } } }, rows: [ROW], attributes: [], actions: actionsOf(COLUMNS) };
  assert.equal(detailsOf(state, 7, {}, 'cy@ex.fr').answers[0].mine, 'Peut-être');
  assert.ok(!detailsOf({ ...state, actions: [] }, 7, {}).answers?.length, 'sans Action, rien dans la fiche');
  assert.equal(answerRefusal(state), null);
  assert.equal(answerRefusal({ status: 'access' }), 'status.access');
  assert.equal(answerRefusal(state, { id: 'Conges:3' }), 'overlay.readOnly');
});

// Un faux port pour la source seule (les écritures sont mesurées dans Grist par test/grist/) : la table Ev, avec ou sans Action. La colonne d'aide se remplit comme Grist le fait
// (formule déclenchée à chaque modification de la ligne) quand `trigger` dit l'adresse de qui écrit.
function fakePort({ avecAction = true, avecAide = true, trigger = 'moi@ex.fr' } = {}) {
  const base = [['Titre', 'Text', '', ''], ['Debut', 'Date', '', '']];
  const action = [['Participation_Oui', 'Text', '', JSON.stringify({ calAction: 'Participation', calChoice: 'Oui' })],
    ['Participation_Non', 'Text', '', JSON.stringify({ calAction: 'Participation', calChoice: 'Non' })]];
  const aide = [['Participation_By', 'Text', 'user.Email', JSON.stringify({ calActionBy: 'Participation' })]];
  const port = {
    applied: [],
    cols: [...base, ...(avecAction ? action : []), ...(avecAction && avecAide ? aide : [])],
    data: { Ev: { id: [7], Titre: ['Atelier'], Debut: [Date.UTC(2026, 11, 3) / 1000] } },
    async metadata() {
      return { tables: { id: [1], tableId: ['Ev'], summarySourceTable: [0] }, columns: {
        id: port.cols.map((_, i) => 10 + i), parentId: port.cols.map(() => 1), colId: port.cols.map(c => c[0]), label: port.cols.map(c => c[0]), type: port.cols.map(c => c[1]),
        isFormula: port.cols.map(() => false), formula: port.cols.map(c => c[2]), widgetOptions: port.cols.map(c => c[3]), visibleCol: port.cols.map(() => 0), parentPos: port.cols.map((_, i) => i) } };
    },
    async sectionTable() { return 'Ev'; },
    async fetchTable(id) { return port.data[id]; },
    async apply(actions) {
      port.applied.push(...actions);
      const t = port.data.Ev;
      return actions.map(([kind, , rowId, values]) => {
        if (kind === 'AddColumn') { port.cols.push([rowId, values.type, values.formula ?? '', values.widgetOptions ?? '']); t[rowId] = t.id.map(() => ''); return { colId: rowId }; }
        if (kind === 'RemoveColumn') { port.cols = port.cols.filter(c => c[0] !== rowId); delete t[rowId]; return null; }
        if (kind === 'UpdateRecord') {
          const i = t.id.indexOf(rowId);
          for (const [k, v] of Object.entries(values)) (t[k] ??= t.id.map(() => ''))[i] = v;
          if (port.cols.some(c => c[0] === 'Participation_By')) (t.Participation_By ??= t.id.map(() => ''))[i] = trigger;
        }
        return null;
      });
    },
    onOptions(fn) { queueMicrotask(() => fn({ cal_table: 'Ev', cal_mapping: { title: 'Titre', start: 'Debut' } })); },
    async saveOptions() {},
    subscribe() {},
    watchOtherTable() {},
  };
  return port;
}
const sourceOf = async (port, identity) => { const source = createSource(port, { wait: () => Promise.resolve(), identity }); await source.start(); return source; };

test('la source, hors de GFS : la première réponse apprend mon adresse par la colonne d\'aide (la marque part avec la réponse) ; ensuite le choix change ou se retire ; Annuler et Rétablir', async () => {
  const port = fakePort();
  let me = null;
  const source = await sourceOf(port, { me: () => me, known: () => false, learn: email => { me = email; } });
  assert.deepEqual(source.state.actions.map(a => [a.key, a.by]), [['Participation', 'Participation_By']]);
  const first = await source.respond(7, 'Participation', 'Oui');
  assert.deepEqual(port.applied[0], ['UpdateRecord', 'Ev', 7, { Participation_Oui: PROBE }], 'la marque, le temps que Grist remplisse l\'aide');
  assert.equal(me, 'moi@ex.fr');
  assert.deepEqual(port.applied.at(-1), ['UpdateRecord', 'Ev', 7, { Participation_Oui: 'moi@ex.fr' }], 'la marque disparaît avec la vraie réponse');
  assert.deepEqual(first.undo, ['UpdateRecord', 'Ev', 7, { Participation_Oui: '' }]);
  const second = await source.respond(7, 'Participation', 'Non');
  assert.deepEqual(port.applied.at(-1), ['UpdateRecord', 'Ev', 7, { Participation_Non: 'moi@ex.fr', Participation_Oui: '' }]);
  assert.deepEqual(second.undo, ['UpdateRecord', 'Ev', 7, { Participation_Non: '', Participation_Oui: 'moi@ex.fr' }]);
  await source.respond(7, 'Participation', 'Non');
  assert.deepEqual(port.applied.at(-1), ['UpdateRecord', 'Ev', 7, { Participation_Non: '' }], 'le même choix retire ma réponse');
  await assert.rejects(source.respond(7, 'Absente', 'Oui'), /action absente/);
  await assert.rejects(source.respond(99, 'Participation', 'Oui'), /ligne changée/);
});

test('la source : sans colonne d\'aide ni adresse, ou quand Grist ne dit pas d\'adresse, la réponse est refusée et la cellule rendue', async () => {
  const sans = fakePort({ avecAide: false });
  const seule = await sourceOf(sans, { me: () => null, known: () => false, learn: () => {} });
  await assert.rejects(seule.respond(7, 'Participation', 'Oui'), /answer\.noIdentity/);
  assert.deepEqual(sans.applied, [], 'rien d\'écrit');
  const muet = fakePort({ trigger: '' });
  const source = await sourceOf(muet, { me: () => null, known: () => false, learn: () => assert.fail('rien à apprendre') });
  await assert.rejects(source.respond(7, 'Participation', 'Oui'), /answer\.noIdentity/);
  assert.deepEqual(muet.applied.at(-1), ['UpdateRecord', 'Ev', 7, { Participation_Oui: '' }], 'la marque repart');
});

test('la source : créer l\'Action ajoute ses colonnes à la table lue (aide hors de GFS seulement), sans table ; Annuler les retire tant qu\'aucune réponse n\'y est', async () => {
  const port = fakePort({ avecAction: false });
  const source = await sourceOf(port, { me: () => null, known: () => false, learn: () => {} });
  const made = await source.addAttribute(templateOf('act'), { name: 'Participation', values: 'Je participe, Peut-être', lang: 'fr' });
  assert.deepEqual(port.applied.map(a => [a[0], a[1], a[2]]), [['AddColumn', 'Ev', 'Participation_Je_participe'], ['AddColumn', 'Ev', 'Participation_Peut_etre'], ['AddColumn', 'Ev', 'Participation_By']]);
  assert.deepEqual(made, { tableId: 'Ev', colId: 'Participation_Je_participe', colIds: ['Participation_Je_participe', 'Participation_Peut_etre', 'Participation_By'],
    answerIds: ['Participation_Je_participe', 'Participation_Peut_etre'], label: 'Participation', responses: true });
  assert.deepEqual(source.state.actions.map(a => a.choices.length), [2]);
  port.data.Ev.Participation_By = ['moi@ex.fr']; // l'aide se remplit seule : elle n'empêche pas d'annuler
  await source.undoAttribute(made);
  assert.deepEqual(port.applied.slice(-3).map(a => a[0]), ['RemoveColumn', 'RemoveColumn', 'RemoveColumn']);
  await source.addAttribute(templateOf('act'), { name: 'Participation', values: 'Je participe, Peut-être', lang: 'fr' });
  port.data.Ev.Participation_Peut_etre = ['ada@ex.fr'];
  await assert.rejects(source.undoAttribute(made), /attribut rempli/, 'une réponse reste');
  const gfs = fakePort({ avecAction: false });
  const dansGfs = await sourceOf(gfs, { me: () => 'gfs@ex.fr', known: () => true, learn: () => {} });
  await dansGfs.addAttribute(templateOf('act'), { name: 'Présence', values: 'Oui', lang: 'en' });
  assert.deepEqual(gfs.applied.map(a => a[2]), ['Presence_Oui'], 'dans GFS, sans colonne d\'aide');
});

// Consigne 012 de GFS, points 1 et 2 : dans GFS, jamais la colonne d'aide à formule, même quand GFS ne dit pas (encore) l'adresse ; répondre est alors refusé avec sa phrase.
test('dans GFS sans adresse connue : « Nouvel attribut › Action » pose ses colonnes sans la colonne d\'aide (aucune formule) ; répondre est refusé, rien n\'est écrit', async () => {
  const gfs = fakePort({ avecAction: false });
  const source = await sourceOf(gfs, { me: () => null, known: () => false, learn: () => {}, hosted: () => true });
  await source.addAttribute(templateOf('act'), { name: 'Présence', values: 'Oui, Non', lang: 'fr' });
  assert.deepEqual(gfs.applied.map(a => a[2]), ['Presence_Oui', 'Presence_Non'], 'aucune colonne d\'aide');
  assert.ok(gfs.applied.every(a => !a[3]?.formula), 'aucune formule');
  const applied = gfs.applied.length;
  await assert.rejects(source.respond(7, 'Présence', 'Oui'), /answer\.noIdentity/);
  assert.equal(gfs.applied.length, applied, 'rien d\'écrit');
});

test('la source, dans GFS : l\'adresse est connue, la réponse s\'écrit d\'un coup, sans marque', async () => {
  const port = fakePort({ avecAide: false });
  const source = await sourceOf(port, { me: () => 'gfs@ex.fr', known: () => true, learn: () => {} });
  await source.respond(7, 'Participation', 'Oui');
  assert.deepEqual(port.applied, [['UpdateRecord', 'Ev', 7, { Participation_Oui: 'gfs@ex.fr' }]]);
});

test('la fiche prête « répondre » : active quand l\'hôte ne dit aucune raison (null n\'est pas « hors de Grist ») ; grisée avec la raison de l\'hôte, ou hors de Grist', async () => {
  const { cardGestures } = await import('../app/shell.js');
  const ctx = (adapter) => ({ t: key => key, I18n: { language: 'fr' }, adapter: { today: () => '2026-12-03', ...adapter } });
  const details = { answers: [{ colId: 'Participation', label: 'Participation', mine: null, choices: [] }] };
  assert.equal(cardGestures(ctx({ answerRefusal: () => null }), { id: 7 }, details).answer.disabled, false);
  assert.deepEqual((({ disabled, reason }) => ({ disabled, reason }))(cardGestures(ctx({ answerRefusal: () => 'status.access' }), { id: 7 }, details).answer), { disabled: true, reason: 'status.access' });
  assert.equal(cardGestures(ctx({}), { id: 7 }, details).answer.reason, 'card.demoGrist');
  assert.equal(cardGestures(ctx({}), { id: 7 }, {}).answer.disabled, false, 'sans Action, rien à griser');
});
