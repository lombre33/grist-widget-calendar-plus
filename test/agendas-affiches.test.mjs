// Lot 1 des agendas multiples (conception du 04/12/2026, choix d'Antoine : un agenda = un fichier de GFS, tous dans le même document Grist, affichés ensemble et cumulés) :
// la liste des agendas du document, les cases de la personne (pour la séance), les groupes par origine (consigne 008 de GFS), l'état vu depuis l'agenda d'un événement (fiche,
// circuit, droits), le choix « Agenda » de la bulle de création, les couleurs par agenda. Ce que Grist en fait se mesure dans un vrai Grist (test/grist/essai-agendas-affiches.cjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { AGENDAS_TABLE, EVENTS_TABLE } from '../app/grist/agenda-files.js';
import { matchesPicks } from '../app/side/filters.js';
import { agendaGroups, agendaOfEvent, agendaOfRow, agendasOf, creationAgenda, creationAgendas, displayedIds, eventsOfAgendas, perAgenda, severalShown, stateFor, stateOfEvent } from '../app/grist/agenda-views.js';
import { cachedPort } from '../app/grist/agenda-views-source.js';
import { createSource } from '../app/grist/source.js';
import { gristShellAdapter } from '../app/grist/shell-adapter.js';
import { documentAgendasOf, withRights } from '../app/grist-host.js';
import { agendaColors, agendaKey, agendaList, cleanColors, defaultAgendaColor, keyOfLine, paintLines, tableKey } from '../app/side/agendas.js';
import { COLOR_ROWS } from '../kit/js/color-palette.js';
import { createRightsHost } from '../app/rights/rights-host.js';
import { openingView } from '../app/agenda-open.js';
import { TEXTS } from '../app/texts.js';

// Un document de Grist en mémoire : tables, colonnes (options gardées telles qu'envoyées), lignes.
function fakeDoc(initial = {}) {
  const doc = structuredClone(initial);
  let nextRef = 100;
  for (const t of Object.values(doc)) t.columns = t.columns.map(c => ({ ref: nextRef++, ...c }));
  const port = {
    applied: [], options: null, doc, reads: [],
    async metadata() {
      const ids = Object.keys(doc);
      const cols = ids.flatMap((tableId, i) => doc[tableId].columns.map((c, j) => ({ ...c, parentId: i + 1, pos: j })));
      return {
        tables: { id: ids.map((_, i) => i + 1), tableId: ids, summarySourceTable: ids.map(() => 0) },
        columns: { id: cols.map(c => c.ref), parentId: cols.map(c => c.parentId), colId: cols.map(c => c.id), label: cols.map(c => c.label ?? c.id), type: cols.map(c => c.type),
          isFormula: cols.map(() => false), formula: cols.map(() => ''), widgetOptions: cols.map(c => c.widgetOptions ?? ''), visibleCol: cols.map(() => 0), parentPos: cols.map(c => c.pos) },
      };
    },
    async sectionTable() { return Object.keys(doc)[0] ?? null; },
    async fetchTable(id) {
      port.reads.push(id);
      if (!doc[id]) throw new Error(`KeyError ${id}`);
      const names = ['id', ...doc[id].columns.map(c => c.id)];
      return Object.fromEntries(names.map(n => [n, doc[id].rows.map(r => r[n] ?? null)]));
    },
    async apply(actions) {
      port.applied.push(...actions);
      return actions.map(([kind, tableId, a, b]) => {
        const t = doc[tableId];
        if (kind === 'AddRecord') { const id = a ?? Math.max(0, ...t.rows.map(r => r.id)) + 1; t.rows.push({ id, ...b }); return id; }
        if (kind === 'UpdateRecord') { Object.assign(t.rows.find(r => r.id === a), b); return null; }
        if (kind === 'RemoveRecord') { t.rows = t.rows.filter(r => r.id !== a); return null; }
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

const choices = list => JSON.stringify({ choices: list });
const at = (day, hour) => Date.UTC(2026, 11, day, hour) / 1000;
const MODERATION = { column: 'Status', proposed: 'Proposé', published: 'Publié', refused: 'Refusé' };
// Trois agendas : « Formations » (Public), « Communication » (Canal, modéré par Status), « Archives » (sans réglages : ses attributs sont reconnus).
const DOC = {
  [AGENDAS_TABLE]: { columns: [{ id: 'Name', type: 'Text' }, { id: 'Kind', type: 'Text' }, { id: 'Settings', type: 'Text' }],
    rows: [
      { id: 1, Name: 'Formations', Kind: 'agenda', Settings: JSON.stringify({ fields: ['Public'] }) },
      { id: 2, Name: 'Communication', Kind: 'agenda', Settings: JSON.stringify({ fields: ['Canal'], moderation: MODERATION, header: ['Canal'] }) },
      { id: 3, Name: 'Archives', Kind: 'agenda', Settings: '' },
    ] },
  [EVENTS_TABLE]: {
    columns: [{ id: 'Agenda', type: `Ref:${AGENDAS_TABLE}` }, { id: 'Title', type: 'Text' }, { id: 'Start', type: 'DateTime:UTC' }, { id: 'End', type: 'DateTime:UTC' },
      { id: 'Category', type: 'Choice', widgetOptions: choices([]) }, { id: 'Public', type: 'Choice', widgetOptions: choices(['Élèves', 'Profs']) },
      { id: 'Canal', type: 'Choice', widgetOptions: choices(['LinkedIn', 'Site']) }, { id: 'Status', type: 'Choice', widgetOptions: choices(['Proposé', 'Publié', 'Refusé']) }],
    rows: [
      { id: 11, Agenda: 1, Title: 'Atelier', Start: at(10, 9), End: at(10, 10), Public: 'Élèves' },
      { id: 12, Agenda: 1, Title: 'Conseil', Start: at(11, 9), End: at(11, 10), Public: 'Profs' },
      { id: 21, Agenda: 2, Title: 'Post', Start: at(10, 14), End: at(10, 15), Canal: 'LinkedIn', Status: 'Publié' },
      { id: 22, Agenda: 2, Title: 'Article', Start: at(12, 14), End: at(12, 15), Canal: 'Site', Status: 'Proposé' },
      { id: 31, Agenda: 3, Title: 'Vieux', Start: at(1, 9), End: at(1, 10) },
    ] },
};

async function opened(id = 1) {
  const port = fakeDoc(DOC);
  const source = createSource(port, { wait: () => Promise.resolve(), language: () => 'fr' });
  await source.openAgenda(id);
  await source.start();
  return { port, source, state: source.state };
}
const ids = list => list.map(item => item.id).sort((a, b) => a - b);

test('les agendas du document : une entrée par ligne que Grist donne (nom, réglages, cellule Admins), l\'agenda d\'un événement, les événements de plusieurs agendas', () => {
  const agendas = agendasOf([{ id: 2, Name: ' Communication ', Settings: '{"fields":["Canal"]}' }, { id: 5, Name: '', Settings: '' }, { id: 0, Name: 'x' }, null]);
  assert.deepEqual(agendas.map(a => [a.id, a.name]), [[2, 'Communication'], [5, 'Agenda sans nom (n° 5)']]);
  assert.deepEqual(agendas[0].settings.fields, ['Canal']);
  assert.equal(agendas[1].settings, null);
  assert.equal(agendas[0].admins, null, 'pas de colonne Admins : null, comme avant');
  assert.equal(agendaOfRow({ Agenda: 2 }), 2);
  for (const value of [0, null, undefined, 'x', -1, 1.5]) assert.equal(agendaOfRow({ Agenda: value }), null);
  const rows = DOC[EVENTS_TABLE].rows;
  assert.deepEqual(eventsOfAgendas(rows, [1, 3]).map(r => r.id), [11, 12, 31]);
  assert.deepEqual(eventsOfAgendas(rows, []), []);
});

test('les agendas affichés : l\'agenda ouvert seul tant que rien n\'est coché, puis les cochés dans l\'ordre de la table ; un agenda que Grist ne donne plus tombe', () => {
  const agendas = [{ id: 1 }, { id: 2 }, { id: 3 }];
  assert.deepEqual(displayedIds(2, null, agendas), [2]);
  assert.deepEqual(displayedIds(2, new Set([3, 1, 2]), agendas), [2, 1, 3], 'l\'agenda ouvert d\'abord');
  assert.deepEqual(displayedIds(2, new Set([3]), agendas), [2, 3], 'l\'agenda ouvert reste affiché : la page le règle (sa case cache seulement ses événements, recette S-33)');
  assert.deepEqual(displayedIds(2, new Set([2, 9]), agendas), [2], 'un agenda supprimé ou dont le partage est retiré');
  assert.deepEqual(displayedIds(null, new Set([1]), agendas), []);
});

test('consigne 008 : « Mes agendas », « Partagés avec moi », un groupe par Espace ; un groupe vide ne se montre pas ; sans réponse utile, un seul groupe', () => {
  const agendas = [{ id: 1, name: 'A' }, { id: 2, name: 'B' }, { id: 3, name: 'C' }, { id: 4, name: 'D' }, { id: 5, name: 'E' }];
  const origins = { partage: true, fichiers: [
    { id: '1', type: 'agenda', origine: 'moi', droit: 'admin' }, { id: '2', type: 'agenda', origine: 'partage', droit: 'lecture' },
    { id: '3', type: 'agenda', origine: 'espace', espace: 'Compta', droit: 'ecriture' }, { id: '4', type: 'agenda', origine: 'espace', espace: 'Accueil', droit: 'lecture' },
    { id: '9', type: 'document', origine: 'moi' }] };
  const groups = agendaGroups(agendas, origins, 1);
  assert.deepEqual(groups.map(g => [g.key, g.space, g.agendas.map(a => a.id)]), [['mine', null, [1]], ['shared', null, [2]], ['space:Accueil', 'Accueil', [4]], ['space:Compta', 'Compta', [3]]],
    'les Espaces par leur nom ; l\'agenda 5, que GFS ne dit pas (plus vivant chez lui), n\'est pas listé');
  assert.deepEqual(agendaGroups(agendas, origins, 5).find(g => g.key === 'mine').agendas.map(a => a.id), [1, 5], 'sauf l\'agenda ouvert');
  assert.deepEqual(agendaGroups([{ id: 2 }], origins, 2).map(g => g.key), ['shared'], 'un groupe vide ne se montre pas');
  for (const answer of [null, { partage: false, fichiers: [] }, { partage: false, fichiers: null, raison: 'acces' }, { partage: true, fichiers: null }]) {
    assert.deepEqual(agendaGroups(agendas, answer, 1).map(g => [g.key, g.agendas.length]), [['mine', 5]], JSON.stringify(answer));
  }
  assert.deepEqual(agendaGroups([], null, 1), []);
  for (const key of ['agenda.groupMine', 'agenda.groupShared', 'agenda.groupSpace', 'agenda.showIt', 'agenda.unshow', 'create.agenda', 'create.agendaTip']) assert.ok(TEXTS[key]?.fr && TEXTS[key]?.en, key);
  assert.equal(TEXTS['agenda.groupSpace'].fr.replace('{space}', 'Compta'), 'De l\'Espace Compta');
});

test('la source : un agenda ouvert montre ses seuls événements ; la case d\'un autre agenda ajoute les siens, chacun portant son agenda, puis les retire ; rien ne s\'écrit', async () => {
  const { port, source, state } = await opened(1);
  assert.equal(state.status, 'ready');
  assert.deepEqual(state.scope, { id: 1, ids: [1] });
  assert.deepEqual(state.agendas.map(a => [a.id, a.name]), [[1, 'Formations'], [2, 'Communication'], [3, 'Archives']]);
  assert.deepEqual(ids(state.lines), [11, 12]);
  assert.ok(state.lines.every(line => line.agenda === 1));
  await source.showAgenda(2, true);
  assert.deepEqual(state.scope.ids, [1, 2]);
  assert.deepEqual(ids(state.lines), [11, 12, 21, 22]);
  assert.deepEqual(state.lines.filter(line => line.agenda === 2).map(line => line.id).sort(), [21, 22]);
  assert.deepEqual([...state.views.keys()], [1, 2]);
  assert.deepEqual(state.views.get(1).attributes.map(c => c.id), ['Public']);
  assert.deepEqual(state.views.get(2).attributes.map(c => c.id), ['Canal']);
  assert.deepEqual(state.attributes.map(c => c.id), ['Public'], 'les rubriques du volet restent celles de l\'agenda ouvert');
  await source.showAgenda(1, false);
  assert.deepEqual(state.scope.ids, [1, 2], 'l\'agenda ouvert ne quitte pas l\'affichage : la page le règle (sa case cache ses événements dans le volet)');
  assert.deepEqual(state.attributes.map(c => c.id), ['Public'], 'ses rubriques restent');
  await source.showAgenda(2, false);
  assert.deepEqual(state.scope.ids, [1]);
  assert.deepEqual(port.applied, [], 'afficher n\'écrit rien dans Grist');
  assert.equal(port.options, null, 'ni dans les réglages de la vue');
  await assert.rejects(source.showAgenda(9, true), /agenda\.missing/);
});

test('la source : un agenda qui s\'ouvre (GFS, « Nouvel agenda », « Fermer ») s\'affiche seul ; « en tête » garde les cases et ne joue pas la vue d\'ouverture', async () => {
  const { source, state } = await opened(1);
  await source.showAgenda(2, true);
  await source.openAgenda(3);
  assert.deepEqual(state.scope.ids, [3], 'l\'agenda double-cliqué s\'affiche seul');
  await source.showAgenda(1, true);
  assert.equal(await source.leadAgenda(1), true);
  assert.equal(state.scope.id, 1, 'l\'agenda passe en tête de la page');
  assert.deepEqual(state.scope.ids, [1, 3], 'ses cases restent');
  assert.equal(state.agenda.name, 'Formations');
  assert.equal(await source.leadAgenda(1), true, 'déjà en tête : rien ne change');
  await assert.rejects(source.leadAgenda(42), /agenda\.missing/);
  const memory = { value: null, get() { return this.value; }, set(id) { this.value = id; } };
  assert.equal(openingView({ status: 'ready', agenda: { id: 1, settings: { view: 'semaine' } }, scope: { id: 1, ids: [1, 3] } }, memory), null, 'plusieurs affichés : la vue de la personne reste');
  assert.equal(memory.value, 1);
  assert.deepEqual(openingView({ status: 'ready', agenda: { id: 3, settings: { view: 'jour' } }, scope: { id: 3, ids: [3] } }, memory), { view: 'jour', mode: null }, 'seul : sa vue d\'ouverture');
});

test('l\'état vu depuis un agenda : ses lignes, ses attributs, sa présentation, ses droits ; l\'état tel quel hors agenda ou pour un agenda non affiché', async () => {
  const { source, state } = await opened(1);
  await source.showAgenda(2, true);
  const communication = stateFor(state, 2);
  assert.equal(communication.agenda.name, 'Communication');
  assert.deepEqual(communication.scope, { id: 2, ids: [1, 2] });
  assert.deepEqual(ids(communication.rows), [21, 22]);
  assert.deepEqual(ids(communication.lines), [21, 22]);
  assert.deepEqual(communication.attributes.map(c => c.id), ['Canal']);
  assert.deepEqual(communication.presentation.header, ['Canal']);
  assert.equal(agendaOfEvent(state, 22), 2);
  assert.equal(stateOfEvent(state, 22).agenda.id, 2);
  assert.equal(stateOfEvent(state, 11).agenda.id, 1);
  assert.equal(stateOfEvent(state, 'Taches:3'), state, 'une ligne superposée : l\'état tel quel');
  assert.equal(stateFor(state, 3), state, 'un agenda non affiché');
  assert.equal(stateFor({ status: 'ready', rows: [] }, 1).rows.length, 0, 'hors agenda');
  assert.equal(severalShown(state), true);
});

test('une rubrique ne filtre que les agendas qui ont l\'attribut : les événements des autres restent ; chaque agenda est filtré par ses propres rubriques (lot 3)', async () => {
  const { source, state } = await opened(1);
  await source.showAgenda(2, true);
  const seen = [];
  const picked = { Public: ['Élèves'] };
  const lines = perAgenda(state, (own, rubrics) => {
    seen.push([own.agenda.id, rubrics.map(c => c.id)]);
    return own.lines.filter(line => matchesPicks(own.rows.find(r => r.id === line.id), picked, rubrics));
  });
  assert.deepEqual(seen, [[1, ['Public']], [2, ['Canal']]], 'chacun ses rubriques : « Public » ne filtre pas « Communication », qui ne l\'a pas');
  assert.deepEqual(ids(lines), [11, 21, 22]);
  const table = { status: 'ready', attributes: [{ id: 'X' }], lines: [{ id: 1 }] };
  assert.deepEqual(perAgenda(table, (own, rubrics) => [own === table, rubrics.length]), [true, 1], 'hors agenda : l\'état entier, toutes les rubriques');
});

test('créer dans un autre agenda affiché : sa Référence, son circuit (« Proposé »), le choix d\'un agenda non affiché refusé', async () => {
  const { port, source, state } = await opened(1);
  await source.showAgenda(2, true);
  const made = await source.create({ titre: 'Annonce', debut: '2026-12-15T10:00', fin: '2026-12-15T11:00', agenda: 2, values: { Canal: 'Site', Status: 'Publié' } });
  const row = port.doc[EVENTS_TABLE].rows.find(r => r.id === made.id);
  assert.equal(row.Agenda, 2);
  assert.equal(row.Status, 'Proposé', 'un agenda modéré : l\'événement naît « Proposé », la bulle n\'écrit jamais le statut');
  assert.equal(row.Canal, 'Site');
  const plain = await source.create({ titre: 'Cours', debut: '2026-12-16T10:00', agenda: 1 });
  const first = port.doc[EVENTS_TABLE].rows.find(r => r.id === plain.id);
  assert.equal(first.Agenda, 1);
  assert.equal(first.Status ?? null, null, '« Formations » n\'est pas modéré');
  const quick = await source.add({ titre: 'Rapide', debut: '2026-12-17', agenda: 2 });
  assert.equal(port.doc[EVENTS_TABLE].rows.find(r => r.id === quick.id).Agenda, 2, 'la saisie rapide aussi');
  const none = await source.create({ titre: 'Sans choix', debut: '2026-12-18T10:00' });
  assert.equal(port.doc[EVENTS_TABLE].rows.find(r => r.id === none.id).Agenda, 1, 'sans choix : l\'agenda ouvert');
  const before = port.applied.length;
  await assert.rejects(source.create({ titre: 'Ailleurs', debut: '2026-12-18T10:00', agenda: 3 }), /agenda\.missing/, 'un agenda non affiché');
  assert.equal(port.applied.length, before, 'rien n\'est écrit');
  assert.equal(state.lines.find(l => l.id === made.id)?.agenda, 2);
});

test('la fiche d\'un autre agenda se remplit avec ses attributs : un Tag de son attribut s\'écrit, un attribut qu\'il n\'a pas est refusé', async () => {
  const { port, source } = await opened(1);
  await source.showAgenda(2, true);
  const steps = await source.setTag(21, 'Canal', 'Site');
  assert.equal(port.doc[EVENTS_TABLE].rows.find(r => r.id === 21).Canal, 'Site');
  assert.deepEqual(steps.redo, ['UpdateRecord', EVENTS_TABLE, 21, { Canal: 'Site' }]);
  await assert.rejects(source.setTag(21, 'Public', 'Élèves'), /attribut absente/, '« Public » n\'est pas un attribut de « Communication »');
  await assert.rejects(source.setCell(11, 'Canal', 'Site'), /colonne absente/, '« Canal » n\'est pas un attribut de « Formations »');
  await source.setCell(22, 'Canal', 'LinkedIn');
  assert.equal(port.doc[EVENTS_TABLE].rows.find(r => r.id === 22).Canal, 'LinkedIn');
});

test('« Valider », « Publier » et « Refuser » suivent l\'agenda de l\'événement ; « À modérer » reste celui de l\'agenda ouvert', async () => {
  const { port, source } = await opened(1);
  await source.showAgenda(2, true);
  const made = await source.moderate(22, 'published');
  assert.equal(port.doc[EVENTS_TABLE].rows.find(r => r.id === 22).Status, 'Publié');
  assert.deepEqual(made.redo[3].Status, 'Publié');
  await assert.rejects(source.moderate(11, 'published'), /moderation\.none/, '« Formations » n\'est pas modéré');
});

test('les droits par agenda : chaque vue reçoit les siens, et perd les attributs réservés à l\'administration de son agenda', () => {
  const view = (id, settings = {}) => ({ agenda: { id, name: `A${id}`, settings, admins: id === 2 ? 'hidden' : null }, attributes: [{ id: 'Public' }, { id: 'Secret' }], fields: [{ id: 'Note' }] });
  const raw = { scope: { id: 1, ids: [1, 2] }, agenda: { settings: {} }, attributes: [], fields: [], views: new Map([[1, view(1)], [2, view(2, { visibility: { Secret: 'admins' } })]]) };
  const asked = [];
  const out = withRights(raw, { role: 'admin', source: 'owner' }, (id, cell) => { asked.push([id, cell]); return { role: 'visitor', source: 'gfs' }; });
  assert.deepEqual(asked, [[2, 'hidden']], 'l\'agenda ouvert garde les droits suivis ; les autres se calculent avec leur cellule Admins');
  assert.equal(out.views.get(1).rights.role, 'admin');
  assert.equal(out.views.get(2).rights.role, 'visitor');
  assert.deepEqual(out.views.get(2).attributes.map(c => c.id), ['Public'], '« Secret » réservé à l\'administration de « A2 »');
  assert.deepEqual(out.views.get(1).attributes.map(c => c.id), ['Public', 'Secret']);
  assert.equal(withRights({ attributes: [], fields: [] }, null).views, undefined, 'hors agenda : rien de plus');
});

test('le volet reçoit les agendas du document de l\'agenda ouvert, rangés par origine ; rien hors agenda', async () => {
  const { source, state } = await opened(2);
  await source.showAgenda(3, true);
  const listed = documentAgendasOf(state, { partage: true, fichiers: [{ id: '2', type: 'agenda', origine: 'moi' }, { id: '3', type: 'agenda', origine: 'partage' }, { id: '1', type: 'agenda', origine: 'espace', espace: 'RH' }] });
  assert.deepEqual(listed.groups.map(g => [g.key, g.agendas.map(a => a.name)]), [['mine', ['Communication']], ['shared', ['Archives']], ['space:RH', ['Formations']]]);
  assert.deepEqual(listed.shown, [2, 3]);
  assert.equal(listed.open, 2);
  assert.equal(documentAgendasOf({ status: 'ready', scope: null }, null), null);
  assert.equal(documentAgendasOf({ status: 'setup', scope: { id: 1 } }, null), null);
});

test('les droits sur un autre agenda viennent de ce que GFS a dit et de sa cellule Admins, sans nouvelle demande', async () => {
  const GfsLink = { hosted: true, context: () => ({ role: { proprietaire: false } }), origins: async () => ({ partage: true, fichiers: [{ id: '1', type: 'agenda', origine: 'moi', droit: 'admin' }, { id: '2', type: 'agenda', origine: 'partage', droit: 'lecture' }] }) };
  const host = createRightsHost({ GfsLink, doc: null });
  await host.follow(1);
  assert.equal(host.current().role, 'admin');
  assert.deepEqual(host.forAgenda(2), { role: 'visitor', source: 'gfs' });
  assert.deepEqual(host.forAgenda(1), host.current());
  assert.deepEqual(host.forAgenda(3), { role: null, source: 'gfs' }, 'un agenda que GFS ne dit pas : rien de sûr');
  assert.equal(host.origins().partage, true);
  const alone = createRightsHost({ GfsLink: { hosted: false, context: () => null }, ownerProof: async () => false, doc: null });
  await alone.follow(1);
  assert.deepEqual(alone.forAgenda(2, 'listed'), { role: 'admin', source: 'groups' }, 'seule : les groupes cochés de cet agenda');
  assert.deepEqual(alone.forAgenda(2, null), { role: 'contributor', source: 'owner' });
});

test('créer : la bulle propose les agendas affichés où l\'on peut écrire, le dernier choisi d\'abord ; ses champs suivent l\'agenda choisi', async () => {
  const { source, state } = await opened(1);
  await source.showAgenda(2, true);
  await source.showAgenda(3, true);
  const rights = new Map([[1, { role: 'admin', source: 'gfs' }], [2, { role: 'contributor', source: 'gfs' }], [3, { role: 'visitor', source: 'gfs' }]]);
  let view = withRights(state, rights.get(1), id => rights.get(id));
  view = { ...view, abilities: { add: true, move: true } };
  assert.deepEqual(creationAgendas(view), [{ id: 1, name: 'Formations' }, { id: 2, name: 'Communication' }], '« Archives » se lit seulement');
  assert.equal(creationAgenda(view, null), 1, 'sans choix : l\'agenda ouvert');
  assert.equal(creationAgenda(view, 2), 2, 'le dernier choisi');
  assert.equal(creationAgenda(view, 3), 1, 'un agenda qu\'on lit seulement ne revient pas');
  const lead = { ...view, views: new Map([...view.views].map(([id, v]) => [id, id === 1 ? { ...v, rights: { role: 'visitor', source: 'gfs' } } : v])) };
  assert.equal(creationAgenda(lead, null), 2, 'l\'agenda ouvert en lecture : le premier qui accepte');
  assert.equal(creationAgenda({ status: 'ready', scope: null }, 2), null, 'hors agenda');

  const adapter = gristShellAdapter({ getState: () => view, source: { create: async demand => ({ id: 99, undo: ['RemoveRecord', EVENTS_TABLE, 99], redo: ['AddRecord', EVENTS_TABLE, 99, {}], demand }), replay: async () => {}, me: () => null },
    side: { panel: { query: '' } }, select: () => {}, t: key => key, today: () => '2026-12-04', agendaColor: id => (id === 2 ? '#22c55e' : null) });
  const info = adapter.creationInfo();
  assert.equal(info.agendaId, 1);
  assert.equal(info.agenda, 'Formations');
  assert.deepEqual(info.agendas, [{ id: 1, name: 'Formations', color: null, refused: null }, { id: 2, name: 'Communication', color: '#22c55e', refused: null },
    { id: 3, name: 'Archives', color: null, refused: 'rights.readOnly' }], 'un agenda qu\'on lit seulement reste, grisé avec sa raison (charte : grisé, jamais masqué)');
  assert.deepEqual(info.fields.map(f => f.colId), ['Category', 'Public'], 'le type, puis les attributs de « Formations »');
  const other = info.infoFor(2);
  assert.equal(other.agenda, 'Communication');
  assert.deepEqual(other.fields.map(f => f.colId), ['Category', 'Canal'], 'les champs de « Communication », jamais son statut');
  assert.equal(other.agendaId, 2);
  const made = await adapter.create({ titre: 'x', debut: '2026-12-15', agenda: 2 });
  assert.equal(made.agenda, 'Communication', 'l\'avis dit l\'agenda choisi');
  assert.deepEqual(made.moderation, { shown: true, steps: 1 }, 'et son circuit');
  assert.equal(adapter.creationInfo().agendaId, 2, 'le dernier choisi revient');
  assert.equal(adapter.creationAgenda(), 2);
  assert.equal(adapter.readOnly(), null);
});

test('la fiche et les refus suivent l\'agenda de l\'événement : son nom en tête, ses attributs, la lecture seule d\'un agenda qu\'on lit seulement', async () => {
  const { source, state } = await opened(1);
  await source.showAgenda(2, true);
  const rights = new Map([[1, { role: 'admin', source: 'gfs' }], [2, { role: 'visitor', source: 'gfs' }]]);
  const view = { ...withRights(state, rights.get(1), id => rights.get(id)), abilities: { add: true, move: true } };
  const adapter = gristShellAdapter({ getState: () => view, source: {}, side: { panel: { query: '' } }, select: () => {}, t: key => key, today: () => '2026-12-04' });
  const post = adapter.detailsOf(21);
  assert.equal(post.agenda, 'Communication');
  const atelier = adapter.detailsOf(11);
  assert.equal(atelier.agenda, 'Formations');
  const line21 = adapter.lineOf(21);
  const line11 = adapter.lineOf(11);
  assert.equal(line21.agenda, 2);
  assert.equal(adapter.moveRefusal(line21), 'rights.readOnly');
  assert.equal(adapter.tagRefusal(line21), 'rights.readOnly');
  assert.equal(adapter.trashRefusal(line21), 'rights.readOnly');
  assert.equal(adapter.moveRefusal(line11), null);
  assert.equal(adapter.tagRefusal(line11), null);
  assert.deepEqual(adapter.creationInfo().agendas.map(a => [a.id, a.refused]), [[1, null], [2, 'rights.readOnly']], 'un agenda qu\'on lit seulement est grisé dans la bulle, avec sa raison');
  assert.equal(adapter.creationInfo().agendaId, 1, 'on ne crée pas dans un agenda qu\'on lit seulement');
});

test('les couleurs : une par agenda du document (« agenda:<numéro> »), celle d\'avant de l\'agenda ouvert reprise, une teinte par défaut quand plusieurs sont affichés', () => {
  assert.equal(agendaKey(4), 'agenda:4');
  assert.deepEqual(cleanColors({ 'agenda:4': '#ABCDEF', 'agenda:x': '#111111', 'agenda:0': '#111111', 'agenda:': '#111111', 'table:T': '#000000' }), { 'agenda:4': '#abcdef', 'table:T': '#000000' });
  assert.equal(defaultAgendaColor(1), defaultAgendaColor(11), 'la même teinte d\'une séance à l\'autre');
  assert.notEqual(defaultAgendaColor(1), defaultAgendaColor(2));
  assert.ok(COLOR_ROWS[2].includes(defaultAgendaColor(7)), 'une teinte vive de la palette du kit, jamais une couleur écrite ici');
  const agendas = [{ id: 1, open: true }, { id: 2 }, { id: 3 }];
  assert.deepEqual(agendaColors({ 'table:Calendrier_Events': '#123456', 'agenda:3': '#654321' }, { table: 'Calendrier_Events', agendas, several: false }), { 'agenda:1': '#123456', 'agenda:3': '#654321' },
    'seul : pas de teinte par défaut (comme avant) ; la couleur d\'avant de l\'agenda ouvert reste la sienne');
  assert.deepEqual(agendaColors({}, { table: 'Calendrier_Events', agendas, several: true }), { 'agenda:1': defaultAgendaColor(1), 'agenda:2': defaultAgendaColor(2), 'agenda:3': defaultAgendaColor(3) });
  assert.equal(keyOfLine({ id: 21, agenda: 2 }, { table: 'Calendrier_Events' }), 'agenda:2');
  assert.equal(keyOfLine({ id: 5 }, { table: 'Calendrier_Events' }), tableKey('Calendrier_Events'));
  assert.equal(keyOfLine({ id: 'T:1', source: 'T', agenda: 2 }, { table: 'E' }), 'table:T', 'une ligne superposée garde sa table');
  const tint = { fond: '#eee', texte: '#111' };
  const painted = paintLines([{ id: 21, agenda: 2 }, { id: 22, agenda: 2, couleur: { fond: '#f00', texte: '#000' } }], { tints: new Map([['agenda:2', tint]]), keyOf: line => keyOfLine(line, { table: 'E' }) });
  assert.deepEqual(painted.map(line => line.couleur), [tint, { fond: '#f00', texte: '#000' }], 'un événement qui a sa couleur la garde');
});

test('le volet : une case par agenda du document, rangée dans son groupe, cochée s\'il est affiché, puis les tables superposées et les liens', () => {
  const groups = [{ key: 'mine', space: null, agendas: [{ id: 1, name: 'Formations' }] }, { key: 'shared', space: null, agendas: [{ id: 2, name: 'Communication' }, { id: 3, name: 'Archives' }] }];
  const list = agendaList({ table: 'Calendrier_Events', label: 'Formations', colors: { 'agenda:3': '#654321' }, overlays: [{ tableId: 'Taches', lines: [] }], agendas: { groups, shown: [1, 2], open: 1 } });
  assert.deepEqual(list.map(a => [a.kind, a.key, a.name, a.shown, a.open ?? null, a.group?.key ?? null]), [
    ['agenda', 'agenda:1', 'Formations', true, true, 'mine'], ['agenda', 'agenda:2', 'Communication', true, false, 'shared'], ['agenda', 'agenda:3', 'Archives', false, false, 'shared'],
    ['table', 'table:Taches', 'Taches', true, null, null]]);
  assert.deepEqual(list.slice(0, 3).map(a => a.color), [defaultAgendaColor(1), defaultAgendaColor(2), '#654321']);
  const hidden = agendaList({ table: 'Calendrier_Events', label: 'Formations', hidden: ['agenda:1', 'agenda:3'], agendas: { groups, shown: [1, 2, 3], open: 1 } });
  assert.deepEqual(hidden.filter(entry => entry.kind === 'agenda').map(entry => [entry.id, entry.shown]), [[1, false], [2, true], [3, false]],
    'coché : affiché, et ses événements pas cachés par sa case (l\'agenda ouvert, ou un agenda caché quand il était ouvert)');
  const before = agendaList({ table: 'Calendrier_Events', label: 'Formations' });
  assert.deepEqual(before.map(a => a.kind), ['main'], 'hors agenda : la table lue, comme avant');
});

test('une lecture de plusieurs agendas ne relit chaque table visée qu\'une fois', async () => {
  const port = { calls: 0, async fetchTable(id) { port.calls += 1; return { id: [1], Name: [id] }; } };
  const cached = cachedPort(port);
  await Promise.all([cached.fetchTable('Lieux'), cached.fetchTable('Lieux'), cached.fetchTable('Personnes')]);
  assert.equal(port.calls, 2);
});
