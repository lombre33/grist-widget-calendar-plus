// Consigne 007 de GFS : un agenda est un fichier de l'explorateur (une ligne de Calendrier_Agendas), ses événements sont les lignes de Calendrier_Events dont la Référence
// `Agenda` le désigne. Les écritures sont mesurées dans un vrai Grist par test/grist/essais-0312.cjs ; ici, la forme des actions et ce que la source en fait.
import test from 'node:test';
import assert from 'node:assert/strict';
import { AGENDAS_TABLE, EVENTS_TABLE, agendaEvents, agendaOpening, agendaRow, agendaTablesProblem, newAgendaActions, scopedAction } from '../app/grist/agenda-files.js';
import { agendaSummary } from '../app/agenda-window.js';
import { createSource } from '../app/grist/source.js';
import { refusalReason } from '../app/grist/entries.js';
import { noticeFor } from '../app/grist-host.js';
import { agendaList } from '../app/side/agendas.js';
import { gristShellAdapter } from '../app/grist/shell-adapter.js';
import { TEXTS } from '../app/texts.js';

const col = (id, type, extra = {}) => ({ id, label: id, type, isFormula: false, choices: [], ...extra });

test('une ouverture de GFS : un agenda à ouvrir (son numéro de ligne), « Nouveau › Agenda », ou rien pour le reste', () => {
  assert.deepEqual(agendaOpening({ fichier: { id: '12', type: 'agenda' }, type: '', dossier: 'Équipe', raison: 'explorateur' }), { kind: 'open', id: 12 });
  assert.deepEqual(agendaOpening({ fichier: { id: '7', type: '' }, raison: 'lien' }), { kind: 'open', id: 7 }, 'un type vide : celui par défaut, agenda');
  assert.deepEqual(agendaOpening({ fichier: { id: 'abc', type: 'agenda' } }), { kind: 'open', id: null }, 'un numéro illisible : l\'agenda ne se lit pas, et l\'app le dit');
  assert.deepEqual(agendaOpening({ fichier: null, type: 'agenda', dossier: 'Équipe', raison: 'nouveau' }), { kind: 'new' });
  assert.equal(agendaOpening({ fichier: { id: '3', type: 'document' } }), null);
  assert.equal(agendaOpening({ fichier: null, type: 'document', raison: 'nouveau' }), null);
  assert.equal(agendaOpening(null), null, 'sans consigne : la table de la vue, comme avant');
});

test('le premier « Créer l\'agenda » : les deux tables (Agenda en Référence, noms anglais), puis la ligne de l\'agenda, en un lot ; ensuite la ligne seule', () => {
  const { actions, createdTables } = newAgendaActions({}, { name: '  Réunions PUI ', zone: 'Europe/Paris', me: 'ada@ex.fr', now: 1764750000 });
  assert.deepEqual(createdTables, [AGENDAS_TABLE, EVENTS_TABLE]);
  assert.deepEqual(actions[0], ['AddTable', AGENDAS_TABLE, [
    { id: 'Name', label: 'Name', type: 'Text', isFormula: false }, { id: 'Kind', label: 'Kind', type: 'Text', isFormula: false },
    { id: 'ModifiedAt', label: 'ModifiedAt', type: 'DateTime:Europe/Paris', isFormula: false }, { id: 'ModifiedBy', label: 'ModifiedBy', type: 'Text', isFormula: false },
    { id: 'Settings', label: 'Settings', type: 'Text', isFormula: false }]]);
  assert.equal(actions[1][1], EVENTS_TABLE);
  assert.deepEqual(actions[1][2].map(c => [c.id, c.type]), [['Agenda', 'Ref:Calendrier_Agendas'], ['Title', 'Text'], ['Start', 'DateTime:Europe/Paris'], ['End', 'DateTime:Europe/Paris'],
    ['Category', 'Choice'], ['Place', 'Text'], ['Person', 'Text'], ['Description', 'Text']]);
  assert.deepEqual(actions[2], ['AddRecord', AGENDAS_TABLE, null, { Name: 'Réunions PUI', Kind: 'agenda', ModifiedAt: 1764750000, ModifiedBy: 'ada@ex.fr' }]);
  assert.ok(actions.every(a => !JSON.stringify(a).includes('formula":"')), 'aucune formule');
  const tables = { [AGENDAS_TABLE]: { columns: [col('Name', 'Text'), col('Kind', 'Text')] }, [EVENTS_TABLE]: { columns: [col('Agenda', `Ref:${AGENDAS_TABLE}`), col('Title', 'Text'), col('Start', 'DateTime:UTC')] } };
  const next = newAgendaActions(tables, { name: 'Congés', now: 5 });
  assert.deepEqual(next, { actions: [['AddRecord', AGENDAS_TABLE, null, { Name: 'Congés', Kind: 'agenda' }]], createdTables: [], createdSettings: false }, 'jamais une colonne absente (ModifiedAt, ModifiedBy, Settings sans réglages)');
  assert.throws(() => newAgendaActions({}, { name: '   ' }), /agenda\.noName/);
});

test('des tables du même nom qui ne sont pas celles de Calendrier+ : refusées, rien n\'est écrit', () => {
  assert.equal(agendaTablesProblem({}), null);
  assert.equal(agendaTablesProblem({ [AGENDAS_TABLE]: { columns: [col('Titre', 'Text')] } }), 'agenda.badAgendas');
  assert.equal(agendaTablesProblem({ [AGENDAS_TABLE]: { columns: [col('Name', 'Text', { isFormula: true })] } }), 'agenda.badAgendas');
  assert.equal(agendaTablesProblem({ [EVENTS_TABLE]: { columns: [col('Agenda', 'Int'), col('Title', 'Text'), col('Start', 'Date')] } }), 'agenda.badEvents', 'Agenda doit être une Référence');
  assert.equal(agendaTablesProblem({ [EVENTS_TABLE]: { columns: [col('Agenda', `Ref:${AGENDAS_TABLE}`), col('Title', 'Text')] } }), 'agenda.badEvents', 'sans Début');
  assert.throws(() => newAgendaActions({ [EVENTS_TABLE]: { columns: [col('Agenda', 'Text')] } }, { name: 'A' }), /agenda\.badEvents/);
  assert.equal(refusalReason(new Error('écriture refusée : agenda.badEvents')), 'agenda.badEvents');
});

test('les événements d\'un agenda : ceux dont la Référence le désigne ; un ajout porte sa Référence, un import aussi ; hors agenda, rien ne change', () => {
  const rows = [{ id: 1, Agenda: 2 }, { id: 2, Agenda: 3 }, { id: 3, Agenda: 0 }, { id: 4, Agenda: 2 }];
  assert.deepEqual(agendaEvents(rows, 2).map(r => r.id), [1, 4]);
  assert.deepEqual(agendaRow([{ id: 2, Name: 'A' }], 2), { id: 2, Name: 'A' });
  assert.equal(agendaRow([{ id: 2 }], 5), null, 'supprimé ou caché par son partage');
  assert.deepEqual(scopedAction(['AddRecord', EVENTS_TABLE, null, { Title: 'x' }], { id: 2 }), ['AddRecord', EVENTS_TABLE, null, { Title: 'x', Agenda: 2 }]);
  assert.deepEqual(scopedAction(['BulkAddRecord', EVENTS_TABLE, [null, null], { Title: ['a', 'b'] }], { id: 2 }), ['BulkAddRecord', EVENTS_TABLE, [null, null], { Title: ['a', 'b'], Agenda: [2, 2] }]);
  assert.deepEqual(scopedAction(['UpdateRecord', EVENTS_TABLE, 1, { Start: 1 }], { id: 2 }), ['UpdateRecord', EVENTS_TABLE, 1, { Start: 1 }]);
  const action = ['AddRecord', 'Ev', null, { Titre: 'x' }];
  assert.equal(scopedAction(action, null), action);
});

test('la fenêtre « Nouvel agenda » dit exactement ce qui sera créé, et ses textes sont en français et en anglais', () => {
  const t = (key, vars = {}) => `${key}:${JSON.stringify(vars)}`;
  assert.equal(agendaSummary(t, 'Réunions', {}), `agenda.summaryTables:${JSON.stringify({ name: 'Réunions', tables: 'Calendrier_Agendas, Calendrier_Events' })}`);
  assert.equal(agendaSummary(t, ' ', { [AGENDAS_TABLE]: {}, [EVENTS_TABLE]: {} }), `agenda.summaryRow:${JSON.stringify({ name: '…', table: AGENDAS_TABLE })}`);
  for (const key of ['agenda.title', 'agenda.create', 'agenda.missing', 'agenda.badAgendas', 'agenda.badEvents', 'agenda.filled', 'agenda.columns', 'agenda.noName', 'agenda.noId', 'agenda.attributes', 'done.agenda']) {
    assert.ok(TEXTS[key]?.fr && TEXTS[key]?.en, key);
  }
});

// Un petit document de Grist en mémoire : les tables, leurs colonnes et leurs lignes ; il applique AddTable, AddRecord, BulkAddRecord, UpdateRecord, RemoveRecord, RemoveTable.
function fakeDoc(initial = {}) {
  const doc = structuredClone(initial); // { [tableId]: { columns: [[id, type]], rows: [{ id, ... }] } }
  const port = {
    applied: [], options: null,
    doc,
    async metadata() {
      const ids = Object.keys(doc);
      const tables = { id: ids.map((_, i) => i + 1), tableId: ids, summarySourceTable: ids.map(() => 0) };
      const cols = ids.flatMap((tableId, i) => doc[tableId].columns.map(([colId, type], j) => ({ parentId: i + 1, colId, type, pos: j })));
      const columns = { id: cols.map((_, i) => 100 + i), parentId: cols.map(c => c.parentId), colId: cols.map(c => c.colId), label: cols.map(c => c.colId), type: cols.map(c => c.type),
        isFormula: cols.map(() => false), formula: cols.map(() => ''), widgetOptions: cols.map(() => ''), visibleCol: cols.map(() => 0), parentPos: cols.map(c => c.pos) };
      return { tables, columns };
    },
    async sectionTable() { return Object.keys(doc)[0] ?? null; },
    async fetchTable(id) {
      if (!doc[id]) throw new Error(`KeyError ${id}`);
      const names = ['id', ...doc[id].columns.map(([c]) => c)];
      return Object.fromEntries(names.map(n => [n, doc[id].rows.map(r => r[n] ?? null)]));
    },
    async apply(actions) {
      port.applied.push(...actions);
      return actions.map(([kind, tableId, rowId, values]) => {
        const t = doc[tableId];
        const nextId = () => Math.max(0, ...t.rows.map(r => r.id)) + 1;
        if (kind === 'AddTable') { doc[tableId] = { columns: rowId.map(c => [c.id, c.type]), rows: [] }; return { table_id: tableId }; }
        if (kind === 'RemoveTable') { delete doc[tableId]; return null; }
        if (kind === 'AddRecord') { const id = rowId ?? nextId(); t.rows.push({ id, ...values }); return id; }
        if (kind === 'BulkAddRecord') return rowId.map((given, i) => { const id = given ?? nextId(); t.rows.push({ id, ...Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v[i]])) }); return id; });
        if (kind === 'UpdateRecord') { Object.assign(t.rows.find(r => r.id === rowId), values); return null; }
        if (kind === 'RemoveRecord') { t.rows = t.rows.filter(r => r.id !== rowId); return null; }
        if (kind === 'AddColumn') { t.columns.push([rowId, values.type]); return { colRef: t.columns.length, colId: rowId }; }
        if (kind === 'RemoveColumn') { t.columns = t.columns.filter(([c]) => c !== rowId); t.rows.forEach(r => delete r[rowId]); return null; }
        throw new Error(`action inconnue ${kind}`);
      });
    },
    onOptions(fn) { queueMicrotask(() => fn(port.options ?? {})); },
    async saveOptions(next) { port.options = next; },
    subscribe() {},
    watchOtherTable() {},
  };
  return port;
}

const VUE = { Taches: { columns: [['Nom', 'Text'], ['Echeance', 'Date']], rows: [{ id: 1, Nom: 'Rendre le rapport', Echeance: Date.UTC(2026, 11, 4) / 1000 }] } };
const options = { cal_table: 'Taches', cal_mapping: { title: 'Nom', start: 'Echeance' } };
const quick = { wait: () => Promise.resolve() };

test('la source : « Créer l\'agenda » crée les tables et la ligne, ouvre l\'agenda, sans toucher aux réglages de la vue ; un événement porte sa Référence ; Annuler retire tout tant qu\'il est vide', async () => {
  const port = fakeDoc(VUE);
  port.options = { ...options };
  const source = createSource(port, { ...quick, identity: { me: () => 'ada@ex.fr', known: () => true, learn: () => {} } });
  await source.start();
  assert.equal(source.state.tableId, 'Taches');
  const made = await source.newAgenda({ name: 'Réunions', zone: 'UTC' });
  assert.equal(made.id, 1);
  assert.deepEqual(port.doc[AGENDAS_TABLE].rows[0], { id: 1, Name: 'Réunions', Kind: 'agenda', ModifiedAt: port.doc[AGENDAS_TABLE].rows[0].ModifiedAt, ModifiedBy: 'ada@ex.fr' });
  assert.ok(Number.isInteger(port.doc[AGENDAS_TABLE].rows[0].ModifiedAt));
  assert.deepEqual([source.state.status, source.state.tableId, source.agenda().name], ['ready', EVENTS_TABLE, 'Réunions']);
  assert.deepEqual(port.options, options, 'aucun réglage de la vue écrit');
  const added = await source.create({ titre: 'Comité', debut: '2026-12-04T10:00', fin: '2026-12-04T11:00' });
  assert.equal(port.applied.at(-1)[3].Agenda, 1, 'toujours rempli à la création');
  assert.equal(source.state.lines.length, 1);
  await assert.rejects(made.undo(), /agenda\.filled/, 'un agenda qui a des événements est gardé');
  await source.replay(added.undo, added.redo);
  await made.undo();
  assert.deepEqual(Object.keys(port.doc), ['Taches'], 'les deux tables, vides, repartent');
  assert.deepEqual([source.agenda(), source.state.tableId], [null, 'Taches'], 'retour à la table de la vue');
  await made.redo();
  assert.equal(source.agenda().name, 'Réunions');
});

test('la source : un agenda ouvert ne lit que ses événements ; un agenda absent ou caché le dit ; « Retirer l\'attribut » écrit la liste de l\'agenda, pas celle de la vue ; fermer revient à la vue', async () => {
  const port = fakeDoc({
    ...VUE,
    [AGENDAS_TABLE]: { columns: [['Name', 'Text'], ['Kind', 'Text'], ['GFS_Lecteurs', 'Text']], rows: [{ id: 1, Name: 'Équipe', Kind: 'agenda' }, { id: 2, Name: 'Congés', Kind: 'agenda' }] },
    [EVENTS_TABLE]: { columns: [['Agenda', `Ref:${AGENDAS_TABLE}`], ['Title', 'Text'], ['Start', 'DateTime:UTC'], ['Category', 'Choice'], ['GFS_Lecteurs', 'Text']],
      rows: [{ id: 1, Agenda: 1, Title: 'Point', Start: Date.UTC(2026, 11, 4, 9) / 1000 }, { id: 2, Agenda: 2, Title: 'Vacances', Start: Date.UTC(2026, 11, 20) / 1000 }] },
  });
  port.options = { ...options };
  const source = createSource(port, quick);
  await source.openAgenda(2); // avant le démarrage (l'ouverture que GFS donne) : lu au démarrage
  await source.start();
  assert.deepEqual(source.state.lines.map(l => l.titre), ['Vacances']);
  assert.ok(!source.state.attributes.some(c => c.id.startsWith('GFS_')), 'les colonnes de GFS ne sont jamais des rubriques');
  await source.removeAttribute('Category'); // retour du porteur du 03/12 : l'admin d'un agenda fait évoluer ses attributs (l'ancien code refusait)
  assert.deepEqual(port.options, options, 'les réglages de la vue ne bougent pas');
  assert.equal(source.agenda().settings?.fields?.includes('Category'), false, 'Category quitte la fiche de l\'agenda');
  assert.equal(await source.openAgenda(9), false);
  assert.deepEqual([source.state.status, source.state.agenda.problem], ['agenda', 'agenda.missing']);
  assert.deepEqual(noticeFor(source.state), { key: 'agenda.missing' });
  await source.closeAgenda();
  assert.deepEqual([source.state.status, source.state.tableId, source.agenda()], ['ready', 'Taches', null]);
});

test('ce que montre l\'interface d\'un agenda ouvert : son nom dans la barre et dans la colonne de gauche (la clé de couleur reste celle de la table)', () => {
  const state = { status: 'ready', tableId: EVENTS_TABLE, agenda: { id: 2, name: 'Congés', problem: null }, model: { tables: {} }, mapping: {} };
  const adapter = gristShellAdapter({ getState: () => state, source: {}, side: {}, select: () => {}, t: k => k, today: () => '2026-12-03' });
  assert.equal(adapter.tableName(), 'Congés');
  assert.equal(gristShellAdapter({ getState: () => ({ ...state, agenda: null }), source: {}, side: {}, select: () => {}, t: k => k, today: () => '' }).tableName(), EVENTS_TABLE);
  assert.deepEqual(agendaList({ table: EVENTS_TABLE, label: 'Congés', rowCount: 3 })[0], { kind: 'main', key: `table:${EVENTS_TABLE}`, name: 'Congés', count: 3, problem: null, color: null, shown: true });
});
