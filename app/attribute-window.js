// La fenêtre « Nouvel attribut » (lot A2, maquette v4.1) : une sorte d'attribut (les huit de la maquette ; celles qui ne servent pas encore restent visibles, grisées, avec leur
// raison), son nom, ses valeurs pour un Tag, l'annuaire pour une Personne, et la phrase qui dit exactement ce qui sera créé. Rien n'est écrit avant « Créer la colonne » : c'est
// l'hôte qui crée (onCreate). « Personne » (consigne 004 de GFS) et « Lieu » (consigne 017) demandent à GFS ses annuaires et ses tables de lieux à chaque ouverture : la liste peut
// changer d'une ouverture à l'autre.
import { h } from '../kit/js/dom.js';
import { ModalBase } from '../kit/js/modal-base.js';
import { TEMPLATES, attributeProblem, badgeOf, columnIdFor, directoryRefusal, parseValues, placesRefusal } from './grist/attribute-actions.js';
import { refusalReason } from './grist/entries.js';
import { MACROS_TABLE } from './grist/macros.js';
import { createValuesEditor } from './attribute-values.js';

const emptyDraft = () => ({ template: null, name: '', values: '', directory: null });

// Une carte de sorte : choisie (aria-pressed), ou grisée avec sa raison en infobulle (et dite sous la grille au clic). `reason` : la clé de la raison, ou null (prête).
function card(template, chosen, t, reason, onPick) {
  return h('button', {
    type: 'button', class: `attr-card attr-icon-${template.id}`, 'aria-pressed': String(chosen), 'aria-disabled': reason ? 'true' : undefined,
    title: reason ? t(reason) : t(`attr.tpl.${template.id}.desc`), dataset: { kind: template.id }, on: { click: () => onPick(template) },
  }, h('span', { class: 'attr-card-top' }, h('span', { class: 'attr-card-icon', 'aria-hidden': 'true' }), reason ? h('span', { class: 'attr-card-badge' }, t(badgeOf(reason))) : null),
  t(`attr.tpl.${template.id}`));
}

// La clé du refus à dire : celle de la vérification (attr.error.*) ou celle d'un refus de Grist.
const failureKey = failure => /attr\.error\.\w+/.exec(String(failure?.message ?? ''))?.[0] ?? refusalReason(failure);

// Pourquoi une sorte est grisée (une clé de texte), ou null. Personne et Lieu attendent la réponse de GFS (`lists` : { people, places }, celle de `directories()` et de `places()`).
// Un Macro-événement attend une table Calendrier_Macros qui soit la nôtre, ou aucune (`macros`, macros.js).
function reasonOf(template, lists, responses = null, macros = null) {
  if (template.macro) return macros?.refusal ?? null;
  if (!template.directory) return template.ready ? null : template.reason;
  const dirs = lists[template.directory];
  return dirs.status === 'ready' ? null : dirs.reason ?? (template.directory === 'places' ? 'attr.reason.placesWait' : 'attr.reason.directoryWait');
}

// La phrase qui dit exactement ce qui sera créé.
function summaryOf(t, { template, name: typed, directory, values = '' }, table, responses = null, macros = null) {
  if (!template) return '';
  const name = columnIdFor(typed) || '…';
  if (template.macro) return t(macros?.exists ? 'attr.summaryMacroMore' : 'attr.summaryMacro', { name, table, macros: MACROS_TABLE });
  // Une Action : une colonne par choix dans la table lue (responses.js).
  if (template.responses) return t('attr.summaryResponses', { name, table, columns: (parseValues(values).length ? parseValues(values).map(v => `${String(typed ?? '').trim() || '…'} · ${v}`) : ['…']).join(', ') });
  if (template.directory) return t(template.directory === 'places' ? 'attr.summaryPlace' : 'attr.summaryPerson', { name, table, target: directory?.table ?? '…', shown: directory?.column ?? '…' });
  return t('attr.summary', { name, type: t(`attr.type.${template.widget ?? template.type}`), table });
}

// L'annuaire d'une Personne, la table des lieux d'un Lieu (`word` : la clé du mot de la ligne) : dit quand il n'y en a qu'un, choisi dans la liste quand GFS en dit plusieurs
// (onPick(table)).
function directoryRow(t, list, chosen, onPick, word = 'attr.directory') {
  if (list.length < 2) return h('p', { class: 'attr-row attr-directory' }, h('span', null, t(word)), h('span', { class: 'attr-directory-name' }, chosen?.name ?? ''));
  const select = h('select', { id: 'attr-directory', class: 'attr-input', on: { change: () => onPick(list[Number(select.value)] ?? null) } },
    list.map((entry, index) => h('option', { value: String(index) }, entry.name)));
  select.value = String(Math.max(0, list.indexOf(chosen)));
  return h('label', { class: 'attr-row', for: 'attr-directory' }, h('span', null, t(word)), select);
}

// Les champs d'une sorte choisie, construits une fois : redessiner pendant la saisie ferait perdre le clavier. onEdit(clé, valeur) à la frappe, onEnter() à Entrée.
function createFields({ t, onEdit, onEnter }) {
  const enter = event => { if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); onEnter(); } };
  const field = (id, key) => {
    const input = h('input', { type: 'text', id, class: 'attr-input', on: { keydown: enter } });
    input.addEventListener('input', () => onEdit(key, input.value));
    return input;
  };
  // Les valeurs : une pastille chacune (attribute-values.js), pour qu'on voie qu'un Tag en a plusieurs.
  const values = createValuesEditor({ t, onChange: text => onEdit('values', text), onEnter });
  return { name: field('attr-name', 'name'), values, summary: h('p', { class: 'attr-note attr-summary' }) };
}

// Ce qui suit la grille. Avant le choix, ce qu'est un attribut ; après, la phrase de ce qui sera créé le redit. La grille reste en haut, à sa place (maquette v4.1) : elle ne
// bouge pas sous la souris. Après le choix : la description, le nom, les valeurs d'un Tag, l'annuaire d'une Personne, la phrase.
function formRows({ t, draft, fields, lists, summary, onDirectory }) {
  const template = draft.template;
  if (!template) return [h('p', { class: 'attr-intro' }, t('attr.intro')), h('p', { class: 'attr-note' }, t('attr.pick'))];
  fields.name.value = draft.name;
  fields.values.set(draft.values);
  fields.summary.textContent = summary;
  return [
    h('p', { class: 'attr-desc' }, t(`attr.tpl.${template.id}.desc`)),
    h('label', { class: 'attr-row', for: 'attr-name' }, h('span', null, t('attr.name')), fields.name),
    template.withValues ? h('label', { class: 'attr-row attr-row-values', for: 'attr-values' }, h('span', null, t('attr.values')), fields.values.element) : null,
    template.withValues ? h('p', { class: 'attr-note attr-values-hint' }, t('attr.valuesHint')) : null,
    template.directory ? directoryRow(t, lists[template.directory].list, draft.directory, onDirectory, template.directory === 'places' ? 'attr.placesTable' : 'attr.directory') : null,
    fields.summary,
  ];
}

// Les annuaires ou les tables de lieux de GFS, d'une ouverture : { status: 'wait' | 'ready' | 'off', list, reason }. `none` : la raison d'une liste vide ; `refusal(erreur)`.
async function readList(ask, none, refusal) {
  try {
    const list = await ask();
    return list.length ? { status: 'ready', list } : { status: 'off', list: [], reason: none };
  } catch (error) {
    return { status: 'off', list: [], reason: refusal(error) };
  }
}

const WAITING = Object.freeze({ status: 'wait', list: [] });

// context() : { table, columns, macros } de la table lue (macros : macrosInfo ; une Action ajoute ses colonnes à la table lue, responses.js) ; onCreate(template, draft) -> promesse (refusée : la fenêtre dit pourquoi et reste ouverte) ; directories() -> promesse des
// annuaires que la fenêtre propose ([{ name, table, column, ref }], attribute-actions.js), refusée avec l'erreur de GFS ; places() → promesse des tables de lieux (placeChoices).
export function createAttributeWindow({ I18n, context, onCreate, directories = async () => { throw new Error('GFS absent'); }, places = async () => { throw new Error('GFS absent'); } }) {
  const t = (key, vars) => I18n.t(key, vars);
  const win = ModalBase.create({ id: 'app-attribute-window', titleId: 'app-attribute-title', size: 'sm' });
  const { cancel, ok } = win.addButtons();
  cancel.addEventListener('click', () => win.hide());
  let draft = emptyDraft();
  let reason = null;
  let busy = false;
  let lists = { people: WAITING, places: WAITING };
  let opening = 0;

  const errorLine = h('p', { class: 'attr-error', role: 'alert' });
  const say = key => { errorLine.textContent = key ? t(key) : ''; errorLine.hidden = !key; };
  // Où va l'attribut : la phrase de l'hôte (attribute-host.js : un agenda ne nomme pas sa table), sinon « la table <nom> ».
  const summary = () => summaryOf(t, draft, context().where ?? t('attr.whereTable', { table: context().table }), context().responses, context().macros);
  const edited = () => { say(null); fields.summary.textContent = summary(); };
  const fields = createFields({ t, onEdit: (key, value) => { draft[key] = value; edited(); }, onEnter: () => create() });

  function pick(template) {
    const refused = reasonOf(template, lists, context().responses, context().macros);
    reason = refused ? t(refused) : null;
    if (!refused) {
      draft = { template, name: t(`attr.tpl.${template.id}.name`), values: template.withValues ? t(`attr.tpl.${template.id}.values`) : '', directory: template.directory ? lists[template.directory].list[0] : null };
    }
    fill();
    if (!refused) { fields.name.focus(); fields.name.select(); } else win.body.querySelector(`[data-kind="${template.id}"]`)?.focus();
  }

  function fill() {
    const active = win.body.contains(document.activeElement) ? document.activeElement : null;
    win.title.textContent = t('attr.title');
    cancel.textContent = t('app.cancel');
    ok.textContent = t('attr.create');
    ok.setAttribute('aria-disabled', String(!draft.template || busy));
    ok.title = draft.template ? '' : t('attr.pick');
    const grid = h('div', { class: 'attr-grid', role: 'group', 'aria-label': t('attr.kinds') },
      TEMPLATES.map(template => card(template, draft.template?.id === template.id, t, reasonOf(template, lists, context().responses, context().macros), pick)));
    const rows = formRows({ t, draft, fields, lists, summary: summary(), onDirectory: chosen => { draft.directory = chosen; edited(); } });
    win.body.replaceChildren(...[grid, reason ? h('p', { class: 'attr-reason', role: 'status' }, reason) : null, ...rows, errorLine].filter(Boolean));
    // Redessiner (les annuaires arrivent, la langue change) garde le clavier où il était.
    const kind = active?.dataset?.kind;
    if (active?.isConnected) active.focus(); else if (kind) win.body.querySelector(`[data-kind="${kind}"]`)?.focus();
  }

  async function create() {
    if (busy) return;
    const problem = attributeProblem(draft.template, draft, context().columns);
    if (problem) { say(problem); return; }
    busy = true;
    ok.setAttribute('aria-disabled', 'true');
    try {
      await onCreate(draft.template, { name: draft.name, values: draft.values, directory: draft.directory });
      win.hide();
    } catch (failure) {
      say(failureKey(failure));
    } finally {
      busy = false;
      ok.setAttribute('aria-disabled', String(!draft.template));
    }
  }
  ok.addEventListener('click', create);

  // Les annuaires et les tables de lieux, demandés à chaque ouverture : la réponse d'une ouverture passée ne compte plus.
  async function askDirectories() {
    const mine = ++opening;
    const [people, found] = await Promise.all([readList(directories, 'attr.reason.directoryNone', directoryRefusal), readList(places, 'attr.reason.placesNone', placesRefusal)]);
    if (mine !== opening) return;
    lists = { people, places: found };
    if (win.isOpen()) fill();
  }

  return {
    open() { draft = emptyDraft(); reason = null; say(null); lists = { people: WAITING, places: WAITING }; fill(); win.show(); return askDirectories(); },
    isOpen: () => win.isOpen(),
    retranslate() { if (win.isOpen()) { fill(); say(null); } },
  };
}
