// Des événements d'un agenda lu (ics-read.js) aux lignes du module : les répétitions (RRULE les plus courantes, EXDATE, RDATE, occurrences modifiées) dépliées sur une
// fenêtre de dates avec la règle du kit (noyau/repetitions.js : GFS et Calendrier+ comptent pareil, consigne 021), les heures placées dans le fuseau du calendrier, tout en lecture seule. Pur : aucun réseau, aucun DOM.
import { OCCURRENCES_MAX, occurrences } from '../../kit/js/calendrier/noyau/repetitions.js';
import { partiesDansFuseau } from '../../kit/js/calendrier/noyau/fuseaux.js';
import { toGrist } from '../grist/dates.js';

const DAY = 86400;
const pad = (n, size = 2) => String(n).padStart(size, '0');

const dayNumber = ({ y, m, d }) => Date.UTC(y, m - 1, d) / 1000 / DAY;
const fromDayNumber = n => { const t = new Date(n * DAY * 1000); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }; };
const dayText = ({ y, m, d }) => `${pad(y, 4)}-${pad(m)}-${pad(d)}`;

// L'instant (secondes UTC) d'une heure murale : en UTC, dans son TZID, sinon dans le fuseau de l'agenda (`fallback`).
export function instantOf(time, fallback) {
  if (time.utc) return Date.UTC(time.y, time.m - 1, time.d, time.h, time.mi, time.s) / 1000;
  const zone = time.zone ?? fallback ?? 'UTC';
  return toGrist(`${dayText(time)}T${pad(time.h)}:${pad(time.mi)}`, `DateTime:${zone}`) + time.s;
}

const moduleText = (seconds, zone) => { const p = partiesDansFuseau(seconds, zone); return `${pad(p.annee, 4)}-${pad(p.mois)}-${pad(p.jour)}T${pad(p.heure)}:${pad(p.minute)}`; };

// Début et fin d'une occurrence dans le fuseau `zone` : { debut, fin, avecHeure }. Journée entière : fin = dernier jour (DTEND est exclusif), null pour un seul jour.
function placed(event, start, { zone, calendarZone }) {
  if (start.allDay) {
    const days = event.end?.allDay ? Math.max(1, dayNumber(event.end) - dayNumber(event.start)) : event.duration ? Math.max(1, Math.round(event.duration / DAY)) : 1;
    return { debut: dayText(start), fin: days > 1 ? dayText(fromDayNumber(dayNumber(start) + days - 1)) : null, avecHeure: false };
  }
  const at = instantOf(start, calendarZone);
  const length = event.end && !event.end.allDay ? instantOf(event.end, calendarZone) - instantOf(event.start, calendarZone) : event.duration ?? 0;
  return { debut: moduleText(at, zone), fin: length > 0 ? moduleText(at + length, zone) : null, avecHeure: true };
}

const keyOf = (uid, time) => `${uid}\u0000${dayText(time)}`;

// Les lignes du module d'un agenda lu : { lines, cut } ; `cut` : vrai quand un événement répété a été coupé à `max` occurrences. feedId : l'identifiant de l'agenda (« ics:1 ») ;
// zone : le fuseau du calendrier ; from, to : la fenêtre (« AAAA-MM-JJ ») ; name : le nom de l'agenda, montré comme catégorie.
export function feedLines(parsed, { feedId, zone = 'UTC', from, to, name = '' }) {
  const [low, high] = [from, to].map(day => (day ? dayNumber({ y: +day.slice(0, 4), m: +day.slice(5, 7), d: +day.slice(8, 10) }) : null));
  const overrides = new Map(parsed.events.filter(e => e.recurrence).map(e => [keyOf(e.uid, e.recurrence), e]));
  const lines = [];
  let cut = false;
  const push = (event, start) => {
    const when = placed(event, start, { zone, calendarZone: parsed.zone });
    const lastDay = (when.fin ?? when.debut).slice(0, 10);
    if ((low !== null && lastDay < from) || (high !== null && when.debut.slice(0, 10) > to)) return;
    lines.push({ id: `${feedId}:${lines.length + 1}`, titre: event.summary, ...when, lieu: event.location, description: event.description, categorie: name, responsables: [], couleur: null, modifiable: false, source: feedId });
  };
  for (const event of parsed.events.filter(e => !e.recurrence)) {
    const starts = occurrences(event, { to: high ?? undefined });
    if (starts.length >= OCCURRENCES_MAX) cut = true;
    for (const start of starts) {
      const changed = overrides.get(keyOf(event.uid, start));
      if (changed) { overrides.delete(keyOf(event.uid, start)); if (!changed.cancelled) push(changed, changed.start); continue; }
      if (!event.cancelled) push(event, start);
    }
  }
  for (const orphan of overrides.values()) if (!orphan.cancelled) push(orphan, orphan.start);
  return { lines, cut };
}
