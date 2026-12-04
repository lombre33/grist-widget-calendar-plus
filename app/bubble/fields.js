// Les champs de la fiche (Indicateur, Lien, Date, Texte : retour du 03/12), tels que la bulle les montre : { id, label, value, kind, href }. `kind` choisit l'icône de la ligne :
// 'num', 'link', 'date' ou 'text'. Un lien ne mène qu'à une adresse http ou https ; sinon, son texte se lit sans lien. Pur : aucun DOM, aucun Grist.
import { baseType, timeZoneOf } from '../grist/dates.js';

const empty = value => value === null || value === undefined || (typeof value === 'string' && !value.trim());
const isWeb = text => /^https?:\/\/\S+$/i.test(text);

// Le texte d'un lien de Grist : « Inscription https://… » (un libellé puis l'adresse) ou l'adresse seule.
export function linkOf(value) {
  const text = String(value ?? '').trim();
  const parts = text.split(/\s+/);
  const last = parts[parts.length - 1] ?? '';
  if (!isWeb(last)) return { label: text, href: null };
  const label = parts.slice(0, -1).join(' ');
  return { label: label || last, href: last };
}

// Grist rend une Date en secondes depuis 1970 (minuit UTC du jour) et une Date et heure en secondes : le jour, ou le jour et l'heure dans le fuseau de la colonne.
function dateText(value, column, language) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return String(value);
  const zone = baseType(column.type) === 'DateTime' ? timeZoneOf(column.type) : 'UTC';
  const options = { day: 'numeric', month: 'long', year: 'numeric', timeZone: zone };
  if (baseType(column.type) === 'DateTime') Object.assign(options, { hour: '2-digit', minute: '2-digit' });
  try { return new Intl.DateTimeFormat(language, options).format(new Date(value * 1000)); } catch (error) { return new Intl.DateTimeFormat(language, { ...options, timeZone: 'UTC' }).format(new Date(value * 1000)); }
}

export function fieldRow(column, value, language = 'fr') {
  if (empty(value)) return null;
  const base = baseType(column.type);
  const shared = { id: column.id, label: column.label };
  if (base === 'Numeric' || base === 'Int') return typeof value === 'number' ? { ...shared, kind: 'num', value: new Intl.NumberFormat(language).format(value), href: null } : { ...shared, kind: 'num', value: String(value), href: null };
  if (base === 'Date' || base === 'DateTime') return { ...shared, kind: 'date', value: dateText(value, column, language), href: null };
  // Une Image (Pièces jointes, ['L', 12, 13]) : son nombre d'images ; elle se voit en logo de la fiche (presentation.js).
  if (base === 'Attachments') {
    const count = (Array.isArray(value) ? value.slice(value[0] === 'L' ? 1 : 0) : [value]).filter(id => Number.isInteger(id) && id > 0).length;
    return count ? { ...shared, kind: 'text', value: `${count} image${count > 1 ? 's' : ''}`, href: null } : null; // le même mot en français et en anglais
  }
  const text = String(value).trim();
  if (column.widget === 'HyperLink' || isWeb(text)) {
    const link = linkOf(text);
    return { ...shared, kind: 'link', value: link.label, href: link.href };
  }
  return { ...shared, kind: 'text', value: text, href: null };
}

// Les lignes des champs remplis d'une ligne de Grist, dans l'ordre de la liste.
export const fieldRows = (fields, row, language) => (row ? (fields ?? []).map(column => fieldRow(column, row[column.id], language)).filter(Boolean) : []);
