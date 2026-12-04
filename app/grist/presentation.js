// La présentation des attributs, réglée par l'administration d'un agenda dans « Colonnes et attributs » (retour d'Antoine du 04/12, points 4, 6 et 8) :
// - `side` : les attributs montrés dans les filtres de la colonne de gauche, dans leur ordre (absent : tous ceux qui peuvent l'être) ;
// - `display` : pour un attribut à choix, ses choix en boutons (`buttons`) ou en liste avec recherche (`list`) ; absent, des boutons jusqu'à 5 choix, une liste au-delà ;
// - `logo` : la colonne d'images montrée en haut à droite de la fiche, à côté du titre.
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
  return cleanPresentation(out);
}
