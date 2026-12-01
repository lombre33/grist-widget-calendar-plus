// « Ajouter un attribut » (lot A2, docs/plan.md section 8) : la colonne de Grist que Calendrier+ crée au seul clic « Créer la colonne », et ce qu'on en défait.
// Un attribut est une vraie colonne de la table lue ; celles à liste de valeurs deviennent une rubrique du volet de gauche. Pur : aucun Grist, aucun DOM.

// Les sortes d'attributs de la maquette v4.1, dans son ordre. `ready` : créable aujourd'hui ; sinon `reason` dit pourquoi (clé de texte), et la carte reste visible, grisée.
export const TEMPLATES = [
  { id: 'tag', type: 'ChoiceList', ready: true, withValues: true },
  { id: 'act', ready: false, reason: 'attr.reason.responses' },
  { id: 'ind', ready: false, reason: 'attr.reason.card' },
  { id: 'link', ready: false, reason: 'attr.reason.card' },
  { id: 'date', ready: false, reason: 'attr.reason.card' },
  { id: 'bool', type: 'Bool', ready: true, withValues: false },
  { id: 'text', ready: false, reason: 'attr.reason.card' },
  { id: 'person', ready: false, reason: 'attr.reason.directory' },
];

export const templateOf = id => TEMPLATES.find(template => template.id === id) ?? null;

// L'identifiant de colonne que Grist donnera au nom : sans accents, lettres, chiffres et « _ », jamais en tête un chiffre (Grist fait de même et ajoute un numéro s'il est pris).
export function columnIdFor(name) {
  const plain = String(name ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9_]+/g, '_').replace(/_+/g, '_').replace(/^_+|_+$/g, '');
  if (!plain) return '';
  return /^[0-9]/.test(plain) ? `c${plain}` : plain;
}

// « Débutant, Confirmé, Expert » -> ['Débutant', 'Confirmé', 'Expert'] : virgules ou retours à la ligne, sans doublon ni vide.
export function parseValues(text) {
  const seen = new Set();
  return String(text ?? '').split(/[,\n]/).map(value => value.trim()).filter(value => value && !seen.has(value) && seen.add(value));
}

const sameName = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();

// Ce qui empêche de créer : une clé de texte, ou null. columns : celles de la table (pour ne pas créer « Niveau2 » en silence).
export function attributeProblem(template, { name, values }, columns = []) {
  if (!template?.ready) return 'attr.error.kind';
  const colId = columnIdFor(name);
  if (!String(name ?? '').trim() || !colId) return 'attr.error.name';
  if (columns.some(column => sameName(column.id, colId) || sameName(column.label ?? '', String(name).trim()))) return 'attr.error.exists';
  if (template.withValues && !parseValues(values).length) return 'attr.error.values';
  return null;
}

// L'action de Grist : une colonne de données (jamais une formule), son nom à la personne, ses choix pour un Choix multiple.
export function addAttributeAction(tableId, template, draft, columns = []) {
  const problem = attributeProblem(template, draft, columns);
  if (problem) throw new Error(`écriture refusée : ${problem}`);
  const info = { type: template.type, label: String(draft.name).trim(), isFormula: false };
  if (template.withValues) info.widgetOptions = JSON.stringify({ choices: parseValues(draft.values) });
  return ['AddColumn', tableId, columnIdFor(draft.name), info];
}

// Défaire une création : seulement tant que la colonne est vide (une valeur écrite depuis, dans Grist ou ailleurs, ne se perd jamais par Calendrier+).
const blank = value => value === null || value === undefined || value === '' || value === false || (Array.isArray(value) && (value.length === 0 || (value[0] === 'L' && value.length === 1)));
export const isColumnEmpty = (rows, colId) => (rows ?? []).every(row => blank(row?.[colId]));

// La liste enregistrée des rubriques (`cal_attributes`) après un ajout : rien à écrire tant que la reconnaissance seule s'applique.
export function withAttribute(saved, colId) {
  if (!Array.isArray(saved)) return undefined;
  return saved.includes(colId) ? saved : [...saved, colId];
}

// … et après « Retirer l'attribut » (ou une création défaite) : partir de la liste enregistrée, à défaut des rubriques reconnues, moins cette colonne.
export function withoutAttribute(saved, shown, colId) {
  const base = Array.isArray(saved) ? saved : (shown ?? []);
  return base.filter(id => id !== colId);
}
