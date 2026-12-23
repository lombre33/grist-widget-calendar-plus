// Le démarrage d'un calendrier sur une table (retour d'Antoine du 10/12/2026 : l'accueil mêlait le choix de la table, la création de la table Événements, l'essentiel, les attributs et
// l'aperçu de la fiche). Deux étapes : 1. la table (celle de la vue d'abord, ou « Créer la table Événements », ou « Partir d'un modèle d'agenda ») ; 2. Titre et Début, proposés d'après
// la table, avec un aperçu de ses premières lignes ; Fin, Lieu, Personne et Description sont reconnus seuls, facultatifs, repliés. Rien n'est écrit avant « Afficher le calendrier »
// (sauf la table qu'on choisit de créer, avec « Annuler la création »). Les attributs et la fiche se règlent ensuite, dans « Colonnes et attributs » (setup-window.js), que ce
// démarrage ne remplace pas : il y mène seulement.
import { h } from '../../kit/js/dom.js';
import { createFrame } from '../ui/frame.js';
import { icon } from '../bar/bar.js';
import { browserZone } from '../bar/zone.js';
import { newTableOffer, startColumn } from '../grist/new-table.js';
import { reasonLine } from '../reason.js';
import { failureIssue, initialDraft, issueText } from './setup-model.js';
import { OPTIONAL_ROLES, REQUIRED, assign, canAddStart, firstTable, severalFit, startIssue, startMapping, startPreview, startTables } from './start-model.js';
import { fieldRow, previewBlock, startButton, stepsBlock, tableList } from './start-parts.js';

// source : la source de Grist (state, tables(), columnsOf(), attributeOrder(), tableRows(), saveSetup(brouillon), createTable(), undoTable(), createStart(), undoStart()) ; onSaved(fait, { table }) : { undo, redo }
// pour la pile de la coquille ; onTemplate() : ouvre « Nouvel agenda » (promesse : vrai quand un agenda est créé, faux sinon), ou null ;
// onToggle() : la fenêtre vient de s'ouvrir ou de se fermer (l'avis du bas ne repose pas la même question pendant qu'elle est là).
export function createStartWindow({ I18n, source, onSaved = () => {}, onTemplate = null, onToggle = () => {} }) {
  const t = (key, vars) => I18n.t(key, vars);
  const lang = () => (I18n.language === 'en' ? 'en' : 'fr');
  let step = 0;
  let tableId = null;
  let picked = null;
  let touched = new Set();
  let more = false;
  let created = null;
  let note = null;
  let rows = null;
  let rowsFor = null;
  // Ce que le pied dit à la place de la phrase de l'étape : { text, error } (un refus, ou la raison d'un geste grisé), jusqu'au prochain geste.
  let foot = null;
  let invalid = null;
  let busy = false;
  const win = createFrame({ id: 'app-start-window', titleId: 'app-start-title', size: 'lg', boxClass: 'app-start-box' });
  const { cancel, ok } = win.addButtons();
  const hide = win.hide;
  win.hide = () => { hide(); onToggle(); };
  const back = h('button', { type: 'button', id: 'start-back' });
  ok.id = 'start-ok';
  ok.before(back);
  const reason = reasonLine('attr-note start-reason');
  // Sous la raison d'une table sans date : le geste qui la répare, « Ajouter une colonne « Début » » (audit de l'interface du 23/12/2026 : la phrase renvoyait dans Grist).
  const repair = h('button', { type: 'button', class: 'gf-btn', id: 'start-add-start', hidden: true, on: { click: () => createStart(repair.dataset.table) } });
  function refuseTable(text, id) {
    const fixable = canAddStart(source.columnsOf(id));
    reason.show(fixable ? t('start.table.noDateIn', { table: id }) : text);
    repair.hidden = !fixable;
    repair.dataset.table = id;
    repair.textContent = t('start.addStart', { column: startColumn(lang()).label });
  }
  const explain = text => { reason.show(text); repair.hidden = true; };
  const columns = () => (tableId ? source.columnsOf(tableId) : []);
  const tables = () => source.state.model?.tables ?? {};
  const choices = () => startTables(tables(), source.state.sectionTable);

  async function loadRows(id) {
    rows = null;
    rowsFor = id;
    let got = [];
    try { got = (await source.tableRows?.(id)) ?? []; } catch (failure) { got = []; }
    if (rowsFor !== id) return;
    rows = got;
    if (win.isOpen() && tableId === id) fill();
  }

  // Choisir une table : ses colonnes sont reconnues de nouveau (un réglage enregistré pour cette table passe avant), rien de ce qui avait été choisi pour une autre ne reste.
  function selectTable(id) {
    tableId = id;
    const saved = source.state.saved && id === source.state.tableId ? source.state.mapping : null;
    picked = startMapping(columns(), { saved });
    touched = new Set();
    invalid = null;
    foot = null;
    more = false;
    loadRows(id);
  }
  const pickTable = (id, { focus = false } = {}) => {
    selectTable(id);
    explain('');
    fill();
    if (focus) win.body.querySelector(`[data-table="${CSS.escape(id)}"]`)?.focus();
  };
  function setRole(role, colId) {
    picked = { ...picked, mapping: assign(picked.mapping, role, colId), lost: Object.fromEntries(Object.entries(picked.lost).filter(([key]) => key !== role)) };
    touched.add(role);
    invalid = null;
    foot = null;
    fill();
  }

  async function createTable() {
    try {
      const made = await source.createTable(I18n.language, browserZone());
      created = { tableId: made.tableId, before: tableId };
      note = null;
      selectTable(made.tableId);
      step = 1;
    } catch (failure) {
      note = { key: failureIssue(failure).key };
    }
    explain('');
    fill();
    focusFirst();
  }
  async function createStart(id) {
    try {
      const { colId } = await source.createStart(id, lang(), browserZone());
      created = { tableId: id, colId, before: tableId };
      note = null;
      selectTable(id);
      picked = { ...picked, mapping: assign(picked.mapping, 'start', colId) };
      step = 1;
    } catch (failure) {
      note = { key: failureIssue(failure).key };
    }
    explain('');
    fill();
    focusFirst();
  }
  // Ce que dit « Annuler la création » : la table ou la colonne retirée, ou pourquoi elle reste (elle a reçu des lignes, des dates).
  const undoneKey = () => (created.colId ? 'start.addStart.undone' : 'col.new.undone');
  const keptKey = failure => (/table remplie/.test(String(failure?.message)) ? 'col.new.filled' : /colonne remplie/.test(String(failure?.message)) ? 'start.addStart.filled' : failureIssue(failure).key);
  async function undoCreated() {
    const vars = { table: created.tableId, column: startColumn(lang()).label };
    const said = undoneKey();
    try {
      await (created.colId ? source.undoStart(created.tableId, created.colId) : source.undoTable(created.tableId));
      const before = created.before && source.columnsOf(created.before).length ? created.before : null;
      created = null;
      note = { key: said, vars };
      const next = firstTable(choices(), before);
      if (next) selectTable(next); else { tableId = null; picked = null; }
      step = 0;
    } catch (failure) {
      note = { key: keptKey(failure), vars };
    }
    fill();
  }
  async function templates() {
    win.hide();
    if (!(await onTemplate())) open();
  }

  // L'étape 1 : la table.
  function tableStep() {
    const offer = newTableOffer(tables(), I18n.language);
    const noAccess = source.state.status === 'access';
    const list = choices();
    const create = startButton({ id: 'start-create', label: t('col.new.button'), tip: t('col.new.tip', { table: offer.table }), iconName: 'plus',
      reason: noAccess ? t('status.access') : offer.reason ? t(offer.reason, { table: offer.table }) : null, onRun: createTable, onRefused: explain });
    const template = startButton({ id: 'start-template', label: t('start.template'), tip: t('start.templateTip'), iconName: 'table',
      reason: noAccess ? t('start.templateAccess') : onTemplate ? null : t('menu.gristOnly'), onRun: templates, onRefused: explain });
    return h('div', { class: 'start-body', dataset: { step: 'table' } },
      h('h3', { class: 'start-heading' }, t('start.table.heading')),
      h('p', { class: 'attr-note start-lead' }, t('start.table.lead')),
      offer.needed ? h('p', { class: 'attr-note start-none' }, t('col.new.none')) : null,
      list.length ? tableList({ t, choices: list, chosen: tableId, onPick: pickTable, onRefused: refuseTable }) : h('p', { class: 'attr-note start-none' }, t('start.table.none')),
      note ? h('p', { class: 'attr-note start-note', role: 'status' }, t(note.key, note.vars)) : null,
      h('div', { class: 'start-or' }, h('span', { class: 'start-or-label' }, t('start.or')), create, template),
      h('div', { class: 'start-refused' }, reason.element, repair));
  }

  // L'étape 2 : Titre et Début, puis les colonnes facultatives (repliées), et l'aperçu des premières lignes.
  function columnsStep() {
    const cols = columns();
    const row = (role, required) => fieldRow({ t, role, columns: cols, mapping: picked.mapping, required, suggested: picked.suggested[role] && !touched.has(role),
      ambiguous: Boolean(picked.ambiguous[role]?.length) || (required && severalFit(role, cols, picked.mapping)), lost: picked.lost[role] ?? null, invalid: invalid === role, onChange: colId => setRole(role, colId) });
    const found = OPTIONAL_ROLES.filter(role => picked.mapping[role]).length;
    const toggle = h('button', { type: 'button', class: 'gf-btn gf-btn-sm gf-btn-quiet app-link-button start-more', id: 'start-more', 'aria-expanded': String(more), 'aria-controls': 'start-more-fields', on: { click: () => { more = !more; fill(); } } },
      icon('down'), t('start.cols.more'), h('small', { class: 'start-more-count' }, t(found ? 'start.cols.moreFound' : 'start.cols.moreNone', { n: found })));
    const ready = !startIssue(picked.mapping, cols);
    const preview = rows ? startPreview(rows, picked.mapping, cols, lang()) : null;
    return h('div', { class: 'start-body', dataset: { step: 'columns' } },
      h('h3', { class: 'start-heading' }, t('start.cols.heading')),
      h('p', { class: 'attr-note start-lead' }, t('start.cols.table', { table: tableId })),
      h('div', { class: 'start-columns' },
        h('div', { class: 'start-fields' }, ...REQUIRED.map(role => row(role, true)), toggle,
          h('div', { class: 'start-more-fields', id: 'start-more-fields', hidden: !more }, ...(more ? OPTIONAL_ROLES.map(role => row(role, false)) : [])),
          h('p', { class: 'attr-note start-later' }, t('start.cols.later'))),
        previewBlock({ t, preview, ready })));
  }

  const createdLine = () => h('p', { class: 'start-created', role: 'status' }, t(created.colId ? 'start.addStart.done' : 'start.newDone', { table: created.tableId, column: startColumn(lang()).label }),
    h('button', { type: 'button', class: 'gf-btn gf-btn-sm gf-btn-quiet app-link-button', id: 'start-new-undo', on: { click: () => undoCreated() } }, t('col.new.undo')));
  // Le refus d'« Annuler la création » (la table a reçu des lignes) se dit là où la personne a cliqué : l'étape des colonnes n'a pas la place de la table, la phrase vient sous la ligne de la table créée.
  const undoNote = () => (step === 1 && created && note ? h('p', { class: 'attr-note start-note', role: 'status' }, t(note.key, note.vars)) : null);

  // Le pied : ce que le bouton du bas fera, ou la raison d'un geste refusé ; les boutons suivent l'étape.
  function footText(issue) {
    if (foot) return foot.text;
    if (step === 0) return t(created?.colId ? 'start.addStart.note' : created ? 'start.note.created' : 'start.note.table', { table: created?.tableId ?? '', column: startColumn(lang()).label });
    if (issue) return issue.key === 'col.error.missing' ? t('start.note.todo') : issueText(t, issue);
    const label = colId => columns().find(column => column.id === colId)?.label ?? colId;
    return t('start.note.ready', { table: tableId, title: label(picked.mapping.title), start: label(picked.mapping.start) });
  }
  function refreshFoot() {
    const issue = step === 1 ? startIssue(picked.mapping, columns()) : null;
    cancel.textContent = t('app.cancel');
    back.textContent = t('start.back');
    back.setAttribute('aria-disabled', String(step === 0 || busy));
    back.title = step === 0 ? t('start.backFirst') : '';
    ok.textContent = t(step === 0 ? 'start.next' : busy ? 'start.saving' : 'start.finish');
    const off = step === 0 ? !tableId : Boolean(issue) || busy;
    ok.setAttribute('aria-disabled', String(off));
    ok.title = step === 0 ? (tableId ? '' : t('start.pickTable')) : issue ? issueText(t, issue) : '';
    win.setTexts({ title: t('start.title'), sub: t('start.sub'), note: footText(issue), error: Boolean(foot?.error), close: t('start.close') });
  }

  // Redessiner garde le clavier là où il était (un champ, une table).
  function fill() {
    const now = win.body.contains(document.activeElement) ? document.activeElement : null;
    const keep = now?.dataset?.role ? `select[data-role="${now.dataset.role}"]` : now?.dataset?.table ? `[data-table="${CSS.escape(now.dataset.table)}"]` : now?.id ? `#${now.id}` : null;
    win.body.replaceChildren(...[stepsBlock(t, step), created ? createdLine() : null, undoNote(), step === 0 || !picked ? tableStep() : columnsStep()].filter(Boolean));
    refreshFoot();
    if (keep) win.body.querySelector(keep)?.focus();
  }
  // Le clavier va au premier champ de l'étape : la table choisie, ou le premier champ requis qui attend une colonne.
  function focusFirst() {
    const target = step === 0 ? win.body.querySelector('.start-table[tabindex="0"]') : win.body.querySelector('.start-select[aria-invalid="true"]')
      ?? REQUIRED.map(role => win.body.querySelector(`#start-col-${role}`)).find(select => select && !select.value) ?? win.body.querySelector('.start-select');
    target?.focus();
  }

  function toColumns() {
    if (!tableId) { foot = { text: t('start.pickTable'), error: true }; explain(t('start.pickTable')); refreshFoot(); return; }
    step = 1;
    foot = null;
    explain('');
    fill();
    focusFirst();
  }
  function toTable() {
    if (step === 0 || busy) { if (step === 0) { foot = { text: t('start.backFirst'), error: false }; refreshFoot(); } return; }
    step = 0;
    foot = null;
    fill();
    focusFirst();
  }
  // Un refus du bouton « Afficher le calendrier » mène au champ : il est cerclé, la phrase du pied le nomme, le clavier y va (le champ facultatif d'une erreur se déplie).
  function lead(issue) {
    invalid = issue.role;
    if (issue.role && !REQUIRED.includes(issue.role)) more = true;
    foot = { text: issueText(t, issue), error: true };
    fill();
    focusFirst();
  }
  async function finish() {
    if (busy) return;
    const issue = startIssue(picked.mapping, columns());
    if (issue) { lead(issue); return; }
    busy = true;
    refreshFoot();
    try {
      const order = source.attributeOrder(tableId, picked.mapping);
      const made = await source.saveSetup(initialDraft({ tableId, mapping: picked.mapping, attributes: order.ids, saved: order.saved }));
      win.hide();
      onSaved(made, { table: tableId });
    } catch (failure) {
      const refused = failureIssue(failure);
      foot = { text: issueText(t, refused), error: true };
    } finally {
      busy = false;
      if (win.isOpen()) fill();
    }
  }

  cancel.addEventListener('click', () => win.requestClose());
  back.addEventListener('click', () => toTable());
  ok.addEventListener('click', () => { if (step === 0) toColumns(); else finish(); });

  function open() {
    created = null;
    note = null;
    step = 0;
    foot = null;
    invalid = null;
    busy = false;
    more = false;
    const first = firstTable(choices(), source.state.tableId);
    if (first) selectTable(first); else { tableId = null; picked = null; rows = null; rowsFor = null; }
    explain('');
    fill();
    win.show(() => win.body.querySelector('.start-table[tabindex="0"]') ?? ok);
    onToggle();
  }

  return {
    open,
    isOpen: () => win.isOpen(),
    close: () => win.hide(),
    retranslate() { if (win.isOpen()) fill(); },
  };
}
