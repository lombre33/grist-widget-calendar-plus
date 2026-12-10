// « Réserver » (consigne 020 de GFS, décision du porteur du 09/12/2026 : « Oui, avec la salle et le créneau ») : depuis la fiche d'une salle libre de l'annuaire des lieux, GFS ouvre
// l'app avec `reservation: { lieu: { nom, table, ligne }, debut, fin }` (`debut` et `fin` en secondes UTC). L'app prépare la création d'un événement, déjà remplie (début, fin, salle),
// et n'écrit rien sans le geste de la personne ; à l'écriture, elle revérifie que la salle est encore libre. Pur : aucun DOM, aucun Grist.
import { normalizeReservation } from '../../kit/js/person-message.js';
import { intervallesDeSerie } from '../../kit/js/calendrier/noyau/repetitions.js';
import { baseType, fromGrist, timeZoneOf, toGrist } from '../grist/dates.js';
import { refValues } from '../grist/tags.js';
import { repeatColumnsOf } from '../repeat/repeat-model.js';

// La réservation d'une ouverture de GFS (`GfsLink.opening()` ou `onOpen`) : { lieu: { nom, table, ligne }, debut, fin }, ou null quand l'ouverture n'en porte pas (ou une forme illisible).
export const reservationOf = opening => normalizeReservation(opening?.reservation);

// Le créneau en dates du module, dans le fuseau de la colonne Début (`zone`, « AAAA-MM-JJTHH:mm ») ; null quand la colonne ne garde pas l'heure (une colonne Date : pas de fuseau).
export function slotOf(reservation, zone) {
  if (!zone || !reservation) return null;
  const type = `DateTime:${zone}`;
  const [debut, fin] = [fromGrist(reservation.debut, type), fromGrist(reservation.fin, type)];
  return debut && fin ? { debut, fin } : null;
}

// Où poser la salle : la Référence de la bulle qui vise la table des lieux que GFS a dite (`lieu.table`) et qui propose la salle (`lieu.ligne`, jamais le nom). { colId, label, value }
// (`value` : le numéro, ou [numéro] pour une Liste de références), ou null : GFS ne connaît pas la ligne, aucune Référence ne vise cette table (une autre table : on ignore la salle
// plutôt que de poser une ligne d'ailleurs), ou la salle n'est pas offerte par l'agenda.
export function roomPreset(fields = [], lieu = null) {
  if (!lieu?.table || !Number.isInteger(lieu.ligne)) return null;
  for (const field of fields) {
    if (!['ref', 'refs'].includes(field.kind) || field.target !== lieu.table) continue;
    if (!(field.choices ?? []).some(choice => choice.value === lieu.ligne)) continue;
    return { colId: field.colId, label: field.label, value: field.kind === 'refs' ? [lieu.ligne] : lieu.ligne };
  }
  return null;
}

// Les salles que la bulle pose dans `colId` (un numéro ou une liste) : les numéros de lignes.
const roomsOf = value => [].concat(value ?? []).filter(id => Number.isInteger(id) && id > 0);

// La salle est-elle déjà prise sur le créneau ? `rows` : les lignes vivantes de la table des événements, lues à l'instant de l'écriture ; `columns` : ses colonnes ; `mapping` : titre,
// début, fin. `colId` : la Référence vers les lieux ; `value` : la salle choisie (numéro ou liste) ; `debut` et `fin` : le créneau en dates du module. Rend { titre, debut, fin }
// (le passage qui gêne, en secondes UTC) et `room` (la salle prise : son numéro), ou null. Même règle que GFS (11.23) : seuls les événements avec heures comptent ; une série compte par tous ses passages (règle du kit,
// intervallesDeSerie), une règle illisible compte une fois ; deux événements qui se touchent (l'un finit quand l'autre commence) ne se gênent pas.
export function roomConflict({ rows = [], columns = [], mapping = {}, colId, value, debut, fin }) {
  const [start, end] = [columns.find(c => c.id === mapping.start), columns.find(c => c.id === mapping.end)];
  const column = columns.find(c => c.id === colId);
  const wanted = new Set(roomsOf(value));
  if (!start || !end || !column || !wanted.size || baseType(start.type) !== 'DateTime' || baseType(end.type) !== 'DateTime') return null;
  const [from, to] = [toGrist(debut, start.type), toGrist(fin, start.type)];
  if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) return null;
  const { rule, until } = repeatColumnsOf(columns);
  const fuseau = timeZoneOf(start.type);
  for (const row of rows) {
    if (!refValues(row[colId], column).some(id => wanted.has(id))) continue;
    const [first, last] = [row[start.id], row[end.id]];
    if (!(Number.isFinite(first) && first > 0 && Number.isFinite(last) && last > first)) continue;
    const series = intervallesDeSerie({ debut: first, fin: last, fuseau, regle: rule ? row[rule.id] : '', jusquau: until ? row[until.id] : null }, { de: from, a: to });
    const hit = (series?.intervalles ?? [{ debut: first, fin: last }]).find(passage => passage.debut < to && passage.fin > from);
    if (hit) return { titre: String(row[mapping.title] ?? '').trim(), room: refValues(row[colId], column).find(id => wanted.has(id)), ...hit };
  }
  return null;
}

// Ce qui empêche de préparer la réservation, ou null : une clé de texte. `info` : ce que dit la bulle de création (creationInfo) ; `readOnly` : la raison du refus d'écrire, ou null.
export function reservationProblem({ info, readOnly = null }) {
  if (!info) return 'reserve.notReady';
  if (readOnly) return readOnly;
  return info.timed ? null : 'reserve.noHour';
}
