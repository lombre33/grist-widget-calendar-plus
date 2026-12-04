// Les filtres du volet quand plusieurs agendas sont affichés (lot 3 de la conception du 04/12/2026, section 4, « Les filtres du volet ») : une rubrique « Commun », puis une
// rubrique repliable par agenda. « Commun » a les attributs que filtrent au moins deux agendas affichés (la même colonne : deux colonnes de même nom n'y vont pas, leurs valeurs
// diffèrent) ; la rubrique d'un agenda, ses attributs à lui. Un filtre s'applique aux événements des agendas qui filtrent cet attribut (une rubrique de leur volet), jamais aux
// autres : un filtre de « Commun » à tous ceux qui l'ont, un filtre de la rubrique d'un agenda à ce seul agenda, puisque lui seul l'a. Un seul agenda affiché : rien ne change.
// Pur : aucun Grist, aucun DOM.
import { rubricsOf, severalShown, stateFor } from './agenda-views.js';

// Le plan du volet : { common: [{ column, agendas: [numéros], rows, labels }], agendas: [{ id, name, columns, rows, labels }] }, dans l'ordre du volet « Agendas » ; null quand
// un seul agenda est affiché (les rubriques d'avant). `rows` : les lignes des agendas concernés, d'où viennent les valeurs ; `labels` : les étiquettes de leurs références.
export function filterLayout(state) {
  if (!severalShown(state) || !state.views?.size) return null;
  const agendas = [...state.views.keys()].map(id => {
    const view = stateFor(state, id);
    return { id, name: view.agenda?.name ?? '', columns: rubricsOf(view), rows: view.rows ?? [], labels: view.attributeLabels ?? new Map() };
  });
  const users = new Map();
  for (const agenda of agendas) for (const column of agenda.columns) users.set(column.id, [...(users.get(column.id) ?? []), agenda]);
  const shared = id => users.get(id).length > 1;
  const common = [];
  for (const agenda of agendas) {
    for (const column of agenda.columns.filter(c => shared(c.id) && !common.some(entry => entry.column.id === c.id))) {
      const owners = users.get(column.id);
      common.push({ column, agendas: owners.map(owner => owner.id), rows: owners.flatMap(owner => owner.rows), labels: agenda.labels });
    }
  }
  return { common, agendas: agendas.map(agenda => ({ ...agenda, columns: agenda.columns.filter(column => !shared(column.id)) })) };
}

// Toutes les rubriques du plan, sans doublon (celles que le volet peut montrer), et les étiquettes de toutes leurs références.
export function layoutColumns(layout) {
  const columns = [...layout.common.map(entry => entry.column), ...layout.agendas.flatMap(agenda => agenda.columns)];
  return columns.filter((column, i) => columns.findIndex(c => c.id === column.id) === i);
}
export const layoutLabels = layout => new Map([...layout.agendas.flatMap(agenda => [...agenda.labels])]);
