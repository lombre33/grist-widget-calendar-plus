// « Enregistrer » des logos des valeurs tapées (value-logos.js), après les colonnes de « Colonnes et attributs » : chaque image choisie part à Grist en pièce jointe
// (attachment-images.js), puis, en un lot, les lignes de la table des valeurs, créée au premier logo (sa page rangée sous celle du widget, pages.js). Rend de quoi défaire :
// les lignes reprennent leur image d'avant ; une table née ici et vidée repart. Les images envoyées restent dans le document, sans ligne qui les cite (Grist les nettoie).
import { rowsOf } from './model.js';
import { nestCreatedPages } from './pages.js';
import { VALUES_TABLE, valueLogoPlan, valuesInfo, valuesTableAction } from './value-logos.js';

// draftLogos : { clé d'attribut : { valeur : fichier | null } } (null : retirer) ; idOf(clé) : l'identifiant de la colonne une fois créée. Rend [{ colId, value, file }].
export function logoChanges(draftLogos, idOf = key => key) {
  return Object.entries(draftLogos ?? {}).flatMap(([key, values]) => Object.entries(values ?? {}).map(([value, file]) => ({ colId: idOf(key), value, file: file ?? null })));
}

// state, port, pending, reload : ceux de la source ; upload(fichier) → numéro de pièce jointe ; lang : la langue des libellés de la table neuve.
// `sent` : Map(fichier → numéro), pour ne pas renvoyer une image à Rétablir. Rend { undo } ou null quand rien ne change.
export async function saveValueLogos({ state, port, pending, reload, upload, lang = 'en', changes, sent = new Map() }) {
  if (!changes.length) return null;
  const info = valuesInfo(state.model.tables);
  if (info.refusal) throw new Error(`écriture refusée : ${info.refusal}`);
  if (changes.some(change => change.file) && typeof upload !== 'function') throw new Error('écriture refusée : valueLogo.noHost');
  const resolved = [];
  for (const { colId, value, file } of changes) {
    if (file && !sent.has(file)) sent.set(file, await upload(file));
    resolved.push({ colId, value, logo: file ? sent.get(file) : null });
  }
  const created = !info.exists && resolved.some(change => change.logo);
  if (created) {
    await pending.track(nestCreatedPages(port, await pending.track(port.apply([valuesTableAction(lang)]))));
    await reload();
  }
  const rows = valuesInfo(state.model.tables).exists ? rowsOf(await port.fetchTable(VALUES_TABLE)) : [];
  const plan = valueLogoPlan(rows, resolved);
  const answers = plan.forward.length ? await pending.track(port.apply(plan.forward)) : [];
  const addedIds = plan.added.map(at => answers?.[at]).filter(id => Number.isInteger(id));
  return {
    async undo() {
      const back = [...addedIds.map(id => ['RemoveRecord', VALUES_TABLE, id]), ...plan.backward];
      if (back.length) await pending.track(port.apply(back));
      if (created && !rowsOf(await port.fetchTable(VALUES_TABLE)).length) await pending.track(port.apply([['RemoveTable', VALUES_TABLE]]));
    },
  };
}
