// Les administrateurs d'un agenda désignés par groupes, hors de GFS (réponse du porteur du 04/12, 10 h 56 : « Si activer et permission avancées activité, reprendre via les groupe
// définie dans la table d'appairaillage et demander à l'user quel groupe sont admin » ; choix du 04/12, 11 h 42 : Calendar+ pose la colonne `Admins` et les règles d'accès au
// clic d'un propriétaire). Un widget ne sait pas qui est connecté : c'est Grist qui le sait, dans ses règles. Calendar+ coche des groupes dans la colonne `Admins` de l'agenda
// et pose des règles qui montrent cette cellule aux seuls propriétaires et membres de ces groupes, et leur réservent `Settings` ; à l'ouverture, une cellule que Grist cache dit
// « contributeur », une cellule qu'il montre dit « administration ». Mesuré dans Grist 1.7.19 à trois personnes (test/grist/sonde-admins.cjs) :
// - le widget d'une propriétaire pose les règles (`_grist_ACLResources`, `_grist_ACLRules`), et Grist recharge alors la page de chacun : ce geste n'entre pas dans la pile
//   Annuler / Rétablir, son retour est « Retirer les règles », dans la même fenêtre ;
// - une cellule cachée arrive au widget comme ['C'] ; une personne non propriétaire lit `_grist_ACLRules` vide ;
// - cocher ou décocher un groupe change une donnée : rien ne se recharge, Annuler et Rétablir comme les autres gestes ;
// - Grist refuse « Blocked by column update access rules » à qui n'est ni propriétaire ni d'un groupe coché ; créer un agenda, un événement, renommer restent permis.
// Pur : aucun Grist, aucun DOM.
import { AGENDAS_TABLE, AGENDA_COLUMNS } from '../grist/agenda-files.js';
import { baseType } from '../grist/dates.js';
import { columnLabel } from '../grist/column-labels.js';

export const ADMINS = 'Admins';
export const RULES_MEMO = 'Calendar+';
const SETTINGS = AGENDA_COLUMNS.settings;
const GROUP_TYPES = ['Choice', 'Text'];

export const isCensored = value => Array.isArray(value) && value[0] === 'C';
const listOf = value => (Array.isArray(value) && value[0] === 'L' ? value.slice(1).map(String).filter(Boolean) : []);

// Ce que la cellule `Admins` de l'agenda ouvert dit du rôle : 'hidden' (Grist la cache : la personne n'est d'aucun groupe coché), 'listed' (des groupes, que Grist montre : une
// propriétaire ou un membre), ou null (pas de colonne, aucun groupe coché : les propriétaires administrent, comme avant).
export function adminsState(row) {
  if (!row || !(ADMINS in row)) return null;
  if (isCensored(row[ADMINS])) return 'hidden';
  return listOf(row[ADMINS]).length ? 'listed' : null;
}
// Les groupes cochés d'un agenda (rien quand Grist les cache).
export const adminGroups = row => listOf(row?.[ADMINS]);

// Les attributs d'utilisateur du document (« Règles d'accès », la table d'appariement) : [{ name, tableId, lookupColId, charId }], d'après les lignes de `_grist_ACLRules`.
export function userAttributesOf(ruleRows = []) {
  return ruleRows.map(row => {
    try { return JSON.parse(row?.userAttributes || 'null'); } catch (error) { return null; }
  }).filter(a => a && /^\w+$/.test(String(a.name)) && typeof a.tableId === 'string' && a.tableId && typeof a.lookupColId === 'string');
}

// Les colonnes qui peuvent dire le groupe d'une personne : dans la table de chaque attribut, une colonne Choix ou Texte autre que celle de l'adresse. `model` : model.js ;
// `rowsByTable` : les lignes des tables d'appariement (rowsOf). Rend [{ key, attribute, column, label, values }] ; `values` : les choix de la colonne et les valeurs des lignes.
export function groupSources(attributes = [], model = null, rowsByTable = {}) {
  const out = [];
  for (const attribute of attributes) {
    const table = model?.tables?.[attribute.tableId];
    for (const column of table?.columns ?? []) {
      if (column.id === attribute.lookupColId || !GROUP_TYPES.includes(baseType(column.type))) continue;
      const seen = (rowsByTable[attribute.tableId] ?? []).map(row => row[column.id]).filter(value => typeof value === 'string' && value.trim());
      const values = [...new Set([...(column.choices ?? []).map(c => c.value), ...seen])];
      out.push({ key: `${attribute.name}.${column.id}`, attribute: attribute.name, column: column.id, label: `${table.label ?? attribute.tableId} › ${column.label ?? column.id}`, values });
    }
  }
  return out;
}

// La condition des règles : ni propriétaire, ni d'un groupe coché de cet agenda (un agenda sans groupe coché reste à tous, comme avant).
export const notAdminFormula = ({ attribute, column }) => `user.Access != OWNER and rec.${ADMINS} and user.${attribute}.${column} not in rec.${ADMINS}`;
const SOURCE = new RegExp(`user\\.(\\w+)\\.(\\w+) not in rec\\.${ADMINS}`);

// Les règles de Calendar+ dans le document, d'après `_grist_ACLResources` et `_grist_ACLRules` (lisibles des seuls propriétaires) : { source ({ attribute, column }, ou null
// quand elles ne sont pas posées), ruleIds, resourceIds (celles qui ne portent que nos règles), clash (une règle du document porte déjà sur `Admins` ou `Settings` des agendas) }.
export function calendarRules(resourceRows = [], ruleRows = []) {
  const ours = ruleRows.filter(rule => rule.memo === RULES_MEMO);
  const match = ours.map(rule => SOURCE.exec(String(rule.aclFormula ?? ''))).find(Boolean);
  const mine = new Set(ours.map(rule => rule.resource));
  const resourceIds = [...mine].filter(id => ruleRows.every(rule => rule.resource !== id || rule.memo === RULES_MEMO));
  const covered = resource => resource.tableId === AGENDAS_TABLE && String(resource.colIds ?? '').split(',').some(col => col === ADMINS || col === SETTINGS);
  const clash = resourceRows.some(resource => covered(resource) && ruleRows.some(rule => rule.resource === resource.id && rule.memo !== RULES_MEMO));
  return { source: match ? { attribute: match[1], column: match[2] } : null, ruleIds: ours.map(rule => rule.id), resourceIds, clash };
}

// Poser les règles : deux ressources (les colonnes `Admins` et `Settings` des agendas) et trois règles marquées « Calendar+ », après celles du document.
export function rulesActions(source, ruleRows = []) {
  const pos = Math.max(0, ...ruleRows.map(rule => Number(rule.rulePos) || 0));
  const condition = notAdminFormula(source);
  const rule = (resource, aclFormula, permissionsText, n) => ['AddRecord', '_grist_ACLRules', null, { resource, aclFormula, permissionsText, rulePos: pos + n, memo: RULES_MEMO }];
  return [
    ['AddRecord', '_grist_ACLResources', -1, { tableId: AGENDAS_TABLE, colIds: ADMINS }],
    ['AddRecord', '_grist_ACLResources', -2, { tableId: AGENDAS_TABLE, colIds: SETTINGS }],
    rule(-1, 'user.Access != OWNER', '-U', 1),
    rule(-1, condition, '-R', 2),
    rule(-2, condition, '-U', 3),
  ];
}

// Retirer les règles (et la colonne, que Calendar+ a créée avec elles).
export function removeRulesActions({ ruleIds = [], resourceIds = [] } = {}, withColumn = true) {
  return [
    ...(ruleIds.length ? [['BulkRemoveRecord', '_grist_ACLRules', ruleIds]] : []),
    ...(resourceIds.length ? [['BulkRemoveRecord', '_grist_ACLResources', resourceIds]] : []),
    ...(withColumn ? [['RemoveColumn', AGENDAS_TABLE, ADMINS]] : []),
  ];
}

// La colonne `Admins` : une liste de choix, ceux des groupes connus.
export const adminsColumnAction = (values, lang = 'en') => ['AddColumn', AGENDAS_TABLE, ADMINS, { type: 'ChoiceList', label: columnLabel(ADMINS, lang), isFormula: false,
  widgetOptions: JSON.stringify({ choices: values }) }];
// Les choix de la colonne quand un groupe coché n'y est pas encore (rien sinon) ; `column` : la colonne de model.js.
export function adminsChoicesAction(column, groups) {
  const known = (column?.choices ?? []).map(c => c.value);
  const added = groups.filter(group => !known.includes(group));
  return added.length ? ['ModifyColumn', AGENDAS_TABLE, ADMINS, { widgetOptions: JSON.stringify({ ...(column?.options ?? {}), choices: [...known, ...added] }) }] : null;
}
// Les groupes cochés d'un agenda (vide : plus aucun groupe, les propriétaires seuls administrent).
export const adminsAction = (agendaId, groups) => ['UpdateRecord', AGENDAS_TABLE, agendaId, { [ADMINS]: groups.length ? ['L', ...groups] : null }];

// Ce que la fenêtre « Qui administre cet agenda ? » montre, d'après ce que Grist donne : `ruleRows` et `resourceRows` (les règles d'accès : vides pour qui n'est pas propriétaire,
// mesuré), `rowsByTable` (les tables d'appariement), `row` (la ligne de l'agenda ouvert), `chosen` (la clé du groupe choisie dans la fenêtre, avant que les règles soient posées).
// Rend { readable, posed, clash, attributes (leur nombre), sources, source (celle des règles posées, sinon la choisie, sinon la première), groups (cochés), values (les groupes à cocher) }.
export function adminsView({ ruleRows = [], resourceRows = [], model = null, rowsByTable = {}, row = null, chosen = null } = {}) {
  const attributes = userAttributesOf(ruleRows);
  const sources = groupSources(attributes, model, rowsByTable);
  const rules = calendarRules(resourceRows, ruleRows);
  const posedKey = rules.source ? `${rules.source.attribute}.${rules.source.column}` : null;
  const key = posedKey ?? (sources.some(s => s.key === chosen) ? chosen : sources[0]?.key ?? null);
  const source = sources.find(s => s.key === key) ?? (rules.source ? { key, ...rules.source, label: `${rules.source.attribute} › ${rules.source.column}`, values: [] } : null);
  const groups = adminGroups(row);
  return { readable: ruleRows.length > 0, posed: Boolean(rules.source), clash: rules.clash, attributes: attributes.length, sources, source, groups,
    values: [...new Set([...(source?.values ?? []), ...groups])], rules };
}

// Pourquoi « Poser les règles » est grisé (une clé de texte), ou null ; `picked` : les groupes cochés dans la fenêtre.
export function poseProblem(view, picked = []) {
  if (!view?.readable) return 'admins.ownerOnly';
  if (view.posed) return 'admins.posed';
  if (view.clash) return 'admins.clash';
  if (!view.attributes) return 'admins.noAttribute';
  if (!view.sources.length) return 'admins.noSource';
  return picked.length ? null : 'admins.pickGroup';
}

// Pourquoi « Retirer les règles… » est grisé, ou null.
export function removeProblem(view) {
  if (!view?.readable) return 'admins.ownerOnly';
  return view.posed ? null : 'admins.notPosed';
}

// Pourquoi les cases des groupes sont grisées, ou null : avant les règles, cocher ne fait que préparer « Poser les règles ».
export const groupsProblem = view => (view?.readable ? null : 'admins.ownerOnly');
