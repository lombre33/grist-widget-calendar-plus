// Ce que l'hôte dans Grist prête à la coquille du lot C (app/shell.js) : la table lue, ses lignes, les détails d'une fiche, la bulle de création (l'heure, la fin, les pastilles
// d'une colonne Choix, la personne de l'annuaire de GFS), et les écritures par la source, qui rendent de quoi Annuler et Rétablir. Sans DOM.
import { eventDetails } from '../bubble/details.js';
import { baseType, fromGrist, timeZoneOf } from './dates.js';
import { roomConflict } from '../reservation/reservation-model.js';
import { refusalReason } from './entries.js';
import { personRefusalOf, personRefusalReason } from './people.js';
import { splitId } from './overlay.js';
import { answerBlocks } from './responses.js';
import { browserZone } from '../bar/zone.js';
import { trashRefusal } from '../trash/trash-host.js';
import { creationFields } from './create-cells.js';
import { moderationOf } from '../moderation/moderation-model.js';
import { occurrenceLine, occurrenceOfId, repeatColumnsOf, seriesIdOf, seriesMove } from '../repeat/repeat-model.js';
import { repeatProblem } from '../repeat/repeat-source.js';
import { writeRefusal } from '../rights/rights.js';
import { provenanceOf } from '../provenance/provenance.js';
import { reviewsOf } from '../moderation/review.js';
import { agendaOfEvent, bubbleAgendas, creationAgenda, severalShown, stateFor, stateOfEvent } from './agenda-views.js';
import { ELEMENTS, cleanHidden } from '../ui/profile.js';
import { uiKeyOf } from '../rights/rights.js';

const ready = state => state?.status === 'ready';
const columnFor = (state, role) => {
  const colId = state.mapping?.[role];
  return colId ? (state.model.tables[state.tableId]?.columns ?? []).find(c => c.id === colId) ?? null : null;
};

// Une ligne d'une table superposée : lue seulement (overlay.js), sauf les dates d'une tâche de Tuesday (tuesday.js), qui se déplacent et s'étirent.
const foreign = line => Boolean(line && splitId(line.id));
// La raison de griser un geste sur une ligne qui n'est pas de la table lue : un agenda en lien (« ics:1:7 »), une tâche de Tuesday ou une table superposée.
const foreignReason = line => (String(line.id).startsWith('ics:') ? 'feeds.readOnly' : line.tuesday ? 'tuesday.readOnly' : 'overlay.readOnly');
// Une tâche de Tuesday dont une date au moins s'écrit : « Reporter », le glisser et l'étirement la changent.
const movableTask = line => Boolean(line?.tuesday) && line.modifiable !== false;
const overlayOf = (state, tableId) => (state.overlays ?? []).find(o => o.tableId === tableId) ?? null;

// La ligne du module, dans la table lue ou dans une table superposée ; une occurrence d'un événement périodique (« 12@2026-12-10 ») se refait depuis sa série.
export function lineOf(state, id) {
  if (!ready(state)) return null;
  const occurrence = occurrenceOfId(id);
  if (occurrence) {
    const base = state.lines.find(line => line.id === occurrence.rowId);
    return base?.repetition?.rrule ? occurrenceLine(base, occurrence.day) : null;
  }
  const split = splitId(id);
  const lines = split ? overlayOf(state, split.tableId)?.lines ?? [] : state.lines;
  return lines.find(line => line.id === id) ?? null;
}

// Pourquoi on ne peut pas créer (une clé de texte), ou null.
export function createRefusal(state) {
  if (state?.status === 'access') return 'status.access';
  // Un visiteur de l'agenda le lit seulement (app/rights/) : tout ce qui écrit est grisé, avec la phrase de la consigne 008 de GFS.
  if (writeRefusal(state?.rights)) return writeRefusal(state.rights);
  if (!ready(state)) return 'create.notReady';
  if (!state.abilities?.add) return 'create.readOnly';
  return null;
}

// Pourquoi on ne peut pas ajouter une personne de l'annuaire (une clé de texte), ou null. `hosted` : GFS héberge l'app (l'annuaire est le sien) ; `tables` : les tables des
// annuaires que GFS a dites (une Référence vers l'une d'elles reçoit la ligne de la personne) ; `roleOnly` : la colonne Personne seule (la bulle de création) ; `line` : la ligne
// de la fiche (une ligne superposée est en lecture seule).
export function personRefusal(state, hosted, tables = [], { roleOnly = false, line = null } = {}) {
  if (!hosted) return 'person.notGfs';
  if (foreign(line)) return foreignReason(line);
  if (writeRefusal(state?.rights)) return writeRefusal(state.rights);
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
  // Les attributs de la fiche, dans son ordre (fiche D) ; jamais la Personne (sa ligne à elle), la Description, ni le statut d'un agenda modéré (l'événement naît « Proposé »).
  const color = (state.attributes ?? []).find(column => column.id === state.mapping?.color) ?? columnFor(state, 'color');
  const fields = creationFields({ colorColumn: color, attributes, fields: state.fields ?? [], order: state.attributeOrder ?? null,
    skip: [state.mapping?.person, state.mapping?.description, moderationOf(state)?.column], presentation: state.presentation, labels: state.attributeLabels ?? new Map(), allowed: state.attributeAllowed ?? new Map() });
  return {
    table: state.tableId,
    agenda: state.agenda?.name ?? state.tableId,
    // Dans un agenda, la bulle dit l'agenda, pas la table commune Calendrier_Events (recette du 04/12).
    inAgenda: Boolean(state.agenda),
    fields,
    timed: baseType(start?.type) === 'DateTime',
    withEnd: Boolean(end && !end.isFormula),
    person: personRefusal(state, hosted, tables, { roleOnly: true }),
    demo: false,
  };
}

// Les outils de la fiche masqués par l'agenda de l'événement `line`, quand cet agenda n'est pas l'agenda ouvert ; null sinon (ou quand l'agenda n'est pas connu).
export function cardHiddenOf(state, line) {
  const id = agendaOfEvent(state, seriesIdOf(line?.id));
  if (!state?.scope || !Number.isInteger(id) || id === state.scope.id || !state.views?.has?.(id)) return null;
  const seen = stateFor(state, id);
  const settings = seen.agenda?.settings;
  const card = new Set(ELEMENTS.filter(element => element.group === 'card').map(element => element.key));
  return new Set(cleanHidden(settings?.[uiKeyOf(seen.rights)] ?? settings?.ui).filter(key => card.has(key)));
}

// me : l'adresse de la personne (qui répond aux Actions), ou null.
export function detailsOf(state, id, words, me = null) {
  if (!ready(state)) return { agenda: '', kind: '', rows: [], notes: null, answers: [] };
  const split = splitId(id);
  if (split) {
    const overlay = overlayOf(state, split.tableId);
    const columns = state.model.tables[split.tableId]?.columns ?? [];
    const column = role => (overlay?.mapping?.[role] ? columns.find(c => c.id === overlay.mapping[role]) ?? null : null);
    return eventDetails({ table: overlay?.label ?? split.tableId, row: overlay?.rows.find(r => r.id === split.rowId) ?? null, colorColumn: column('color'), descriptionColumn: column('description'), words });
  }
  // Dans un agenda ouvert, son nom plutôt que la table commune Calendrier_Events.
  return eventDetails({ table: state.agenda?.name ?? state.tableId, row: state.rows.find(r => r.id === id) ?? null, attributes: state.attributes, fields: state.fields ?? [], labels: state.attributeLabels, logos: state.attributeLogos ?? new Map(), allowed: state.attributeAllowed ?? new Map(), colorColumn: columnFor(state, 'color'),
    descriptionColumn: columnFor(state, 'description'), roleColumns: { title: columnFor(state, 'title'), place: columnFor(state, 'place') }, words, answers: answerBlocks(state.actions, state.rows.find(r => r.id === id) ?? null, me),
    presentation: state.presentation, createdBy: provenanceOf(state, state.rows.find(r => r.id === id) ?? null, 'created'),
    reviews: reviewsOf(state, state.rows.find(r => r.id === id) ?? null), order: state.attributeOrder ?? null });
}

// Pourquoi on ne peut pas répondre à une Action (une clé de texte), ou null : la lecture seule, une table des réponses illisible, une ligne d'ailleurs.
export function answerRefusal(state, line = null) {
  if (state?.status === 'access') return 'status.access';
  if (foreign(line)) return foreignReason(line);
  if (writeRefusal(state?.rights)) return writeRefusal(state.rights);
  if (!ready(state)) return 'create.notReady';
  return null;
}

// Pourquoi on ne peut pas remplir un Tag dans la fiche (une clé de texte), ou null : la lecture seule, une ligne d'ailleurs.
export function tagRefusal(state, line = null) {
  if (state?.status === 'access') return 'status.access';
  if (foreign(line)) return foreignReason(line);
  if (writeRefusal(state?.rights)) return writeRefusal(state.rights);
  return ready(state) ? null : 'create.notReady';
}

// Pourquoi on ne peut pas cocher une tâche de la description (une clé de texte), ou null.
export function taskRefusal(state, line = null) {
  if (state?.status === 'access') return 'status.access';
  if (foreign(line)) return foreignReason(line);
  if (writeRefusal(state?.rights)) return writeRefusal(state.rights);
  if (!ready(state)) return 'create.notReady';
  const column = columnFor(state, 'description');
  if (!column) return 'tasks.noColumn';
  return column.isFormula ? 'tasks.formula' : null;
}

// Pourquoi on ne peut pas reporter un événement (une clé de texte), ou null : Début ou Fin à formule, ou la ligne que le module dit non modifiable.
export function moveRefusal(state, line) {
  if (state?.status === 'access') return 'status.access';
  if (!ready(state)) return 'create.notReady';
  if (foreign(line) && !movableTask(line)) return line.tuesday ? 'tuesday.formula' : foreignReason(line);
  if (writeRefusal(state.rights)) return writeRefusal(state.rights);
  if (!state.abilities?.move || line?.modifiable === false) return 'postpone.readOnly';
  return line?.occurrence ? 'repeat.postpone' : null;
}

// Pourquoi on ne peut pas changer l'heure d'un événement dans la fiche (une clé de texte), ou null : comme « Reporter », mais une occurrence le peut (toute sa série change d'heure).
export function timeRefusal(state, line) {
  const refused = moveRefusal(state, line);
  // Une tâche de Tuesday n'a que des jours : ses heures sont grisées avec leur raison, ses dates se changent avec « Reporter », en glissant ou en l'étirant.
  if (!refused && line?.tuesday) return 'tuesday.noTimes';
  return refused === 'repeat.postpone' ? null : refused;
}

// Pourquoi on ne peut pas changer la répétition (`which` : 'rule' ou 'until') d'un événement (une clé de texte), ou null (app/repeat/).
export function repeatRefusal(state, line, which = 'rule') {
  if (state?.status === 'access') return 'status.access';
  if (!ready(state)) return 'create.notReady';
  if (foreign(line) || String(line?.id ?? '').startsWith('ics:')) return foreignReason(line);
  if (writeRefusal(state.rights)) return writeRefusal(state.rights);
  if (!line?.debut) return 'repeat.noDate';
  const columns = repeatColumnsOf(state.model.tables[state.tableId]?.columns ?? []);
  if (which === 'until' && !line.repetition?.rrule) return 'repeat.needRule';
  return repeatProblem(columns, which === 'until' ? { until: null } : { key: null });
}

// Plusieurs agendas affichés : ce que l'avis d'un événement créé dit de l'agenda choisi dans la bulle, son nom et son circuit (« Proposé » d'un agenda modéré) ; rien sinon.
function chosenAgendaNotice(state, agenda) {
  if (!severalShown(state) || !Number.isInteger(agenda)) return {};
  const target = stateFor(state, agenda);
  const moderation = moderationOf(target);
  return { agenda: target.agenda?.name ?? null, moderation: { shown: Boolean(moderation), steps: moderation?.validated ? 2 : 1 } };
}

// getState() : l'état de la source ; side : le volet (sa recherche) ; select(id) : sélectionner une ligne dans Grist ; directory : { hosted() : GFS héberge l'app,
// choose(titre) : la fenêtre de l'annuaire de GFS, qui rend la personne ou null ; tables() : les tables des annuaires que GFS a dites, [] tant qu'il n'a rien dit }.
// images : les images des Pièces jointes (attachment-images.js), pour le logo de la fiche. agendaColor(numéro) : la couleur d'un agenda du document (la pastille de la bulle).
// Plusieurs agendas affichés (app/grist/agenda-views.js) : la fiche, les refus et la bulle suivent l'agenda de l'événement, ou celui choisi dans la bulle (le dernier choisi
// revient d'une bulle à l'autre, pour la séance).
export function gristShellAdapter({ getState, source, side, select, t, today, feeds = null, images = null, language = () => 'fr', directory = { hosted: () => false, choose: null, tables: () => [] },
  agendaColor = () => null }) {
  const directoryTables = () => directory.tables?.() ?? [];
  const words = () => ({ yes: t('side.yes'), no: t('side.no'), language: language() });
  // Un geste écrit par la source ({ undo, redo } : des actions de Grist) en de quoi Annuler et Rétablir ; null quand rien n'a été écrit.
  const stepsOf = made => (made ? { undo: () => source.replay(made.undo, made.redo), redo: () => source.replay(made.redo, made.undo) } : null);
  // L'état vu depuis l'agenda d'un événement (une occurrence : celui de sa série) ; l'état tel quel pour une ligne d'ailleurs, ou hors agenda.
  const stateOfLine = line => (line ? stateOfEvent(getState(), seriesIdOf(line.id)) : getState());
  let lastAgenda = null;
  const creationTarget = () => creationAgenda(getState(), lastAgenda);
  function creationInfoFor(id) {
    const state = getState();
    const info = creationInfoOf(stateFor(state, id), directory.hosted(), directoryTables());
    if (!Number.isInteger(id)) return info;
    return { ...info, agendaId: id, agendas: bubbleAgendas(state).map(agenda => ({ ...agenda, color: agendaColor(agenda.id), refused: agenda.refused ? t(agenda.refused) : null })), infoFor: next => creationInfoFor(next) };
  }
  return {
    demo: false,
    readOnly: () => createRefusal(Number.isInteger(creationTarget()) ? stateFor(getState(), creationTarget()) : getState()),
    // Un agenda de GFS ouvert se dit par son nom, pas par sa table.
    tableName: () => (ready(getState()) ? getState().agenda?.name ?? getState().tableId : null),
    inAgenda: () => Boolean(getState()?.agenda),
    // Le fuseau de la colonne Début quand elle a des heures ; une colonne Date n'en a pas : celui du navigateur.
    timeZone: () => (ready(getState()) ? timeZoneOf(columnFor(getState(), 'start')?.type) : null),
    lineOf: id => (feeds?.isFeed(id) ? (ready(getState()) ? feeds.lineOf(id) : null) : lineOf(getState(), id)),
    detailsOf: id => (feeds?.isFeed(id) ? feeds.detailsOf(id) : detailsOf(stateOfEvent(getState(), seriesIdOf(id)), seriesIdOf(id), words(), source.me?.() ?? null)),
    // Les outils de la fiche que masque l'agenda d'un événement affiché avec d'autres (sa liste `Settings.ui`, celle de son rôle) : un Set, ou null quand l'événement est de l'agenda
    // ouvert, ou seul à l'écran (le profil de la page vaut alors, app/ui/).
    cardHidden: line => cardHiddenOf(getState(), line),
    answerRefusal: line => answerRefusal(stateOfLine(line), line),
    // Le logo de la fiche : l'image d'une Pièce jointe en `data:`, ou null.
    image: id => images?.load(id) ?? Promise.resolve(null),
    async respond(id, colId, value) { return stepsOf(await source.respond(seriesIdOf(id), colId, value)); },
    // Grist ne place le curseur que dans la table de la vue : une ligne superposée ne s'y montre pas.
    showRefusal: line => (foreign(line) ? 'overlay.noShow' : null),
    creationInfo: () => creationInfoFor(creationTarget()),
    // « Réserver » (consigne 020) : la salle de la demande est-elle prise sur son créneau ? Les événements sont relus à l'instant ; rend { titre, debut, fin, room } (dates du module) ou null.
    async roomTaken(demand) {
      const state = Number.isInteger(demand?.agenda) ? stateFor(getState(), demand.agenda) : getState();
      const found = roomConflict({ rows: await source.liveRows(), columns: source.columnsOf(state.tableId), mapping: state.mapping, colId: demand.room?.colId, value: demand.values?.[demand.room?.colId],
        debut: demand.debut, fin: demand.fin });
      const type = columnFor(state, 'start')?.type;
      return found ? { ...found, debut: fromGrist(found.debut, type), fin: fromGrist(found.fin, type) } : null;
    },
    // L'agenda où « Créer » écrit sans bulle (la saisie rapide du calendrier) : celui que la bulle prendrait.
    creationAgenda: () => creationTarget(),
    personRefusal: line => personRefusal(stateOfLine(line), directory.hosted(), directoryTables(), { line }),
    choosePerson: titre => directory.choose(titre),
    personReason: personRefusalReason,
    taskRefusal: line => taskRefusal(stateOfLine(line), line),
    tagRefusal: line => tagRefusal(stateOfLine(line), line),
    async setTag(id, colId, value) { return stepsOf(await source.setTag(seriesIdOf(id), colId, value)); },
    // Une valeur de l'encadré de la fiche (retour du 04/12) : un attribut ou un champ, vérifié (create-cells.js) ; vide, la cellule se vide.
    async setCell(id, colId, value) { return stepsOf(await source.setCell(seriesIdOf(id), colId, value)); },
    async toggleTask(id, task) { return stepsOf(await source.toggleTask(seriesIdOf(id), task)); },
    moveRefusal: line => moveRefusal(stateOfLine(line), line),
    // « Mettre à la corbeille » (app/trash/) : la colonne neuve, s'il faut la créer, prend le fuseau de la colonne Début (celui du navigateur pour une colonne Date).
    trashRefusal: line => trashRefusal(stateOfLine(line), line),
    trash: id => source.trash(seriesIdOf(id), { language: language(), zone: (ready(getState()) ? timeZoneOf(columnFor(getState(), 'start')?.type) : null) ?? browserZone() }),
    // Une occurrence déplace sa série : les dates reviennent au jour de la série (seriesMove), l'écart d'heure reste.
    async move(id, dates) { return stepsOf(await source.move(seriesIdOf(id), seriesMove(lineOf(getState(), id), dates))); },
    timeRefusal: line => timeRefusal(stateOfLine(line), line),
    async addPerson(id, person) { return stepsOf(await source.addPerson(seriesIdOf(id), person)); },
    // « Répéter » (app/repeat/) : la série, même ouverte depuis une de ses occurrences ; rend { undo, redo, createdColumn? }, ou null quand rien ne change.
    repeatRefusal: (line, which) => repeatRefusal(stateOfLine(line), line, which),
    setRepeat: (id, change) => source.setRepeat(seriesIdOf(id), change, { language: language() }),
    // « Plus d'options » (`select`) : la ligne est créée et sélectionnée dans Grist ; la coquille ouvre ensuite sa fiche (retour du 04/12 : sélectionner seul ne se voyait pas).
    async create(demand, { select: andSelect = false } = {}) {
      const made = await source.create(demand);
      if (andSelect && made.id) select(made.id);
      if (Number.isInteger(demand?.agenda)) lastAgenda = demand.agenda;
      // `steps` : la colonne « Créé par » est née avec la ligne (app/provenance/) ; Annuler la retire aussi.
      return made.undo ? { id: made.id, createdColumn: made.createdColumn ?? null, ...chosenAgendaNotice(getState(), demand?.agenda), ...(made.steps ?? stepsOf(made)) } : null;
    },
    refusal: refusalReason,
    query: () => side.panel.query,
    setQuery: text => side.panel.setQuery(text),
    today,
  };
}
