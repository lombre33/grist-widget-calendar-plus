// Les agendas de la colonne de gauche (lot E du plan : « plusieurs tables, une couleur chacune » ; retours d'Antoine du 03/12 : « plusieurs calendriers », « des couleurs sur les
// agendas ») : la table lue, les tables superposées et les agendas en lien (.ics), chacun avec sa case (le montrer ou le cacher, pour soi) et sa couleur (pour la vue).
// Un événement qui a sa propre couleur (le choix de sa colonne Couleur, son type) la garde ; les autres prennent celle de leur agenda. Pur : aucun Grist, aucun DOM.
import { ColorMath } from '../../kit/js/color-math.js';
import { COLOR_ROWS } from '../../kit/js/color-palette.js';

// La couleur de chaque agenda : un réglage de la vue, { clé: '#rrggbb' }, écrit au seul geste.
export const OPTION_COLORS = 'cal_colors';
// Les agendas cachés : un confort de la personne, gardé dans son navigateur (comme les rubriques masquées).
export const HIDDEN_AGENDAS_KEY = 'cal_side_agendas';
const MAX_COLORS = 40;
const READABLE = 4.5;
// La part de la couleur dans le fond d'un événement, sur la surface du thème : un fond teinté, lisible en clair comme en sombre.
const FILL_SHARE = 0.22;

export const tableKey = tableId => `table:${tableId}`;
export const feedKey = url => `feed:${url}`;
// Un agenda du document (une ligne de `Calendrier_Agendas`, app/grist/agenda-views.js), par son numéro de ligne.
export const agendaKey = id => `agenda:${id}`;

// Garde d'un réglage lu ce qui a un sens : des clés « table:… », « feed:… » ou « agenda:<numéro> » et des couleurs « #rrggbb ».
export function cleanColors(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const entries = Object.entries(raw).filter(([key]) => /^(table|feed):./.test(key) || /^agenda:[1-9]\d*$/.test(key)).map(([key, value]) => [key, typeof value === 'string' ? ColorMath.parseHex(value) : null]);
  return Object.fromEntries(entries.filter(([, value]) => value).slice(0, MAX_COLORS));
}

// Poser (ou retirer, `color` nul) la couleur d'un agenda : un objet neuf.
export function withColor(colors, key, color) {
  const next = { ...cleanColors(colors) };
  const hex = color ? ColorMath.parseHex(color) : null;
  if (hex) next[key] = hex; else delete next[key];
  return next;
}

// La couleur d'un agenda du document que personne n'a choisie, quand plusieurs sont affichés : une teinte vive de la palette du kit, d'après son numéro (la même d'une séance à
// l'autre), pour les distinguer d'emblée. L'ordre commence loin du bleu de l'accent.
const HUE_ORDER = [3, 1, 7, 9, 4, 2, 0, 5, 8, 6];
export const defaultAgendaColor = id => COLOR_ROWS[2][HUE_ORDER[(Math.max(1, id) - 1) % HUE_ORDER.length]];

// Les couleurs des agendas du document ({ « agenda:<numéro> » : '#rrggbb' }) : celle choisie, sinon, pour l'agenda ouvert, celle que la page lui donnait avant (sa table,
// `table:Calendrier_Events`), sinon, quand plusieurs sont affichés, sa teinte par défaut. `agendas` : [{ id, open }] ; `several` : plusieurs agendas affichés.
export function agendaColors(colors, { table = null, agendas = [], several = false } = {}) {
  const clean = cleanColors(colors);
  const out = {};
  for (const agenda of agendas) {
    const key = agendaKey(agenda.id);
    const color = clean[key] ?? (agenda.open && table ? clean[tableKey(table)] : null) ?? (several ? defaultAgendaColor(agenda.id) : null);
    if (color) out[key] = color;
  }
  return out;
}

// La liste de la colonne de gauche : la table lue d'abord (ou les agendas du document quand un agenda est ouvert), puis les tables superposées, puis les agendas en lien.
// `overlays` : [{ tableId, lines, problem, label? }] (`label` : le nom du projet de Tuesday qui lit la table) ; `feeds` : [{ url, name, lines, problem, loading }] (les résultats de lecture) ; `hidden` : les clés cachées.
// `agendas` : null hors agenda ; sinon { groups: [{ key, space, agendas: [{ id, name }] }] (agenda-views.js `agendaGroups`), shown: [numéros affichés], open: numéro de
// l'agenda ouvert } : une ligne par agenda (sa case dit s'il est affiché), rangée dans son groupe.
export function agendaList({ table, label = null, rowCount = 0, overlays = [], feeds = [], colors = {}, hidden = [], agendas = null }) {
  if (!table) return [];
  const clean = cleanColors(colors);
  const make = (kind, key, name, count, problem = null) => ({ kind, key, name, count, problem, color: clean[key] ?? null, shown: !hidden.includes(key) });
  return [
    ...(agendas?.groups?.length ? documentAgendas(agendas, colors, table, hidden) : [make('main', tableKey(table), label || table, rowCount)]),
    ...overlays.map(o => make('table', tableKey(o.tableId), o.label ?? o.tableId, o.lines?.length ?? 0, o.problem ?? null)),
    ...feeds.map(f => make('feed', feedKey(f.url), f.name || f.url, f.lines?.length ?? 0, f.problem ?? null)),
  ];
}

// Les agendas du document, groupe après groupe : { kind: 'agenda', key, id, name, color, shown, open, group }. Coché : affiché, et ses événements pas cachés par la case.
function documentAgendas({ groups, shown = [], open = null }, colors, table, hidden = []) {
  const all = groups.flatMap(group => group.agendas.map(agenda => ({ ...agenda, group })));
  const tints = agendaColors(colors, { table, agendas: all.map(agenda => ({ id: agenda.id, open: agenda.id === open })), several: shown.length > 1 });
  return all.map(({ id, name, group }) => ({ kind: 'agenda', key: agendaKey(id), id, name, count: 0, problem: null, color: tints[agendaKey(id)] ?? null, shown: shown.includes(id) && !hidden.includes(agendaKey(id)), open: id === open,
    group: { key: group.key, space: group.space } }));
}

// Mêler deux couleurs #rrggbb : `share` de la première.
const mix = (a, b, share) => {
  const [x, y] = [ColorMath.toRgb(a), ColorMath.toRgb(b)];
  const at = channel => Math.round(x[channel] * share + y[channel] * (1 - share));
  return ColorMath.toHex({ r: at('r'), g: at('g'), b: at('b') });
};

// Le fond et l'encre d'un agenda de couleur `hex` sur le thème du moment (`surface`, `text` : les jetons lus, en #rrggbb) : le fond est la couleur mêlée à la surface, l'encre est la
// couleur, poussée vers le texte du thème jusqu'à se lire à 4,5:1 sur ce fond. null quand une couleur manque ou ne se lit pas.
export function agendaTint(hex, { surface, text }) {
  const [color, base, ink] = [hex, surface, text].map(value => ColorMath.parseCss(value) ?? ColorMath.parseHex(value));
  if (!color || !base || !ink) return null;
  const fond = mix(color, base, FILL_SHARE);
  for (let step = 10; step >= 0; step -= 1) {
    const texte = mix(color, ink, step / 10);
    if (ColorMath.contrast(texte, fond) >= READABLE) return { fond, texte };
  }
  return { fond, texte: ink };
}

// L'agenda d'une ligne montrée : sa table superposée (`source` est l'identifiant de la table), son agenda en lien (`source` est « ics:N », retrouvé par `feedUrls`), son agenda du
// document (`agenda`, son numéro), sinon la table lue.
export function keyOfLine(line, { table, feedUrls = new Map() }) {
  if (typeof line?.source !== 'string') return Number.isInteger(line?.agenda) ? agendaKey(line.agenda) : tableKey(table);
  if (line.source.startsWith('ics:')) return feedUrls.has(line.source) ? feedKey(feedUrls.get(line.source)) : `feed:?${line.source}`;
  return tableKey(line.source);
}

// Les lignes à donner au module : sans celles des agendas cachés, chacune de la couleur de son agenda quand elle n'a pas la sienne. `tints` : Map(clé → { fond, texte }) ;
// `fallback(ligne)` : la teinte sans couleur choisie (le gris des superpositions, par exemple), ou null.
export function paintLines(lines, { hidden = [], tints = new Map(), keyOf, fallback = () => null }) {
  const out = [];
  for (const line of lines) {
    const key = keyOf(line);
    if (hidden.includes(key)) continue;
    const own = line.source ? null : line.couleur;
    const tint = own ?? tints.get(key) ?? fallback(line) ?? line.couleur ?? null;
    out.push(tint === line.couleur ? line : { ...line, couleur: tint });
  }
  return out;
}

// L'encre `ink` poussée vers `text` jusqu'à se lire à 4,5:1 sur `fond` ; à défaut, le noir ou le blanc qui s'y lit le mieux.
function readableInk(ink, fond, text) {
  for (let step = 10; step >= 0; step -= 1) {
    const candidate = mix(ink, text, step / 10);
    if (ColorMath.contrast(candidate, fond) >= READABLE) return candidate;
  }
  return ColorMath.inkOn(fond);
}

// Un événement passé : fini avant `now` (« AAAA-MM-JJTHH:mm », l'heure du fuseau des lignes) ; une journée entière l'est quand elle finit avant aujourd'hui. Sans date : jamais.
export function isPast(line, now) {
  const last = String(line?.fin || line?.debut || '');
  if (!last) return false;
  return last.length <= 10 ? last < now.slice(0, 10) : last < now;
}

// Estomper les événements passés quand « Masquer ce qui est passé » n'est pas cochée (retour du 03/12) : le fond se rapproche de la surface, l'encre aussi, tant qu'elle se lit à
// 4,5:1. `theme` : { surface, text, accentSoft, accentInk } en #rrggbb (la couleur par défaut d'un événement est celle de l'accent). Rien ne change sans thème lisible.
export function fadePast(lines, now, theme) {
  const base = theme && ColorMath.parseHex(theme.surface);
  if (!base) return lines;
  const fallback = { fond: theme.accentSoft, texte: theme.accentInk };
  return lines.map(line => {
    if (!isPast(line, now)) return line;
    const fond0 = ColorMath.parseCss(line.couleur?.fond) ?? ColorMath.parseHex(line.couleur?.fond) ?? ColorMath.parseHex(fallback.fond);
    const ink0 = ColorMath.parseCss(line.couleur?.texte) ?? ColorMath.parseHex(line.couleur?.texte) ?? ColorMath.parseHex(fallback.texte);
    if (!fond0 || !ink0) return line;
    const fond = mix(fond0, base, 0.45);
    let texte = readableInk(ink0, fond, ColorMath.parseHex(theme.text) ?? ColorMath.inkOn(fond));
    for (let step = 9; step >= 5; step -= 1) {
      const softer = mix(texte, base, step / 10);
      if (ColorMath.contrast(softer, fond) < READABLE) break;
      texte = softer;
    }
    return { ...line, couleur: { fond, texte } };
  });
}
