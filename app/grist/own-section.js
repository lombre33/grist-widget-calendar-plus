// Garder les réglages de la vue sans le bouton « Enregistrer » de Grist (retour d'Antoine du 03/12 : « je ne veux pas avoir à cliquer sur Save, le widget doit les retenir lui »).
// Mesuré dans le code de Grist 1.7.19 : `grist.setOptions` ne pose qu'une valeur en attente (`activeCustomOptions`), que seul le bouton « Enregistrer » de la vue écrit dans la ligne
// de la vue (`_grist_Views_section.options`, clé `customView`, objet `widgetOptions`). Le widget écrit donc lui-même cette ligne, comme le bouton le ferait, quand il la reconnaît sans
// doute possible : une vue personnalisée (`parentKey` « custom ») de la table de la vue, dont l'adresse est celle de cette page ; s'il y en a plusieurs, celle dont les réglages
// enregistrés sont ceux reçus à l'ouverture. Sinon (ou si Grist refuse) : `setOptions` et l'avis « Enregistrer », comme avant. Pur : aucun Grist, aucun DOM.

const parse = text => {
  if (text && typeof text === 'object') return text;
  try { return JSON.parse(text || '{}') ?? {}; } catch (error) { return null; }
};

// Une adresse de page, sans requête ni fragment ni « index.html » final, pour comparer celle de la vue et celle de la page.
export function samePage(a, b) {
  const norm = value => {
    try {
      const url = new URL(String(value));
      return `${url.origin}${url.pathname.replace(/index\.html$/, '').replace(/\/+$/, '')}`;
    } catch (error) {
      return null;
    }
  };
  const [x, y] = [norm(a), norm(b)];
  return Boolean(x && x === y);
}

const sameJson = (a, b) => JSON.stringify(a ?? {}) === JSON.stringify(b ?? {});
const customOf = row => { const outer = parse(row.options); return outer ? parse(outer.customView) : null; };

// sections, tables : `fetchTable('_grist_Views_section')` et `fetchTable('_grist_Tables')` remis en lignes ; sectionTable : la table de la vue ; href : l'adresse de la page ;
// saved : les réglages reçus à l'ouverture. Rend l'identifiant de la ligne de la vue, ou null.
// Les vues qui peuvent être celle du widget : les vues personnalisées de la table de la vue, à l'adresse de la page quand il y en a, sinon toutes (galerie de widgets, sans adresse).
export function candidateSections({ sections = [], tables = [], sectionTable, href }) {
  const table = tables.find(row => row.tableId === sectionTable);
  if (!table) return [];
  const views = sections.filter(row => row.parentKey === 'custom' && row.tableRef === table.id && customOf(row));
  // L'adresse d'abord. Une vue ajoutée depuis une galerie de widgets (Grist de la DINUM, catalogue de GFS) n'a pas d'adresse, seulement un `widgetId` : on reprend alors toutes
  // les vues personnalisées de la table (retour du 03/12 : l'avis « Enregistrer » restait affiché dans Grist).
  const byUrl = href ? views.filter(row => samePage(customOf(row).url, href)) : [];
  return byUrl.length ? byUrl : views;
}

export function findOwnSection({ sections = [], tables = [], sectionTable, href, saved }) {
  const pool = candidateSections({ sections, tables, sectionTable, href });
  // Une seule vue personnalisée sur la table : c'est forcément celle-ci, puisque ce widget en est une.
  if (pool.length === 1) return pool[0].id;
  const same = pool.filter(row => sameJson(customOf(row).widgetOptions, saved));
  if (same.length === 1) return same[0].id;
  // Plusieurs encore : celle qui a déjà des réglages de Calendrier+ (clés « cal_ »).
  const ours = (same.length ? same : pool).filter(row => Object.keys(customOf(row).widgetOptions ?? {}).some(key => key.startsWith('cal_')));
  return ours.length === 1 ? ours[0].id : null;
}

// Le texte neuf de la colonne `options` de la vue : tout ce qu'elle avait, avec les réglages du widget remplacés (la colonne `customView` est elle-même un texte JSON).
// null quand la colonne ne se lit pas : on n'écrase jamais ce qu'on ne comprend pas.
export function optionsWith(rawOptions, widgetOptions) {
  const outer = parse(rawOptions);
  if (!outer) return null;
  const custom = parse(outer.customView);
  if (!custom) return null;
  return JSON.stringify({ ...outer, customView: JSON.stringify({ ...custom, widgetOptions }) });
}

// La marque d'une sonde (deux vues jumelles du widget, mêmes réglages : rien ne les départage). Le widget pose `cal_probe` dans une candidate, avec ses réglages à elle, et regarde si
// Grist le lui renvoie (onOptions) : seule sa propre vue lui revient. Une candidate qui n'est pas la sienne reprend aussitôt son texte d'avant. Comme le fait GFS (view-options.js).
export const PROBE_KEY = 'cal_probe';
export function probeOptions(rawOptions, token) {
  const custom = parse(parse(rawOptions)?.customView);
  return custom ? optionsWith(rawOptions, { ...(custom.widgetOptions ?? {}), [PROBE_KEY]: token }) : null;
}
