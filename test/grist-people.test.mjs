// La personne de l'annuaire de GFS dans la colonne Personne (app/grist/people.js) : où l'écrire, sous quelle forme, ce qui ne s'écrit pas deux fois, et les refus de GFS en mots.
// Ce que GFS rend (`choisirPersonne`) suit ses contrats (5.4, point 16) : { nom, email, titre, telephone, annuaire }, des textes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { personAction, personName, personRefusalReason, personTarget, pickTitle, withPerson } from '../app/grist/people.js';

const col = (id, type, isFormula = false) => ({ id, label: id, type, isFormula, choices: [] });
const COLUMNS = [col('Titre', 'Text'), col('Debut', 'Date'), col('Qui', 'Text'), col('Equipe', 'ChoiceList'), col('Resp', 'Choice'), col('Agent', 'Ref:Agents'),
  col('Agents', 'RefList:Agents'), col('Calcul', 'Text', true)];
const mapping = person => ({ title: 'Titre', start: 'Debut', end: null, color: null, place: null, person });

test('où écrire : une colonne Texte, Choix ou Choix multiple reliée à Personne ; sinon la raison', () => {
  assert.deepEqual([personTarget(mapping('Qui'), COLUMNS).kind, personTarget(mapping('Equipe'), COLUMNS).kind, personTarget(mapping('Resp'), COLUMNS).kind], ['text', 'list', 'choice']);
  assert.equal(personTarget(mapping('Qui'), COLUMNS).column.id, 'Qui');
  assert.deepEqual(personTarget(mapping(null), COLUMNS), { reason: 'person.noColumn' });
  assert.deepEqual(personTarget(mapping('Disparue'), COLUMNS), { reason: 'person.noColumn' }, 'une colonne reliée qui n\'existe plus');
  assert.deepEqual(personTarget(mapping('Calcul'), COLUMNS), { reason: 'person.formula' });
  assert.deepEqual(personTarget(mapping('Agent'), COLUMNS), { reason: 'person.ref' });
  assert.deepEqual(personTarget(mapping('Agents'), COLUMNS), { reason: 'person.ref' });
  assert.deepEqual(personTarget(null, COLUMNS), { reason: 'person.noColumn' });
});

test('le nom : celui de la fiche, sans espaces en trop ; l\'adresse quand l\'annuaire n\'a pas de nom ; rien quand GFS n\'a rien rendu (annulé)', () => {
  assert.equal(personName({ nom: '  Camille   Martin ', email: 'c.martin@exemple.fr' }), 'Camille Martin');
  assert.equal(personName({ nom: '', email: ' c.martin@exemple.fr ' }), 'c.martin@exemple.fr');
  assert.equal(personName(null), '');
  assert.equal(personName({ nom: 42 }), '');
});

test('Texte : le nom s\'ajoute après une virgule ; une personne déjà nommée (casse et espaces ignorés) ne s\'écrit pas deux fois', () => {
  assert.equal(withPerson('', 'Camille Martin', 'text'), 'Camille Martin');
  assert.equal(withPerson(null, 'Camille Martin', 'text'), 'Camille Martin');
  assert.equal(withPerson('Ada Lovelace ', 'Camille Martin', 'text'), 'Ada Lovelace, Camille Martin');
  assert.equal(withPerson('Ada; camille  martin', 'Camille Martin', 'text'), undefined);
  assert.equal(withPerson('Ada et Camille Martin', 'Camille Martin', 'text'), 'Ada et Camille Martin, Camille Martin', 'seules la virgule, le point-virgule et le retour à la ligne séparent');
});

test('Choix multiple : un nom de plus dans la liste ; Choix : le nom remplace l\'ancien ; rien quand il y est déjà', () => {
  assert.deepEqual(withPerson(null, 'Camille', 'list'), ['L', 'Camille']);
  assert.deepEqual(withPerson(['L', 'Ada'], 'Camille', 'list'), ['L', 'Ada', 'Camille']);
  assert.equal(withPerson(['L', 'Ada', 'camille'], 'Camille', 'list'), undefined);
  assert.equal(withPerson('Ada', 'Camille', 'choice'), 'Camille');
  assert.equal(withPerson('', 'Camille', 'choice'), 'Camille');
  assert.equal(withPerson('Camille', 'Camille', 'choice'), undefined);
});

test('l\'action : un UpdateRecord de la seule colonne Personne, avec ce que la ligne a maintenant ; null quand la personne y est déjà ; une Référence refuse', () => {
  const context = { mapping: mapping('Qui'), columns: COLUMNS };
  assert.deepEqual(personAction('Evenements', { id: 4, Qui: 'Ada', Titre: 'Atelier' }, ' Camille ', context), ['UpdateRecord', 'Evenements', 4, { Qui: 'Ada, Camille' }]);
  assert.equal(personAction('Evenements', { id: 4, Qui: 'Ada, Camille' }, 'Camille', context), null);
  assert.throws(() => personAction('Evenements', { id: 4 }, 'Camille', { mapping: mapping('Agent'), columns: COLUMNS }), /personne \(person\.ref\)/);
  assert.throws(() => personAction('Evenements', { id: 4 }, '  ', context), /sans nom/);
});

test('les refus de GFS en mots : accès, droit non déclaré, GFS absent, le reste', () => {
  assert.equal(personRefusalReason(Object.assign(new Error('x'), { code: 'GFS_ACCES' })), 'status.access');
  assert.equal(personRefusalReason(Object.assign(new Error('x'), { code: 'GFS_REFUSE' })), 'person.refused');
  assert.equal(personRefusalReason(new Error('GFS absent')), 'person.notGfs');
  assert.equal(personRefusalReason(new Error('GFS ne répond pas : choisirPersonne')), 'person.failed');
  assert.equal(personRefusalReason(undefined), 'person.failed');
});

test('le titre de la fenêtre de GFS tient en 120 signes', () => {
  assert.equal(pickTitle('Personne de « Atelier »'), 'Personne de « Atelier »');
  const long = pickTitle(`Personne de « ${'x'.repeat(200)} »`);
  assert.equal(long.length, 120);
  assert.ok(long.endsWith('…'));
});

// Consigne 004 de GFS : une Référence vers un annuaire reçoit la ligne de la personne choisie (kit 0.38.0 : `table` et `ligne`, ensemble ou pas du tout).
const ref = (id, type, target, extra = {}) => ({ id, label: id, type, isFormula: false, choices: [], target, ...extra });
const PEOPLE = ref('Intervenants', 'RefList:Directory_People', 'Directory_People');
const ROOM = ref('Salle', 'Ref:Salles', 'Salles');
const REFS = [col('Titre', 'Text'), col('Debut', 'Date'), col('Qui', 'Text'), ref('Referent', 'Ref:Directory_People', 'Directory_People'), PEOPLE, ROOM,
  ref('Calculee', 'RefList:Directory_People', 'Directory_People', { isFormula: true })];
const withRefs = (person, attributes = [PEOPLE, ROOM]) => ({ mapping: mapping(person), columns: REFS, attributes });

test('la personne gardée : le nom, et la table et la ligne seulement ensemble (une ligne entière, positive)', async () => {
  const { chosenPerson } = await import('../app/grist/people.js');
  assert.deepEqual(chosenPerson({ nom: ' Camille ', table: 'Directory_People', ligne: 12, annuaire: 'Équipe' }), { name: 'Camille', table: 'Directory_People', ligne: 12, annuaire: 'Équipe' });
  assert.deepEqual(chosenPerson({ nom: 'Camille', table: 'Directory_People', ligne: null }), { name: 'Camille', table: null, ligne: null, annuaire: '' });
  assert.deepEqual(chosenPerson({ nom: 'Camille', table: '', ligne: 3 }), { name: 'Camille', table: null, ligne: null, annuaire: '' });
  assert.deepEqual(chosenPerson({ nom: 'Camille', table: 'T', ligne: 2.5 }).ligne, null);
  assert.equal(chosenPerson(null), null);
  assert.equal(chosenPerson({ nom: '', email: '' }), null);
});

test('les Références vers un annuaire : la colonne Personne d\'abord, puis les rubriques ; jamais une formule, ni une table que GFS ne dit pas être un annuaire', async () => {
  const { directoryColumns } = await import('../app/grist/people.js');
  const ids = (context, tables) => directoryColumns(context, tables).map(c => c.id);
  assert.deepEqual(ids(withRefs('Referent'), ['Directory_People']), ['Referent', 'Intervenants']);
  assert.deepEqual(ids(withRefs('Qui'), ['Directory_People']), ['Intervenants']);
  assert.deepEqual(ids(withRefs('Referent', [PEOPLE, PEOPLE]), ['Directory_People']), ['Referent', 'Intervenants'], 'sans doublon');
  assert.deepEqual(ids(withRefs('Calculee', []), ['Directory_People']), [], 'une colonne à formule ne reçoit rien');
  assert.deepEqual(ids(withRefs('Qui'), []), [], 'aucun annuaire dit');
  assert.deepEqual(ids(withRefs('Qui'), ['Salles']), ['Salle'], 'la table que GFS dit, quelle qu\'elle soit');
});

test('griser « Ajouter une personne de l\'annuaire » : une Référence vers un annuaire suffit ; sinon la colonne Personne en texte ; la bulle de création ne regarde que la colonne Personne', async () => {
  const { personRefusalOf } = await import('../app/grist/people.js');
  assert.equal(personRefusalOf(withRefs(null), ['Directory_People']), null, 'la rubrique Intervenants vise l\'annuaire');
  assert.equal(personRefusalOf(withRefs(null), ['Directory_People'], { roleOnly: true }), 'person.noColumn');
  assert.equal(personRefusalOf(withRefs('Referent', []), ['Directory_People'], { roleOnly: true }), null);
  assert.equal(personRefusalOf(withRefs('Referent', []), []), 'person.ref', 'GFS n\'a dit aucun annuaire');
  assert.equal(personRefusalOf(withRefs('Qui', []), []), null, 'le nom en texte, comme en 0.8.0');
});

test('ce qui s\'écrit : la ligne dans la première Référence qui vise la table de la personne ; sinon le nom en texte ; sinon la raison', async () => {
  const { personCell, personAction, withLine } = await import('../app/grist/people.js');
  const camille = { name: 'Camille', table: 'Directory_People', ligne: 12 };
  assert.deepEqual(personCell({ id: 4, Referent: 0 }, camille, withRefs('Referent')), { colId: 'Referent', value: 12 });
  assert.deepEqual(personCell({ id: 4, Intervenants: ['L', 3] }, camille, withRefs('Qui')), { colId: 'Intervenants', value: ['L', 3, 12] }, 'avant le nom en texte');
  assert.equal(personCell({ id: 4, Intervenants: ['L', 12] }, camille, withRefs('Qui')), null, 'déjà là');
  assert.deepEqual(personCell({ id: 4, Qui: 'Ada' }, { ...camille, table: 'Autre' }, withRefs('Qui')), { colId: 'Qui', value: 'Ada, Camille' }, 'un autre annuaire : le nom');
  assert.deepEqual(personCell({ id: 4, Qui: '' }, { name: 'Camille', table: null, ligne: null }, withRefs('Qui')), { colId: 'Qui', value: 'Camille' }, 'un sous-annuaire : le nom');
  assert.throws(() => personCell({ id: 4 }, { name: 'Camille', table: null, ligne: null }, withRefs(null)), /personne \(person\.noLine\)/);
  assert.throws(() => personCell({ id: 4 }, { ...camille, table: 'Autre' }, withRefs(null)), /personne \(person\.otherDirectory\)/);
  assert.throws(() => personCell({ id: 4 }, camille, withRefs(null, [])), /personne \(person\.noColumn\)/);
  assert.throws(() => personCell({ id: 4 }, camille, withRefs(null), { roleOnly: true }), /personne \(person\.noColumn\)/, 'la création n\'écrit que la colonne Personne');
  assert.deepEqual(personAction('Evenements', { id: 4, Referent: 0 }, camille, withRefs('Referent')), ['UpdateRecord', 'Evenements', 4, { Referent: 12 }]);
  assert.deepEqual([withLine(null, 5, 'refs'), withLine(['L'], 5, 'refs'), withLine(7, 5, 'ref'), withLine(5, 5, 'ref')], [['L', 5], ['L', 5], 5, undefined]);
});
