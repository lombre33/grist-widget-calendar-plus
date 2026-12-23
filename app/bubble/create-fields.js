// L'encadré des attributs de la bulle de création (fiche D, choix du porteur du 03/12/2026) : les mêmes intitulés, dans le même ordre que l'encadré de la fiche. Un Choix se coche
// d'un clic (un second le retire), un Choix multiple en prend plusieurs, Oui/Non est une pastille, un nombre, un texte ou un jour se tapent. Ce qui ne se tape pas en une ligne
// (Référence, formule…) est grisé, jamais masqué : « Se remplit dans la fiche ». Rien n'est écrit ici : `read()` rend ce qui est rempli, que la bulle passe à l'hôte.
import { h } from '../../kit/js/dom.js';
import { choiceButton } from './choice-button.js';

const readNumber = text => Number(String(text).trim().replace(/\s/g, '').replace(',', '.'));

// Des pastilles de choix : `multi` en garde plusieurs. Le point prend la couleur du choix dans Grist. Réglé en liste (`display`, presentation.js), une
// liste avec recherche, repliée derrière ce qui est choisi (choice-button.js).
function choiceInput(field, { multi, t, initial = [], group }) {
  // Les valeurs déjà posées (« Réserver » : la salle) : seulement celles que la liste propose.
  let picked = initial.filter(value => field.choices.some(choice => choice.value === value));
  const toggle = value => { picked = picked.includes(value) ? picked.filter(v => v !== value) : multi ? [...picked, value] : [value]; };
  const value = () => (multi ? (picked.length ? picked : undefined) : picked[0]);
  if (field.display === 'list') {
    const states = () => field.choices.map(choice => ({ ...choice, on: picked.includes(choice.value) }));
    return { element: choiceButton({ label: field.label, states, toggle, multi, t, group }).element, value };
  }
  const box = h('span', { class: 'app-chips' });
  const draw = () => box.replaceChildren(...field.choices.map(choice => {
    const chip = h('button', { type: 'button', class: 'gf-btn gf-btn-sm app-chip app-create-choice', 'aria-pressed': String(picked.includes(choice.value)), dataset: { choice: choice.value },
      on: { click: () => { toggle(choice.value); draw(); } } },
    choice.text || choice.fill ? h('span', { class: 'app-chip-dot', 'aria-hidden': 'true' }) : null, choice.label ?? choice.value);
    if (choice.text || choice.fill) chip.style.setProperty('--chip-dot', choice.text || choice.fill);
    return chip;
  }));
  draw();
  return { element: box, value };
}

function boolInput(field, { t }) {
  let on = false;
  const chip = h('button', { type: 'button', class: 'gf-btn gf-btn-sm app-chip app-create-choice', 'aria-pressed': 'false', dataset: { choice: 'yes' }, on: { click: () => { on = !on; chip.setAttribute('aria-pressed', String(on)); } } }, t('create.yes'));
  return { element: chip, value: () => (on ? true : undefined) };
}

// Un champ tapé : nombre, texte ou jour. Entrée enregistre, comme dans le titre.
function typedInput(field, { onEnter }) {
  const type = field.kind === 'date' ? 'date' : 'text';
  const input = h('input', { type, class: 'app-create-input', 'aria-label': field.label, autocomplete: 'off', ...(field.kind === 'number' ? { inputmode: 'decimal' } : {}), dataset: { col: field.colId } });
  input.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); onEnter(); } });
  return { element: input, value: () => (input.value.trim() ? input.value.trim() : undefined), input };
}

function inputOf(field, options) {
  const preset = options.preset?.[field.colId];
  if (['choice', 'choices', 'ref', 'refs'].includes(field.kind)) return choiceInput(field, { multi: field.kind === 'choices' || field.kind === 'refs', t: options.t, group: options.group, initial: preset === undefined ? [] : [].concat(preset) });
  if (field.kind === 'bool') return boolInput(field, options);
  if (['number', 'text', 'date'].includes(field.kind)) return typedInput(field, options);
  return { element: h('span', { class: 'app-panel-empty', title: options.t('create.fillInCardTip') }, options.t('create.fillInCard')), value: () => undefined };
}

// fields : info.fields (create-cells.js, creationFields) ; onEnter : enregistrer ; preset : { colId: valeur } déjà posées (« Réserver » pose la salle, consigne 020 de GFS). Rend { element, read() } : read() rend { values } ou { problem, input } (un nombre illisible,
// dit avec son intitulé, et le champ à remettre sous le curseur).
export function createFields(fields, { t, onEnter, preset = {} }) {
  if (!fields?.length) return { element: null, read: () => ({ values: {} }) };
  const group = new Set(); // une seule liste ouverte à la fois
  const inputs = fields.map(field => ({ field, ...inputOf(field, { t, onEnter, preset, group }) }));
  const element = h('div', { class: 'app-bubble-panel app-create-fields' }, ...inputs.map(({ field, element: input }) => h('div', {
    class: `app-panel-row${field.kind === 'locked' ? ' is-locked' : ''}`, dataset: { col: field.colId, kind: field.kind } },
  h('span', { class: 'app-panel-label' }, field.label), h('span', { class: 'app-panel-cell' }, input))));
  function read() {
    const values = {};
    for (const { field, value, input } of inputs) {
      const raw = value();
      if (raw === undefined) continue;
      if (field.kind === 'number' && !Number.isFinite(readNumber(raw))) return { problem: t('create.numberUnreadable', { label: field.label }), input };
      values[field.colId] = field.kind === 'number' ? readNumber(raw) : raw;
    }
    return { values };
  }
  return { element, read };
}
