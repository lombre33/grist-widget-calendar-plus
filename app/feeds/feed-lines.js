// Des événements d'un agenda lu (ics-read.js) aux lignes du module : les répétitions (RRULE les plus courantes, EXDATE, RDATE, occurrences modifiées) dépliées sur une
// fenêtre de dates, les heures placées dans le fuseau du calendrier, tout en lecture seule. Pur : aucun réseau, aucun DOM.
import { partsInZone, toGrist } from '../grist/dates.js';

const DAY = 86400;
const WEEKDAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
export const MAX_OCCURRENCES = 500;
const pad = (n, size = 2) => String(n).padStart(size, '0');

const dayNumber = ({ y, m, d }) => Date.UTC(y, m - 1, d) / 1000 / DAY;
const fromDayNumber = n => { const t = new Date(n * DAY * 1000); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }; };
const dayText = ({ y, m, d }) => `${pad(y, 4)}-${pad(m)}-${pad(d)}`;
const daysInMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const withDay = (time, day) => ({ ...time, ...day });

// La règle « FREQ=WEEKLY;BYDAY=MO,WE;COUNT=10 » en objet ; null si la fréquence n'est pas lue (HOURLY et plus fin : laissées, l'événement garde sa première date).
export function readRule(text) {
  const parts = Object.fromEntries(String(text ?? '').split(';').map(p => p.split('=')).filter(p => p.length === 2).map(([k, v]) => [k.toUpperCase(), v]));
  if (!['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].includes(parts.FREQ)) return null;
  const byDay = (parts.BYDAY ?? '').split(',').filter(Boolean).map(v => /^([+-]?\d+)?(SU|MO|TU|WE|TH|FR|SA)$/.exec(v.toUpperCase())).filter(Boolean).map(m => ({ n: m[1] ? Number(m[1]) : 0, day: WEEKDAYS.indexOf(m[2]) }));
  const numbers = key => (parts[key] ?? '').split(',').filter(Boolean).map(Number).filter(Number.isInteger);
  return { freq: parts.FREQ, interval: Math.max(1, Number(parts.INTERVAL) || 1), count: parts.COUNT ? Number(parts.COUNT) : null, until: parts.UNTIL ?? null, byDay, byMonthDay: numbers('BYMONTHDAY'), byMonth: numbers('BYMONTH') };
}

// Les jours d'un mois que la règle désigne (BYDAY avec ou sans rang, BYMONTHDAY), triés.
function monthDays(y, m, rule, start) {
  const last = daysInMonth(y, m);
  if (rule.byMonthDay.length) return rule.byMonthDay.map(n => (n < 0 ? last + 1 + n : n)).filter(n => n >= 1 && n <= last).sort((a, b) => a - b);
  if (!rule.byDay.length) return start.d <= last ? [start.d] : [];
  const days = [];
  for (const { n, day } of rule.byDay) {
    const matching = [];
    for (let d = 1; d <= last; d += 1) if (new Date(Date.UTC(y, m - 1, d)).getUTCDay() === day) matching.push(d);
    if (!n) days.push(...matching); else { const pick = n > 0 ? matching[n - 1] : matching[matching.length + n]; if (pick) days.push(pick); }
  }
  return [...new Set(days)].sort((a, b) => a - b);
}

// Les jours candidats d'une période (la n-ième depuis le début), dans l'ordre.
function periodDays(rule, start, index) {
  const first = dayNumber(start);
  if (rule.freq === 'DAILY') return [fromDayNumber(first + index * rule.interval)];
  if (rule.freq === 'WEEKLY') {
    const monday = first - ((new Date(first * DAY * 1000).getUTCDay() + 6) % 7) + index * 7 * rule.interval;
    const wanted = rule.byDay.length ? rule.byDay.map(b => b.day) : [new Date(first * DAY * 1000).getUTCDay()];
    return [0, 1, 2, 3, 4, 5, 6].map(i => monday + i).filter(n => wanted.includes(new Date(n * DAY * 1000).getUTCDay())).map(fromDayNumber);
  }
  if (rule.freq === 'MONTHLY') {
    const total = start.y * 12 + start.m - 1 + index * rule.interval;
    const [y, m] = [Math.floor(total / 12), (total % 12) + 1];
    return monthDays(y, m, rule, start).map(d => ({ y, m, d }));
  }
  const y = start.y + index * rule.interval;
  const months = rule.byMonth.length ? rule.byMonth : [start.m];
  return months.flatMap(m => (rule.byDay.length || rule.byMonthDay.length ? monthDays(y, m, rule, start) : start.d <= daysInMonth(y, m) ? [start.d] : []).map(d => ({ y, m, d })));
}

const untilDay = until => { const m = /^(\d{4})(\d{2})(\d{2})/.exec(until ?? ''); return m ? dayNumber({ y: +m[1], m: +m[2], d: +m[3] }) : Infinity; };

// Les débuts (heures murales) d'un événement, de son premier jour jusqu'à `to` (numéro de jour), `max` au plus. Sans règle lue : le seul début, plus les RDATE.
export function occurrences(event, { to, max = MAX_OCCURRENCES } = {}) {
  const startDay = dayNumber(event.start);
  const rule = event.rrule ? readRule(event.rrule) : null;
  const out = [event.start];
  if (rule) {
    const until = Math.min(untilDay(rule.until), to ?? Infinity);
    let count = 1;
    for (let index = 0; index < 5000 && out.length < max; index += 1) {
      const days = periodDays(rule, event.start, index).filter(day => dayNumber(day) > startDay);
      if (!days.length && dayNumber(periodDays(rule, event.start, index)[0] ?? event.start) > until) break;
      let stop = false;
      for (const day of days) {
        if (dayNumber(day) > until || (rule.count && count >= rule.count)) { stop = true; break; }
        out.push(withDay(event.start, day));
        count += 1;
      }
      if (stop) break;
    }
  }
  const excluded = new Set(event.exdates.map(dayText));
  const extra = event.rdates.filter(r => dayNumber(r) <= (to ?? Infinity)).map(r => (r.allDay === event.start.allDay ? r : withDay(event.start, r)));
  return [...out, ...extra].filter(time => !excluded.has(dayText(time))).slice(0, max);
}

// L'instant (secondes UTC) d'une heure murale : en UTC, dans son TZID, sinon dans le fuseau de l'agenda (`fallback`).
export function instantOf(time, fallback) {
  if (time.utc) return Date.UTC(time.y, time.m - 1, time.d, time.h, time.mi, time.s) / 1000;
  const zone = time.zone ?? fallback ?? 'UTC';
  return toGrist(`${dayText(time)}T${pad(time.h)}:${pad(time.mi)}`, `DateTime:${zone}`) + time.s;
}

const moduleText = (seconds, zone) => { const p = partsInZone(seconds, zone); return `${pad(p.year, 4)}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`; };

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
    if (starts.length >= MAX_OCCURRENCES) cut = true;
    for (const start of starts) {
      const changed = overrides.get(keyOf(event.uid, start));
      if (changed) { overrides.delete(keyOf(event.uid, start)); if (!changed.cancelled) push(changed, changed.start); continue; }
      if (!event.cancelled) push(event, start);
    }
  }
  for (const orphan of overrides.values()) if (!orphan.cancelled) push(orphan, orphan.start);
  return { lines, cut };
}
