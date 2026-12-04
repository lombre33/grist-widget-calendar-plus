// La corbeille : chercher, filtrer et voir par agenda (demande d'Antoine du 04/12 : « la corbeille doit permettre de filtrer, rechercher et voir par agenda ») : le filtre
// (trash-model.js), ce que la fenêtre reçoit (trash-host.js : les événements de tous les agendas, les droits de chacun), et la source (les lignes de tous les agendas de la table).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_FILTER, WHEN_CHOICES, deletedWithin, filterChoices, filterItems, isNarrowed, searchable, trashItems } from '../app/trash/trash-model.js';
import { trashInfo } from '../app/trash/trash-host.js';
import { TRASH_TEXTS } from '../app/trash/trash-texts.js';
import { AGENDAS_TABLE, EVENTS_TABLE } from '../app/grist/agenda-files.js';
import { createSource } from '../app/grist/source.js';
import { TEXTS } from '../app/texts.js';

const NOW = Date.UTC(2026, 11, 4, 12);
const ago = days => NOW / 1000 - days * 86400;
const PUI = { id: 1, name: 'PUI' };
const EQUIPE = { id: 2, name: 'Équipe' };
const item = (id, titre, agenda, days, more = {}) => ({ id, line: { id, titre, categorie: more.categorie ?? '', lieu: more.lieu ?? '', description: '' }, deletedAt: ago(days), by: more.by ?? null,
  agenda, problem: null });
const ITEMS = [
  item(4, 'Salon de l\'été', PUI, 0, { categorie: 'Atelier', lieu: 'Amphi B', by: { name: 'Léo Petit', email: 'leo@ex.fr' } }),
  item(5, 'Atelier robotique', PUI, 3, { categorie: 'Atelier' }),
  item(6, 'Réunion', EQUIPE, 12, { categorie: 'Conférence', by: { name: 'Ana', email: 'ana@ex.fr' } }),
  item(7, 'Vieux forum', EQUIPE, 45, { categorie: 'Conférence' }),
];
const clock = { now: NOW, midnight: Date.UTC(2026, 11, 4) };
const ids = list => list.map(i => i.id);

test('chercher : sans accents ni casse, chaque mot dans le titre, le lieu, le type, l\'agenda ou la personne', () => {
  assert.equal(searchable('  Salon  de l\'ÉTÉ '), 'salon de l\'ete');
  assert.deepEqual(ids(filterItems(ITEMS, { ...NO_FILTER, query: 'ete' }, clock)), [4]);
  assert.deepEqual(ids(filterItems(ITEMS, { ...NO_FILTER, query: 'atel' }, clock)), [4, 5], 'le type « Atelier » compte');
  assert.deepEqual(ids(filterItems(ITEMS, { ...NO_FILTER, query: 'amphi salon' }, clock)), [4], 'tous les mots');
  assert.deepEqual(ids(filterItems(ITEMS, { ...NO_FILTER, query: 'equipe' }, clock)), [6, 7], 'le nom de l\'agenda');
  assert.deepEqual(ids(filterItems(ITEMS, { ...NO_FILTER, query: 'leo@' }, clock)), [4], 'l\'adresse de qui l\'a mis à la corbeille');
  assert.deepEqual(ids(filterItems(ITEMS, { ...NO_FILTER, query: 'zzz' }, clock)), []);
});

test('filtrer : par agenda, par type, par personne, par moment de la suppression ; les filtres se cumulent', () => {
  assert.deepEqual(ids(filterItems(ITEMS, { ...NO_FILTER, agenda: '2' }, clock)), [6, 7], 'la valeur de la liste est du texte');
  assert.deepEqual(ids(filterItems(ITEMS, { ...NO_FILTER, agenda: 1 }, clock)), [4, 5]);
  assert.deepEqual(ids(filterItems(ITEMS, { ...NO_FILTER, kind: 'Conférence' }, clock)), [6, 7]);
  assert.deepEqual(ids(filterItems(ITEMS, { ...NO_FILTER, by: 'ana@ex.fr' }, clock)), [6]);
  assert.deepEqual(WHEN_CHOICES, ['all', 'today', 'week', 'month', 'older']);
  assert.deepEqual(['today', 'week', 'month', 'older'].map(when => ids(filterItems(ITEMS, { ...NO_FILTER, when }, clock))), [[4], [4, 5], [4, 5, 6], [7]]);
  assert.deepEqual(ids(filterItems(ITEMS, { ...NO_FILTER, agenda: '1', kind: 'Atelier', when: 'today' }, clock)), [4]);
  assert.equal(deletedWithin(0, 'older', clock), true, 'sans date : « il y a plus de 30 jours »');
  assert.equal(deletedWithin(ago(1), 'inconnu', clock), true);
});

test('le filtre resserre-t-il la liste ? Pas l\'agenda seul ; la recherche (hors espaces), le type, la personne, le moment, oui', () => {
  assert.equal(isNarrowed(NO_FILTER), false);
  assert.equal(isNarrowed({ ...NO_FILTER, agenda: '2' }), false);
  assert.equal(isNarrowed({ ...NO_FILTER, query: '   ' }), false);
  for (const changes of [{ query: 'a' }, { kind: 'Atelier' }, { by: 'leo@ex.fr' }, { when: 'week' }]) assert.equal(isNarrowed({ ...NO_FILTER, ...changes }), true, JSON.stringify(changes));
});

test('les choix des listes : agendas, types, personnes, chacun avec son nombre, dans l\'ordre des noms', () => {
  const choices = filterChoices(ITEMS);
  assert.deepEqual(choices.agendas, [{ value: 1, label: 'PUI', count: 2 }, { value: 2, label: 'Équipe', count: 2 }].sort((a, b) => a.label.localeCompare(b.label, 'fr')));
  assert.deepEqual(choices.kinds.map(k => [k.value, k.count]), [['Atelier', 2], ['Conférence', 2]]);
  assert.deepEqual(choices.people.map(p => [p.value, p.label]), [['ana@ex.fr', 'Ana'], ['leo@ex.fr', 'Léo Petit']]);
  assert.deepEqual(filterChoices([]), { agendas: [], kinds: [], people: [] });
});

test('la liste de la fenêtre : chaque événement dit son agenda ; « Mis à la corbeille par » se lit selon l\'agenda', () => {
  const rows = [{ id: 4, Agenda: 1, DeletedAt: 50, DeletedBy: 'leo@ex.fr' }, { id: 6, Agenda: 2, DeletedAt: 40, DeletedBy: 'ana@ex.fr' }, { id: 8, Agenda: 0, DeletedAt: 30 }];
  const items = trashItems(rows, [], 'DeletedAt', null, { agendas: [PUI, EQUIPE], byOf: agenda => (agenda?.id === 1 ? 'DeletedBy' : null) });
  assert.deepEqual(items.map(i => [i.id, i.agenda?.name ?? null, i.by?.email ?? null]), [[4, 'PUI', 'leo@ex.fr'], [6, 'Équipe', null], [8, null, null]]);
  assert.deepEqual(trashItems([{ id: 4, DeletedAt: 5 }], [], 'DeletedAt').map(i => i.agenda), [null], 'sans agendas : rien');
});

// L'état d'un agenda ouvert (PUI) dont la corbeille a aussi un événement de l'agenda « Équipe ».
const columns = [{ id: 'Agenda', type: `Ref:${AGENDAS_TABLE}` }, { id: 'Title', type: 'Text' }, { id: 'Category', label: 'Catégorie', type: 'Choice' },
  { id: 'DeletedAt', label: 'Supprimé le', type: 'DateTime:UTC' }, { id: 'DeletedBy', label: 'Mis à la corbeille par', type: 'Text', options: { calProvenance: 'deleted' } }];
const stateOf = rights => ({ status: 'ready', tableId: EVENTS_TABLE, scope: { id: 1 }, agenda: { id: 1, name: 'PUI' }, rights, mapping: { title: 'Title', color: 'Category' },
  model: { tables: { [EVENTS_TABLE]: { columns } } },
  trash: { column: columns[3], problem: null, rows: [{ id: 4, Agenda: 1, DeletedAt: 50, DeletedBy: 'leo@ex.fr' }, { id: 6, Agenda: 2, DeletedAt: 40, DeletedBy: 'ana@ex.fr' }],
    lines: [{ id: 4, titre: 'Salon' }, { id: 6, titre: 'Réunion' }], agendas: [{ ...PUI, admins: null }, { ...EQUIPE, admins: 'hidden' }] } });

test('ce que la fenêtre reçoit : les événements des deux agendas, l\'agenda ouvert, l\'intitulé du type et de « Par » ; les droits de chaque agenda', () => {
  const asked = [];
  const rightsFor = (id, cell) => { asked.push([id, cell]); return { role: 'visitor', source: 'gfs' }; };
  const info = trashInfo(stateOf({ role: 'admin', source: 'gfs' }), { language: 'fr', tableName: 'PUI', rightsFor });
  assert.deepEqual([info.byAgenda, info.current, info.kindLabel, info.byLabel], [true, 1, 'Catégorie', 'Mis à la corbeille par']);
  assert.deepEqual(info.items.map(i => [i.id, i.agenda.name, i.by?.email ?? null, i.problem]), [[4, 'PUI', 'leo@ex.fr', null], [6, 'Équipe', null, 'rights.readOnly']],
    'l\'agenda « Équipe » ne se lit que : ni « Par », ni Restaurer');
  assert.deepEqual(asked.at(-1), [2, 'hidden'], 'la cellule Admins de cet agenda est donnée');
  const admin = trashInfo(stateOf({ role: 'contributor', source: 'owner' }), { rightsFor: () => ({ role: 'admin', source: 'groups' }) });
  assert.deepEqual(admin.items.map(i => [i.id, i.by?.email ?? null, i.problem]), [[4, null, null], [6, 'ana@ex.fr', null]], 'administration d\'« Équipe » seulement');
  const unshared = trashInfo(stateOf({ role: 'admin', source: 'gfs' }), { rightsFor: () => ({ role: null, source: 'gfs' }) });
  assert.deepEqual(unshared.items.map(i => i.id), [4], 'dans GFS, un agenda qui n\'est pas partagé avec la personne ne montre rien de sa corbeille');
  const unknown = trashInfo(stateOf({ role: 'admin', source: 'owner' }), { rightsFor: () => ({ role: null, source: null }) });
  assert.deepEqual(unknown.items.map(i => [i.id, i.problem]), [[4, null], [6, null]], 'seul, Grist filtre lui-même les lignes qu\'on ne lit pas');
  const plain = trashInfo({ status: 'ready', tableId: 'Evenements', trash: { column: null, rows: [], lines: [], agendas: null } });
  assert.deepEqual([plain.byAgenda, plain.current, plain.kindLabel, plain.byLabel], [false, null, null, null]);
});

// Un document à deux agendas, en mémoire : assez pour que la source ouvre « PUI ».
function fakeDoc() {
  const doc = {
    [AGENDAS_TABLE]: { columns: [{ id: 'Name', type: 'Text' }, { id: 'Settings', type: 'Text' }], rows: [{ id: 1, Name: 'PUI', Settings: '{}' }, { id: 2, Name: 'Équipe', Settings: '{}' }] },
    [EVENTS_TABLE]: { columns: [{ id: 'Agenda', type: `Ref:${AGENDAS_TABLE}` }, { id: 'Title', type: 'Text' }, { id: 'Start', type: 'DateTime:UTC' }, { id: 'DeletedAt', type: 'DateTime:UTC' }],
      rows: [{ id: 1, Agenda: 1, Title: 'Atelier', Start: ago(-5) }, { id: 2, Agenda: 1, Title: 'Salon', Start: ago(-6), DeletedAt: ago(0) },
        { id: 3, Agenda: 2, Title: 'Réunion', Start: ago(-7), DeletedAt: ago(2) }, { id: 4, Agenda: 2, Title: 'Point', Start: ago(-8) }] },
  };
  const port = {
    lots: [], doc,
    async metadata() {
      const tables = Object.keys(doc);
      const cols = tables.flatMap((tableId, i) => doc[tableId].columns.map((c, j) => ({ ...c, parentId: i + 1, ref: 10 * (i + 1) + j })));
      return { tables: { id: tables.map((_, i) => i + 1), tableId: tables, summarySourceTable: tables.map(() => 0) },
        columns: { id: cols.map(c => c.ref), parentId: cols.map(c => c.parentId), colId: cols.map(c => c.id), label: cols.map(c => c.id), type: cols.map(c => c.type), isFormula: cols.map(() => false),
          formula: cols.map(() => ''), widgetOptions: cols.map(() => ''), visibleCol: cols.map(() => 0), parentPos: cols.map((_, j) => j) } };
    },
    async sectionTable() { return EVENTS_TABLE; },
    async fetchTable(id) { const t = doc[id]; return Object.fromEntries(['id', ...t.columns.map(c => c.id)].map(n => [n, t.rows.map(r => r[n] ?? null)])); },
    async apply(actions) {
      port.lots.push(actions);
      for (const [kind, tableId, a, b] of actions) {
        const t = doc[tableId];
        if (kind === 'UpdateRecord') Object.assign(t.rows.find(r => r.id === a), b);
        if (kind === 'BulkRemoveRecord') t.rows = t.rows.filter(r => !a.includes(r.id));
      }
      return actions.map(() => null);
    },
    onOptions(fn) { queueMicrotask(() => fn({})); },
    async saveOptions() {},
    subscribe() {},
    watchOtherTable() {},
  };
  return port;
}

test('la source, dans un agenda : le calendrier ne montre que ses événements ; la corbeille garde ceux de tous les agendas, avec leurs noms ; restaurer et supprimer un événement d\'un autre agenda', async () => {
  const port = fakeDoc();
  const source = createSource(port, { wait: () => Promise.resolve() });
  await source.openAgenda(1);
  await source.start();
  assert.deepEqual(source.state.rows.map(r => r.id), [1], 'PUI, hors corbeille');
  assert.deepEqual(source.state.trash.rows.map(r => r.id), [2, 3]);
  assert.deepEqual(source.state.trash.agendas.map(a => [a.id, a.name, a.admins]), [[1, 'PUI', null], [2, 'Équipe', null]]);
  await source.restore(3);
  assert.equal(port.doc[EVENTS_TABLE].rows.find(r => r.id === 3).DeletedAt, null);
  assert.deepEqual(source.state.rows.map(r => r.id), [1], 'restauré dans son agenda, pas dans celui-ci');
  await source.trash(1, { now: NOW });
  await source.purge([1, 2]);
  assert.deepEqual(port.lots.at(-1), [['BulkRemoveRecord', EVENTS_TABLE, [1, 2]]]);
  assert.deepEqual(source.state.trash.rows, []);
  assert.deepEqual(source.state.trash.agendas, [], 'corbeille vide : les agendas ne se relisent pas');
});

test('les textes neufs : français et anglais, repris par app/texts.js ; l\'ancienne phrase « Seuls les événements… » n\'est plus là', () => {
  for (const key of ['trash.search', 'trash.agendaLabel', 'trash.agendaAll', 'trash.kindAll', 'trash.whenLabel', ...WHEN_CHOICES.map(w => `trash.when.${w}`), 'trash.byLabel', 'trash.byAll',
    'trash.noAgendas', 'trash.noKind', 'trash.byNone', 'trash.byAdmins', 'trash.count', 'trash.clear', 'trash.noMatch', 'trash.agendaEmpty', 'trash.emptyAgenda', 'trash.purgeShown',
    'trash.purgeShown.title', 'trash.purgedShown']) {
    assert.ok(TRASH_TEXTS[key]?.fr && TRASH_TEXTS[key]?.en, key);
    assert.equal(TEXTS[key], TRASH_TEXTS[key], key);
  }
  assert.equal(TRASH_TEXTS['trash.agendaHint'], undefined);
});
