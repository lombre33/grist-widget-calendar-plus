// Les tâches de Tuesday dans Calendrier+ (demande d'Antoine du 10/12/2026 : « je crée des tâches sur Tuesday, elles deviennent des événements sur Calendar+ que je peux gérer sur
// le Gantt ») : tuesday.js (pur), overlay.js (menu, problème, lecture), la source sur un port d'essai au format mesuré (`Tuesday_Projects` + la table des tâches), l'adaptateur de
// la coquille (refus, fiche) et les textes. Ce que Grist envoie se mesure dans le labo (test/grist/essai-tuesday.cjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TUESDAY_TABLE, moveValues, projectFor, projectsOf, readTuesday, tuesdayColumns } from '../app/grist/tuesday.js';
import { overlayChoices, overlayProblem, readOverlay } from '../app/grist/overlay.js';
import { createSource, OPTION_MAPPING, OPTION_TABLE } from '../app/grist/source.js';
import { OPTION_OVERLAYS } from '../app/grist/overlay.js';
import { moveRefusal, timeRefusal, detailsOf, gristShellAdapter, lineOf } from '../app/grist/shell-adapter.js';
import { refusalReason } from '../app/grist/entries.js';
import { overlayItems } from '../app/overlay-menu.js';
import { agendaList } from '../app/side/agendas.js';
import { TEXTS } from '../app/texts.js';

const utc = (y, m, d) => Date.UTC(y, m - 1, d) / 1000;
const col = (id, type, extra = {}) => ({ id, label: id, type, isFormula: false, choices: [], target: null, visible: null, ...extra });
const STATUS = col('Statut', 'Choice', { choices: [{ value: 'À faire', fill: '#E0E3EA', text: '#1B2430' }, { value: 'En cours', fill: '#CFE0FD', text: '#16367E' }] });
// La table de départ de Tuesday (modele-depart.js) : Titre, Statut, Responsable, Début, Échéance, Priorité.
const COLUMNS = [col('Titre', 'Text'), STATUS, col('Responsable', 'Text'), col('Debut', 'Date', { label: 'Début' }), col('Echeance', 'Date', { label: 'Échéance' }), col('Priorite', 'Choice')];
const PROJECT = { id: 1, name: 'Site web', source: 'Taches', columns: { title: 'Titre', status: 'Statut', person: 'Responsable', start: 'Debut', due: 'Echeance', group: null, description: null } };
const ROW = (id, extra = {}) => ({ id, Titre: `Tâche ${id}`, Statut: 'En cours', Responsable: 'Équipe A', Debut: utc(2026, 12, 2), Echeance: utc(2026, 12, 4), Priorite: 'Haute', ...extra });

// ── Lire la correspondance de Tuesday ─────────────────────────────────────────────────────────────────────────────────────────────────────

test('projectsOf : une ligne de Tuesday_Projects en projet (table source, colonne de chaque rôle) ; sans table source ou sans titre, rien', () => {
  const rows = [
    { id: 1, Name: ' Site web ', Source: 'Taches', ColTitle: 'Titre', ColStatus: 'Statut', ColAssignee: 'Responsable', ColStart: 'Debut', ColDue: 'Echeance', ColGroup: '', ColDescription: 'Notes', ColPriority: 'Priorite' },
    { id: 2, Name: 'Sans source', Source: '', ColTitle: 'Titre' },
    { id: 3, Name: 'Sans titre', Source: 'Autres', ColTitle: '' },
    { id: 4, Name: null, Source: 'Autres', ColTitle: 'Nom', ColDue: 'Fin' },
  ];
  assert.deepEqual(projectsOf(rows), [
    { id: 1, name: 'Site web', source: 'Taches', columns: { title: 'Titre', status: 'Statut', person: 'Responsable', start: 'Debut', due: 'Echeance', group: null, description: 'Notes' } },
    { id: 4, name: '', source: 'Autres', columns: { title: 'Nom', status: null, person: null, start: null, due: 'Fin', group: null, description: null } },
  ]);
  assert.deepEqual(projectsOf(undefined), []);
  assert.equal(TUESDAY_TABLE, 'Tuesday_Projects');
});

test('projectFor : le premier projet qui lit cette table avec au moins une date ; une autre table, ou sans date, rien', () => {
  const noDate = { ...PROJECT, id: 9, columns: { ...PROJECT.columns, start: null, due: null } };
  const later = { ...PROJECT, id: 2, name: 'Autre vue' };
  assert.equal(projectFor([noDate, PROJECT, later], 'Taches'), PROJECT);
  assert.equal(projectFor([noDate], 'Taches'), null);
  assert.equal(projectFor([PROJECT], 'Autres'), null);
  assert.equal(projectFor(undefined, 'Taches'), null);
});

test('tuesdayColumns : les colonnes de la correspondance, vérifiées ; une colonne absente ou d\'un autre type pour son rôle est écartée, sans titre ou sans date lisible la table ne se montre pas', () => {
  const ok = tuesdayColumns(PROJECT, COLUMNS);
  assert.equal(ok.problem, null);
  assert.deepEqual(['title', 'status', 'person', 'start', 'due', 'group', 'description'].map(role => ok.cols[role]?.id ?? null), ['Titre', 'Statut', 'Responsable', 'Debut', 'Echeance', null, null]);
  const moved = { ...PROJECT, columns: { ...PROJECT.columns, status: 'Priorite', person: 'Absente', start: 'Titre' } };
  const odd = tuesdayColumns(moved, COLUMNS);
  assert.deepEqual([odd.cols.status.id, odd.cols.person, odd.cols.start, odd.problem], ['Priorite', null, null, null], 'la colonne d\'un autre type est écartée, la table reste lisible par l\'échéance');
  assert.equal(tuesdayColumns({ ...PROJECT, columns: { ...PROJECT.columns, due: null, start: 'Titre' } }, COLUMNS).problem, 'overlay.noColumns');
  assert.equal(tuesdayColumns({ ...PROJECT, columns: { ...PROJECT.columns, title: 'Absente' } }, COLUMNS).problem, 'overlay.noColumns');
  assert.equal(tuesdayColumns({ ...PROJECT, columns: { ...PROJECT.columns, due: 'Debut' } }, COLUMNS).cols.due, null, 'la même colonne ne sert pas deux fois');
});

// ── Les tâches en événements ──────────────────────────────────────────────────────────────────────────────────────────────────────────────

const read = (rows, project = PROJECT, columns = COLUMNS, extra = {}) => readTuesday(rows, { project, columns, ...extra });

test('readTuesday : début → échéance, statut et sa couleur, responsable ; la fin est inclusive, aucune heure', () => {
  const { lines, unreadable, problem } = read([ROW(1)]);
  assert.equal(problem, null);
  assert.equal(unreadable, 0);
  assert.deepEqual(lines[0], { id: 1, titre: 'Tâche 1', debut: '2026-12-02', fin: '2026-12-04', avecHeure: false, statut: 'En cours', couleur: { fond: '#CFE0FD', texte: '#16367E' },
    responsables: ['Équipe A'], modifiable: true, categorie: 'En cours', lieu: '', description: '', tuesday: true });
});

test('readTuesday : une échéance seule est un jour (comme dans Tuesday), un début seul aussi, aucune date : sans date ; début après l\'échéance : l\'échéance', () => {
  const rows = [ROW(1, { Debut: null }), ROW(2, { Echeance: null }), ROW(3, { Debut: null, Echeance: null }), ROW(4, { Debut: utc(2026, 12, 9), Echeance: utc(2026, 12, 5) })];
  assert.deepEqual(read(rows).lines.map(l => [l.id, l.debut, l.fin]), [[1, '2026-12-04', '2026-12-04'], [2, '2026-12-02', '2026-12-02'], [3, null, null], [4, '2026-12-05', '2026-12-05']]);
});

test('readTuesday : une colonne DateTime se lit au jour ; une date illisible écarte la ligne, comptée', () => {
  const columns = COLUMNS.map(c => (c.id === 'Echeance' ? col('Echeance', 'DateTime:Europe/Paris') : c));
  const rows = [ROW(1, { Echeance: Date.UTC(2026, 11, 4, 8, 30) / 1000 }), ROW(2, { Echeance: 'demain' })];
  const { lines, unreadable } = read(rows, PROJECT, columns);
  assert.deepEqual(lines.map(l => [l.id, l.fin, l.avecHeure]), [[1, '2026-12-04', false]]);
  assert.equal(unreadable, 1);
});

test('readTuesday : le groupe de Tuesday est la catégorie du Gantt, sinon le statut ; une Référence dit le texte de la ligne citée', () => {
  const withGroup = { ...PROJECT, columns: { ...PROJECT.columns, group: 'Phase' } };
  const columns = [...COLUMNS, col('Phase', 'Ref:Phases', { target: 'Phases' })];
  const labels = new Map([[7, 'Conception']]);
  assert.deepEqual(read([ROW(1, { Phase: 7 }), ROW(2, { Phase: 0 })], withGroup, columns, { groupLabels: labels }).lines.map(l => l.categorie), ['Conception', 'En cours']);
  assert.deepEqual(read([ROW(1)]).lines.map(l => l.categorie), ['En cours']);
});

test('readTuesday : un responsable Référence dit son texte ; la description et le statut vide', () => {
  const project = { ...PROJECT, columns: { ...PROJECT.columns, description: 'Notes' } };
  const columns = [...COLUMNS.filter(c => c.id !== 'Responsable'), col('Responsable', 'RefList:Gens', { target: 'Gens' }), col('Notes', 'Text')];
  const line = read([ROW(1, { Responsable: ['L', 3, 4], Notes: '- [ ] a', Statut: '' })], project, columns, { refLabels: new Map([[3, 'Personne A'], [4, 'Personne B']]) }).lines[0];
  assert.deepEqual([line.responsables, line.description, line.statut, line.couleur], [['Personne A', 'Personne B'], '- [ ] a', '', null]);
});

test('readTuesday : les dates à formule ne se déplacent pas (la ligne est lue, non modifiable) ; l\'une des deux suffit', () => {
  const formula = COLUMNS.map(c => (['Debut', 'Echeance'].includes(c.id) ? { ...c, isFormula: true } : c));
  assert.equal(read([ROW(1)], PROJECT, formula).lines[0].modifiable, false);
  const dueFormula = COLUMNS.map(c => (c.id === 'Echeance' ? { ...c, isFormula: true } : c));
  assert.equal(read([ROW(1)], PROJECT, dueFormula).lines[0].modifiable, true, 'le début s\'écrit');
});

test('readTuesday : sans titre ni date reconnus, aucune ligne et la raison', () => {
  const none = read([ROW(1)], { ...PROJECT, columns: { ...PROJECT.columns, title: 'Absente' } });
  assert.deepEqual([none.lines, none.problem], [[], 'overlay.noColumns']);
});

test('readOverlay avec un projet : identifiants « Table:id », la correspondance pour la fiche, le nom du projet, source de la table', () => {
  const overlay = readOverlay([ROW(7)], { tableId: 'Taches', columns: COLUMNS, project: PROJECT });
  assert.deepEqual(overlay.lines.map(l => [l.id, l.source, l.modifiable, l.tuesday]), [['Taches:7', 'Taches', true, true]]);
  assert.equal(overlay.label, 'Site web');
  assert.equal(overlay.tuesday, PROJECT);
  assert.deepEqual([overlay.mapping.title, overlay.mapping.start, overlay.mapping.end, overlay.mapping.color, overlay.mapping.person], ['Titre', 'Debut', 'Echeance', 'Statut', 'Responsable']);
  const dueOnly = readOverlay([ROW(7)], { tableId: 'Taches', columns: COLUMNS, project: { ...PROJECT, columns: { ...PROJECT.columns, start: null } } });
  assert.deepEqual([dueOnly.mapping.start, dueOnly.mapping.end], ['Echeance', null], 'l\'échéance seule sert de début à la fiche');
});

test('readOverlay : une table sans projet se lit toujours par ses noms, en lecture seule (rien ne change)', () => {
  const overlay = readOverlay([ROW(7)], { tableId: 'Taches', columns: COLUMNS });
  assert.deepEqual(overlay.lines.map(l => [l.modifiable, l.tuesday]), [[false, undefined]]);
  assert.equal(overlay.label, undefined);
});

// ── Déplacer, étirer : ce qu'on écrit ─────────────────────────────────────────────────────────────────────────────────────────────────────

const cols = (columns = COLUMNS, project = PROJECT) => tuesdayColumns(project, columns).cols;
const values = (row, dates, c = cols()) => moveValues(c, row, dates);

test('moveValues : déplacer une tâche qui a les deux dates écrit les deux, du même écart', () => {
  assert.deepEqual(values(ROW(1), { debut: '2026-12-09', fin: '2026-12-11' }), { Debut: utc(2026, 12, 9), Echeance: utc(2026, 12, 11) });
  assert.deepEqual(values(ROW(1), { debut: '2026-11-30', fin: '2026-12-02' }), { Debut: utc(2026, 11, 30), Echeance: utc(2026, 12, 2) });
});

test('moveValues : une échéance seule se déplace seule, un début seul aussi : jamais une date inventée', () => {
  assert.deepEqual(values(ROW(1, { Debut: null }), { debut: '2026-12-09', fin: '2026-12-09' }), { Echeance: utc(2026, 12, 9) });
  assert.deepEqual(values(ROW(1, { Echeance: null }), { debut: '2026-12-09', fin: '2026-12-09' }), { Debut: utc(2026, 12, 9) });
});

test('moveValues : une tâche sans date déposée sur un jour reçoit l\'échéance, sinon le début (règle de Tuesday)', () => {
  const undated = ROW(1, { Debut: null, Echeance: null });
  assert.deepEqual(values(undated, { debut: '2026-12-09', fin: '2026-12-09' }), { Echeance: utc(2026, 12, 9) });
  const startOnly = cols(COLUMNS, { ...PROJECT, columns: { ...PROJECT.columns, due: null } });
  assert.deepEqual(values(undated, { debut: '2026-12-09', fin: '2026-12-09' }, startOnly), { Debut: utc(2026, 12, 9) });
});

test('moveValues : la poignée de droite change l\'échéance seule, celle de gauche le début seul ; sur une échéance seule, la poignée de gauche donne un début', () => {
  assert.deepEqual(values(ROW(1), { debut: '2026-12-02', fin: '2026-12-08' }), { Echeance: utc(2026, 12, 8) });
  assert.deepEqual(values(ROW(1), { debut: '2026-12-03', fin: '2026-12-04' }), { Debut: utc(2026, 12, 3) });
  const dueOnly = ROW(1, { Debut: null });
  assert.deepEqual(values(dueOnly, { debut: '2026-12-01', fin: '2026-12-04' }), { Debut: utc(2026, 12, 1) }, 'un début naît de la poignée de gauche');
  assert.deepEqual(values(dueOnly, { debut: '2026-12-04', fin: '2026-12-08' }), { Echeance: utc(2026, 12, 8) }, 'la poignée de droite change l\'échéance');
});

test('moveValues : rien ne bouge, rien n\'est écrit (null)', () => {
  assert.equal(values(ROW(1), { debut: '2026-12-02', fin: '2026-12-04' }), null);
  assert.equal(values(ROW(1, { Debut: null }), { debut: '2026-12-04', fin: '2026-12-04' }), null);
});

test('moveValues : une heure donnée par le module est ignorée (une tâche n\'a que des jours) ; une colonne DateTime garde son heure', () => {
  const dt = COLUMNS.map(c => (c.id === 'Echeance' ? col('Echeance', 'DateTime:UTC') : c));
  const row = ROW(1, { Echeance: Date.UTC(2026, 11, 4, 15, 45) / 1000 });
  assert.deepEqual(moveValues(cols(dt), row, { debut: '2026-12-09T09:00', fin: '2026-12-11T10:00' }), { Debut: utc(2026, 12, 9), Echeance: Date.UTC(2026, 11, 11, 15, 45) / 1000 });
});

test('moveValues : une tâche dont le début dépasse l\'échéance se déplace de l\'écart, sans réparer ses dates', () => {
  const odd = ROW(1, { Debut: utc(2026, 12, 9), Echeance: utc(2026, 12, 5) });
  assert.deepEqual(values(odd, { debut: '2026-12-08', fin: '2026-12-08' }), { Debut: utc(2026, 12, 12), Echeance: utc(2026, 12, 8) });
});

test('moveValues : refusé avec sa raison : colonne à formule, colonne de début absente (poignée de gauche), échéance absente, fin avant le début', () => {
  const formula = COLUMNS.map(c => (c.id === 'Echeance' ? { ...c, isFormula: true } : c));
  assert.throws(() => moveValues(cols(formula), ROW(1), { debut: '2026-12-09', fin: '2026-12-11' }), /formule/);
  const dueOnly = cols(COLUMNS, { ...PROJECT, columns: { ...PROJECT.columns, start: null } });
  assert.throws(() => moveValues(dueOnly, ROW(1), { debut: '2026-12-01', fin: '2026-12-04' }), /tuesday\.noStart/);
  const startOnly = cols(COLUMNS, { ...PROJECT, columns: { ...PROJECT.columns, due: null } });
  assert.throws(() => moveValues(startOnly, ROW(1), { debut: '2026-12-02', fin: '2026-12-08' }), /tuesday\.noDue/);
  assert.throws(() => values(ROW(1), { debut: '2026-12-06', fin: '2026-12-04' }), /tuesday\.order/);
  assert.throws(() => values(ROW(1), { debut: '', fin: '' }), /date/);
});

test('refusalReason : les raisons de Tuesday se disent par leur clé ; une table superposée ordinaire dit sa lecture seule', () => {
  for (const key of ['tuesday.noStart', 'tuesday.noDue', 'tuesday.order', 'overlay.readOnly']) assert.equal(refusalReason(new Error(`écriture refusée : ${key}`)), key);
  assert.equal(refusalReason(new Error('écriture refusée : Echeance (colonne à formule)')), 'refusal.formula');
});

// ── Le menu et le volet ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────

const MODEL = { tables: {
  Evenements: { id: 'Evenements', columns: [col('Titre', 'Text'), col('Debut', 'Date')] },
  Taches: { id: 'Taches', columns: COLUMNS },
  Tuesday_Projects: { id: 'Tuesday_Projects', columns: [col('Name', 'Text'), col('Source', 'Text')] },
  // Une table de tâches aux colonnes que les noms ne reconnaissent pas : seule la correspondance de Tuesday les lit.
  Chantier: { id: 'Chantier', columns: [col('Quoi', 'Text'), col('Livrable', 'Date'), col('Lancement', 'Date')] },
} };
const CHANTIER = { id: 2, name: 'Chantier', source: 'Chantier', columns: { title: 'Quoi', status: null, person: null, start: 'Lancement', due: 'Livrable', group: null, description: null } };

test('overlayProblem : la correspondance de Tuesday lit une table que les noms ne reconnaissent pas', () => {
  assert.equal(overlayProblem(MODEL, 'Evenements', 'Chantier'), 'overlay.noColumns');
  assert.equal(overlayProblem(MODEL, 'Evenements', 'Chantier', [], [CHANTIER]), null);
  assert.equal(overlayProblem(MODEL, 'Evenements', 'Chantier', [], [{ ...CHANTIER, columns: { ...CHANTIER.columns, title: 'Absente' } }]), 'overlay.noColumns', 'une correspondance cassée ne lit rien de plus que les noms');
  assert.equal(overlayProblem(MODEL, 'Evenements', 'Taches', ['X', 'Y', 'Z'], [PROJECT]), 'overlay.limit');
});

test('overlayChoices : les tâches de Tuesday portent le nom de leur projet, juste après la table lue ; Tuesday_Projects n\'est pas proposée', () => {
  assert.deepEqual(overlayChoices(MODEL, 'Evenements', ['Taches'], [PROJECT, CHANTIER]), [
    { tableId: 'Evenements', on: false, problem: 'overlay.main' },
    { tableId: 'Chantier', on: false, problem: null, label: 'Chantier', tuesday: true },
    { tableId: 'Taches', on: true, problem: null, label: 'Site web', tuesday: true },
  ]);
  assert.deepEqual(overlayChoices(MODEL, 'Evenements', [], []).map(c => c.tableId), ['Evenements', 'Chantier', 'Taches'], 'sans projet : l\'ancien menu, Tuesday_Projects en moins');
});

test('overlayItems : une tâche de Tuesday dit son projet et que ses dates se changent ici ; les autres tables, comme avant', () => {
  const t = key => key;
  const items = overlayItems([{ tableId: 'Taches', on: false, problem: null, label: 'Site web', tuesday: true }, { tableId: 'Gens', on: true, problem: null }], t, () => {});
  assert.deepEqual(items.map(i => [i.check.label, i.check.sub]), [['Site web', 'overlay.tuesdaySub'], ['Gens', 'overlay.onSub']]);
  assert.equal(items[0].check.id, 'overlay-Taches');
});

test('agendaList : le volet nomme les tâches de Tuesday par leur projet, la clé reste celle de la table', () => {
  const list = agendaList({ table: 'Evenements', overlays: [{ tableId: 'Taches', label: 'Site web', lines: [1, 2] }, { tableId: 'Gens', lines: [] }] });
  assert.deepEqual(list.filter(a => a.kind === 'table').map(a => [a.key, a.name, a.count]), [['table:Taches', 'Site web', 2], ['table:Gens', 'Gens', 0]]);
});

test('les textes de Tuesday existent en français et en anglais', () => {
  for (const key of ['overlay.tuesdaySub', 'tuesday.readOnly', 'tuesday.formula', 'tuesday.noTimes', 'tuesday.noStart', 'tuesday.noDue', 'tuesday.order']) {
    assert.ok(TEXTS[key]?.fr && TEXTS[key]?.en, key);
  }
  assert.match(TEXTS['agenda.addTableSub'].fr, /Tuesday/);
});

// ── La source et la coquille ──────────────────────────────────────────────────────────────────────────────────────────────────────────────

const META = {
  tables: { id: [1, 2, 3], tableId: ['Evenements', 'Taches', 'Tuesday_Projects'], summarySourceTable: [0, 0, 0] },
  columns: {
    id: [10, 11, 20, 21, 22, 23, 24, 30, 31, 32, 33, 34, 35, 36, 37],
    parentId: [1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3],
    colId: ['Titre', 'Debut', 'Titre', 'Statut', 'Debut', 'Echeance', 'Responsable', 'Name', 'Source', 'ColTitle', 'ColStatus', 'ColAssignee', 'ColStart', 'ColDue', 'ColGroup'],
    label: ['Titre', 'Début', 'Titre', 'Statut', 'Début', 'Échéance', 'Responsable', 'Name', 'Source', 'ColTitle', 'ColStatus', 'ColAssignee', 'ColStart', 'ColDue', 'ColGroup'],
    type: ['Text', 'Date', 'Text', 'Choice', 'Date', 'Date', 'Text', 'Text', 'Text', 'Text', 'Text', 'Text', 'Text', 'Text', 'Text'],
    isFormula: new Array(15).fill(false), formula: new Array(15).fill(''), visibleCol: new Array(15).fill(0), parentPos: [1, 2, 1, 2, 3, 4, 5, 1, 2, 3, 4, 5, 6, 7, 8],
    widgetOptions: ['', '', '', JSON.stringify({ choices: ['En cours'], choiceOptions: { 'En cours': { fillColor: '#CFE0FD', textColor: '#16367E' } } }), '', '', '', '', '', '', '', '', '', '', ''],
  },
};

function fakePort(options, { projects = true } = {}) {
  const port = {
    applied: [], saved: [], refuse: null,
    data: {
      Evenements: { id: [1], Titre: ['Atelier'], Debut: [utc(2026, 12, 2)] },
      Taches: { id: [1, 2], Titre: ['Maquette', 'Livraison'], Statut: ['En cours', 'En cours'], Debut: [utc(2026, 12, 2), null], Echeance: [utc(2026, 12, 4), utc(2026, 12, 10)], Responsable: ['Équipe A', ''] },
      Tuesday_Projects: { id: [1], Name: ['Site web'], Source: ['Taches'], ColTitle: ['Titre'], ColStatus: ['Statut'], ColAssignee: ['Responsable'], ColStart: ['Debut'], ColDue: ['Echeance'], ColGroup: [''] },
    },
    async metadata() { return projects ? META : { tables: { id: [1, 2], tableId: ['Evenements', 'Taches'], summarySourceTable: [0, 0] }, columns: { ...Object.fromEntries(Object.entries(META.columns).map(([k, v]) => [k, v.slice(0, 7)])) } }; },
    async sectionTable() { return 'Evenements'; },
    async fetchTable(id) { if (id === port.refuse) throw new Error('boom'); return port.data[id]; },
    async apply(actions) {
      port.applied.push(...actions);
      for (const [kind, tableId, rowId, cells] of actions) {
        if (kind !== 'UpdateRecord') continue;
        const table = port.data[tableId];
        const at = table.id.indexOf(rowId);
        for (const [colId, value] of Object.entries(cells)) table[colId][at] = value;
      }
      return [1];
    },
    onOptions(fn) { queueMicrotask(() => fn(options)); },
    async saveOptions(next) { port.saved.push(next); },
    subscribe() {},
    watchOtherTable() {},
  };
  return port;
}
const READY = { [OPTION_TABLE]: 'Evenements', [OPTION_MAPPING]: { title: 'Titre', start: 'Debut' } };
const start = async port => { const source = createSource(port, { wait: () => Promise.resolve() }); await source.start(); return source; };

test('source : une table de tâches de Tuesday superposée se lit par la correspondance de Tuesday, au nom de son projet, ses tâches modifiables', async () => {
  const source = await start(fakePort({ ...READY, [OPTION_OVERLAYS]: ['Taches'] }));
  assert.deepEqual(source.state.overlays.map(o => [o.tableId, o.label, o.problem, o.lines.map(l => [l.id, l.titre, l.debut, l.fin, l.modifiable, l.statut])]),
    [['Taches', 'Site web', null, [['Taches:1', 'Maquette', '2026-12-02', '2026-12-04', true, 'En cours'], ['Taches:2', 'Livraison', '2026-12-10', '2026-12-10', true, 'En cours']]]]);
  assert.equal(source.state.tuesday.length, 1, 'les projets lus servent le menu');
});

test('source : sans Tuesday_Projects dans le document, la table superposée se lit par ses noms et reste en lecture seule', async () => {
  const source = await start(fakePort({ ...READY, [OPTION_OVERLAYS]: ['Taches'] }, { projects: false }));
  assert.deepEqual(source.state.tuesday, []);
  assert.deepEqual(source.state.overlays[0].lines.map(l => l.modifiable), [false, false]);
});

test('source : Tuesday_Projects illisible : la table se lit par ses noms, aucune erreur', async () => {
  const port = fakePort({ ...READY, [OPTION_OVERLAYS]: ['Taches'] });
  port.refuse = 'Tuesday_Projects';
  const source = await start(port);
  assert.equal(source.state.status, 'ready');
  assert.deepEqual(source.state.tuesday, []);
  assert.equal(source.state.overlays[0].lines.length, 2);
});

test('source.move d\'une tâche : écrit ses dates dans la table de Tuesday (Début et Échéance), pas dans la table lue ; rend de quoi Annuler et Rétablir', async () => {
  const port = fakePort({ ...READY, [OPTION_OVERLAYS]: ['Taches'] });
  const source = await start(port);
  const made = await source.move('Taches:1', { debut: '2026-12-09', fin: '2026-12-11' });
  assert.deepEqual(port.applied, [['UpdateRecord', 'Taches', 1, { Debut: utc(2026, 12, 9), Echeance: utc(2026, 12, 11) }]]);
  assert.deepEqual(source.state.overlays[0].lines[0].debut, '2026-12-09', 'relue tout de suite');
  assert.deepEqual(made.undo, ['UpdateRecord', 'Taches', 1, { Debut: utc(2026, 12, 2), Echeance: utc(2026, 12, 4) }]);
  await source.replay(made.undo, made.redo);
  assert.deepEqual(port.data.Taches.Debut[0], utc(2026, 12, 2));
  await source.replay(made.redo, made.undo);
  assert.deepEqual(port.data.Taches.Echeance[0], utc(2026, 12, 11));
});

test('source.move d\'une tâche : étirer par la droite n\'écrit que l\'échéance ; une échéance seule se déplace seule', async () => {
  const port = fakePort({ ...READY, [OPTION_OVERLAYS]: ['Taches'] });
  const source = await start(port);
  await source.move('Taches:1', { debut: '2026-12-02', fin: '2026-12-08' });
  await source.move('Taches:2', { debut: '2026-12-12', fin: '2026-12-12' });
  assert.deepEqual(port.applied, [['UpdateRecord', 'Taches', 1, { Echeance: utc(2026, 12, 8) }], ['UpdateRecord', 'Taches', 2, { Echeance: utc(2026, 12, 12) }]]);
});

test('source.move d\'une tâche : rien ne change, rien n\'est écrit ; une ligne changée dans Grist entre-temps est relue juste avant', async () => {
  const port = fakePort({ ...READY, [OPTION_OVERLAYS]: ['Taches'] });
  const source = await start(port);
  assert.equal(await source.move('Taches:1', { debut: '2026-12-02', fin: '2026-12-04' }), null);
  assert.deepEqual(port.applied, []);
  port.data.Taches.Echeance[0] = utc(2026, 12, 6);
  await source.move('Taches:1', { debut: '2026-12-02', fin: '2026-12-08' });
  assert.deepEqual(port.applied.at(-1), ['UpdateRecord', 'Taches', 1, { Echeance: utc(2026, 12, 8) }]);
  await assert.rejects(source.move('Taches:99', { debut: '2026-12-02', fin: '2026-12-08' }), /introuvable/);
});

test('source.move : une table superposée sans projet de Tuesday reste en lecture seule, rien n\'est écrit', async () => {
  const port = fakePort({ ...READY, [OPTION_OVERLAYS]: ['Taches'] }, { projects: false });
  const source = await start(port);
  await assert.rejects(source.move('Taches:1', { debut: '2026-12-09', fin: '2026-12-11' }), error => refusalReason(error) === 'overlay.readOnly');
  assert.deepEqual(port.applied, []);
  await assert.rejects(source.move('Autre:1', { debut: '2026-12-09', fin: '2026-12-09' }), error => refusalReason(error) === 'overlay.readOnly', 'une table qui n\'est pas superposée non plus');
});

test('source.move : le geste de la table lue ne change pas', async () => {
  const port = fakePort({ ...READY, [OPTION_OVERLAYS]: ['Taches'] });
  const source = await start(port);
  await source.move(1, { debut: '2026-12-05', fin: '2026-12-05' });
  assert.deepEqual(port.applied, [['UpdateRecord', 'Evenements', 1, { Debut: utc(2026, 12, 5) }]]);
});

test('la coquille : une tâche de Tuesday se déplace (Reporter, glisser) ; une table ordinaire superposée, non ; les heures de la fiche sont grisées', async () => {
  const source = await start(fakePort({ ...READY, [OPTION_OVERLAYS]: ['Taches'] }));
  const state = { ...source.state, abilities: { move: true, add: true, show: true } };
  const task = lineOf(state, 'Taches:1');
  assert.equal(moveRefusal(state, task), null);
  assert.equal(timeRefusal(state, task), 'tuesday.noTimes');
  const plain = { ...task, tuesday: undefined, modifiable: false };
  assert.equal(moveRefusal(state, plain), 'overlay.readOnly');
  assert.equal(moveRefusal(state, { ...task, modifiable: false }), 'tuesday.formula');
  assert.equal(moveRefusal({ ...state, abilities: { move: false } }, task), 'postpone.readOnly', 'la page en lecture seule le reste');
});

test('la coquille : la fiche d\'une tâche dit le nom du projet, et l\'adaptateur déplace par la source', async () => {
  const port = fakePort({ ...READY, [OPTION_OVERLAYS]: ['Taches'] });
  const source = await start(port);
  const getState = () => ({ ...source.state, abilities: { move: true, add: true, show: true } });
  assert.equal(detailsOf(getState(), 'Taches:1', { yes: 'Oui', no: 'Non', language: 'fr' }).agenda, 'Site web');
  const adapter = gristShellAdapter({ getState, source, side: { panel: { query: '', setQuery() {} } }, select() {}, t: key => key, today: () => '2026-12-02' });
  const steps = await adapter.move('Taches:1', { debut: '2026-12-09', fin: '2026-12-11' });
  assert.ok(steps.undo && steps.redo);
  assert.deepEqual(port.applied.at(-1), ['UpdateRecord', 'Taches', 1, { Debut: utc(2026, 12, 9), Echeance: utc(2026, 12, 11) }]);
  await steps.undo();
  assert.deepEqual(port.data.Taches.Debut[0], utc(2026, 12, 2));
  assert.equal(await adapter.move('Taches:1', { debut: '2026-12-02', fin: '2026-12-04' }), null, 'rien à écrire : pas d\'avis');
});

test('la corbeille, les personnes, les tâches et les réponses d\'une tâche de Tuesday disent « seules ses dates se changent ici », jamais « table superposée »', async () => {
  const { trashRefusal } = await import('../app/trash/trash-host.js');
  const { personRefusal, tagRefusal, taskRefusal, answerRefusal } = await import('../app/grist/shell-adapter.js');
  const source = await start(fakePort({ ...READY, [OPTION_OVERLAYS]: ['Taches'] }));
  const state = { ...source.state, abilities: { move: true, add: true, show: true } };
  const task = lineOf(state, 'Taches:1');
  assert.equal(trashRefusal(state, task), 'tuesday.readOnly');
  assert.equal(trashRefusal(state, { ...task, tuesday: undefined }), 'overlay.readOnly');
  for (const refusal of [personRefusal(state, true, [], { line: task }), tagRefusal(state, task), taskRefusal(state, task), answerRefusal(state, task)]) assert.equal(refusal, 'tuesday.readOnly');
});
