// Lire un agenda .ics (RFC 5545) : celui d'un lien live (Google Agenda, Outlook et Microsoft 365, iCloud, Nextcloud, Proton…) ou d'un fichier. Idée d'Antoine du 02/12/2026 :
// « inclure un lien live, en acceptant tout type d'agenda existant ». Rend les événements en heures murales, sans rien convertir : `feed-lines.js` les place dans le fuseau voulu.
// Pur : aucun réseau, aucun DOM.

// Les noms de fuseau de Windows qu'Outlook et Exchange écrivent dans TZID, vers ceux de l'IANA (les plus courants ; un nom inconnu se lit dans le fuseau de l'agenda).
const WINDOWS_ZONES = {
  'Romance Standard Time': 'Europe/Paris', 'W. Europe Standard Time': 'Europe/Berlin', 'Central Europe Standard Time': 'Europe/Budapest', 'Central European Standard Time': 'Europe/Warsaw',
  'GMT Standard Time': 'Europe/London', 'Greenwich Standard Time': 'Atlantic/Reykjavik', 'UTC': 'UTC', 'Coordinated Universal Time': 'UTC', 'E. Europe Standard Time': 'Europe/Chisinau',
  'FLE Standard Time': 'Europe/Kiev', 'GTB Standard Time': 'Europe/Bucharest', 'Russian Standard Time': 'Europe/Moscow', 'Eastern Standard Time': 'America/New_York',
  'Central Standard Time': 'America/Chicago', 'Mountain Standard Time': 'America/Denver', 'Pacific Standard Time': 'America/Los_Angeles', 'Atlantic Standard Time': 'America/Halifax',
  'Tokyo Standard Time': 'Asia/Tokyo', 'China Standard Time': 'Asia/Shanghai', 'India Standard Time': 'Asia/Kolkata', 'AUS Eastern Standard Time': 'Australia/Sydney',
  'Reunion Standard Time': 'Indian/Reunion', 'SA Western Standard Time': 'America/La_Paz', 'Morocco Standard Time': 'Africa/Casablanca', 'W. Central Africa Standard Time': 'Africa/Lagos',
};

// Un fuseau que ce navigateur connaît, ou null.
export function knownZone(name) {
  const zone = WINDOWS_ZONES[name] ?? String(name ?? '').replace(/^\/[^/]*\/[^/]*\//, '').trim();
  if (!zone) return null;
  try { new Intl.DateTimeFormat('en-GB', { timeZone: zone }); return zone; } catch (error) { return null; }
}

// Les lignes dépliées (une ligne qui commence par une espace ou une tabulation continue la précédente).
export const unfold = text => String(text ?? '').replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n');

// « DTSTART;TZID=Europe/Paris:20261202T093000 » → { name: 'DTSTART', params: { TZID: 'Europe/Paris' }, value: '20261202T093000' }. Les deux-points entre guillemets ne coupent pas.
export function readProperty(line) {
  let quoted = false;
  let at = -1;
  for (let i = 0; i < line.length; i += 1) {
    if (line[i] === '"') quoted = !quoted;
    else if (line[i] === ':' && !quoted) { at = i; break; }
  }
  if (at < 0) return null;
  const [name, ...rest] = line.slice(0, at).split(';');
  const params = {};
  for (const part of rest) {
    const eq = part.indexOf('=');
    if (eq > 0) params[part.slice(0, eq).toUpperCase()] = part.slice(eq + 1).replace(/^"|"$/g, '');
  }
  return { name: name.toUpperCase(), params, value: line.slice(at + 1) };
}

export const unescapeText = text => String(text ?? '').replace(/\\([\\;,nN])/g, (_, c) => (c === 'n' || c === 'N' ? '\n' : c));

// Une date ou un moment : { y, m, d, h, mi, s, allDay, utc, zone }. `zone` : le TZID connu, sinon null (l'heure se lit alors dans le fuseau de l'agenda). null si illisible.
export function readTime({ params, value }) {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(String(value ?? '').trim());
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const check = new Date(Date.UTC(y, mo - 1, d));
  if (check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) return null;
  const allDay = m[4] === undefined;
  return { y, m: mo, d, h: allDay ? 0 : Number(m[4]), mi: allDay ? 0 : Number(m[5]), s: allDay ? 0 : Number(m[6] ?? 0), allDay, utc: Boolean(m[7]), zone: m[7] || allDay ? null : knownZone(params?.TZID) };
}

// La durée « P1DT2H30M » en secondes (une semaine « P2W »), ou null.
export function readDuration(text) {
  const m = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(String(text ?? '').trim());
  if (!m || m[0].replace(/[+-]?P|T/g, '') === '') return null;
  const n = i => Number(m[i] ?? 0);
  return (m[1] === '-' ? -1 : 1) * (((n(2) * 7 + n(3)) * 24 + n(4)) * 3600 + n(5) * 60 + n(6));
}

const listOfTimes = prop => String(prop.value).split(',').map(value => readTime({ params: prop.params, value })).filter(Boolean);

function eventFrom(props) {
  const one = name => props.find(p => p.name === name) ?? null;
  const start = one('DTSTART') ? readTime(one('DTSTART')) : null;
  if (!start) return null;
  const end = one('DTEND') ? readTime(one('DTEND')) : null;
  const recurrence = one('RECURRENCE-ID') ? readTime(one('RECURRENCE-ID')) : null;
  return {
    uid: one('UID')?.value ?? '', summary: unescapeText(one('SUMMARY')?.value), location: unescapeText(one('LOCATION')?.value), description: unescapeText(one('DESCRIPTION')?.value),
    start, end, duration: one('DURATION') ? readDuration(one('DURATION').value) : null, rrule: one('RRULE')?.value ?? null,
    exdates: props.filter(p => p.name === 'EXDATE').flatMap(listOfTimes), rdates: props.filter(p => p.name === 'RDATE').flatMap(listOfTimes),
    recurrence, cancelled: String(one('STATUS')?.value ?? '').toUpperCase() === 'CANCELLED',
  };
}

// { name, zone, events } ; `events` : les VEVENT lisibles (sans DTSTART : écartés et comptés dans `skipped`). Lève une erreur si le texte n'est pas un agenda.
export function parseIcs(text) {
  const lines = unfold(text);
  if (!lines.some(line => /^BEGIN:VCALENDAR/i.test(line.trim()))) throw new Error('agenda illisible : pas de BEGIN:VCALENDAR');
  const out = { name: '', zone: null, events: [], skipped: 0 };
  let props = null;
  let depth = 0;
  for (const raw of lines) {
    const prop = readProperty(raw.trimEnd());
    if (!prop) continue;
    if (prop.name === 'BEGIN' && prop.value.toUpperCase() === 'VEVENT') { props = []; depth = 0; continue; }
    if (props && prop.name === 'BEGIN') { depth += 1; continue; }
    if (props && prop.name === 'END' && depth > 0) { depth -= 1; continue; }
    if (props && prop.name === 'END' && prop.value.toUpperCase() === 'VEVENT') {
      const event = eventFrom(props);
      if (event) out.events.push(event); else out.skipped += 1;
      props = null;
      continue;
    }
    if (props && depth === 0) props.push(prop);
    else if (!props && prop.name === 'X-WR-CALNAME') out.name = unescapeText(prop.value);
    else if (!props && prop.name === 'X-WR-TIMEZONE') out.zone = knownZone(prop.value);
  }
  return out;
}
