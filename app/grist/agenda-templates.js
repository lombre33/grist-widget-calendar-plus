// Ce qu'un modèle de calendrier écrit dans Grist (app/templates/catalog.js ; choix du porteur du 03/12 : pas de table par modèle, les réglages de l'agenda dans sa colonne
// `Settings`). Trois lots, chacun au seul geste « Créer l'agenda » :
// 1. les colonnes qui manquent à `Calendrier_Events` (une colonne déjà là, de même sorte, sert à tous les agendas ; un Choix reçoit les choix qui lui manquent), la table
//    `Calendrier_Macros` quand le modèle a une Référence vers elle, puis la ligne de l'agenda avec ses réglages (agenda-files.js) ;
// 2. la Référence montre le nom de la macro (le numéro de la colonne Name n'est connu qu'après le premier lot) ;
// 3. les exemples, si la personne les veut : les macros, puis les événements, datés autour de la semaine en cours.
// Une colonne du même nom mais d'une autre sorte, ou une formule : le modèle est refusé, rien n'est écrit (jamais une colonne changée de nature). Pur : aucun Grist, aucun DOM.
import { baseType, toGrist } from './dates.js';
import { MACROS_TABLE, MACRO_COLUMNS, macrosInfo, macrosTableAction } from './macros.js';
import { displayAction } from './attribute-actions.js';
import { AGENDA, EVENTS_TABLE, eventBaseColumns } from './agenda-files.js';
import { columnLabel } from './column-labels.js';
import { actionColumns } from './responses.js';
import { parseModeration } from '../moderation/moderation-model.js';
import { cleanVisibility } from '../rights/visibility.js';
import { cleanPresentation } from './presentation.js';
import { ajouterJours, aujourdhui, debutDeSemaine } from '../../kit/js/calendrier/noyau/dates.js';

const VIEWS = ['jour', 'semaine', 'mois', 'annee', 'liste', 'gantt'];
// L'affichage d'ouverture : la grille des heures, ou les cartes « Événements » (la Semaine en cartes de la maquette PUI).
const MODES = ['heures', 'evenements'];
const strings = list => (Array.isArray(list) ? [...new Set(list.filter(item => typeof item === 'string' && item))] : undefined);

// Les réglages d'un agenda lus dans sa cellule `Settings` (du JSON) : { fields?, side?, ui?, uiVisitors?, visibility?, view?, mode?, template?, moderation? }, les seules clés qui ont un
// sens ; null pour une cellule vide ou illisible. `side` : les rubriques du volet, dans leur ordre (les autres champs restent dans la fiche) ; `mode` : l'affichage d'ouverture ;
// `ui` : ce qui est masqué pour les contributeurs (et pour tous quand les rôles ne sont pas connus), `uiVisitors` : pour les visiteurs (app/rights/rights.js) ; `visibility` : à qui
// chaque attribut se montre (app/rights/visibility.js).
export function parseSettings(raw) {
  let value = raw;
  if (typeof raw === 'string') {
    if (!raw.trim()) return null;
    try { value = JSON.parse(raw); } catch (error) { return null; }
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const settings = {};
  if (strings(value.fields)) settings.fields = strings(value.fields);
  if (strings(value.side)) settings.side = strings(value.side);
  // L'affichage des choix, le logo, le bandeau et le sous-titre de la fiche (presentation.js, retour du 04/12).
  const shown = cleanPresentation(value);
  if (shown.display) settings.display = shown.display;
  if (shown.logo) settings.logo = shown.logo;
  if (shown.header) settings.header = shown.header;
  if (shown.subtitle) settings.subtitle = shown.subtitle;
  if (shown.logos) settings.logos = shown.logos;
  if (strings(value.ui)) settings.ui = strings(value.ui);
  if (strings(value.uiVisitors)) settings.uiVisitors = strings(value.uiVisitors);
  if (Object.keys(cleanVisibility(value.visibility)).length) settings.visibility = cleanVisibility(value.visibility);
  if (VIEWS.includes(value.view)) settings.view = value.view;
  if (MODES.includes(value.mode)) settings.mode = value.mode;
  if (typeof value.template === 'string' && value.template) settings.template = value.template;
  if (parseModeration(value.moderation)) settings.moderation = parseModeration(value.moderation);
  if (Object.keys(choiceFilters(value.choices)).length) settings.choices = choiceFilters(value.choices);
  return Object.keys(settings).length ? settings : null;
}

// `choices` : les choix d'un attribut à Référence limités aux lignes de la table visée dont une colonne a une valeur ({ colId : { column, value } } ; le modèle « Réservation de
// salles » ne propose que les salles de réunion de la table des lieux, consigne 017 de GFS). Ce qui n'a pas cette forme n'est pas gardé.
export function choiceFilters(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const ok = text => typeof text === 'string' && text.trim() !== '';
  return Object.fromEntries(Object.entries(raw).filter(([colId, rule]) => ok(colId) && ok(rule?.column) && ok(rule?.value)).map(([colId, rule]) => [colId, { column: rule.column, value: rule.value }]));
}

// Le texte à écrire dans `Settings` ('' pour aucun réglage).
export const settingsText = settings => (parseSettings(settings) ? JSON.stringify(parseSettings(settings)) : '');

// Les réglages qu'un modèle donne à son agenda (le modèle vierge n'en a pas).
export const templateSettings = template => (template?.settings ? parseSettings({ ...template.settings, template: template.id }) : null);

const isMacroRef = column => column.type === `Ref:${MACROS_TABLE}`;
// Une Référence se compare à sa table visée : `Ref:A` n'est pas `Ref:B`.
const isRefType = type => /^(Ref|RefList):/.test(String(type ?? ''));
const eventColumns = tables => tables[EVENTS_TABLE]?.columns ?? eventBaseColumns();

// Pourquoi ce modèle ne peut pas s'installer ici (une clé de texte), ou null.
export function templateProblem(tables = {}, template = null) {
  const columns = template?.columns ?? [];
  const existing = eventColumns(tables);
  for (const wanted of columns) {
    const found = existing.find(column => column.id === wanted.id);
    if (found && (found.isFormula || (isRefType(wanted.type) ? found.type !== wanted.type : baseType(found.type) !== baseType(wanted.type)))) return 'agenda.templateClash';
  }
  if (columns.some(isMacroRef) && macrosInfo(tables).refusal) return 'attr.reason.macrosOther';
  return null;
}

const choiceOptions = choices => Object.fromEntries(choices.filter(c => c.fill || c.text).map(c => [c.value, { ...(c.fill ? { fillColor: c.fill } : {}), ...(c.text ? { textColor: c.text } : {}) }]));
// Les options de cellule à écrire : celles que la colonne a déjà (model.js `options` : alignement, couleurs…), complétées des choix qui lui manquent et de leurs couleurs.
function widgetOptions(wanted, found = null) {
  const old = found?.options ?? {};
  const known = found?.choices ?? [];
  const added = (wanted.choices ?? []).filter(c => !known.some(k => k.value === c.value));
  const options = { ...old };
  if (!options.widget && wanted.widget) options.widget = wanted.widget;
  if (known.length || added.length) {
    options.choices = [...known, ...added].map(c => c.value);
    options.choiceOptions = { ...choiceOptions(known), ...(old.choiceOptions ?? {}), ...choiceOptions(added) };
    if (!Object.keys(options.choiceOptions).length) delete options.choiceOptions;
  }
  return Object.keys(options).length ? JSON.stringify(options) : null;
}

// Ce que le modèle écrit avant la ligne de l'agenda : { tableActions, actions, choiceActions, baseOptions, createdColumns, createdMacros, restore }.
// - `tableActions` : la table Calendrier_Macros, seule dans son lot ; la Référence Macro reçoit ensuite `visibleCol` dans son AddColumn, comme « Personne » que GFS accepte
//   (consigne 004), plutôt qu'un ModifyColumn (le courtier de GFS a refusé une écriture des modèles le 03/12, essai d'Antoine : on n'envoie plus que des gestes qu'il accepte déjà) ;
// - `actions` : les colonnes qui manquent à Calendrier_Events (`createdColumns`, qu'Annuler retire tant qu'elles sont vides) ;
// - `choiceActions` : les choix qui manquent à une colonne de choix déjà là (un ModifyColumn de ses options, sans rien perdre), dans un lot à part qui peut être refusé sans
//   défaire l'agenda ; `restore` les lui rend ; `baseOptions` : les options des colonnes de base quand Calendrier_Events naît avec l'agenda (dans son AddTable).
export function templateColumnActions(tables = {}, template = null, { lang = 'en', trigger = true } = {}) {
  const problem = templateProblem(tables, template);
  if (problem) throw new Error(`écriture refusée : ${problem}`);
  const actions = [];
  const choiceActions = [];
  const createdColumns = [];
  const restore = [];
  const baseOptions = {};
  const columns = template?.columns ?? [];
  const createdMacros = columns.some(isMacroRef) && !tables[MACROS_TABLE];
  const { nameRef } = macrosInfo(tables);
  const existing = eventColumns(tables);
  for (const wanted of columns) {
    const found = existing.find(column => column.id === wanted.id);
    const options = widgetOptions(wanted, found);
    if (!found) {
      createdColumns.push(wanted.id);
      // La colonne montrée : le nom de la macro, ou celle que le modèle donne (`visibleCol` : la salle, rooms.js).
      const shown = isMacroRef(wanted) && Number.isInteger(nameRef) ? { visibleCol: nameRef } : Number.isInteger(wanted.visibleCol) ? { visibleCol: wanted.visibleCol } : {};
      actions.push(['AddColumn', EVENTS_TABLE, wanted.id, { type: wanted.type, label: columnLabel(wanted.id, lang), isFormula: false, ...(options ? { widgetOptions: options } : {}), ...shown }]);
    } else if ((wanted.choices ?? []).some(c => !found.choices?.some(old => old.value === c.value))) {
      if (!tables[EVENTS_TABLE]) { baseOptions[wanted.id] = options; continue; }
      choiceActions.push(['ModifyColumn', EVENTS_TABLE, wanted.id, { widgetOptions: options }]);
      restore.push(['ModifyColumn', EVENTS_TABLE, wanted.id, { widgetOptions: Object.keys(found.options ?? {}).length ? JSON.stringify(found.options) : widgetOptions({}, found) ?? '' }]);
    }
  }
  const answers = templateActionColumns(existing, template, { lang, trigger });
  actions.push(...answers.actions);
  createdColumns.push(...answers.created);
  return { tableActions: createdMacros ? [macrosTableAction(lang)] : [], actions, choiceActions, baseOptions, createdColumns, helperColumns: answers.helpers, createdMacros, restore };
}

const inLang = (text, lang) => (typeof text === 'string' ? text : text?.[lang] ?? text?.fr ?? '');
// Les Actions d'un modèle (`template.actions` : [{ id, label: { fr, en }, choices: [{ id, fr, en }] }], responses.js) : les colonnes des choix dans Calendrier_Events, identifiants
// anglais (`<id>_<choix>`), libellés dans la langue de l'app, et hors de GFS (`trigger`) la colonne d'aide `<id>_By`. Une Action dont une colonne existe déjà n'est pas refaite.
function templateActionColumns(existing, template, { lang, trigger }) {
  const out = { actions: [], created: [], helpers: [] };
  for (const action of template?.actions ?? []) {
    const ids = action.choices.map(choice => `${action.id}_${choice.id}`);
    if (ids.some(id => existing.some(column => column.id === id))) continue;
    const made = actionColumns(EVENTS_TABLE, { label: inLang(action.label, lang), choices: action.choices.map(choice => inLang(choice, lang)), ids, byId: `${action.id}_By`,
      trigger, byLabel: lang === 'en' ? 'by' : 'par', taken: existing.map(column => column.id) });
    out.actions.push(...made);
    out.created.push(...made.map(item => item[2]));
    if (trigger) out.helpers.push(`${action.id}_By`);
  }
  return out;
}

// Le lot suivant, une fois les tables relues : chaque Référence créée ici a sa colonne d'aide (sans quoi Grist montre des numéros ; consigne 004 de GFS : SetDisplayFormula dans
// un second lot, sur un numéro qui existe déjà) : le nom de la macro, ou la colonne que le modèle dit montrer (`display` : le nom de la salle, consigne 017).
export function templateDisplayActions(tables = {}, createdColumns = [], template = null) {
  const columns = tables[EVENTS_TABLE]?.columns ?? [];
  const shownBy = column => (isMacroRef(column) ? MACRO_COLUMNS.name : template?.columns?.find(wanted => wanted.id === column.id && wanted.type === column.type)?.display ?? null);
  return createdColumns.map(id => columns.find(column => column.id === id)).filter(column => column && shownBy(column))
    .map(column => displayAction(EVENTS_TABLE, column.ref, column.id, shownBy(column)));
}

const SKIP = new Set(['day', 'from', 'to', 'endDay', 'macro', 'key']);

// Les dates des exemples : le jour 0 est le lundi de la semaine en cours (`now` : l'instant de référence).
export const anchorOf = now => debutDeSemaine(aujourdhui(now));

// Le lot des macros d'exemple (null quand il n'y en a pas) : les colonnes que la table a, des jours sans heure.
export function exampleMacrosAction(tables, examples, now) {
  const list = examples?.macros ?? [];
  if (!list.length) return null;
  const has = new Set((tables[MACROS_TABLE]?.columns ?? []).map(column => column.id));
  const monday = anchorOf(now);
  const values = {
    [MACRO_COLUMNS.name]: list.map(m => m.Name ?? ''), [MACRO_COLUMNS.start]: list.map(m => toGrist(ajouterJours(monday, m.day), 'Date')),
    [MACRO_COLUMNS.end]: list.map(m => toGrist(ajouterJours(monday, m.endDay ?? m.day), 'Date')), [MACRO_COLUMNS.place]: list.map(m => m.Place ?? ''),
  };
  return ['BulkAddRecord', MACROS_TABLE, list.map(() => null), Object.fromEntries(Object.entries(values).filter(([id]) => has.has(id)))];
}

function cellOf(value, column) {
  const type = baseType(column.type);
  if (type === 'ChoiceList') return Array.isArray(value) && value.length ? ['L', ...value] : null;
  if (type === 'Bool') return Boolean(value);
  if (type === 'Ref') return Number.isInteger(value) && value > 0 ? value : 0;
  if (type === 'Numeric' || type === 'Int') return typeof value === 'number' ? value : null;
  return value ?? '';
}

// Le lot des événements d'exemple : tous dans l'agenda `agendaId`, chacun avec la macro qu'il cite (`macroIds` : { clé : numéro de ligne }). Seules les colonnes que la table a
// reçoivent une valeur (jamais une colonne absente). Début et fin : l'heure donnée, dans le fuseau de chaque colonne.
export function exampleEventsAction(tables, examples, { agendaId, now, macroIds = {} }) {
  const list = examples?.events ?? [];
  const columns = tables[EVENTS_TABLE]?.columns ?? [];
  if (!list.length || !columns.length) return null;
  const byId = new Map(columns.filter(column => !column.isFormula).map(column => [column.id, column]));
  const monday = anchorOf(now);
  const macroColumn = columns.find(isMacroRef);
  const names = [...new Set(list.flatMap(event => Object.keys(event).filter(key => !SKIP.has(key))))].filter(id => byId.has(id) && !['Start', 'End', AGENDA].includes(id));
  const values = { [AGENDA]: list.map(() => agendaId) };
  if (byId.has('Start')) values.Start = list.map(e => toGrist(`${ajouterJours(monday, e.day)}T${e.from}`, byId.get('Start').type));
  if (byId.has('End')) values.End = list.map(e => toGrist(`${ajouterJours(monday, e.endDay ?? e.day)}T${e.to}`, byId.get('End').type));
  for (const id of names) values[id] = list.map(event => cellOf(event[id], byId.get(id)));
  if (macroColumn) values[macroColumn.id] = list.map(event => macroIds[event.macro] ?? 0);
  return ['BulkAddRecord', EVENTS_TABLE, list.map(() => null), values];
}
