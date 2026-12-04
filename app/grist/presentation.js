// La présentation des attributs, réglée par l'administration d'un agenda dans « Colonnes et attributs » (retour d'Antoine du 04/12, points 4, 6 et 8) :
// - `side` : les attributs montrés dans les filtres de la colonne de gauche, dans leur ordre (absent : tous ceux qui peuvent l'être) ;
// - `display` : pour un attribut à choix, ses choix en boutons (`buttons`) ou en liste avec recherche (`list`) ; absent, des boutons jusqu'à 5 choix, une liste au-delà ;
// - `logo` : la colonne d'images montrée en haut à droite de la fiche, à côté du titre ;
// - `header` : les attributs du bandeau de la fiche (là où s'affiche le type, « ATELIER »), dans l'ordre ; absent : le type seul ; `subtitle` : l'attribut écrit sous le titre.
//   Un attribut placé là (ou en logo) quitte l'encadré de la fiche, comme le type aujourd'hui (emplacements de la fiche, retour d'Antoine du 04/12) ;
// - `logos` : pour un attribut aux valeurs prises dans une table, la colonne Image de cette table qui donne le logo de chaque valeur (ref-labels.js).
// Dans un agenda, ces clés sont dans ses réglages (`Settings`) ; hors agenda, dans le réglage de la vue `cal_presentation`. Pur : aucun Grist, aucun DOM.
export const OPTION_PRESENTATION = 'cal_presentation';
export const DISPLAYS = Object.freeze(['buttons', 'list']);
// Au-delà de ce nombre de choix, la liste avec recherche est le défaut (« assez lourd dès que plus de 4/5 »).
export const BUTTONS_MAX = 5;

const strings = list => (Array.isArray(list) ? [...new Set(list.filter(item => typeof item === 'string' && item))] : undefined);

// Les seules clés qui ont un sens ; un objet vide quand rien ne l'est.
export function cleanPresentation(raw) {
  const value = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const out = {};
  if (strings(value.side)) out.side = strings(value.side);
  if (value.display && typeof value.display === 'object' && !Array.isArray(value.display)) {
    const display = Object.fromEntries(Object.entries(value.display).filter(([id, mode]) => id && DISPLAYS.includes(mode)));
    if (Object.keys(display).length) out.display = display;
  }
  if (typeof value.logo === 'string' && value.logo) out.logo = value.logo;
  // Un bandeau vide se garde (le type retiré du bandeau) ; un sous-titre est un seul attribut.
  if (strings(value.header)) out.header = strings(value.header);
  if (typeof value.subtitle === 'string' && value.subtitle) out.subtitle = value.subtitle;
  // Les logos des valeurs d'un attribut à Référence : la colonne Image de la table visée ('' : sans logo ; absent : la première).
  if (value.logos && typeof value.logos === 'object' && !Array.isArray(value.logos)) {
    const logos = Object.fromEntries(Object.entries(value.logos).filter(([id, col]) => id && typeof col === 'string'));
    if (Object.keys(logos).length) out.logos = logos;
  }
  return out;
}

// La colonne des logos des valeurs d'un attribut : une colonne Image, '' pour aucun, null pour revenir au défaut (la première colonne Image de la table visée).
export function withValueLogos(presentation, colId, imageColId) {
  const logos = { ...(presentation?.logos ?? {}) };
  if (typeof imageColId === 'string') logos[colId] = imageColId; else delete logos[colId];
  const out = { ...presentation, logos };
  if (!Object.keys(logos).length) delete out.logos;
  return out;
}

// Les emplacements d'un attribut dans la fiche : l'encadré (le défaut), le bandeau, le sous-titre, le logo (une Image seule).
export const PLACES = Object.freeze(['panel', 'header', 'subtitle', 'logo']);

// Les attributs du bandeau : ceux réglés, sinon le type (`typeId` : la colonne des couleurs).
export const headerOf = (presentation, typeId) => (Array.isArray(presentation?.header) ? presentation.header : typeId ? [typeId] : []);

// L'emplacement d'un attribut dans la fiche.
export function placeOf(presentation, colId, typeId) {
  if (presentation?.logo === colId) return 'logo';
  if (presentation?.subtitle === colId) return 'subtitle';
  return headerOf(presentation, typeId).includes(colId) ? 'header' : 'panel';
}

// Placer un attribut : il quitte sa place d'avant ; le sous-titre et le logo n'en prennent qu'un (celui d'avant revient dans l'encadré), le bandeau plusieurs, à la suite.
// Un bandeau qui redevient le type seul n'est plus écrit.
export function withPlace(presentation, colId, place, typeId) {
  const out = { ...presentation };
  const header = headerOf(presentation, typeId).filter(id => id !== colId);
  if (out.subtitle === colId) delete out.subtitle;
  if (out.logo === colId) delete out.logo;
  if (place === 'header') header.push(colId);
  if (place === 'subtitle') out.subtitle = colId;
  if (place === 'logo') out.logo = colId;
  const usual = typeId ? header.length === 1 && header[0] === typeId : !header.length;
  if (usual) delete out.header; else out.header = header;
  return out;
}

// Les rubriques du volet : celles de `side` dans son ordre, sinon toutes. `attributes` : les colonnes qui peuvent être une rubrique.
export function filterColumns(attributes, presentation) {
  const side = presentation?.side;
  return Array.isArray(side) ? side.map(id => attributes.find(column => column.id === id)).filter(Boolean) : attributes;
}

// Les choix d'un attribut : en boutons ou en liste avec recherche. `count` : le nombre de choix.
export function displayOf(colId, count, presentation) {
  const chosen = presentation?.display?.[colId];
  if (DISPLAYS.includes(chosen)) return chosen;
  return count > BUTTONS_MAX ? 'list' : 'buttons';
}

// Montrer ou retirer un attribut des filtres. `all` : les identifiants qui peuvent être une rubrique, dans l'ordre de la fiche (le point de départ quand `side` est absent).
export function withFilter(presentation, colId, on, all) {
  const side = Array.isArray(presentation?.side) ? presentation.side : all;
  const next = on ? (side.includes(colId) ? side : [...side, colId]) : side.filter(id => id !== colId);
  return { ...presentation, side: next };
}

// Le mode d'affichage d'un attribut ; `mode` absent (null) : le défaut revient.
export function withDisplay(presentation, colId, mode) {
  const display = { ...(presentation?.display ?? {}) };
  if (DISPLAYS.includes(mode)) display[colId] = mode; else delete display[colId];
  const out = { ...presentation, display };
  if (!Object.keys(display).length) delete out.display;
  return out;
}

// La colonne d'images à montrer en haut de la fiche, ou aucune.
export function withLogo(presentation, colId) {
  const out = { ...presentation };
  if (colId) out.logo = colId; else delete out.logo;
  return out;
}

// Une colonne renommée par Grist à la création (son identifiant n'est connu qu'après) : la présentation la suit. `rename` : Map(ancienne clé → identifiant).
export function renamedPresentation(presentation, rename) {
  const id = key => rename.get(key) ?? key;
  const out = { ...presentation };
  if (out.side) out.side = out.side.map(id);
  if (out.display) out.display = Object.fromEntries(Object.entries(out.display).map(([key, mode]) => [id(key), mode]));
  if (out.logo) out.logo = id(out.logo);
  if (out.header) out.header = out.header.map(id);
  if (out.subtitle) out.subtitle = id(out.subtitle);
  if (out.logos) out.logos = Object.fromEntries(Object.entries(out.logos).map(([key, col]) => [id(key), col]));
  return cleanPresentation(out);
}

// Range `list` dans l'ordre de `order` (des identifiants de colonnes) ; ce que la liste ne nomme pas reste après, dans son ordre.
export function inOrder(list, order, idOf) {
  const rank = id => { const at = order.indexOf(id); return at < 0 ? order.length : at; };
  return list.map((item, i) => [rank(idOf(item)), i, item]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(entry => entry[2]);
}
