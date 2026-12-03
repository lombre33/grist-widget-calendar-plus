// L'encadré et le pied de la fiche d'un événement (maquette D, choix du porteur du 03/12/2026) : l'encadré tient les attributs dans l'ordre de « Colonnes et attributs », l'intitulé
// à gauche, la valeur à droite ; un Tag s'y remplit (un clic sur sa valeur montre ses choix en pastilles). Le pied réunit les boutons : une Action par bouton (retour du 03/12 :
// « les boutons type actions doivent être en bas, même niveau que S'inscrire et Modifier »), les liens de l'événement, puis « Modifier ». Grisé avec sa raison, jamais masqué.
import { h } from '../../kit/js/dom.js';
import { icon } from '../bar/bar.js';

// Une valeur de Tag en pastille, de la couleur de son choix dans Grist quand il en a une.
function tagChip(choice) {
  const chip = h('span', { class: 'app-panel-chip' }, choice.value);
  if (choice.fill) chip.style.setProperty('--tag-fill', choice.fill);
  if (choice.text) chip.style.setProperty('--tag-ink', choice.text);
  return chip;
}

// Un Tag de l'encadré : ses valeurs en pastilles (ou « à remplir ») ; un clic montre tous ses choix, un clic sur un choix le pose ou le retire.
// tag : { disabled, reason, set(colId, valeur) → promesse, latest() → les Tags relus après l'écriture }.
function tagRow(item, { t, tag, showReason }) {
  const shown = h('span', { class: 'app-panel-values' });
  const editor = h('span', { class: 'app-chips app-panel-editor', role: 'group', 'aria-label': item.label });
  const toggle = h('button', { type: 'button', class: 'app-panel-value', 'aria-expanded': 'false', dataset: { edit: item.colId } }, shown);
  const draw = current => {
    const on = current.choices.filter(choice => choice.on);
    shown.replaceChildren(...(on.length ? on.map(tagChip) : [h('span', { class: 'app-panel-empty' }, t('fold.empty'))]));
    editor.replaceChildren(...current.choices.map(choice => h('button', {
      type: 'button', class: 'app-chip app-tag', 'aria-pressed': String(choice.on), 'aria-disabled': tag.disabled ? 'true' : 'false', dataset: { tag: choice.value },
      title: tag.disabled ? tag.reason : t(choice.on ? 'tag.remove' : 'tag.add', { value: choice.value }), on: { click: () => pick(choice.value) },
    }, choice.value)));
  };
  async function pick(value) {
    if (tag.disabled) { showReason(tag.reason); return; }
    await tag.set(item.colId, value);
    draw(tag.latest()?.find(other => other.colId === item.colId) ?? item);
  }
  const open = yes => { toggle.setAttribute('aria-expanded', String(yes)); editor.hidden = !yes; shown.hidden = yes; };
  toggle.addEventListener('click', () => open(true));
  draw(item);
  open(false);
  return h('div', { class: 'app-panel-row app-bubble-tag', dataset: { col: item.colId } }, h('span', { class: 'app-panel-label' }, item.label), h('span', { class: 'app-panel-cell' }, toggle, editor));
}

function valueRow(item) {
  return h('div', { class: 'app-panel-row', dataset: { col: item.id, kind: item.kind } }, h('span', { class: 'app-panel-label' }, item.label),
    h('span', { class: 'app-panel-text' }, item.value));
}

// items : details.items (details.js) ; tag : comme ci-dessus, ou null (le Tag se lit sans se remplir).
export function panelBlock(items, { t, tag, showReason }) {
  if (!items?.length) return null;
  const readOnly = { disabled: true, reason: '', set: async () => {}, latest: () => null };
  return h('div', { class: 'app-bubble-panel' }, ...items.map(item => (item.type === 'tag' ? tagRow(item, { t, tag: tag ?? readOnly, showReason }) : valueRow(item))));
}

const total = item => item.choices.reduce((sum, choice) => sum + choice.count, 0);

// Un choix d'Action en pastille : enfoncé si c'est le mien, avec le nombre de personnes qui l'ont choisi.
function choiceChip(item, choice, { t, answer, pick }) {
  return h('button', {
    type: 'button', class: 'app-chip app-answer', 'aria-pressed': String(choice.mine), 'aria-disabled': answer.disabled ? 'true' : 'false', dataset: { answer: choice.value },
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
    type: 'button', class: 'app-foot-action', 'aria-pressed': String(Boolean(item.mine)), 'aria-disabled': answer.disabled && single ? 'true' : 'false', title,
    dataset: { action: item.colId, ...(single ? { answer: item.choices[0].value } : {}) },
    ...(single ? {} : { 'aria-haspopup': 'true', 'aria-expanded': 'false' }),
    on: { click: () => (single ? (answer.disabled ? showReason(answer.reason) : pick(item, item.choices[0].value)) : openChoices(item)) },
  }, item.mine ? icon('check') : null, single ? item.choices[0].value : item.label, count ? h('span', { class: 'app-answer-count' }, String(count)) : null, single ? null : icon('down'));
}

// Le pied de la fiche. answers : details.answers ; answer : { disabled, reason, respond(colId, valeur), latest() }, ou null ; links : details.links ;
// showInGrist : { disabled, reason, run }, ou null (masqué par le profil d'interface) ; close : fermer la fiche.
export function footBlock({ answers = [], links = [], answer = null, showInGrist = null, t, showReason, close }) {
  const list = answer ? answers ?? [] : [];
  if (!list.length && !links?.length && !showInGrist) return null;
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
    buttons.replaceChildren(...actions, ...(links ?? []).map(link => h('a', { class: 'app-foot-link', href: link.href, target: '_blank', rel: 'noopener noreferrer', dataset: { link: link.id } }, link.label, icon('link'))),
      showInGrist ? editButton(showInGrist, { t, showReason, close }) : null);
  }
  draw(list);
  return h('div', { class: 'app-bubble-foot' }, choices, buttons);
}

// « Modifier » : sélectionne la ligne dans Grist, où elle se modifie ; grisé hors de Grist.
function editButton(showInGrist, { t, showReason, close }) {
  return h('button', {
    type: 'button', class: 'app-foot-edit', dataset: { tool: 'table' }, 'aria-disabled': showInGrist.disabled ? 'true' : 'false', title: showInGrist.disabled ? showInGrist.reason : t('card.showInGrist'),
    on: { click: () => (showInGrist.disabled ? showReason(showInGrist.reason) : (showInGrist.run(), close())) },
  }, t('card.edit'));
}
