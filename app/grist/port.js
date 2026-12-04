// Le port vers Grist (API des widgets, accès complet) : un adaptateur MINCE, sans logique, vérifié dans un vrai Grist (labo de GFS), jamais contre un faux Grist écrit ici.
// Toute lecture passe par `fetchTable` (des secondes pour Date et DateTime) ; `onRecords` ne sert que de signal de changement. Les réglages de la vue (`cal_table`, `cal_mapping`)
// ne s'écrivent que par `saveOptions`, au seul geste de la personne : dans la ligne de la vue quand elle se reconnaît (own-section.js), sinon par `setOptions`.
import { rowsOf } from './model.js';
import { PROBE_KEY, candidateSections, findOwnSection, optionsWith, probeOptions } from './own-section.js';

const POLL_MS = 20000;
// Grist renvoie un réglage écrit en quelques dizaines de millisecondes ; passé ce délai, la candidate sondée n'est pas la vue du widget.
const ECHO_MS = 1500;
const MAX_PROBES = 4;
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

// `hosted` : GFS héberge l'app. Son courtier écrit lui-même dans sa vue, sans « Enregistrer » (contrats de GFS 7.3, point 4), les seules clés que son manifeste déclare : l'app
// ne cherche donc pas de vue à elle (ce n'est pas la sienne, et `_grist_Views_section` ne lui est pas ouverte) et passe par `setOptions` (retour du 03/12 : la couleur ne tenait pas).
export function createGristPort(grist, { doc = globalThis.document, hosted = false } = {}) {
  const listeners = new Set();
  const notify = () => { for (const fn of [...listeners]) fn(); };
  let timer = null;

  grist.onRecords?.(() => notify());
  // Les réglages reçus à l'ouverture (ceux que la vue a enregistrés) : ils départagent deux vues du widget sur la même table.
  let firstOptions;
  let latestOptions;
  let ownId = null;
  let sectionTable = null;

  // Écrire les réglages dans la ligne de la vue, comme le bouton « Enregistrer » de Grist (own-section.js). Rend true quand c'est fait, false sinon (la vue ne se reconnaît pas sans
  // doute, la colonne ne se lit pas, ou Grist refuse : droits de structure).
  // Sonder les vues jumelles une à une (own-section.js, probeOptions) ; rend l'identifiant de la vue du widget, ou null. Chaque vue qui n'est pas la sienne reprend son texte d'avant.
  async function probe(candidates) {
    for (const row of candidates.slice(0, MAX_PROBES)) {
      const token = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
      const marked = probeOptions(row.options, token);
      if (!marked) continue;
      await grist.docApi.applyUserActions([['UpdateRecord', '_grist_Views_section', row.id, { options: marked }]]);
      for (let waited = 0; waited < ECHO_MS && latestOptions?.[PROBE_KEY] !== token; waited += 50) await wait(50);
      if (latestOptions?.[PROBE_KEY] === token) return row.id;
      await grist.docApi.applyUserActions([['UpdateRecord', '_grist_Views_section', row.id, { options: row.options }]]);
    }
    return null;
  }
  async function keepInView(options) {
    try {
      const [sections, tables] = await Promise.all([grist.docApi.fetchTable('_grist_Views_section'), grist.docApi.fetchTable('_grist_Tables')]);
      const rows = rowsOf(sections);
      const where = { sections: rows, tables: rowsOf(tables), sectionTable, href: globalThis.location?.href };
      const known = ownId && rows.some(row => row.id === ownId) ? ownId : null;
      const id = known ?? findOwnSection({ ...where, saved: firstOptions }) ?? await probe(candidateSections(where));
      ownId = id;
      const { [PROBE_KEY]: _probe, ...clean } = options ?? {};
      const next = id ? optionsWith(rows.find(row => row.id === id).options, clean) : null;
      if (!next) return false;
      await grist.docApi.applyUserActions([['UpdateRecord', '_grist_Views_section', id, { options: next }]]);
      firstOptions = options;
      return true;
    } catch (error) {
      return false;
    }
  }
  // Une table autre que celle de la vue ne prévient pas : une relecture à intervalle tant que la page est visible.
  const poll = on => {
    if (on && !timer) timer = setInterval(() => { if (!doc?.hidden && listeners.size) notify(); }, POLL_MS);
    if (!on && timer) { clearInterval(timer); timer = null; }
  };

  return {
    // Dans GFS : l'app ne range pas les pages de ses tables (consigne 011, pages.js).
    hosted,
    async metadata() {
      const [tables, columns] = await Promise.all([grist.docApi.fetchTable('_grist_Tables'), grist.docApi.fetchTable('_grist_Tables_column')]);
      return { tables, columns };
    },
    async sectionTable() {
      try {
        const id = (await grist.getSelectedTableId?.()) ?? (await grist.selectedTable?.getTableId?.());
        sectionTable = id ? String(id) : null;
        return sectionTable;
      } catch (error) {
        return null;
      }
    },
    fetchTable: tableId => grist.docApi.fetchTable(tableId),
    async apply(actions) {
      const answer = await grist.docApi.applyUserActions(actions);
      return answer?.retValues ?? [];
    },
    onOptions(fn) { grist.onOptions?.(options => { latestOptions = options ?? {}; if (firstOptions === undefined) firstOptions = latestOptions; fn(latestOptions); }); },
    // Rend true quand les réglages sont gardés dans la vue sans geste de plus ; false quand Grist les tient en attente de son « Enregistrer ».
    async saveOptions(options) {
      if (hosted) { await grist.setOptions(options); return true; }
      if (await keepInView(options)) return true;
      await grist.setOptions(options);
      return false;
    },
    subscribe(fn, { otherTable = false } = {}) {
      listeners.add(fn);
      poll(otherTable);
      return () => { listeners.delete(fn); if (!listeners.size) poll(false); };
    },
    watchOtherTable: on => poll(on),
    // Le numéro de la ligne de la vue du widget dans `_grist_Views_section`, sans rien y écrire (pages.js range les tables créées sous sa page) ; null quand elle ne se reconnaît
    // pas sans sonde, ou dans GFS, qui ne l'ouvre pas.
    async ownSection() {
      if (ownId || hosted) return ownId;
      try {
        const [sections, tables] = await Promise.all([grist.docApi.fetchTable('_grist_Views_section'), grist.docApi.fetchTable('_grist_Tables')]);
        ownId = findOwnSection({ sections: rowsOf(sections), tables: rowsOf(tables), sectionTable, href: globalThis.location?.href, saved: firstOptions });
        return ownId;
      } catch (error) {
        return null;
      }
    },
  };
}
