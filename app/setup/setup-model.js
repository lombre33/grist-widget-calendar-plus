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

// La sorte d'une colonne, telle qu'une carte la montre (les sortes de « Nouvel attribut ») ; « ref » pour une Référence qui n'est ni un annuaire ni un macro-événement.
export function kindOf(column) {
  const base = baseType(column?.type);
  if (base === 'Choice' || base === 'ChoiceList') return 'tag';
  if (base === 'Numeric' || base === 'Int') return 'ind';
  if (base === 'Text') return column.widget === 'HyperLink' ? 'link' : 'text';
  if (base === 'Date' || base === 'DateTime') return 'date';
  if (base === 'Bool') return 'bool';
  if (base === 'RefList') return 'person';
  if (base === 'Ref') return column.target === MACROS_TABLE ? 'macro' : 'ref';
  return 'text';
}

// Les valeurs d'une colonne se changent ici : Choix et Choix multiple seulement.
export const editsValues = column => ['Choice', 'ChoiceList'].includes(baseType(column?.type));
// Une colonne peut-elle être un attribut (une rubrique ou un champ de la fiche) ?
export const canBeAttribute = column => Boolean(column) && !column.isFormula && !String(column.id).startsWith('GFS_') && !isAgendaLink(column) && !isActionColumn(column) && !isProvenanceColumn(column)
  && (isAttributeType(column) || isFieldType(column));

const roleColumns = mapping => new Set(ROLES.map(role => mapping?.[role]).filter(Boolean));

// Le brouillon de départ : la table lue, ses rôles, ses attributs dans leur ordre (rubriques puis champs, ou la liste enregistrée). `attributes` : les identifiants de colonnes ;
// `saved` : la liste vient des réglages de la vue (sinon de la reconnaissance, qui reste vivante tant que la personne ne touche pas aux attributs, voir attributesToSave).
// Le type (la couleur) est toujours parmi les attributs, puisque c'est là qu'il se règle.
export function initialDraft({ tableId, mapping, attributes = [], saved = false }) {
  const list = mapping?.color && !attributes.includes(mapping.color) ? [mapping.color, ...attributes] : [...attributes];
  return { tableId, mapping: { ...mapping }, attributes: list, recognized: saved ? null : [...list], edits: {}, deleted: [], created: [], selected: null };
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
function existingCard(draft, column, rows) {
  const edit = draft.edits[column.id] ?? {};
  return {
    key: `col:${column.id}`, colId: column.id, isNew: false, kind: kindOf(column), label: edit.label ?? column.label,
    values: edit.values ?? (editsValues(column) ? column.choices.map(c => c.value) : null), empty: isColumnEmpty(rows, column.id), column,
  };
}

// Les cartes des attributs, dans l'ordre de la fiche : les colonnes existantes (sauf celles que le brouillon supprime), puis les colonnes à créer, à leur place dans la liste.
export function attributeCards(draft, columns, rows = []) {
  return draft.attributes.map(key => {
    const created = draft.created.find(c => c.key === key);
    if (created) return { key, colId: null, isNew: true, kind: created.template.id, label: created.name, values: created.template.withValues ? parseValues(created.values) : null, empty: true, created };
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
  if (created) return { ...draft, created: draft.created.map(c => (c.key === key ? { ...c, ...('label' in change ? { name: change.label } : {}), ...('values' in change ? { values: change.values.join(', ') } : {}) } : c)) };
  return { ...draft, edits: { ...draft.edits, [key]: { ...(draft.edits[key] ?? {}), ...change } } };
}

// Retirer un attribut : une colonne à créer disparaît du brouillon ; une colonne existante sort de la fiche (et de Grist, à « Enregistrer », si elle est vide).
export function removeAttribute(draft, cardKey) {
  const key = idOf(cardKey);
  if (draft.created.some(c => c.key === key)) return { ...draft, created: draft.created.filter(c => c.key !== key), attributes: draft.attributes.filter(k => k !== key), selected: null };
  return { ...draft, deleted: [...draft.deleted, key], attributes: draft.attributes.filter(k => k !== key), selected: null };
}

let made = 0;
// Ajouter une colonne à créer (« Nouvel attribut › Créer une colonne ») : elle a une clé à elle jusqu'à « Enregistrer ».
export function addCreated(draft, template, { name, values = '', directory = null }) {
  const key = `new:${++made}`;
  return { ...draft, created: [...draft.created, { key, template, name, values, directory }], attributes: [...draft.attributes, key], selected: key };
}

// Ce qui empêche d'enregistrer (une clé de texte), ou null : l'essentiel d'abord, puis chaque colonne à créer (nom, valeurs), puis chaque nom changé (vide, déjà pris).
export function draftProblem(draft, columns) {
  const check = verify(draft.mapping, columns);
  if (!check.ok) return `col.error.${check.errors[0].reason}`;
  const taken = [...columns];
  for (const created of draft.created) {
    const problem = attributeProblem(created.template, created, taken);
    if (problem) return problem;
    taken.push({ id: columnIdFor(created.name), label: created.name });
  }
  for (const [colId, edit] of Object.entries(draft.edits)) {
    if ('label' in edit && !String(edit.label).trim()) return 'attr.error.name';
    if ('label' in edit && columns.some(c => c.id !== colId && String(c.label).toLowerCase() === String(edit.label).trim().toLowerCase())) return 'attr.error.exists';
    if ('values' in edit && !edit.values.length) return 'attr.error.values';
  }
  return null;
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
