// Les valeurs d'un attribut à créer, tapées ici ou prises dans une table (règle d'interopérabilité d'Antoine du 04/12/2026 : « laisser à la fois saisir à la main des valeurs mais
// aussi indiquer une colonne de n'importe quelle table pour référence » ; dans GFS, les annuaires d'abord, « plutôt que de réécrire des éléments déjà disponibles »). Prises dans une
// table, l'attribut devient une Référence (Choix unique) ou une Liste de références (Choix multiple) vers elle, qui montre la colonne choisie ; ses choix sont les lignes de la table.
import { h } from '../../kit/js/dom.js';
import { chips } from './setup-parts.js';

const NAME_TYPES = ['Text', 'Choice', 'Numeric', 'Int'];
const ownTable = id => /^(Calendrier_|GFS_|_grist)/.test(id);

// Les colonnes qui peuvent nommer une ligne : de données ou formule, d'un type qui s'écrit en texte, avec leur numéro (pour `visibleCol`). Pur.
export function nameColumns(tables, tableId) {
  return (tables?.[tableId]?.columns ?? []).filter(column => NAME_TYPES.includes(String(column.type).split(':')[0]) && Number.isInteger(column.ref)
    && !/^(gristHelper_|manualSort)/.test(column.id));
}

// Les tables proposées, dans l'ordre : les annuaires de GFS (`directories` : directoryChoices, attribute-actions.js), puis les autres tables du document, ni celle des événements
// ni celles de l'app ou de GFS. Chacune avec sa colonne de nom par défaut : { table, name, column, ref, directory }. Une table sans colonne qui nomme n'est pas proposée. Pur.
export function linkTargets({ tables = {}, eventsTable = null, directories = [] }) {
  const listed = directories.filter(entry => entry.table !== eventsTable).map(entry => ({ table: entry.table, name: entry.name, column: entry.column, ref: entry.ref, directory: true }));
  const others = Object.keys(tables).filter(id => id !== eventsTable && !ownTable(id) && !listed.some(entry => entry.table === id)).sort((a, b) => a.localeCompare(b))
    .map(id => { const named = nameColumns(tables, id)[0]; return named ? { table: id, name: id, column: named.id, ref: named.ref, directory: false } : null; }).filter(Boolean);
  return [...listed, ...others];
}

// La ligne « Valeurs » d'un attribut à créer : les deux sources en pastilles ; prises dans une table, la table et la colonne qui nomme. `linked` : { table, column, ref } ou null ;
// onLink(linked | null). Sans table à proposer, « Prises dans une table » est grisée avec sa raison.
export function linkedRow({ t, linked, targets, tables, onLink, onRefused, typed }) {
  const none = targets.length ? null : t('linked.none');
  const source = chips({ items: [{ value: 'typed', label: t('linked.typed'), title: t('linked.typedSub') }, { value: 'table', label: t('linked.table'), disabled: Boolean(none), title: none ?? t('linked.tableSub') }],
    pressed: [linked ? 'table' : 'typed'], label: t('attr.values'), onPick: value => onLink(value === 'table' ? targets[0] : null), onRefused });
  const rows = [h('div', { class: 'attr-row setup-linked' }, h('span', null, t('attr.values')), source)];
  if (!linked) return [...rows, typed];
  const label = entry => (entry.directory ? t('linked.directory', { name: entry.name }) : entry.name);
  const tableSelect = h('select', { id: 'setup-linked-table', class: 'attr-input', 'aria-label': t('linked.tableLabel'), on: { change: () => onLink(targets[Number(tableSelect.value)]) } },
    targets.map((entry, index) => h('option', { value: String(index), selected: entry.table === linked.table }, label(entry))));
  const named = nameColumns(tables, linked.table);
  const columnSelect = h('select', { id: 'setup-linked-column', class: 'attr-input', 'aria-label': t('linked.columnLabel'),
    on: { change: () => { const column = named[Number(columnSelect.value)]; onLink({ ...linked, column: column.id, ref: column.ref }); } } },
  named.map((column, index) => h('option', { value: String(index), selected: column.id === linked.column }, column.label ?? column.id)));
  return [...rows,
    h('label', { class: 'attr-row', for: 'setup-linked-table' }, h('span', null, t('linked.tableLabel')), tableSelect),
    h('label', { class: 'attr-row', for: 'setup-linked-column' }, h('span', null, t('linked.columnLabel')), columnSelect),
    h('p', { class: 'attr-note setup-linked-note' }, t('linked.note', { table: label(targets.find(entry => entry.table === linked.table) ?? linked), column: linked.column }))];
}
