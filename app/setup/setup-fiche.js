// L'aperçu de la vraie fiche dans « Colonnes et attributs » (maquette A+ choisie par Antoine le 04/12/2026 : « l'affichage d'un évènement doit être plus fidèle à la carte réelle ») :
// ce que la fiche montrerait d'un vrai événement de l'agenda avec le brouillon de la fenêtre (l'ordre, les noms, les types, les places, qui voit quoi), avant « Enregistrer ».
// Le dessin est celui de la fiche (event-card.js) ; ici, ce qu'on lui donne, et la partie de la fiche qui répond à un clic. Pur : aucun Grist, aucun DOM.
import { baseType } from '../grist/dates.js';
import { toLines } from '../grist/entries.js';
import { eventDetails } from '../bubble/details.js';
import { isAttributeType, isFieldType } from '../side/attributes.js';
import { hiddenFor } from '../rights/visibility.js';
import { kindType } from './attribute-kinds.js';
import { headerOf } from '../grist/presentation.js';

// La valeur d'un attribut sur la ligne d'exemple, en texte court (une liste : ses valeurs séparées par des virgules ; une Référence : son numéro faute de mieux ; rien : un tiret).
export function sampleValue(row, colId) {
  const cell = row?.[colId];
  if (cell === null || cell === undefined || cell === '' || cell === false) return '—';
  if (cell === true) return '✓';
  if (Array.isArray(cell)) return (cell[0] === 'L' ? cell.slice(1) : cell).join(', ') || '—';
  return String(cell);
}

// Les lignes d'exemple : celles qui ont un titre, les plus remplies d'abord (« Autre exemple » passe à la suivante).
export function sampleRows(rows, titleId, colIds) {
  const filled = row => colIds.filter(id => sampleValue(row, id) !== '—').length;
  return [...(rows ?? [])].filter(row => titleId && row[titleId]).sort((a, b) => filled(b) - filled(a));
}
export const sampleRow = (rows, titleId, colIds) => sampleRows(rows, titleId, colIds)[0] ?? null;

// « Voir comme » : la fiche de l'administration de l'agenda (tout), d'une personne qui contribue, d'une personne qui lit. Les groupes de chacun ne sont pas connus ici : un
// attribut réservé à un groupe se cache comme chez une personne hors du groupe.
export const VIEWERS = Object.freeze(['admin', 'contributor', 'visitor']);

// Une colonne telle que le brouillon la fera : son nom, son type et ses valeurs changés ; une colonne à créer a la forme d'une colonne (sans valeur sur aucune ligne).
function draftColumn(card) {
  const values = Array.isArray(card.values) ? card.values.map(value => ({ value })) : null;
  if (card.isNew) {
    const template = card.created.template;
    return { id: card.key, label: card.label || '…', type: template.type, widget: template.widget ?? null, isFormula: false, choices: values ?? [], isNew: true };
  }
  const type = card.kind !== card.from ? kindType(card.kind) ?? card.column.type : card.column.type;
  const kept = new Map((card.column.choices ?? []).map(choice => [choice.value, choice]));
  return { ...card.column, label: card.label ?? card.column.label, type, choices: values ? values.map(v => kept.get(v.value) ?? v) : card.column.choices };
}

// L'identifiant d'une partie de la fiche et la clé de sa ligne dans la liste : une colonne existante (« col:Theme ») ou à créer (« new:1 »).
export const keyOfColumn = colId => (String(colId).startsWith('new:') ? String(colId) : `col:${colId}`);

// cards : les attributs du brouillon (setup-model.js, attributeCards), dans l'ordre de la fiche ; columns : celles de la table ; row : la ligne d'exemple, ou null ;
// who : un de VIEWERS ; state : { labels, logos, allowed } de la source (Références, logos des valeurs) ; words : { yes, no, language } ; agenda : le nom montré dans le bandeau ;
// sample : le titre d'un événement d'exemple quand la table n'a aucune ligne.
export function ficheOf({ draft, cards, columns, row, who = 'admin', state = {}, words = {}, agenda = '', sample = '' }) {
  const rights = { role: who };
  const seen = column => !hiddenFor(draft.visibility?.[column.id], rights);
  const drafted = cards.map(draftColumn).filter(seen);
  const find = role => columns.find(column => column.id === draft.mapping?.[role]) ?? null;
  const color = drafted.find(column => column.id === draft.mapping?.color) ?? null;
  const base = row ?? { id: 0 };
  const details = eventDetails({
    table: agenda, row: base, attributes: drafted.filter(isAttributeType), fields: drafted.filter(isFieldType), labels: state.labels ?? new Map(), logos: state.logos ?? new Map(),
    allowed: state.allowed ?? new Map(), colorColumn: color, descriptionColumn: find('description'), words, presentation: draft.presentation ?? {}, order: draft.attributes ?? null,
  });
  const line = row ? toLines([row], { mapping: draft.mapping ?? {}, columns }).lines[0] ?? null : null;
  return { line: line ?? emptyLine(sample), details, hidden: cards.length - drafted.length };
}

// Une table sans ligne : un événement d'exemple, aujourd'hui, sans valeur.
function emptyLine(sample) {
  const today = new Date();
  const day = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  return { id: 0, titre: sample, debut: day, fin: null, avecHeure: false, couleur: null, responsables: [], modifiable: false, categorie: '', lieu: '', description: '' };
}

// La partie de la fiche sous un clic, en clé de la liste (une carte : « role:title », « col:Theme »…), ou null. `part` : ce que la fiche dit de l'élément cliqué
// ({ kind: 'band' | 'subtitle' | 'logo' | 'title' | 'when' | 'place' | 'people' | 'description' | 'col', colId }).
export function partKey(part, draft) {
  if (!part) return null;
  const presentation = draft.presentation ?? {};
  switch (part.kind) {
    case 'col': return part.colId ? keyOfColumn(part.colId) : null;
    case 'band': { const first = headerOf(presentation, draft.mapping?.color)[0]; return first ? keyOfColumn(first) : null; }
    case 'subtitle': return presentation.subtitle ? keyOfColumn(presentation.subtitle) : null;
    case 'logo': return presentation.logo ? keyOfColumn(presentation.logo) : null;
    case 'title': return 'role:title';
    case 'when': return 'role:start';
    case 'place': return 'role:place';
    case 'people': return 'role:person';
    case 'description': return 'role:description';
    default: return null;
  }
}

// La place où déposer un attribut glissé : la raison de refuser (une clé de texte), ou null. Une Image ne va qu'en logo ou dans l'encadré ; seule une Image va en logo.
export function dropProblem(card, place) {
  if (!card) return 'setup.dropUnknown';
  const image = card.kind === 'image' || baseType(card.column?.type) === 'Attachments';
  if (place === 'logo' && !image) return 'setup.place.logoKind';
  if (['header', 'subtitle'].includes(place) && image) return 'setup.place.imageText';
  return null;
}
