// Ranger les pages des tables que Calendrier+ crée (règle d'Antoine du 03/12 : « à chaque fois que tu ajoutes une table, tu l'indentes sous une table existante, par défaut celle
// où est installé le widget, sinon là où GFS met les siennes »). Grist pose la page d'une table neuve tout en bas, sans retrait (mesuré dans Grist 1.7.19) ; Calendrier+ la range
// ensuite sous la page du widget, avec un retrait de plus, après ses pages filles. Rien ne se perd si ce rangement échoue : la table et sa page restent où Grist les a mises.
import { rowsOf } from './model.js';

const GFS_PREFIX = 'GFS_';

// La page sous laquelle ranger : celle de la vue du widget (`ownSection` : le numéro de sa ligne de `_grist_Views_section`), sinon la première page qui montre une table de GFS,
// sinon null. sections, tables : les lignes de `_grist_Views_section` et `_grist_Tables`.
export function parentView({ sections = [], tables = [], ownSection = null }) {
  const own = ownSection ? sections.find(row => row.id === ownSection) : null;
  if (own && own.parentId) return own.parentId;
  const gfsTables = new Set(tables.filter(row => String(row.tableId ?? '').startsWith(GFS_PREFIX)).map(row => row.id));
  const gfs = sections.find(row => row.parentId && gfsTables.has(row.tableRef));
  return gfs ? gfs.parentId : null;
}

// L'action qui range les pages des vues `viewRefs` sous la page de `parent`, dans cet ordre, après ses pages filles ; null quand il n'y a rien à faire (page parente introuvable,
// aucune page à ranger). pages : les lignes de `_grist_Pages` ({ id, viewRef, indentation, pagePos }).
export function nestPagesAction(pages, parent, viewRefs) {
  const moving = new Set(viewRefs);
  const rest = [...pages].filter(page => !moving.has(page.viewRef)).sort((a, b) => a.pagePos - b.pagePos);
  const at = rest.findIndex(page => page.viewRef === parent);
  const moved = viewRefs.map(ref => pages.find(page => page.viewRef === ref)).filter(Boolean);
  if (at < 0 || !moved.length) return null;
  const depth = rest[at].indentation ?? 0;
  let last = at;
  while (last + 1 < rest.length && (rest[last + 1].indentation ?? 0) > depth) last += 1;
  const low = rest[last].pagePos;
  const high = last + 1 < rest.length ? rest[last + 1].pagePos : low + 1;
  const step = (high - low) / (moved.length + 1);
  return ['BulkUpdateRecord', '_grist_Pages', moved.map(page => page.id), {
    pagePos: moved.map((_, i) => low + step * (i + 1)),
    indentation: moved.map(() => depth + 1),
  }];
}

// Les vues que des AddTable viennent de créer : Grist rend { views: [{ id }] } pour chacune (mesuré dans Grist 1.7.19).
export const createdViews = answers => (Array.isArray(answers) ? answers : []).flatMap(answer => (Array.isArray(answer?.views) ? answer.views.map(view => view?.id) : []))
  .filter(id => Number.isInteger(id) && id > 0);

// Ranger, après coup, les pages des tables qu'un lot vient de créer (`answers` : ce que Grist a rendu pour ce lot). port : fetchTable, apply, ownSection() → numéro ou null,
// hosted (GFS héberge l'app). Ne rejette jamais. Dans GFS, rien : GFS range lui-même les pages des tables d'une app (consigne 011 de GFS), et son courtier refuse ces lectures.
export async function nestCreatedPages(port, answers) {
  const views = createdViews(answers);
  if (!views.length || port.hosted) return false;
  try {
    const [sections, tables, pages] = await Promise.all(['_grist_Views_section', '_grist_Tables', '_grist_Pages'].map(id => port.fetchTable(id).then(rowsOf)));
    const parent = parentView({ sections, tables, ownSection: await port.ownSection?.() ?? null });
    const action = parent ? nestPagesAction(pages, parent, views) : null;
    if (!action) return false;
    await port.apply([action]);
    return true;
  } catch (error) {
    return false;
  }
}
