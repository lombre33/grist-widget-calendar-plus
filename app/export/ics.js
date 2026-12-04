// Exporter en fichier .ics (V2 du plan, prolongée par l'idée d'Antoine du 02/12/2026 « importer et exporter avec d'autres agendas ») : les événements que montrent les filtres,
// pour Google Agenda, Outlook ou un autre agenda (RFC 5545). Un instantané, pas un abonnement en direct : celui-là demande un service hors du widget (docs/idees.md). Chargé au
// premier usage. Pur : aucun Grist, aucun DOM ; le téléchargement est à l'appelant.
import { ajouterJours, estJour } from '../../kit/js/calendrier/noyau/dates.js';
import { toGrist } from '../grist/dates.js';
import { NOMS } from '../../kit/js/noms.js';

const CRLF = '\r\n';
const encoder = new TextEncoder();

// Le texte d'une propriété : barre oblique inverse, point-virgule, virgule et retour à la ligne échappés (RFC 5545, 3.3.11).
export const escapeText = text => String(text ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

// Une ligne de plus de 75 octets se plie : la suite reprend après un retour et une espace (RFC 5545, 3.1), sans couper un caractère en deux.
export function fold(line) {
  const parts = [];
  let current = '';
  let size = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (size + bytes > (parts.length ? 74 : 75)) { parts.push(current); current = ''; size = 0; }
    current += char;
    size += bytes;
  }
  parts.push(current);
  return parts.join(`${CRLF} `);
}

const compactDay = day => day.replace(/-/g, '');
const pad = n => String(n).padStart(2, '0');
const utcStamp = seconds => {
  const d = new Date(seconds * 1000);
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
};
const timed = text => typeof text === 'string' && text.length > 10 && text[10] === 'T';
const dayOf = text => (typeof text === 'string' && estJour(text.slice(0, 10)) ? text.slice(0, 10) : null);

// DTSTART et DTEND d'une ligne : une heure devient un instant UTC (l'heure murale lue dans `zone`) ; une journée, une date, avec une fin exclusive (le lendemain du dernier jour).
// null pour un événement « Sans date ».
export function whenLines(line, zone) {
  const start = dayOf(line.debut);
  if (!start) return null;
  if (timed(line.debut)) {
    const at = text => utcStamp(toGrist(text, `DateTime:${zone || 'UTC'}`));
    const out = [`DTSTART:${at(line.debut)}`];
    if (timed(line.fin) && line.fin > line.debut) out.push(`DTEND:${at(line.fin)}`);
    return out;
  }
  const last = dayOf(line.fin) && line.fin.slice(0, 10) >= start ? line.fin.slice(0, 10) : start;
  return [`DTSTART;VALUE=DATE:${compactDay(start)}`, `DTEND;VALUE=DATE:${compactDay(ajouterJours(last, 1))}`];
}

// L'identifiant stable d'un événement : la même ligne garde le même, pour qu'un nouvel import la mette à jour au lieu de la doubler.
export const uidOf = (source, id) => `${String(source || 'calendrier').replace(/[^A-Za-z0-9_-]/g, '_')}-${id}@calendrier-plus.grist-factory.fr`;

// La règle de répétition d'une ligne périodique (app/repeat/) : la fin de la répétition devient UNTIL, une date pour une journée, le dernier instant du jour en UTC pour une heure.
export function ruleLine(line) {
  const repeat = line.repetition;
  if (!repeat?.rrule) return null;
  if (!repeat.until || /(^|;)(UNTIL|COUNT)=/.test(repeat.rrule)) return `RRULE:${repeat.rrule}`;
  return `RRULE:${repeat.rrule};UNTIL=${compactDay(repeat.until)}${timed(line.debut) ? 'T235959Z' : ''}`;
}

function eventLines(line, { zone, stamp, source }) {
  const when = whenLines(line, zone);
  if (!when) return null;
  const rule = ruleLine(line);
  const out = ['BEGIN:VEVENT', `UID:${uidOf(source, line.id)}`, `DTSTAMP:${stamp}`, ...when, ...(rule ? [rule] : []), `SUMMARY:${escapeText(line.titre)}`];
  if (line.lieu) out.push(`LOCATION:${escapeText(line.lieu)}`);
  if (line.categorie) out.push(`CATEGORIES:${escapeText(line.categorie)}`);
  const people = (line.responsables ?? []).join(', ');
  const description = [line.description, people ? `${people}` : ''].filter(Boolean).join('\n\n');
  if (description) out.push(`DESCRIPTION:${escapeText(description)}`);
  out.push('END:VEVENT');
  return out;
}

// Un événement périodique s'exporte une fois, avec sa règle : ses occurrences dépliées (app/repeat/) se ramènent à leur série, sa première date reprise.
function seriesOnce(lines) {
  const seen = new Set();
  const out = [];
  for (const line of lines) {
    const id = line.serie?.id ?? line.id;
    if (line.repetition?.rrule && seen.has(id)) continue;
    if (line.repetition?.rrule) seen.add(id);
    out.push(line.occurrence ? { ...line, id, debut: line.serie.debut, fin: line.serie.fin, occurrence: null, serie: null } : line);
  }
  return out;
}

// lines : les lignes du module ({ id, titre, debut, fin, lieu, categorie, responsables, description }) ; zone : le fuseau des heures (celui de la colonne Début, ou du navigateur) ;
// source : la table (l'identifiant des événements) ; name : le nom de l'agenda, que la personne voit (la table à défaut) ; now : l'instant de l'export. Rend { text, count, skipped } :
// `skipped` compte les « Sans date ». whiteLabel : la marque blanche (`?marque=0`, consigne 014 de GFS) : le fichier n'est plus signé « Grist Factory » ; le domaine des UID ne change
// jamais (un calendrier qui a déjà importé le fichier doit retrouver ses événements).
export function toIcs(lines, { zone = 'UTC', source = '', name = source, now = new Date(), whiteLabel = false } = {}) {
  const stamp = utcStamp(Math.floor(now.getTime() / 1000));
  const out = ['BEGIN:VCALENDAR', 'VERSION:2.0', whiteLabel ? 'PRODID:-//Calendrier+//FR' : `PRODID:-//${NOMS.marque}//Calendrier+//FR`, 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  if (name) out.push(`X-WR-CALNAME:${escapeText(name)}`);
  if (zone) out.push(`X-WR-TIMEZONE:${zone}`);
  let count = 0;
  let skipped = 0;
  for (const line of seriesOnce(lines ?? [])) {
    const event = eventLines(line, { zone, stamp, source });
    if (event) { out.push(...event); count += 1; } else skipped += 1;
  }
  out.push('END:VCALENDAR');
  return { text: out.map(fold).join(CRLF) + CRLF, count, skipped };
}

// Le nom du fichier : l'agenda (et la période, « nov. » sans son point), en lettres simples (Chromium nomme « download » un fichier aux lettres accentuées, mesuré le 02/12), sans ce qu'un système de fichiers refuse.
export function fileName(source) {
  const plain = String(source || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
  return `${plain || 'calendrier'}.ics`;
}
