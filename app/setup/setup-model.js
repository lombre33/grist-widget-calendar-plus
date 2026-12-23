// La fenêtre unique d'un agenda (retours d'Antoine du 03/12 : « une seule fenêtre propre avec les attributs », « celle des attributs est une bonne base, celle Table et colonnes
// l'exemple d'une UI à ne pas faire ») : un brouillon de ce que la personne règle (la table, l'essentiel, les attributs et leur ordre sur la fiche), puis le plan de ce qui s'écrira
// à « Enregistrer ». Rien ne s'écrit avant. Pur : aucun Grist, aucun DOM.
import { baseType } from '../grist/dates.js';
import { ROLES, REQUIRED, verify } from '../grist/mapping.js';
import { isAgendaLink, isAttributeType, isFieldType } from '../side/attributes.js';
import { MACROS_TABLE } from '../grist/macros.js';
import { attributeProblem, columnIdFor, isColumnEmpty, parseValues } from '../grist/attribute-actions.js';
import { isActionColumn } from '../grist/responses.js';
import { isProvenanceColumn } from '../provenance/provenance.js';
import { convertibleKind, distinctValues, kindProblem, kindType } from './attribute-kinds.js';
import { cleanPresentation } from '../grist/presentation.js';
import { cleanVisibility, withVisibility } from '../rights/visibility.js';
import { refusalReason } from '../grist/entries.js';

// La sorte d'une colonne, telle qu'une carte la montre (les sortes de « Nouvel attribut ») ; « ref » pour une Référence qui n'est ni un annuaire ni un macro-événement.
export function kindOf(column) {
  const base = baseType(column?.type);
  // Choix unique et Choix multiple sont deux types (retour d'Antoine du 04/12, point 4).
  if (base === 'Choice') return 'one';
  if (base === 'ChoiceList') return 'tag';
  if (base === 'Numeric' || base === 'Int') return 'ind';
  if (base === 'Text') return column.widget === 'HyperLink' ? 'link' : 'text';
  if (base === 'Date' || base === 'DateTime') return 'date';
  if (base === 'Bool') return 'bool';
  if (base === 'Attachments') return 'image';
  if (base === 'RefList') return 'person';
  if (base === 'Ref') return column.target === MACROS_TABLE ? 'macro' : 'ref';
  return 'text';
}

// Les valeurs d'une colonne se changent ici : Choix et Choix multiple seulement.
export const editsValues = column => ['Choice', 'ChoiceList'].includes(baseType(column?.type));
// Les types qui portent une liste de valeurs : on règle leurs valeurs, leur affichage (boutons ou liste) et ils peuvent être des filtres.
export const VALUE_KINDS = Object.freeze(['one', 'tag']);
// Les types qui peuvent être un filtre de la colonne de gauche (une rubrique).
export const FILTER_KINDS = Object.freeze(['one', 'tag', 'bool', 'person', 'place', 'macro', 'ref']);
// Une colonne peut-elle être un attribut (une rubrique ou un champ de la fiche) ?
export const canBeAttribute = column => Boolean(column) && !column.isFormula && !String(column.id).startsWith('GFS_') && !isAgendaLink(column) && !isActionColumn(column) && !isProvenanceColumn(column)
  && (isAttributeType(column) || isFieldType(column));

const roleColumns = mapping => new Set(ROLES.map(role => mapping?.[role]).filter(Boolean));

// Le brouillon de départ : la table lue, ses rôles, ses attributs dans leur ordre (rubriques puis champs, ou la liste enregistrée). `attributes` : les identifiants de colonnes ;
// `saved` : la liste vient des réglages de la vue (sinon de la reconnaissance, qui reste vivante tant que la personne ne touche pas aux attributs, voir attributesToSave).
// Le type (la couleur) est toujours parmi les attributs, puisque c'est là qu'il se règle.
// `presentation` : les filtres, l'affichage des choix et le logo (presentation.js), réglés ici avec le reste ; `visibility` : qui voit chaque attribut d'un agenda (app/rights/visibility.js).
export function initialDraft({ tableId, mapping, attributes = [], saved = false, presentation = {}, visibility = {} }) {
  const list = mapping?.color && !attributes.includes(mapping.color) ? [mapping.color, ...attributes] : [...attributes];
  return { tableId, mapping: { ...mapping }, attributes: list, recognized: saved ? null : [...list], edits: {}, deleted: [], created: [], selected: null, presentation: cleanPresentation(presentation), visibility: cleanVisibility(visibility) };
}

// La liste des attributs à écrire dans les réglages, ou undefined quand elle n'a pas bougé d'une reconnaissance : une colonne à liste ajoutée plus tard dans Grist apparaîtra
// encore seule (mesuré dans le labo : une liste écrite d'office à la première ouverture figeait les rubriques).
export function attributesToSave(draft, ids) {
  const same = Array.isArray(draft.recognized) && !draft.created.length && draft.recognized.length === ids.length && draft.recognized.every((id, i) => id === ids[i]);
  return same ? undefined : ids;
}

// Les cartes de l'essentiel : un rôle chacune (sauf la couleur : c'est l'attribut « qui sert de type », retour d'Antoine du 03/12 sur les doublons), sa colonne (ou rien), requis ou non, et ce qui ne va pas (une clé de texte, ou null).
export function roleCards(draft, columns) {
  const check = verify(draft.mapping, columns);
  return ROLES.filter(role => role !== 'color').map(role => {
    const colId = draft.mapping[role] ?? null;
    const column = columns.find(c => c.id === colId) ?? null;
    const error = check.errors.find(e => e.role === role);
    return { key: `role:${role}`, role, colId, label: column?.label ?? null, required: REQUIRED.includes(role), problem: error ? `col.error.${error.reason}` : null };
  });
}

// La carte d'un attribut : sa colonne existante (avec ses modifications du brouillon) ou la colonne à créer.
// `kind` : le type choisi (un changement de type du brouillon), `from` : celui de la colonne ; un Texte qui devient un Choix prend ses valeurs écrites pour choix.
function existingCard(draft, column, rows) {
  const edit = draft.edits[column.id] ?? {};
  const from = kindOf(column);
  const kind = edit.kind ?? from;
  const start = editsValues(column) ? column.choices.map(c => c.value) : VALUE_KINDS.includes(kind) ? distinctValues(rows, column.id) : null;
  return {
    key: `col:${column.id}`, colId: column.id, isNew: false, kind, from, label: edit.label ?? column.label,
    values: VALUE_KINDS.includes(kind) ? edit.values ?? start : null, empty: isColumnEmpty(rows, column.id), column,
  };
}

// Les cartes des attributs, dans l'ordre de la fiche : les colonnes existantes (sauf celles que le brouillon supprime), puis les colonnes à créer, à leur place dans la liste.
export function attributeCards(draft, columns, rows = []) {
  return draft.attributes.map(key => {
    const created = draft.created.find(c => c.key === key);
    if (created) return { key, colId: null, isNew: true, kind: created.template.id, label: created.name, values: created.template.withValues && !created.linked ? parseValues(created.values) : null, linked: created.linked ?? null, empty: true, created };
    const column = columns.find(c => c.id === key);
    return column && !draft.deleted.includes(key) ? existingCard(draft, column, rows) : null;
  }).filter(Boolean);
}

// Les colonnes existantes qu'on peut ajouter comme attributs (« Utiliser des colonnes existantes ») : ni un rôle, ni déjà un attribut, ni une formule, ni une colonne de GFS.
export function freeColumns(draft, columns) {
  const used = new Set([...roleColumns(draft.mapping), ...draft.attributes]);
  return columns.filter(column => canBeAttribute(column) && !used.has(column.id));
}

// Les gestes du brouillon : chacun rend un brouillon neuf. Ils prennent la clé d'une carte (« col:Theme », « new:1 ») ou l'identifiant de la colonne (« Theme »).
const idOf = key => (String(key).startsWith('col:') ? String(key).slice(4) : key);
export const selectCard = (draft, key) => ({ ...draft, selected: draft.selected === key ? null : key });
export const setRole = (draft, role, colId) => ({ ...draft, mapping: { ...draft.mapping, [role]: colId || null } });
export const useColumns = (draft, colIds) => ({ ...draft, attributes: [...draft.attributes, ...colIds.filter(id => !draft.attributes.includes(id))] });

// Déplacer un attribut sur la fiche : `from` et `to`, des places dans la liste des cartes.
export function moveAttribute(draft, cardKey, to) {
  const key = idOf(cardKey);
  if (!draft.attributes.includes(key)) return draft;
  const list = draft.attributes.filter(k => k !== key);
  const at = Math.max(0, Math.min(list.length, to));
  return { ...draft, attributes: [...list.slice(0, at), key, ...list.slice(at)] };
}

// Renommer, changer les valeurs : le brouillon garde la modification ; une colonne à créer prend directement son nom ou ses valeurs.
export function editAttribute(draft, cardKey, change) {
  const key = idOf(cardKey);
  const created = draft.created.find(c => c.key === key);
  if (created) return { ...draft, created: draft.created.map(c => (c.key === key ? { ...c, ...('label' in change ? { name: change.label } : {}), ...('values' in change ? { values: change.values.join(', ') } : {}), ...('linked' in change ? { linked: change.linked } : {}),
    ...('directory' in change ? { directory: change.directory } : {}) } : c)) };
  return { ...draft, edits: { ...draft.edits, [key]: { ...(draft.edits[key] ?? {}), ...change } } };
}

// Retirer un attribut : une colonne à créer disparaît du brouillon ; une colonne existante sort de la fiche (et de Grist, à « Enregistrer », si elle est vide).
export function removeAttribute(draft, cardKey) {
  const key = idOf(cardKey);
  if (draft.created.some(c => c.key === key)) return { ...draft, created: draft.created.filter(c => c.key !== key), attributes: draft.attributes.filter(k => k !== key), selected: null };
  return { ...draft, deleted: [...draft.deleted, key], attributes: draft.attributes.filter(k => k !== key), selected: null };
}

// Le nom proposé à un attribut neuf : jamais un nom déjà pris, qui griserait « Enregistrer » d'emblée (mesuré dans le labo de GFS le 23/12/2026 : « Lieu » d'un agenda, dont la table a
// déjà sa colonne Lieu). `names` : les noms voulus, dans l'ordre ; à défaut le premier, avec un numéro. `columns` : celles de la table ; `created` : les attributs du brouillon.
export function freeName(names, columns = [], created = []) {
  const same = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();
  const taken = name => columns.some(c => same(c.id, columnIdFor(name)) || same(c.label, name)) || created.some(c => same(c.name, name));
  const wanted = names.find(name => !taken(name));
  if (wanted) return wanted;
  let n = 2;
  while (taken(`${names[0]} ${n}`)) n += 1;
  return `${names[0]} ${n}`;
}

let made = 0;
// Ajouter une colonne à créer (« Nouvel attribut › Créer une colonne ») : elle a une clé à elle jusqu'à « Enregistrer ».
// Un attribut à créer qui peut être un filtre y entre (quand la liste des filtres est enregistrée, sinon il y est déjà).
export function addCreated(draft, template, { name, values = '', directory = null }) {
  const key = `new:${++made}`;
  const side = draft.presentation?.side;
  const presentation = Array.isArray(side) && FILTER_KINDS.includes(template.id) ? { ...draft.presentation, side: [...side, key] } : draft.presentation;
  return { ...draft, created: [...draft.created, { key, template, name, values, directory }], attributes: [...draft.attributes, key], selected: key, presentation };
}

// Le logo d'une valeur tapée (value-logos-row.js) : un fichier choisi, null pour retirer celui de Grist, undefined pour revenir à ce qui est dans Grist.
export function setValueLogo(draft, key, value, file) {
  const all = { ...(draft.valueLogos ?? {}) };
  const mine = { ...(all[key] ?? {}) };
  if (file === undefined) delete mine[value]; else mine[value] = file;
  if (Object.keys(mine).length) all[key] = mine; else delete all[key];
  return { ...draft, valueLogos: all };
}

// La présentation du brouillon (presentation.js : filtres, affichage des choix, logo).
export const setPresentation = (draft, presentation) => ({ ...draft, presentation: cleanPresentation(presentation) });
// « Visible par » d'un attribut (`value` : 'admins', 'group:<clé>', ou null pour tout le monde).
export const setAttributeVisibility = (draft, colId, value) => ({ ...draft, visibility: withVisibility(draft.visibility, colId, value) });

// Les colonnes telles qu'elles seront après « Enregistrer » : une colonne dont le brouillon change la sorte prend son nouveau type (un Choix multiple passé en Choix unique peut
// servir de type au même geste, retour du 04/12). Pour vérifier l'essentiel.
export function draftedColumns(columns, draft) {
  return columns.map(column => {
    const type = 'kind' in (draft.edits?.[column.id] ?? {}) ? kindType(draft.edits[column.id].kind) : null;
    return type ? { ...column, type } : column;
  });
}

// Ce qui empêche d'enregistrer (une clé de texte), ou null : l'essentiel d'abord, puis chaque colonne à créer (nom, valeurs), puis chaque nom changé (vide, déjà pris).
// `rows` : les lignes de la table, pour un changement de type (un Choix multiple qui porte deux valeurs ne devient pas un Choix unique).
export const draftProblem = (draft, columns, rows = []) => draftIssue(draft, columns, rows)?.key ?? null;

// La même chose avec le champ en cause : { key, role } (role : le rôle de l'essentiel qui ne va pas, ou null). Les textes `col.error.*` nomment ce champ (« Choisissez une colonne
// pour le champ « Titre » ») : une clé sans son rôle laissait « {role} » à l'écran (retour d'Antoine du 10/12), et la fenêtre sait ainsi ouvrir le champ à régler.
export function draftIssue(draft, columns, rows = []) {
  // Le type qui changerait de sorte : sa raison à lui (setup.kindIsType) vient avec les changements de sorte, plus bas.
  const changes = colId => {
    const column = columns.find(c => c.id === colId);
    return Boolean(column) && 'kind' in (draft.edits?.[colId] ?? {}) && draft.edits[colId].kind !== kindOf(column);
  };
  const later = error => error.role === 'color' && changes(error.colId);
  const first = verify(draft.mapping, draftedColumns(columns, draft)).errors.find(error => !later(error));
  if (first) return { key: `col.error.${first.reason}`, role: first.role };
  const taken = [...columns];
  for (const created of draft.created) {
    const problem = attributeProblem(created.template, created, taken);
    if (problem) return { key: problem, role: null };
    taken.push({ id: columnIdFor(created.name), label: created.name });
  }
  for (const [colId, edit] of Object.entries(draft.edits)) {
    if ('label' in edit && !String(edit.label).trim()) return { key: 'attr.error.name', role: null };
    if ('label' in edit && columns.some(c => c.id !== colId && String(c.label).toLowerCase() === String(edit.label).trim().toLowerCase())) return { key: 'attr.error.exists', role: null };
    if ('values' in edit && !edit.values.length) return { key: 'attr.error.values', role: null };
    const column = columns.find(c => c.id === colId);
    if ('kind' in edit && column && !draft.deleted.includes(colId)) {
      const problem = kindProblem(column, kindOf(column), edit.kind, rows, { isType: draft.mapping.color === colId });
      if (problem) return { key: problem, role: null };
      if (VALUE_KINDS.includes(edit.kind) && !VALUE_KINDS.includes(kindOf(column)) && !(edit.values ?? distinctValues(rows, colId)).length) return { key: 'attr.error.values', role: null };
    }
  }
  return null;
}

// Le texte d'un refus de `draftIssue` : le champ en cause est nommé par son intitulé (Titre, Début…), dans la langue de la fenêtre. `t` : le traducteur de la fenêtre.
export const issueText = (t, issue) => t(issue.key, issue.role ? { role: t(`col.role.${issue.role}`) } : {});

// Un refus de la source en { key, role } : la clé de texte, et le champ en cause quand le refus le dit (« écriture refusée : col.error.missing (title) », setup-source.js).
export function failureIssue(failure) {
  const text = String(failure?.message ?? '');
  const key = /(attr|col)\.error\.\w+|valueLogo\.\w+|setup\.specialTable/.exec(text)?.[0] ?? refusalReason(failure);
  return { key, role: /col\.error\.\w+ \((\w+)\)/.exec(text)?.[1] ?? null };
}

// Une valeur retirée d'un Tag mais encore portée par un événement : la première trouvée, ou null (Calendrier+ n'efface jamais une valeur écrite).
export function usedValue(column, values, rows) {
  const kept = new Set(values);
  for (const row of rows ?? []) {
    const cell = row[column.id];
    const items = Array.isArray(cell) ? (cell[0] === 'L' ? cell.slice(1) : cell) : [cell];
    const lost = items.find(item => typeof item === 'string' && item !== '' && !kept.has(item));
    if (lost) return lost;
  }
  return null;
}
