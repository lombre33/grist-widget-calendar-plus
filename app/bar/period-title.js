// Le titre de la période dans la barre de l'hôte (maquette v4.1) : celui du module pour le Mois et le Jour ; pour la Semaine, le mois en entier et le numéro de semaine ISO
// (« 23 – 29 novembre 2026 · S48 », « 30 nov. – 6 décembre 2026 · S49 », « Nov 23 – 29, 2026 · W48 »). En panneau (`compact`), le second mois s'abrège aussi quand la semaine
// en chevauche deux (« 28 déc. 2026 – 3 janv. 2027 »), pour tenir dans la barre resserrée. Pour la Liste, « À partir du 23 novembre », l'année en plus quand ce n'est pas celle
// d'aujourd'hui (« À partir du 28 décembre 2026 » vu en 2027). Pur : aucun DOM.
import { semaineIso } from '../../kit/js/calendrier/noyau/dates.js';

const at = day => new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10))));
const part = (language, options) => day => new Intl.DateTimeFormat(language === 'en' ? 'en' : 'fr', { timeZone: 'UTC', ...options }).format(at(day));
const dayOf = day => String(Number(day.slice(8, 10)));

export function weekRange(first, last, language, { compact = false } = {}) {
  const long = part(language, { month: 'long' });
  const short = part(language, { month: 'short' });
  const [y1, y2] = [first.slice(0, 4), last.slice(0, 4)];
  const sameMonth = first.slice(0, 7) === last.slice(0, 7);
  if (language === 'en') {
    if (sameMonth) return `${long(first)} ${dayOf(first)} – ${dayOf(last)}, ${y2}`;
    if (y1 === y2) return `${short(first)} ${dayOf(first)} – ${short(last)} ${dayOf(last)}, ${y2}`;
    return `${short(first)} ${dayOf(first)}, ${y1} – ${short(last)} ${dayOf(last)}, ${y2}`;
  }
  if (sameMonth) return `${dayOf(first)} – ${dayOf(last)} ${long(last)} ${y2}`;
  const end = compact ? short(last) : long(last);
  if (y1 === y2) return `${dayOf(first)} ${short(first)} – ${dayOf(last)} ${end} ${y2}`;
  return `${dayOf(first)} ${short(first)} ${y1} – ${dayOf(last)} ${end} ${y2}`;
}

export function listStart(first, language, today = '') {
  const withYear = !today || first.slice(0, 4) !== today.slice(0, 4);
  const month = part(language, { month: 'long' })(first);
  if (language === 'en') return `From ${month} ${dayOf(first)}${withYear ? `, ${first.slice(0, 4)}` : ''}`;
  return `À partir du ${dayOf(first)} ${month}${withYear ? ` ${first.slice(0, 4)}` : ''}`;
}

// state : l'état du module ({ vue, titre, debut, fin }) ; weekNumbers : le choix « Numéros de semaine » ; compact : la barre resserrée du panneau ; today : aujourd'hui.
export function periodTitle(state, { language, weekNumbers = true, compact = false, today = '' } = {}) {
  if (!state) return '';
  if (state.vue === 'liste' && state.debut) return listStart(state.debut, language, today);
  if (state.vue !== 'semaine' || !state.debut || !state.fin) return state.titre ?? '';
  const range = weekRange(state.debut, state.fin, language, { compact });
  return weekNumbers ? `${range} · ${language === 'en' ? 'W' : 'S'}${semaineIso(state.debut).semaine}` : range;
}
