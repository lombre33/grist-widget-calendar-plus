// L'écran vide d'une fenêtre, dans la forme commune du kit (Components.emptyState : une icône, un titre, une phrase, un bouton) ; l'icône est celle de la barre de l'app.
import { Components } from '../../kit/js/composants.js';
import { icon } from '../bar/bar.js';

// name : le nom de l'icône (css/bar.css) ; action : un bouton déjà fait, ou rien ; className : ce que les essais et les styles retrouvent.
export function emptyScreen({ name, title, text = null, action = null, className = '' }) {
  const element = Components.emptyState({ icon: icon(name), title, text, action });
  if (className) element.classList.add(className);
  return element;
}
