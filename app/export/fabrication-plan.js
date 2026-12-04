// Ce que la fenêtre « Exporter » demande à Publipostage+ (consigne 016 de GFS, contrats 5.4 point 20) : le modèle du catalogue, les numéros de ligne de la période (jamais leurs
// données : Publipostage+ lit la table elle-même), la période et son libellé. Un appel est un fichier : l'image d'un trimestre, d'une année ou de dates sur plusieurs mois part en un
// appel par mois (le carrousel de LinkedIn) ; un PDF est toujours un seul appel (sa pagination est celle du modèle). Pur : aucun Grist, aucun DOM.
import { ajouterMois, dernierDuMois, ecartEnJours, premierDuMois } from '../../kit/js/calendrier/noyau/dates.js';
import { MACROS_TABLE, spanText } from '../grist/macros.js';
import { EVENTS_TABLE } from '../grist/agenda-files.js';
import { linesIn, periodName } from './period.js';

export const PP_APP = 'publipostage';
// Les modèles du catalogue de Publipostage+, écrits par cette app (docs/demandes-gfs/modeles-publipostage/).
export const MODELS = Object.freeze({ semaine: 'agenda-linkedin-semaine', mois: 'agenda-linkedin-mois', detail: 'agenda-pdf-detaille', programme: 'agenda-programme' });
export const PP_FORMATS = Object.freeze(['image', 'pdf', 'detail']);
const FILE_FORMAT = Object.freeze({ image: 'png', pdf: 'pdf', detail: 'pdf' });
export const LINES_MAX = 5000; // ce que GFS accepte dans un appel
export const FILES_MAX = 12; // une image par mois, une année au plus

// Les numéros de ligne de la table lue, chacun une fois : une occurrence d'un événement périodique (« 12@2026-12-10 ») compte pour sa série ; les lignes des tables superposées
// (« Table:3 ») et des agendas en lien n'en ont pas (Publipostage+ ne lit que la table de l'appel).
export function rowIdsOf(lines) {
  const ids = new Set();
  for (const line of lines ?? []) {
    const id = line?.serie?.id ?? line?.id;
    if (Number.isInteger(id) && id > 0) ids.add(id);
  }
  return [...ids];
}

// Le modèle LinkedIn d'une période : celui de la semaine pour une semaine (ou des dates sur sept jours au plus), celui du mois sinon.
export function linkedInModel(kind, range) {
  if (kind === 'semaine') return MODELS.semaine;
  if (kind === 'dates' && range && ecartEnJours(range.from, range.to) < 7) return MODELS.semaine;
  return MODELS.mois;
}

// Les mois que touche la période, chacun coupé aux bornes de celle-ci.
export function monthsOf(range) {
  const months = [];
  for (let first = premierDuMois(range.from); first <= range.to; first = ajouterMois(first, 1)) {
    const last = dernierDuMois(first);
    months.push({ from: first < range.from ? range.from : first, to: last > range.to ? range.to : last });
  }
  return months;
}

const wholeMonth = range => range.from === premierDuMois(range.from) && range.to === dernierDuMois(range.from);

// Les appels d'un format sur la période, un par fichier : { modele, format, lignes, periode: { du, au, libelle }, nom }. `name` : l'agenda ou la table (le début du nom du
// fichier, comme pour le .ics) ; `detailTag` : le mot qui distingue le PDF détaillé (« détaillé »). Les mois sans événement de la table ne font pas d'image.
export function planCalls({ format, kind, range, lines, language, name = '', detailTag = '' }) {
  if (!range || !PP_FORMATS.includes(format)) return [];
  const call = (part, partKind, modele) => {
    const libelle = periodName(partKind, part, language);
    const nom = [name, libelle, format === 'detail' ? detailTag : ''].map(s => String(s ?? '').trim()).filter(Boolean).join(' ').slice(0, 120).trim();
    return { modele, format: FILE_FORMAT[format], lignes: rowIdsOf(linesIn(lines, part)), periode: { du: part.from, au: part.to, libelle }, nom };
  };
  if (format === 'detail') return [call(range, kind, MODELS.detail)];
  const model = linkedInModel(kind, range);
  const months = monthsOf(range);
  if (format === 'pdf' || model === MODELS.semaine || months.length === 1) return [call(range, kind, model)];
  return months.map(part => call(part, wholeMonth(part) ? 'mois' : 'dates', MODELS.mois)).filter(one => one.lignes.length);
}

// Pourquoi ces appels ne peuvent pas partir (une clé de texte), ou null.
export function planProblem(calls) {
  if (!calls.length || calls.every(one => !one.lignes.length)) return 'export.ppNoRows';
  if (calls.length > FILES_MAX) return 'export.ppTooLong';
  if (calls.some(one => one.lignes.length > LINES_MAX)) return 'export.ppTooMany';
  return null;
}

// Le programme d'un macro-événement (demande du coordinateur du 04/12 : « on ne laisse pas tomber une fonction ») : le modèle `agenda-programme` fait une page par ligne de
// `Calendrier_Macros` et y met les événements publiés de `Calendrier_Events` dont la Référence `Macro` la désigne. L'appel porte donc la table des macros et la seule ligne de la
// macro cochée (la période du calendrier n'y est pour rien) ; `periode` : ses dates. `picked` : { colId, item: { id, name, start, end } } (pickedMacro, grist/macros.js), ou null.
export const PROGRAMME_COLUMN = 'Macro';

// Pourquoi le programme ne peut pas partir (une clé de texte), ou null : aucune macro cochée seule, ou une macro que le modèle ne lit pas (une autre table que celles d'un agenda).
export function programmeProblem(picked, { tableId, target }) {
  if (!picked?.item) return 'export.programmeNone';
  return tableId === EVENTS_TABLE && picked.colId === PROGRAMME_COLUMN && target === MACROS_TABLE ? null : 'export.programmeOther';
}

export function planProgramme(picked, { language, nom = '' } = {}) {
  const item = picked?.item;
  if (!item || !Number.isInteger(item.id) || item.id < 1) return [];
  return [{ modele: MODELS.programme, format: 'pdf', table: MACROS_TABLE, lignes: [item.id],
    periode: { du: item.start, au: item.end, libelle: spanText(item, language) }, nom: String(nom).trim().slice(0, 120).trim() }];
}
