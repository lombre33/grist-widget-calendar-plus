// Les dates telles que les bulles les écrivent (maquette v4.1) : « mardi 24 novembre 2026 · 14 h – 16 h », « mercredi 25 novembre · 16 h – 17 h », « Tuesday, November 24, 2026 · 2 PM –
// 4 PM ». Les heures sont écrites comme le module les écrit avec `formatHeure: 'lisible'`, avec des espaces insécables. Pur : aucun DOM.
const NBSP = ' ';
const pad = n => String(n).padStart(2, '0');

export const minutesOf = moment => (typeof moment === 'string' && moment.length >= 16 ? Number(moment.slice(11, 13)) * 60 + Number(moment.slice(14, 16)) : null);
export const dayOf = moment => (typeof moment === 'string' ? moment.slice(0, 10) : null);
export const hhmm = minutes => `${pad(Math.floor(minutes / 60) % 24)}:${pad(minutes % 60)}`;

export function readableHour(minutes, language) {
  const hour = Math.floor(minutes / 60) % 24;
  const minute = minutes % 60;
  if (language === 'en') return `${hour % 12 || 12}${minute ? `:${pad(minute)}` : ''}${NBSP}${hour < 12 ? 'AM' : 'PM'}`;
  return `${hour}${NBSP}h${minute ? `${NBSP}${pad(minute)}` : ''}`;
}

const at = day => new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10))));
const formatDay = (day, language, withYear) => new Intl.DateTimeFormat(language === 'en' ? 'en' : 'fr', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: withYear ? 'numeric' : undefined }).format(at(day));
export const longDay = (day, language, { withYear = true } = {}) => formatDay(day, language, withYear);
// Le jour de la semaine seul (« vendredi », « Friday »), écrit à côté du champ de date que le navigateur affiche en chiffres.
export const weekdayOf = (day, language) => (/^\d{4}-\d{2}-\d{2}$/.test(day ?? '') ? new Intl.DateTimeFormat(language === 'en' ? 'en' : 'fr', { timeZone: 'UTC', weekday: 'long' }).format(at(day)) : '');

// La ligne de la fiche d'un événement (ligne du module : debut, fin en AAAA-MM-JJ ou AAAA-MM-JJTHH:mm). words : { allDay, noDate } dans la langue de la page.
export function eventWhen({ debut, fin }, language, words) {
  if (!debut) return words.noDate;
  const [start, end] = [minutesOf(debut), minutesOf(fin)];
  const [first, last] = [dayOf(debut), dayOf(fin) ?? dayOf(debut)];
  if (start === null) return `${longDay(first, language)}${last > first ? ` → ${longDay(last, language)}` : ''} · ${words.allDay}`;
  if (last > first) return `${longDay(first, language)}, ${readableHour(start, language)} → ${longDay(last, language)}${end === null ? '' : `, ${readableHour(end, language)}`}`;
  return `${longDay(first, language)} · ${readableHour(start, language)}${end === null || end === start ? '' : ` – ${readableHour(end, language)}`}`;
}

// Une date courte pour les avis (« mer. 25 nov., 10 h », « Wed, Nov 25, 10 AM ») : celle de la maquette après un déplacement.
export function shortWhen(moment, language) {
  const day = dayOf(moment);
  if (!day) return '';
  const text = new Intl.DateTimeFormat(language === 'en' ? 'en' : 'fr', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' }).format(at(day));
  const minutes = minutesOf(moment);
  return minutes === null ? text : `${text}, ${readableHour(minutes, language)}`;
}
