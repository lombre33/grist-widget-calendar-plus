// Le profil d'interface (« Simplifier l'affichage », décisions d'Antoine du 03/12/2026 : un profil par page, « Pour tous » puis « Pour moi », un profil « agenda d'événements »
// et des cases) : profile.js (pur), apply.js (l'attribut du cadre), la source (le réglage `cal_ui` sur un port d'essai) et la coquille (création, fiche, vue).
// Ce que Grist garde du réglage se mesure dans le labo (test/grist/essais-ui.cjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ELEMENTS, EVENTS_PROFILE, GROUPS, MINE_KEY, OPTION_UI, allowedView, cleanHidden, combined, pageProblem, readMine, sameList, toggled, viewKey, writeMine } from '../app/ui/profile.js';
import { createUiProfile } from '../app/ui/apply.js';
import { createSource, OPTION_MAPPING, OPTION_TABLE } from '../app/grist/source.js';
import { applyUi, cardGestures, cardTools } from '../app/shell.js';
import { TEXTS } from '../app/texts.js';

const KEYS = ELEMENTS.map(e => e.key);
const VIEWS = KEYS.filter(k => k.startsWith('view-'));
const memory = (initial = {}) => {
  const data = { ...initial };
  return { data, get: key => data[key] ?? null, set: (key, value) => { data[key] = value; } };
};

test('profile : les clés et les textes ; chaque élément a son libellé en français et en anglais, chaque groupe aussi', () => {
  assert.equal(OPTION_UI, 'cal_ui');
  assert.equal(MINE_KEY, 'cal_ui_me');
  assert.equal(new Set(KEYS).size, KEYS.length, 'aucun doublon');
  for (const key of [...KEYS.map(k => `ui.el.${k}`), ...GROUPS.map(g => `ui.group.${g}`), 'menu.simplify', 'menu.simplifySub', 'done.ui']) {
    assert.ok(TEXTS[key]?.fr && TEXTS[key]?.en, key);
  }
  for (const element of ELEMENTS) assert.ok(GROUPS.includes(element.group), element.key);
  assert.deepEqual(cleanHidden(EVENTS_PROFILE), [...EVENTS_PROFILE].sort((a, b) => KEYS.indexOf(a) - KEYS.indexOf(b)), 'le profil n\'a que des clés connues');
  assert.ok(!EVENTS_PROFILE.includes('view-mois') && !EVENTS_PROFILE.includes('view-liste'), 'le profil garde le Mois et la Liste');
});

test('cleanHidden : clés connues seulement, sans doublon, dans l\'ordre de la fenêtre ; toutes les vues masquées retombent visibles', () => {
  assert.deepEqual(cleanHidden(['recap', 'inconnu', 'search', 'recap', 3, null]), ['search', 'recap']);
  for (const raw of [null, undefined, 'search', { search: true }, 12]) assert.deepEqual(cleanHidden(raw), [], String(raw));
  assert.deepEqual(cleanHidden([...VIEWS, 'search']), ['search']);
  assert.deepEqual(cleanHidden(VIEWS.slice(1)), VIEWS.slice(1), 'une vue reste : la liste tient');
});

test('toggled : masque puis remontre ; la dernière vue visible ne se masque pas ; une clé inconnue ne change rien', () => {
  assert.deepEqual(toggled([], 'search'), ['search']);
  assert.deepEqual(toggled(['search', 'recap'], 'search'), ['recap']);
  assert.deepEqual(toggled(VIEWS.slice(1), VIEWS[0]), VIEWS.slice(1), 'la dernière vue reste');
  assert.deepEqual(toggled(['search'], 'nimporte'), ['search']);
  assert.ok(sameList(['recap', 'search'], ['search', 'recap']));
  assert.ok(!sameList(['recap'], []));
});

test('combined : « Pour tous » puis « Pour moi » ; si les deux ensemble masquent toutes les vues, celles de « Pour moi » tombent', () => {
  assert.deepEqual([...combined(['search'], ['recap'])].sort(), ['recap', 'search']);
  const forAll = VIEWS.slice(0, 3);
  const mine = [...VIEWS.slice(3), 'recap'];
  assert.deepEqual([...combined(forAll, mine)].sort(), [...forAll, 'recap'].sort());
});

test('allowedView : une vue masquée laisse la place à la première vue dessinée que le profil laisse ; sinon rien ne change', () => {
  const hidden = new Set(['view-jour', 'view-semaine']);
  assert.equal(viewKey('mois'), 'view-mois');
  assert.equal(allowedView('jour', ['jour', 'semaine', 'mois', 'liste'], hidden), 'mois');
  assert.equal(allowedView('mois', ['jour', 'semaine', 'mois'], hidden), null);
  assert.equal(allowedView('jour', ['jour', 'semaine'], hidden), null, 'aucune vue permise que le module dessine : on ne bouge pas');
  assert.equal(allowedView(undefined, ['mois'], hidden), null);
});

test('pageProblem : « Pour tous » grisé avec la bonne raison ; en accès « Lire la table » (labo), elle demande l\'accès complet', () => {
  assert.equal(pageProblem('ready'), null);
  assert.equal(pageProblem('access'), 'status.access');
  for (const status of ['setup', 'loading', undefined]) assert.equal(pageProblem(status), 'menu.notReady', String(status));
});

test('« Pour moi » : par table, dans le navigateur ; une valeur abîmée ou un navigateur qui refuse rend une liste vide', () => {
  const storage = memory();
  writeMine(storage, 'Evenements', ['recap', 'x']);
  writeMine(storage, 'Taches', ['search']);
  assert.deepEqual(readMine(storage, 'Evenements'), ['recap']);
  assert.deepEqual(readMine(storage, 'Taches'), ['search']);
  assert.deepEqual(readMine(storage, 'Autre'), []);
  writeMine(storage, 'Taches', []);
  assert.deepEqual(JSON.parse(storage.data[MINE_KEY]), { Evenements: ['recap'] }, 'une liste vide s\'efface');
  writeMine(storage, null, ['undo']);
  assert.deepEqual(readMine(storage, null), ['undo'], 'sans table (démonstration) : « demo »');
  assert.deepEqual(readMine(memory({ [MINE_KEY]: 'pas du json' }), 'Evenements'), []);
  const refusing = { get: () => { throw new Error('refusé'); }, set: () => { throw new Error('refusé'); } };
  assert.deepEqual(readMine(refusing, 'Evenements'), []);
  assert.doesNotThrow(() => writeMine(refusing, 'Evenements', ['search']));
});

test('createUiProfile : l\'attribut data-hide du cadre suit « Pour tous » et « Pour moi » ; un changement prévient, un réglage identique non', () => {
  const root = { dataset: {} };
  const storage = memory({ [MINE_KEY]: JSON.stringify({ Evenements: ['recap'] }) });
  const ui = createUiProfile({ root, storage });
  const calls = [];
  ui.onChange(hidden => calls.push([...hidden]));
  assert.equal(root.dataset.hide, undefined);
  ui.setScope('Evenements');
  assert.equal(root.dataset.hide, 'recap');
  ui.setPage(['search']);
  assert.equal(root.dataset.hide, 'search recap');
  assert.ok(ui.has('search') && ui.has('recap') && !ui.has('undo'));
  ui.setPage(['search']);
  assert.equal(calls.length, 2, 'le même réglage relu ne prévient pas');
  ui.setMine([]);
  assert.equal(root.dataset.hide, 'search');
  assert.equal(JSON.parse(storage.data[MINE_KEY]).Evenements, undefined, '« Pour moi » gardé dans le navigateur');
  ui.setPage([]);
  assert.equal(root.dataset.hide, undefined);
  assert.deepEqual([ui.page(), ui.mine()], [[], []]);
});

// La source sur un port d'essai au format mesuré (comme test/superposition.test.mjs).
const META = {
  tables: { id: [1], tableId: ['Evenements'], summarySourceTable: [0] },
  columns: { id: [10, 11], parentId: [1, 1], colId: ['Titre', 'Debut'], label: ['Titre', 'Début'], type: ['Text', 'Date'], isFormula: [false, false], formula: ['', ''], widgetOptions: ['', ''],
    visibleCol: [0, 0], parentPos: [1, 2] },
};
function fakePort(options) {
  const port = {
    applied: [], saved: [],
    async metadata() { return META; },
    async sectionTable() { return 'Evenements'; },
    async fetchTable() { return { id: [1], Titre: ['Atelier'], Debut: [Date.UTC(2026, 11, 2) / 1000] }; },
    async apply(actions) { port.applied.push(...actions); return [1]; },
    onOptions(fn) { queueMicrotask(() => fn(options)); },
    async saveOptions(next) { port.saved.push(next); return true; },
    subscribe() {},
    watchOtherTable() {},
  };
  return port;
}
const READY = { [OPTION_TABLE]: 'Evenements', [OPTION_MAPPING]: { title: 'Titre', start: 'Debut' } };
const start = async port => { const source = createSource(port, { wait: () => Promise.resolve() }); await source.start(); return source; };

test('source.ui : lit le réglage cal_ui de la vue, nettoyé ; rien enregistré → rien de masqué', async () => {
  assert.deepEqual((await start(fakePort(READY))).ui(), []);
  assert.deepEqual((await start(fakePort({ ...READY, [OPTION_UI]: ['recap', 'zzz', 'search'] }))).ui(), ['search', 'recap']);
});

test('source.setUi : un geste écrit le seul réglage cal_ui (les autres gardés), rend Annuler et Rétablir ; rien ne s\'écrit dans les tables ; refusé source pas prête', async () => {
  const port = fakePort(READY);
  const source = await start(port);
  const steps = await source.setUi(['recap', 'search']);
  assert.deepEqual(port.saved.at(-1)[OPTION_UI], ['search', 'recap']);
  assert.equal(port.saved.at(-1)[OPTION_TABLE], 'Evenements', 'les autres réglages de la vue restent');
  assert.deepEqual(source.ui(), ['search', 'recap']);
  assert.equal(await source.setUi(['search', 'recap']), null, 'rien ne change : rien n\'est écrit');
  await steps.undo();
  assert.deepEqual(port.saved.at(-1)[OPTION_UI], []);
  await steps.redo();
  assert.deepEqual(source.ui(), ['search', 'recap']);
  assert.deepEqual(port.applied, []);
  const notReady = createSource(fakePort({}), { wait: () => Promise.resolve() });
  await assert.rejects(() => notReady.setUi(['search']));
});

// La coquille : la fiche sans les outils masqués ; le profil change → la recherche, le passé et les cases tombent.
const ctxWith = hidden => ({
  t: key => key, ui: { has: key => hidden.includes(key), hidden: () => new Set(hidden) },
  adapter: { showInGrist: () => {}, showRefusal: () => null, personRefusal: () => null, moveRefusal: () => null, today: () => '2026-12-03', taskRefusal: () => null },
  I18n: { language: 'fr' },
});

test('cardTools et cardGestures : l\'annuaire et « Reporter » disparaissent de la fiche quand le profil les masque', () => {
  const line = { id: 1, titre: 'Atelier', debut: '2026-12-02' };
  const shown = cardTools(ctxWith([]), line);
  assert.ok(shown.person);
  assert.ok(cardGestures(ctxWith([]), line, { notes: null }).postpone);
  const hidden = cardTools(ctxWith(['person']), line);
  assert.equal(hidden.person, null);
  assert.equal(cardGestures(ctxWith(['postpone']), line, { notes: null }).postpone, null);
});

test('applyUi : masquer la recherche la vide, masquer « passé » relâche le filtre, masquer les rubriques décoche leurs cases', () => {
  const said = [];
  const ctx = {
    ...ctxWith(['search', 'past', 'rubrics']), calendar: null, bar: null, state: null,
    adapter: { query: () => 'atelier', setQuery: text => said.push(['query', text]) },
    side: { panel: { filters: { upcoming: true }, setUpcoming: on => said.push(['past', on]), clearPicked: () => said.push(['picked']) } },
  };
  applyUi(ctx);
  assert.deepEqual(said, [['query', ''], ['past', false], ['picked']]);
  said.length = 0;
  applyUi({ ...ctx, ui: { has: () => false, hidden: () => new Set() } });
  assert.deepEqual(said, [], 'rien de masqué : rien ne change');
});

// Retour du porteur du 04/12/2026 : « Gérer les attributs semble avoir disparu ». Le profil « agenda d'événements » du modèle PUI masquait « Ajouter un attribut » : l'admin ne
// pouvait plus changer les attributs de son agenda. Ces outils ne se masquent plus ; un agenda déjà créé (Settings.ui qui les nomme) les retrouve.
test('« Colonnes et attributs » et « Ajouter un attribut » ne se masquent jamais, même par un profil enregistré avant le 04/12', () => {
  assert.ok(!EVENTS_PROFILE.includes('addAttribute') && !EVENTS_PROFILE.includes('columns'));
  assert.ok(!ELEMENTS.some(e => ['addAttribute', 'columns'].includes(e.key)), 'absents de « Simplifier l\'affichage »');
  assert.deepEqual(cleanHidden(['agendas', 'addAttribute', 'columns', 'recap']), ['recap']);
});

// Recette du 04/12 (point 34) : le modèle PUI masquait la rubrique « Agendas », et avec elle « Ajouter un agenda » et « Fermer l'agenda » : introuvables. Tranché le 04/12 :
// la rubrique se montre ; un agenda PUI déjà créé (Settings.ui qui la nomme) la retrouve.
test('la rubrique « Agendas » ne se masque plus, ni par le profil des événements ni par un profil enregistré', () => {
  assert.ok(!EVENTS_PROFILE.includes('agendas'));
  assert.ok(!ELEMENTS.some(e => e.key === 'agendas'), 'absente de « Simplifier l\'affichage »');
  assert.deepEqual(cleanHidden(['mode', 'agendas', 'person']), ['mode', 'person']);
});

test('recette du 04/12 : « Simplifier l\'affichage » ne propose plus « Superposer » ni « Afficher dans Grist », dont la case ne changeait rien ; une liste enregistrée qui les nomme est lue sans eux', () => {
  assert.ok(!ELEMENTS.some(e => ['overlay', 'showInGrist'].includes(e.key)));
  assert.ok(!EVENTS_PROFILE.includes('overlay'));
  assert.deepEqual(cleanHidden(['overlay', 'showInGrist', 'postpone']), ['postpone']);
});

test('scoped : une fenêtre ne change que ses éléments, les autres restent', async () => {
  const { scoped } = await import('../app/ui/profile.js');
  assert.deepEqual(scoped(['search', 'repeat'], ['repeat', 'times'], ['times']), ['search', 'times']);
  assert.deepEqual(scoped(['search', 'repeat'], ['repeat', 'times'], []), ['search']);
  assert.deepEqual(scoped(['search'], ['repeat'], ['search', 'repeat']), ['search', 'repeat'], 'un élément hors de ses endroits ne vient pas de `next`');
  assert.deepEqual(scoped(['search'], ['repeat'], ['postpone']), ['search'], 'ni un élément hors de ses endroits qui y entrerait');
});
