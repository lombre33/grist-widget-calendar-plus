// La corbeille dans l'hôte de Grist : la raison de griser « Mettre à la corbeille » (la fiche, Suppr), et la fenêtre « Corbeille » de la roue, dont « Restaurer »,
// « Supprimer définitivement » et « Vider la corbeille » entrent dans la pile Annuler / Rétablir comme les autres gestes. La source (grist/source.js) écrit.
import { seriesIdOf } from '../repeat/repeat-model.js';
import { timeZoneOf } from '../grist/dates.js';
import { emptyTrash } from './trash-source.js';
import { trashColumnPlan, trashItems } from './trash-model.js';
import { createTrashWindow } from './trash-window.js';
import { writeRefusal } from '../rights/rights.js';
import { hiddenFor } from '../rights/visibility.js';
import { provenanceColumnOf, shownColumnOf } from '../provenance/provenance.js';

// Pourquoi on ne peut pas mettre cet événement à la corbeille (une clé de texte), ou null : la source pas prête, une ligne d'ailleurs (agenda en lien, table superposée : lus
// seulement), une colonne de corbeille à formule.
export function trashRefusal(state, line = null) {
  if (state?.status === 'access') return 'status.access';
  if (state?.status !== 'ready') return 'create.notReady';
  // Une occurrence d'un événement périodique (« 12@2026-12-10 ») part avec sa série (app/repeat/) : c'est une ligne de la table lue.
  if (line && typeof seriesIdOf(line.id) !== 'number') return String(line.id).startsWith('ics:') ? 'feeds.readOnly' : line.tuesday ? 'tuesday.readOnly' : 'overlay.readOnly';
  // Un visiteur de l'agenda le lit seulement (app/rights/).
  return writeRefusal(state.rights) ?? state.trash?.problem ?? null;
}

// Ce que la fenêtre montre : la table (ou le nom de l'agenda ouvert), la colonne (ou celle qui naîtra), les événements de la corbeille (de tous les agendas de la table, chacun avec
// le sien), l'agenda ouvert (`current`, la liste « Agenda » le choisit d'abord), l'intitulé du type (la colonne des couleurs) et ce que chaque événement permet.
// `rightsFor(id, cell)` : les droits de la personne sur un autre agenda que l'ouvert (rights-host.js) ; la colonne « Mis à la corbeille par » ne se montre qu'à l'administration de
// l'agenda de l'événement, « Restaurer » et « Supprimer » se grisent pour qui le lit seulement.
export function trashInfo(state, { language = 'fr', tableName = state?.tableId ?? '', rightsFor = () => null } = {}) {
  const trash = state?.trash ?? emptyTrash();
  const columns = state?.model?.tables?.[state?.tableId]?.columns ?? [];
  const current = state?.scope?.id ?? null;
  const rightsOf = agenda => (!agenda || agenda.id === current ? state?.rights : rightsFor(agenda.id, agenda.admins ?? null));
  const byColumn = provenanceColumnOf(columns, 'deleted');
  const agendas = trash.agendas ?? null;
  const items = trashItems(trash.rows, trash.lines, trash.column?.id ?? null, shownColumnOf(state, 'deleted')?.id ?? null, {
    agendas, byOf: agendas ? agenda => (state?.scope && byColumn && !hiddenFor('admins', rightsOf(agenda)) ? byColumn.id : null) : null });
  const full = new Map((agendas ?? []).map(agenda => [agenda.id, agenda]));
  return {
    table: tableName ?? '',
    column: trash.column?.label ?? trashColumnPlan(state?.tableId ?? '', language).label,
    known: Boolean(trash.column),
    // Dans GFS, un agenda qui n'est pas partagé avec la personne (aucun droit) ne montre rien de sa corbeille, pas même ses titres.
    items: items.map(item => ({ item, rights: rightsOf(item.agenda ? full.get(item.agenda.id) ?? item.agenda : null) }))
      .filter(({ rights }) => !(rights?.source === 'gfs' && !rights.role)).map(({ item, rights }) => ({ ...item, problem: writeRefusal(rights) })),
    agenda: state?.agenda?.name ?? null,
    // La liste « Agenda » : null pour une autre table que celle des événements de Calendrier+ (grisée, avec sa raison).
    byAgenda: Array.isArray(agendas),
    current,
    kindLabel: columns.find(c => c.id === state?.mapping?.color)?.label ?? null,
    // « Par » : la personne qui a mis à la corbeille, que l'administration de l'agenda lit seule.
    byLabel: byColumn?.label ?? null,
    zone: timeZoneOf(trash.column?.type) ?? undefined,
  };
}

// getState() : l'état de la source ; record(geste) : la pile Annuler / Rétablir de la coquille, avec l'avis ; flash(clé) ; refusal(erreur) → clé ; tableName() : la table lue ;
// rightsFor(id, cell) : les droits sur un autre agenda que l'ouvert (rights-host.js `forAgenda`).
export function createTrashHost({ I18n, source, getState, record, flash, refusal, tableName, rightsFor = () => null }) {
  const t = (key, vars) => I18n.t(key, vars);
  const titleOf = id => (getState()?.trash?.lines ?? []).find(line => line.id === id)?.titre || t('card.untitled');
  const guarded = gesture => async (...args) => {
    try { return await gesture(...args); } catch (error) { flash(refusal(error)); throw error; }
  };
  const window = createTrashWindow({
    I18n,
    info: () => trashInfo(getState(), { language: I18n.language, tableName: tableName(), rightsFor }),
    onRestore: guarded(async id => {
      const title = titleOf(id);
      const made = await source.restore(id);
      record({ key: 'trash.restored', vars: { title }, undo: made.undo, redo: made.redo });
    }),
    // `scope` : 'one' (un événement), 'all' ou 'agenda' (« Vider la corbeille… »), 'shown' (les événements que les filtres montrent).
    onPurge: guarded(async (ids, scope = 'all') => {
      const title = scope === 'one' ? titleOf(ids[0]) : '';
      const made = await source.purge(ids);
      record({ key: { one: 'trash.purged', shown: 'trash.purgedShown' }[scope] ?? 'trash.emptied', vars: { title, n: made.count }, undo: made.undo, redo: made.redo });
    }),
  });
  return {
    window,
    // La ligne de la roue : grisée tant que la source n'est pas prête.
    // Restaurer, supprimer, vider : des écritures, grisées pour un visiteur de l'agenda (app/rights/).
    menu: { open: () => window.open(), problem: () => (getState()?.status === 'ready' ? writeRefusal(getState()?.rights) : 'menu.notReady') },
  };
}
