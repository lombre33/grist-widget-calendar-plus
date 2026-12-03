// La bulle de création (maquette v4.1, lot C) : ce que la personne est en train de créer, et ce qui part vers Grist. Le jour vient du geste (une case, un créneau, le bouton Créer),
// la durée des pastilles 30 min, 1 h, 1 h 30, 2 h ou Journée, ou des heures tapées à la main (retour du 03/12). Pur : aucun DOM, aucun Grist.
import { ajouterJours } from '../../kit/js/calendrier/noyau/dates.js';
import { dayOf, hhmm, longDay, minutesOf, readableHour } from './when.js';

export const DURATIONS = Object.freeze([30, 60, 90, 120]);
const DEFAULT_MINUTES = 60;
// L'heure prise quand on passe de « Journée » à une durée sans heure de départ (maquette : 10 h).
export const DEFAULT_START = 10 * 60;

// request : { debut, fin } donnés par le module (onCreer) ou par le bouton Créer ; timed : la colonne Début garde l'heure (DateTime).
export function draftFrom({ debut, fin }, { timed }) {
  const day = dayOf(debut);
  const start = timed ? minutesOf(debut) : null;
  const end = minutesOf(fin);
  let duration = DEFAULT_MINUTES;
  if (start !== null && end !== null) {
    const span = (dayOf(fin) > day ? 1440 : 0) + end - start;
    if (span > 0) duration = span;
  }
  return { day, minute: start, origin: start, duration };
}

// Une pastille : une durée (minutes) ou 0 pour « Journée ».
export function pickDuration(draft, minutes) {
  if (!minutes) return { ...draft, minute: null };
  return { ...draft, minute: draft.minute ?? draft.origin ?? DEFAULT_START, duration: minutes };
}

// L'heure de début tapée à la main : la durée reste, la fin suit (comme dans Google Agenda) ; null pour un champ vidé ou illisible (la bulle le dit et garde l'heure d'avant).
export function setStart(draft, minutes) {
  return minutes === null ? null : { ...draft, minute: minutes, origin: minutes };
}

// L'heure de fin tapée à la main : la durée devient l'écart avec le début (celui du geste, ou 10 h depuis « Journée ») ; null quand elle ne vient pas après lui le même jour (la
// bulle le dit et garde l'heure d'avant).
export function setEnd(draft, minutes) {
  if (minutes === null) return null;
  const start = draft.minute ?? draft.origin ?? DEFAULT_START;
  return minutes > start ? { ...draft, minute: start, duration: minutes - start } : null;
}

// Les valeurs des deux champs d'heure (« HH:MM ») ; vides pour une journée.
export const draftTimes = draft => (draft.minute === null ? { start: '', end: '' } : { start: hhmm(draft.minute), end: hhmm((draft.minute + draft.duration) % 1440) });

export const isPicked = (draft, minutes) => (minutes ? draft.minute !== null && draft.duration === minutes : draft.minute === null);

// Ce qui part vers Grist : { debut, fin }, la fin pouvant tomber le lendemain.
export function requestOf(draft) {
  if (draft.minute === null) return { debut: draft.day, fin: draft.day };
  const end = draft.minute + draft.duration;
  return { debut: `${draft.day}T${hhmm(draft.minute)}`, fin: `${ajouterJours(draft.day, Math.floor(end / 1440))}T${hhmm(end % 1440)}` };
}

// « mercredi 25 novembre · 16 h – 17 h », ou « · journée » ; sans colonne Fin (`withEnd: false`), seule l'heure de début s'écrit, et donc seule elle s'affiche.
export function draftWhen(draft, language, words, { withEnd = true } = {}) {
  const day = longDay(draft.day, language, { withYear: false });
  if (draft.minute === null) return `${day} · ${words.allDay}`;
  const start = readableHour(draft.minute, language);
  return withEnd ? `${day} · ${start} – ${readableHour((draft.minute + draft.duration) % 1440, language)}` : `${day} · ${start}`;
}
