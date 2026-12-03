// Les retours d'Antoine du 03/12/2026 : rubriques vides cachées, « Masquer ce qui est passé », l'avis « Enregistrer » de Grist après un réglage de la vue. Pur, sous Node.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BLANK, hasValue, valuesOf } from '../app/side/attributes.js';
import { record, replay } from '../app/shell.js';
import { createHistory } from '../app/history.js';
import { TEXTS } from '../app/texts.js';

const col = (id, type, extra = {}) => ({ id, label: id, type, isFormula: false, choices: [], target: null, visible: null, ...extra });
const CAT = col('Category', 'Choice', { choices: [{ value: 'Atelier', fill: '#eee' }, { value: 'Réunion' }, { value: 'Congé' }] });
const TAGS = col('Tags', 'ChoiceList', { choices: [{ value: 'A' }, { value: 'B' }] });
const FREE = col('Gratuit', 'Bool');
const ORG = col('Org', 'Ref:Orgs', { target: 'Orgs' });

test('rubrique vide : aucune ligne n\'a de valeur (vide, liste vide, référence 0, oui / non jamais coché) : pas de rubrique', () => {
  const rows = [{ id: 1, Category: null, Tags: ['L'], Gratuit: false, Org: 0 }, { id: 2, Category: '', Tags: null, Gratuit: null, Org: 0 }];
  for (const column of [CAT, TAGS, FREE, ORG]) assert.equal(hasValue(column, rows), false, column.id);
  assert.equal(hasValue(CAT, []), false, 'une table sans ligne');
  assert.equal(hasValue(CAT, undefined), false);
});

test('rubrique remplie : une seule valeur suffit, même hors de la liste des choix', () => {
  assert.equal(hasValue(CAT, [{ id: 1, Category: null }, { id: 2, Category: 'Atelier' }]), true);
  assert.equal(hasValue(CAT, [{ id: 1, Category: 'Hors liste' }]), true);
  assert.equal(hasValue(TAGS, [{ id: 1, Tags: ['L', 'B'] }]), true);
  assert.equal(hasValue(FREE, [{ id: 1, Gratuit: true }]), true);
  assert.equal(hasValue(ORG, [{ id: 1, Org: 4 }]), true);
});

test('cases : avec `keep`, seuls les choix portés par une ligne restent, dans l\'ordre de la colonne ; « Sans valeur » seulement à côté d\'une autre', () => {
  const rows = [{ id: 1, Category: 'Congé' }, { id: 2, Category: null }, { id: 3, Category: 'Atelier' }];
  assert.deepEqual(valuesOf(CAT, rows, { keep: [] }).map(v => v.key), ['Atelier', 'Congé', BLANK]);
  assert.deepEqual(valuesOf(CAT, rows).map(v => v.key), ['Atelier', 'Réunion', 'Congé', BLANK], 'sans `keep` : tous les choix, comme avant');
  assert.deepEqual(valuesOf(CAT, [{ id: 1, Category: null }], { keep: [] }), [], 'seulement des vides : aucune case (plus de « Category : No value »)');
});

test('cases : une case cochée reste pour se décocher, même quand plus aucune ligne ne la porte', () => {
  const rows = [{ id: 1, Category: 'Atelier' }];
  assert.deepEqual(valuesOf(CAT, rows, { keep: ['Réunion'] }).map(v => v.key), ['Atelier', 'Réunion']);
  assert.deepEqual(valuesOf(CAT, [{ id: 1, Category: null }], { keep: [BLANK] }).map(v => v.key), [BLANK], '« Sans valeur » cochée reste');
});

test('cases oui / non : seulement la réponse présente', () => {
  assert.deepEqual(valuesOf(FREE, [{ id: 1, Gratuit: true }], { keep: [] }).map(v => v.key), ['true']);
  assert.deepEqual(valuesOf(FREE, [{ id: 1, Gratuit: true }, { id: 2, Gratuit: false }], { keep: [] }).map(v => v.key), ['true', 'false']);
});

test('textes : « Période » est parti, la case dit « Masquer ce qui est passé », en français et en anglais', () => {
  assert.equal(TEXTS['side.period'], undefined);
  assert.equal(TEXTS['side.upcoming'].fr, 'Masquer ce qui est passé');
  assert.equal(TEXTS['side.upcoming'].en, 'Hide past events');
  assert.match(TEXTS['done.keepHint'].fr, /Enregistrer/);
  assert.match(TEXTS['done.keepHint'].en, /Save/);
});

const ctxOf = () => {
  const flashes = [];
  const t = (key, vars = {}) => key.replace(/\{(\w+)\}/g, (_, name) => vars[name]);
  return { flashes, ctx: { t, history: createHistory(), adapter: { refusal: () => 'x' }, flash: (key, options = {}) => flashes.push({ key, ...options }) } };
};

test('un réglage de la vue (superposer, agenda en lien) : l\'avis ajoute « cliquez sur Enregistrer », plus longtemps, avec « Annuler » ; aussi après Annuler', async () => {
  const { ctx, flashes } = ctxOf();
  record(ctx, { key: 'done.overlay', vars: { table: 'Taches' }, undo: async () => {}, redo: async () => {}, hint: 'done.keepHint' });
  assert.equal(flashes.at(-1).text, 'done.overlay done.keepHint');
  assert.equal(flashes.at(-1).long, true);
  assert.equal(flashes.at(-1).action.key, 'app.cancel');
  await replay(ctx, 'undo');
  assert.equal(flashes.at(-1).text, 'done.undone done.keepHint');
});

test('un geste sur la donnée (déplacer) : l\'avis reste le même qu\'avant, sans le rappel', async () => {
  const { ctx, flashes } = ctxOf();
  record(ctx, { key: 'done.move', vars: { title: 'A' }, undo: async () => {}, redo: async () => {} });
  assert.equal(flashes.at(-1).key, 'done.move');
  assert.equal(flashes.at(-1).text, undefined);
  await replay(ctx, 'undo');
  assert.equal(flashes.at(-1).key, 'done.undone');
});

// Plusieurs agendas et leurs couleurs (lot E du plan, retours 3 et 4 du 03/12).
import { HIDDEN_AGENDAS_KEY, OPTION_COLORS, agendaList, agendaTint, cleanColors, feedKey, keyOfLine, paintLines, tableKey, withColor } from '../app/side/agendas.js';
import { ColorMath } from '../kit/js/color-math.js';

test('agendas : la table lue d\'abord, puis les tables superposées, puis les agendas en lien ; couleur et case de chacun', () => {
  const list = agendaList({
    table: 'Evenements', rowCount: 12,
    overlays: [{ tableId: 'Taches', lines: [{}, {}], problem: null }, { tableId: 'Vide', lines: [], problem: 'overlay.noColumns' }],
    feeds: [{ url: 'https://a.test/x.ics', name: 'Perso', lines: [{}] }, { url: 'https://b.test/y.ics', name: '', lines: [], problem: 'feeds.cors' }],
    colors: { 'table:Taches': '#EF4444', 'feed:https://a.test/x.ics': 'pas une couleur' }, hidden: ['table:Evenements'],
  });
  assert.deepEqual(list.map(a => [a.kind, a.key, a.name, a.count, a.color, a.shown, a.problem]), [
    ['main', 'table:Evenements', 'Evenements', 12, null, false, null],
    ['table', 'table:Taches', 'Taches', 2, '#ef4444', true, null],
    ['table', 'table:Vide', 'Vide', 0, null, true, 'overlay.noColumns'],
    ['feed', 'feed:https://a.test/x.ics', 'Perso', 1, null, true, null],
    ['feed', 'feed:https://b.test/y.ics', 'https://b.test/y.ics', 0, null, true, 'feeds.cors'],
  ]);
  assert.deepEqual(agendaList({ table: null }), [], 'pas de table lue : pas d\'agenda');
  assert.equal(agendaList({ table: 'T' }).length, 1, 'rien d\'autre donné : la table seule');
});

test('couleurs : le réglage lu ne garde que des clés d\'agenda et des #rrggbb ; poser et retirer rendent un objet neuf', () => {
  assert.equal(OPTION_COLORS, 'cal_colors');
  assert.ok(HIDDEN_AGENDAS_KEY.startsWith('cal_'));
  assert.deepEqual(cleanColors({ 'table:A': '#ABC', 'feed:u': '12ab34', autre: '#000000', 'table:': '#111111', 'table:B': 'red' }), { 'table:A': '#aabbcc', 'feed:u': '#12ab34' });
  for (const raw of [null, undefined, 'x', ['#fff'], 3]) assert.deepEqual(cleanColors(raw), {});
  const start = { 'table:A': '#111111' };
  const next = withColor(start, 'table:B', '#22C55E');
  assert.deepEqual(next, { 'table:A': '#111111', 'table:B': '#22c55e' });
  assert.deepEqual(start, { 'table:A': '#111111' }, 'rien n\'est modifié en place');
  assert.deepEqual(withColor(next, 'table:A', null), { 'table:B': '#22c55e' });
  assert.deepEqual(withColor(next, 'table:A', 'pas une couleur'), { 'table:B': '#22c55e' }, 'une couleur illisible retire');
  assert.equal(tableKey('T'), 'table:T');
  assert.equal(feedKey('https://x'), 'feed:https://x');
});

test('teinte d\'un agenda : un fond mêlé à la surface et une encre lisible à 4,5:1, en clair comme en sombre, pour toute la palette du kit', async () => {
  const { COLOR_ROWS } = await import('../kit/js/color-palette.js').catch(() => ({ COLOR_ROWS: null }));
  const colors = COLOR_ROWS ? [1, 2, 3].flatMap(i => COLOR_ROWS[i]) : ['#ef4444', '#22c55e', '#fde047', '#1d4ed8'];
  for (const theme of [{ surface: '#ffffff', text: '#1b2430' }, { surface: '#1e2430', text: '#e7ecf5' }]) {
    for (const color of colors) {
      const tint = agendaTint(color, theme);
      assert.ok(tint, color);
      assert.ok(ColorMath.contrast(tint.texte, tint.fond) >= 4.5, `${color} sur ${theme.surface} : ${ColorMath.contrast(tint.texte, tint.fond).toFixed(2)}`);
      assert.match(tint.fond, /^#[0-9a-f]{6}$/);
      assert.notEqual(tint.fond, theme.surface, 'le fond est teinté');
    }
  }
  assert.equal(agendaTint('#ef4444', { surface: null, text: '#000000' }), null);
  assert.equal(agendaTint('rouge', { surface: '#ffffff', text: '#000000' }), null);
  assert.ok(agendaTint('#ef4444', { surface: 'rgb(255, 255, 255)', text: 'rgb(27, 36, 48)' }), 'les jetons relus du style, en rgb()');
});

test('l\'agenda d\'une ligne : la table lue sans `source`, la table superposée par son nom, l\'agenda en lien par son adresse', () => {
  const feedUrls = new Map([['ics:1', 'https://a.test/x.ics']]);
  assert.equal(keyOfLine({ id: 3 }, { table: 'E', feedUrls }), 'table:E');
  assert.equal(keyOfLine({ id: 'Taches:3', source: 'Taches' }, { table: 'E', feedUrls }), 'table:Taches');
  assert.equal(keyOfLine({ id: 'ics:1:4', source: 'ics:1' }, { table: 'E', feedUrls }), 'feed:https://a.test/x.ics');
  assert.equal(keyOfLine({ id: 'ics:2:1', source: 'ics:2' }, { table: 'E', feedUrls }), 'feed:?ics:2', 'un agenda pas encore lu ne se confond avec aucun autre');
});

test('peindre : les agendas cachés sortent ; une ligne de la table lue garde sa couleur à elle, sinon prend celle de son agenda ; les superposées, la leur ou le gris', () => {
  const red = { fond: '#fde0e0', texte: '#8a1010' };
  const gray = { fond: '#eeeeee', texte: '#555555' };
  const type = { fond: '#e0f0ff', texte: '#003366' };
  const lines = [
    { id: 1, couleur: type }, { id: 2, couleur: null },
    { id: 'T:1', source: 'T', couleur: type }, { id: 'U:1', source: 'U', couleur: null },
    { id: 'ics:1:1', source: 'ics:1', couleur: null },
  ];
  const keyOf = line => keyOfLine(line, { table: 'E', feedUrls: new Map([['ics:1', 'u']]) });
  const tints = new Map([['table:E', red], ['table:T', red]]);
  const out = paintLines(lines, { hidden: ['feed:u'], tints, keyOf, fallback: line => (line.source ? gray : null) });
  assert.deepEqual(out.map(l => [l.id, l.couleur]), [[1, type], [2, red], ['T:1', red], ['U:1', gray]]);
  assert.equal(out[0], lines[0], 'une ligne inchangée n\'est pas recopiée');
  const none = paintLines(lines.slice(0, 2), { keyOf, fallback: () => null });
  assert.deepEqual(none.map(l => l.couleur), [type, null], 'sans couleur choisie : la table lue reste comme avant (bleu d\'accent du module)');
  assert.deepEqual(paintLines(lines, { hidden: ['table:E', 'table:T', 'table:U', 'feed:u'], keyOf }), [], 'tout caché : rien');
});

// Garder les réglages sans le bouton « Enregistrer » de Grist (retour du 03/12).
import { PROBE_KEY, candidateSections, findOwnSection, optionsWith, probeOptions, samePage } from '../app/grist/own-section.js';

const HREF = 'https://lombre33.github.io/grist-widget-calendar-plus/?v=1';
const view = (id, tableRef, url, widgetOptions = {}, parentKey = 'custom') => ({ id, tableRef, parentKey, options: JSON.stringify({ verticalGridlines: true, customView: JSON.stringify({ mode: 'url', url, widgetOptions, access: 'full' }) }) });
const TABLES = [{ id: 1, tableId: 'Evenements' }, { id: 2, tableId: 'Autre' }];

test('la vue du widget : la seule vue personnalisée de la table dont l\'adresse est celle de la page', () => {
  const sections = [view(4, 1, 'https://lombre33.github.io/grist-widget-calendar-plus/'), view(5, 1, 'https://autre.test/'), view(6, 2, 'https://lombre33.github.io/grist-widget-calendar-plus/'), view(7, 1, 'https://lombre33.github.io/grist-widget-calendar-plus/', {}, 'record')];
  assert.equal(findOwnSection({ sections, tables: TABLES, sectionTable: 'Evenements', href: HREF, saved: {} }), 4);
  assert.equal(findOwnSection({ sections, tables: TABLES, sectionTable: 'Absente', href: HREF, saved: {} }), null);
  assert.equal(findOwnSection({ sections, tables: TABLES, sectionTable: 'Evenements', href: 'https://ailleurs.test/', saved: {} }), null);
  assert.equal(findOwnSection({ sections, tables: TABLES, sectionTable: 'Evenements', href: undefined, saved: {} }), null);
});

test('deux vues du widget sur la même table : celle dont les réglages enregistrés sont ceux reçus à l\'ouverture ; sinon aucune (jamais au hasard)', () => {
  const url = 'https://lombre33.github.io/grist-widget-calendar-plus/index.html';
  const sections = [view(4, 1, url, { cal_table: 'Evenements' }), view(8, 1, url, { cal_table: 'Autre' })];
  assert.equal(findOwnSection({ sections, tables: TABLES, sectionTable: 'Evenements', href: HREF, saved: { cal_table: 'Autre' } }), 8);
  assert.equal(findOwnSection({ sections, tables: TABLES, sectionTable: 'Evenements', href: HREF, saved: { cal_table: 'X' } }), null);
  const twins = [view(4, 1, url, {}), view(8, 1, url, {})];
  assert.equal(findOwnSection({ sections: twins, tables: TABLES, sectionTable: 'Evenements', href: HREF, saved: {} }), null);
  assert.equal(findOwnSection({ sections: [{ id: 3, tableRef: 1, parentKey: 'custom', options: 'pas du json' }], tables: TABLES, sectionTable: 'Evenements', href: HREF, saved: {} }), null);
});

test('vue ajoutée depuis une galerie de widgets (sans adresse, un widgetId) : la seule vue personnalisée de la table, sinon celle des réglages reçus, sinon celle qui a des clés cal_ (échoue sur l\'ancien code)', () => {
  const gallery = (id, tableRef, widgetOptions = {}) => ({ id, tableRef, parentKey: 'custom', options: JSON.stringify({ customView: JSON.stringify({ mode: 'url', url: null, widgetId: '@gfs/calendar-plus', widgetOptions, access: 'full' }) }) });
  assert.equal(findOwnSection({ sections: [gallery(4, 1), gallery(6, 2)], tables: TABLES, sectionTable: 'Evenements', href: HREF, saved: {} }), 4);
  const two = [gallery(4, 1, { cal_table: 'Evenements' }), gallery(5, 1, { autre: 1 })];
  assert.equal(findOwnSection({ sections: two, tables: TABLES, sectionTable: 'Evenements', href: HREF, saved: { cal_table: 'Evenements' } }), 4);
  assert.equal(findOwnSection({ sections: two, tables: TABLES, sectionTable: 'Evenements', href: HREF, saved: null }), 4, 'réglages reçus inconnus : celle qui a des clés cal_');
  assert.equal(findOwnSection({ sections: [gallery(4, 1, { cal_a: 1 }), gallery(5, 1, { cal_b: 1 })], tables: TABLES, sectionTable: 'Evenements', href: HREF, saved: null }), null, 'deux candidates : jamais au hasard');
  assert.equal(findOwnSection({ sections: [gallery(4, 1)], tables: TABLES, sectionTable: 'Evenements', href: undefined, saved: {} }), 4);
});

test('deux vues jumelles (mêmes réglages) : aucune n\'est choisie au hasard, les deux sont candidates à la sonde ; la marque garde les réglages de la vue sondée', () => {
  const url = 'https://lombre33.github.io/grist-widget-calendar-plus/';
  const twins = [view(4, 1, url, {}), view(8, 1, url, {}), view(9, 2, url, {})];
  assert.equal(findOwnSection({ sections: twins, tables: TABLES, sectionTable: 'Evenements', href: HREF, saved: {} }), null);
  assert.deepEqual(candidateSections({ sections: twins, tables: TABLES, sectionTable: 'Evenements', href: HREF }).map(r => r.id), [4, 8]);
  assert.deepEqual(candidateSections({ sections: twins, tables: TABLES, sectionTable: 'Absente', href: HREF }), []);
  const marked = JSON.parse(probeOptions(view(4, 1, url, { cal_table: 'A' }).options, 'xyz'));
  assert.deepEqual(JSON.parse(marked.customView).widgetOptions, { cal_table: 'A', [PROBE_KEY]: 'xyz' });
  assert.equal(marked.verticalGridlines, true);
  assert.equal(probeOptions('pas du json', 'x'), null);
});

test('même page : sans requête, fragment, « index.html » ni barre finale ; une autre origine ou un autre chemin n\'est pas la même', () => {
  assert.equal(samePage('https://a.test/app/', 'https://a.test/app/index.html?x=1#y'), true);
  assert.equal(samePage('https://a.test/app', 'https://a.test/app/'), true);
  assert.equal(samePage('https://a.test/app/', 'https://b.test/app/'), false);
  assert.equal(samePage('https://a.test/app/', 'https://a.test/autre/'), false);
  assert.equal(samePage(undefined, 'https://a.test/'), false);
});

test('les options neuves de la vue : tout est gardé, seuls les réglages du widget changent ; une colonne illisible n\'est jamais écrasée', () => {
  const raw = view(4, 1, 'https://a.test/', { cal_table: 'A' }).options;
  const next = JSON.parse(optionsWith(raw, { cal_table: 'B', cal_colors: { 'table:B': '#ef4444' } }));
  assert.equal(next.verticalGridlines, true);
  const custom = JSON.parse(next.customView);
  assert.deepEqual(custom, { mode: 'url', url: 'https://a.test/', widgetOptions: { cal_table: 'B', cal_colors: { 'table:B': '#ef4444' } }, access: 'full' });
  assert.equal(optionsWith('pas du json', {}), null);
  assert.equal(optionsWith(JSON.stringify({ customView: '{cassé' }), {}), null);
  assert.ok(optionsWith('', { a: 1 }), 'une vue sans options : la clé customView est créée');
});

// Les événements passés estompés quand « Masquer ce qui est passé » n'est pas cochée (retour du 03/12).
import { fadePast, isPast } from '../app/side/agendas.js';
import { nowIn } from '../app/grist-host.js';

test('passé : fini avant maintenant ; une journée entière, finie avant aujourd\'hui ; sans date, jamais', () => {
  const now = '2026-12-03T09:30';
  assert.equal(isPast({ debut: '2026-12-03T08:00', fin: '2026-12-03T09:00' }, now), true);
  assert.equal(isPast({ debut: '2026-12-03T09:00', fin: '2026-12-03T10:00' }, now), false, 'en cours');
  assert.equal(isPast({ debut: '2026-12-03' }, now), false, 'la journée d\'aujourd\'hui');
  assert.equal(isPast({ debut: '2026-12-01', fin: '2026-12-02' }, now), true);
  assert.equal(isPast({ debut: '2026-11-30', fin: '2026-12-05' }, now), false, 'commencé avant, fini après');
  assert.equal(isPast({ debut: null }, now), false);
});

test('estomper : le fond se rapproche de la surface, l\'encre reste lisible à 4,5:1 ; en clair et en sombre, couleur à soi ou couleur par défaut', () => {
  const themes = [
    { surface: '#ffffff', text: '#1b2430', accentSoft: '#e8f0fe', accentInk: '#2558c4' },
    { surface: '#1e2430', text: '#e7ecf5', accentSoft: '#24324b', accentInk: '#74a3f7' },
  ];
  for (const theme of themes) {
    const lines = [{ id: 1, debut: '2026-12-01', couleur: null }, { id: 2, debut: '2026-12-01', couleur: { fond: '#fde0e0', texte: '#8a1010' } }, { id: 3, debut: '2026-12-09', couleur: null }];
    const out = fadePast(lines, '2026-12-03T09:30', theme);
    assert.equal(out[2], lines[2], 'à venir : inchangé');
    for (const line of out.slice(0, 2)) {
      assert.ok(ColorMath.contrast(line.couleur.texte, line.couleur.fond) >= 4.5, `${theme.surface} ${JSON.stringify(line.couleur)}`);
      assert.notDeepEqual(line.couleur, lines[1].couleur);
    }
  }
  const lines = [{ id: 1, debut: '2026-12-01' }];
  assert.equal(fadePast(lines, '2026-12-03T09:30', null), lines, 'sans thème lisible : rien');
});

test('l\'heure du moment dans un fuseau', () => {
  const date = new Date('2026-12-03T08:15:00Z');
  assert.equal(nowIn('Europe/Paris', date), '2026-12-03T09:15');
  assert.equal(nowIn('America/Los_Angeles', date), '2026-12-03T00:15');
  assert.equal(nowIn('Pas/Un_Fuseau', date), '2026-12-03T08:15', 'un fuseau inconnu : l\'heure UTC');
});

// La colonne des couleurs reconnue : entre « Type » (avec ses choix) et « Category » (Choix sans choix), « Type » (retour du 03/12).
import { recognize } from '../app/grist/mapping.js';

test('reconnaissance : deux colonnes de couleur possibles, celle qui a des choix l\'emporte ; deux avec des choix restent à choisir', () => {
  const cols = [
    { id: 'Titre', label: 'Titre', type: 'Text', choices: [] }, { id: 'Debut', label: 'Debut', type: 'Date', choices: [] },
    { id: 'Type', label: 'Type', type: 'Choice', choices: [{ value: 'Réunion' }] }, { id: 'Category', label: 'Category', type: 'Choice', choices: [] },
  ];
  assert.equal(recognize(cols).mapping.color, 'Type');
  const both = cols.map(c => (c.id === 'Category' ? { ...c, choices: [{ value: 'A' }] } : c));
  assert.equal(recognize(both).mapping.color, null);
  assert.deepEqual(recognize(both).ambiguous.color, ['Type', 'Category']);
});
