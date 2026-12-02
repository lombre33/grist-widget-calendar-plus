// « Superposer une table » (roue) : un second menu, une case par table du document. Cochée, la table se montre par-dessus celle qu'on lit, d'une seule couleur et en lecture
// seule ; grisée avec sa raison quand elle ne peut pas (la table lue, sans Titre ou Début reconnus, trois déjà superposées). Chaque case est un geste d'Annuler et Rétablir.
// host : { choices() → [{ tableId, on, problem }], toggle(tableId, on) → promesse }.
import { openMenu } from './menu.js';

export function overlayItems(choices, t, toggle) {
  if (!choices.length) return [{ note: t('overlay.none') }];
  return choices.map(({ tableId, on, problem }) => ({
    check: { id: `overlay-${tableId}`, label: tableId, sub: on ? t('overlay.onSub') : '', on, disabled: Boolean(problem), reason: problem ? t(problem) : '', onPick: () => toggle(tableId, !on) },
  }));
}

export function openOverlayMenu({ anchor, t, choices, toggle }) {
  const show = () => openMenu({ anchor, items: overlayItems(choices(), t, async (tableId, on) => { await toggle(tableId, on); show(); }), label: t('menu.overlay'), id: 'app-overlay-menu', align: 'end' });
  return show();
}
