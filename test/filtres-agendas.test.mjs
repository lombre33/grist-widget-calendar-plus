// Lot 3 des agendas multiples (conception du 04/12/2026, section 4) : les filtres du volet quand plusieurs agendas sont affichés (« Commun », puis une rubrique par agenda),
// « À modérer » sur tous les agendas affichés, et les cases d'agendas gardées par personne (dans GFS, jamais dans le navigateur ; décision du 04/12 : elles reviennent avec
// l'agenda). Ce que Grist en fait se mesure dans un vrai Grist (test/grist/essai-agendas-affiches.cjs) et dans le labo de GFS (test/gfs/run-calendrier-affiches.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { AGENDAS_TABLE, EVENTS_TABLE } from '../app/grist/agenda-files.js';
import { perAgenda, rubricsOf, stateFor } from '../app/grist/agenda-views.js';
import { filterLayout, layoutColumns, layoutLabels } from '../app/grist/filter-layout.js';
import { SHOWN_KEY, SHOWN_MAX, createShownStore, parseShown } from '../app/grist/shown-store.js';
import { createSource } from '../app/grist/source.js';
import { shownStoreOf, sideDataOf } from '../app/grist-host.js';
import { matchesPicks, parkColumns } from '../app/side/filters.js';
import { moderationInfo } from '../app/moderation/moderation-host.js';
import { TEXTS } from '../app/texts.js';
import { MODERATION_TEXTS } from '../app/moderation/moderation-texts.js';

// Un document de Grist en mémoire (même gabarit que test/agendas-affiches.test.mjs).
function fakeDoc(initial = {}) {
  const doc = structuredClone(initial);
  let nextRef = 100;
  for (const t of Object.values(doc)) t.columns = t.columns.map(c => ({ ref: nextRef++, ...c }));
  const port = {
    applied: [], options: null, doc,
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
      if (!doc[id]) throw new Error(`KeyError ${id}`);
      const names = ['id', ...doc[id].columns.map(c => c.id)];
      return Object.fromEntries(names.map(n => [n, doc[id].rows.map(r => r[n] ?? null)]));
    },
    async apply(actions) { port.applied.push(...actions); return actions.map(() => null); },
    onOptions(fn) { queueMicrotask(() => fn(port.options ?? {})); },
    async saveOptions(next) { port.options = next; },
    subscribe() {},
    watchOtherTable() {},
  };
  return port;
}

const choices = list => JSON.stringify({ choices: list });
const at = (day, hour) => Date.UTC(2026, 11, day, hour) / 1000;
const ONE_STEP = { column: 'Status', proposed: 'Proposé', published: 'Publié', refused: 'Refusé' };
const TWO_STEPS = { ...ONE_STEP, validated: 'Validé' };
// « Formations » (Public + Salle, circuit en deux étapes), « Communication » (Canal + Salle, une étape), « Presse » (Canal seul), « Archives » (sans réglages).
const DOC = {
  [AGENDAS_TABLE]: { columns: [{ id: 'Name', type: 'Text' }, { id: 'Kind', type: 'Text' }, { id: 'Settings', type: 'Text' }],
    rows: [
      { id: 1, Name: 'Formations', Kind: 'agenda', Settings: JSON.stringify({ fields: ['Public', 'Salle'], moderation: TWO_STEPS }) },
      { id: 2, Name: 'Communication', Kind: 'agenda', Settings: JSON.stringify({ fields: ['Canal', 'Salle'], moderation: ONE_STEP }) },
      { id: 3, Name: 'Presse', Kind: 'agenda', Settings: JSON.stringify({ fields: ['Canal'] }) },
      { id: 4, Name: 'Archives', Kind: 'agenda', Settings: '' },
    ] },
  [EVENTS_TABLE]: {
    columns: [{ id: 'Agenda', type: `Ref:${AGENDAS_TABLE}` }, { id: 'Title', type: 'Text' }, { id: 'Start', type: 'DateTime:UTC' }, { id: 'End', type: 'DateTime:UTC' },
      { id: 'Category', type: 'Choice', widgetOptions: choices([]) }, { id: 'Public', type: 'Choice', widgetOptions: choices(['Élèves', 'Profs']) },
      { id: 'Salle', type: 'Choice', widgetOptions: choices(['Grande', 'Petite']) }, { id: 'Canal', type: 'Choice', widgetOptions: choices(['LinkedIn', 'Site']) },
      { id: 'Status', type: 'Choice', widgetOptions: choices(['Proposé', 'Validé', 'Publié', 'Refusé']) }],
    rows: [
      { id: 11, Agenda: 1, Title: 'Atelier', Start: at(10, 9), End: at(10, 10), Public: 'Élèves', Salle: 'Grande', Status: 'Proposé' },
      { id: 12, Agenda: 1, Title: 'Conseil', Start: at(11, 9), End: at(11, 10), Public: 'Profs', Salle: 'Petite', Status: 'Publié' },
      { id: 21, Agenda: 2, Title: 'Post', Start: at(10, 14), End: at(10, 15), Canal: 'LinkedIn', Salle: 'Grande', Status: 'Proposé' },
      { id: 22, Agenda: 2, Title: 'Article', Start: at(9, 14), End: at(9, 15), Canal: 'Site', Salle: 'Petite', Status: 'Proposé' },
      { id: 31, Agenda: 3, Title: 'Communiqué', Start: at(12, 9), End: at(12, 10), Canal: 'Site' },
      { id: 41, Agenda: 4, Title: 'Vieux', Start: at(1, 9), End: at(1, 10) },
    ] },
};

async function opened(id = 1, options = {}) {
  const port = fakeDoc(DOC);
  const source = createSource(port, { wait: () => Promise.resolve(), language: () => 'fr', ...options });
  await source.openAgenda(id);
  await source.start();
  return { port, source, state: source.state };
}
const ids = list => list.map(item => item.id).sort((a, b) => a - b);

test('le plan des filtres : un seul agenda affiché, rien (les rubriques d\'avant) ; plusieurs, « Commun » pour la colonne que deux agendas filtrent, le reste par agenda', async () => {
  const { source, state } = await opened(1);
  assert.equal(filterLayout(state), null, 'un seul agenda : pas de plan');
  assert.equal(filterLayout(null), null);
  assert.equal(filterLayout({ status: 'ready' }), null, 'hors agenda');
  await source.showAgenda(2, true);
  const layout = filterLayout(state);
  assert.deepEqual(layout.common.map(entry => [entry.column.id, entry.agendas]), [['Salle', [1, 2]]], '« Salle » est filtrée par « Formations » et « Communication »');
  assert.deepEqual(ids(layout.common[0].rows), [11, 12, 21, 22], 'ses valeurs viennent des événements des deux agendas');
  assert.deepEqual(layout.agendas.map(a => [a.id, a.name, a.columns.map(c => c.id)]), [[1, 'Formations', ['Public']], [2, 'Communication', ['Canal']]],
    'chaque agenda garde ses propres attributs, sans ceux de « Commun »');
  assert.deepEqual(ids(layout.agendas[1].rows), [21, 22]);
  assert.ok(layout.agendas.every(a => a.labels instanceof Map));
});

test('le plan des filtres : une colonne de même nom filtrée par trois agendas est dans « Commun » une seule fois, avec les trois ; une colonne propre à un agenda n\'y va pas', async () => {
  const { source, state } = await opened(1);
  await source.showAgenda(2, true);
  await source.showAgenda(3, true);
  const layout = filterLayout(state);
  assert.deepEqual(layout.common.map(entry => [entry.column.id, entry.agendas]), [['Salle', [1, 2]], ['Canal', [2, 3]]], 'dans l\'ordre du volet « Agendas »');
  assert.deepEqual(layout.agendas.map(a => a.columns.map(c => c.id)), [['Public'], [], []]);
  assert.deepEqual(ids(layout.common[1].rows), [21, 22, 31]);
  assert.deepEqual(layoutColumns(layout).map(c => c.id), ['Salle', 'Canal', 'Public'], 'toutes les rubriques du plan, sans doublon');
  assert.deepEqual([...layoutLabels(layout).keys()], [...new Set(layout.agendas.flatMap(a => [...a.labels.keys()]))]);
});

test('le volet reçoit le plan quand plusieurs agendas sont affichés (avec la couleur de chaque agenda), jamais avec un seul', async () => {
  const { source, state } = await opened(1);
  assert.equal(sideDataOf(state, '2026-12-01').layout, null);
  assert.deepEqual(sideDataOf(state, '2026-12-01').attributes.map(c => c.id), ['Public', 'Salle']);
  await source.showAgenda(2, true);
  const data = sideDataOf(state, '2026-12-01', id => `couleur-${id}`);
  assert.deepEqual(data.layout.agendas.map(a => [a.id, a.color]), [[1, 'couleur-1'], [2, 'couleur-2']]);
  assert.deepEqual(data.attributes.map(c => c.id), ['Salle', 'Public', 'Canal'], 'les colonnes du plan : « Commun » d\'abord');
  assert.deepEqual(data.layout.common.map(entry => entry.column.id), ['Salle']);
  assert.equal(sideDataOf(state, '2026-12-01').layout.agendas[0].color, null, 'sans couleur donnée : aucune');
});

test('un filtre de « Commun » s\'applique à chaque agenda qui a l\'attribut ; un filtre d\'une rubrique d\'agenda, à cet agenda seul ; jamais un événement d\'un agenda sans l\'attribut ne tombe', async () => {
  const { source, state } = await opened(1);
  await source.showAgenda(2, true);
  await source.showAgenda(3, true);
  const keep = picked => ids(perAgenda(state, (own, rubrics) => own.lines.filter(line => matchesPicks(own.rows.find(r => r.id === line.id), picked, rubrics))));
  assert.deepEqual(keep({}), [11, 12, 21, 22, 31]);
  assert.deepEqual(keep({ Salle: ['Grande'] }), [11, 21, 31], '« Salle » filtre « Formations » et « Communication » ; « Presse » ne l\'a pas : son événement reste');
  assert.deepEqual(keep({ Public: ['Élèves'] }), [11, 21, 22, 31], '« Public » est propre à « Formations » : les autres agendas ne perdent rien');
  assert.deepEqual(keep({ Canal: ['Site'] }), [11, 12, 22, 31], '« Canal » est filtré par « Communication » et « Presse » ; « Formations » ne l\'a pas');
  assert.deepEqual(keep({ Salle: ['Grande'], Public: ['Profs'] }), [21, 31], 'les deux ensemble : « Formations » garde ce qui est en Grande et pour les Profs : rien');
});

test('rubricsOf : les rubriques d\'un agenda, d\'après sa présentation ou ses réglages', async () => {
  const { source, state } = await opened(1);
  await source.showAgenda(2, true);
  assert.deepEqual(rubricsOf(stateFor(state, 1)).map(c => c.id), ['Public', 'Salle']);
  assert.deepEqual(rubricsOf(stateFor(state, 2)).map(c => c.id), ['Canal', 'Salle']);
  assert.deepEqual(rubricsOf(null), []);
});

test('les cases d\'une rubrique qui quitte le volet (son agenda décoché) se mettent de côté et reviennent avec elle ; une case posée entre-temps l\'emporte', () => {
  const filters = { picked: { Public: ['Élèves'], Canal: ['Site'] }, query: 'x', upcoming: false };
  const away = parkColumns(filters, {}, ['Canal']);
  assert.deepEqual(away.filters.picked, { Canal: ['Site'] }, 'la case de « Public » n\'est plus au volet');
  assert.deepEqual(away.parked, { Public: ['Élèves'] }, '… elle est de côté');
  assert.equal(away.filters.query, 'x', 'la recherche ne bouge pas');
  const back = parkColumns(away.filters, away.parked, ['Canal', 'Public']);
  assert.deepEqual(back.filters.picked, { Canal: ['Site'], Public: ['Élèves'] }, 'l\'agenda revient avec ses cases');
  assert.deepEqual(back.parked, {});
  const newer = parkColumns({ ...away.filters, picked: { Canal: ['Site'], Public: ['Profs'] } }, away.parked, ['Canal', 'Public']);
  assert.deepEqual(newer.filters.picked.Public, ['Profs'], 'une case posée depuis l\'emporte sur celle de côté');
  assert.deepEqual(parkColumns(filters, null, ['Public', 'Canal']), { filters, parked: {} }, 'rien ne bouge quand tout est là');
  assert.deepEqual(filters.picked, { Public: ['Élèves'], Canal: ['Site'] }, 'l\'entrée n\'est pas modifiée');
});

test('les cases gardées : un texte illisible ne garde rien, les numéros faux tombent, l\'agenda ouvert est toujours compris', () => {
  assert.deepEqual([...parseShown('[[1,[2,3]],[4,[]]]')], [[1, [2, 3]], [4, []]]);
  for (const text of ['', 'pas du json', 'null', '{"1":[2]}', '3', undefined]) assert.equal(parseShown(text).size, 0, String(text));
  assert.deepEqual([...parseShown('[["x",[1]],[0,[1]],[-2,[1]],[1.5,[1]],[5,[0,-1,"a",2,2,1.5,null]],null,7]')], [[5, [2]]], 'agendas et numéros nets');
  const store = createShownStore({ read: () => '[[1,[2,3]]]' });
  assert.deepEqual([...store.get(1)], [1, 2, 3]);
  assert.equal(store.get(9), null, 'rien de gardé : l\'agenda s\'affiche seul');
  assert.equal(createShownStore().get(1), null);
});

test('les cases gardées : set écrit le JSON de tous les agendas, un agenda qui se règle passe en dernier, l\'agenda ouvert n\'est pas répété, au plus 50 agendas', () => {
  const written = [];
  const store = createShownStore({ read: () => '[[1,[2]]]', write: text => written.push(text) });
  store.set(3, new Set([3, 1, 1, 0, 'x']));
  assert.deepEqual(JSON.parse(written.at(-1)), [[1, [2]], [3, [1]]]);
  store.set(1, [4]);
  assert.deepEqual(JSON.parse(written.at(-1)), [[3, [1]], [1, [4]]], 'le dernier réglé passe en dernier');
  assert.deepEqual([...store.get(1)], [1, 4]);
  const big = createShownStore({ write: text => written.push(text) });
  for (let id = 1; id <= SHOWN_MAX + 5; id++) big.set(id, [id + 1000]);
  assert.equal(JSON.parse(written.at(-1)).length, SHOWN_MAX);
  assert.equal(big.get(1), null, 'les plus anciens tombent');
  assert.ok(big.get(SHOWN_MAX + 5));
  // Relu depuis GFS, l'ordre de réglage se garde : ce sont toujours les plus anciens qui tombent, pas les plus petits numéros.
  const again = createShownStore({ read: () => written.at(-1), write: text => written.push(text) });
  again.set(2, [9]);
  assert.equal(again.get(SHOWN_MAX + 5 - SHOWN_MAX + 1), null, 'le plus ancien des cinquante tombe (le 6)');
  assert.ok(again.get(7), 'le suivant reste');
  assert.ok(again.get(SHOWN_MAX + 5), 'le plus récent reste');
  assert.deepEqual([...again.get(2)], [2, 9], 'le numéro 2, petit mais récent, reste');
  assert.equal(SHOWN_KEY, 'cal_shown', 'clé préfixée cal_ (règle de GFS)');
  assert.match(SHOWN_KEY, /^[A-Za-z0-9_.:-]{1,64}$/, 'la clé que le stockage de GFS accepte');
  const mute = createShownStore();
  mute.set(1, [2]);
  assert.deepEqual([...mute.get(1)], [1, 2], 'sans stockage : la visite seulement');
});

test('dans GFS les cases vont dans le stockage par personne de GFS ; hors de GFS, jamais (ni le navigateur) : la visite seulement', () => {
  const calls = [];
  const gfs = (extra = {}) => ({ storageGet: key => { calls.push(['get', key]); return '[[1,[2]]]'; }, storageSet: (key, text) => calls.push(['set', key, text]), ...extra });
  const alone = shownStoreOf(gfs({ hosted: false, context: () => null }));
  alone.set(1, [2, 3]);
  assert.equal(alone.get(7), null);
  assert.deepEqual(calls, [], 'hors de GFS : aucun appel au stockage');
  const hosted = shownStoreOf(gfs({ hosted: true }));
  assert.deepEqual([...hosted.get(1)], [1, 2], 'dans GFS : ce que GFS a gardé');
  hosted.set(1, [3]);
  assert.deepEqual(calls.at(-1), ['set', 'cal_shown', '[[1,[3]]]']);
  const viaContext = shownStoreOf(gfs({ context: () => ({}) }));
  viaContext.set(5, [1]);
  assert.equal(calls.at(-1)[0], 'set', 'une réponse de contexte de GFS suffit');
  const refused = shownStoreOf({ hosted: true, storageGet: () => null, storageSet: () => { throw new Error('refusé'); } });
  assert.doesNotThrow(() => refused.set(1, [2]), 'GFS refuse : la visite seulement, sans erreur à l\'écran');
  assert.deepEqual([...refused.get(1)], [1, 2]);
});

test('les agendas cochés reviennent avec l\'agenda : rouvert, il retrouve ses cases ; un agenda jamais réglé s\'ouvre seul ; « en tête » les retient aussi', async () => {
  const memory = createShownStore();
  const { source, state } = await opened(1, { shown: memory });
  assert.deepEqual(state.scope.ids, [1], 'jamais réglé : seul');
  await source.showAgenda(2, true);
  await source.showAgenda(3, true);
  await source.openAgenda(4);
  assert.deepEqual(state.scope.ids, [4], 'un autre agenda s\'ouvre seul');
  await source.openAgenda(1);
  assert.deepEqual(state.scope.ids, [1, 2, 3], '« Formations » rouvert retrouve « Communication » et « Presse »');
  await source.showAgenda(3, false);
  await source.openAgenda(4);
  await source.openAgenda(1);
  assert.deepEqual(state.scope.ids, [1, 2], 'décoché, il ne revient plus');
  assert.equal(await source.leadAgenda(2), true);
  assert.equal(state.scope.id, 2);
  await source.openAgenda(4);
  await source.openAgenda(2);
  assert.deepEqual(state.scope.ids, [2, 1], 'mis en tête, « Communication » garde « Formations » avec lui, et la retrouve à sa réouverture');
});

test('les agendas cochés qu\'un agenda retrouve : un agenda retiré du document ou plus partagé ne revient pas, sans erreur', async () => {
  const memory = createShownStore({ read: () => '[[1,[2,99]]]' });
  const { state } = await opened(1, { shown: memory });
  assert.deepEqual(state.scope.ids, [1, 2], 'l\'agenda 99 n\'existe plus : il tombe');
});

test('« À modérer » : les événements en attente de tous les agendas modérés affichés, chacun avec son agenda, ses valeurs et son circuit', async () => {
  const { source, state } = await opened(1);
  const alone = moderationInfo(state);
  assert.equal(alone.several, undefined, 'un seul agenda : comme avant');
  assert.deepEqual(alone.items.map(item => item.id), [11]);
  assert.deepEqual(Object.keys(alone.circuit).sort(), ['busy', 'candidates', 'establishment', 'steps'], 'le circuit d\'avant, sans « agendas »');
  await source.showAgenda(2, true);
  await source.showAgenda(3, true);
  const info = moderationInfo(state);
  assert.equal(info.several, true);
  assert.deepEqual(info.names, ['Formations', 'Communication'], '« Presse » n\'est pas modéré');
  assert.deepEqual(info.items.map(item => [item.id, item.agendaId, item.agendaName]), [[22, 2, 'Communication'], [11, 1, 'Formations'], [21, 2, 'Communication']],
    'le plus proche d\'abord, tous agendas confondus');
  const byId = Object.fromEntries(info.items.map(item => [item.id, item]));
  assert.deepEqual(byId[11].values, { published: 'Publié', validated: 'Validé', refused: 'Refusé' });
  assert.equal(byId[11].twoSteps, true);
  assert.deepEqual(byId[21].values, { published: 'Publié', validated: '', refused: 'Refusé' });
  assert.equal(byId[21].twoSteps, false);
  assert.equal(byId[11].step, 'validate');
  assert.equal(byId[21].step, 'publish');
  assert.deepEqual(info.circuit.agendas, [{ id: 1, name: 'Formations' }, { id: 2, name: 'Communication' }]);
  assert.equal(info.circuit.agendaId, 1, 'le circuit montré est celui de l\'agenda ouvert');
  assert.equal(info.circuit.steps, 2);
  const other = moderationInfo(state, 2);
  assert.equal(other.circuit.agendaId, 2);
  assert.equal(other.circuit.steps, 1, 'le circuit d\'un autre agenda se choisit');
  assert.equal(moderationInfo(state, 3).circuit.agendaId, 1, 'un agenda sans modération : on garde l\'agenda ouvert');
});

test('« À modérer » : chaque événement se grise d\'après les droits de son agenda, pas ceux de l\'agenda ouvert', async () => {
  const { source, state } = await opened(1);
  await source.showAgenda(2, true);
  state.views.get(1).rights = { role: 'admin', source: 'gfs' };
  state.views.get(2).rights = { role: 'editor', source: 'gfs' };
  state.rights = state.views.get(1).rights;
  const info = moderationInfo(state);
  assert.equal(info.items.find(item => item.id === 11).refusal, null, 'administrateur de « Formations »');
  assert.equal(info.items.find(item => item.id === 21).refusal, 'rights.adminOnly', 'pas administrateur de « Communication » : grisé avec sa raison');
  assert.equal(info.refusal, null, 'le circuit montré est celui de l\'agenda ouvert');
  assert.equal(moderationInfo(state, 2).refusal, 'rights.adminOnly');
});

test('« À modérer » : sans agenda modéré affiché, comme avant (aucun événement, rien de plus)', async () => {
  const { source, state } = await opened(3);
  assert.equal(moderationInfo(state).items.length, 0);
  await source.showAgenda(4, true);
  const info = moderationInfo(state);
  assert.equal(info.several, undefined);
  assert.equal(info.items.length, 0);
});

test('les textes du lot 3 sont écrits en français et en anglais', () => {
  for (const key of ['side.common', 'side.removeShared']) assert.ok(TEXTS[key]?.fr && TEXTS[key]?.en, key);
  assert.equal(TEXTS['side.common'].fr, 'Commun');
  assert.equal(TEXTS['side.common'].en, 'Shared');
  for (const key of ['mod.introSeveral', 'mod.circuitAgenda', 'mod.circuitAgendaTip']) assert.ok(MODERATION_TEXTS[key]?.fr && MODERATION_TEXTS[key]?.en, key);
});
