// Une partie repliable de la fiche d'un événement (retour d'Antoine du 03/12 : « Reporter » prenait un tiers de la fiche) : une ligne qui dit son nom et ce qu'elle tient déjà
// (le résumé), repliée par défaut ; un clic l'ouvre. L'épingle la garde ouverte sur toutes les fiches. Règle d'Antoine du 03/12 : rien n'est gardé dans le navigateur ; les choix
// des personnes iront dans Grist (demande à GFS en cours, `cal_card_pins`) : en attendant, les épingles vivent le temps de la page.
import { h } from '../../kit/js/dom.js';
import { icon } from '../bar/bar.js';

export const PINS_KEY = 'cal_card_pins';

// Les épingles : { has(clé), toggle(clé) → épinglée ou non, list() }. `initial` : les clés déjà épinglées ; `onChange(liste)` : quand le magasin des préférences dans Grist
// existera, il les y écrira.
export function cardPins({ initial = [], onChange = () => {} } = {}) {
  const pins = new Set(Array.isArray(initial) ? initial.filter(key => typeof key === 'string') : []);
  return {
    has: key => pins.has(key),
    list: () => [...pins],
    toggle(key) {
      if (pins.has(key)) pins.delete(key); else pins.add(key);
      onChange([...pins]);
      return pins.has(key);
    },
  };
}

let folds = 0;

// key : la clé de l'épingle (« postpone », « tag:Niveau ») ; name : l'icône ; label : le nom ; summary : ce que la partie tient déjà (texte, ou '') ; body : ses éléments ;
// pins : cardPins() ; t : les textes. Rend l'élément. Épinglée, elle s'ouvre d'emblée ; désépinglée, elle reste ouverte jusqu'à la fiche suivante.
export function foldSection({ key, name, label, summary = '', body, pins, t, className = '' }) {
  const id = `app-fold-${++folds}`;
  const content = h('div', { class: 'app-fold-body', id, role: 'group', 'aria-label': label }, ...[].concat(body).filter(Boolean));
  const summaryText = h('span', { class: 'app-fold-summary' }, summary);
  const toggle = h('button', { type: 'button', class: 'app-fold-toggle', 'aria-controls': id, dataset: { fold: key } },
    icon(name), h('span', { class: 'app-fold-label' }, label), summaryText, icon('down'));
  const pin = h('button', { type: 'button', class: 'gf-btn gf-btn-sm gf-btn-quiet app-fold-pin', dataset: { pin: key } }, icon('keep'));
  const section = h('div', { class: `app-fold ${className}`.trim() }, h('div', { class: 'app-fold-head' }, toggle, pin), content);
  const show = open => {
    toggle.setAttribute('aria-expanded', String(open));
    content.hidden = !open;
    section.classList.toggle('is-open', open);
  };
  const showPin = pinned => {
    pin.setAttribute('aria-pressed', String(pinned));
    const text = t(pinned ? 'fold.unpin' : 'fold.pin', { name: label });
    pin.setAttribute('aria-label', text);
    pin.title = text;
  };
  toggle.addEventListener('click', () => show(content.hidden));
  pin.addEventListener('click', () => { const pinned = pins.toggle(key); showPin(pinned); if (pinned) show(true); });
  show(pins.has(key));
  showPin(pins.has(key));
  return Object.assign(section, { setSummary: text => { summaryText.textContent = text; } });
}
