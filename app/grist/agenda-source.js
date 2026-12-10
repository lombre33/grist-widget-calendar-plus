// Ce que la source fait d'un agenda de GFS (agenda-files.js, consigne 007) : l'ouvrir (la table `Calendrier_Events`, ses seules lignes qui le désignent), le créer au premier
// « Créer l'agenda » (les tables qui manquent et sa ligne, en un lot), depuis un modèle s'il le faut (agenda-templates.js : ses colonnes, ses réglages, ses exemples), défaire
// cette création tant qu'il n'a pas d'autre événement que ses exemples, et revenir à la table de la vue. Les réglages de l'agenda (champs, profil, vue d'ouverture) vivent dans sa
// cellule `Settings`, écrite au seul geste de la personne. Elle ne connaît Grist que par son port ; aucun réglage de la vue n'est écrit.
import { withVisibility } from '../rights/visibility.js';
import { rowsOf } from './model.js';
import { recognize, verify } from './mapping.js';
import { nestCreatedPages } from './pages.js';
import { adminsState } from '../rights/groups.js';
import { AGENDAS_TABLE, AGENDA_COLUMNS, EVENTS_TABLE, agendaEvents, agendaRow, agendaTablesProblem, newAgendaActions } from './agenda-files.js';
import { helperFormulas } from './responses.js';
import { exampleEventsAction, exampleMacrosAction, parseSettings, settingsText, templateColumnActions, templateDisplayActions, templateSettings } from './agenda-templates.js';
import { MACROS_TABLE } from './macros.js';
import { unnamedAgenda } from './unnamed.js';
import { agendasOf } from './agenda-views.js';
import { roomExamples } from '../templates/rooms.js';

const SETTINGS = AGENDA_COLUMNS.settings;
const blank = value => value === null || value === undefined || value === '' || value === 0 || value === false || (Array.isArray(value) && value.length <= 1);

// La table lue quand un agenda est ouvert : `Calendrier_Events`, reconnue par ses noms (Title, Start…), jamais un réglage de la vue. `state.scope` : { id } de l'agenda.
export function chooseAgendaTable(state, id, port) {
  state.tableId = state.model.tables[EVENTS_TABLE] ? EVENTS_TABLE : null;
  state.saved = true;
  const columns = state.model.tables[EVENTS_TABLE]?.columns ?? [];
  state.mapping = recognize(columns).mapping;
  // La couleur d'un événement est sa catégorie (Category, colonne de base) : un modèle peut ajouter un autre Choix au nom reconnu (Status), qui la rendait ambiguë (labo, 0.30.0).
  if (columns.some(c => c.id === 'Category' && !c.isFormula)) state.mapping.color = 'Category';
  state.scope = { id };
  port.watchOtherTable?.(Boolean(state.tableId && state.tableId !== state.sectionTable));
}

// Lit la ligne de l'agenda ouvert : state.agenda = { id, name, problem, settings }. `problem` (une clé de texte) : des tables qui ne sont pas celles de Calendrier+, ou un agenda que
// Grist ne donne pas (supprimé, ou que son partage ne vous ouvre pas : la brique « refus », contrats 11.6). `settings` : ses réglages (parseSettings), ou null. `admins` : ce que
// sa cellule `Admins` dit de la personne ('listed', 'hidden' ou null, app/rights/groups.js). Rend vrai quand l'agenda se lit.
export async function readAgenda(state, port, id) {
  const tables = state.model.tables;
  const fail = problem => { state.agenda = { id, name: '', problem, settings: null }; return false; };
  state.agendas = [];
  if (!id) return fail('agenda.missing');
  const problem = agendaTablesProblem(tables);
  if (problem) return fail(problem);
  if (!tables[AGENDAS_TABLE] || !tables[EVENTS_TABLE]) return fail('agenda.missing');
  if (!verify(state.mapping, tables[EVENTS_TABLE].columns).ok) return fail('agenda.badEvents');
  const rows = rowsOf(await port.fetchTable(AGENDAS_TABLE));
  // Les agendas du document que la personne lit : le volet en fait une case chacun (agenda-views.js).
  state.agendas = agendasOf(rows);
  const row = agendaRow(rows, id);
  if (!row) return fail('agenda.missing');
  state.agenda = { id, name: String(row[AGENDA_COLUMNS.name] ?? '').trim() || unnamedAgenda(id), problem: null, settings: parseSettings(row[SETTINGS]), admins: adminsState(row) };
  return true;
}

// Les lots qui retirent un agenda créé ici (`made`) : ses exemples, sa ligne, puis ce qui est né avec lui et qui est resté vide (colonnes, table des macros, tables). Lève
// « agenda.filled » quand l'agenda a un autre événement que ses exemples.
async function removalActions(port, made) {
  const events = rowsOf(await port.fetchTable(EVENTS_TABLE));
  if (agendaEvents(events, made.id).some(row => !made.events.includes(row.id))) throw new Error('écriture refusée : agenda.filled');
  const others = events.filter(row => !made.events.includes(row.id));
  const agendas = rowsOf(await port.fetchTable(AGENDAS_TABLE)).filter(row => row.id !== made.id);
  const macros = made.macros.length || made.createdMacros ? rowsOf(await port.fetchTable(MACROS_TABLE)) : [];
  const cited = new Set(others.flatMap(row => made.createdColumns.concat('Macro').map(id => Number(row[id]))));
  const freedMacros = made.macros.filter(id => !cited.has(id));
  const gone = { [AGENDAS_TABLE]: made.createdTables.includes(AGENDAS_TABLE) && agendas.length === 0, [EVENTS_TABLE]: made.createdTables.includes(EVENTS_TABLE) && others.length === 0 };
  // La colonne d'aide d'une Action se remplit seule (formule déclenchée) : elle part avec les colonnes des réponses quand toutes sont restées vides.
  const helpers = made.helperColumns ?? [];
  const answersFree = made.createdColumns.filter(id => !helpers.includes(id)).every(id => others.every(row => blank(row[id])));
  const freedColumns = gone[EVENTS_TABLE] ? [] : made.createdColumns.filter(id => (helpers.includes(id) ? answersFree : others.every(row => blank(row[id]))));
  const macrosGone = made.createdMacros && macros.every(row => freedMacros.includes(row.id)) && (gone[EVENTS_TABLE] || made.createdColumns.length === freedColumns.length);
  return [
    ...(made.events.length ? [['BulkRemoveRecord', EVENTS_TABLE, made.events]] : []),
    ...(freedMacros.length && !macrosGone ? [['BulkRemoveRecord', MACROS_TABLE, freedMacros]] : []),
    ['RemoveRecord', AGENDAS_TABLE, made.id],
    ...freedColumns.map(id => ['RemoveColumn', EVENTS_TABLE, id]),
    ...(made.createdSettings && !gone[AGENDAS_TABLE] && agendas.every(row => blank(row[SETTINGS])) ? [['RemoveColumn', AGENDAS_TABLE, SETTINGS]] : []),
    ...(macrosGone ? [['RemoveTable', MACROS_TABLE]] : []),
    ...[EVENTS_TABLE, AGENDAS_TABLE].filter(id => gone[id]).map(id => ['RemoveTable', id]),
  ];
}

// Les exemples d'un modèle sur les salles de la table des lieux (rooms.js) : la table relue ; illisible, les exemples restent sans salle.
async function examplesOf(port, template) {
  if (!template.rooms) return template.examples();
  let rows = [];
  try { rows = rowsOf(await port.fetchTable(template.rooms.table)); } catch (error) { rows = []; }
  return roomExamples(template.examples(), rows, template.rooms);
}

// Les exemples d'un modèle (le troisième lot) : les macros d'abord, dont Grist rend les numéros, puis les événements qui les citent. Rend { macros, events } (numéros de lignes).
async function addExamples({ state, port, pending }, template, agendaId, now) {
  const examples = await examplesOf(port, template);
  const macroAction = exampleMacrosAction(state.model.tables, examples, now);
  const macros = macroAction ? (await pending.track(port.apply([macroAction])))?.[0] ?? [] : [];
  const macroIds = Object.fromEntries((examples.macros ?? []).map((m, i) => [m.key, macros[i]]));
  const eventAction = exampleEventsAction(state.model.tables, examples, { agendaId, now, macroIds });
  const events = eventAction ? (await pending.track(port.apply([eventAction])))?.[0] ?? [] : [];
  return { macros, events };
}

// current : { get() → l'id de l'agenda ouvert ou null, set(id) } ; identity : qui écrit (ModifiedBy) ; remember(id) : hors de GFS, la page retient l'agenda (`cal_agenda`),
// au seul geste « Nouvel agenda » ou « Fermer l'agenda » ; null dans GFS.
export function agendaGestures({ state, port, pending, reload, identity, current, remember = null }) {
  async function open(id) {
    current.set(id);
    if (state.status !== 'loading') await reload();
    return !state.agenda?.problem;
  }
  // La table des macros d'un modèle, seule dans son lot, puis relue : la Référence Macro la vise ensuite avec `visibleCol` (agenda-templates.js). Rend le plan à jour.
  async function macrosFirst(template, lang) {
    // Hors de GFS, les Actions du modèle ont leur colonne d'aide (formule déclenchée) ; dans GFS jamais, adresse connue ou non (consigne 012) : elle vient de GfsLink.identity().
    const options = { lang, trigger: helperFormulas(identity) };
    let plan = templateColumnActions(state.model.tables, template, options);
    if (!plan.tableActions.length) return plan;
    await pending.track(nestCreatedPages(port, await pending.track(port.apply(plan.tableActions))));
    await reload();
    plan = templateColumnActions(state.model.tables, template, options);
    return { ...plan, createdMacros: true };
  }
  // Les lots qui peuvent manquer sans défaire l'agenda : les choix ajoutés à une colonne déjà là (refusés, l'agenda garde ses valeurs, sans leurs couleurs).
  async function bestEffort(actions) {
    if (!actions.length) return true;
    try { await pending.track(port.apply(actions)); return true; } catch (error) { return false; }
  }
  async function create({ name, zone, template = null, examples = false, now = new Date(), lang = 'en' }) {
    if (state.status === 'loading') throw new Error('écriture refusée : source pas prête');
    const plan = await macrosFirst(template, lang);
    const dropMacros = () => (plan.createdMacros ? bestEffort([['RemoveTable', MACROS_TABLE]]) : true);
    const { actions, createdTables, createdSettings } = newAgendaActions(state.model.tables, { name, zone, me: identity.me(), settings: settingsText(templateSettings(template)),
      before: plan.actions, eventOptions: plan.baseOptions, lang, provenance: { trigger: !identity.hosted?.() } });
    let answers;
    try { answers = await pending.track(port.apply(actions)); } catch (error) { await dropMacros(); await reload(); throw error; }
    // Les tables neuves vont sous la page du widget (règle du 03/12, pages.js).
    await pending.track(nestCreatedPages(port, answers));
    const id = answers?.[actions.length - 1];
    if (!Number.isInteger(id)) { await reload(); throw new Error('écriture refusée : agenda.noId'); }
    const made = { id, createdTables, createdSettings, createdColumns: plan.createdColumns, helperColumns: plan.helperColumns, createdMacros: plan.createdMacros, restore: [], macros: [], events: [] };
    try {
      await open(id);
      const shows = templateDisplayActions(state.model.tables, made.createdColumns, template);
      if (shows.length) await pending.track(port.apply(shows));
      if (await bestEffort(plan.choiceActions)) made.restore = plan.restore;
      if (examples && template) Object.assign(made, await addExamples({ state, port, pending }, template, id, now));
    } catch (error) {
      await remove(made).catch(() => {});
      await leave();
      throw error;
    }
    await reload();
    return made;
  }
  // Retire un agenda créé ici, puis rend leurs choix d'avant aux colonnes complétées (un lot à part, qui peut manquer).
  async function remove(made) {
    await pending.track(port.apply(await removalActions(port, made)));
    if (made.restore.length && state.model.tables[EVENTS_TABLE]) await bestEffort(made.restore);
  }
  async function leave() { current.set(null); state.agenda = null; state.scope = null; await reload(); }
  // Les réglages de l'agenda ouvert : `change` les modifie (une fonction des réglages d'avant) ; rend { undo, redo }, ou null quand rien ne change. La colonne `Settings` est
  // ajoutée à une table d'avant les modèles qui ne l'a pas, et repart à l'Annuler tant que personne d'autre ne s'en sert.
  async function writeSettings(change) {
    if (state.status !== 'ready' || !state.agenda || !current.get()) throw new Error('écriture refusée : agenda.none');
    const id = state.agenda.id;
    const has = state.model.tables[AGENDAS_TABLE]?.columns.find(c => c.id === SETTINGS);
    if (has?.isFormula) throw new Error('écriture refusée : agenda.badAgendas');
    const before = state.agenda.settings;
    const after = parseSettings(change(before ?? {}));
    if (JSON.stringify(after) === JSON.stringify(before)) return null;
    const put = (settings, adding) => async () => {
      await pending.track(port.apply([...(adding ? [['AddColumn', AGENDAS_TABLE, SETTINGS, { type: 'Text', label: SETTINGS, isFormula: false }]] : []),
        ['UpdateRecord', AGENDAS_TABLE, id, { [SETTINGS]: settingsText(settings) }]]));
      await reload();
    };
    await put(after, !has)();
    const undo = async () => {
      const others = rowsOf(await port.fetchTable(AGENDAS_TABLE)).filter(row => row.id !== id);
      if (!has && others.every(row => blank(row[SETTINGS]))) { await pending.track(port.apply([['RemoveColumn', AGENDAS_TABLE, SETTINGS]])); await reload(); } else await put(before, false)();
    };
    const redo = async () => put(after, !state.model.tables[AGENDAS_TABLE]?.columns.some(c => c.id === SETTINGS))();
    return { undo, redo };
  }
  return {
    agenda: () => (current.get() ? state.agenda ?? null : null),
    openAgenda: open,
    // Où poser une réservation quand aucun agenda n'est ouvert (« Réserver » de GFS, consigne 020) : le premier agenda du document que la personne lit, ou null.
    async firstAgendaId() {
      if (!state.model?.tables[AGENDAS_TABLE] || !state.model.tables[EVENTS_TABLE]) return null;
      return agendasOf(rowsOf(await port.fetchTable(AGENDAS_TABLE)))[0]?.id ?? null;
    },
    // « Fermer l'agenda » : la table de la vue revient ; rend { undo, redo } (Annuler le rouvre).
    async closeAgenda() {
      const id = current.get();
      const close = async () => { await remember?.(null); await leave(); };
      await close();
      return { undo: async () => { await remember?.(id); await open(id); }, redo: close };
    },
    // La liste des champs de l'agenda ouvert (même forme que `cal_attributes`), ou undefined : hors agenda, ou un agenda sans liste (les rubriques sont alors reconnues).
    agendaFields: () => (current.get() ? state.agenda?.settings?.fields : undefined),
    setAgendaFields: list => writeSettings(settings => ({ ...settings, fields: list })),
    // « Enregistrer » de « Colonnes et attributs » : la liste des attributs, leur présentation (filtres, affichage des choix, logo, bandeau et sous-titre : presentation.js) et qui les voit (`visibility`,
    // app/rights/visibility.js ; absente, celle d'avant reste) d'un seul geste.
    setAgendaSetup: (list, presentation, seen) => writeSettings(({ side, display, logo, header, subtitle, logos, visibility, ...settings }) => {
      const kept = seen === undefined ? visibility : seen;
      return { ...settings, fields: list, ...presentation, ...(kept && Object.keys(kept).length ? { visibility: kept } : {}) };
    }),
    // Le profil d'interface de l'agenda ouvert, ou undefined (celui de la page vaut alors) ; l'écrire : { undo, redo } ou null. `lists` : { ui?, uiVisitors? } (ce qui est masqué
    // pour les contributeurs, pour les visiteurs : app/rights/rights.js), ou une liste seule pour `ui` ; les deux s'écrivent ensemble, en un geste.
    agendaUi: () => (current.get() ? state.agenda?.settings?.ui : undefined),
    setAgendaUi: lists => writeSettings(settings => ({ ...settings, ...(Array.isArray(lists) ? { ui: lists } : lists) })),
    // Qui voit un attribut de l'agenda ouvert (app/rights/visibility.js) : `value` 'admins', 'group:<clé>' ou null (tout le monde) ; { undo, redo } ou null.
    setAgendaVisibility: (colId, value) => writeSettings(settings => ({ ...settings, visibility: withVisibility(settings.visibility, colId, value) })),
    // Le circuit de validation (app/moderation/) : la modération entière, réécrite.
    setAgendaModeration: moderation => writeSettings(settings => ({ ...settings, moderation })),
    // « Créer l'agenda » : `template` (catalog.js, ou null) et `examples` (avec ses exemples) ; rend { id, undo, redo } ; Annuler retire l'agenda, ses exemples et ce qui est né
    // pour lui (resté vide) tant qu'il n'a pas d'autre événement, et revient à la table de la vue ; Rétablir le recrée tel quel.
    async newAgenda({ name, zone, template = null, examples = false, lang = 'en' }) {
      const previous = current.get();
      const make = async () => { const next = await create({ name, zone, template, examples, lang }); await remember?.(next.id); return next; };
      let made = await make();
      const undo = async () => {
        await remove(made);
        await remember?.(previous);
        if (previous) await open(previous); else await leave();
      };
      const redo = async () => { made = await make(); };
      return { id: made.id, undo, redo };
    },
  };
}
