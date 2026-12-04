// L'attribut « Action » (les réponses de chacun à un événement : Je participe, Peut-être…). Choix du porteur du 03/12, 13 h 38 : les réponses vont **dans la ligne de l'événement**,
// une colonne par choix, et la table `Calendrier_Responses` disparaît (moins de tables). Une Action « Participation » aux choix « Je participe » et « Peut-être » donne, dans la table
// lue, les colonnes Texte « Participation · Je participe » et « Participation · Peut-être », où sont les adresses de qui a choisi, une par ligne de la cellule : lisibles telles
// quelles dans Grist. Les options de cellule de chaque colonne disent à quelle Action et à quel choix elle sert (`calAction`, `calChoice`), le libellé seul ne suffirait pas.
// Hors de GFS, l'app ne sait pas qui répond : une colonne d'aide « Participation · par » (formule déclenchée `user.Email` à chaque modification de la ligne, mesuré dans Grist 1.7.19)
// le lui apprend à la première réponse. Dans GFS, l'adresse vient de `GfsLink.identity()` (`identite`) et il n'y a pas de formule. Calendrier+ ne calcule rien dans le document :
// les comptes se font à l'affichage. Pur : aucun Grist, aucun DOM.
import { baseType } from './dates.js';

export const ACTION_KEY = 'calAction';
export const CHOICE_KEY = 'calChoice';
export const BY_KEY = 'calActionBy';
// Ce qu'on écrit le temps d'apprendre son adresse (hors de GFS, à la première réponse) ; jamais laissé dans une cellule.
export const PROBE = '…';

const ascii = text => String(text).normalize('NFD').replace(/[̀-ͯ]/g, '');
// L'identifiant d'une colonne d'Action : `<Action>_<choix>`, comme Grist les écrit (lettres, chiffres, « _ », jamais un chiffre en tête).
export function actionColumnId(action, choice) {
  const id = ascii(`${action}_${choice}`).replace(/[^A-Za-z0-9_]+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
  return /^[A-Za-z]/.test(id) ? id : `A_${id}`;
}

const optionsOf = column => (column?.options && typeof column.options === 'object' ? column.options : {});
const isText = column => baseType(column.type) === 'Text' && !column.isFormula;

// Les Actions de la table lue, d'après les options de ses colonnes : [{ key, label, choices: [{ value, colId }], by }] (`by` : la colonne d'aide, ou null), dans l'ordre des colonnes.
export function actionsOf(columns) {
  const actions = new Map();
  for (const column of columns ?? []) {
    const options = optionsOf(column);
    const key = options[ACTION_KEY];
    if (typeof key !== 'string' || !key || typeof options[CHOICE_KEY] !== 'string' || !isText(column)) continue;
    if (!actions.has(key)) actions.set(key, { key, label: key, choices: [], by: null });
    actions.get(key).choices.push({ value: options[CHOICE_KEY], colId: column.id });
  }
  for (const column of columns ?? []) {
    const key = optionsOf(column)[BY_KEY];
    if (actions.has(key)) actions.get(key).by = column.id;
  }
  return [...actions.values()];
}

// Une colonne qui sert une Action (un choix ou l'aide) : jamais une rubrique, un champ ni un rôle du calendrier.
export const isActionColumn = column => typeof optionsOf(column)[ACTION_KEY] === 'string' || typeof optionsOf(column)[BY_KEY] === 'string';

const same = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
// Les adresses d'une cellule (une par ligne), sans doublon ni ligne vide.
export function peopleIn(cell) {
  const list = [];
  for (const item of String(cell ?? '').split('\n').map(text => text.trim()).filter(text => text && text !== PROBE)) if (!list.some(old => same(old, item))) list.push(item);
  return list;
}

// Ce que la fiche d'un événement montre des Actions : une rangée par Action, ses choix avec leur compte et le mien. `row` : la ligne de l'événement ; `me` : mon adresse, ou null.
export function answerBlocks(actions, row, me = null) {
  return (actions ?? []).map(action => {
    const choices = action.choices.map(({ value, colId }) => {
      const people = peopleIn(row?.[colId]);
      return { value, count: people.length, mine: Boolean(me) && people.some(person => same(person, me)) };
    });
    return { colId: action.key, label: action.label, mine: choices.find(choice => choice.mine)?.value ?? null, choices };
  });
}

// Les cellules à écrire quand je choisis `value` : mon adresse quitte les autres choix, et rejoint celui-ci, sauf s'il était déjà le mien (le même choix retire ma réponse).
export function answerCells(action, row, value, me) {
  const cells = {};
  const wasMine = peopleIn(row?.[action.choices.find(choice => choice.value === value)?.colId]).some(person => same(person, me));
  for (const { value: choice, colId } of action.choices) {
    const people = peopleIn(row?.[colId]);
    const next = people.filter(person => !same(person, me));
    if (choice === value && !wasMine) next.push(me);
    if (next.length !== people.length || next.some((person, i) => person !== people[i])) cells[colId] = next.join('\n');
  }
  return cells;
}

// La colonne d'aide (formule `user.Email`) se pose-t-elle ? Jamais dans GFS, que GFS dise l'adresse ou pas encore (consigne 012 de GFS, points 1 et 2 : son courtier refuse une
// colonne à formule, et tout le lot avec : l'agenda d'un modèle à Action ne se créait pas sans adresse connue). `identity` : { hosted() → GFS héberge l'app, known() → GFS a dit
// l'adresse } ; hors de GFS, oui.
export const helperFormulas = identity => !(identity?.hosted?.() || identity?.known?.());

// Les colonnes d'une Action neuve dans la table `tableId` : une par choix, puis, hors de GFS (`trigger`), la colonne d'aide qui apprend à l'app qui répond. `label` : le nom de
// l'Action ; `choices` : ses choix ; `taken` : les identifiants déjà pris (refusé : aucune colonne n'en remplace une autre) ; `byLabel` : le libellé de l'aide, dans la langue de l'app ;
// `ids` et `byId` : des identifiants donnés (un modèle d'agenda garde des identifiants anglais quand les libellés suivent la langue), sinon tirés du nom et des choix.
export function actionColumns(tableId, { label, choices, taken = [], trigger = true, byLabel = 'par', ids: given = null, byId = null }) {
  const ids = given ?? choices.map(choice => actionColumnId(label, choice));
  const by = byId ?? actionColumnId(label, 'By');
  const clash = [...ids, ...(trigger ? [by] : [])].find(id => taken.some(old => same(old, id)));
  if (clash || new Set(ids.map(id => id.toLowerCase())).size !== ids.length) throw new Error('écriture refusée : attr.error.exists');
  const actions = choices.map((choice, i) => ['AddColumn', tableId, ids[i], { type: 'Text', label: `${label} · ${choice}`, isFormula: false,
    widgetOptions: JSON.stringify({ [ACTION_KEY]: label, [CHOICE_KEY]: choice, wrap: true }) }]);
  if (trigger) actions.push(['AddColumn', tableId, by, { type: 'Text', label: `${label} · ${byLabel}`, isFormula: false, formula: 'user.Email', recalcWhen: 2, widgetOptions: JSON.stringify({ [BY_KEY]: label }) }]);
  return actions;
}
