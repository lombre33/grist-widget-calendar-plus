// Un geste qui écrit dans une colonne absente (la corbeille, la répétition) : la colonne naît avec la valeur, dans le même lot, au clic de la personne (jamais une colonne absente
// écrite en silence). Annuler vide la valeur et retire la colonne si plus aucune ligne ne s'en sert ; Rétablir la recrée au besoin. Un retour ne s'écrit que si la ligne est encore
// telle que le geste l'a laissée. Sans DOM.
import { replayConflict } from './entries.js';

// deps : { port, pending, reload, fresh(tableId) → lignes relues, columns(tableId), checked(action, opposite) → écriture gardée, refused(raison) → erreur } ;
// gesture : { tableId, rowId, colId, add (AddColumn), put (UpdateRecord de la valeur), clear (UpdateRecord qui la vide) }. Rend { undo(), redo() } après l'écriture.
export async function gestureWithNewColumn({ port, pending, reload, fresh, columns, checked, refused }, { tableId, rowId, colId, add, put, clear }) {
  const create = async () => { await pending.track(port.apply([add, put])); await reload(); };
  await create();
  return {
    async undo() {
      const rows = await fresh(tableId);
      if (replayConflict(clear, put, rows, columns(tableId))) throw refused('ligne changée');
      const alone = rows.every(row => row.id === rowId || !row[colId]);
      await pending.track(port.apply([alone ? ['RemoveColumn', tableId, colId] : clear]));
      await reload();
    },
    async redo() {
      if (!columns(tableId).some(c => c.id === colId)) return create();
      return checked(put, clear);
    },
  };
}
