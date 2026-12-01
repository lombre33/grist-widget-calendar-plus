// Ce que l'hôte dans Grist prête à la coquille du lot C (app/shell.js) : la table lue, ses lignes, les détails d'une fiche, la bulle de création (l'heure, la fin, les pastilles
// d'une colonne Choix), et les écritures par la source, qui rendent de quoi Annuler et Rétablir. Sans DOM.
import { eventDetails, creationChoices } from '../bubble/details.js';
import { baseType, timeZoneOf } from './dates.js';
import { refusalReason } from './entries.js';

const ready = state => state?.status === 'ready';
const columnFor = (state, role) => {
  const colId = state.mapping?.[role];
  return colId ? (state.model.tables[state.tableId]?.columns ?? []).find(c => c.id === colId) ?? null : null;
};

// Pourquoi on ne peut pas créer (une clé de texte), ou null.
export function createRefusal(state) {
  if (state?.status === 'access') return 'status.access';
  if (!ready(state)) return 'create.notReady';
  if (!state.abilities?.add) return 'create.readOnly';
  return null;
}

// La bulle de création : { table, timed, withEnd, choices, demo: false }.
export function creationInfoOf(state) {
  const start = columnFor(state, 'start');
  const end = columnFor(state, 'end');
  return {
    table: state.tableId,
    timed: baseType(start?.type) === 'DateTime',
    withEnd: Boolean(end && !end.isFormula),
    choices: creationChoices({ colorColumn: columnFor(state, 'color'), attributes: state.attributes ?? [] }),
    demo: false,
  };
}

export function detailsOf(state, id, words) {
  if (!ready(state)) return { agenda: '', kind: '', rows: [] };
  return eventDetails({ table: state.tableId, row: state.rows.find(r => r.id === id) ?? null, attributes: state.attributes, labels: state.attributeLabels, colorColumn: columnFor(state, 'color'), words });
}

// getState() : l'état de la source ; side : le volet (sa recherche) ; select(id) : sélectionner une ligne dans Grist.
export function gristShellAdapter({ getState, source, side, select, t, today }) {
  const words = () => ({ yes: t('side.yes'), no: t('side.no') });
  return {
    demo: false,
    readOnly: () => createRefusal(getState()),
    tableName: () => (ready(getState()) ? getState().tableId : null),
    // Le fuseau de la colonne Début quand elle a des heures ; une colonne Date n'en a pas : celui du navigateur.
    timeZone: () => (ready(getState()) ? timeZoneOf(columnFor(getState(), 'start')?.type) : null),
    lineOf: id => (ready(getState()) ? getState().lines.find(line => line.id === id) ?? null : null),
    detailsOf: id => detailsOf(getState(), id, words()),
    showInGrist: id => select(id),
    creationInfo: () => creationInfoOf(getState()),
    // « Plus d'options » (`select`) : la ligne est créée puis sélectionnée dans Grist, où le reste de la fiche se remplit.
    async create(demand, { select: andSelect = false } = {}) {
      const made = await source.create(demand);
      if (andSelect && made.id) select(made.id);
      return made.undo ? { undo: () => source.replay(made.undo, made.redo), redo: () => source.replay(made.redo, made.undo) } : null;
    },
    refusal: refusalReason,
    query: () => side.panel.query,
    setQuery: text => side.panel.setQuery(text),
    today,
  };
}
