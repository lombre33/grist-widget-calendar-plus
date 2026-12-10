// Les attributs que la bulle de création fait remplir (fiche D, choix du porteur du 03/12/2026 : « la fenêtre de création doit reprendre la fiche définie pour l'agenda ») et les
// cellules qu'ils écrivent. Mêmes colonnes, même ordre et mêmes intitulés que l'encadré de la fiche ; une colonne qui ne se tape pas en une ligne (Référence, formule, pièce
// jointe, Date et heure) se montre grisée, « se remplit dans la fiche ». Pur : aucun DOM, aucun Grist.
import { baseType, fromGrist, toGrist } from './dates.js';
import { displayOf, inOrder } from './presentation.js';
import { isRefTagColumn, refTarget } from './tags.js';

const SIMPLE = { Choice: 'choice', ChoiceList: 'choices', Bool: 'bool', Numeric: 'number', Int: 'number', Text: 'text', Date: 'date' };

// La sorte de saisie d'une colonne : choice, choices, ref, refs, bool, number, text, date, ou locked (grisée).
export function fieldKind(column) {
  if (!column || column.isFormula) return 'locked';
  // Une Référence vers une autre table (tags.js) : ses choix sont les lignes de la table visée, dont la bulle a besoin (`labels`).
  if (isRefTagColumn(column)) return baseType(column.type) === 'RefList' ? 'refs' : 'ref';
  const kind = SIMPLE[baseType(column.type)] ?? 'locked';
  return (kind === 'choice' || kind === 'choices') && !(column.choices ?? []).length ? 'locked' : kind;
}

// colorColumn : la colonne des couleurs (le type), en tête si elle n'est pas un attribut ; attributes : les attributs dans l'ordre de « Colonnes et attributs » ; fields : les champs
// de la fiche ; skip : les colonnes à laisser de côté (la Personne, qui a sa ligne ; la Description) ; presentation : l'affichage des choix (boutons ou liste, presentation.js).
// Rend [{ colId, label, kind, choices?, display?, target? }] (`target` : la table que vise une Référence, pour « Réserver » : la salle se pose dans la Référence vers la table des lieux).
// labels : Map(colId → Map(numéro → texte)) des Références (leurs choix) ; sans eux, une Référence est grisée. allowed : Map(colId → Set(numéro)) des choix limités (consigne 017).
// order : la liste enregistrée de « Colonnes et attributs » : attributs et champs s'y mêlent, comme dans l'encadré de la fiche.
export function creationFields({ colorColumn = null, attributes = [], fields = [], skip = [], presentation = null, labels = new Map(), allowed = new Map(), order = null }) {
  const seen = new Set(skip.filter(Boolean));
  const list = [];
  const rest = Array.isArray(order) ? inOrder([...attributes, ...fields], order, column => column.id) : [...attributes, ...fields];
  for (const column of [colorColumn, ...rest]) {
    if (!column || seen.has(column.id)) continue;
    seen.add(column.id);
    let kind = fieldKind(column);
    if (kind === 'ref' || kind === 'refs') {
      const named = labels.get(column.id);
      const only = allowed.get(column.id);
      const choices = named instanceof Map ? [...named].filter(([id, text]) => String(text ?? '').trim() && (!(only instanceof Set) || only.has(id))).map(([id, text]) => ({ value: id, label: String(text), fill: null, text: null }))
        .sort((a, b) => a.label.localeCompare(b.label, 'fr', { sensitivity: 'base' })) : [];
      if (!choices.length) kind = 'locked';
      else { list.push({ colId: column.id, label: column.label ?? column.id, kind, choices, display: displayOf(column.id, choices.length, presentation), target: refTarget(column) }); continue; }
    }
    list.push({ colId: column.id, label: column.label ?? column.id, kind,
      ...(kind === 'choice' || kind === 'choices' ? { choices: column.choices.map(c => ({ value: c.value, fill: c.fill ?? null, text: c.text ?? null })),
        display: displayOf(column.id, column.choices.length, presentation) } : {}) });
  }
  return list;
}

const refuse = (colId, why) => { throw new Error(`écriture refusée : ${colId} (${why})`); };
const blank = value => value === null || value === undefined || value === '' || (Array.isArray(value) && !value.length);

// Une valeur de la bulle en cellule de Grist, vérifiée : un choix de la liste, des choix de la liste (['L', …]), oui/non, un nombre (entier pour un Int), un texte, un jour
// « AAAA-MM-JJ ». Rend undefined quand il n'y a rien à écrire.
function cellOf(column, value) {
  if (blank(value) || (typeof value === 'string' && !value.trim())) return undefined;
  const listed = v => column.choices.some(c => c.value === v);
  switch (fieldKind(column)) {
    case 'choice': return listed(value) ? value : refuse(column.id, 'valeur hors de la liste');
    case 'choices': return Array.isArray(value) && value.every(listed) ? ['L', ...new Set(value)] : refuse(column.id, 'valeur hors de la liste');
    case 'ref': return Number.isInteger(value) && value > 0 ? value : refuse(column.id, 'ligne visée illisible');
    case 'refs': return Array.isArray(value) && value.length && value.every(id => Number.isInteger(id) && id > 0) ? ['L', ...new Set(value)] : refuse(column.id, 'ligne visée illisible');
    case 'bool': return typeof value === 'boolean' ? value : refuse(column.id, 'oui ou non');
    case 'number': {
      const number = typeof value === 'number' ? value : Number(String(value).trim().replace(/\s/g, '').replace(',', '.'));
      if (!Number.isFinite(number) || (baseType(column.type) === 'Int' && !Number.isInteger(number))) refuse(column.id, 'nombre illisible');
      return number;
    }
    case 'text': return String(value).trim();
    case 'date': return /^\d{4}-\d{2}-\d{2}$/.test(value) ? toGrist(value, column.type) : refuse(column.id, 'date illisible');
    default: return refuse(column.id, 'se remplit dans la fiche');
  }
}

// Les cellules de `values` ({ colId: valeur }) : jamais une colonne absente, à formule, ou une des colonnes `taken` (le titre, les dates, déjà écrites).
export function createCells(values, columns, taken = []) {
  const cells = {};
  for (const [colId, value] of Object.entries(values ?? {})) {
    const column = columns.find(c => c.id === colId);
    if (!column) refuse(colId, 'colonne absente');
    if (taken.includes(colId)) refuse(colId, 'colonne déjà écrite');
    const cell = cellOf(column, value);
    if (cell !== undefined) cells[colId] = cell;
  }
  return cells;
}

// Une valeur modifiée dans la fiche d'un événement (retour du porteur du 04/12 : « pouvoir changer les valeurs des attributs d'un évènement depuis la carte ») : vérifiée comme
// à la création ; vide, la cellule se vide (null).
export function editCell(column, value) {
  if (!column) refuse('?', 'colonne absente');
  // Une Référence se choisit dans sa liste (setTag, tags.js), jamais par une valeur tapée.
  if (['locked', 'ref', 'refs'].includes(fieldKind(column))) refuse(column.id, 'se remplit dans la fiche');
  return cellOf(column, value) ?? null;
}

// Le texte de départ de la saisie d'une cellule : un nombre, un jour « AAAA-MM-JJ », un texte ; Oui/Non en booléen.
export function editRaw(column, value) {
  const kind = fieldKind(column);
  if (kind === 'bool') return value === true;
  if (['locked', 'ref', 'refs'].includes(kind) || value === null || value === undefined) return '';
  if (kind === 'date') return fromGrist(value, column.type) ?? '';
  return String(value);
}
