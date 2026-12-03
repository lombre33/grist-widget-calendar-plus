// L'attribut « Action » (choix du porteur du 03/12 : « Calendrier+, au clic ») : les réponses de chacun à un événement (Présent·e, Peut-être…), une ligne par personne et par
// événement dans la table `Calendrier_Responses` (le préfixe des tables de l'app, manifeste de GFS), créée au seul clic « Créer la colonne », avec Annuler. Ses colonnes : `Event`,
// une Référence vers la table lue ; `Person`, l'adresse de qui répond, que Grist remplit seul à la création de la ligne (formule déclenchée `user.Email`, mesuré dans Grist 1.7.19) ;
// puis une colonne Choix par Action (son nom et ses valeurs, ceux de la personne). Calendrier+ ne calcule rien dans le document : les comptes se font à l'affichage. Pur : aucun Grist,
// aucun DOM.
import { baseType } from './dates.js';

export const RESPONSES_TABLE = 'Calendrier_Responses';
export const EVENT = 'Event';
export const PERSON = 'Person';

const isAction = column => baseType(column.type) === 'Choice' && !column.isFormula && ![EVENT, PERSON].includes(column.id) && !column.id.startsWith('GFS_');

// Ce que sait le document de la table des réponses, pour la table lue : { exists, fits, columns (les Actions), refusal (une clé de texte, ou null) }. `tables` : model.js.
export function responsesInfo(tables, tableId) {
  const table = tables?.[RESPONSES_TABLE];
  if (!table) return { exists: false, fits: Boolean(tableId), columns: [], all: [], refusal: tableId ? null : 'menu.notReady' };
  const event = table.columns.find(c => c.id === EVENT);
  const fits = Boolean(tableId) && event?.type === `Ref:${tableId}`;
  return { exists: true, fits, columns: fits ? table.columns.filter(isAction) : [], all: table.columns, refusal: fits ? null : 'attr.reason.responsesOther' };
}

// Les actions de Grist pour une Action neuve : la table entière la première fois (sa page avec, comme « Ajouter une table » de Grist), sinon une colonne de plus. `colId` et `info`
// (le type, le nom, les choix) : ceux qu'addAttributeAction a vérifiés. `trigger` (par défaut) : Grist remplit `Person` ; dans GFS, qui donne l'adresse à l'app (`identite`) et
// refuse une formule sans la capacité `formules`, l'app l'écrit elle-même et la colonne n'a pas de formule.
export function responsesActions(tableId, info, { exists, trigger = true }) {
  const column = { ...info, isFormula: false };
  if (exists) return [['AddColumn', RESPONSES_TABLE, column.id, (({ id, ...rest }) => rest)(column)]];
  return [['AddTable', RESPONSES_TABLE, [
    { id: EVENT, label: EVENT, type: `Ref:${tableId}`, isFormula: false },
    trigger ? { id: PERSON, label: PERSON, type: 'Text', isFormula: false, formula: 'user.Email', recalcWhen: 0 } : { id: PERSON, label: PERSON, type: 'Text', isFormula: false },
    column,
  ]]];
}

const filled = value => typeof value === 'string' && value !== '';
const sameEvent = (row, eventId) => Number(row[EVENT]) === Number(eventId);

// Pour un événement et une Action : la dernière ligne de chaque personne (la plus récente l'emporte, une ligne en double ne compte qu'une fois), la mienne (`me` : mon adresse, ou
// null quand l'app ne la sait pas encore), et le compte de chaque choix, dans l'ordre des choix de la colonne (une valeur hors de la liste vient après).
export function tally(rows, eventId, column, me = null) {
  const latest = new Map();
  for (const row of (rows ?? []).filter(r => sameEvent(r, eventId)).sort((a, b) => a.id - b.id)) latest.set(String(row[PERSON] ?? `#${row.id}`).toLowerCase(), row);
  const mine = me ? latest.get(String(me).toLowerCase()) ?? null : null;
  const counts = new Map((column.choices ?? []).map(c => [c.value, 0]));
  for (const row of latest.values()) if (filled(row[column.id])) counts.set(row[column.id], (counts.get(row[column.id]) ?? 0) + 1);
  return { mineRow: mine?.id ?? null, mine: filled(mine?.[column.id]) ? mine[column.id] : null, counts: [...counts].map(([value, count]) => ({ value, count })) };
}

// L'action d'un clic sur un choix : le même choix qu'avant le retire (la cellule se vide, la ligne reste), un autre le remplace, et sans ligne à moi, une ligne neuve (Grist y met mon
// adresse ; dans GFS, l'app la connaît et l'écrit). `current` : tally().
export function answerAction(eventId, column, value, current, me = null) {
  if (current.mineRow) return ['UpdateRecord', RESPONSES_TABLE, current.mineRow, { [column.id]: current.mine === value ? null : value }];
  return ['AddRecord', RESPONSES_TABLE, null, { [EVENT]: Number(eventId), [column.id]: value, ...(me ? { [PERSON]: me } : {}) }];
}

// Ce que la fiche d'un événement montre des Actions : une rangée par Action, ses choix avec leur compte et le mien. `responses` : { columns, rows } (la source), ou null.
export function answerBlocks(responses, eventId, me = null) {
  if (!responses) return [];
  return responses.columns.map(column => {
    const current = tally(responses.rows, eventId, column, me);
    return { colId: column.id, label: column.label, mine: current.mine, choices: current.counts.map(({ value, count }) => ({ value, count, mine: value === current.mine })) };
  });
}
