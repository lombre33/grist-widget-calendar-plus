// « Superposer une table » (roue) : un second menu, une case par table du document. Cochée, la table se montre par-dessus celle qu'on lit, d'une seule couleur et en lecture
// seule ; grisée avec sa raison quand elle ne peut pas (la table lue, sans Titre ou Début reconnus, trois déjà superposées). Chaque case est un geste d'Annuler et Rétablir.
// choices() → [{ tableId, on, problem, label?, tuesday? }] (une tâche de Tuesday porte le nom de son projet et dit que ses dates se changent ici) ; toggle(tableId, on) → promesse ; feeds() : ouvrir « Agendas en lien » (dernière ligne du menu).
import { openMenu } from './menu.js';

export function overlayItems(choices, t, toggle, feeds = null) {
  const tail = feeds ? [{ separator: true }, { id: 'feeds', label: t('menu.feeds'), sub: t('menu.feedsSub'), onPick: () => feeds() }] : [];
  if (!choices.length) return [{ note: t('overlay.none') }, ...tail];
  return [...choices.map(({ tableId, on, problem, label = null, tuesday = false, common = false }) => ({
    check: { id: `overlay-${tableId}`, label: common ? t('overlay.common') : label ?? tableId, sub: tuesday ? t('overlay.tuesdaySub') : on ? t('overlay.onSub') : '', on, disabled: Boolean(problem), reason: problem ? t(problem) : '', onPick: () => toggle(tableId, !on) },
  })), ...tail];
}

export function openOverlayMenu({ anchor, t, choices, toggle, feeds = null, align = 'end' }) {
  const show = () => openMenu({ anchor, items: overlayItems(choices(), t, async (tableId, on) => { await toggle(tableId, on); show(); }, feeds), label: t('agenda.addTable'), id: 'app-overlay-menu', align });
  return show();
}
