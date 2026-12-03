// La modération d'un agenda (maquette « Agenda PUI » du 03/12 : « Proposer un événement », « À modérer ») : pur, sans Grist (la source est essayée dans modeles.test.mjs, Grist
// dans test/grist/essais-modeles.cjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { markStatus, moderationOf, parseModeration, pendingItems, proposedAction } from '../app/moderation/moderation-model.js';
import { moderationInfo } from '../app/moderation/moderation-host.js';
import { refusalReason } from '../app/grist/entries.js';

const MOD = { column: 'Status', proposed: 'Proposé', published: 'Publié', refused: 'Refusé' };
const status = (extra = {}) => ({ id: 'Status', label: 'Statut', type: 'Choice', isFormula: false, choices: ['Proposé', 'Publié', 'Refusé'].map(value => ({ value })), ...extra });
const stateWith = (column = status(), settings = { moderation: MOD }) => ({ status: 'ready', tableId: 'Calendrier_Events', agenda: { id: 2, name: 'PUI', settings },
  model: { tables: { Calendrier_Events: { columns: [column] } } }, rows: ROWS, lines: LINES });
const ROWS = [{ id: 1, Status: 'Publié' }, { id: 2, Status: 'Proposé' }, { id: 3, Status: 'Proposé' }, { id: 4, Status: 'Refusé' }, { id: 5, Status: 'Proposé' }];
const LINES = [{ id: 1, titre: 'A', debut: '2026-12-01', categorie: 'Atelier' }, { id: 2, titre: 'B', debut: '2026-12-09T10:00', categorie: 'Atelier' },
  { id: 3, titre: 'C', debut: '2026-12-04T09:00', categorie: '' }, { id: 4, titre: 'D', debut: '2026-12-02', categorie: 'Salon' }, { id: 5, titre: 'E', debut: null, categorie: '' }];

test('la modération lue dans les réglages : les quatre textes, ou rien', () => {
  assert.deepEqual(parseModeration(MOD), MOD);
  assert.equal(parseModeration({ ...MOD, refused: '' }), undefined);
  assert.equal(parseModeration(['Status']), undefined);
  assert.equal(parseModeration(null), undefined);
});

test('la modération de l\'agenda ouvert : seulement sur une colonne Choix de données qui a les trois valeurs ; hors agenda ou sans réglage, aucune', () => {
  assert.deepEqual(moderationOf(stateWith()), MOD);
  assert.equal(moderationOf(stateWith(status({ isFormula: true }))), null, 'une formule');
  assert.equal(moderationOf(stateWith(status({ type: 'Text' }))), null, 'pas un Choix');
  assert.equal(moderationOf(stateWith(status({ choices: [{ value: 'Proposé' }, { value: 'Publié' }] }))), null, 'une valeur manque');
  assert.equal(moderationOf(stateWith(status({ id: 'Etat' }))), null, 'la colonne a disparu');
  assert.equal(moderationOf(stateWith(status(), {})), null, 'un agenda sans modération');
  assert.equal(moderationOf({ ...stateWith(), agenda: null }), null, 'hors agenda');
  assert.equal(moderationOf({ ...stateWith(), status: 'loading' }), null);
});

test('une ligne neuve d\'un agenda modéré naît « Proposé », sauf si le geste a choisi un statut ; le reste ne change pas', () => {
  assert.deepEqual(proposedAction(['AddRecord', 'T', null, { Title: 'X' }], MOD), ['AddRecord', 'T', null, { Title: 'X', Status: 'Proposé' }]);
  assert.deepEqual(proposedAction(['AddRecord', 'T', null, { Title: 'X', Status: 'Publié' }], MOD), ['AddRecord', 'T', null, { Title: 'X', Status: 'Publié' }]);
  assert.deepEqual(proposedAction(['AddRecord', 'T', null, { Title: 'X' }], null), ['AddRecord', 'T', null, { Title: 'X' }]);
  assert.deepEqual(proposedAction(['UpdateRecord', 'T', 1, { Title: 'X' }], MOD), ['UpdateRecord', 'T', 1, { Title: 'X' }]);
});

test('« À modérer » : les proposés, le plus proche d\'abord, sans date à la fin ; ce que montre la fenêtre', () => {
  assert.deepEqual(pendingItems(ROWS, LINES, MOD).map(l => l.titre), ['C', 'B', 'E']);
  assert.deepEqual(pendingItems(ROWS, LINES, null), []);
  const info = moderationInfo(stateWith());
  assert.deepEqual([info.name, info.column, info.published, info.refused, info.items.length], ['PUI', 'Statut', 'Publié', 'Refusé', 3]);
  assert.deepEqual(moderationInfo({ ...stateWith(), agenda: null }).items, []);
});

test('le calendrier dit le statut d\'attente sur l\'étiquette de l\'événement ; les publiés ne changent pas ; sans modération, rien', () => {
  const marked = markStatus(LINES, ROWS, MOD, { proposed: 'Proposé', refused: 'Refusé' });
  assert.deepEqual(marked.map(l => l.categorie), ['Atelier', 'Proposé · Atelier', 'Proposé', 'Refusé · Salon', 'Proposé']);
  assert.equal(marked[0], LINES[0], 'la même ligne, pas une copie');
  assert.equal(markStatus(LINES, ROWS, null, {}), LINES);
});

test('une écriture refusée de la modération se dit avec sa phrase', () => {
  assert.equal(refusalReason(new Error('écriture refusée : moderation.none')), 'moderation.none');
});
