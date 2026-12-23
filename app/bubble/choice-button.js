// Une liste de choix repliée (audit de l'interface du 23/12/2026 : dans la bulle de création, chaque attribut « en liste » prenait 190 px et la bulle montrait trois champs sur dix) :
// un champ qui dit ce qui est choisi ; un clic, Entrée ou la flèche du bas l'ouvre sur sa liste avec recherche (choice-list.js). Un choix unique pris, elle se replie ; un choix
// multiple la laisse ouverte. Échap la replie sans fermer la bulle. Une seule ouverte à la fois : `group` réunit celles d'une même bulle.
import { h } from '../../kit/js/dom.js';
import { icon } from '../bar/bar.js';
import { choiceList } from './choice-list.js';

export const chosenText = (choices, joiner = ', ') => choices.filter(choice => choice.on).map(choice => choice.label ?? choice.value).join(joiner);

// states() : les choix du moment, comme choiceList ({ value, label, on, fill, text }) ; toggle(valeur) : la poser ou la retirer ; multi ; group : un Set partagé.
export function choiceButton({ label, states, toggle, multi, t, group = new Set() }) {
  const text = h('span', { class: 'app-choice-value' });
  const button = h('button', { type: 'button', class: 'app-choice-button', 'aria-haspopup': 'listbox', 'aria-expanded': 'false' }, text, icon('down'));
  const list = choiceList({ label, choices: states(), t, onPick: value => { toggle(value); draw(); if (!multi) close({ focus: true }); } });
  const element = h('span', { class: 'app-choice-folded' }, button, list.element);

  function draw() {
    const now = states();
    const shown = chosenText(now);
    text.textContent = shown || t('choices.pick');
    button.classList.toggle('is-empty', !shown);
    button.setAttribute('aria-label', `${label} : ${text.textContent}`);
    button.title = shown;
    list.draw(now);
  }
  function close({ focus = false } = {}) {
    list.element.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    if (focus) button.focus();
  }
  function open() {
    for (const other of group) if (other !== self) other.close();
    list.element.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    list.focus();
    element.scrollIntoView?.({ block: 'nearest' });
  }
  button.addEventListener('click', () => (list.element.hidden ? open() : close()));
  button.addEventListener('keydown', event => { if (event.key === 'ArrowDown' && list.element.hidden) { event.preventDefault(); open(); } });
  // La recherche vide sa saisie au premier Échap (choice-list.js) ; ensuite, la liste se replie et la bulle reste.
  list.element.addEventListener('keydown', event => { if (event.key === 'Escape' && !event.defaultPrevented) { event.preventDefault(); event.stopPropagation(); close({ focus: true }); } });

  const self = { element, close };
  group.add(self);
  list.element.hidden = true;
  draw();
  return self;
}
