// Le circuit de validation (choix du porteur du 04/12, 11 h 42 : « Un groupe par établissement » ; proposition « Calendar+ : circuit de validation ») : une ou deux étapes,
// l'établissement qui valide puis l'administration qui publie, « Modéré par » qui garde qui a décidé chaque étape, et le réglage « Circuit de validation » de « À modérer ».
// Ce que Grist fait de la formule de « Modéré par » se mesure dans le labo (test/grist/sonde-moderation.cjs, test/grist/essai-circuit.cjs) ; ici, un port qui n'en calcule aucune.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STEP_DECISIONS, VALIDATED, canDecide, circuitChange, markStatus, moderationOf, parseModeration, pendingItems, stepOf } from '../app/moderation/moderation-model.js';
import { moderationInfo } from '../app/moderation/moderation-host.js';
import { MODERATION_TEXTS } from '../app/moderation/moderation-texts.js';
import { reviewFormula } from '../app/moderation/review.js';
import { PROVENANCE_KEY } from '../app/provenance/provenance.js';
import { AGENDAS_TABLE, EVENTS_TABLE } from '../app/grist/agenda-files.js';
import { detailsOf } from '../app/grist/shell-adapter.js';
import { createSource } from '../app/grist/source.js';
import { proposedHint } from '../app/shell.js';

const P = 'Proposé';
const ONE = Object.freeze({ column: 'Status', proposed: P, published: 'Publié', refused: 'Refusé' });
const TWO = Object.freeze({ ...ONE, validated: VALIDATED, establishment: 'Organizer' });
const statusColumn = (values = [P, 'Publié', 'Refusé']) => ({ id: 'Status', type: 'Choice', choices: values.map(value => ({ value })), options: { choices: values } });

test('les étapes : un circuit en deux étapes fait valider « Proposé » par l\'établissement, puis publier ; en une étape, « Proposé » se publie ; décidé : plus rien', () => {
  assert.equal(stepOf(TWO, P), 'validate');
  assert.equal(stepOf(TWO, VALIDATED), 'publish');
  assert.equal(stepOf(ONE, P), 'publish');
  assert.equal(stepOf(ONE, VALIDATED), null, 'une étape : la valeur d\'étape ne compte pas');
  for (const done of ['Publié', 'Refusé', '', null]) assert.equal(stepOf(TWO, done), null);
  assert.equal(stepOf(null, P), null);
  assert.deepEqual(STEP_DECISIONS, { validate: ['validated', 'refused'], publish: ['published', 'refused'] });
  assert.equal(canDecide(TWO, P, 'validated'), true);
  assert.equal(canDecide(TWO, P, 'published'), false, 'publier avant la validation : non');
  assert.equal(canDecide(TWO, P, 'refused'), true, 'l\'établissement peut refuser');
  assert.equal(canDecide(TWO, VALIDATED, 'published'), true);
  assert.equal(canDecide(TWO, VALIDATED, 'validated'), false, 'déjà validé');
  assert.equal(canDecide(TWO, VALIDATED, 'refused'), true, 'l\'administration peut refuser');
  assert.equal(canDecide(ONE, P, 'validated'), false, 'une étape : rien à valider');
  assert.equal(canDecide(ONE, P, 'published'), true);
  assert.equal(canDecide(TWO, 'Publié', 'refused'), false);
});

test('les réglages lus : le circuit garde `validated` et `establishment` quand ils sont des textes ; l\'agenda les écarte quand la colonne ne les a pas', () => {
  assert.deepEqual(parseModeration({ ...ONE, validated: VALIDATED, establishment: 'Organizer', autre: 1 }), TWO);
  assert.deepEqual(parseModeration({ ...ONE, validated: '  ', establishment: 3 }), ONE, 'un texte vide ou autre chose : une étape');
  const state = (choices, columns = []) => ({ status: 'ready', tableId: 'E', agenda: { settings: { moderation: TWO } },
    model: { tables: { E: { columns: [statusColumn(choices), ...columns] } } } });
  assert.deepEqual(moderationOf(state([P, 'Publié', 'Refusé', VALIDATED], [{ id: 'Organizer', type: 'Choice' }])), TWO);
  assert.deepEqual(moderationOf(state([P, 'Publié', 'Refusé'], [{ id: 'Organizer', type: 'Choice' }])), { ...ONE, establishment: 'Organizer' }, 'la valeur d\'étape manque aux choix : une étape');
  assert.deepEqual(moderationOf(state([P, 'Publié', 'Refusé', VALIDATED])), { ...ONE, validated: VALIDATED }, 'la colonne de l\'établissement a disparu : elle ne compte plus');
});

test('« À modérer » : chaque événement dit son étape et son établissement, le plus proche d\'abord ; l\'étiquette dit « Validé par l\'établissement » comme « Proposé »', () => {
  const rows = [{ id: 1, Status: P, Organizer: 'Lycée A' }, { id: 2, Status: VALIDATED, Organizer: 'Collège B' }, { id: 3, Status: 'Publié' }, { id: 4, Status: P }];
  const lines = [{ id: 1, debut: '2026-12-10T10:00' }, { id: 2, debut: '2026-12-09T10:00' }, { id: 3, debut: '2026-12-08' }, { id: 4 }];
  assert.deepEqual(pendingItems(rows, lines, TWO).map(i => [i.id, i.step, i.establishment]), [[2, 'publish', 'Collège B'], [1, 'validate', 'Lycée A'], [4, 'validate', '']]);
  assert.deepEqual(pendingItems(rows, lines, ONE).map(i => [i.id, i.step, 'establishment' in i]), [[1, 'publish', false], [4, 'publish', false]]);
  const labels = { proposed: 'Proposé', validated: 'Validé', refused: 'Refusé' };
  const marked = markStatus([{ id: 2, categorie: 'Atelier' }, { id: 3, categorie: 'Atelier' }], rows, TWO, labels);
  assert.deepEqual(marked.map(l => [l.categorie, l.categorieSeule]), [['Validé · Atelier', 'Atelier'], ['Atelier', undefined]]);
  assert.equal(markStatus([{ id: 2, categorie: 'Atelier' }], rows, ONE, labels)[0].categorie, 'Atelier', 'une étape : la valeur d\'étape n\'est pas un statut');
});

test('le circuit voulu : deux étapes ajoutent la valeur d\'étape aux choix du statut (un ModifyColumn à part, qui garde les couleurs) et son contraire ; une étape retire le circuit des réglages', () => {
  const column = { ...statusColumn(), options: { choices: [P, 'Publié', 'Refusé'], choiceOptions: { [P]: { fillColor: '#FFF4D6' } } } };
  const two = circuitChange('E', ONE, column, { steps: 2, establishment: 'Organizer' });
  assert.deepEqual(two.moderation, TWO);
  assert.deepEqual(two.choice, ['ModifyColumn', 'E', 'Status', { widgetOptions: JSON.stringify({ choices: [P, 'Publié', 'Refusé', VALIDATED], choiceOptions: { [P]: { fillColor: '#FFF4D6' } } }) }]);
  assert.deepEqual(JSON.parse(two.restore[3].widgetOptions).choices, [P, 'Publié', 'Refusé']);
  const known = circuitChange('E', ONE, statusColumn([P, 'Publié', 'Refusé', VALIDATED]), { steps: 2, establishment: 'Organizer' });
  assert.deepEqual([known.choice, known.restore], [null, null], 'la valeur est déjà un choix : rien à modifier');
  assert.deepEqual(circuitChange('E', { ...TWO, validated: 'Vu' }, statusColumn([P, 'Publié', 'Refusé', 'Vu']), { steps: 2, establishment: 'Lieu' }).moderation,
    { ...ONE, validated: 'Vu', establishment: 'Lieu' }, 'une valeur d\'étape déjà choisie se garde ; l\'établissement change');
  assert.deepEqual(circuitChange('E', TWO, statusColumn(), { steps: 1 }), { moderation: { ...ONE, establishment: 'Organizer' }, choice: null, restore: null },
    'une étape garde l\'attribut de l\'établissement, pour le retour à deux');
  assert.deepEqual(circuitChange('E', ONE, statusColumn(), { steps: 1 }).moderation, ONE);
});

test('l\'avis d\'un événement proposé dit le circuit : la publication (une étape), ou la validation puis la publication (deux étapes) ; hors modération, rien', () => {
  assert.equal(proposedHint({ shown: true, steps: 1 }), 'mod.proposedHint');
  assert.equal(proposedHint({ shown: true, steps: 2 }), 'mod.proposedHintTwo');
  assert.equal(proposedHint({ shown: false, steps: 1 }), null);
  assert.equal(proposedHint(undefined), null);
});

test('les textes du circuit existent en français et en anglais', () => {
  for (const key of ['mod.introTwo', 'mod.validate', 'mod.validateTip', 'mod.validated', 'mod.validatedNew', 'mod.publishedNew', 'mod.refusedNew', 'mod.stepValidate', 'mod.stepValidateOf',
    'mod.stepPublish', 'mod.circuit', 'mod.oneStep', 'mod.oneStepTip', 'mod.twoSteps', 'mod.twoStepsTip', 'mod.oneStepNote', 'mod.twoStepsNote', 'mod.unitLabel', 'mod.circuitOne',
    'mod.circuitTwo', 'mod.unitSet', 'mod.proposedHintTwo', 'moderation.changed', 'moderation.stepsBusy', 'moderation.noUnit', 'moderation.noChoice', 'provenance.reviewed']) {
    const text = MODERATION_TEXTS[key] ?? null;
    if (key === 'provenance.reviewed') continue; // dans les textes de la provenance
    assert.ok(text?.fr && text?.en, key);
  }
});

// Un document de Grist en mémoire, assez pour la source : tables, colonnes (options gardées telles qu'envoyées), lignes. Aucune formule n'y est calculée.
function fakeDoc(initial = {}) {
  const doc = structuredClone(initial);
  let nextRef = 100;
  for (const t of Object.values(doc)) t.columns = t.columns.map(c => ({ ref: nextRef++, ...c }));
  const port = {
    applied: [], lots: [], options: null, doc, refuse: null,
    async metadata() {
      const ids = Object.keys(doc);
      const cols = ids.flatMap((tableId, i) => doc[tableId].columns.map((c, j) => ({ ...c, parentId: i + 1, pos: j })));
      return {
        tables: { id: ids.map((_, i) => i + 1), tableId: ids, summarySourceTable: ids.map(() => 0) },
        columns: { id: cols.map(c => c.ref), parentId: cols.map(c => c.parentId), colId: cols.map(c => c.id), label: cols.map(c => c.label ?? c.id), type: cols.map(c => c.type),
          isFormula: cols.map(() => false), formula: cols.map(c => c.formula ?? ''), widgetOptions: cols.map(c => c.widgetOptions ?? ''), visibleCol: cols.map(() => 0), parentPos: cols.map(c => c.pos) },
      };
    },
    async sectionTable() { return Object.keys(doc)[0] ?? null; },
    async fetchTable(id) {
      if (!doc[id]) throw new Error(`KeyError ${id}`);
      const names = ['id', ...doc[id].columns.map(c => c.id)];
      return Object.fromEntries(names.map(n => [n, doc[id].rows.map(r => r[n] ?? null)]));
    },
    async apply(actions) {
      if (port.refuse && actions.some(a => a[0] === port.refuse)) throw new Error(`refusé : ${port.refuse}`);
      port.applied.push(...actions);
      port.lots.push(actions);
      return actions.map(action => applyOne(doc, action, () => nextRef++));
    },
    onOptions(fn) { queueMicrotask(() => fn(port.options ?? {})); },
    async saveOptions(next) { port.options = next; },
    subscribe() {},
    watchOtherTable() {},
  };
  return port;
}
function applyOne(doc, [kind, tableId, a, b], newRef) {
  const t = doc[tableId];
  switch (kind) {
    case 'AddColumn': { const ref = newRef(); t.columns.push({ ref, id: a, ...b }); return { colId: a, colRef: ref }; }
    case 'ModifyColumn': Object.assign(t.columns.find(c => c.id === a), b); return null;
    case 'RemoveColumn': t.columns = t.columns.filter(c => c.id !== a); t.rows.forEach(r => delete r[a]); return null;
    case 'AddRecord': { const id = a ?? Math.max(0, ...t.rows.map(r => r.id)) + 1; t.rows.push({ id, ...b }); return id; }
    case 'UpdateRecord': Object.assign(t.rows.find(r => r.id === a), b); return null;
    case 'BulkUpdateRecord': a.forEach((id, i) => Object.assign(t.rows.find(r => r.id === id), Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v[i]])))); return null;
    default: throw new Error(`action inconnue ${kind}`);
  }
}

const choices = list => JSON.stringify({ choices: list });
// Un agenda modéré : `moderation` ses réglages, `values` les choix du statut, `rows` ses événements (Status et Organizer).
function agendaDoc({ moderation = TWO, values = [P, VALIDATED, 'Publié', 'Refusé'], rows }) {
  return {
    [AGENDAS_TABLE]: { columns: [{ id: 'Name', type: 'Text' }, { id: 'Kind', type: 'Text' }, { id: 'Settings', type: 'Text' }],
      rows: [{ id: 1, Name: 'Semaine de l\'innovation', Kind: 'agenda', Settings: JSON.stringify({ moderation }) }] },
    [EVENTS_TABLE]: {
      columns: [{ id: 'Agenda', type: `Ref:${AGENDAS_TABLE}` }, { id: 'Title', type: 'Text' }, { id: 'Start', type: 'DateTime:UTC' },
        { id: 'Status', type: 'Choice', widgetOptions: choices(values) }, { id: 'Organizer', type: 'Choice', widgetOptions: choices(['Lycée A', 'Collège B']) }],
      rows: rows.map(row => ({ Agenda: 1, Start: Date.UTC(2026, 11, 10, 9) / 1000, ...row })),
    },
  };
}
const ROWS = [{ id: 1, Title: 'Atelier', Status: P, Organizer: 'Lycée A' }, { id: 2, Title: 'Forum', Status: 'Publié', Organizer: 'Collège B' },
  { id: 3, Title: 'Visite', Status: 'Refusé' }, { id: 4, Title: 'Conférence', Status: P, Organizer: 'Collège B' }];
const OUTSIDE = { me: () => null, known: () => false, learn: () => {}, hosted: () => false, who: () => null };
const IN_GFS = { me: () => 'ana@ex.fr', known: () => true, learn: () => {}, hosted: () => true, who: () => 'Ana Martin <ana@ex.fr>' };
async function open(initial, identity = OUTSIDE) {
  const port = fakeDoc(initial);
  const source = createSource(port, { wait: () => Promise.resolve(), identity, language: () => 'fr' });
  await source.openAgenda(1);
  await source.start();
  const row = id => port.doc[EVENTS_TABLE].rows.find(r => r.id === id);
  const settings = () => JSON.parse(port.doc[AGENDAS_TABLE].rows[0].Settings).moderation;
  return { port, source, row, settings };
}
const marked = { [PROVENANCE_KEY]: 'reviewed' };

test('hors de GFS, la première décision fait naître « Modéré par » (formule déclenchée) dans le même lot, qui marque les lignes déjà décidées ; Annuler la retire, Rétablir la recrée', async () => {
  const { port, source, row } = await open(agendaDoc({ rows: ROWS }));
  await assert.rejects(source.moderate(1, 'published'), /moderation\.changed/, 'publier avant la validation de l\'établissement');
  const made = await source.moderate(1, 'validated');
  const [add, marks, put] = port.lots.at(-1);
  assert.deepEqual(add, ['AddColumn', EVENTS_TABLE, 'ReviewedBy', { type: 'Text', label: 'Modéré par', isFormula: false, widgetOptions: JSON.stringify(marked),
    formula: reviewFormula('Status', P), recalcWhen: 2 }]);
  assert.deepEqual(marks, ['BulkUpdateRecord', EVENTS_TABLE, [2, 3], { ReviewedBy: ['Publié · ', 'Refusé · '] }], 'sinon la formule y écrirait la première personne qui les modifie');
  assert.deepEqual(put, ['UpdateRecord', EVENTS_TABLE, 1, { Status: VALIDATED }], 'hors de GFS, Grist écrit la personne lui-même');
  assert.equal(made.createdColumn, 'Modéré par', 'l\'avis le dit');
  assert.equal(row(1).Status, VALIDATED);
  await made.steps.undo();
  assert.deepEqual(port.lots.at(-1), [['UpdateRecord', EVENTS_TABLE, 1, { Status: P }], ['RemoveColumn', EVENTS_TABLE, 'ReviewedBy']], 'les marques ne comptent pas : la colonne repart');
  await made.steps.redo();
  assert.deepEqual(port.lots.at(-1).map(a => a[0]), ['AddColumn', 'BulkUpdateRecord', 'UpdateRecord']);
  assert.equal(row(1).Status, VALIDATED);
  const second = await source.moderate(4, 'refused');
  assert.deepEqual(port.lots.at(-1), [['UpdateRecord', EVENTS_TABLE, 4, { Status: 'Refusé' }]], 'la colonne est là : le statut seul');
  assert.equal(second.steps, undefined);
  row(4).ReviewedBy = 'Refusé · Lou <lou@ex.fr>'; // ce que la formule écrit dans Grist
  await made.steps.undo();
  assert.deepEqual(port.lots.at(-1), [['UpdateRecord', EVENTS_TABLE, 1, { Status: P }]], 'une autre décision s\'en sert : la colonne reste');
});

test('dans GFS, Calendar+ écrit lui-même chaque décision dans « Modéré par » (sans formule ni marque) ; Annuler et Rétablir rejouent le statut et la ligne', async () => {
  const { port, source, row } = await open(agendaDoc({ rows: ROWS }), IN_GFS);
  const made = await source.moderate(1, 'validated');
  const [add, put] = port.lots.at(-1);
  assert.equal(port.lots.at(-1).length, 2, 'aucune marque : la colonne n\'a pas de formule');
  assert.equal('formula' in add[3], false, 'dans GFS, une app ne pose pas de formule');
  assert.deepEqual(put, ['UpdateRecord', EVENTS_TABLE, 1, { Status: VALIDATED, ReviewedBy: `${VALIDATED} · Ana Martin <ana@ex.fr>` }]);
  const published = await source.moderate(1, 'published');
  assert.equal(row(1).ReviewedBy, `${VALIDATED} · Ana Martin <ana@ex.fr>\nPublié · Ana Martin <ana@ex.fr>`, 'une ligne par étape, dans l\'ordre');
  await source.replay(published.undo, published.redo);
  assert.deepEqual([row(1).Status, row(1).ReviewedBy], [VALIDATED, `${VALIDATED} · Ana Martin <ana@ex.fr>`], 'Annuler rend la ligne d\'avant');
  await source.replay(published.redo, published.undo);
  assert.equal(row(1).Status, 'Publié');
  await assert.rejects(made.steps.undo(), /ligne changée/, 'la ligne a changé depuis la validation : Annuler ne l\'écrase pas');
});

test('Grist refuse « Modéré par » (règles d\'accès) : la décision se fait sans elle, et la visite ne la redemande plus', async () => {
  const { port, source, row } = await open(agendaDoc({ rows: ROWS }));
  port.refuse = 'AddColumn';
  const made = await source.moderate(1, 'validated');
  assert.deepEqual(port.lots.at(-1), [['UpdateRecord', EVENTS_TABLE, 1, { Status: VALIDATED }]]);
  assert.equal(made.createdColumn, undefined);
  port.refuse = null;
  await source.moderate(1, 'published');
  assert.deepEqual(port.lots.at(-1).map(a => a[0]), ['UpdateRecord']);
  assert.equal(row(1).Status, 'Publié');
});

test('« Deux étapes » : la valeur d\'étape s\'ajoute aux choix du statut (son propre lot), puis les réglages ; Annuler rend les deux, Rétablir les refait', async () => {
  const { port, source, settings } = await open(agendaDoc({ moderation: ONE, values: [P, 'Publié', 'Refusé'], rows: ROWS }));
  assert.deepEqual(moderationInfo(source.state).circuit, { steps: 1, establishment: null, candidates: [{ id: 'Organizer', label: 'Organisateur' }], busy: false });
  await assert.rejects(source.moderate(1, 'validated'), /moderation\.changed/, 'une étape : rien à valider');
  const made = await source.setCircuit({ steps: 2, establishment: 'Organizer' });
  assert.equal(made.key, 'mod.circuitTwo');
  const [choice, write] = port.lots.slice(-2);
  assert.deepEqual(choice, [['ModifyColumn', EVENTS_TABLE, 'Status', { widgetOptions: choices([P, 'Publié', 'Refusé', VALIDATED]) }]], 'seul dans son lot (règle du courtier de GFS)');
  assert.deepEqual(write.map(a => a[0]), ['UpdateRecord']);
  assert.deepEqual(settings(), TWO);
  assert.deepEqual(moderationInfo(source.state).circuit.steps, 2);
  assert.equal(stepOf(moderationOf(source.state), P), 'validate');
  await made.undo();
  assert.deepEqual(settings(), ONE);
  assert.deepEqual(port.lots.at(-1), [['ModifyColumn', EVENTS_TABLE, 'Status', { widgetOptions: choices([P, 'Publié', 'Refusé']) }]], 'la valeur ne sert à personne : elle repart');
  await made.redo();
  assert.deepEqual(settings(), TWO);
  assert.equal(port.lots.at(-2)[0][0], 'ModifyColumn', 'la valeur revient avant les réglages');
  const unit = await source.setCircuit({ steps: 2, establishment: 'Title' });
  assert.equal(unit.key, 'mod.unitSet', 'changer l\'établissement : les réglages seuls');
  assert.equal(port.lots.at(-1)[0][0], 'UpdateRecord');
  assert.equal(settings().establishment, 'Title');
  await unit.undo();
  assert.equal(settings().establishment, 'Organizer');
  assert.equal(await source.setCircuit({ steps: 2, establishment: 'Organizer' }), null, 'rien ne change : aucun geste');
});

test('Annuler « Deux étapes » quand un événement a été validé entre-temps : les réglages reviennent, la valeur reste un choix (la ligne s\'en sert)', async () => {
  const { port, source, settings } = await open(agendaDoc({ moderation: ONE, values: [P, 'Publié', 'Refusé'], rows: ROWS }));
  const made = await source.setCircuit({ steps: 2, establishment: 'Organizer' });
  await source.moderate(1, 'validated');
  await made.undo();
  assert.deepEqual(settings(), ONE);
  assert.ok(JSON.parse(port.doc[EVENTS_TABLE].columns.find(c => c.id === 'Status').widgetOptions).choices.includes(VALIDATED));
});

test('« Une étape » : refusé tant qu\'un événement attend la publication ; ensuite, les réglages seuls (la valeur reste un choix) ; deux étapes sans établissement : refusé', async () => {
  const { port, source, settings } = await open(agendaDoc({ rows: [...ROWS, { id: 5, Title: 'Salon', Status: VALIDATED, Organizer: 'Lycée A' }] }));
  assert.deepEqual(moderationInfo(source.state).circuit, { steps: 2, establishment: 'Organizer', candidates: [{ id: 'Organizer', label: 'Organisateur' }], busy: true });
  await assert.rejects(source.setCircuit({ steps: 1 }), /moderation\.stepsBusy/);
  await source.moderate(5, 'published');
  const made = await source.setCircuit({ steps: 1 });
  assert.equal(made.key, 'mod.circuitOne');
  assert.deepEqual(port.lots.at(-1).map(a => a[0]), ['UpdateRecord'], 'aucun ModifyColumn : les choix restent');
  assert.deepEqual(settings(), { ...ONE, establishment: 'Organizer' });
  assert.deepEqual(moderationInfo(source.state).circuit, { steps: 1, establishment: 'Organizer', candidates: [{ id: 'Organizer', label: 'Organisateur' }], busy: false },
    '« Deux étapes » retrouvera l\'établissement');
  await assert.rejects(source.setCircuit({ steps: 2, establishment: 'Absente' }), /moderation\.noUnit/);
  await assert.rejects(source.setCircuit({ steps: 3 }), /moderation\.none/);
  await made.undo();
  assert.deepEqual(settings(), TWO);
});

test('le courtier de GFS refuse d\'ajouter la valeur d\'étape : la personne lit quoi faire, et rien n\'a changé', async () => {
  const { port, source, settings } = await open(agendaDoc({ moderation: ONE, values: [P, 'Publié', 'Refusé'], rows: ROWS }), IN_GFS);
  port.refuse = 'ModifyColumn';
  await assert.rejects(source.setCircuit({ steps: 2, establishment: 'Organizer' }), /moderation\.noChoice/);
  assert.deepEqual(settings(), ONE);
  // Mesuré dans le labo de GFS : « ajoutez ce choix dans Grist, puis réessayez » ; réessayer relit la colonne et n'envoie plus de ModifyColumn.
  port.doc[EVENTS_TABLE].columns.find(c => c.id === 'Status').widgetOptions = choices([P, 'Publié', 'Refusé', VALIDATED]);
  const made = await source.setCircuit({ steps: 2, establishment: 'Organizer' });
  assert.equal(made.key, 'mod.circuitTwo');
  assert.ok(!port.lots.at(-1).some(a => a[0] === 'ModifyColumn'));
  assert.deepEqual(settings(), TWO);
});

test('la fiche : « Modéré par » se lit en une ligne par décision, pour l\'administration de l\'agenda seule', async () => {
  const { source, row } = await open(agendaDoc({ rows: ROWS }), IN_GFS);
  await source.moderate(1, 'validated');
  await source.moderate(1, 'published');
  assert.ok(row(1).ReviewedBy);
  const admin = detailsOf({ ...source.state, rights: { role: 'admin' } }, 1, {});
  const visitor = detailsOf({ ...source.state, rights: { role: 'visitor' } }, 1, {});
  assert.deepEqual(admin.reviews?.map(r => [r.status, r.name, r.email]), [[VALIDATED, 'Ana Martin', 'ana@ex.fr'], ['Publié', 'Ana Martin', 'ana@ex.fr']]);
  assert.equal(visitor.reviews, undefined, 'les autres ne lisent pas qui a décidé');
});
