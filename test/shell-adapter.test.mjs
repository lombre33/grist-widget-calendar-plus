// Ce que l'hôte dans Grist prête à la coquille du lot C (app/grist/shell-adapter.js) : quand on peut créer, ce que la bulle de création propose, et l'écriture qui rend de quoi
// Annuler et Rétablir. Sur des états d'essai : ce que Grist envoie se mesure dans le labo (test/grist/).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRefusal, creationInfoOf, gristShellAdapter, personRefusal } from '../app/grist/shell-adapter.js';

const COLUMNS = [
  { id: 'Titre', type: 'Text', isFormula: false },
  { id: 'Debut', type: 'DateTime:Europe/Paris', isFormula: false },
  { id: 'Fin', type: 'DateTime:Europe/Paris', isFormula: false },
  { id: 'Jour', type: 'Date', isFormula: false },
  { id: 'Calcul', type: 'Date', isFormula: true },
  { id: 'Type', type: 'Choice', isFormula: false, widgetOptions: { choices: ['Réunion', 'Congé'] } },
];
const TYPE = { id: 'Type', label: 'Type', type: 'Choice', isFormula: false, choices: [{ value: 'Réunion', fill: '#C8E6C9', text: '#1B5E20' }, { value: 'Congé' }] };

function state({ status = 'ready', mapping = { title: 'Titre', start: 'Debut', end: 'Fin', color: 'Type' }, add = true } = {}) {
  return { status, tableId: 'Evenements', mapping, abilities: { add, move: add }, model: { tables: { Evenements: { columns: COLUMNS } } }, attributes: [TYPE], rows: [], lines: [] };
}

test('créer : refusé tant que la source n\'est pas prête, avec la raison qui convient ; l\'accès incomplet dit d\'ouvrir l\'accès complet, pas de choisir les colonnes', () => {
  assert.equal(createRefusal(null), 'create.notReady');
  assert.equal(createRefusal(state({ status: 'loading' })), 'create.notReady');
  assert.equal(createRefusal(state({ status: 'setup' })), 'create.notReady');
  assert.equal(createRefusal(state({ status: 'access' })), 'status.access');
  assert.equal(createRefusal(state({ add: false })), 'create.readOnly');
  assert.equal(createRefusal(state()), null);
});

test('la bulle de création : l\'heure si Début garde l\'heure, la durée si Fin est reliée et saisie, les attributs de la fiche, la colonne des couleurs en tête', () => {
  const info = creationInfoOf(state());
  assert.equal(info.table, 'Evenements');
  assert.equal(info.timed, true);
  assert.equal(info.withEnd, true);
  assert.equal(info.demo, false);
  assert.equal(info.agenda, 'Evenements', 'sans agenda ouvert, le nom de la table');
  assert.deepEqual(info.fields.map(f => [f.colId, f.kind]), [['Type', 'choice']]);
  assert.deepEqual(info.fields[0].choices.map(o => o.value), ['Réunion', 'Congé']);
  const parJour = creationInfoOf(state({ mapping: { title: 'Titre', start: 'Jour', end: null, color: null } }));
  assert.deepEqual([parJour.timed, parJour.withEnd], [false, false], 'Date seule, sans Fin');
  assert.deepEqual(parJour.fields.map(f => f.colId), ['Type'], 'sans colonne des couleurs, les attributs dans leur ordre');
  assert.deepEqual(creationInfoOf({ ...state({ mapping: { title: 'Titre', start: 'Jour' } }), attributes: [] }).fields, [], 'aucun attribut : aucun encadré');
  assert.equal(creationInfoOf({ ...state(), agenda: { name: 'Agenda PUI' } }).agenda, 'Agenda PUI', 'dans un agenda, son nom');
  assert.equal(creationInfoOf(state({ mapping: { title: 'Titre', start: 'Jour', end: 'Calcul' } })).withEnd, false, 'une Fin à formule ne s\'écrit pas');
});

test('créer par l\'hôte : la source écrit, Annuler et Rétablir rejouent ses actions ; « Plus d\'options » sélectionne la ligne neuve dans Grist', async () => {
  const replayed = [];
  const selected = [];
  const source = {
    create: async demand => ({ id: 7, demand, undo: ['RemoveRecord', 'Evenements', 7], redo: ['AddRecord', 'Evenements', 7, {}] }),
    replay: async (action, opposite) => { replayed.push(`${action[0]} après ${opposite[0]}`); },
  };
  const adapter = gristShellAdapter({ getState: () => state(), source, side: { panel: { query: 'x', setQuery() {} } }, select: id => selected.push(id), t: key => key, today: () => '2026-12-01' });
  assert.equal(adapter.readOnly(), null);
  assert.equal(adapter.tableName(), 'Evenements');
  const steps = await adapter.create({ titre: 'Revue', debut: '2026-12-02T10:00', fin: '2026-12-02T11:00' });
  assert.deepEqual(selected, [], 'Enregistrer ne sélectionne rien');
  await steps.undo();
  await steps.redo();
  assert.deepEqual(replayed, ['RemoveRecord après AddRecord', 'AddRecord après RemoveRecord'], 'chaque retour sait quelle action a laissé la ligne telle qu\'elle est');
  const suite = await adapter.create({ titre: 'Suite', debut: '2026-12-02', fin: '2026-12-02' }, { select: true });
  assert.deepEqual(selected, [7]);
  assert.equal(suite.id, 7, 'l\'id rendu : « Plus d\'options » ouvre la fiche de l\'événement neuf (retour du 04/12)');
  assert.equal(adapter.query(), 'x');
});

test('créer par l\'hôte : sans id rendu par Grist, rien à annuler (null), et rien à sélectionner', async () => {
  const selected = [];
  const adapter = gristShellAdapter({ getState: () => state(), source: { create: async () => ({ id: null }) }, side: { panel: {} }, select: id => selected.push(id), t: key => key, today: () => '' });
  assert.equal(await adapter.create({ titre: 'Revue' }, { select: true }), null);
  assert.deepEqual(selected, []);
});

test('le fuseau du coin de l\'en-tête : celui de la colonne Début quand elle a des heures, rien (celui du navigateur) pour une colonne Date ou avant d\'être prêt', () => {
  const adapter = mapping => gristShellAdapter({ getState: () => state({ mapping }), source: {}, side: {}, select: () => {}, t: k => k, today: () => '2026-12-01' });
  assert.equal(adapter({ title: 'Titre', start: 'Debut' }).timeZone(), 'Europe/Paris');
  assert.equal(adapter({ title: 'Titre', start: 'Jour' }).timeZone(), null);
  const pasPret = gristShellAdapter({ getState: () => state({ status: 'setup' }), source: {}, side: {}, select: () => {}, t: k => k, today: () => '2026-12-01' });
  assert.equal(pasPret.timeZone(), null);
});

// L'annuaire de GFS (contrats de GFS 5.4, point 16).
const QUI = { id: 'Qui', label: 'Qui', type: 'Choice', isFormula: false, choices: [{ value: 'Ada' }] };
const withPerson = (mapping, columns = [...COLUMNS, QUI]) => ({ ...state({ mapping }), model: { tables: { Evenements: { columns } } }, attributes: [QUI] });

test('l\'annuaire : grisé hors de GFS d\'abord, puis avant d\'être prêt, puis selon la colonne Personne ; ouvert pour une colonne Texte, Choix ou Choix multiple', () => {
  const mapping = { title: 'Titre', start: 'Debut', person: 'Qui' };
  assert.equal(personRefusal(withPerson(mapping), false), 'person.notGfs');
  assert.equal(personRefusal({ ...withPerson(mapping), status: 'setup' }, true), 'create.notReady');
  assert.equal(personRefusal(null, true), 'create.notReady');
  assert.equal(personRefusal(withPerson({ title: 'Titre', start: 'Debut' }), true), 'person.noColumn');
  assert.equal(personRefusal(withPerson({ ...mapping, person: 'Agent' }, [...COLUMNS, { id: 'Agent', type: 'Ref:Agents', isFormula: false }]), true), 'person.ref');
  assert.equal(personRefusal(withPerson(mapping), true), null);
});

test('la bulle de création : la raison de l\'annuaire, et pas de champ pour la colonne Personne (elle se remplit par l\'annuaire)', () => {
  const info = creationInfoOf(withPerson({ title: 'Titre', start: 'Debut', person: 'Qui' }), true);
  assert.equal(info.person, null);
  assert.deepEqual(info.fields, [], 'la seule colonne du volet est la colonne Personne');
  assert.deepEqual(creationInfoOf(withPerson({ title: 'Titre', start: 'Debut' }), true).fields.map(f => f.colId), ['Qui'], 'non reliée à Personne, elle a son champ');
  assert.equal(creationInfoOf(withPerson({ title: 'Titre', start: 'Debut', person: 'Qui' })).person, 'person.notGfs', 'sans GFS, grisé');
});

test('l\'annuaire par l\'hôte : la fenêtre de GFS reçoit le titre ; la personne ajoutée rend de quoi Annuler et Rétablir ; déjà là : null', async () => {
  const asked = [];
  const replayed = [];
  const source = {
    addPerson: async (id, name) => (name === 'Ada' ? null : { undo: ['UpdateRecord', 'Evenements', id, { Qui: 'Ada' }], redo: ['UpdateRecord', 'Evenements', id, { Qui: name }] }),
    replay: async (action, opposite) => { replayed.push([action[3].Qui, opposite[3].Qui]); },
  };
  const directory = { hosted: () => true, choose: async titre => { asked.push(titre); return { nom: 'Camille' }; } };
  const adapter = gristShellAdapter({ getState: () => withPerson({ title: 'Titre', start: 'Debut', person: 'Qui' }), source, side: {}, select: () => {}, t: k => k, today: () => '', directory });
  assert.equal(adapter.personRefusal(), null);
  assert.deepEqual(await adapter.choosePerson('Personne de « Atelier »'), { nom: 'Camille' });
  assert.deepEqual(asked, ['Personne de « Atelier »']);
  const steps = await adapter.addPerson(4, 'Camille');
  await steps.undo();
  await steps.redo();
  assert.deepEqual(replayed, [['Ada', 'Camille'], ['Camille', 'Ada']]);
  assert.equal(await adapter.addPerson(4, 'Ada'), null);
  assert.equal(adapter.personReason(Object.assign(new Error('x'), { code: 'GFS_REFUSE' })), 'person.refused');
  const alone = gristShellAdapter({ getState: () => withPerson({ title: 'Titre', start: 'Debut', person: 'Qui' }), source, side: {}, select: () => {}, t: k => k, today: () => '' });
  assert.equal(alone.personRefusal(), 'person.notGfs', 'sans annuaire donné par l\'hôte : grisé');
});

// Consigne 004 de GFS : une Référence vers un annuaire que GFS a dit dégrise l'outil de la fiche ; la bulle de création ne regarde que la colonne Personne.
test('l\'annuaire en Référence : une rubrique qui vise un annuaire dit par GFS dégrise la fiche ; la bulle attend une colonne Personne qui le vise', () => {
  const people = { id: 'Intervenants', label: 'Intervenants', type: 'RefList:Directory_People', target: 'Directory_People', isFormula: false, choices: [] };
  const referent = { id: 'Referent', label: 'Référent', type: 'Ref:Directory_People', target: 'Directory_People', isFormula: false, choices: [] };
  const columns = [...COLUMNS, people, referent];
  const withRefs = mapping => ({ ...state({ mapping }), model: { tables: { Evenements: { columns } } }, attributes: [people] });
  const plain = { title: 'Titre', start: 'Debut' };
  assert.equal(personRefusal(withRefs(plain), true, ['Directory_People']), null);
  assert.equal(personRefusal(withRefs(plain), true, []), 'person.noColumn', 'GFS n\'a dit aucun annuaire (GFS d\'avant, ou pas encore répondu)');
  assert.equal(creationInfoOf(withRefs(plain), true, ['Directory_People']).person, 'person.noColumn', 'la bulle n\'écrit que la colonne Personne');
  assert.equal(creationInfoOf(withRefs({ ...plain, person: 'Referent' }), true, ['Directory_People']).person, null);
  const adapter = gristShellAdapter({ getState: () => withRefs(plain), source: {}, side: {}, select: () => {}, t: k => k, today: () => '',
    directory: { hosted: () => true, choose: async () => null, tables: () => ['Directory_People'] } });
  assert.equal(adapter.personRefusal(), null);
});
