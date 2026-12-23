// « Ajouter un attribut » (lot A2, docs/plan.md section 8) : la colonne de Grist que Calendrier+ crée au seul clic « Créer la colonne », et ce qu'on en défait.
// Un attribut est une vraie colonne de la table lue ; celles à liste de valeurs deviennent une rubrique du volet de gauche. Pur : aucun Grist, aucun DOM.

// Les sortes d'attributs de la maquette v4.1, dans son ordre. `ready` : créable aujourd'hui ; sinon `reason` dit pourquoi (clé de texte), et la carte reste visible, grisée.
// `responses` : une Action, une colonne Texte par choix dans la table lue, où vont les adresses de qui répond (responses.js).
// `field` : une colonne de la fiche seulement (Indicateur, Lien, Date, Texte : leurs valeurs ne font pas des cases à cocher), rangée dans la liste enregistrée `cal_attributes` ;
// `macro` : une Référence vers la table `Calendrier_Macros`, créée avec elle la première fois (macros.js).
// `widget` : le widget de cellule de Grist (un Lien est un Texte montré en lien). `directory` : une Référence vers une table que GFS dit, prête seulement quand GFS en a dit au moins une (la fenêtre le demande à l'ouverture) : `people`, une Liste de
// références vers un annuaire (consigne 004 de GFS) ; `places`, une Référence vers la table des lieux (consigne 017 de GFS, `GfsLink.places()`).
export const TEMPLATES = [
  { id: 'tag', type: 'ChoiceList', ready: true, withValues: true },
  // Choix unique (retour d'Antoine du 04/12, point 4 : « choix unique, choix multiple ») : une valeur par événement ; peut servir de type (couleur).
  { id: 'one', type: 'Choice', ready: true, withValues: true },
  { id: 'act', type: 'Choice', ready: true, withValues: true, responses: true },
  { id: 'ind', type: 'Numeric', ready: true, withValues: false, field: true },
  { id: 'link', type: 'Text', ready: true, withValues: false, field: true, widget: 'HyperLink' },
  { id: 'date', type: 'Date', ready: true, withValues: false, field: true },
  { id: 'bool', type: 'Bool', ready: true, withValues: false },
  { id: 'text', type: 'Text', ready: true, withValues: false, field: true },
  // Image (retour d'Antoine du 04/12, point 4 et 6) : une Pièce jointe de Grist ; elle peut servir de logo en haut de la fiche (presentation.js), et se remplit dans Grist.
  { id: 'image', type: 'Attachments', ready: true, withValues: false, field: true },
  { id: 'person', type: 'RefList', ready: true, withValues: false, directory: 'people' },
  // Lieu (consigne 017 de GFS, 04/12) : une salle, un bureau de la table des lieux du document ; une seule par événement.
  { id: 'place', type: 'Ref', ready: true, withValues: false, directory: 'places' },
  { id: 'macro', type: 'Ref', ready: true, withValues: false, macro: true },
];

export const templateOf = id => TEMPLATES.find(template => template.id === id) ?? null;

// Le mot court écrit sur une carte grisée (retour du 03/12 : sans lui, les cartes prêtes semblaient choisies et les grisées, seulement pâles) ; la raison entière reste en infobulle.
export function badgeOf(reason) {
  if (reason === 'attr.reason.directoryWait' || reason === 'attr.reason.placesWait') return 'attr.badge.wait';
  if (String(reason).startsWith('attr.reason.places')) return 'attr.badge.places';
  return String(reason).startsWith('attr.reason.directory') ? 'attr.badge.directory' : 'attr.badge.soon';
}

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
export function attributeProblem(template, draft, columns = []) {
  const { name, values } = draft ?? {};
  if (!template?.ready) return 'attr.error.kind';
  const colId = columnIdFor(name);
  if (!String(name ?? '').trim() || !colId) return 'attr.error.name';
  if (columns.some(column => sameName(column.id, colId) || sameName(column.label ?? '', String(name).trim()))) return 'attr.error.exists';
  // Des valeurs prises dans une table (règle d'interopérabilité du 04/12) : la table, sa colonne montrée et son numéro, au lieu des valeurs tapées.
  const linked = draft?.linked;
  if (linked && !(template.withValues && linked.table && linked.column && Number.isInteger(linked.ref))) return 'attr.error.linked';
  if (template.withValues && !linked && !parseValues(values).length) return 'attr.error.values';
  const directory = draft?.directory;
  if (template.directory && !(directory?.table && directory?.column && Number.isInteger(directory?.ref))) return template.directory === 'places' ? 'attr.error.places' : 'attr.error.directory';
  return null;
}

// L'action de Grist : une colonne de données (jamais une formule), son nom à la personne, ses choix pour un Choix multiple. Pour une Personne : une Liste de références vers la
// table de l'annuaire (`draft.directory` : { table, column, ref }, la colonne du nom et son numéro), qui montre le nom (`visibleCol`).
export function addAttributeAction(tableId, template, draft, columns = []) {
  const problem = attributeProblem(template, draft, columns);
  if (problem) throw new Error(`écriture refusée : ${problem}`);
  const linked = draft.linked ?? null;
  // Choix unique → une Référence, Choix multiple → une Liste de références, vers la table choisie, qui montre sa colonne (`visibleCol`).
  const type = template.directory ? `${template.type}:${draft.directory.table}` : linked ? `${template.type === 'ChoiceList' ? 'RefList' : 'Ref'}:${linked.table}` : template.type;
  const info = { type, label: String(draft.name).trim(), isFormula: false };
  if (template.withValues && !linked) info.widgetOptions = JSON.stringify({ choices: parseValues(draft.values) });
  if (linked) info.visibleCol = linked.ref;
  if (template.widget) info.widgetOptions = JSON.stringify({ widget: template.widget });
  if (template.directory) info.visibleCol = draft.directory.ref;
  return ['AddColumn', tableId, columnIdFor(draft.name), info];
}

// Le second lot d'une Personne (consigne 004 de GFS, point 4) : la colonne d'aide `$colonne.nom`, sans quoi Grist montre des numéros. `colRef` : le numéro que Grist a rendu pour
// la colonne créée au premier lot (GFS ne vérifie qu'un numéro qui existe déjà).
export const displayAction = (tableId, colRef, colId, nameColumn) => ['SetDisplayFormula', tableId, null, colRef, `$${colId}.${nameColumn}`];

// Pourquoi « Personne » reste grisée quand `GfsLink.directories()` rejette (une clé de texte) : l'app seule, un GFS d'avant le kit 0.38.0, la déclaration qui manque, l'accès.
export function directoryRefusal(error) {
  const code = typeof error?.code === 'string' ? error.code : '';
  if (code === 'GFS_INCONNU') return 'attr.reason.directoryOld';
  if (code === 'GFS_REFUSE') return 'attr.reason.directoryRefused';
  if (code === 'GFS_ACCES') return 'status.access';
  if (/GFS absent/.test(String(error?.message ?? ''))) return 'person.notGfs';
  return 'attr.reason.directoryFailed';
}

// Les annuaires que GFS a dits (`GfsLink.directories()` : [{ nom, table, colonneNom }]), tels que la fenêtre les propose : { name, table, column, ref }. La colonne du nom est
// `colonneNom`, ou, quand GFS n'en dit pas (un prénom à part), la première colonne Texte de la table ; un annuaire dont la table ou la colonne manque au document lu n'est pas gardé.
// `tables` : le modèle du document (model.js).
export function directoryChoices(list, tables = {}) {
  return (Array.isArray(list) ? list : []).map(entry => {
    const columns = tables[entry?.table]?.columns ?? [];
    const named = entry?.colonneNom ? columns.find(c => c.id === entry.colonneNom) : columns.find(c => c.type === 'Text');
    return named && Number.isInteger(named.ref) ? { name: entry.nom || entry.table, table: entry.table, column: named.id, ref: named.ref } : null;
  }).filter(Boolean);
}

// Pourquoi « Lieu » reste grisé quand `GfsLink.places()` rejette : la phrase commune (consigne 017, point 6 : l'app seule, un GFS d'avant), sauf un accès refusé. Une liste vide est une
// autre raison (`attr.reason.placesNone`) : là, GFS sait créer la table des lieux (consigne 023).
export const placesRefusal = error => (error?.code === 'GFS_ACCES' ? 'status.access' : 'attr.reason.placesOff');

// Les tables de lieux que GFS a dites (`GfsLink.places()` : [{ nom, table, colonneNom, colonneUsage, colonneCapacite }]), comme la fenêtre les propose : { name, table, column, ref, use,
// capacity }. La colonne du nom est `colonneNom`, à défaut la première colonne Texte ; `use` et `capacity` : celles que la table a, sinon null. Une table absente du document lu
// n'est pas gardée.
export function placeChoices(list, tables = {}) {
  return (Array.isArray(list) ? list : []).map(entry => {
    const columns = tables[entry?.table]?.columns ?? [];
    const named = entry?.colonneNom ? columns.find(c => c.id === entry.colonneNom) : columns.find(c => c.type === 'Text');
    const has = id => (id && columns.some(c => c.id === id) ? id : null);
    return named && Number.isInteger(named.ref) ? { name: entry.nom || entry.table, table: entry.table, column: named.id, ref: named.ref, use: has(entry.colonneUsage), capacity: has(entry.colonneCapacite) } : null;
  }).filter(Boolean);
}

// Défaire une création : seulement tant que la colonne est vide (une valeur écrite depuis, dans Grist ou ailleurs, ne se perd jamais par Calendrier+).
const blank = value => value === null || value === undefined || value === '' || value === false || (Array.isArray(value) && (value.length === 0 || (value[0] === 'L' && value.length === 1)));
export const isColumnEmpty = (rows, colId) => (rows ?? []).every(row => blank(row?.[colId]));

// La liste enregistrée des rubriques (`cal_attributes`) après un ajout : rien à écrire tant que la reconnaissance seule s'applique.
// Un champ de la fiche (`field`) n'est jamais reconnu seul : sans liste enregistrée, il en crée une, à partir des rubriques reconnues (`shown`), pour y entrer.
export function withAttribute(saved, colId, { field = false, shown = [] } = {}) {
  if (!Array.isArray(saved)) return field ? [...shown.filter(id => id !== colId), colId] : undefined;
  return saved.includes(colId) ? saved : [...saved, colId];
}

// … et après « Retirer l'attribut » (ou une création défaite) : partir de la liste enregistrée, à défaut des rubriques reconnues, moins cette colonne.
export function withoutAttribute(saved, shown, colId) {
  const base = Array.isArray(saved) ? saved : (shown ?? []);
  return base.filter(id => id !== colId);
}
