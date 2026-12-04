// Les agendas, fichiers de l'explorateur de GFS (consigne 007 de GFS, contrats 2.4 et 11.19) : un agenda est une ligne de `Calendrier_Agendas` (son nom, `Kind` qui vaut toujours
// « agenda », la date et l'auteur de sa dernière écriture) ; ses événements sont les lignes de `Calendrier_Events` dont la Référence `Agenda` le désigne, toujours remplie à la
// création (un événement sans agenda ne serait lisible que d'un propriétaire). Les deux tables naissent au premier « Créer l'agenda », jamais avant. Les noms sont anglais
// d'emblée (le préfixe est celui du manifeste de l'app dans GFS). Le calendrier que la personne utilisait déjà reste une vue sur sa table (`cal_table`) : rien n'est converti.
// Pur : aucun Grist, aucun DOM.
import { suits } from './new-table.js';
import { columnLabel } from './column-labels.js';
import { provenanceColumnSpec } from '../provenance/provenance.js';

export const AGENDAS_TABLE = 'Calendrier_Agendas';
export const EVENTS_TABLE = 'Calendrier_Events';
export const AGENDA = 'Agenda';
export const AGENDA_KIND = 'agenda';
// `Settings` : les réglages de l'agenda, du JSON (champs montrés, profil, vue d'ouverture, modèle : agenda-templates.js ; choix du porteur du 03/12).
export const AGENDA_COLUMNS = Object.freeze({ name: 'Name', kind: 'Kind', at: 'ModifiedAt', by: 'ModifiedBy', settings: 'Settings' });
const EVENT_COLUMNS = [['Title', 'Text'], ['Start', 'DateTime'], ['End', 'DateTime'], ['Category', 'Choice'], ['Place', 'Text'], ['Person', 'Text'], ['Description', 'Text']];

// Les colonnes de `Calendrier_Events` telles qu'elle naît (la forme de model.js), pour un modèle installé avant elle.
export const eventBaseColumns = (zone = 'UTC') => [{ id: AGENDA, type: `Ref:${AGENDAS_TABLE}` }, ...EVENT_COLUMNS.map(([id, type]) => ({ id, type: type === 'DateTime' ? `DateTime:${zone}` : type }))]
  .map(column => ({ ...column, label: column.id, isFormula: false, choices: [], widget: null }));
const NAME_MAX = 120;

// Ce que demande une ouverture de GFS (`GfsLink.opening()` ou l'appel `ouvrir`) : { kind: 'open', id } pour un agenda à ouvrir (`id` : null quand il ne se lit pas comme un
// numéro de ligne), { kind: 'new' } pour « Nouveau › Agenda » ({ kind: 'new', template } depuis un modèle), null pour tout le reste (l'app suit alors son ordre habituel : la table de la vue).
export function agendaOpening(opening) {
  if (!opening || typeof opening !== 'object') return null;
  if (opening.fichier) {
    if (opening.fichier.type && opening.fichier.type !== AGENDA_KIND) return null;
    const id = Number(opening.fichier.id);
    return { kind: 'open', id: Number.isInteger(id) && id > 0 ? id : null };
  }
  // « Depuis un modèle » de GFS (`modele: { id }`, catalogue modeles/modeles.json) : la fenêtre « Nouvel agenda » s'ouvre sur ce modèle.
  if (typeof opening.modele?.id === 'string' && opening.modele.id) return { kind: 'new', template: opening.modele.id };
  return opening.type === AGENDA_KIND ? { kind: 'new' } : null;
}

// Pourquoi on ne peut pas créer d'agenda dans ce document (une clé de texte), ou null : une table du même nom qui n'a pas les colonnes attendues (Calendrier+ n'écrit jamais une
// colonne absente, ni ne change une table qui n'est pas la sienne).
export function agendaTablesProblem(tables = {}) {
  const agendas = tables[AGENDAS_TABLE];
  if (agendas && !agendas.columns.some(c => c.id === AGENDA_COLUMNS.name && !c.isFormula)) return 'agenda.badAgendas';
  const events = tables[EVENTS_TABLE];
  if (events && !events.columns.some(c => c.id === AGENDA && c.type === `Ref:${AGENDAS_TABLE}` && !c.isFormula)) return 'agenda.badEvents';
  if (events && !suits(events.columns)) return 'agenda.badEvents';
  return null;
}

export const agendaName = name => String(name ?? '').trim().slice(0, NAME_MAX);

// Les actions de Grist du premier « Créer l'agenda » : les tables qui manquent (leur page avec, comme « Ajouter une table » de Grist), puis la ligne de l'agenda, en un seul lot.
// `zone` : le fuseau du navigateur (Début et Fin gardent l'heure) ; `me` : l'adresse de la personne, ou null ; `now` : la date en secondes. Seules les colonnes que la table a
// reçoivent une valeur. `settings` : le texte de `Settings` (un modèle), ou '' ; la colonne est ajoutée à une table d'avant qui ne l'a pas, seulement s'il y a des réglages.
// `before` : les actions d'un modèle (ses colonnes), posées entre les tables et la ligne. Rend { actions, createdTables, createdSettings }.
// `eventOptions` : { colonne : widgetOptions } des colonnes de base quand Calendrier_Events naît (les choix de Category d'un modèle).
// `provenance` : { trigger } pour que Calendrier_Events naisse avec « Créé par » (app/provenance/ ; `trigger` : hors de GFS, Grist la remplit), ou null.
export function newAgendaActions(tables = {}, { name, zone = 'UTC', me = null, now = Math.floor(Date.now() / 1000), settings = '', before = [], eventOptions = {}, lang = 'en', provenance = null }) {
  const clean = agendaName(name);
  if (!clean) throw new Error('écriture refusée : agenda.noName');
  const problem = agendaTablesProblem(tables);
  if (problem) throw new Error(`écriture refusée : ${problem}`);
  const actions = [];
  const createdTables = [];
  const { name: nameCol, kind, at, by, settings: settingsCol } = AGENDA_COLUMNS;
  if (!tables[AGENDAS_TABLE]) {
    createdTables.push(AGENDAS_TABLE);
    actions.push(['AddTable', AGENDAS_TABLE, [[nameCol, 'Text'], [kind, 'Text'], [at, `DateTime:${zone}`], [by, 'Text'], [settingsCol, 'Text']]
      .map(([id, type]) => ({ id, label: columnLabel(id, lang), type, isFormula: false }))]);
  }
  if (!tables[EVENTS_TABLE]) {
    createdTables.push(EVENTS_TABLE);
    actions.push(['AddTable', EVENTS_TABLE, [{ id: AGENDA, label: columnLabel(AGENDA, lang), type: `Ref:${AGENDAS_TABLE}`, isFormula: false },
      ...EVENT_COLUMNS.map(([id, type]) => ({ id, label: columnLabel(id, lang), type: type === 'DateTime' ? `DateTime:${zone}` : type, isFormula: false, ...(eventOptions[id] ? { widgetOptions: eventOptions[id] } : {}) })),
      ...(provenance ? [provenanceColumnSpec('created', { trigger: Boolean(provenance.trigger), lang })] : [])]]);
  }
  const old = tables[AGENDAS_TABLE]?.columns ?? null;
  const createdSettings = Boolean(old && settings && !old.some(c => c.id === settingsCol));
  if (old?.some(c => c.id === settingsCol && c.isFormula) && settings) throw new Error('écriture refusée : agenda.badAgendas');
  if (createdSettings) actions.push(['AddColumn', AGENDAS_TABLE, settingsCol, { type: 'Text', label: columnLabel(settingsCol, lang), isFormula: false }]);
  actions.push(...before);
  const has = id => !old || createdSettings && id === settingsCol || old.some(c => c.id === id && !c.isFormula);
  const values = { [nameCol]: clean, [kind]: AGENDA_KIND, [at]: now, [by]: me ?? '', ...(settings ? { [settingsCol]: settings } : {}) };
  actions.push(['AddRecord', AGENDAS_TABLE, null, Object.fromEntries(Object.entries(values).filter(([id]) => has(id)))]);
  return { actions, createdTables, createdSettings };
}

// La ligne d'un agenda parmi celles de `Calendrier_Agendas` (rowsOf), ou null : absente (supprimée) ou cachée par son partage, Grist ne la donne pas.
export function agendaRow(rows, id) {
  return (rows ?? []).find(row => row.id === id) ?? null;
}

// Les événements d'un agenda parmi les lignes de `Calendrier_Events`.
export const agendaEvents = (rows, id) => (rows ?? []).filter(row => Number(row[AGENDA]) === id);

// Un ajout dans la table d'un agenda porte sa Référence (`scope` : { id } de l'agenda ouvert, ou null hors agenda : l'action reste telle quelle).
export function scopedAction(action, scope) {
  if (!scope || !Array.isArray(action)) return action;
  if (action[0] === 'AddRecord') return [action[0], action[1], action[2], { ...action[3], [AGENDA]: scope.id }];
  if (action[0] === 'BulkAddRecord') return [action[0], action[1], action[2], { ...action[3], [AGENDA]: action[2].map(() => scope.id) }];
  return action;
}
