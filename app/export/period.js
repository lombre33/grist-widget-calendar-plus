// La période d'un export (point 9 du porteur, 04/12/2026 : « par défaut au mois, mais laisser choisir semaine, trimestre, année et date au choix ») : ses bornes, la période
// d'avant ou d'après, son nom (« décembre 2026 », « 4e trimestre 2026 ») et les lignes qui la touchent. Pur : aucun Grist, aucun DOM.
import { ajouterJours, ajouterMois, debutDeSemaine, dernierDuMois, ecartEnJours, estJour, premierDuMois, semaineIso } from '../../kit/js/calendrier/noyau/dates.js';
import { weekRange } from '../bar/period-title.js';

export const PERIODS = Object.freeze(['semaine', 'mois', 'trimestre', 'annee', 'dates']);
export const DEFAULT_PERIOD = 'mois';

const year = day => Number(day.slice(0, 4));
const quarterOf = day => Math.floor((Number(day.slice(5, 7)) - 1) / 3) + 1;
const quarterStart = day => `${day.slice(0, 4)}-${String((quarterOf(day) - 1) * 3 + 1).padStart(2, '0')}-01`;

// Les bornes { from, to } (« AAAA-MM-JJ », comprises) de la période `kind` qui contient `day`. `firstDay` : le premier jour de la semaine (1 lundi, 0 dimanche, 6 samedi).
// « dates » : celles choisies (`custom`), remises dans l'ordre ; null tant qu'il en manque une.
export function periodRange(kind, day, { firstDay = 1, custom = null } = {}) {
  if (kind === 'dates') {
    if (!estJour(custom?.from) || !estJour(custom?.to)) return null;
    return custom.from <= custom.to ? { from: custom.from, to: custom.to } : { from: custom.to, to: custom.from };
  }
  if (!estJour(day)) return null;
  if (kind === 'semaine') {
    const from = debutDeSemaine(day, firstDay);
    return { from, to: ajouterJours(from, 6) };
  }
  if (kind === 'trimestre') {
    const from = quarterStart(day);
    return { from, to: dernierDuMois(ajouterMois(from, 2)) };
  }
  if (kind === 'annee') return { from: `${day.slice(0, 4)}-01-01`, to: `${day.slice(0, 4)}-12-31` };
  return { from: premierDuMois(day), to: dernierDuMois(day) };
}

// Un jour de la période d'avant (`n` = -1) ou d'après (1). Les dates au choix ne bougent pas.
export function shiftPeriod(kind, day, n, { firstDay = 1 } = {}) {
  if (!estJour(day) || kind === 'dates') return day;
  if (kind === 'semaine') return ajouterJours(debutDeSemaine(day, firstDay), 7 * n);
  if (kind === 'trimestre') return ajouterMois(quarterStart(day), 3 * n);
  if (kind === 'annee') return `${String(year(day) + n).padStart(4, '0')}-01-01`;
  return ajouterMois(premierDuMois(day), n);
}

const at = day => new Date(Date.UTC(year(day), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10))));
const ordinal = (n, language) => (language === 'en' ? `Q${n}` : `${n}${n === 1 ? 'er' : 'e'} trimestre`);

// Le nom de la période, dans la langue de l'app, avec une capitale comme le titre de la barre : « Décembre 2026 », « 30 nov. – 6 décembre 2026 · S49 », « 4e trimestre 2026 »
// (« Q4 2026 »), « 2026 », « 3 – 18 décembre 2026 ».
export function periodName(kind, range, language) {
  const name = rawName(kind, range, language);
  return name.charAt(0).toLocaleUpperCase(language === 'en' ? 'en' : 'fr') + name.slice(1);
}

function rawName(kind, range, language) {
  if (!range) return '';
  if (kind === 'mois') return new Intl.DateTimeFormat(language === 'en' ? 'en' : 'fr', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(at(range.from));
  if (kind === 'trimestre') return `${ordinal(quarterOf(range.from), language)} ${year(range.from)}`;
  if (kind === 'annee') return String(year(range.from));
  const span = weekRange(range.from, range.to, language);
  if (kind === 'semaine') return `${span} · ${language === 'en' ? 'W' : 'S'}${semaineIso(range.from).semaine}`;
  if (range.from === range.to) return new Intl.DateTimeFormat(language === 'en' ? 'en' : 'fr', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' }).format(at(range.from));
  return span;
}

// Les lignes qui touchent la période : leur premier jour au plus tard le dernier de la période, leur dernier jour au plus tôt le premier. Une ligne « Sans date » n'est d'aucune
// période. Une occurrence d'un événement périodique compte pour elle-même (l'export .ics la ramène à sa série).
export function linesIn(lines, range) {
  if (!range) return [];
  return (lines ?? []).filter(line => {
    const start = String(line?.debut ?? '').slice(0, 10);
    if (!estJour(start)) return false;
    const last = String(line?.fin ?? '').slice(0, 10);
    const end = estJour(last) && last >= start ? last : start;
    return start <= range.to && end >= range.from;
  });
}

// Le jour d'où part l'export : le jour courant du calendrier (`jourCourant`, celui que ‹ › déplacent) ; à défaut, aujourd'hui s'il est dans la période montrée, sinon le milieu
// de celle-ci (une grille de mois commence souvent dans le mois d'avant ; son milieu est toujours dans le bon mois).
export function anchorDay(shown, today) {
  const { jourCourant, debut, fin } = shown ?? {};
  if (estJour(jourCourant)) return jourCourant;
  if (!estJour(debut) || !estJour(fin) || fin < debut) return today;
  if (today >= debut && today <= fin) return today;
  return ajouterJours(debut, Math.floor(ecartEnJours(debut, fin) / 2));
}
