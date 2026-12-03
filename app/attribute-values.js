// Les valeurs d'un Tag dans « Nouvel attribut » (retour d'Antoine du 03/12 : « on dirait qu'un seul tag ») : une pastille par valeur, avec sa croix, et un champ « Ajouter une
// valeur » ; Entrée ou une virgule pose la valeur tapée, Retour arrière sur un champ vide retire la dernière. Le texte rendu reste la liste séparée par des virgules que lit
// attribute-actions.js (parseValues).
import { h } from '../kit/js/dom.js';
import { parseValues } from './grist/attribute-actions.js';

// onChange(texte) à chaque changement ; onEnter() : Entrée sur un champ vide (créer la colonne). Rend { element, input, set(texte), text() }.
export function createValuesEditor({ t, onChange, onEnter }) {
  let values = [];
  const chips = h('span', { class: 'attr-values-chips' });
  const input = h('input', { type: 'text', id: 'attr-values', class: 'attr-values-input' });
  const element = h('span', { class: 'attr-input attr-values', on: { click: event => { if (event.target === element || event.target === chips) input.focus(); } } }, chips, input);
  const text = () => values.join(', ');
  const draw = () => {
    chips.replaceChildren(...values.map(value => h('span', { class: 'attr-value', dataset: { value } }, value,
      h('button', { type: 'button', class: 'attr-value-remove', 'aria-label': t('attr.valueRemove', { value }), title: t('attr.valueRemove', { value }), on: { click: () => remove(value) } }, '×'))));
    input.placeholder = t(values.length ? 'attr.valueMore' : 'attr.valueFirst');
  };
  const changed = () => { draw(); onChange(text()); };
  function remove(value) { values = values.filter(v => v !== value); changed(); input.focus(); }
  // Ce qui est tapé (une ou plusieurs valeurs séparées par des virgules) rejoint la liste ; un doublon ne s'ajoute pas.
  function commit() {
    const typed = parseValues(input.value).filter(value => !values.includes(value));
    input.value = '';
    if (typed.length) { values = [...values, ...typed]; changed(); }
  }
  input.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (event.key === 'Enter') { event.preventDefault(); if (input.value.trim()) commit(); else onEnter(); }
    if (event.key === 'Backspace' && !input.value && values.length) { event.preventDefault(); remove(values.at(-1)); }
  });
  input.addEventListener('input', () => { if (/[,\n]/.test(input.value)) commit(); else onChange([...values, ...parseValues(input.value)].join(', ')); });
  input.addEventListener('blur', commit);
  return { element, input, set(next) { values = parseValues(next); input.value = ''; draw(); }, text };
}
