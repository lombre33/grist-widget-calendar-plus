// Importer un fichier .ics dans la table lue (le repli quand un agenda ne laisse pas lire son lien) : une ligne neuve par événement, Titre, Début, et Fin, Lieu, Description quand
// ces rôles sont reliés à des colonnes de données (jamais une colonne absente ou à formule). Un événement déjà là (même titre, même début) n'est pas doublé. Une seule action de
// Grist, que « Annuler » retire tant que les lignes n'ont pas changé. Pur : aucun Grist, aucun DOM.
import { baseType, toGrist } from '../grist/dates.js';

export const MAX_IMPORT = 2000;

const writable = (mapping, columns, role, types = null) => {
  const column = mapping[role] ? columns.find(c => c.id === mapping[role]) ?? null : null;
  return column && !column.isFormula && (!types || types.includes(baseType(column.type))) ? column : null;
};

// lines : les lignes lues (feed-lines.js) ; existing : les lignes de la table (module). Rend { action, count, duplicates, cut } ; `action` est null quand il n'y a rien à ajouter.
export function importAction(tableId, lines, { mapping, columns, existing = [] }) {
  const title = writable(mapping, columns, 'title');
  const start = writable(mapping, columns, 'start');
  if (!title || !start) throw new Error('écriture refusée : correspondance incomplète');
  const end = writable(mapping, columns, 'end');
  const place = writable(mapping, columns, 'place', ['Text']);
  const description = writable(mapping, columns, 'description', ['Text']);
  const seen = new Set(existing.map(line => `${line.titre}\u0000${line.debut}`));
  const picked = [];
  let duplicates = 0;
  for (const line of lines) {
    const key = `${line.titre}\u0000${line.debut}`;
    if (seen.has(key)) { duplicates += 1; continue; }
    seen.add(key);
    picked.push(line);
  }
  const kept = picked.slice(0, MAX_IMPORT);
  if (!kept.length) return { action: null, count: 0, duplicates, cut: false };
  const values = { [title.id]: kept.map(line => line.titre || '—'), [start.id]: kept.map(line => toGrist(line.debut, start.type)) };
  if (end) values[end.id] = kept.map(line => (line.fin ? toGrist(line.fin, end.type) : null));
  if (place) values[place.id] = kept.map(line => line.lieu || '');
  if (description) values[description.id] = kept.map(line => line.description || '');
  return { action: ['BulkAddRecord', tableId, kept.map(() => null), values], count: kept.length, duplicates, cut: picked.length > MAX_IMPORT };
}

// De quoi défaire et refaire l'import, une fois les identifiants rendus par Grist : retirer ces lignes, puis les rajouter telles quelles sous les mêmes identifiants.
export function importSteps([, tableId, , values], ids) {
  return { undo: ['BulkRemoveRecord', tableId, ids], redo: ['BulkAddRecord', tableId, ids, values] };
}
