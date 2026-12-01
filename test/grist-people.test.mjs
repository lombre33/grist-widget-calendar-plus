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
