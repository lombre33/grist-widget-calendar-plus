// L'encadré et le pied de la fiche d'un événement (maquette D, choix du porteur du 03/12/2026) : l'encadré tient les attributs dans l'ordre de « Colonnes et attributs », l'intitulé
// à gauche, la valeur à droite ; un Tag s'y remplit (un clic sur sa valeur montre ses choix en pastilles). Le pied réunit les boutons : une Action par bouton (retour du 03/12 :
// « les boutons type actions doivent être en bas, même niveau que S'inscrire et Modifier »), les liens de l'événement, puis « Modifier ». Grisé avec sa raison, jamais masqué.
import { h } from '../../kit/js/dom.js';
import { icon } from '../bar/bar.js';
import { choiceList } from './choice-list.js';
import { valueLogo } from './value-logo.js';

// Une valeur de Tag en pastille, de la couleur de son choix dans Grist quand il en a une.
function tagChip(choice, image) {
  const chip = h('span', { class: 'app-panel-chip' }, valueLogo(choice, image), choice.label ?? choice.value);
  if (choice.fill) chip.style.setProperty('--tag-fill', choice.fill);
  if (choice.text) chip.style.setProperty('--tag-ink', choice.text);
  return chip;
}

// Un Tag de l'encadré : ses valeurs en pastilles (ou « à remplir ») ; un clic montre tous ses choix, un clic sur un choix le pose ou le retire. Réglé en liste (`display`,
// presentation.js : par défaut au-delà de 5 choix), les choix s'ouvrent en liste avec recherche (choice-list.js).
// tag : { disabled, reason, set(colId, valeur) → promesse, latest() → les Tags relus après l'écriture }.
// image(id) : le logo d'une valeur (value-logo.js), ou null.
function tagRow(item, { t, tag, showReason, image = null }) {
  const shown = h('span', { class: 'app-panel-values' });
  const editor = h('span', { class: 'app-chips app-panel-editor', role: 'group', 'aria-label': item.label });
  const toggle = h('button', { type: 'button', class: 'app-panel-value', 'aria-expanded': 'false', dataset: { edit: item.colId } }, shown);
  const list = item.display === 'list' ? choiceList({ label: item.label, choices: item.choices, t, disabled: tag.disabled, reason: tag.reason, explain: showReason, image, onPick: value => pick(value) }) : null;
  if (list) { editor.classList.add('is-list'); editor.append(list.element); }
  const draw = current => {
    const on = current.choices.filter(choice => choice.on);
    shown.replaceChildren(...(on.length ? on.map(choice => tagChip(choice, image)) : [h('span', { class: 'app-panel-empty' }, t('fold.empty'))]));
    if (list) { list.draw(current.choices); return; }
    editor.replaceChildren(...current.choices.map(choice => h('button', {
      type: 'button', class: 'gf-btn gf-btn-sm app-chip app-tag', 'aria-pressed': String(choice.on), 'aria-disabled': tag.disabled ? 'true' : 'false', dataset: { tag: choice.value },
      title: tag.disabled ? tag.reason : t(choice.on ? 'tag.remove' : 'tag.add', { value: choice.label ?? choice.value }), on: { click: () => pick(choice.value) },
    }, valueLogo(choice, image), choice.label ?? choice.value)));
  };
  async function pick(value) {
    if (tag.disabled) { showReason(tag.reason); return; }
    await tag.set(item.colId, value);
    draw(tag.latest()?.find(other => other.colId === item.colId) ?? item);
  }
  // Ouvert, le focus va aux choix (la recherche, ou le premier choix en boutons) : le bouton qui ouvre se cache, le focus ne doit pas se perdre (Échap ferme ensuite la fiche).
  const open = yes => { toggle.setAttribute('aria-expanded', String(yes)); editor.hidden = !yes; shown.hidden = yes; if (yes) (list ?? { focus: () => editor.querySelector('.app-tag')?.focus() }).focus(); };
  toggle.addEventListener('click', () => open(true));
  draw(item);
  open(false);
  return h('div', { class: 'app-panel-row app-bubble-tag', dataset: { col: item.colId } }, h('span', { class: 'app-panel-label' }, item.label), h('span', { class: 'app-panel-cell' }, toggle, editor));
}

const readNumber = text => Number(String(text).trim().replace(/\s/g, '').replace(',', '.'));

// Une ligne de l'encadré (retour du porteur du 04/12 : « pouvoir changer les valeurs des attributs d'un évènement depuis la carte ») : un clic sur la valeur la rend modifiable.
// Texte, nombre ou jour : un champ, Entrée ou la sortie du champ enregistre, Échap annule ; Oui/Non bascule d'un clic. Une Référence, une formule, une Date et heure se lisent,
// grisées avec leur raison. cell : { disabled, reason, set(colId, valeur) → promesse, latest() → details.items relus }.
function valueRow(item, { t, cell, showReason }) {
  const row = h('div', { class: 'app-panel-row', dataset: { col: item.id, kind: item.kind, edit: item.edit ?? 'locked' } });
  const draw = current => {
    const shown = current.value ? h('span', { class: 'app-panel-text' }, current.value) : h('span', { class: 'app-panel-empty' }, t('fold.empty'));
    if (!current.edit || current.edit === 'locked') {
      row.replaceChildren(h('span', { class: 'app-panel-label' }, current.label), h('span', { class: 'app-panel-cell', title: t('card.editInGrist') }, shown));
      return;
    }
    const value = h('button', { type: 'button', class: 'app-panel-value', 'aria-disabled': cell.disabled ? 'true' : 'false', dataset: { edit: current.colId },
      title: cell.disabled ? cell.reason : t('card.editValue', { label: current.label }), on: { click: () => open(current) } }, shown);
    row.replaceChildren(h('span', { class: 'app-panel-label' }, current.label), h('span', { class: 'app-panel-cell' }, value));
  };
  async function save(current, next) {
    await cell.set(current.colId, next);
    draw(cell.latest()?.find(other => other.colId === current.colId) ?? current);
  }
  function open(current) {
    if (cell.disabled) { showReason(cell.reason); return; }
    if (current.edit === 'bool') { save(current, !current.raw); return; }
    const input = h('input', { type: current.edit === 'date' ? 'date' : 'text', class: 'app-panel-input', value: current.raw ?? '', 'aria-label': current.label, autocomplete: 'off',
      ...(current.edit === 'number' ? { inputmode: 'decimal' } : {}), dataset: { col: current.colId } });
    let done = false;
    const finish = async keep => {
      if (done) return;
      const text = input.value.trim();
      if (keep && current.edit === 'number' && text && !Number.isFinite(readNumber(text))) { showReason(t('create.numberUnreadable', { label: current.label })); input.focus(); return; }
      done = true;
      if (!keep || text === String(current.raw ?? '').trim()) { draw(current); return; }
      await save(current, current.edit === 'number' && text ? readNumber(text) : text);
    };
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter') { event.preventDefault(); finish(true); }
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); finish(false); }
    });
    input.addEventListener('blur', () => finish(true));
    row.lastChild.replaceChildren(input);
    input.focus();
  }
  draw(item);
  return row;
}

// items : details.items (details.js) ; tag et cell : comme ci-dessus, ou null (la fiche se lit sans se modifier).
export function panelBlock(items, { t, tag, cell = null, showReason, image = null }) {
  if (!items?.length) return null;
  const readOnly = { disabled: true, reason: '', set: async () => {}, latest: () => null };
  return h('div', { class: 'app-bubble-panel' }, ...items.map(item => (item.type === 'tag' ? tagRow(item, { t, tag: tag ?? readOnly, showReason, image }) : valueRow(item, { t, cell: cell ?? readOnly, showReason }))));
}

const total = item => item.choices.reduce((sum, choice) => sum + choice.count, 0);

// Un choix d'Action en pastille : enfoncé si c'est le mien, avec le nombre de personnes qui l'ont choisi.
function choiceChip(item, choice, { t, answer, pick }) {
  return h('button', {
    type: 'button', class: 'gf-btn gf-btn-sm app-chip app-answer', 'aria-pressed': String(choice.mine), 'aria-disabled': answer.disabled ? 'true' : 'false', dataset: { answer: choice.value },
    title: answer.disabled ? answer.reason : t(choice.mine ? 'answer.undo' : 'answer.pick', { value: choice.value }), on: { click: () => pick(item, choice.value) },
  }, choice.value, choice.count ? h('span', { class: 'app-answer-count' }, String(choice.count)) : null);
}

// Le bouton d'une Action dans le pied : son nom, en bleu si j'ai répondu, et le nombre de réponses. Une Action à un seul choix répond d'un clic ; sinon le clic montre ses choix
// au-dessus des boutons. Sans droit de répondre, une Action à plusieurs choix s'ouvre encore (ses comptes se lisent), ses choix grisés.
function actionButton(item, { t, answer, pick, openChoices, showReason }) {
  const single = item.choices.length === 1;
  const count = total(item);
  const title = answer.disabled ? answer.reason : single ? t(item.mine ? 'answer.undo' : 'answer.pick', { value: item.choices[0].value }) : item.label;
  return h('button', {
    type: 'button', class: 'gf-btn gf-btn-lg app-foot-action', 'aria-pressed': String(Boolean(item.mine)), 'aria-disabled': answer.disabled && single ? 'true' : 'false', title,
    dataset: { action: item.colId, ...(single ? { answer: item.choices[0].value } : {}) },
    ...(single ? {} : { 'aria-haspopup': 'true', 'aria-expanded': 'false' }),
    on: { click: () => (single ? (answer.disabled ? showReason(answer.reason) : pick(item, item.choices[0].value)) : openChoices(item)) },
  }, item.mine ? icon('check') : null, single ? item.choices[0].value : item.label, count ? h('span', { class: 'app-answer-count' }, String(count)) : null, single ? null : icon('down'));
}

// Le pied de la fiche. answers : details.answers ; answer : { disabled, reason, respond(colId, valeur), latest() }, ou null ; links : details.links.
// « Modifier » n'y est plus (retour du 04/12 : il ne faisait que sélectionner la ligne dans Grist, rien de visible dans GFS) : les valeurs se modifient dans l'encadré.
export function footBlock({ answers = [], links = [], answer = null, t, showReason }) {
  const list = answer ? answers ?? [] : [];
  if (!list.length && !links?.length) return null;
  const choices = h('div', { class: 'app-foot-choices', hidden: true, role: 'group' });
  const buttons = h('div', { class: 'app-foot-buttons' });
  let opened = null;
  let current = list;
  const openChoices = item => {
    opened = opened === item.colId ? null : item.colId;
    draw(current);
  };
  async function pick(item, value) {
    if (answer.disabled) { showReason(answer.reason); return; }
    try { await answer.respond(item.colId, value); } catch (error) { /* l'hôte a dit pourquoi */ }
    draw(answer.latest() ?? current);
  }
  function draw(next) {
    current = next;
    const shown = current.find(item => item.colId === opened && item.choices.length > 1);
    choices.hidden = !shown;
    choices.setAttribute('aria-label', shown?.label ?? '');
    choices.replaceChildren(...(shown ? [h('span', { class: 'app-foot-choices-label' }, shown.label), h('span', { class: 'app-chips' }, ...shown.choices.map(choice => choiceChip(shown, choice, { t, answer, pick })))] : []));
    const actions = current.map(item => actionButton(item, { t, answer, pick, openChoices, showReason }));
    for (const button of actions) if (button.dataset.action === opened && button.hasAttribute('aria-expanded')) button.setAttribute('aria-expanded', 'true');
    buttons.replaceChildren(...actions, ...(links ?? []).map(link => h('a', { class: 'gf-btn gf-btn-lg app-foot-link', href: link.href, target: '_blank', rel: 'noopener noreferrer', dataset: { link: link.id } }, link.label, icon('link'))));
  }
  draw(list);
  return h('div', { class: 'app-bubble-foot' }, choices, buttons);
}
