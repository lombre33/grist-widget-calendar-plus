// Les événements périodiques (demande d'Antoine du 03/12/2026, « oui, évènement périodique » ; V2 du plan : la répétition se lit, aucune ligne n'est créée par occurrence) :
// une colonne « Répétition » (Choix : chaque jour, jours ouvrés, chaque semaine, toutes les 2 semaines, chaque mois, chaque année, ou une règle RRULE écrite à la main) et une
// colonne « Fin de la répétition » (Date) dans la table lue. Les deux naissent au premier geste de la fiche, au clic, avec Annuler, comme celle de la corbeille. Le widget déplie
// les occurrences sur une fenêtre de dates, avec le code qui le fait pour les agendas en lien (feeds/feed-lines.js) ; une occurrence a pour identifiant « 12@2026-12-10 » (la
// ligne et son jour), se glisse (toute la série suit) et ouvre la fiche de la série. Pur : aucun Grist, aucun DOM.
import { ajouterJours, ecartEnJours, estJour, numeroDeJour } from '../../kit/js/calendrier/noyau/dates.js';
import { baseType, fromGrist, toGrist } from '../grist/dates.js';
import { normalize } from '../grist/mapping.js';
import { occurrences, readRule } from '../feeds/feed-lines.js';

// Les noms qui désignent les deux colonnes (accents, casse et ponctuation ignorés), en français et en anglais. « Jusqu'au » seul est un nom de la colonne Fin (mapping.js) :
// il n'en fait pas partie.
export const REPEAT_NAMES = Object.freeze(['repetition', 'repeter', 'se repete', 'recurrence', 'periodicite', 'repeat', 'repeats', 'recurring', 'rrule']);
export const UNTIL_NAMES = Object.freeze(['fin de la repetition', 'fin de repetition', 'repeter jusqu au', 'repetition jusqu au', 'fin de la recurrence', 'repeat until', 'repeatuntil',
  'repeats until', 'recurrence end', 'end of repeat']);
const RULE_TYPES = ['Choice', 'Text', 'Any'];
const DATE_TYPES = ['Date', 'DateTime'];

// Les répétitions proposées : leur clé, leur règle (RFC 5545) et leur texte dans les deux langues, plus les façons courantes de les écrire à la main dans Grist.
export const REPEAT_CHOICES = Object.freeze([
  { key: 'daily', rrule: 'FREQ=DAILY', fr: 'Chaque jour', en: 'Daily', words: ['tous les jours', 'quotidien', 'quotidienne', 'every day'] },
  { key: 'weekdays', rrule: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', fr: 'Jours ouvrés', en: 'Weekdays', words: ['jours ouvrables', 'du lundi au vendredi', 'lundi au vendredi', 'every weekday', 'weekday'] },
  { key: 'weekly', rrule: 'FREQ=WEEKLY', fr: 'Chaque semaine', en: 'Weekly', words: ['toutes les semaines', 'hebdomadaire', 'every week'] },
  { key: 'biweekly', rrule: 'FREQ=WEEKLY;INTERVAL=2', fr: 'Toutes les 2 semaines', en: 'Every 2 weeks', words: ['toutes les deux semaines', 'une semaine sur deux', 'every two weeks', 'biweekly', 'fortnightly'] },
  { key: 'monthly', rrule: 'FREQ=MONTHLY', fr: 'Chaque mois', en: 'Monthly', words: ['tous les mois', 'mensuel', 'mensuelle', 'every month'] },
  { key: 'yearly', rrule: 'FREQ=YEARLY', fr: 'Chaque année', en: 'Yearly', words: ['tous les ans', 'chaque an', 'annuel', 'annuelle', 'every year', 'annually'] },
]);
const isEnglish = language => String(language ?? '').startsWith('en');
export const choiceLabel = (key, language = 'fr') => {
  const choice = REPEAT_CHOICES.find(c => c.key === key);
  return choice ? (isEnglish(language) ? choice.en : choice.fr) : '';
};
const choiceOfText = text => {
  const wanted = normalize(text);
  return REPEAT_CHOICES.find(c => normalize(c.fr) === wanted || normalize(c.en) === wanted || c.words.includes(wanted)) ?? null;
};

const named = (column, names) => names.includes(normalize(column.label)) || names.includes(normalize(column.id));

// La colonne « Répétition » : la partie « Répéter » de la fiche la montre et la change ; elle n'est ni un attribut, ni un Tag, ni une pastille de la bulle de création.
export const isRepeatColumn = column => Boolean(column) && named(column, REPEAT_NAMES) && RULE_TYPES.includes(baseType(column.type));

// Les deux colonnes d'une table : { rule, until }, chacune la première qui porte un de ces noms et a le bon type, ou null.
export function repeatColumnsOf(columns = []) {
  return {
    rule: columns.find(isRepeatColumn) ?? null,
    until: columns.find(c => named(c, UNTIL_NAMES) && DATE_TYPES.includes(baseType(c.type))) ?? null,
  };
}

// La répétition d'une cellule : null quand elle est vide ; { key, rrule, text } pour un choix connu ou une règle RRULE lue (key : null pour une règle écrite à la main) ;
// { key: null, rrule: null, text, unknown: true } pour un texte que le widget ne lit pas (l'événement se montre une fois, la fiche le dit).
export function ruleOf(value) {
  const text = typeof value === 'string' ? value.trim() : value === null || value === undefined ? '' : String(value).trim();
  if (!text) return null;
  const choice = choiceOfText(text);
  if (choice) return { key: choice.key, rrule: choice.rrule, text };
  const raw = text.replace(/^RRULE:/i, '').trim().toUpperCase();
  if (readRule(raw)) return { key: REPEAT_CHOICES.find(c => c.rrule === raw)?.key ?? null, rrule: raw, text };
  return { key: null, rrule: null, text, unknown: true };
}

// La fin de la répétition (le dernier jour possible, « AAAA-MM-JJ »), ou null.
export const untilOf = (value, type) => fromGrist(value, type)?.slice(0, 10) ?? null;

// La répétition de chaque ligne qui en a une : Map(numéro de ligne → { key, rrule, text, unknown?, until }).
export function seriesOf(rows = [], { rule, until } = {}) {
  const series = new Map();
  if (!rule) return series;
  for (const row of rows) {
    const read = ruleOf(row[rule.id]);
    if (read) series.set(row.id, { ...read, until: until ? untilOf(row[until.id], until.type) : null });
  }
  return series;
}

// Les lignes du module avec leur répétition (`repetition`), pour la fiche, l'export et le dépliage.
export const withRepeat = (lines, series) => (series?.size ? lines.map(line => (series.has(line.id) ? { ...line, repetition: series.get(line.id) } : line)) : lines);

const shift = (text, n) => (text ? `${ajouterJours(text.slice(0, 10), n)}${text.slice(10)}` : text);
const dayOf = text => (typeof text === 'string' && estJour(text.slice(0, 10)) ? text.slice(0, 10) : null);

// Une occurrence de la série `base` au jour `day` : son début et sa fin décalés du même nombre de jours, son identifiant « ligne@jour », la série qu'elle répète.
export function occurrenceLine(base, day) {
  const n = ecartEnJours(dayOf(base.debut), day);
  return { ...base, id: `${base.id}@${day}`, debut: shift(base.debut, n), fin: shift(base.fin, n), occurrence: day, serie: { id: base.id, debut: base.debut, fin: base.fin } };
}

// « 12@2026-12-10 » → { rowId: 12, day: '2026-12-10' } ; null pour un autre identifiant.
export function occurrenceOfId(id) {
  const found = /^(\d+)@(\d{4}-\d{2}-\d{2})$/.exec(String(id ?? ''));
  return found && estJour(found[2]) ? { rowId: Number(found[1]), day: found[2] } : null;
}
// Le numéro de la ligne de Grist d'un identifiant du module (une occurrence donne sa série).
export const seriesIdOf = id => occurrenceOfId(id)?.rowId ?? id;

const startOf = text => {
  const [y, m, d] = text.slice(0, 10).split('-').map(Number);
  const timed = /T(\d{2}):(\d{2})/.exec(text);
  return { y, m, d, h: timed ? Number(timed[1]) : 0, mi: timed ? Number(timed[2]) : 0, s: 0, allDay: !timed };
};
const pad = n => String(n).padStart(2, '0');
const dayText = ({ y, m, d }) => `${String(y).padStart(4, '0')}-${pad(m)}-${pad(d)}`;
// La règle à déplier : la fin de la répétition s'ajoute quand la règle n'a ni UNTIL ni COUNT.
const ruleText = ({ rrule, until }) => (until && !/(^|;)(UNTIL|COUNT)=/.test(rrule) ? `${rrule};UNTIL=${until.replaceAll('-', '')}` : rrule);

export const MAX_SHOWN = 1000;

// Une ligne et ses occurrences sur la fenêtre { from, to } (« AAAA-MM-JJ ») : la ligne elle-même d'abord (la première date, celle de Grist), puis chaque occurrence qui touche
// la fenêtre, MAX_SHOWN au plus. Une ligne sans répétition lue, ou sans date, reste seule.
export function expandLine(line, { from, to }) {
  const repeat = line.repetition;
  const first = dayOf(line.debut);
  if (!repeat?.rrule || !first) return [line];
  const last = numeroDeJour(to);
  const length = dayOf(line.fin) ? Math.max(0, ecartEnJours(first, dayOf(line.fin))) : 0;
  const starts = occurrences({ start: startOf(line.debut), rrule: ruleText(repeat), exdates: [], rdates: [] }, { to: last, max: 5000 });
  const shown = starts.slice(1).map(dayText).filter(day => day <= to && ajouterJours(day, length) >= from).slice(0, MAX_SHOWN);
  return [line, ...shown.map(day => occurrenceLine(line, day))];
}

export const expandAll = (lines, window) => lines.flatMap(line => expandLine(line, window));

// La fenêtre dépliée autour du jour montré (`center`) : 400 jours de part et d'autre (l'Année en montre 365) ; elle se recentre quand le calendrier s'en éloigne de plus de 200.
export const repeatWindow = center => ({ from: ajouterJours(center, -400), to: ajouterJours(center, 400) });
export const needsRecenter = (center, current) => estJour(current) && (!estJour(center) || Math.abs(ecartEnJours(center, current)) > 200);

// Le déplacement d'une occurrence, en dates de la ligne de Grist : toute la série se décale du même écart (l'heure et la durée nouvelles s'appliquent à toutes). Une ligne qui
// n'est pas une occurrence garde ses dates.
export function seriesMove(line, { debut, fin }) {
  if (!line?.occurrence || !line.serie) return { debut, fin };
  const n = ecartEnJours(line.occurrence, dayOf(line.serie.debut));
  return { debut: shift(debut, n), fin: fin ? shift(fin, n) : fin };
}

// Les colonnes à créer au premier geste : identifiants anglais dans les tables de Calendrier+ (libellé dans la langue de l'interface : Grist garde l'identifiant donné, mesuré
// dans le labo ; il ignore `untieColIdFromLabel` dans AddColumn), sinon dans la langue de l'interface.
export function repeatColumnsPlan(tableId, language = 'fr') {
  const en = isEnglish(language);
  const labels = { rule: en ? 'Repeat' : 'Répétition', until: en ? 'Repeat until' : 'Fin de la répétition' };
  if (/^Calendrier_/.test(String(tableId))) return { rule: { id: 'Repeat', label: labels.rule }, until: { id: 'RepeatUntil', label: labels.until } };
  return en ? { rule: { id: 'Repeat', label: labels.rule }, until: { id: 'Repeat_until', label: labels.until } }
    : { rule: { id: 'Repetition', label: labels.rule }, until: { id: 'Fin_de_la_repetition', label: labels.until } };
}

// La colonne « Répétition » : une colonne Choix, ses choix dans la langue de l'interface.
export function addRuleColumnAction(tableId, spec, language = 'fr') {
  const choices = REPEAT_CHOICES.map(c => choiceLabel(c.key, language));
  return ['AddColumn', tableId, spec.id, { type: 'Choice', label: spec.label, isFormula: false, widgetOptions: JSON.stringify({ choices }) }];
}
export const addUntilColumnAction = (tableId, spec) => ['AddColumn', tableId, spec.id, { type: 'Date', label: spec.label, isFormula: false }];

// La valeur à écrire pour la clé `key` (null : ne se répète plus) : le choix de la colonne qui la dit, dans n'importe quelle langue, sinon son texte dans la langue de l'interface.
export function ruleValue(column, key, language = 'fr') {
  if (!key) return '';
  const own = (column?.choices ?? []).map(choice => choice.value).find(value => ruleOf(value)?.key === key);
  return own ?? choiceLabel(key, language);
}
// La fin de la répétition à écrire (un jour, ou null pour « sans fin »).
export const untilValue = (day, type) => (day ? toGrist(day, type) : null);
