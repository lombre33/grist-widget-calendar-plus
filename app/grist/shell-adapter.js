// Ce que l'hôte dans Grist prête à la coquille du lot C (app/shell.js) : la table lue, ses lignes, les détails d'une fiche, la bulle de création (l'heure, la fin, les pastilles
// d'une colonne Choix, la personne de l'annuaire de GFS), et les écritures par la source, qui rendent de quoi Annuler et Rétablir. Sans DOM.
import { eventDetails, creationChoices } from '../bubble/details.js';
import { baseType, timeZoneOf } from './dates.js';
import { refusalReason } from './entries.js';
import { personRefusalOf, personRefusalReason } from './people.js';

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

// Pourquoi on ne peut pas ajouter une personne de l'annuaire (une clé de texte), ou null. `hosted` : GFS héberge l'app (l'annuaire est le sien) ; `tables` : les tables des
// annuaires que GFS a dites (une Référence vers l'une d'elles reçoit la ligne de la personne) ; `roleOnly` : la colonne Personne seule (la bulle de création).
export function personRefusal(state, hosted, tables = [], { roleOnly = false } = {}) {
  if (!hosted) return 'person.notGfs';
  if (!ready(state)) return 'create.notReady';
  const context = { mapping: state.mapping, columns: state.model.tables[state.tableId]?.columns ?? [], attributes: state.attributes ?? [] };
  return personRefusalOf(context, tables, { roleOnly });
}

// La bulle de création : { table, timed, withEnd, choices, person, demo: false }. `person` : la raison de griser « Choisir dans l'annuaire », ou null. La colonne Personne
// n'a pas de pastilles : elle se remplit par l'annuaire.
export function creationInfoOf(state, hosted = false, tables = []) {
  const start = columnFor(state, 'start');
  const end = columnFor(state, 'end');
  const attributes = (state.attributes ?? []).filter(column => column.id !== state.mapping?.person);
  return {
    table: state.tableId,
    timed: baseType(start?.type) === 'DateTime',
    withEnd: Boolean(end && !end.isFormula),
    choices: creationChoices({ colorColumn: columnFor(state, 'color'), attributes }),
    person: personRefusal(state, hosted, tables, { roleOnly: true }),
    demo: false,
  };
}

export function detailsOf(state, id, words) {
  if (!ready(state)) return { agenda: '', kind: '', rows: [] };
  return eventDetails({ table: state.tableId, row: state.rows.find(r => r.id === id) ?? null, attributes: state.attributes, labels: state.attributeLabels, colorColumn: columnFor(state, 'color'), words });
}

// getState() : l'état de la source ; side : le volet (sa recherche) ; select(id) : sélectionner une ligne dans Grist ; directory : { hosted() : GFS héberge l'app,
// choose(titre) : la fenêtre de l'annuaire de GFS, qui rend la personne ou null ; tables() : les tables des annuaires que GFS a dites, [] tant qu'il n'a rien dit }.
export function gristShellAdapter({ getState, source, side, select, t, today, directory = { hosted: () => false, choose: null, tables: () => [] } }) {
  const directoryTables = () => directory.tables?.() ?? [];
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
    creationInfo: () => creationInfoOf(getState(), directory.hosted(), directoryTables()),
    personRefusal: () => personRefusal(getState(), directory.hosted(), directoryTables()),
    choosePerson: titre => directory.choose(titre),
    personReason: personRefusalReason,
    async addPerson(id, person) {
      const made = await source.addPerson(id, person);
      return made ? { undo: () => source.replay(made.undo, made.redo), redo: () => source.replay(made.redo, made.undo) } : null;
    },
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
