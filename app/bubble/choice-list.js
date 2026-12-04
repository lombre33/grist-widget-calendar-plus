// Les choix d'un attribut en liste avec recherche (retour d'Antoine du 04/12/2026, point 8 : les boutons sont « assez lourds dès que plus de 4/5 ») : un champ « Rechercher »
// au-dessus de la liste des choix, qui ne garde que ceux qui contiennent le texte tapé, sans tenir compte des accents ni des majuscules. Un clic sur un choix le pose ou le retire,
// comme une pastille ; un choix posé est coché. Grisé avec sa raison, jamais masqué. Le mode (boutons ou liste) est réglé dans « Colonnes et attributs » (presentation.js).
import { h } from '../../kit/js/dom.js';
import { icon } from '../bar/bar.js';
import { valueLogo } from './value-logo.js';

const folded = text => String(text ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

// Les choix qui contiennent le texte cherché, dans leur ordre. Pur.
export function matchingChoices(choices, query) {
  const wanted = folded(query);
  return wanted ? choices.filter(choice => folded(choice.label ?? choice.value).includes(wanted)) : choices;
}

// choices : [{ value, label?, on, fill, text }] (`label` : le texte montré quand la valeur est un numéro de ligne, tags.js) ; onPick(valeur) : poser ou retirer ; disabled, reason : grisé avec sa raison (`explain` la dit au clic). Rend { element, draw(choices), focus() }.
// image(id) : le logo d'une valeur qui en a un (value-logo.js), ou null.
export function choiceList({ label, choices, onPick, t, disabled = false, reason = null, explain = () => {}, image = null }) {
  let current = choices;
  const search = h('input', { type: 'search', class: 'app-choice-search', placeholder: t('choices.search'), 'aria-label': t('choices.searchLabel', { label }), autocomplete: 'off' });
  const list = h('div', { class: 'app-choice-options', role: 'listbox', 'aria-label': label, 'aria-multiselectable': 'true' });
  const options = () => [...list.querySelectorAll('.app-choice-option')];
  const pick = value => (disabled ? explain(reason) : onPick(value));
  function draw(next = current) {
    current = next;
    const shown = matchingChoices(current, search.value);
    list.replaceChildren(...(shown.length ? shown.map(choice => {
      const option = h('button', { type: 'button', class: 'app-choice-option', role: 'option', 'aria-selected': String(Boolean(choice.on)), 'aria-disabled': disabled ? 'true' : 'false',
        title: disabled ? reason : t(choice.on ? 'tag.remove' : 'tag.add', { value: choice.label ?? choice.value }), dataset: { choice: choice.value }, on: { click: () => pick(choice.value) } },
      h('span', { class: 'app-choice-check', 'aria-hidden': 'true' }, choice.on ? icon('check') : null),
      choice.text || choice.fill ? h('span', { class: 'app-chip-dot', 'aria-hidden': 'true' }) : null, valueLogo(choice, image), h('span', { class: 'app-choice-text' }, choice.label ?? choice.value));
      if (choice.text || choice.fill) option.style.setProperty('--chip-dot', choice.text || choice.fill);
      return option;
    }) : [h('span', { class: 'app-choice-none' }, t('choices.none'))]));
  }
  search.addEventListener('input', () => draw());
  // Flèche du bas : le premier choix ; Entrée avec un seul choix trouvé le pose ; Échap vide la recherche avant de fermer quoi que ce soit.
  search.addEventListener('keydown', event => {
    const found = options();
    if (event.key === 'ArrowDown' && found.length) { event.preventDefault(); found[0].focus(); }
    if (event.key === 'Enter') { event.preventDefault(); if (found.length === 1) found[0].click(); }
    if (event.key === 'Escape' && search.value) { event.preventDefault(); event.stopPropagation(); search.value = ''; draw(); }
  });
  list.addEventListener('keydown', event => {
    const found = options();
    const at = found.indexOf(document.activeElement);
    if (at < 0 || !['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'ArrowUp' && at === 0) { search.focus(); return; }
    found[Math.min(found.length - 1, Math.max(0, at + (event.key === 'ArrowDown' ? 1 : -1)))].focus();
  });
  draw();
  return { element: h('div', { class: 'app-choice-list', dataset: { display: 'list' } }, search, list), draw, focus: () => search.focus() };
}
