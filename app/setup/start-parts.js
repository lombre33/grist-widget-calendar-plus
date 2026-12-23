// Les morceaux du démarrage d'un calendrier, en DOM (start-window.js les assemble) : les deux étapes en tête, la liste des tables, les gestes pour partir de zéro, une colonne à choisir
// par champ, l'aperçu des premières lignes. Sans état : la fenêtre les redessine à chaque geste.
import { h } from '../../kit/js/dom.js';
import { icon } from '../bar/bar.js';
import { columnOptions } from './start-model.js';

const TYPE_WORDS = ['Text', 'Numeric', 'Int', 'Bool', 'Date', 'DateTime', 'Choice', 'ChoiceList', 'Ref', 'RefList', 'Attachments', 'Any'];

// Les deux étapes : celle d'en ce moment est marquée (`aria-current`), celle d'avant est cochée.
export function stepsBlock(t, step) {
  const items = ['table', 'columns'].map((name, at) => h('li', { class: `start-step${at === step ? ' is-current' : at < step ? ' is-done' : ''}`, 'aria-current': at === step ? 'step' : undefined },
    h('span', { class: 'start-step-n', 'aria-hidden': 'true' }, at < step ? icon('check') : String(at + 1)), t(`start.step.${name}`)));
  return h('ol', { class: 'start-steps', 'aria-label': t('start.stepsLabel', { n: step + 1 }) }, ...items);
}

// La liste des tables, un seul choix à la fois (boutons radio, flèches au clavier). Une table qui ne peut pas être lue reste là, grisée : son clic dit pourquoi (`onRefused`).
export function tableList({ t, choices, chosen, onPick, onRefused }) {
  const why = choice => t(choice.reason === 'start.table.noDate' ? 'start.table.whyDate' : 'start.table.whyText', { table: choice.id });
  // Une seule ligne reçoit Tab : celle qui est choisie, sinon la première qui peut l'être.
  const stop = chosen ?? (choices.find(choice => !choice.reason) ?? choices[0])?.id ?? null;
  const rows = choices.map(choice => {
    const off = Boolean(choice.reason);
    const on = choice.id === chosen;
    return h('button', { type: 'button', class: 'start-table', role: 'radio', 'aria-checked': String(on), 'aria-disabled': off ? 'true' : undefined, tabindex: choice.id === stop ? '0' : '-1',
      dataset: { table: choice.id }, title: off ? why(choice) : '', on: { click: () => (off ? onRefused(why(choice), choice.id) : onPick(choice.id)) } },
    h('span', { class: 'start-table-name' }, choice.id),
    choice.isView ? h('span', { class: 'setup-badge' }, t('start.table.view')) : null,
    h('small', { class: 'start-table-hint' }, t(off ? choice.reason : 'start.table.ok')));
  });
  const group = h('div', { class: 'start-tables', role: 'radiogroup', 'aria-label': t('start.table.list') }, ...rows);
  // Les flèches passent d'une table à l'autre et la choisissent, comme les modèles de « Nouvel agenda » ; sur une table grisée, elles disent sa raison (et le geste qui la répare).
  group.addEventListener('keydown', event => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const at = rows.indexOf(event.target.closest('.start-table'));
    const to = (at + step + rows.length) % rows.length;
    if (!choices[to].reason) { onPick(choices[to].id, { focus: true }); return; }
    rows[to].focus();
    onRefused(why(choices[to]), choices[to].id);
  });
  return group;
}

// Un geste pour partir de zéro : un bouton, grisé avec sa raison (infobulle, et sous lui au clic) quand il ne peut pas agir.
export function startButton({ id, label, tip, reason, iconName, onRun, onRefused }) {
  return h('button', { type: 'button', class: 'gf-btn gf-btn-lg app-btn start-go', id, 'aria-disabled': reason ? 'true' : 'false', title: reason ?? tip, on: { click: () => (reason ? onRefused(reason) : onRun()) } },
    iconName ? icon(iconName) : null, label);
}

const typeWord = (t, type) => (TYPE_WORDS.includes(type) ? t(`attr.type.${type}`) : type);
const reasonWord = (t, option) => (option.reason?.startsWith('used.') ? t('col.reason.used', { role: t(`col.role.${option.reason.slice(5)}`) }) : typeWord(t, option.type));

// Le choix de la colonne d'un champ : une liste (une table peut avoir bien des colonnes), celles qui conviennent d'abord, puis celles qui ne conviennent pas, grisées avec leur raison ;
// « Choisir une colonne… » pour un champ requis, « Aucune » pour un champ facultatif.
export function columnSelect({ t, role, columns, mapping, required, onChange }) {
  const chosen = mapping[role] ?? '';
  const options = columnOptions(role, columns, mapping);
  const fit = options.filter(option => !option.disabled);
  const rest = options.filter(option => option.disabled);
  const empty = h('option', { value: '', disabled: required ? true : undefined, selected: chosen === '' ? true : undefined }, t(required ? 'start.cols.choose' : 'start.cols.none'));
  const make = (option, off) => h('option', { value: option.value, disabled: off ? true : undefined, selected: option.value === chosen ? true : undefined }, off ? `${option.label} · ${reasonWord(t, option)}` : option.label);
  const select = h('select', { id: `start-col-${role}`, class: 'attr-input start-select', dataset: { role }, 'aria-label': t(`col.role.${role}`) },
    empty, fit.length ? h('optgroup', { label: t('start.cols.fit') }, ...fit.map(option => make(option, false))) : null, rest.length ? h('optgroup', { label: t('start.cols.nofit') }, ...rest.map(option => make(option, true))) : null);
  select.value = chosen;
  select.addEventListener('change', () => onChange(select.value || null));
  return select;
}

// Une ligne de champ : son nom, « requis » ou « proposée », la colonne à choisir, et dessous ce qu'il fait (ou pourquoi il faut choisir : plusieurs colonnes conviennent, la colonne
// d'avant n'existe plus). `invalid` : le champ qu'un clic sur le bouton du bas vient de refuser.
export function fieldRow({ t, role, columns, mapping, required, suggested, ambiguous, lost, invalid, onChange }) {
  const select = columnSelect({ t, role, columns, mapping, required, onChange });
  if (invalid) select.setAttribute('aria-invalid', 'true');
  const why = lost ? t('start.cols.lost', { column: lost }) : ambiguous && !mapping[role] ? t('start.cols.ambiguous') : t(`start.cols.help.${role}`);
  const warn = Boolean(lost) || (ambiguous && !mapping[role]);
  return h('div', { class: `start-field${invalid ? ' is-invalid' : ''}`, dataset: { role } },
    h('label', { class: 'start-field-label', for: select.id }, t(`col.role.${role}`), required ? h('span', { class: 'setup-badge' }, t('setup.required')) : null),
    h('div', { class: 'start-field-control' }, select, suggested ? h('span', { class: 'setup-badge is-new start-suggested' }, t('start.cols.proposed')) : null),
    h('small', { class: `start-field-help${warn ? ' is-warn' : ''}` }, why));
}

// L'aperçu des premières lignes avec le Titre et le Début choisis. `preview` : startPreview (start-model.js), ou null tant que les lignes se lisent ; `ready` : les deux champs requis sont choisis.
export function previewBlock({ t, preview, ready }) {
  const body = [];
  if (!ready) body.push(h('p', { class: 'attr-note start-pv-note' }, t('start.pv.pick')));
  else if (!preview) body.push(h('p', { class: 'attr-note start-pv-note' }, t('start.pv.loading')));
  else if (!preview.total) body.push(h('p', { class: 'attr-note start-pv-note' }, t('start.pv.empty')));
  else if (!preview.dated) body.push(h('p', { class: 'attr-note start-pv-note is-warn' }, t('start.pv.noDated')));
  else {
    body.push(h('ul', { class: 'start-pv-list' }, ...preview.sample.map(row => h('li', { class: 'start-pv-row' }, h('span', { class: 'start-pv-title' }, row.title || t('card.untitled')), h('span', { class: 'start-pv-when' }, row.when)))));
    body.push(h('p', { class: 'attr-note start-pv-note' }, t('start.pv.count', { dated: preview.dated, total: preview.total }), preview.dated < preview.total ? ` ${t('start.pv.undated', { n: preview.total - preview.dated })}` : ''));
  }
  return h('aside', { class: 'start-preview', 'aria-label': t('start.pv.heading') }, h('h4', { class: 'start-pv-heading' }, t('start.pv.heading')), ...body);
}
