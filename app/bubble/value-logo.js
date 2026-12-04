// Le logo d'une valeur (point 6 d'Antoine, 04/12/2026 : « les attributs qui peuvent être ou avoir un logo rattaché à eux ») : une petite image devant son texte, dans les pastilles
// et la liste des choix de la fiche. L'image vient de Grist (attachment-images.js, en `data:`) ; tant qu'elle n'est pas lue, ou si elle ne se lit pas, rien ne s'affiche.
import { h } from '../../kit/js/dom.js';

// choice : { logo?: numéro de pièce jointe } ; image(id) → Promise<`data:` | null>, ou null (la démonstration). Décorative : le texte de la valeur la suit.
export function valueLogo(choice, image) {
  if (!Number.isInteger(choice?.logo) || typeof image !== 'function') return null;
  const img = h('img', { class: 'app-value-logo', alt: '', hidden: true });
  image(choice.logo).then(src => { if (src) { img.src = src; img.hidden = false; } else img.remove(); }, () => img.remove());
  return img;
}
