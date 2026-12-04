// Les tables superposées (V2 du plan, « plusieurs sources superposées » ; idée d'Antoine du 02/12/2026 : les tâches de Tuesday posées sur l'agenda). Une autre table du document
// se montre par-dessus celle qu'on lit, d'une seule couleur, en lecture seule : ses colonnes sont reconnues par leur nom (Titre, Début…), rien ne s'y écrit. Le choix est un
// réglage de la vue (`cal_overlays`), écrit au seul geste de la personne. Pur : aucun Grist, aucun DOM.
import { recognize, verify } from './mapping.js';
import { toLines } from './entries.js';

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

// Pourquoi une table ne peut pas se superposer (une clé de texte), ou null. mainTable : la table lue ; chosen : la liste enregistrée.
export function overlayProblem(model, mainTable, tableId, chosen = []) {
  if (tableId === mainTable) return 'overlay.main';
  const table = model?.tables?.[tableId];
  if (!table) return 'overlay.gone';
  if (!verify(overlayMapping(table.columns), table.columns).ok) return 'overlay.noColumns';
  if (!cleanOverlays(chosen).includes(tableId) && cleanOverlays(chosen).length >= MAX_OVERLAYS) return 'overlay.limit';
  return null;
}

const NOT_EVENTS = ['Calendrier_Agendas', 'Calendrier_Macros'];

// Les lignes du menu « Superposer une table » : chaque table du document, cochée si elle est superposée, grisée avec sa raison sinon. La table lue vient en tête, grisée.
export function overlayChoices(model, mainTable, chosen) {
  const list = cleanOverlays(chosen);
  // Les tables des agendas et des macro-événements ne sont pas des tables d'événements à superposer (recette du 04/12) : elles ne sont pas proposées.
  return Object.keys(model?.tables ?? {}).filter(tableId => !NOT_EVENTS.includes(tableId))
    .sort((a, b) => Number(b === mainTable) - Number(a === mainTable) || a.localeCompare(b))
    .map(tableId => ({ tableId, on: list.includes(tableId), problem: list.includes(tableId) ? null : overlayProblem(model, mainTable, tableId, list) }));
}

// Une table superposée lue : ses lignes en lignes du module, non modifiables, d'identifiant « Table:id », de la couleur donnée (une par source) ; { tableId, mapping, rows, lines,
// unreadable }. Sans Titre ou Début reconnus : aucune ligne, et `problem` le dit.
export function readOverlay(rows, { tableId, columns, refLabels = null, placeLabels = null, tint = null }) {
  const mapping = overlayMapping(columns);
  if (!verify(mapping, columns).ok) return { tableId, mapping, rows: [], lines: [], unreadable: 0, problem: 'overlay.noColumns' };
  const read = toLines(rows, { mapping, columns, refLabels, placeLabels, canMove: false });
  const lines = read.lines.map(line => ({ ...line, id: overlayId(tableId, line.id), modifiable: false, couleur: tint ?? line.couleur, source: tableId }));
  return { tableId, mapping, rows, lines, unreadable: read.unreadable, problem: null };
}
