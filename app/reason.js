// La raison d'un geste grisé, dite sous lui au clic (charte : grisé jamais masqué, raison en infobulle et après un clic) : un paragraphe role="status", caché tant qu'il est vide.
// Une seule fabrique pour la roue et ses menus, le volet, la fiche et la bulle de création.
import { h } from '../kit/js/dom.js';

export function reasonLine(className) {
  const element = h('p', { class: className, role: 'status' });
  element.hidden = true;
  const show = text => { element.textContent = text ?? ''; element.hidden = !text; };
  return { element, show };
}
