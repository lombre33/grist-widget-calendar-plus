// La fenêtre « Nouvel attribut » (lot A2, maquette v4.1) : une sorte d'attribut (les huit de la maquette ; celles qui ne servent pas encore restent visibles, grisées, avec leur
// raison), son nom, ses valeurs pour un Tag, et la phrase qui dit exactement ce qui sera créé. Rien n'est écrit avant « Créer la colonne » : c'est l'hôte qui crée (onCreate).
import { h } from '../kit/js/dom.js';
import { ModalBase } from '../kit/js/modal-base.js';
import { TEMPLATES, attributeProblem, columnIdFor } from './grist/attribute-actions.js';
import { refusalReason } from './grist/entries.js';

const emptyDraft = () => ({ template: null, name: '', values: '' });

// Une carte de sorte : choisie (aria-pressed), ou grisée avec sa raison en infobulle (et dite sous la grille au clic).
function card(template, chosen, t, onPick) {
  return h('button', {
    type: 'button', class: `attr-card attr-icon-${template.id}`, 'aria-pressed': String(chosen), 'aria-disabled': template.ready ? undefined : 'true',
    title: template.ready ? t(`attr.tpl.${template.id}.desc`) : t(template.reason), dataset: { kind: template.id }, on: { click: () => onPick(template) },
  }, h('span', { class: 'attr-card-icon', 'aria-hidden': 'true' }), t(`attr.tpl.${template.id}`));
}

// La clé du refus à dire : celle de la vérification (attr.error.*) ou celle d'un refus de Grist.
const failureKey = failure => /attr\.error\.\w+/.exec(String(failure?.message ?? ''))?.[0] ?? refusalReason(failure);

// context() : { table, columns } de la table lue ; onCreate(template, draft) -> promesse (refusée : la fenêtre dit pourquoi et reste ouverte).
export function createAttributeWindow({ I18n, context, onCreate }) {
  const t = (key, vars) => I18n.t(key, vars);
  const win = ModalBase.create({ id: 'app-attribute-window', titleId: 'app-attribute-title', size: 'sm' });
  const { cancel, ok } = win.addButtons();
  cancel.addEventListener('click', () => win.hide());
  let draft = emptyDraft();
  let reason = null;
  let busy = false;

  // Ce qui change à la frappe est construit une fois : redessiner pendant la saisie ferait perdre le clavier.
  const summary = h('p', { class: 'attr-note attr-summary' });
  const errorLine = h('p', { class: 'attr-error', role: 'alert' });
  const say = key => { errorLine.textContent = key ? t(key) : ''; errorLine.hidden = !key; };
  const summaryText = () => (draft.template ? t('attr.summary', { name: columnIdFor(draft.name) || '…', type: t(`attr.type.${draft.template.type}`), table: context().table }) : '');
  const typed = (key, field) => () => { draft[key] = field.value; say(null); summary.textContent = summaryText(); };
  const onEnter = event => { if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); create(); } };
  const nameField = h('input', { type: 'text', id: 'attr-name', class: 'attr-input', on: { keydown: onEnter } });
  const valuesField = h('input', { type: 'text', id: 'attr-values', class: 'attr-input', on: { keydown: onEnter } });
  nameField.addEventListener('input', typed('name', nameField));
  valuesField.addEventListener('input', typed('values', valuesField));

  function pick(template) {
    reason = template.ready ? null : t(template.reason);
    if (template.ready) draft = { template, name: t(`attr.tpl.${template.id}.name`), values: template.withValues ? t(`attr.tpl.${template.id}.values`) : '' };
    fill();
    if (template.ready) { nameField.focus(); nameField.select(); } else win.body.querySelector(`[data-kind="${template.id}"]`)?.focus();
  }

  function form() {
    const template = draft.template;
    if (!template) return [h('p', { class: 'attr-note' }, t('attr.pick'))];
    nameField.value = draft.name;
    valuesField.value = draft.values;
    valuesField.placeholder = t('attr.valuesHint');
    summary.textContent = summaryText();
    return [
      h('p', { class: 'attr-desc' }, t(`attr.tpl.${template.id}.desc`)),
      h('label', { class: 'attr-row', for: 'attr-name' }, h('span', null, t('attr.name')), nameField),
      template.withValues ? h('label', { class: 'attr-row', for: 'attr-values' }, h('span', null, t('attr.values')), valuesField) : null,
      summary,
    ];
  }

  function fill() {
    win.title.textContent = t('attr.title');
    cancel.textContent = t('app.cancel');
    ok.textContent = t('attr.create');
    ok.setAttribute('aria-disabled', String(!draft.template || busy));
    ok.title = draft.template ? '' : t('attr.pick');
    const grid = h('div', { class: 'attr-grid', role: 'group', 'aria-label': t('attr.kinds') }, TEMPLATES.map(template => card(template, draft.template?.id === template.id, t, pick)));
    win.body.replaceChildren(...[h('p', { class: 'attr-intro' }, t('attr.intro')), grid, reason ? h('p', { class: 'attr-reason', role: 'status' }, reason) : null, ...form(), errorLine].filter(Boolean));
  }

  async function create() {
    if (busy) return;
    const problem = attributeProblem(draft.template, draft, context().columns);
    if (problem) { say(problem); return; }
    busy = true;
    ok.setAttribute('aria-disabled', 'true');
    try {
      await onCreate(draft.template, { name: draft.name, values: draft.values });
      win.hide();
    } catch (failure) {
      say(failureKey(failure));
    } finally {
      busy = false;
      ok.setAttribute('aria-disabled', String(!draft.template));
    }
  }
  ok.addEventListener('click', create);

  return {
    open() { draft = emptyDraft(); reason = null; say(null); fill(); win.show(); },
    isOpen: () => win.isOpen(),
    retranslate() { if (win.isOpen()) { fill(); say(null); } },
  };
}
