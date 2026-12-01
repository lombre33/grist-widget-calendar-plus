// Ce que l'hôte dans Grist prête à la coquille du lot C (app/grist/shell-adapter.js) : quand on peut créer, ce que la bulle de création propose, et l'écriture qui rend de quoi
// Annuler et Rétablir. Sur des états d'essai : ce que Grist envoie se mesure dans le labo (test/grist/).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRefusal, creationInfoOf, gristShellAdapter } from '../app/grist/shell-adapter.js';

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

test('la bulle de création : l\'heure si Début garde l\'heure, la durée si Fin est reliée et saisie, les pastilles de la colonne Choix des couleurs', () => {
  const info = creationInfoOf(state());
  assert.equal(info.table, 'Evenements');
  assert.equal(info.timed, true);
  assert.equal(info.withEnd, true);
  assert.equal(info.demo, false);
  assert.equal(info.choices.colId, 'Type');
  assert.deepEqual(info.choices.options.map(o => o.value), ['Réunion', 'Congé']);
  const parJour = creationInfoOf(state({ mapping: { title: 'Titre', start: 'Jour', end: null, color: null } }));
  assert.deepEqual([parJour.timed, parJour.withEnd], [false, false], 'Date seule, sans Fin');
  assert.equal(parJour.choices.colId, 'Type', 'sans colonne des couleurs, la première colonne Choix du volet');
  assert.equal(creationInfoOf({ ...state({ mapping: { title: 'Titre', start: 'Jour' } }), attributes: [] }).choices, null, 'aucune colonne Choix : aucune pastille');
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
  await adapter.create({ titre: 'Suite', debut: '2026-12-02', fin: '2026-12-02' }, { select: true });
  assert.deepEqual(selected, [7]);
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
