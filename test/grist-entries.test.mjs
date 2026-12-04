// Des lignes de Grist aux lignes du module, et des gestes aux actions (app/grist/entries.js), puis la réponse à « fermer » (app/grist/pending.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addAction, moveAction, refusalDetail, refusalReason, toLines } from '../app/grist/entries.js';
import { answerClose, createPending } from '../app/grist/pending.js';

const utc = (y, m, d, hh = 0, mm = 0) => Date.UTC(y, m - 1, d, hh, mm) / 1000;
const col = (id, type, extra = {}) => ({ id, label: id, type, isFormula: false, choices: [], ...extra });
const columns = [
  col('Titre', 'Text'), col('Debut', 'Date'), col('Fin', 'Date'),
  col('Type', 'Choice', { choices: [{ value: 'Réunion', fill: '#dff5e8', text: '#146c48' }, { value: 'Autre', fill: null, text: null }] }),
  col('Qui', 'RefList:Gens', { target: 'Gens' }), col('Heure', 'DateTime:Europe/Paris'), col('Calcul', 'Date', { isFormula: true }), col('Noms', 'ChoiceList'),
];
const mapping = { title: 'Titre', start: 'Debut', end: 'Fin', color: 'Type', person: 'Qui' };

test('toLines : jours, fin incluse, couleur du choix, personnes nommées par la référence', () => {
  const rows = [{ id: 1, Titre: 'Atelier', Debut: utc(2026, 11, 3), Fin: utc(2026, 11, 5), Type: 'Réunion', Qui: ['L', 1, 2, 9] }];
  const { lines, unreadable } = toLines(rows, { mapping, columns, refLabels: new Map([[1, 'Ada'], [2, 'Linus']]) });
  assert.equal(unreadable, 0);
  assert.deepEqual(lines, [{ id: 1, titre: 'Atelier', debut: '2026-11-03', fin: '2026-11-05', avecHeure: false, couleur: { fond: '#dff5e8', texte: '#146c48' }, responsables: ['Ada', 'Linus', 'Sans nom (ligne 9)'], modifiable: true, categorie: 'Réunion', lieu: '', description: '' }]);
});

test('toLines : la catégorie est le texte de la colonne des couleurs, le lieu celui de la colonne Lieu (texte, choix ou référence)', () => {
  const placeColumns = [...columns, col('Lieu', 'Text'), col('Salle', 'Choice'), col('Site', 'Ref:Sites', { target: 'Sites' })];
  const row = { id: 7, Titre: 'Forum', Debut: utc(2026, 11, 3), Type: 'Autre', Lieu: 'Amphi B', Salle: 'Salle 2', Site: 4 };
  const lieu = (place, labels) => toLines([row], { mapping: { ...mapping, place }, columns: placeColumns, placeLabels: labels }).lines[0];
  assert.deepEqual([lieu('Lieu').categorie, lieu('Lieu').lieu], ['Autre', 'Amphi B']);
  assert.equal(lieu('Salle').lieu, 'Salle 2');
  assert.equal(lieu('Site', new Map([[4, 'Campus Nord']])).lieu, 'Campus Nord');
  assert.equal(lieu('Site', null).lieu, 'Sans nom (ligne 4)', 'une table de lieux illisible : un nom lisible avec le numéro, jamais rien ni « #4 »');
  const vide = toLines([{ ...row, Type: null, Lieu: null, Site: 0 }], { mapping: { ...mapping, place: 'Site' }, columns: placeColumns }).lines[0];
  assert.deepEqual([vide.categorie, vide.lieu], ['', '']);
  const sans = toLines([row], { mapping: { title: 'Titre', start: 'Debut' }, columns: placeColumns }).lines[0];
  assert.deepEqual([sans.categorie, sans.lieu], ['', ''], 'ni Catégorie ni Lieu reliées : du texte vide');
});

test('toLines : sans date va au plateau, choix sans couleur, vides', () => {
  const rows = [{ id: 2, Titre: null, Debut: null, Fin: 0, Type: 'Autre', Qui: null }];
  const [line] = toLines(rows, { mapping, columns }).lines;
  assert.deepEqual([line.titre, line.debut, line.fin, line.couleur, line.responsables], ['', null, null, null, []]);
});

test('toLines : une date illisible écarte la ligne et la compte, jamais placée au hasard', () => {
  const rows = [{ id: 3, Titre: 'A', Debut: 'mardi prochain' }, { id: 4, Titre: 'B', Debut: ['E', 'TypeError'] }, { id: 5, Titre: 'C', Debut: utc(2026, 1, 1) }];
  const { lines, unreadable } = toLines(rows, { mapping, columns });
  assert.equal(unreadable, 2);
  assert.deepEqual(lines.map(l => l.id), [5]);
});

test('toLines : DateTime donne l\'heure du fuseau et avecHeure ; personnes en texte, choix multiples ; lecture seule', () => {
  const rows = [{ id: 6, Titre: 'Point', Heure: utc(2026, 7, 1, 7, 0), Noms: ['L', 'Ada', 'Linus'] }];
  const [line] = toLines(rows, { mapping: { title: 'Titre', start: 'Heure', person: 'Noms' }, columns, canMove: false }).lines;
  assert.equal(line.debut, '2026-07-01T09:00');
  assert.equal(line.avecHeure, true);
  assert.deepEqual(line.responsables, ['Ada', 'Linus']);
  assert.equal(line.modifiable, false);
});

test('moveAction : Début et Fin seulement, en secondes de Grist', () => {
  const previous = { id: 1, Titre: 'Atelier', Debut: utc(2026, 11, 3), Fin: utc(2026, 11, 5), Type: 'Réunion' };
  assert.deepEqual(moveAction('Evenements', previous, { debut: '2026-11-10', fin: '2026-11-12' }, { mapping, columns }),
    ['UpdateRecord', 'Evenements', 1, { Debut: utc(2026, 11, 10), Fin: utc(2026, 11, 12) }]);
});

test('moveAction : une ligne sans Fin n\'en reçoit pas pour un jour, mais en reçoit une quand le geste donne une durée', () => {
  const previous = { id: 2, Debut: utc(2026, 11, 3), Fin: null };
  assert.deepEqual(moveAction('E', previous, { debut: '2026-11-04', fin: '2026-11-04' }, { mapping, columns })[3], { Debut: utc(2026, 11, 4) });
  assert.deepEqual(moveAction('E', previous, { debut: '2026-11-04', fin: '2026-11-06' }, { mapping, columns })[3], { Debut: utc(2026, 11, 4), Fin: utc(2026, 11, 6) });
  assert.deepEqual(moveAction('E', previous, { debut: '2026-11-04', fin: '2026-11-04' }, { mapping: { ...mapping, end: null }, columns })[3], { Debut: utc(2026, 11, 4) }, 'Fin non reliée : jamais écrite');
});

test('moveAction : DateTime à l\'heure donnée, ou à l\'heure d\'avant pour un jour sans heure', () => {
  const m = { title: 'Titre', start: 'Heure' };
  const previous = { id: 3, Heure: utc(2026, 7, 1, 7, 0) };
  assert.deepEqual(moveAction('E', previous, { debut: '2026-07-02T14:15', fin: '2026-07-02T15:15' }, { mapping: m, columns })[3], { Heure: utc(2026, 7, 2, 12, 15) });
  assert.deepEqual(moveAction('E', previous, { debut: '2026-12-02', fin: '2026-12-02' }, { mapping: m, columns })[3], { Heure: utc(2026, 12, 2, 8, 0) }, '9 h à Paris, en hiver');
});

test('moveAction : refusé sur une colonne à formule ou une correspondance incomplète, sans action', () => {
  assert.throws(() => moveAction('E', { id: 1 }, { debut: '2026-01-01', fin: '2026-01-01' }, { mapping: { title: 'Titre', start: 'Calcul' }, columns }), /formule/);
  assert.throws(() => moveAction('E', { id: 1 }, { debut: '2026-01-01', fin: '2026-01-01' }, { mapping: { title: 'Titre' }, columns }), /incomplète/);
  assert.throws(() => moveAction('E', { id: 1 }, { debut: '2026-02-30', fin: '2026-02-30' }, { mapping, columns }), /illisible/);
});

test('addAction : titre et début seulement ; titre vide refusé', () => {
  assert.deepEqual(addAction('E', { debut: '2026-11-19', titre: '  Revue  ' }, { mapping, columns }), ['AddRecord', 'E', null, { Titre: 'Revue', Debut: utc(2026, 11, 19) }]);
  assert.deepEqual(addAction('E', { debut: '2026-07-01T10:30', titre: 'Point' }, { mapping: { title: 'Titre', start: 'Heure' }, columns })[3], { Titre: 'Point', Heure: utc(2026, 7, 1, 8, 30) });
  assert.throws(() => addAction('E', { debut: '2026-11-19', titre: '   ' }, { mapping, columns }), /titre vide/);
});

test('refusalReason : la raison lisible d\'un refus de Grist', () => {
  assert.equal(refusalReason(new Error('Blocked by access rules')), 'refusal.rights');
  assert.equal(refusalReason(new Error('écriture refusée : start (colonne à formule)')), 'refusal.formula');
  assert.equal(refusalReason(new Error('Invalid column "Debut"')), 'refusal.column');
  assert.equal(refusalReason('autre chose'), 'refusal.other');
});

test('fermer : oui tout de suite sans écriture en cours ; après la fin d\'une écriture ; non si elle ne finit pas à temps', async () => {
  const pending = createPending();
  assert.equal(await answerClose(pending, 50), true);
  let finish;
  pending.track(new Promise(resolve => { finish = resolve; }));
  assert.equal(pending.count, 1);
  setTimeout(() => finish(), 10);
  assert.equal(await answerClose(pending, 1000), true);
  assert.equal(pending.count, 0);
  pending.track(new Promise(() => {}));
  assert.equal(await answerClose(pending, 20), false);
});

test('fermer : une écriture refusée ne retient pas l\'app, et son refus reste celui de l\'appelant', async () => {
  const pending = createPending();
  const tracked = pending.track(Promise.reject(new Error('refusé')));
  await assert.rejects(tracked, /refusé/);
  assert.equal(await answerClose(pending, 50), true);
});

// Lot C : la bulle de création, et de quoi défaire et refaire les gestes (Annuler / Rétablir).
test('createAction : titre, début et fin d\'un créneau ; la valeur d\'une colonne Choix', async () => {
  const { createAction } = await import('../app/grist/entries.js');
  const m = { title: 'Titre', start: 'Heure', end: 'HeureFin', color: 'Type' };
  const cols = [...columns, col('HeureFin', 'DateTime:Europe/Paris')];
  assert.deepEqual(createAction('E', { titre: '  Point DSI ', debut: '2026-07-01T16:00', fin: '2026-07-01T17:00', choice: { colId: 'Type', value: 'Réunion' } }, { mapping: m, columns: cols }),
    ['AddRecord', 'E', null, { Titre: 'Point DSI', Heure: utc(2026, 7, 1, 14, 0), HeureFin: utc(2026, 7, 1, 15, 0), Type: 'Réunion' }]);
});

test('createAction : une journée n\'écrit pas de Fin ; sans Fin reliée, jamais de Fin', async () => {
  const { createAction } = await import('../app/grist/entries.js');
  assert.deepEqual(createAction('E', { titre: 'Congé', debut: '2026-11-25', fin: '2026-11-25' }, { mapping, columns })[3], { Titre: 'Congé', Debut: utc(2026, 11, 25) });
  assert.deepEqual(createAction('E', { titre: 'Congé', debut: '2026-11-25', fin: '2026-11-27' }, { mapping: { ...mapping, end: null }, columns })[3], { Titre: 'Congé', Debut: utc(2026, 11, 25) });
  assert.deepEqual(createAction('E', { titre: 'Congé', debut: '2026-11-25', fin: '2026-11-27' }, { mapping, columns })[3], { Titre: 'Congé', Debut: utc(2026, 11, 25), Fin: utc(2026, 11, 27) });
});

test('createAction : refuse un titre vide, une colonne à formule, une colonne Choix absente ou une valeur hors de sa liste', async () => {
  const { createAction } = await import('../app/grist/entries.js');
  assert.throws(() => createAction('E', { titre: '   ', debut: '2026-11-25' }, { mapping, columns }), /titre vide/);
  assert.throws(() => createAction('E', { titre: 'A', debut: '2026-11-25' }, { mapping: { ...mapping, start: 'Calcul' }, columns }), /formule/);
  assert.throws(() => createAction('E', { titre: 'A', debut: '2026-11-25', choice: { colId: 'Absente', value: 'x' } }, { mapping, columns }), /absente/);
  assert.throws(() => createAction('E', { titre: 'A', debut: '2026-11-25', choice: { colId: 'Noms', value: 'Ada' } }, { mapping, columns }), /absente/, 'un Choix multiple n\'est pas une colonne Choix');
  assert.throws(() => createAction('E', { titre: 'A', debut: '2026-11-25', choice: { colId: 'Type', value: 'Inventé' } }, { mapping, columns }), /hors de la liste/);
});

test('createAction : la personne choisie dans l\'annuaire de GFS s\'écrit dans la colonne Personne (Choix multiple : une liste) ; une Référence, une colonne absente ou à formule refusent', async () => {
  const { createAction } = await import('../app/grist/entries.js');
  const values = person => createAction('E', { titre: 'Congé', debut: '2026-11-25', fin: '2026-11-25', person }, { mapping: { ...mapping, person: 'Noms' }, columns })[3];
  assert.deepEqual(values(' Camille Martin '), { Titre: 'Congé', Debut: utc(2026, 11, 25), Noms: ['L', 'Camille Martin'] });
  assert.deepEqual(values(null), { Titre: 'Congé', Debut: utc(2026, 11, 25) }, 'sans personne choisie, la colonne Personne n\'est pas écrite');
  assert.deepEqual(values('  '), { Titre: 'Congé', Debut: utc(2026, 11, 25) });
  assert.throws(() => createAction('E', { titre: 'A', debut: '2026-11-25', person: 'Ada' }, { mapping, columns }), /personne \(person\.noLine\)/,
    'la colonne Personne « Qui » est une liste de références : un nom sans ligne n\'y entre pas');
  assert.throws(() => createAction('E', { titre: 'A', debut: '2026-11-25', person: 'Ada' }, { mapping: { ...mapping, person: null }, columns }), /person\.noColumn/);
  assert.throws(() => createAction('E', { titre: 'A', debut: '2026-11-25', person: 'Ada' }, { mapping: { ...mapping, person: 'Formule' }, columns: [...columns, col('Formule', 'Text', { isFormula: true })] }), /person\.formula/);
  assert.throws(() => createAction('E', { titre: 'A', debut: '2026-11-25', person: 'Ada', choice: { colId: 'Type', value: 'Réunion' } }, { mapping: { ...mapping, color: null, person: 'Type' }, columns }), /déjà écrite/,
    'la même colonne ne reçoit pas une pastille et une personne');
});

// Consigne 004 de GFS : une colonne Personne en Référence vers l'annuaire reçoit la ligne de la personne choisie (`table` et `ligne` du kit 0.38.0), jamais un nom ni une ligne devinée.
test('createAction : une colonne Personne en Liste de références vers l\'annuaire reçoit la ligne choisie ; d\'un autre annuaire ou sans ligne, rien ne s\'écrit', async () => {
  const { createAction } = await import('../app/grist/entries.js');
  const create = person => createAction('E', { titre: 'Atelier', debut: '2026-11-25', fin: '2026-11-25', person }, { mapping, columns });
  assert.deepEqual(create({ name: 'Ada', table: 'Gens', ligne: 7 })[3], { Titre: 'Atelier', Debut: utc(2026, 11, 25), Qui: ['L', 7] });
  assert.throws(() => create({ name: 'Ada', table: 'Annuaire_2', ligne: 7 }), /personne \(person\.otherDirectory\)/);
  assert.throws(() => create({ name: 'Ada', table: null, ligne: null }), /personne \(person\.noLine\)/, 'la copie d\'un sous-annuaire : GFS ne dit pas de ligne');
  const single = createAction('E', { titre: 'A', debut: '2026-11-25', person: { name: 'Ada', table: 'Gens', ligne: 3 } }, { mapping, columns: columns.map(c => (c.id === 'Qui' ? { ...c, type: 'Ref:Gens' } : c)) });
  assert.equal(single[3].Qui, 3, 'une Référence simple reçoit le numéro');
  assert.deepEqual(createAction('E', { titre: 'A', debut: '2026-11-25', person: { name: 'Ada', table: 'Gens', ligne: 3 } }, { mapping: { ...mapping, person: 'Noms' }, columns })[3].Noms, ['L', 'Ada'],
    'une colonne Personne en Choix multiple garde le nom');
});

test('refusalReason : la raison d\'une personne refusée passe telle quelle', async () => {
  const { refusalReason } = await import('../app/grist/entries.js');
  assert.equal(refusalReason(new Error('écriture refusée : personne (person.noLine)')), 'person.noLine');
  assert.equal(refusalReason(new Error('écriture refusée : personne (person.otherDirectory)')), 'person.otherDirectory');
});

test('undoOfUpdate : les mêmes colonnes, avec les valeurs d\'avant (vide quand il n\'y en avait pas)', async () => {
  const { undoOfUpdate } = await import('../app/grist/entries.js');
  const previous = { id: 2, Titre: 'Atelier', Debut: utc(2026, 11, 3), Fin: null };
  const action = moveAction('E', previous, { debut: '2026-11-04', fin: '2026-11-06' }, { mapping, columns });
  assert.deepEqual(undoOfUpdate(previous, action), ['UpdateRecord', 'E', 2, { Debut: utc(2026, 11, 3), Fin: null }]);
});

test('replayConflict : défaire un déplacement demande les valeurs écrites par le geste ; refaire, celles d\'avant', async () => {
  const { replayConflict } = await import('../app/grist/entries.js');
  const undo = ['UpdateRecord', 'E', 2, { Debut: 100, Fin: null }];
  const redo = ['UpdateRecord', 'E', 2, { Debut: 200, Fin: 300 }];
  assert.equal(replayConflict(undo, redo, [{ id: 2, Debut: 200, Fin: 300, Note: 'x' }]), null);
  assert.equal(replayConflict(undo, redo, [{ id: 2, Debut: 250, Fin: 300 }]), 'changed', 'Début changé depuis dans Grist');
  assert.equal(replayConflict(undo, redo, []), 'changed', 'ligne supprimée');
  assert.equal(replayConflict(redo, undo, [{ id: 2, Debut: 100, Fin: 0 }]), null, 'une Fin vide se lit 0 ou null');
  assert.equal(replayConflict(redo, undo, [{ id: 2, Debut: 200, Fin: 300 }]), 'changed');
});

test('replayConflict : retirer une ligne créée seulement si elle a ses valeurs et que ses autres colonnes de données sont restées vides', async () => {
  const { replayConflict } = await import('../app/grist/entries.js');
  const undo = ['RemoveRecord', 'E', 41];
  const redo = ['AddRecord', 'E', 41, { Titre: 'A', Debut: 100, Type: 'Réunion' }];
  const cols = [
    { id: 'Titre' }, { id: 'Debut' }, { id: 'Type' }, { id: 'Note' }, { id: 'Nombre' }, { id: 'Fait' }, { id: 'Qui' },
    { id: 'Calcul', isFormula: true }, { id: 'CreeLe', trigger: true }, { id: 'GFS_Auteur' },
  ];
  const fresh = { id: 41, Titre: 'A', Debut: 100, Type: 'Réunion', Note: '', Nombre: 0, Fait: false, Qui: 0, Calcul: 'A!', CreeLe: 1700000000, GFS_Auteur: 'quelqu\'un' };
  assert.equal(replayConflict(undo, redo, [fresh], cols), null, 'les formules, les formules déclenchées et les colonnes GFS_ ne comptent pas');
  assert.equal(replayConflict(undo, redo, [{ ...fresh, Note: 'écrit dans Grist' }], cols), 'changed');
  assert.equal(replayConflict(undo, redo, [{ ...fresh, Qui: 3 }], cols), 'changed');
  assert.equal(replayConflict(undo, redo, [{ ...fresh, Titre: 'Renommé' }], cols), 'changed');
  assert.equal(replayConflict(undo, redo, [], cols), 'changed');
  assert.equal(replayConflict(redo, undo, [], cols), null, 'rajouter une ligne : Grist refuse lui-même un identifiant pris');
});

test('refusalReason : une ligne changée depuis a sa raison à elle', async () => {
  const { refusalReason } = await import('../app/grist/entries.js');
  assert.equal(refusalReason(new Error('écriture refusée : ligne changée')), 'refusal.changed');
});

test('creationSteps : défaire retire la ligne créée, refaire la rajoute avec le même identifiant et les mêmes valeurs', async () => {
  const { creationSteps } = await import('../app/grist/entries.js');
  const action = ['AddRecord', 'E', null, { Titre: 'A', Debut: utc(2026, 11, 25) }];
  assert.deepEqual(creationSteps(action, 41), { undo: ['RemoveRecord', 'E', 41], redo: ['AddRecord', 'E', 41, { Titre: 'A', Debut: utc(2026, 11, 25) }] });
});

test('refusalDetail : le message brut d\'un refus sans nom (bug du 03/12 dans GFS), coupé à 200 signes ; rien quand la clé suffit', () => {
  assert.equal(refusalDetail(new Error('GFS : action non autorisée  (ModifyColumn)\n')), 'GFS : action non autorisée (ModifyColumn)');
  assert.equal(refusalDetail(new Error('Blocked by access rules')), null);
  assert.equal(refusalDetail(new Error('formula not allowed')), null);
  assert.equal(refusalDetail(''), null);
  const long = refusalDetail(new Error('x'.repeat(500)));
  assert.equal(long.length, 200);
  assert.ok(long.endsWith('…'));
});
