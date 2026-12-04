// Règle d'interopérabilité d'Antoine (04/12/2026) : les valeurs d'un attribut se tapent à la main, ou viennent d'une colonne de n'importe quelle table (une Référence), l'annuaire
// de GFS d'abord. Une Référence se remplit alors comme un Tag, dans la fiche et dans la bulle de création ; ses choix sont les lignes de la table visée.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isRefTagColumn, refTagAction, refTagBlock, refValues } from '../app/grist/tags.js';
import { createCells, creationFields } from '../app/grist/create-cells.js';

const col = (id, type, extra = {}) => ({ id, label: id, type, isFormula: false, choices: [], ...extra });
const ETAB = col('Etab', 'Ref:Etablissements', { label: 'Établissement' });
const EQUIPE = col('Equipe', 'RefList:Annuaire', { label: 'Équipe' });
const NOMS = new Map([[3, 'Lycée Montaigne'], [1, 'Collège Cheverus'], [7, ''], [2, 'École Anatole France']]);

test('quelles Références se remplissent comme un Tag : pas une formule, ni les macro-événements, ni les agendas', () => {
  assert.deepEqual([ETAB, EQUIPE, col('M', 'Ref:Calendrier_Macros'), col('A', 'Ref:Calendrier_Agendas'), col('F', 'Ref:Etablissements', { isFormula: true }), col('T', 'Text')].map(isRefTagColumn),
    [true, true, false, false, false, false]);
  assert.deepEqual([refValues(3, ETAB), refValues(0, ETAB), refValues(['L', 2, 5], EQUIPE), refValues(null, EQUIPE)], [[3], [], [2, 5], []]);
});

test('la fiche : les lignes de la table visée, rangées par leur nom (sans nom : écartée), la valeur cochée ; illisible : rien', () => {
  const bloc = refTagBlock({ id: 9, Etab: 3 }, ETAB, NOMS);
  assert.deepEqual(bloc.choices.map(c => [c.value, c.label, c.on]), [[1, 'Collège Cheverus', false], [2, 'École Anatole France', false], [3, 'Lycée Montaigne', true]]);
  assert.equal(bloc.multi, false);
  assert.equal(refTagBlock({ id: 9 }, ETAB, null), null);
});

test('un clic pose ou retire : une Référence en garde une (0 la vide), une Liste de références en garde plusieurs', () => {
  assert.deepEqual(refTagAction('Ev', { id: 9, Etab: 3 }, ETAB, 1), ['UpdateRecord', 'Ev', 9, { Etab: 1 }]);
  assert.deepEqual(refTagAction('Ev', { id: 9, Etab: 3 }, ETAB, 3), ['UpdateRecord', 'Ev', 9, { Etab: 0 }]);
  assert.deepEqual(refTagAction('Ev', { id: 9, Equipe: ['L', 2] }, EQUIPE, 5), ['UpdateRecord', 'Ev', 9, { Equipe: ['L', 2, 5] }]);
  assert.deepEqual(refTagAction('Ev', { id: 9, Equipe: ['L', 2] }, EQUIPE, 2), ['UpdateRecord', 'Ev', 9, { Equipe: null }]);
  assert.throws(() => refTagAction('Ev', { id: 9 }, ETAB, 'Lycée'), /ligne visée illisible/);
});

test('la bulle de création : ses choix sont les lignes nommées ; sans elles, grisée ; ce qui est choisi s\'écrit en numéros', () => {
  const [etab, equipe] = creationFields({ attributes: [ETAB, EQUIPE], labels: new Map([['Etab', NOMS]]) });
  assert.deepEqual([etab.kind, etab.choices.map(c => c.label), etab.display], ['ref', ['Collège Cheverus', 'École Anatole France', 'Lycée Montaigne'], 'buttons']);
  assert.equal(equipe.kind, 'locked', 'la table visée ne se lit pas : grisée');
  assert.deepEqual(createCells({ Etab: 3, Equipe: [2, 5, 2] }, [ETAB, EQUIPE]), { Etab: 3, Equipe: ['L', 2, 5] });
});

test('les tables proposées : les annuaires de GFS d\'abord, puis les autres tables nommées, jamais celle des événements ni celles de l\'app', async () => {
  const { linkTargets, nameColumns } = await import('../app/setup/linked-values.js');
  const t = (id, cols) => ({ columns: cols.map(([cid, type, ref]) => ({ id: cid, label: cid, type, ref })) });
  const tables = { Evenements: t('E', [['Titre', 'Text', 1]]), Annuaire: t('A', [['Nom', 'Text', 5]]), Etablissements: t('S', [['manualSort', 'ManualSortPos', 8], ['Nom', 'Text', 9]]),
    Calendrier_Macros: t('M', [['Name', 'Text', 12]]), Chiffres: t('C', [['Photo', 'Attachments', 14]]), GFS_Filing: t('G', [['Nom', 'Text', 15]]) };
  const list = linkTargets({ tables, eventsTable: 'Evenements', directories: [{ name: 'Équipe', table: 'Annuaire', column: 'Nom', ref: 5 }] });
  assert.deepEqual(list.map(e => [e.table, e.column, e.ref, e.directory]), [['Annuaire', 'Nom', 5, true], ['Etablissements', 'Nom', 9, false]]);
  assert.deepEqual(nameColumns(tables, 'Etablissements').map(c => c.id), ['Nom'], 'ni manualSort ni une colonne d\'aide');
});

test('créer un attribut aux valeurs prises dans une table : une Référence (ou Liste de références) qui montre la colonne choisie, puis sa colonne d\'aide ; sans table, refusé', async () => {
  const { addAttributeAction, attributeProblem, templateOf } = await import('../app/grist/attribute-actions.js');
  const linked = { table: 'Etablissements', column: 'Nom', ref: 9 };
  assert.deepEqual(addAttributeAction('Ev', templateOf('one'), { name: 'Établissement', linked }), ['AddColumn', 'Ev', 'Etablissement', { type: 'Ref:Etablissements', label: 'Établissement', isFormula: false, visibleCol: 9 }]);
  assert.equal(addAttributeAction('Ev', templateOf('tag'), { name: 'Partenaires', linked })[3].type, 'RefList:Etablissements');
  assert.equal(attributeProblem(templateOf('one'), { name: 'X', values: '', linked }), null, 'pas de valeurs tapées à donner');
  assert.equal(attributeProblem(templateOf('one'), { name: 'X', linked: { table: 'Etablissements' } }), 'attr.error.linked');
  assert.equal(attributeProblem(templateOf('ind'), { name: 'X', linked }), 'attr.error.linked', 'seul un attribut à choix prend ses valeurs dans une table');
  const { addCreated, editAttribute, initialDraft } = await import('../app/setup/setup-model.js');
  const { setupGestures } = await import('../app/grist/setup-source.js');
  let draft = addCreated(initialDraft({ tableId: 'Ev', mapping: { title: 'Titre', start: 'Debut' }, attributes: [], saved: true }), templateOf('one'), { name: 'Établissement', values: 'a, b' });
  draft = editAttribute(draft, draft.selected, { linked });
  const lots = [];
  const port = { apply: async actions => { lots.push(actions); return actions.map(a => (a[0] === 'AddColumn' ? { colRef: 41, colId: 'Etablissement' } : null)); }, fetchTable: async () => ({ id: [] }) };
  const gestes = setupGestures({ state: { scope: null, tableId: 'Ev' }, port, pending: { track: p => p }, reload: async () => {}, saveOption: async () => {}, currentOptions: () => ({}),
    columnsOf: () => [{ id: 'Titre', label: 'Titre', type: 'Text' }, { id: 'Debut', label: 'Debut', type: 'DateTime:UTC' }], keys: { table: 't', mapping: 'm', attributes: 'a', presentation: 'p' } });
  await gestes.saveSetup(draft);
  assert.equal(lots[0][0][3].type, 'Ref:Etablissements');
  assert.deepEqual(lots[1], [['SetDisplayFormula', 'Ev', null, 41, '$Etablissement.Nom']], 'la colonne d\'aide, par le numéro rendu par Grist');
});
