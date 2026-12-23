// Les tables superposées (V2 du plan, « plusieurs sources superposées » ; idée d'Antoine du 02/12/2026 : les tâches de Tuesday posées sur l'agenda). Une autre table du document
// se montre par-dessus celle qu'on lit, d'une seule couleur. Deux lectures : par les noms de colonnes (Titre, Début…), en lecture seule ; ou, quand Tuesday a un projet pour cette table
// (registre `Tuesday_Projects`, tuesday.js), par la correspondance de Tuesday, et ses tâches se déplacent (leurs dates, jamais une date inventée). Le choix est un réglage de la vue
// (`cal_overlays`), écrit au seul geste de la personne. Pur : aucun Grist, aucun DOM.
import { EVENTS_TABLE } from './agenda-files.js';
import { recognize, verify } from './mapping.js';
import { isOwnTable } from './model.js';
import { toLines } from './entries.js';
import { TUESDAY_TABLE, readTuesday, usableProject } from './tuesday.js';

export const OPTION_OVERLAYS = 'cal_overlays';
export const MAX_OVERLAYS = 3;

// L'identifiant d'un événement superposé : « Table:7 ». Ceux de la table lue restent des nombres : aucun mélange possible.
export const overlayId = (tableId, rowId) => `${tableId}:${rowId}`;

// { tableId, rowId } pour un identifiant superposé, null pour un nombre ou un texte qui n'en est pas un.
export function splitId(id) {
  if (typeof id !== 'string') return null;
  const at = id.lastIndexOf(':');
  const rowId = Number(id.slice(at + 1));
  return at > 0 && Number.isInteger(rowId) && rowId > 0 ? { tableId: id.slice(0, at), rowId } : null;
}

// La liste enregistrée, nettoyée : des noms de table, sans double, trois au plus.
export function cleanOverlays(raw) {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter(id => typeof id === 'string' && id.trim()))].slice(0, MAX_OVERLAYS);
}

// La liste après avoir coché (`on` vrai) ou décoché une table ; undefined quand rien ne change ou que la limite est atteinte.
export function withOverlay(list, tableId, on) {
  const current = cleanOverlays(list);
  if (on === current.includes(tableId)) return undefined;
  if (!on) return current.filter(id => id !== tableId);
  return current.length < MAX_OVERLAYS ? [...current, tableId] : undefined;
}

// Les colonnes reconnues par leur nom. Une table de tâches n'a souvent qu'une Échéance (reconnue comme Fin) : elle sert alors de Début, la tâche se pose sur son jour.
export function overlayMapping(columns) {
  const { mapping } = recognize(columns);
  return !mapping.start && mapping.end ? { ...mapping, start: mapping.end, end: null } : mapping;
}

// Pourquoi une table ne peut pas se superposer (une clé de texte), ou null. mainTable : la table lue ; chosen : la liste enregistrée ; projects : les projets de Tuesday
// (tuesday.js) : une table qu'ils savent lire se superpose même si ses noms de colonnes ne sont pas reconnus.
export function overlayProblem(model, mainTable, tableId, chosen = [], projects = []) {
  if (tableId === mainTable) return 'overlay.main';
  const table = model?.tables?.[tableId];
  if (!table) return 'overlay.gone';
  if (!usableProject(projects, tableId, table.columns) && !verify(overlayMapping(table.columns), table.columns).ok) return 'overlay.noColumns';
  if (!cleanOverlays(chosen).includes(tableId) && cleanOverlays(chosen).length >= MAX_OVERLAYS) return 'overlay.limit';
  return null;
}

// Ce qui n'est pas une table d'événements à superposer : les tables que Calendrier+ et GFS tiennent, et les projets de Tuesday (recette du 04/12). La table commune des agendas en est une,
// sauf depuis un agenda : elle est alors celle qu'on lit (`common` : le menu dit « Les événements des agendas », jamais son nom technique ; audit du 23/12/2026).
const proposed = (tableId, mainTable) => (tableId === EVENTS_TABLE ? tableId !== mainTable : tableId !== TUESDAY_TABLE && !isOwnTable(tableId));

// Les lignes du menu « Superposer une table » : chaque table du document, cochée si elle est superposée, grisée avec sa raison sinon. La table lue vient en tête, grisée ; les
// tâches de Tuesday (`tuesday: true`, `label` : le nom de leur projet) viennent juste après.
export function overlayChoices(model, mainTable, chosen, projects = []) {
  const list = cleanOverlays(chosen);
  const projectOf = tableId => usableProject(projects, tableId, model?.tables?.[tableId]?.columns ?? []);
  const rank = tableId => (tableId === mainTable ? 0 : projectOf(tableId) ? 1 : 2);
  return Object.keys(model?.tables ?? {}).filter(tableId => proposed(tableId, mainTable) || list.includes(tableId))
    .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
    .map(tableId => {
      const project = projectOf(tableId);
      return { tableId, on: list.includes(tableId), problem: list.includes(tableId) ? null : overlayProblem(model, mainTable, tableId, list, projects),
        ...(project && tableId !== mainTable ? { label: project.name || tableId, tuesday: true } : {}), ...(tableId === EVENTS_TABLE ? { common: true } : {}) };
    });
}

// Une table superposée lue : ses lignes en lignes du module, non modifiables, d'identifiant « Table:id », de la couleur donnée (une par source) ; { tableId, mapping, rows, lines,
// unreadable }. Sans Titre ou Début reconnus : aucune ligne, et `problem` le dit.
// Avec le projet de Tuesday qui la lit (`project`, tuesday.js) : ses tâches, modifiables (leurs dates s'écrivent), de la couleur de leur statut, sous le nom du projet (`label`) ;
// `refLabels` et `groupLabels` : le texte des Références du responsable et du groupe.
export function readOverlay(rows, { tableId, columns, refLabels = null, placeLabels = null, groupLabels = null, tint = null, project = null }) {
  if (project) {
    const read = readTuesday(rows, { project, columns, refLabels, groupLabels });
    const lines = read.lines.map(line => ({ ...line, id: overlayId(tableId, line.id), source: tableId }));
    return { tableId, mapping: read.mapping, rows, lines, unreadable: read.unreadable, problem: read.problem, label: project.name || tableId, tuesday: project };
  }
  const mapping = overlayMapping(columns);
  if (!verify(mapping, columns).ok) return { tableId, mapping, rows: [], lines: [], unreadable: 0, problem: 'overlay.noColumns' };
  const read = toLines(rows, { mapping, columns, refLabels, placeLabels, canMove: false });
  const lines = read.lines.map(line => ({ ...line, id: overlayId(tableId, line.id), modifiable: false, couleur: tint ?? line.couleur, source: tableId }));
  return { tableId, mapping, rows, lines, unreadable: read.unreadable, problem: null };
}
