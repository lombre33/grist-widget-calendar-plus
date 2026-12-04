// Un geste qui écrit dans une colonne absente (la corbeille, la répétition) : la colonne naît avec la valeur, dans le même lot, au clic de la personne (jamais une colonne absente
// écrite en silence). Annuler vide la valeur et retire la colonne si plus aucune ligne ne s'en sert ; Rétablir la recrée au besoin. Un retour ne s'écrit que si la ligne est encore
// telle que le geste l'a laissée. Sans DOM.
import { replayConflict } from './entries.js';

// deps : { port, pending, reload, fresh(tableId) → lignes relues, columns(tableId), checked(action, opposite) → écriture gardée, refused(raison) → erreur } ;
// gesture : { tableId, rowId, colId, add (AddColumn, ou une liste : la corbeille et « Mis à la corbeille par »), put (UpdateRecord de la valeur), clear (UpdateRecord qui la vide),
// removes (les colonnes qu'Annuler retire quand `colId` ne sert plus qu'à cette ligne ; `colId` seule par défaut), used(ligne) (une autre ligne se sert de `colId` : sa valeur
// par défaut ; « Modéré par » ne compte pas les lignes marquées à sa naissance) }. Rend { undo(), redo() } après l'écriture.
export async function gestureWithNewColumn({ port, pending, reload, fresh, columns, checked, refused }, { tableId, rowId, colId, add, put, clear, removes = [colId], used = null }) {
  const adds = Array.isArray(add[0]) ? add : [add];
  const create = async () => { await pending.track(port.apply([...adds, put])); await reload(); };
  await create();
  return {
    async undo() {
      const rows = await fresh(tableId);
      if (replayConflict(clear, put, rows, columns(tableId))) throw refused('ligne changée');
      const alone = rows.every(row => row.id === rowId || !(used ? used(row) : row[colId]));
      await pending.track(port.apply(alone ? removal(clear, removes) : [clear]));
      await reload();
    },
    async redo() {
      if (!columns(tableId).some(c => c.id === colId)) return create();
      return checked(put, clear);
    },
  };
}

// Retirer les colonnes neuves : les valeurs de la ligne dans les colonnes qui restent se vident d'abord (la date de la corbeille quand seule « Mis à la corbeille par » est neuve).
function removal(clear, removes) {
  const kept = Object.fromEntries(Object.entries(clear[3]).filter(([id]) => !removes.includes(id)));
  return [...(Object.keys(kept).length ? [[clear[0], clear[1], clear[2], kept]] : []), ...removes.map(id => ['RemoveColumn', clear[1], id])];
}
