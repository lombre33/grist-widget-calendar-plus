// La source du calendrier dans Grist : quelle table, quelle correspondance, quelles lignes, et les gestes écrits. Elle ne connaît Grist que par son port (port.js) et le DOM pas du tout.
// États : 'loading' (premier chargement), 'access' (l'accès complet n'est pas donné), 'setup' (aucune correspondance valable enregistrée), 'ready', 'error'.
import { columnOf, docModel, relabel, rowsOf } from './model.js';
import { abilities, cleanMapping, recognize, verify } from './mapping.js';
import { nestCreatedPages } from './pages.js';
import { setupGestures } from './setup-source.js';
import { addAction, createAction, creationSteps, moveAction, replayConflict, taskAction, toLines, undoOfUpdate } from './entries.js';
import { createPending } from './pending.js';
import { OPTION_ATTRIBUTES, attributeColumns, cleanAttributes, fieldColumns } from '../side/attributes.js';
import { addAttributeAction, attributeProblem, columnIdFor, displayAction, isColumnEmpty, parseValues, withAttribute, withoutAttribute } from './attribute-actions.js';
import { MACROS_TABLE, MACRO_COLUMNS, macroActions, macroItems, macroSpecs, macrosInfo } from './macros.js';
import { personAction } from './people.js';
import { newTableAction, startColumnAction } from './new-table.js';
import { PROBE, actionColumns, actionsOf, answerCells, helperFormulas, peopleIn } from './responses.js';
import { importAction, importSteps } from '../feeds/import-action.js';
import { OPTION_FEEDS, cleanFeeds, withFeed, withoutFeed } from '../feeds/feeds.js';
import { OPTION_COLORS, cleanColors, withColor } from '../side/agendas.js';
import { OPTION_UI, cleanHidden, sameList } from '../ui/profile.js';
import { OPTION_OVERLAYS, cleanOverlays, overlayProblem, withOverlay } from './overlay.js';
import { readOverlays, withOverlayMove } from './overlay-source.js';
import { scopedAction } from './agenda-files.js';
import { agendaOfRow, displayedIds, eventsOfAgendas, stateFor, stateOfEvent } from './agenda-views.js';
import { cachedPort, readViews, shownGestures } from './agenda-views-source.js';
import { createShownStore } from './shown-store.js';
import { isRefTagColumn, isTagColumn, refTagAction, tagAction } from './tags.js';
import { editCell } from './create-cells.js';
import { agendaGestures, chooseAgendaTable, readAgenda } from './agenda-source.js';
import { splitTrash, trashColumnOf } from '../trash/trash-model.js';
import { emptyTrash, trashAgendas, trashGestures } from '../trash/trash-source.js';
import { moderationGestures } from '../moderation/moderation-source.js';
import { moderationOf, proposedAction } from '../moderation/moderation-model.js';
import { repeatColumnsOf, seriesOf, withRepeat } from '../repeat/repeat-model.js';

// La demande de la bulle sans le statut de modération (`values` : les attributs remplis dans la bulle).
const withoutStatus = (request, moderation) => (moderation && request?.values && moderation.column in request.values
  ? { ...request, values: Object.fromEntries(Object.entries(request.values).filter(([colId]) => colId !== moderation.column)) } : request);
import { repeatGestures } from '../repeat/repeat-source.js';
import { refReads, typedLogos } from './ref-labels.js';
import { NO_RIGHTS } from '../rights/rights.js';
import { provenanceGestures } from '../provenance/provenance-source.js';
import { adminsGestures } from '../rights/admins-source.js';
import { demandGestures } from './demand-source.js';
import { OPTION_PRESENTATION, cleanPresentation } from './presentation.js';

export const OPTION_TABLE = 'cal_table';
export const OPTION_MAPPING = 'cal_mapping';
// L'agenda que la page rouvre, hors de GFS seulement (dans GFS, c'est l'ouverture de GFS qui le dit) : écrit au seul geste « Nouvel agenda » ou « Fermer l'agenda ».
export const OPTION_AGENDA = 'cal_agenda';
const agendaOption = value => (Number.isInteger(value) && value > 0 ? value : null);
const OPTIONS_WAIT_MS = 3000;

// Sans aucun accès au document, Grist 1.7.19 ne répond jamais à « quelle est la table de la vue ? » (mesuré le 23/12/2026) : l'app restait sur un mois vide, sans dire pourquoi. Passé
// une seconde sans réponse, elle demande les tables : un refus vaut « pas de table », et la relecture qui suit dit « accès » ; sinon elle attend, Grist est seulement lent.
const SECTION_WAIT_MS = 1000;
const sectionTableOf = (port, wait) => Promise.race([port.sectionTable(), wait(SECTION_WAIT_MS).then(() => port.metadata()).then(() => new Promise(() => {}), () => null)]);
const isAccessError = error => /access|permission|denied/i.test(String(error?.message ?? error ?? ''));

export { labelsOf } from './ref-labels.js';

const columnsOfState = state => state.model.tables[state.tableId]?.columns ?? [];

// La table lue : celle enregistrée si elle existe encore, sinon celle de la vue, sinon la première. La correspondance enregistrée ne vaut que pour sa table.
function chooseTable(state, options, port) {
  state.scope = null;
  const wanted = typeof options?.[OPTION_TABLE] === 'string' ? options[OPTION_TABLE] : null;
  state.tableId = (wanted && state.model.tables[wanted] ? wanted : null) ?? (state.model.tables[state.sectionTable] ? state.sectionTable : null) ?? Object.keys(state.model.tables)[0] ?? null;
  state.saved = Boolean(wanted && wanted === state.tableId && options?.[OPTION_MAPPING]);
  state.mapping = state.saved ? cleanMapping(options[OPTION_MAPPING]) : recognize(columnsOfState(state)).mapping;
  port.watchOtherTable?.(Boolean(state.tableId && state.tableId !== state.sectionTable));
}

async function readLines(state, port, savedAttributes) {
  const columns = columnsOfState(state);
  const all = rowsOf(await port.fetchTable(state.tableId));
  // Un agenda ouvert (consigne 007) : ses seuls événements, ceux dont la Référence `Agenda` le désigne ; avec les autres agendas affichés, les leurs (agenda-views.js).
  // La corbeille (app/trash/) : les lignes dont la colonne « Supprimé le » est remplie ne se montrent pas ; la fenêtre Corbeille les reprend.
  const trash = trashColumnOf(columns);
  // La corbeille garde les événements de tous les agendas de la table : la fenêtre les montre par agenda.
  const { live: rows } = splitTrash(state.scope ? eventsOfAgendas(all, state.scope.ids ?? [state.scope.id]) : all, trash.column?.id);
  const { trashed } = splitTrash(all, trash.column?.id);
  const reader = cachedPort(port);
  const [person, place] = ['person', 'place'].map(role => (state.mapping[role] ? columnOf(state.model, state.tableId, state.mapping[role]) : null));
  const attributes = attributeColumns(columns, state.mapping, savedAttributes);
  // Les logos des valeurs (ref-labels.js) : ceux des attributs à Référence vers une autre table (tags.js).
  // Les choix limités d'un agenda (les salles de la table des lieux, consigne 017 : agenda-templates.js `choices`).
  const { labels, logos, allowed } = await refReads(state, reader, [person, place, ...attributes], new Set(attributes.filter(isRefTagColumn).map(c => c.id)), state.agenda?.settings?.choices);
  // Les logos des valeurs tapées (value-logos.js) : ceux des attributs à choix.
  const typed = await typedLogos(state, port);
  for (const column of attributes.filter(isTagColumn)) if (typed.logos.has(column.id)) logos.set(column.id, typed.logos.get(column.id));
  state.valueLogoRows = typed.rows;
  const labelsOfRole = column => (column ? labels.get(column.id) ?? null : null);
  const result = toLines(rows, { mapping: state.mapping, columns, refLabels: labelsOfRole(person), placeLabels: labelsOfRole(place), canMove: abilities(state.mapping, columns).move });
  state.rows = rows;
  // Les événements périodiques (app/repeat/) : chaque ligne garde sa répétition ; l'hôte déplie les occurrences sur la fenêtre montrée.
  state.lines = withRepeat(result.lines, seriesOf(rows, repeatColumnsOf(columns)));
  // Dans un agenda, chaque événement dit le sien (sa couleur, sa fiche, ses droits : agenda-views.js), et chaque agenda affiché a sa vue, lue d'après ses réglages.
  if (state.scope) {
    const agendaOf = new Map(rows.map(row => [row.id, agendaOfRow(row)]));
    for (const line of state.lines) line.agenda = agendaOf.get(line.id) ?? null;
  }
  state.views = state.scope ? await readViews(state, reader, columns, typed, [person, place]) : null;
  state.trash = { ...trash, rows: trashed, lines: trashed.length ? toLines(trashed, { mapping: state.mapping, columns, refLabels: labelsOfRole(person), placeLabels: labelsOfRole(place) }).lines : [],
    agendas: await trashAgendas(port, columns, trashed) };
  state.unreadable = result.unreadable;
  state.attributes = attributes;
  // L'ordre de « Colonnes et attributs », attributs et champs mêlés : l'encadré de la fiche et la bulle de création le suivent.
  state.attributeOrder = Array.isArray(savedAttributes) ? [...savedAttributes] : null;
  state.fields = fieldColumns(columns, state.mapping, savedAttributes);
  state.attributeLabels = labels;
  state.attributeLogos = logos;
  state.attributeAllowed = allowed;
  // Les Actions : des colonnes de la table lue (responses.js), lues avec ses lignes.
  state.actions = actionsOf(columns);
  state.macros = await readMacros(state, port, columns, all);
}

// Les macro-événements (macros.js) : pour chaque Référence vers une table datée, ses macros ; la table lue se relit sans lecture de plus. Une table illisible n'en donne aucune.
async function readMacros(state, port, columns, all) {
  const macros = [];
  for (const spec of macroSpecs(columns, state.model.tables, { tableId: state.tableId, mapping: state.mapping })) {
    let rows = all;
    if (spec.target !== state.tableId) {
      try { rows = rowsOf(await port.fetchTable(spec.target)); } catch (error) { rows = []; }
    }
    macros.push({ colId: spec.colId, label: spec.label, items: macroItems(rows, spec) });
  }
  // Une macro ajoutée dans une autre table doit se voir aussi (comme une table superposée).
  if (macros.length && macroSpecs(columns, state.model.tables, { tableId: state.tableId, mapping: state.mapping }).some(spec => spec.target !== state.tableId)) port.watchOtherTable?.(true);
  return macros;
}

// Les gestes sur les attributs (lot A2) : créer la colonne, défaire cette création, retirer une rubrique. `ctx` : ce que la source leur prête (état, port, relecture, réglages).
function attributeGestures({ state, port, pending, columns, reload, saveAttributes, savedAttributes, identity }) {
  // Le second lot d'une Personne : la colonne d'aide, par le numéro que Grist a rendu. Refusée, la colonne neuve (encore vide) repart : jamais une colonne qui montre des numéros.
  async function showNames(tableId, colRef, colId, nameColumn) {
    try {
      if (!Number.isInteger(colRef)) throw new Error('écriture refusée : numéro de colonne absent');
      await pending.track(port.apply([displayAction(tableId, colRef, colId, nameColumn)]));
    } catch (error) {
      await pending.track(port.apply([['RemoveColumn', tableId, colId]])).catch(() => {});
      await reload();
      throw error;
    }
  }
  // Une Action (responses.js) : une colonne Texte par choix dans la table lue, et hors de GFS la colonne d'aide qui apprend à l'app qui répond ; ni la liste des rubriques ni
  // les champs ne changent. « Annuler » retire ces colonnes tant qu'elles sont vides.
  async function addActionColumns(tableId, template, draft) {
    const problem = attributeProblem(template, draft, columns());
    if (problem) throw new Error(`écriture refusée : ${problem}`);
    const label = String(draft.name).trim();
    const choices = parseValues(draft.values);
    const actions = actionColumns(tableId, { label, choices, taken: columns().map(c => c.id), trigger: helperFormulas(identity), byLabel: draft.lang === 'en' ? 'by' : 'par' });
    const answers = await pending.track(port.apply(actions));
    const colIds = actions.map((action, i) => (typeof answers?.[i]?.colId === 'string' ? answers[i].colId : action[2]));
    await reload();
    // answerIds : les colonnes des choix (la colonne d'aide, quand il y en a une, vient après).
    return { tableId, colId: colIds[0], colIds, answerIds: colIds.slice(0, choices.length), label, responses: true };
  }
  // Un Macro-événement (macros.js) : la table Calendrier_Macros la première fois, seule dans son lot (sa page va sous celle du widget, pages.js), puis, les tables relues, la Référence
  // dans la table lue, qui montre le nom dès son AddColumn, puis sa colonne d'aide. Refusé en route : ce qui vient d'être créé repart. « Annuler » retire la colonne vide, et la table
  // si elle est née ici et vide.
  async function addMacroColumn(tableId, template, draft) {
    let info = macrosInfo(state.model.tables);
    if (info.refusal) throw new Error(`écriture refusée : ${info.refusal}`);
    const problem = attributeProblem(template, draft, columns());
    if (problem) throw new Error(`écriture refusée : ${problem}`);
    const label = String(draft.name).trim();
    const createdTable = !info.exists;
    if (createdTable) {
      await pending.track(nestCreatedPages(port, await pending.track(port.apply(macroActions(tableId, null, label, info, draft.lang)))));
      await reload();
      info = macrosInfo(state.model.tables);
    }
    let colId = null;
    try {
      if (!Number.isInteger(info.nameRef)) throw new Error('écriture refusée : numéro de colonne absent');
      const [answer] = await pending.track(port.apply(macroActions(tableId, columnIdFor(draft.name), label, info)));
      colId = typeof answer?.colId === 'string' ? answer.colId : columnIdFor(draft.name);
      if (!Number.isInteger(answer?.colRef)) throw new Error('écriture refusée : numéro de colonne absent');
      await pending.track(port.apply([displayAction(tableId, answer.colRef, colId, MACRO_COLUMNS.name)]));
    } catch (error) {
      const undo = [...(colId ? [['RemoveColumn', tableId, colId]] : []), ...(createdTable ? [['RemoveTable', MACROS_TABLE]] : [])];
      if (undo.length) await pending.track(port.apply(undo)).catch(() => {});
      await reload();
      throw error;
    }
    const list = withAttribute(savedAttributes(), colId, { shown: state.attributes.map(c => c.id) });
    if (list) await saveAttributes(list);
    await reload();
    return { tableId, colId, label, macro: true, macrosTable: createdTable };
  }
  return {
    // Action et Macro-événement depuis « Colonnes et attributs › Nouvel attribut » (retour d'Antoine du 04/12 midi : « Ajouter un attribut » quitte la roue et le volet) :
    // les mêmes gestes, appelés par son « Enregistrer » (setup-source.js) ; dans la table lue seulement.
    async addSpecial(template, draft) {
      if (state.status !== 'ready') throw new Error('écriture refusée : source pas prête');
      if (template.responses) return addActionColumns(state.tableId, template, draft);
      if (template.macro) return addMacroColumn(state.tableId, template, draft);
      throw new Error('écriture refusée : attr.error.kind');
    },
    // « Créer la colonne » (lot A2) : la colonne de données dans la table lue ; la liste des rubriques, si elle est enregistrée, la reçoit aussi.
    async addAttribute(template, draft) {
      if (state.status !== 'ready') throw new Error('écriture refusée : source pas prête');
      const tableId = state.tableId;
      if (template.responses) return addActionColumns(tableId, template, draft);
      if (template.macro) return addMacroColumn(tableId, template, draft);
      const action = addAttributeAction(tableId, template, draft, columns());
      const [answer] = await pending.track(port.apply([action]));
      const colId = typeof answer?.colId === 'string' ? answer.colId : action[2];
      if (template.directory) await showNames(tableId, answer?.colRef, colId, draft.directory.column);
      const list = withAttribute(savedAttributes(), colId, { field: Boolean(template.field), shown: state.attributes.map(c => c.id) });
      if (list) await saveAttributes(list);
      await reload();
      return { tableId, colId, label: action[3].label };
    },
    // « Annuler » juste après : la colonne repart, mais seulement si elle est restée vide.
    async undoAttribute({ tableId, colId, colIds = null, answerIds = colIds, createdTable = false, macro = false, macrosTable = false }) {
      const rows = rowsOf(await port.fetchTable(tableId));
      // Une Action : toutes ses colonnes, tant qu'aucune n'a de réponse (la colonne d'aide se remplit seule, elle ne compte pas).
      if (colIds) {
        if (answerIds.some(id => !isColumnEmpty(rows, id))) throw new Error('écriture refusée : attribut rempli');
        await pending.track(port.apply(colIds.map(id => ['RemoveColumn', tableId, id])));
        await reload();
        return;
      }
      // Une Référence vide vaut 0 dans Grist.
      const empty = macro ? rows.every(row => !Number(row[colId])) : isColumnEmpty(rows, colId);
      if (createdTable ? rows.length : !empty) throw new Error('écriture refusée : attribut rempli');
      if (macrosTable && rowsOf(await port.fetchTable(MACROS_TABLE)).length) throw new Error('écriture refusée : attribut rempli');
      const removeMacros = macrosTable ? [['RemoveTable', MACROS_TABLE]] : [];
      await pending.track(port.apply([createdTable ? ['RemoveTable', tableId] : ['RemoveColumn', tableId, colId], ...removeMacros]));
      const saved = savedAttributes();
      if (saved?.includes(colId)) await saveAttributes(saved.filter(id => id !== colId));
      await reload();
    },
    // « Retirer l'attribut » : la colonne reste dans Grist ; seule la liste des rubriques change (celle de la vue, ou celle de l'agenda ouvert).
    async removeAttribute(colId) {
      await saveAttributes(withoutAttribute(savedAttributes(), state.attributes.map(c => c.id), colId));
      await reload();
    },
  };
}

// « Créer la table Événements » (choix du porteur du 01/12) : la table et sa page, au seul clic dans la fenêtre « Colonnes et attributs » ; les réglages de la vue ne s'écrivent qu'à son
// « Enregistrer ». « Annuler » la retire, mais seulement tant qu'elle n'a aucune ligne (Calendrier+ n'efface jamais ce qu'on y a écrit).
function tableGestures({ state, port, pending, reload }) {
  return {
    async createTable(language, zone) {
      if (!['ready', 'setup'].includes(state.status)) throw new Error('écriture refusée : source pas prête');
      const action = newTableAction(language, zone);
      const answers = await pending.track(port.apply([action]));
      await pending.track(nestCreatedPages(port, answers));
      await reload();
      const [answer] = answers ?? [];
      return { tableId: typeof answer?.table_id === 'string' ? answer.table_id : action[1] };
    },
    async undoTable(tableId) {
      if (rowsOf(await port.fetchTable(tableId)).length) throw new Error('écriture refusée : table remplie');
      await pending.track(port.apply([['RemoveTable', tableId]]));
      await reload();
    },
    // La colonne « Début » d'une table qui n'a pas de date, au seul clic ; « Annuler » la retire tant qu'aucune ligne n'a reçu de date.
    async createStart(tableId, language, zone) {
      if (!['ready', 'setup'].includes(state.status)) throw new Error('écriture refusée : source pas prête');
      const action = startColumnAction(tableId, language, zone);
      const [answer] = (await pending.track(port.apply([action]))) ?? [];
      await reload();
      return { colId: typeof answer?.colId === 'string' ? answer.colId : action[2] };
    },
    async undoStart(tableId, colId) {
      if (rowsOf(await port.fetchTable(tableId)).some(row => row[colId])) throw new Error('écriture refusée : colonne remplie');
      await pending.track(port.apply([['RemoveColumn', tableId, colId]]));
      await reload();
    },
  };
}

// Répondre à une Action dans la fiche (responses.js) : la ligne relue juste avant, puis les cellules de ses choix. Mon adresse : celle de GFS, ou celle apprise ; sinon, à la
// première réponse, l'app écrit une marque dans la cellule choisie, lit l'adresse que Grist a mise dans la colonne d'aide (formule déclenchée), puis écrit la vraie réponse.
// Rend { undo, redo }.
const looksLikeEmail = value => typeof value === 'string' && /^[^\s@]+@[^\s@]+$/.test(value);
function responseGestures({ state, port, pending, write, identity }) {
  async function learn(tableId, row, action, colId) {
    if (!action.by) throw new Error('écriture refusée : answer.noIdentity');
    await pending.track(port.apply([['UpdateRecord', tableId, row.id, { [colId]: [...peopleIn(row[colId]), PROBE].join('\n') }]]));
    const me = rowsOf(await port.fetchTable(tableId)).find(r => r.id === row.id)?.[action.by];
    if (!looksLikeEmail(me)) {
      await pending.track(port.apply([['UpdateRecord', tableId, row.id, { [colId]: row[colId] ?? '' }]])).catch(() => {});
      throw new Error('écriture refusée : answer.noIdentity');
    }
    identity.learn(me);
    return me;
  }
  return {
    async respond(eventId, key, value) {
      const action = (state.actions ?? []).find(a => a.key === key);
      const choice = action?.choices.find(c => c.value === value);
      if (!choice) throw new Error('écriture refusée : action absente');
      const tableId = state.tableId;
      const row = rowsOf(await port.fetchTable(tableId)).find(r => r.id === Number(eventId));
      if (!row) throw new Error('écriture refusée : ligne changée');
      const me = identity.me() ?? await learn(tableId, row, action, choice.colId);
      // La marque d'apprentissage, s'il y en a une, part avec la vraie réponse (la cellule choisie est toujours écrite).
      const cells = { [choice.colId]: peopleIn(row[choice.colId]).join('\n'), ...answerCells(action, row, value, me) };
      const forward = ['UpdateRecord', tableId, row.id, cells];
      await write(forward);
      return { undo: ['UpdateRecord', tableId, row.id, Object.fromEntries(Object.keys(cells).map(id => [id, row[id] ?? '']))], redo: forward };
    },
  };
}

// Les gestes du calendrier (lots 7 et C) : ils rendent de quoi se défaire et se refaire ({ undo, redo } : des actions de Grist), que l'hôte garde pour Annuler / Rétablir.
// write(action) : écrire par le port, puis relire ; provenance : « Créé par » dans un agenda (app/provenance/).
function calendarGestures({ state, port, columns, write, provenance }) {
  const context = () => ({ mapping: state.mapping, columns: columns(), attributes: state.attributes ?? [] });
  // L'agenda où une ligne neuve s'écrit : celui demandé s'il est affiché, sinon l'agenda ouvert ; un agenda qui n'est pas (ou plus) affiché est refusé.
  const targetOf = request => {
    const id = request?.agenda;
    if (!state.scope || !Number.isInteger(id) || id === state.scope.id) return state;
    if (!state.views?.has(id)) throw new Error('écriture refusée : agenda.missing');
    return stateFor(state, id);
  };
  // Une ligne neuve : Grist rend son identifiant, qui sert à la retirer (Annuler) puis à la rajouter telle quelle (Rétablir).
  // Dans un agenda d'avant la 0.58.0, la colonne « Créé par » naît avec la ligne (`steps` : Annuler la retire aussi).
  async function created(action) {
    const born = await provenance.created(action);
    if (born) return born;
    const stamped = provenance.stamp(action);
    const [rowId] = await write(stamped);
    if (typeof rowId !== 'number') return { id: null };
    return { id: rowId, ...creationSteps(stamped, rowId) };
  }
  return {
    async move(id, dates) {
      const previous = state.rows?.find(r => r.id === id);
      if (!previous) throw new Error('ligne introuvable');
      const action = moveAction(state.tableId, previous, dates, context());
      await write(action);
      return { undo: undoOfUpdate(previous, action), redo: action };
    },
    // Une personne de l'annuaire de GFS ajoutée à la ligne (`person` : { name, table, ligne }, people.js) : sa ligne dans une Référence vers son annuaire, sinon son nom dans la
    // colonne Personne. La ligne est relue juste avant (la fenêtre de GFS a pu rester ouverte longtemps), pour ajouter à ce que la cellule a maintenant. Rend null quand la
    // personne y est déjà (rien n'est écrit).
    async addPerson(id, person) {
      const tableId = state.tableId;
      const previous = rowsOf(await port.fetchTable(tableId)).find(r => r.id === id);
      if (!previous) throw new Error('ligne introuvable');
      const action = personAction(tableId, previous, person, context());
      if (!action) return null;
      await write(action);
      return { undo: undoOfUpdate(previous, action), redo: action };
    },
    // Une tâche de la description cochée dans la fiche : la ligne est relue juste avant (la description a pu changer dans Grist), et seule la marque de cette tâche change.
    // Rend null quand la tâche est déjà dans cet état.
    async toggleTask(id, task) {
      const tableId = state.tableId;
      const previous = rowsOf(await port.fetchTable(tableId)).find(r => r.id === id);
      if (!previous) throw new Error('ligne introuvable');
      const action = taskAction(tableId, previous, task, context());
      if (!action) return null;
      await write(action);
      return { undo: undoOfUpdate(previous, action), redo: action };
    },
    // Un choix d'un Tag cliqué dans la fiche (tags.js) : la ligne relue juste avant, puis la valeur posée ou retirée. Rend { undo, redo }.
    async setTag(id, colId, value) {
      const column = (stateOfEvent(state, id).attributes ?? []).find(c => c.id === colId);
      if (!isTagColumn(column) && !isRefTagColumn(column)) throw new Error('écriture refusée : attribut absente');
      const tableId = state.tableId;
      const previous = rowsOf(await port.fetchTable(tableId)).find(r => r.id === id);
      if (!previous) throw new Error('ligne introuvable');
      const action = isTagColumn(column) ? tagAction(tableId, previous, column, value) : refTagAction(tableId, previous, column, value);
      await write(action);
      return { undo: undoOfUpdate(previous, action), redo: action };
    },
    // Une valeur modifiée dans la fiche (retour du 04/12) : un attribut ou un champ de la fiche, jamais une autre colonne ; la ligne relue juste avant, pour Annuler.
    async setCell(id, colId, value) {
      // Le titre, le lieu et la description aussi (retour du 04/12) : les colonnes de leur rôle ; le titre ne se vide jamais.
      const roles = ['title', 'place', 'description'].map(role => (state.mapping?.[role] ? columnOf(state.model, state.tableId, state.mapping[role]) : null));
      const own = stateOfEvent(state, id);
      const column = [...(own.attributes ?? []), ...(own.fields ?? []), ...roles].find(c => c?.id === colId);
      if (!column) throw new Error(`écriture refusée : ${colId} (colonne absente)`);
      if (colId === state.mapping?.title && !String(value ?? '').trim()) throw new Error(`écriture refusée : ${colId} (titre vide)`);
      const tableId = state.tableId;
      const previous = rowsOf(await port.fetchTable(tableId)).find(r => r.id === id);
      if (!previous) throw new Error('ligne introuvable');
      const action = ['UpdateRecord', tableId, id, { [colId]: editCell(column, value) }];
      await write(action);
      return { undo: undoOfUpdate(previous, action), redo: action };
    },
    // « Importer un fichier .ics » : les lignes lues ajoutées d'un coup ; rend { count, duplicates, cut, undo, redo } (undo et redo : null quand rien n'est ajouté).
    async importLines(lines) {
      const made = importAction(state.tableId, lines, { ...context(), existing: state.lines });
      if (!made.action) return { ...made, undo: null, redo: null };
      made.action = provenance.stamp(scopedAction(made.action, state.scope));
      const [ids] = await write(made.action);
      return { ...made, ...(Array.isArray(ids) ? importSteps(made.action, ids) : { undo: null, redo: null }) };
    },
    // Dans un agenda (consigne 007), toute ligne neuve porte sa Référence `Agenda` ; dans un agenda modéré, elle naît « Proposé » (app/moderation/). `request.agenda` : l'agenda
    // affiché choisi dans la bulle (agenda-views.js), sinon l'agenda ouvert.
    add: async request => { const target = targetOf(request); return created(proposedAction(scopedAction(addAction(state.tableId, request, context()), target.scope), moderationOf(target))); },
    // Dans un agenda modéré, la bulle n'écrit jamais le statut : l'événement naît « Proposé ».
    create: async request => {
      const target = targetOf(request);
      return created(proposedAction(scopedAction(createAction(state.tableId, withoutStatus(request, moderationOf(target)), context()), target.scope), moderationOf(target)));
    },
    // Annuler ou Rétablir : l'action gardée, seulement si la ligne est encore telle que le geste l'a laissée (`opposite`, relue dans Grist juste avant) ; sinon rien ne s'écrit et
    // l'hôte dit pourquoi. Grist refuse le reste (droits, colonne disparue), l'hôte le dit aussi.
    async replay(action, opposite = null) {
      const tableId = action[1];
      if (replayConflict(action, opposite, rowsOf(await port.fetchTable(tableId)), state.model.tables[tableId]?.columns ?? [])) throw new Error('écriture refusée : ligne changée');
      return write(action);
    },
  };
}

// Les deux listes de « Simplifier l'affichage » par rôle ({ ui?, uiVisitors? }), nettoyées ; une autre clé est écartée.
const uiLists = lists => Object.fromEntries(Object.entries(lists ?? {}).filter(([key]) => ['ui', 'uiVisitors'].includes(key)).map(([key, value]) => [key, cleanHidden(value)]));

// identity : { me() → mon adresse ou null, known() → GFS l'a dite (l'app l'écrit), learn(adresse) } (les réponses aux Actions) ; sans elle, l'app ne sait jamais qui répond.
const NO_IDENTITY = Object.freeze({ me: () => null, known: () => false, learn: () => {} });
// keepAgenda : la page retient son agenda dans ses réglages (`cal_agenda`), c'est-à-dire hors de GFS.
// upload(fichier) → numéro de pièce jointe : envoyer une image à Grist (attachment-images.js), pour les logos des valeurs tapées.
// shown : les cases « Agendas » de la personne, par agenda ouvert (shown-store.js) ; par défaut, la visite.
export function createSource(port, { onChange = () => {}, wait = ms => new Promise(r => setTimeout(r, ms)), identity = NO_IDENTITY, keepAgenda = false, language = null, upload = null,
  shown = createShownStore() } = {}) {
  const pending = createPending();
  const state = { status: 'loading', model: { tables: {} }, sectionTable: null, tableId: null, mapping: cleanMapping(null), lines: [], unreadable: 0, error: null, saved: false, rows: [], attributes: [], attributeLabels: new Map(), attributeLogos: new Map(),
    overlays: [], tuesday: [], scope: null, agenda: null, trash: emptyTrash() };
  let options = null;
  // Les droits de la personne sur l'agenda ouvert (app/rights/), posés par l'hôte ; rien ne s'écrit d'après eux : Grist décide.
  let rights = NO_RIGHTS;
  // L'agenda de GFS ouvert (agenda-source.js), ou null : la table de la vue. Jamais écrit dans les réglages.
  // undefined tant que rien ne l'a choisi : hors de GFS, celui que la page retient (`cal_agenda`) ; null : la table de la vue.
  let chosenAgenda;
  const agendaNow = () => (chosenAgenda !== undefined ? chosenAgenda : keepAgenda ? agendaOption(options?.[OPTION_AGENDA]) : null);
  let gotOptions;
  const optionsReady = new Promise(resolve => { gotOptions = resolve; });
  port.onOptions(next => { options = next ?? {}; gotOptions(); if (state.status !== 'loading') reload(); });

  const columns = () => columnsOfState(state);
  const changed = () => onChange({ ...state, abilities: abilities(state.mapping, columns()) });

  async function readMetadata() {
    const { tables, columns: meta } = await port.metadata();
    state.model = docModel(tables, meta);
    if (language) relabel(state.model, language());
  }

  async function reload() {
    try {
      await readMetadata();
      const agendaId = agendaNow();
      if (agendaId) chooseAgendaTable(state, agendaId, port); else { chooseTable(state, options, port); state.agenda = null; state.agendas = []; }
      const ok = agendaId ? await readAgenda(state, port, agendaId) : state.tableId && state.saved && verify(state.mapping, columns()).ok;
      // Les agendas affichés (agenda-views.js) : l'agenda ouvert et ceux que la personne a cochés.
      // Les agendas cochés avec lui reviennent avec lui (shown-store.js, décision du 04/12) ; sinon il s'affiche seul.
      if (agendaId) state.scope.ids = ok ? displayedIds(agendaId, shown.get(agendaId), state.agendas) : [agendaId];
      state.status = ok ? 'ready' : agendaId ? 'agenda' : 'setup';
      state.presentation = ok ? savedPresentation() : {};
      if (ok) await readLines(state, port, savedAttributes());
      if (ok) await readOverlays(state, port, savedOverlays()); else { state.overlays = []; state.tuesday = []; state.trash = emptyTrash(); state.views = null; }
      state.error = null;
    } catch (error) {
      state.status = isAccessError(error) ? 'access' : 'error';
      state.error = error;
    }
    changed();
  }

  async function write(action) {
    const answer = await pending.track(port.apply([action]));
    await reload();
    return answer;
  }

  // Un réglage de la vue, écrit au seul geste de la personne (Grist le garde en attente de son propre « Enregistrer »).
  // Rend true quand le réglage est gardé dans la vue sans le bouton de Grist (own-section.js) ; `kept` retient la dernière réponse, pour l'avis.
  async function saveOption(changes) {
    options = { ...(options ?? {}), ...changes };
    kept = (await port.saveOptions(options)) === true;
    return kept;
  }
  let kept = false;

  // Dans un agenda, la liste est celle de ses réglages (`Settings.fields`), sinon les rubriques sont reconnues : la liste enregistrée est celle de la table de la vue.
  const savedAttributes = () => (agendaNow() ? cleanAttributes(state.agenda?.settings?.fields) : cleanAttributes(options?.[OPTION_ATTRIBUTES]));
  const savedOverlays = () => cleanOverlays(options?.[OPTION_OVERLAYS]);
  const provenance = provenanceGestures({ state, port, pending, reload, identity, lang: () => (String(language?.() ?? 'en').startsWith('fr') ? 'fr' : 'en') });
  // Les filtres, l'affichage des choix et le logo (presentation.js) : ceux de l'agenda ouvert, sinon le réglage de la vue.
  const savedPresentation = () => cleanPresentation(agendaNow() ? state.agenda?.settings : options?.[OPTION_PRESENTATION]);
  const agendaFiles = agendaGestures({ state, port, pending, reload, identity, current: { get: agendaNow, set: id => { chosenAgenda = id ?? null; } },
    remember: keepAgenda ? async id => { await saveOption({ [OPTION_AGENDA]: id ?? null }); } : null });
  // La liste des attributs, au geste de la personne : dans un agenda, ses réglages (`Settings.fields` : un admin fait évoluer l'agenda né d'un modèle, retour du porteur du 03/12),
  // sinon le réglage `cal_attributes` de la vue.
  const saveAttributes = list => (agendaNow() ? agendaFiles.setAgendaFields(list) : saveOption({ [OPTION_ATTRIBUTES]: list }));
  const attributes = attributeGestures({ state, port, pending, columns, reload, saveAttributes, savedAttributes, identity });

  return {
    state,
    pending,
    async start() {
      state.sectionTable = await sectionTableOf(port, wait);
      await Promise.race([optionsReady, wait(OPTIONS_WAIT_MS)]);
      options ??= {};
      await reload();
      port.subscribe(() => { if (!pending.count) reload(); });
    },
    reload,
    // La langue a changé : les intitulés des colonnes de Calendrier+ la suivent, sans relire Grist.
    relabel() { if (language) { relabel(state.model, language()); changed(); } },
    columnsOf: tableId => state.model.tables[tableId]?.columns ?? [],
    tables: () => Object.keys(state.model.tables),
    // Le modèle des tables du document (model.js) : les annuaires de GFS s'y retrouvent par leur table (« Nouvel attribut › Personne »).
    docTables: () => state.model.tables,
    // L'adresse de la personne qui répond aux Actions, ou null tant que l'app ne la sait pas.
    me: () => identity.me(),
    propose: tableId => (tableId === state.tableId && state.saved ? { mapping: { ...state.mapping }, ambiguous: {} } : recognize(state.model.tables[tableId]?.columns ?? [])),
    // Le geste « Enregistrer » de la fenêtre des colonnes : le seul endroit qui écrit les réglages de la vue.
    async save(tableId, mapping) {
      const check = verify(mapping, state.model.tables[tableId]?.columns ?? []);
      if (!check.ok) return check;
      await saveOption({ [OPTION_TABLE]: tableId, [OPTION_MAPPING]: cleanMapping(mapping) });
      await reload();
      return check;
    },
    overlays: savedOverlays,
    // Le dernier réglage écrit est-il gardé sans le bouton « Enregistrer » de Grist ?
    keptInView: () => kept,
    colors: () => cleanColors(options?.[OPTION_COLORS]),
    // La couleur d'un agenda (`key` : « table:… » ou « feed:… » ; `color` : « #rrggbb », ou null pour la couleur par défaut) ; rend { undo, redo }, ou null quand rien ne change.
    async setColor(key, color) {
      if (state.status !== 'ready') throw new Error('écriture refusée : source pas prête');
      const before = cleanColors(options?.[OPTION_COLORS]);
      const after = withColor(before, key, color);
      if (JSON.stringify(after) === JSON.stringify(before)) return null;
      const put = colors => async () => { await saveOption({ [OPTION_COLORS]: colors }); changed(); };
      await put(after)();
      return { undo: put(before), redo: put(after) };
    },
    // Les droits de la personne sur l'agenda ouvert (app/rights/rights.js : { role, source }) ; la fenêtre « Colonnes et attributs » les lit pour griser un choix de visibilité.
    rights: () => rights,
    setRights(next) { rights = next ?? NO_RIGHTS; },
    // Qui voit chaque attribut de l'agenda ouvert (`Settings.visibility`, app/rights/visibility.js) ; {} hors agenda.
    visibility: () => (agendaNow() ? state.agenda?.settings?.visibility ?? {} : {}),
    // Réserver un attribut de l'agenda ouvert (ou le rendre à tous : `value` null) ; { undo, redo } pour la pile, ou null quand rien ne change. Hors agenda : refusé.
    async setVisibility(colId, value) {
      if (state.status !== 'ready' || !agendaNow()) throw new Error('écriture refusée : agenda.none');
      return agendaFiles.setAgendaVisibility(colId, value);
    },
    // Le profil d'interface « Pour tous » : celui de l'agenda ouvert s'il en a un (`Settings.ui`, palier 2), sinon celui de cette vue (`cal_ui`). `key` : 'ui' (contributeurs, et tous
    // quand les rôles ne sont pas connus) ou 'uiVisitors' (visiteurs : sans liste à eux, celle des contributeurs ; app/rights/rights.js). Hors agenda, une seule liste.
    ui: (key = 'ui') => {
      const settings = agendaNow() ? state.agenda?.settings : null;
      return cleanHidden(settings?.[key] ?? settings?.ui ?? options?.[OPTION_UI]);
    },
    // « Simplifier l'affichage › Pour tous » : rend { undo, redo }, ou null quand rien ne change. Dans un agenda ouvert, ses réglages ; sinon ceux de la vue. `list` : une liste
    // (`ui`), ou { ui?, uiVisitors? } dans un agenda dont les rôles sont connus (les deux colonnes de la fenêtre, en un geste).
    async setUi(list) {
      if (state.status !== 'ready') throw new Error('écriture refusée : source pas prête');
      if (agendaNow()) return agendaFiles.setAgendaUi(Array.isArray(list) ? cleanHidden(list) : uiLists(list));
      if (!Array.isArray(list)) throw new Error('écriture refusée : agenda.none');
      const before = cleanHidden(options?.[OPTION_UI]);
      const after = cleanHidden(list);
      if (sameList(before, after)) return null;
      const put = hidden => async () => { await saveOption({ [OPTION_UI]: hidden }); changed(); };
      await put(after)();
      return { undo: put(before), redo: put(after) };
    },
    feeds: () => cleanFeeds(options?.[OPTION_FEEDS]),
    // « Agendas en lien » : ajouter (`feed` : { url, name }) ou retirer (`url`) un lien ; rend { undo, redo }. Un lien refusé (pas https, déjà là, cinq déjà) lève sa clé.
    async setFeeds({ add = null, remove = null }) {
      if (state.status !== 'ready') throw new Error('écriture refusée : source pas prête');
      const before = cleanFeeds(options?.[OPTION_FEEDS]);
      const after = add ? withFeed(before, add) : withoutFeed(before, remove);
      const put = list => async () => { await saveOption({ [OPTION_FEEDS]: list }); changed(); };
      await put(after)();
      return { undo: put(before), redo: put(after) };
    },
    // « Superposer une table » : cocher ou décocher une table ; rend { undo, redo } (la liste d'avant, celle d'après), ou null quand rien ne change. Rien ne s'écrit dans les tables.
    async setOverlay(tableId, on) {
      if (state.status !== 'ready') throw new Error('écriture refusée : source pas prête');
      const before = savedOverlays();
      if (on && overlayProblem(state.model, state.tableId, tableId, before, state.tuesday)) throw new Error('écriture refusée : table impossible à superposer');
      const after = withOverlay(before, tableId, on);
      if (!after) return null;
      const put = list => async () => { await saveOption({ [OPTION_OVERLAYS]: list }); await reload(); };
      await put(after)();
      return { undo: put(before), redo: put(after) };
    },
    ...attributes,
    ...shownGestures({ state, reload, remember: (openId, ids) => shown.set(openId, ids), lead: id => { chosenAgenda = id; } }),
    // La fenêtre unique d'un agenda (app/setup/) : l'ordre des attributs sur la fiche, et son « Enregistrer ».
    // L'ordre des attributs d'une table pour la fenêtre unique : { ids, saved } ; la liste enregistrée pour la table lue, sinon la reconnaissance (avec la correspondance donnée).
    // Les lignes d'une table, pour l'aperçu de la fenêtre unique et pour savoir si une colonne est vide (lecture seule).
    // Les lignes vivantes (hors corbeille) de la table lue, relues à l'instant : « Réserver » revérifie que la salle est libre juste avant d'écrire (consigne 020 de GFS).
    async liveRows() { return splitTrash(rowsOf(await port.fetchTable(state.tableId)), trashColumnOf(columnsOfState(state)).column?.id).live; },
    async tableRows(tableId) { return tableId === state.tableId && state.rows?.length ? state.rows : rowsOf(await port.fetchTable(tableId)); },
    attributeOrder(tableId = state.tableId, mapping = state.mapping) {
      const saved = tableId === state.tableId ? savedAttributes() : undefined;
      if (saved) return { ids: saved, saved: true };
      const shown = tableId === state.tableId && state.attributes?.length ? [...state.attributes, ...(state.fields ?? [])] : attributeColumns(state.model.tables[tableId]?.columns ?? [], mapping);
      return { ids: shown.map(c => c.id), saved: false };
    },
    ...setupGestures({ state, port, pending, reload, saveOption, saveAgenda: (list, shown, seen) => agendaFiles.setAgendaSetup(list, shown, seen), savedAttributes, savedPresentation,
      special: { add: (template, draft) => attributes.addSpecial(template, draft), undo: made => attributes.undoAttribute(made) },
      currentOptions: () => ({ [OPTION_PRESENTATION]: options?.[OPTION_PRESENTATION] ?? null, [OPTION_TABLE]: options?.[OPTION_TABLE], [OPTION_MAPPING]: options?.[OPTION_MAPPING], [OPTION_ATTRIBUTES]: options?.[OPTION_ATTRIBUTES] }),
      columnsOf: tableId => state.model.tables[tableId]?.columns ?? [], keys: { table: OPTION_TABLE, mapping: OPTION_MAPPING, attributes: OPTION_ATTRIBUTES, presentation: OPTION_PRESENTATION },
      upload, lang: () => (String(language?.() ?? 'en').startsWith('fr') ? 'fr' : 'en') }),
    ...tableGestures({ state, port, pending, reload }),
    ...withOverlayMove(calendarGestures({ state, port, columns, write, provenance }), { state, port, write }),
    ...trashGestures({ state, port, pending, write, reload, provenance }),
    ...moderationGestures({ state, port, pending, write, reload, provenance, settings: moderation => agendaFiles.setAgendaModeration(moderation), scopeOf: id => stateOfEvent(state, id) }),
    ...repeatGestures({ state, port, pending, write, reload }),
    // Les événements qu'une autre app demande de créer (consigne 028 de GFS) : un lot dans l'agenda ouvert (demand-source.js).
    ...demandGestures({ state, port, pending, columns, provenance, reload }),
    ...responseGestures({ state, port, pending, write, identity }),
    ...adminsGestures({ state, port, pending, reload, lang: () => (String(language?.() ?? 'en').startsWith('fr') ? 'fr' : 'en') }),
    ...agendaFiles,
  };
}
