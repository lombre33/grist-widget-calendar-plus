// Qui a créé un événement, qui l'a mis à la corbeille (demande du porteur du 04/12/2026 : « quand un évènement est créé, côté admin il faudrait voir qui l'a créé, et pareil sur
// les évènements mis à la corbeille » ; choix « Oui, partout »). Deux colonnes Texte dans les événements d'un agenda (`Calendrier_Events`), jamais des attributs :
// - « Créé par » (`CreatedBy`) naît avec la table, ou au premier « Créer » d'un agenda d'avant ; « Mis à la corbeille par » (`DeletedBy`) naît au premier « Mettre à la corbeille ».
// - Hors de GFS, Grist les remplit lui-même (formules déclenchées sur `user`, mesurées dans Grist 1.7.19 : test/grist/sonde-provenance.cjs) : « Créé par » à l'ajout d'une ligne
//   seulement ; « Mis à la corbeille par » quand la date de la corbeille se remplit, gardée tant qu'elle reste remplie, vidée à la restauration. Une valeur donnée par l'app l'emporte.
// - Dans GFS, une app ne pose pas de formule : Calendar+ écrit ce que GFS dit de la personne (`identite`), au même format.
// Le texte est « Prénom Nom <adresse> », ou l'adresse seule. Une colonne se reconnaît à sa marque dans ses options (`calProvenance`), pas à son nom. Pur : aucun Grist, aucun DOM.
import { columnLabel } from '../grist/column-labels.js';
import { hiddenFor } from '../rights/visibility.js';

export const PROVENANCE_KEY = 'calProvenance';
// « Modéré par » (`reviewed`) : l'historique des décisions du circuit de validation (app/moderation/review.js).
export const KINDS = Object.freeze({ created: 'CreatedBy', deleted: 'DeletedBy', reviewed: 'ReviewedBy' });

// La personne telle que Grist la donne aux formules : son nom et son adresse, ou l'adresse seule quand le nom n'en dit pas plus.
export const WHO = '(u"%s <%s>" % (user.Name, user.Email)) if user.Name and user.Name != user.Email else user.Email';
// « Mis à la corbeille par » : la personne qui remplit la date de la corbeille ; la valeur gardée tant que la date reste (`value`) ; vide à la restauration. `recalcWhen: 2` (à chaque
// changement de la ligne) plutôt qu'une dépendance à la seule date : celle-ci demande le numéro de la colonne de la date, qui n'existe pas encore quand elle naît dans le même lot.
export const deletedFormula = trashColId => `(value or (${WHO})) if $${trashColId} else ""`;

const optionsOf = column => (column?.options && typeof column.options === 'object' ? column.options : {});
// La sorte d'une colonne de provenance ('created', 'deleted' ou 'reviewed'), ou null.
export const provenanceKind = column => (Object.hasOwn(KINDS, optionsOf(column)[PROVENANCE_KEY]) ? optionsOf(column)[PROVENANCE_KEY] : null);
export const isProvenanceColumn = column => provenanceKind(column) !== null;
// La colonne de `kind` d'une table : celle qui porte sa marque, sinon celle de son identifiant (une marque perdue ne fait jamais naître une deuxième colonne).
export const provenanceColumnOf = (columns, kind) => (columns ?? []).find(column => provenanceKind(column) === kind) ?? (columns ?? []).find(column => column?.id === KINDS[kind]) ?? null;
// Calendar+ y écrit (dans GFS) : une colonne de données sans formule déclenchée ; jamais une formule.
export const writable = column => Boolean(column) && !column.isFormula && !column.trigger;

// La colonne à créer : son identifiant (libre dans la table), son libellé dans la langue de l'app, sa marque ; `trigger` : hors de GFS, sa formule déclenchée ; `trashColId` : la
// colonne de la corbeille (« Mis à la corbeille par » seulement) ; `formula` : { formula, recalcWhen } d'une autre sorte (« Modéré par » : review.js).
export function provenanceColumnSpec(kind, { trigger = false, lang = 'en', trashColId = null, taken = [], formula: own = null } = {}) {
  const base = KINDS[kind];
  const used = new Set(taken.map(id => String(id).toLowerCase()));
  let id = base;
  for (let n = 2; used.has(id.toLowerCase()); n += 1) id = `${base}${n}`;
  const formula = own ?? (kind === 'created' ? { formula: WHO, recalcWhen: 0 } : { formula: deletedFormula(trashColId), recalcWhen: 2 });
  return { id, type: 'Text', label: columnLabel(base, lang), isFormula: false, widgetOptions: JSON.stringify({ [PROVENANCE_KEY]: kind }), ...(trigger ? formula : {}) };
}
export const addProvenanceAction = (tableId, { id, ...info }) => ['AddColumn', tableId, id, info];

// Le texte écrit par l'app dans GFS : `identity` = { email, nom? } (GfsLink.identity()), ou null quand GFS ne dit pas qui écrit.
export function whoText(identity) {
  const email = typeof identity?.email === 'string' ? identity.email.trim() : '';
  if (!/^[^@\s<>]+@[^@\s<>]+$/.test(email)) return null;
  const name = typeof identity.nom === 'string' ? identity.nom.replace(/[<>]/g, '').trim() : '';
  return name && name !== email ? `${name} <${email}>` : email;
}

// Ce qu'une cellule dit de la personne : { name, email } (le nom montré, l'adresse en infobulle), ou null quand elle est vide.
export function parseWho(text) {
  const value = typeof text === 'string' ? text.trim() : '';
  if (!value) return null;
  const match = /^(.+?)\s*<([^<>\s]+@[^<>\s]+)>$/.exec(value);
  if (match) return { name: match[1], email: match[2] };
  return /^[^@\s]+@[^@\s]+$/.test(value) ? { name: value, email: value } : { name: value, email: null };
}

// Les valeurs à ajouter à une écriture de l'app : la personne dans la colonne quand Calendar+ y écrit et sait qui écrit (dans GFS), rien sinon (Grist la remplit, ou on ne sait pas).
export const stampOf = (column, who) => (writable(column) && who ? { [column.id]: who } : {});

// Une ligne neuve (`AddRecord`) ou un lot (`BulkAddRecord`) qui porte la personne dans « Créé par », quand Calendar+ l'écrit ; l'action telle quelle sinon.
export function stampedAction(action, column, who) {
  if (!Array.isArray(action) || !writable(column) || !who) return action;
  if (action[0] === 'AddRecord') return [action[0], action[1], action[2], { ...action[3], [column.id]: who }];
  if (action[0] === 'BulkAddRecord') return [action[0], action[1], action[2], { ...action[3], [column.id]: action[2].map(() => who) }];
  return action;
}

// L'administration de l'agenda seule les lit (quiconque quand le rôle n'est pas connu, comme un attribut réservé à l'administration : rights/visibility.js). Un confort
// d'affichage : les cellules restent dans les lignes que Grist donne.
export const provenanceShown = state => Boolean(state?.scope) && !hiddenFor('admins', state?.rights);
// Ce qu'une ligne de la table lue dit de `kind` pour la personne qui regarde : { name, email }, ou null (pas montré, pas de colonne, cellule vide).
export function provenanceOf(state, row, kind) {
  if (!row || !provenanceShown(state)) return null;
  const column = provenanceColumnOf(state.model?.tables?.[state.tableId]?.columns, kind);
  return column ? parseWho(row[column.id]) : null;
}
// La colonne de `kind` que la personne qui regarde peut lire, ou null.
export const shownColumnOf = (state, kind) => (provenanceShown(state) ? provenanceColumnOf(state.model?.tables?.[state.tableId]?.columns, kind) : null);
