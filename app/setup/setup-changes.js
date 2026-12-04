// Ce que « Enregistrer » écrira, dit en mots dans le pied de « Colonnes et attributs » (système commun des fenêtres, refonte du 04/12/2026) : à gauche du bouton, la personne lit
// ce qui changera avant de le faire. Une liste de changements ({ key, vars }), du brouillon de départ au brouillon courant. Pur : aucun Grist, aucun DOM.
import { placeOf } from '../grist/presentation.js';
import { choiceOf } from '../rights/visibility.js';

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const filterOn = (presentation, id, all) => (Array.isArray(presentation?.side) ? presentation.side.includes(id) : all.includes(id));

// Les changements d'un attribut existant : nom, type, valeurs (dans `edits`).
function editChanges(start, draft, nameOf) {
  const out = [];
  for (const [id, edit] of Object.entries(draft.edits ?? {})) {
    const before = start.edits?.[id] ?? {};
    if ('label' in edit && edit.label !== before.label) out.push({ key: 'setup.change.rename', vars: { from: nameOf(id), name: edit.label } });
    if ('kind' in edit && edit.kind !== before.kind) out.push({ key: 'setup.change.kind', vars: { name: nameOf(id) } });
    if ('values' in edit && !same(edit.values, before.values)) out.push({ key: 'setup.change.values', vars: { name: nameOf(id) } });
  }
  return out;
}

// Les réglages de la fiche et du volet : place, filtre, affichage des choix, qui le voit.
function presentationChanges(start, draft, ids, nameOf, filterable) {
  const out = [];
  for (const id of ids) {
    const place = placeOf(draft.presentation, id, draft.mapping?.color);
    if (place !== placeOf(start.presentation, id, start.mapping?.color)) out.push({ key: `setup.change.place.${place}`, vars: { name: nameOf(id) } });
    const on = filterOn(draft.presentation, id, filterable);
    if (on !== filterOn(start.presentation, id, filterable)) out.push({ key: on ? 'setup.change.filterOn' : 'setup.change.filterOff', vars: { name: nameOf(id) } });
    if (!same(draft.presentation?.display?.[id], start.presentation?.display?.[id])) out.push({ key: 'setup.change.display', vars: { name: nameOf(id) } });
    if (!same(draft.presentation?.logos?.[id], start.presentation?.logos?.[id])) out.push({ key: 'setup.change.valueLogos', vars: { name: nameOf(id) } });
    const who = choiceOf(draft.visibility?.[id]);
    if (who !== choiceOf(start.visibility?.[id])) out.push({ key: `setup.change.visibility.${who}`, vars: { name: nameOf(id) } });
  }
  return out;
}

// start, draft : les brouillons (setup-model.js) ; names : Map(identifiant ou clé → nom montré) ; filterable : les attributs qui peuvent être un filtre, dans l'ordre de la fiche
// (le point de départ quand la liste des filtres n'est pas écrite). Un rôle est rendu par son identifiant (`vars.role`) : la fenêtre le dit en mots.
export function draftChanges(start, draft, { names = new Map(), filterable = [] } = {}) {
  if (!start || !draft) return [];
  const nameOf = id => names.get(id) ?? id;
  const out = [];
  for (const created of draft.created ?? []) out.push({ key: 'setup.change.create', vars: { name: created.name || '…' } });
  for (const id of draft.deleted ?? []) if (!(start.deleted ?? []).includes(id)) out.push({ key: 'setup.change.remove', vars: { name: nameOf(id) } });
  for (const [role, colId] of Object.entries(draft.mapping ?? {})) {
    if (role === 'color' || (start.mapping?.[role] ?? null) === (colId ?? null)) continue;
    out.push({ key: colId ? 'setup.change.role' : 'setup.change.roleNone', vars: { role, column: colId ? nameOf(colId) : '' } });
  }
  if ((start.mapping?.color ?? null) !== (draft.mapping?.color ?? null)) out.push({ key: draft.mapping?.color ? 'setup.change.type' : 'setup.change.typeNone', vars: { name: nameOf(draft.mapping?.color) } });
  out.push(...editChanges(start, draft, nameOf));
  const kept = (start.attributes ?? []).filter(id => (draft.attributes ?? []).includes(id));
  const now = (draft.attributes ?? []).filter(id => kept.includes(id));
  if (!same(kept, now)) out.push({ key: 'setup.change.order', vars: {} });
  // Un attribut à créer est dit une fois (« sera créé ») : ses réglages viennent avec lui.
  out.push(...presentationChanges(start, draft, (draft.attributes ?? []).filter(id => !String(id).startsWith('new:')), nameOf, filterable));
  if (Object.keys(draft.valueLogos ?? {}).length) out.push({ key: 'setup.change.logos', vars: {} });
  return out;
}
