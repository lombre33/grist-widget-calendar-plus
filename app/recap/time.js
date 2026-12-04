// Le récap du temps passé (retour 5 d'Antoine du 03/12, carte « Dans le widget, affiché ») : par type d'événement (le texte de la colonne Couleur, sa catégorie), les heures de
// chaque jour d'une semaine, de chaque semaine d'un mois ou de chaque mois d'une année. Seuls comptent les événements à heures ; une journée entière n'a pas de durée et se compte à
// part. Rien n'est écrit dans Grist : c'est une lecture des lignes que montre le calendrier (filtres et agendas cachés compris). Pur : aucun Grist, aucun DOM.
import { ajouterJours, ajouterMois, debutDeSemaine, dernierDuMois, ecartEnJours, premierDuMois, semaineIso } from '../../kit/js/calendrier/noyau/dates.js';

export const SCOPES = ['semaine', 'mois', 'annee'];
export const NO_TYPE = '';
const DAY_MINUTES = 24 * 60;

const minuteOf = time => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const timed = line => line?.avecHeure !== false && /T\d\d:\d\d/.test(String(line?.debut ?? '')) && /T\d\d:\d\d/.test(String(line?.fin ?? ''));

// Les minutes d'un événement à heures, jour par jour (il peut passer minuit) : Map(jour → minutes). Fin avant début ou sans heure : rien.
export function minutesByDay(line) {
  const out = new Map();
  if (!timed(line)) return out;
  const [d0, t0] = line.debut.split('T');
  const [d1, t1] = line.fin.split('T');
  const days = ecartEnJours(d0, d1);
  if (!(days >= 0) || (days === 0 && minuteOf(t1) <= minuteOf(t0))) return out;
  for (let i = 0; i <= days; i += 1) {
    const from = i === 0 ? minuteOf(t0) : 0;
    const to = i === days ? minuteOf(t1) : DAY_MINUTES;
    if (to > from) out.set(ajouterJours(d0, i), to - from);
  }
  return out;
}

// La période montrée et ses colonnes : une semaine (ses sept jours), un mois (ses semaines, coupées au mois), une année (ses douze mois). `day` : un jour de la période.
export function recapRange(scope, day) {
  if (scope === 'semaine') {
    const from = debutDeSemaine(day);
    return { from, to: ajouterJours(from, 6), periods: [0, 1, 2, 3, 4, 5, 6].map(i => { const d = ajouterJours(from, i); return { key: d, from: d, to: d }; }) };
  }
  if (scope === 'annee') {
    const from = `${day.slice(0, 4)}-01-01`;
    const periods = Array.from({ length: 12 }, (_, i) => { const first = ajouterMois(from, i); return { key: first.slice(0, 7), from: first, to: dernierDuMois(first) }; });
    return { from, to: `${day.slice(0, 4)}-12-31`, periods };
  }
  const from = premierDuMois(day);
  const to = dernierDuMois(day);
  const periods = [];
  for (let monday = debutDeSemaine(from); monday <= to; monday = ajouterJours(monday, 7)) {
    const start = monday < from ? from : monday;
    const end = ajouterJours(monday, 6) > to ? to : ajouterJours(monday, 6);
    const week = semaineIso(start).semaine;
    periods.push({ key: `S${week}`, from: start, to: end, week });
  }
  return { from, to, periods };
}

// Passer à la période d'avant ou d'après (`n` : -1 ou 1).
export function shiftRange(scope, day, n) {
  if (scope === 'semaine') return ajouterJours(debutDeSemaine(day), 7 * n);
  if (scope === 'annee') return `${Number(day.slice(0, 4)) + n}-01-01`;
  return ajouterMois(premierDuMois(day), n);
}

const touches = (line, from, to) => {
  const start = String(line?.debut ?? '').slice(0, 10);
  const end = String(line?.fin || line?.debut || '').slice(0, 10);
  return Boolean(start) && start <= to && end >= from;
};

// Le type d'une ligne (la valeur de sa colonne Couleur), la mesure par défaut ; sans le statut de modération que porte l'étiquette (`categorieSeule`, moderation-model.js).
export function byType(line) {
  const type = String(line?.categorieSeule ?? line?.categorie ?? '').trim();
  return type ? [{ key: type, couleur: line.couleur ?? null }] : [];
}

// Le récap : { periods, groups: [{ key, couleur, cells: [minutes par colonne], total }], totals, total, allDay, events (les événements à heures comptés) } ; les valeurs par temps décroissant, « sans valeur » à la fin.
// `keysOf(line)` : les valeurs qui rangent une ligne (measures.js ; par défaut son type) ; une ligne à plusieurs valeurs compte pour chacune, les totaux comptent ses heures une fois.
export function timeRecap(lines, { scope, day, keysOf = byType }) {
  const { from, to, periods } = recapRange(scope, day);
  const groups = new Map();
  const totals = periods.map(() => 0);
  let allDay = 0;
  let events = 0;
  for (const line of lines ?? []) {
    if (!touches(line, from, to)) continue;
    if (!timed(line)) { allDay += 1; continue; }
    const keys = keysOf(line);
    const shares = (keys.length ? keys : [{ key: NO_TYPE, couleur: null }]).filter((k, i, all) => all.findIndex(o => o.key === k.key) === i);
    let counted = false;
    for (const [d, minutes] of minutesByDay(line)) {
      const at = periods.findIndex(p => d >= p.from && d <= p.to);
      if (at < 0) continue;
      counted = true;
      totals[at] += minutes;
      for (const { key, couleur } of shares) {
        if (!groups.has(key)) groups.set(key, { key, couleur: couleur ?? null, cells: periods.map(() => 0), total: 0 });
        groups.get(key).cells[at] += minutes;
        groups.get(key).total += minutes;
      }
    }
    if (counted) events += 1;
  }
  const list = [...groups.values()].filter(g => g.total > 0).sort((a, b) => Number(a.key === NO_TYPE) - Number(b.key === NO_TYPE) || b.total - a.total || a.key.localeCompare(b.key, 'fr'));
  return { from, to, periods, groups: list, totals, total: totals.reduce((a, b) => a + b, 0), allDay, events };
}

// « 1 h 30 », « 45 min », « 8 h », « – » pour rien.
export function formatMinutes(minutes) {
  if (!minutes) return '–';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
}
