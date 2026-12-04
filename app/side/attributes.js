// Les attributs : les colonnes de la table lue qui portent une liste de valeurs (Choix, Choix multiple, Référence, Liste de références, Oui / non). Chacune donne une rubrique de la
// colonne de gauche, dont les cases sont ses valeurs (maquette v4.1, docs/maquette-unifiee/README.md). Calendrier+ les reconnaît seul ; la liste enregistrée dans les réglages de la vue
// (`cal_attributes`, au seul geste de la personne) les remplace, dans son ordre. Pur : aucun Grist, aucun DOM.
import { baseType } from '../grist/dates.js';
import { AGENDAS_TABLE } from '../grist/agenda-files.js';
import { isRepeatColumn } from '../repeat/repeat-model.js';
import { isActionColumn } from '../grist/responses.js';
import { unnamed } from '../grist/unnamed.js';
import { isProvenanceColumn } from '../provenance/provenance.js';

export const OPTION_ATTRIBUTES = 'cal_attributes';
export const BLANK = '';
const KINDS = ['Choice', 'ChoiceList', 'Ref', 'RefList', 'Bool'];
// Les rôles que le calendrier affiche déjà autrement : ils ne deviennent jamais une rubrique.
const CORE = ['title', 'start', 'end'];

export const isAttributeType = column => KINDS.includes(baseType(column?.type));
// La Référence d'un événement vers son agenda (`Calendrier_Events.Agenda`, consigne 007 de GFS) : la liste des Agendas la montre déjà, elle n'est jamais un attribut (retour
// d'Antoine du 03/12 : « Agenda apparaît en double »).
export const isAgendaLink = column => column?.target === AGENDAS_TABLE || String(column?.type ?? '').endsWith(`:${AGENDAS_TABLE}`);
const isRef = column => ['Ref', 'RefList'].includes(baseType(column.type));
const empty = value => value === null || value === undefined || value === '';

// Les colonnes qui font une rubrique. `saved` : la liste enregistrée (identifiants de colonnes), ou rien pour la reconnaissance seule.
export function attributeColumns(columns, mapping, saved) {
  const core = new Set(CORE.map(role => mapping?.[role]).filter(Boolean));
  // La colonne « Répétition » (app/repeat/) a sa partie dans la fiche : jamais en double comme rubrique ou Tag (vu dans le labo le 03/12).
  const usable = (columns ?? []).filter(column => isAttributeType(column) && !isAgendaLink(column) && !isRepeatColumn(column) && !core.has(column.id) && !isProvenanceColumn(column));
  if (!Array.isArray(saved)) return usable;
  const seen = new Set();
  return saved.filter(id => typeof id === 'string' && !seen.has(id) && seen.add(id)).map(id => usable.find(column => column.id === id)).filter(Boolean);
}

// Les champs de la fiche (Indicateur, Lien, Date, Texte : retour du 03/12) : les colonnes de la liste enregistrée dont les valeurs sont libres, dans son ordre ; jamais reconnues
// seules (une table a souvent bien des colonnes Texte), jamais une colonne qui tient déjà un rôle (titre, dates, lieu, description…), jamais une rubrique, jamais une colonne d'Action
// (ses réponses se montrent dans la fiche autrement), jamais « Créé par » ni « Mis à la corbeille par » (app/provenance/ : l'administration seule les lit, à leur place).
// Une Image (Pièces jointes) est un champ : elle se montre en logo de la fiche (emplacements, retour du 04/12), sinon dans l'encadré par son nombre d'images.
const FIELD_KINDS = ['Text', 'Numeric', 'Int', 'Date', 'DateTime', 'Attachments'];
export const isFieldType = column => FIELD_KINDS.includes(baseType(column?.type));
export function fieldColumns(columns, mapping, saved) {
  if (!Array.isArray(saved)) return [];
  const roles = new Set(Object.values(mapping ?? {}).filter(value => typeof value === 'string'));
  const seen = new Set();
  return saved.filter(id => typeof id === 'string' && !roles.has(id) && !seen.has(id) && seen.add(id))
    .map(id => (columns ?? []).find(column => column.id === id && isFieldType(column) && !isActionColumn(column) && !isProvenanceColumn(column))).filter(Boolean);
}

// Garde d'une liste enregistrée ce qui a un sens (une liste de textes), sinon rien : la reconnaissance reprend.
export const cleanAttributes = raw => (Array.isArray(raw) ? raw.filter(id => typeof id === 'string' && id) : undefined);

// Les clés d'une cellule : une par valeur (Choix multiple et Liste de références en donnent plusieurs), BLANK quand la cellule est vide. Une référence vaut son identifiant de ligne.
// Grist rend une liste sous la forme ['L', a, b] ; une référence vide vaut 0.
export function cellKeys(value, column) {
  if (baseType(column.type) === 'Bool') return [value === true ? 'true' : 'false'];
  const items = Array.isArray(value) ? (value[0] === 'L' ? value.slice(1) : value) : [value];
  const keys = items.filter(item => !empty(item) && !(isRef(column) && !(typeof item === 'number' && item > 0))).map(String);
  return keys.length ? keys : [BLANK];
}

// Une rubrique a-t-elle au moins une valeur écrite ? Oui / non : au moins un « Oui » (une case jamais cochée ne dit rien). Une rubrique sans valeur ne se montre pas (retour du 03/12).
export function hasValue(column, rows) {
  const bool = baseType(column.type) === 'Bool';
  return (rows ?? []).some(row => cellKeys(row[column.id], column).some(key => (bool ? key === 'true' : key !== BLANK)));
}

// Les cases d'une rubrique : [{ key, label, fill, text }]. Choix : tous les choix de la colonne, dans leur ordre, puis les valeurs écrites hors de la liste ; Référence : les lignes
// citées, par ordre alphabétique de leur texte ; Oui / non : les deux. « Sans valeur » à la fin quand une ligne n'en a pas. `words` : { yes, no, blank } dans la langue de la page.
// `keep` (une liste de clés, les cases cochées) : seules les valeurs que porte au moins une ligne restent, plus celles de `keep` (une case cochée se décoche toujours) ; « Sans valeur »
// ne reste qu'à côté d'une autre valeur.
export function valuesOf(column, rows, { labels = null, words = {}, keep = null } = {}) {
  const base = baseType(column.type);
  const present = new Set();
  let blank = false;
  for (const row of rows ?? []) for (const key of cellKeys(row[column.id], column)) { if (key === BLANK) blank = true; else present.add(key); }
  let list;
  if (base === 'Bool') {
    list = [{ key: 'true', label: words.yes ?? 'Oui', fill: null, text: null }, { key: 'false', label: words.no ?? 'Non', fill: null, text: null }];
  } else if (isRef(column)) {
    list = [...present].map(key => ({ key, label: labels?.get(Number(key)) ?? unnamed(key), fill: null, text: null })).sort((a, b) => a.label.localeCompare(b.label, 'fr'));
  } else {
    const choices = (column.choices ?? []).map(c => ({ key: c.value, label: c.value, fill: c.fill ?? null, text: c.text ?? null }));
    const known = new Set(choices.map(c => c.key));
    list = [...choices, ...[...present].filter(key => !known.has(key)).sort((a, b) => a.localeCompare(b, 'fr')).map(key => ({ key, label: key, fill: null, text: null }))];
  }
  if (blank) list.push({ key: BLANK, label: words.blank ?? 'Sans valeur', fill: null, text: null });
  if (!Array.isArray(keep)) return list;
  const used = list.filter(v => (v.key === BLANK ? blank : present.has(v.key)) || keep.includes(v.key));
  return used.some(v => v.key !== BLANK) || keep.includes(BLANK) ? used : [];
}
