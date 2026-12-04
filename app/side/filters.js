// Les filtres de la colonne de gauche, appliqués aux lignes avant de les donner au module : les cases cochées des rubriques (ET entre rubriques, OU dans une rubrique),
// la recherche (titre et personnes, sans accents ni casse), « À venir seulement ». Ils ne touchent jamais à la donnée de Grist. Pur : aucun Grist, aucun DOM.
import { normalize } from '../grist/mapping.js';
import { cellKeys } from './attributes.js';

export const emptyFilters = () => ({ picked: {}, query: '', upcoming: false });

// Cocher ou décocher une case : rend des filtres neufs (jamais modifiés en place).
export function togglePick(filters, colId, key) {
  const current = filters.picked[colId] ?? [];
  const next = current.includes(key) ? current.filter(k => k !== key) : [...current, key];
  const picked = { ...filters.picked, [colId]: next };
  if (!next.length) delete picked[colId];
  return { ...filters, picked };
}

export function matchesPicks(row, picked, columns) {
  for (const [colId, keys] of Object.entries(picked ?? {})) {
    if (!keys?.length) continue;
    const column = columns.find(c => c.id === colId);
    if (!column) continue; // une colonne retirée depuis : son filtre ne cache plus rien
    if (!row) return false;
    if (!cellKeys(row[colId], column).some(key => keys.includes(key))) return false;
  }
  return true;
}

export function matchesQuery(line, query) {
  const wanted = normalize(query);
  if (!wanted) return true;
  return [line.titre, ...(line.responsables ?? [])].some(text => normalize(text).includes(wanted));
}

// À venir : ce qui finit aujourd'hui ou plus tard ; une ligne sans date reste (elle attend d'être placée).
export function isUpcoming(line, today) {
  const last = line.fin || line.debut;
  return !last || String(last).slice(0, 10) >= today;
}

// lines : celles du module ; rows : celles de Grist (même identifiant ; une occurrence d'un événement périodique prend la ligne de sa série) ; columns : les colonnes des rubriques.
export function filterLines(lines, rows, filters, { columns = [], today }) {
  const byId = new Map((rows ?? []).map(row => [row.id, row]));
  return lines.filter(line => matchesPicks(byId.get(line.serie?.id ?? line.id), filters.picked, columns)
    && matchesQuery(line, filters.query)
    && (!filters.upcoming || isUpcoming(line, today)));
}

// « Masquer ce qui est passé » n'est plus un filtre du volet mais une bascule de la barre (retour du 03/12) : il ne compte pas, et « Effacer les filtres » le garde.
export const activeCount = filters => Object.values(filters.picked).reduce((n, keys) => n + keys.length, 0) + (normalize(filters.query) ? 1 : 0);

// Plusieurs agendas affichés (lot 3) : les cases d'une rubrique qui quitte le volet (son agenda décoché) se mettent de côté et reviennent avec elle (« ses filtres reviennent avec
// lui »). `parked` : { colonne: clés } mis de côté. Rend { filters, parked }, neufs.
export function parkColumns(filters, parked, colIds) {
  const back = Object.fromEntries(Object.entries(parked ?? {}).filter(([colId]) => colIds.includes(colId) && !(colId in filters.picked)));
  const away = entries => Object.fromEntries(entries.filter(([colId]) => !colIds.includes(colId)));
  return { filters: keepColumns({ ...filters, picked: { ...filters.picked, ...back } }, colIds), parked: { ...away(Object.entries(parked ?? {})), ...away(Object.entries(filters.picked)) } };
}

// Retirer les cases d'une colonne qui n'est plus une rubrique (attribut retiré, table changée).
export function keepColumns(filters, colIds) {
  const picked = Object.fromEntries(Object.entries(filters.picked).filter(([colId]) => colIds.includes(colId)));
  return { ...filters, picked };
}
