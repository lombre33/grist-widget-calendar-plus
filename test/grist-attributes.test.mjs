// « Ajouter un attribut » (lot A2) : la colonne créée au geste, son identifiant, ses choix, ce qui l'empêche, et ce qu'on peut défaire. Pur, sous Node.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TEMPLATES, addAttributeAction, attributeProblem, columnIdFor, isColumnEmpty, parseValues, templateOf, withAttribute, withoutAttribute } from '../app/grist/attribute-actions.js';

const COLUMNS = [{ id: 'Titre', label: 'Titre' }, { id: 'Debut', label: 'Début' }, { id: 'Niveau_requis', label: 'Niveau requis' }];

test('les sortes d\'attributs : celles de la maquette, dans son ordre ; toutes se créent (Action depuis le choix du porteur du 03/12 : sa table au clic)', () => {
  assert.deepEqual(TEMPLATES.map(t => t.id), ['tag', 'one', 'act', 'ind', 'link', 'date', 'bool', 'text', 'image', 'person', 'place', 'macro'], 'Choix unique à côté du Choix multiple ; Image (retour du 04/12) ; Lieu (consigne 017 de GFS)');
  assert.deepEqual(TEMPLATES.filter(t => t.ready).map(t => [t.id, t.type]), [['tag', 'ChoiceList'], ['one', 'Choice'], ['act', 'Choice'], ['ind', 'Numeric'], ['link', 'Text'], ['date', 'Date'], ['bool', 'Bool'], ['text', 'Text'], ['image', 'Attachments'], ['person', 'RefList'], ['place', 'Ref'], ['macro', 'Ref']]);
  assert.deepEqual(TEMPLATES.filter(t => t.macro).map(t => [t.id, t.withValues]), [['macro', false]], 'Macro-événement (03/12) : une Référence vers Calendrier_Macros, sans valeurs à saisir');
  assert.deepEqual(TEMPLATES.filter(t => t.responses).map(t => [t.id, t.withValues]), [['act', true]], 'Action : une colonne Choix de la table des réponses, avec ses valeurs');
  assert.deepEqual(TEMPLATES.filter(t => t.field).map(t => t.id), ['ind', 'link', 'date', 'text', 'image'], 'les champs de la fiche');
  assert.deepEqual(TEMPLATES.filter(t => t.directory).map(t => [t.id, t.directory]), [['person', 'people'], ['place', 'places']], 'Personne attend les annuaires de GFS, Lieu ses tables de lieux');
  for (const t of TEMPLATES.filter(x => !x.ready)) assert.match(t.reason, /^attr\.reason\./, t.id);
  assert.equal(templateOf('bool').type, 'Bool');
  assert.equal(templateOf('inconnu'), null);
});

test('l\'identifiant de colonne : sans accents ni espaces, jamais un chiffre en tête', () => {
  assert.equal(columnIdFor('Niveau'), 'Niveau');
  assert.equal(columnIdFor('Participant·es attendu·es'), 'Participant_es_attendu_es');
  assert.equal(columnIdFor('  Pour qui ?  '), 'Pour_qui');
  assert.equal(columnIdFor('Éligible'), 'Eligible');
  assert.equal(columnIdFor('2e niveau'), 'c2e_niveau');
  assert.equal(columnIdFor('???'), '');
  assert.equal(columnIdFor(null), '');
});

test('les valeurs : virgules ou retours à la ligne, sans vide ni doublon, dans l\'ordre donné', () => {
  assert.deepEqual(parseValues('Débutant, Confirmé, Expert'), ['Débutant', 'Confirmé', 'Expert']);
  assert.deepEqual(parseValues('A,\n B ,, A,'), ['A', 'B']);
  assert.deepEqual(parseValues(''), []);
  assert.deepEqual(parseValues(undefined), []);
});

test('ce qui empêche de créer : une sorte pas encore prête, un nom vide, une colonne qui existe déjà (par son identifiant ou son nom), un Tag sans valeur', () => {
  const tag = templateOf('tag');
  assert.equal(attributeProblem({ id: 'x', ready: false }, { name: 'Réponse' }, COLUMNS), 'attr.error.kind');
  assert.equal(attributeProblem(templateOf('act'), { name: 'Réponse', values: '' }, COLUMNS), 'attr.error.values', 'une Action sans choix');
  assert.equal(attributeProblem(templateOf('date'), { name: 'Date limite' }, COLUMNS), null);
  assert.equal(attributeProblem(null, { name: 'X' }, COLUMNS), 'attr.error.kind');
  assert.equal(attributeProblem(tag, { name: '  ', values: 'a' }, COLUMNS), 'attr.error.name');
  assert.equal(attributeProblem(tag, { name: '!!', values: 'a' }, COLUMNS), 'attr.error.name');
  assert.equal(attributeProblem(tag, { name: 'titre', values: 'a' }, COLUMNS), 'attr.error.exists');
  assert.equal(attributeProblem(tag, { name: 'Niveau requis', values: 'a' }, COLUMNS), 'attr.error.exists');
  assert.equal(attributeProblem(tag, { name: 'Début', values: 'a' }, COLUMNS), 'attr.error.exists', 'le nom affiché compte aussi');
  assert.equal(attributeProblem(tag, { name: 'Niveau', values: ' , ' }, COLUMNS), 'attr.error.values');
  assert.equal(attributeProblem(tag, { name: 'Niveau', values: 'Débutant' }, COLUMNS), null);
  assert.equal(attributeProblem(templateOf('bool'), { name: 'Accessible' }, COLUMNS), null, 'Oui / non n\'a pas de valeurs à donner');
});

test('l\'action : une colonne de données à son nom, avec ses choix pour un Tag ; rien d\'autre', () => {
  assert.deepEqual(addAttributeAction('Agenda', templateOf('tag'), { name: ' Niveau ', values: 'Débutant, Expert' }, COLUMNS),
    ['AddColumn', 'Agenda', 'Niveau', { type: 'ChoiceList', label: 'Niveau', isFormula: false, widgetOptions: '{"choices":["Débutant","Expert"]}' }]);
  assert.deepEqual(addAttributeAction('Agenda', templateOf('bool'), { name: 'Accessible', values: 'ignoré' }, COLUMNS),
    ['AddColumn', 'Agenda', 'Accessible', { type: 'Bool', label: 'Accessible', isFormula: false }]);
  assert.throws(() => addAttributeAction('Agenda', templateOf('tag'), { name: 'Titre', values: 'a' }, COLUMNS), /attr\.error\.exists/);
  assert.throws(() => addAttributeAction('Agenda', { id: 'x', ready: false }, { name: 'Réponse' }, COLUMNS), /attr\.error\.kind/);
  assert.deepEqual(addAttributeAction('Agenda', templateOf('text'), { name: 'Consignes' }, COLUMNS), ['AddColumn', 'Agenda', 'Consignes', { type: 'Text', label: 'Consignes', isFormula: false }]);
  assert.deepEqual(addAttributeAction('Agenda', templateOf('ind'), { name: 'Places' }, COLUMNS), ['AddColumn', 'Agenda', 'Places', { type: 'Numeric', label: 'Places', isFormula: false }]);
  assert.deepEqual(addAttributeAction('Agenda', templateOf('date'), { name: 'Date limite' }, COLUMNS), ['AddColumn', 'Agenda', 'Date_limite', { type: 'Date', label: 'Date limite', isFormula: false }]);
  assert.deepEqual(addAttributeAction('Agenda', templateOf('link'), { name: 'Inscription' }, COLUMNS),
    ['AddColumn', 'Agenda', 'Inscription', { type: 'Text', label: 'Inscription', isFormula: false, widgetOptions: '{"widget":"HyperLink"}' }], 'un Lien : un Texte montré en lien par Grist');
});

test('défaire une création : seulement tant que la colonne est vide partout', () => {
  assert.equal(isColumnEmpty([{ id: 1, Niveau: null }, { id: 2, Niveau: ['L'] }, { id: 3 }], 'Niveau'), true);
  assert.equal(isColumnEmpty([{ id: 1, Ok: false }, { id: 2, Ok: false }], 'Ok'), true, 'Grist remplit Oui / non de « non »');
  assert.equal(isColumnEmpty([{ id: 1, Niveau: ['L', 'Expert'] }], 'Niveau'), false);
  assert.equal(isColumnEmpty([{ id: 1, Ok: true }], 'Ok'), false);
  assert.equal(isColumnEmpty([{ id: 1, Note: 'x' }], 'Note'), false);
  assert.equal(isColumnEmpty([], 'Niveau'), true);
});

test('la liste enregistrée des rubriques : complétée après un ajout si elle existe ; « Retirer » part d\'elle, à défaut des rubriques montrées', () => {
  assert.equal(withAttribute(undefined, 'Niveau'), undefined, 'rien à écrire : la reconnaissance seule montre la nouvelle colonne');
  assert.deepEqual(withAttribute(['Type'], 'Niveau'), ['Type', 'Niveau']);
  assert.deepEqual(withAttribute(['Type', 'Niveau'], 'Niveau'), ['Type', 'Niveau']);
  assert.deepEqual(withAttribute(undefined, 'Places', { field: true, shown: ['Type', 'Public'] }), ['Type', 'Public', 'Places'], 'un champ de la fiche n\'est jamais reconnu seul : la liste naît des rubriques montrées');
  assert.deepEqual(withAttribute(['Type'], 'Places', { field: true, shown: ['Type', 'Public'] }), ['Type', 'Places'], 'une liste enregistrée reste la référence');
  assert.deepEqual(withoutAttribute(['Type', 'Public'], ['Type', 'Public', 'Qui'], 'Public'), ['Type']);
  assert.deepEqual(withoutAttribute(undefined, ['Type', 'Public', 'Qui'], 'Public'), ['Type', 'Qui']);
  assert.deepEqual(withoutAttribute(undefined, undefined, 'Public'), []);
});

// Consigne 004 de GFS : « Nouvel attribut › Personne », une Liste de références vers un annuaire que GFS dit, en deux lots (la colonne, puis la colonne d'aide par son numéro).
test('Personne : l\'annuaire proposé (sa table, la colonne du nom et son numéro) ; sans colonneNom, la première colonne Texte ; une table absente n\'est pas proposée', async () => {
  const { directoryChoices } = await import('../app/grist/attribute-actions.js');
  const tables = {
    Directory_People: { columns: [{ id: 'Prenom', ref: 40, type: 'Text' }, { id: 'Nom', ref: 41, type: 'Text' }, { id: 'Email', ref: 42, type: 'Text' }] },
    Benevoles: { columns: [{ id: 'Age', ref: 50, type: 'Numeric' }, { id: 'Appel', ref: 51, type: 'Text' }] },
    Vide: { columns: [{ id: 'Age', ref: 60, type: 'Numeric' }] },
  };
  const list = [{ nom: 'Équipe', table: 'Directory_People', colonneNom: 'Nom' }, { nom: 'Bénévoles', table: 'Benevoles', colonneNom: null }, { nom: 'Ailleurs', table: 'Absente', colonneNom: 'Nom' },
    { nom: 'Sans texte', table: 'Vide', colonneNom: null }, { nom: '', table: 'Directory_People', colonneNom: 'Inconnue' }];
  assert.deepEqual(directoryChoices(list, tables), [{ name: 'Équipe', table: 'Directory_People', column: 'Nom', ref: 41 }, { name: 'Bénévoles', table: 'Benevoles', column: 'Appel', ref: 51 }]);
  assert.deepEqual(directoryChoices(null, tables), []);
});

test('Personne : le premier lot est une AddColumn RefList avec visibleCol, sans formule ; le second, la colonne d\'aide $colonne.nom par le numéro rendu ; sans annuaire, refusé', async () => {
  const { addAttributeAction, displayAction, attributeProblem } = await import('../app/grist/attribute-actions.js');
  const person = templateOf('person');
  const directory = { name: 'Équipe', table: 'Directory_People', column: 'Nom', ref: 41 };
  assert.deepEqual(addAttributeAction('Evenements', person, { name: 'Intervenants', directory }, []),
    ['AddColumn', 'Evenements', 'Intervenants', { type: 'RefList:Directory_People', label: 'Intervenants', isFormula: false, visibleCol: 41 }]);
  assert.deepEqual(displayAction('Evenements', 77, 'Intervenants', 'Nom'), ['SetDisplayFormula', 'Evenements', null, 77, '$Intervenants.Nom']);
  assert.equal(attributeProblem(person, { name: 'Intervenants', directory: null }, []), 'attr.error.directory');
  assert.equal(attributeProblem(person, { name: 'Intervenants', directory: { ...directory, ref: undefined } }, []), 'attr.error.directory');
  assert.equal(attributeProblem(person, { name: 'Titre', directory }, [{ id: 'Titre', label: 'Titre' }]), 'attr.error.exists');
  assert.throws(() => addAttributeAction('Evenements', person, { name: 'X', directory: null }, []), /attr\.error\.directory/);
});

test('Personne grisée : les refus de GFS à directories() en mots (GFS d\'avant, déclaration absente, accès, seule, le reste)', async () => {
  const { directoryRefusal } = await import('../app/grist/attribute-actions.js');
  const err = (code, message = 'x') => Object.assign(new Error(message), { code });
  assert.deepEqual([err('GFS_INCONNU'), err('GFS_REFUSE'), err('GFS_ACCES'), new Error('GFS absent'), err('GFS_AUTRE'), undefined].map(directoryRefusal),
    ['attr.reason.directoryOld', 'attr.reason.directoryRefused', 'status.access', 'person.notGfs', 'attr.reason.directoryFailed', 'attr.reason.directoryFailed']);
});
