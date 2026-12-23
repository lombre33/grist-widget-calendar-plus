// « Colonnes et attributs » d'un agenda (refonte du 04/12/2026 sur la maquette A+ choisie par Antoine) : à gauche la liste des champs de base et des attributs, dans l'ordre de la
// fiche ; au milieu le réglage de celui qu'on touche ; à droite la vraie fiche d'un événement (ou la colonne de gauche), qui suit chaque changement, avec « Voir comme »,
// « Autre exemple », « Agrandir » et les places où déposer un attribut. Rien n'est écrit avant « Enregistrer » (setup-source.js) : le pied dit ce qui le sera, et fermer avec des
// changements demande avant de les perdre. Moins large, « Aperçu » montre la fiche par-dessus ; sous 560 px, la liste puis le réglage (« Tous les champs » pour revenir).
import { h } from '../../kit/js/dom.js';
import { createFrame } from '../ui/frame.js';
import { icon } from '../bar/bar.js';
import { openMenu } from '../menu.js';
import { createValuesEditor } from '../attribute-values.js';
import { refusalReason } from '../grist/entries.js';
import { verify } from '../grist/mapping.js';
import { directoryChoices, directoryRefusal, parseValues, placeChoices, placesRefusal, templateOf } from '../grist/attribute-actions.js';
import { macrosInfo } from '../grist/macros.js';
import { isSpecial } from '../grist/setup-source.js';
import { WAITING, createPlacesRefusal, directoryCreated, directoryHelp, kindReason, listRow, readList } from '../kind-lists.js';
import { linkTargets, linkedRow } from './linked-values.js';
import { FILTER_KINDS, addCreated, attributeCards, draftIssue, editAttribute, freeColumns, freeName, failureIssue, initialDraft, issueText, kindOf, moveAttribute, removeAttribute, roleCards, selectCard, setAttributeVisibility, setPresentation, setRole, setValueLogo, useColumns } from './setup-model.js';
import { withDisplay, withFilter, withPlace, withValueLogos } from '../grist/presentation.js';
import { typedLogosRow } from './value-logos-row.js';
import { hiddenFor } from '../rights/visibility.js';
import { attributeDetail, newDetail, roleDetail } from './setup-parts.js';
import { listBlock } from './setup-list.js';
import { ficheBlock, filtersBlock, previewHead, zonesBlock } from './setup-preview.js';
import { dropProblem, ficheOf, keyOfColumn, partKey, sampleRows } from './setup-fiche.js';
import { draftChanges } from './setup-changes.js';
import { newTableBlock } from './setup-new-table.js';
import { browserZone } from '../bar/zone.js';
import { reasonLine } from '../reason.js';

const snapshot = draft => JSON.stringify({ ...draft, selected: null });

// source : la source de Grist (state, tables(), columnsOf(), propose(), attributeOrder(), saveSetup(brouillon), createTable(), undoTable()) ; onSaved(fait) : { undo, redo } pour la
// pile de la coquille. directories() : les annuaires que GFS dit (promesse, refusée hors de GFS) ; createDirectory() : « Nouvel annuaire » de GFS (consigne 019, rend { cree, raison }) ;
// places() : ses tables de lieux (consigne 017) ; createPlaces() : « Créer la table des lieux » de GFS (consigne 023, même réponse).
// images : { load(id), preview(fichier) } (attachment-images.js) pour les logos ; null hors de Grist.
const absent = async () => { throw new Error('GFS absent'); };
export function createSetupWindow({ I18n, source, onSaved = () => {}, directories = absent, createDirectory = absent, places = absent, createPlaces = absent, images = null }) {
  const t = (key, vars) => I18n.t(key, vars);
  let draft = null;
  let start = null;
  let tab = 'create';
  let picked = [];
  let busy = false;
  // L'aperçu : la fiche ou la colonne de gauche, qui la regarde, l'exemple montré, la fiche agrandie ; nav : la liste ou le réglage, sous 560 px de large.
  let view = { mode: 'fiche', who: 'admin', example: 0, big: false };
  // La colonne de l'aperçu ne se dessine que là où elle se voit (1040 px de large et plus) ; plus étroit, « Aperçu » la montre par-dessus.
  const wide = globalThis.matchMedia?.('(min-width: 1040px)') ?? null;
  let nav = 'list';
  let dragged = null;
  let dirs = [];
  let lists = { people: WAITING, places: WAITING };
  const win = createFrame({ id: 'app-setup-window', titleId: 'app-setup-title', size: 'lg', wide: true,
    guard: { dirty: () => Boolean(draft) && snapshot(draft) !== start, texts: () => ({ question: t('setup.askClose'), back: t('setup.askBack'), discard: t('setup.askDiscard'), save: t('setup.save') }), save: () => save() } });
  const { cancel, ok } = win.addButtons();
  wide?.addEventListener?.('change', () => { if (win.isOpen()) fill(); });
  cancel.addEventListener('click', () => win.requestClose());
  ok.addEventListener('click', () => save());
  // Le refus d'« Enregistrer » se dit dans le pied, à côté du bouton, à la place de ce qui sera écrit (recette du 04/12 : un clic refusé paraissait mort). `failure` : { key, role }
  // (le champ en cause est nommé dans la phrase, retour d'Antoine du 10/12 : « {role} » restait à l'écran).
  let failure = null;
  const say = (key, role = null) => { failure = key ? { key, role } : null; if (draft && win.isOpen()) refreshFoot(); };
  const detailReason = h('p', { class: 'attr-error setup-detail-reason', role: 'status', hidden: true });
  // Sous la phrase d'une sorte grisée, le geste qui fait avancer (consignes 019 et 023 de GFS : jamais d'impasse) : « Créer un annuaire », « Créer la table des lieux », « Réessayer » ; hors de GFS, il est grisé et un clic dit
  // comment faire. `key` : la raison de la carte (kind-lists.js, directoryHelp) ; sans elle, la phrase seule.
  const detailAction = h('button', { type: 'button', class: 'gf-btn app-btn setup-detail-action', id: 'setup-detail-action', hidden: true });
  let helping = null;
  let helpBusy = false;
  const showHelp = help => {
    helping = help;
    detailAction.hidden = !help;
    if (!help) return;
    detailAction.textContent = t(helpBusy ? 'attr.help.busy' : help.label);
    detailAction.setAttribute('aria-disabled', String(Boolean(help.off) || helpBusy));
    detailAction.title = help.off ? t(help.off) : '';
  };
  const refuse = (text, key = null) => {
    detailReason.textContent = text ?? '';
    detailReason.hidden = !text;
    showHelp(text && key ? directoryHelp(key) : null);
    if (text) detailReason.scrollIntoView?.({ block: 'nearest' });
  };
  const { element: pvReason, show: pvSay } = reasonLine('attr-note setup-pv-reason');
  const values = createValuesEditor({ t, onChange: text => change({ values: parseValues(text) }), onEnter: () => {} });
  const columns = () => source.columnsOf(draft.tableId);
  let sample = { tableId: null, rows: [] };
  const rows = () => (sample.tableId === draft.tableId ? sample.rows : []);
  async function loadRows(tableId) {
    if (!tableId || sample.tableId === tableId) return;
    try { sample = { tableId, rows: (await source.tableRows?.(tableId)) ?? [] }; } catch (failure) { sample = { tableId, rows: [] }; }
    if (win.isOpen() && draft?.tableId === tableId) fill();
  }
  const update = next => { draft = next; say(null); pvSay(''); fill(); loadRows(draft.tableId); };
  const change = edit => { draft = editAttribute(draft, draft.selected, edit); say(null); refreshFoot(); };
  // Choisir une carte : son réglage s'ouvre (sous 560 px, à la place de la liste) ; la même carte reste ouverte.
  const pick = key => { nav = 'edit'; update(draft.selected === key ? draft : selectCard(draft, key)); win.body.querySelector('.setup-editor')?.scrollTo?.(0, 0); };

  const tableWhy = h('p', { class: 'attr-note setup-table-why', role: 'status', hidden: true });
  function chooseTable(anchor) {
    if (source.state.scope) { tableWhy.textContent = t('setup.tableAgenda'); tableWhy.hidden = false; return; }
    openMenu({ anchor, id: 'app-setup-tables', label: t('col.table'), items: source.tables().map(id => ({ id, label: id === source.state.sectionTable ? `${id} (${t('col.viewTable')})` : id, current: id === draft.tableId, onPick: () => { const next = fresh(id); start = snapshot(next); update(next); } })) });
  }

  let created = null;
  let note = null;
  const fresh = tableId => {
    const mapping = source.propose(tableId).mapping;
    const order = source.attributeOrder(tableId, mapping);
    const same = tableId === source.state.tableId;
    return initialDraft({ tableId, mapping, attributes: order.ids, saved: order.saved, presentation: same ? source.state.presentation : {}, visibility: same ? source.visibility?.() ?? {} : {} });
  };
  async function createTable() {
    try {
      const made = await source.createTable(I18n.language, browserZone());
      created = { tableId: made.tableId, before: draft.tableId };
      note = null;
      const next = fresh(made.tableId);
      start = snapshot(next);
      update(next);
    } catch (failure) {
      note = { key: refusalReason(failure) };
      fill();
    }
  }
  async function undoTable() {
    const vars = { table: created.tableId };
    try {
      await source.undoTable(created.tableId);
      const back = source.tables().includes(created.before) ? created.before : source.tables()[0] ?? null;
      created = null;
      note = { key: 'col.new.undone', vars };
      const next = fresh(back);
      start = snapshot(next);
      update(next);
    } catch (failure) {
      note = { key: /table remplie/.test(String(failure?.message)) ? 'col.new.filled' : refusalReason(failure), vars };
      fill();
    }
  }
  const newTable = () => (source.state.scope ? null : newTableBlock({ source, t, language: I18n.language, created, note, onCreate: createTable, onUndo: undoTable }));

  // Pourquoi une sorte de « Nouvel attribut » est grisée : Personne et Lieu attendent GFS, un Macro-événement sa table (kind-lists.js) ; une Action et un Macro-événement se créent
  // par leurs propres gestes dans la table lue, prête (setup-source.js).
  function kindProblem(template) {
    const tables = source.state.model?.tables ?? {};
    const own = kindReason(template, lists, macrosInfo(tables));
    if (own || !isSpecial(template)) return own;
    return source.addSpecial && source.state.status === 'ready' && draft.tableId === source.state.tableId ? null : 'setup.specialTable';
  }

  // Les filtres de la colonne de gauche (presentation.js) : la liste enregistrée, sinon tous les attributs qui peuvent l'être, dans l'ordre de la fiche.
  const filterable = cards => cards.filter(card => FILTER_KINDS.includes(card.kind)).map(card => card.colId ?? card.key);
  const isFiltered = (card, cards) => FILTER_KINDS.includes(card.kind) && (Array.isArray(draft.presentation.side) ? draft.presentation.side : filterable(cards)).includes(card.colId ?? card.key);

  const chooseKind = tpl => update(addCreated(draft, tpl, { name: freeName([t(`attr.tpl.${tpl.id}.name`), ...(tpl.id === 'place' ? [t('attr.tpl.place.other')] : [])], columns(), draft.created), values: tpl.withValues ? t(`attr.tpl.${tpl.id}.values`) : '', directory: tpl.directory ? lists[tpl.directory].list[0] ?? null : null }));
  function newEditor() {
    const free = freeColumns(draft, columns()).map(c => ({ ...c, kind: kindOf(c) }));
    return newDetail({ t, tab, free, picked, reasonOf: kindProblem, onRefused: refuse, onTab: next => { tab = next; fill(); },
      onKind: chooseKind, onPickFree: id => { picked = picked.includes(id) ? picked.filter(x => x !== id) : [...picked, id]; fill(); }, onUse: () => { const next = useColumns(draft, picked); picked = []; update({ ...next, selected: null }); } });
  }

  function attributeEditor(info, cards) {
    if (info.values) values.set(info.values.join(', '));
    const id = info.colId ?? info.key;
    const tables = source.state.model?.tables ?? {};
    return attributeDetail(info, { t, table: draft.tableId, inAgenda: Boolean(source.state.scope), rows: rows(), isType: Boolean(info.colId) && draft.mapping.color === info.colId, values: info.values ? values : null,
      presentation: draft.presentation, typeId: draft.mapping.color ?? null, typeLabel: cards.find(card => card.colId && card.colId === draft.mapping.color)?.label ?? null, tables, filtered: isFiltered(info, cards),
      typedLogos: typedLogosRow(info, { t, current: source.state.attributeLogos?.get(id) ?? new Map(), chosen: draft.valueLogos?.[id] ?? {}, images, onRefused: refuse, onLogo: (value, file) => update(setValueLogo(draft, id, value, file)) }),
      linking: typed => linkedRow({ t, linked: info.linked, typed, tables, onRefused: refuse, onLink: linked => { change({ linked }); fill(); }, targets: linkTargets({ tables, eventsTable: draft.tableId, directories: dirs }) }),
      picking: info.created?.template.directory ? listRow({ t, list: lists[info.created.template.directory].list, chosen: info.created.directory, id: 'setup-directory',
        word: info.created.template.directory === 'places' ? 'attr.placesTable' : 'attr.directory', onPick: entry => { change({ directory: entry }); fill(); } }) : null,
      visibility: draft.visibility, rights: source.rights?.() ?? null, onVisibility: value => update(setAttributeVisibility(draft, id, value)),
      onRename: name => { change({ label: name }); later(); }, onType: on => update(setRole(draft, 'color', on ? info.colId : null)), onRemove: () => update(removeAttribute(draft, info.key)),
      onKind: kind => update(editAttribute(draft, info.key, { kind })), onFilter: on => update(setPresentation(draft, withFilter(draft.presentation, id, on, filterable(cards)))),
      onDisplay: mode => update(setPresentation(draft, withDisplay(draft.presentation, id, mode))), onPlace: place => update(setPresentation(draft, withPlace(draft.presentation, id, place, draft.mapping.color ?? null))),
      onValueLogos: column => update(setPresentation(draft, withValueLogos(draft.presentation, id, column))), onRefused: refuse });
  }

  // Le réglage de la carte choisie, sous son titre ; rien de choisi : ce que fait la fenêtre.
  function editorBlock(byKey, cards) {
    const key = draft.selected;
    const info = key && key !== 'new' ? byKey.get(key) : null;
    const back = h('button', { type: 'button', class: 'gf-btn gf-btn-sm gf-btn-quiet app-link-button setup-back', on: { click: () => { nav = 'list'; fill(); } } }, icon('left'), t('setup.backToList'));
    let heading = t('setup.editorNone');
    let parts = [h('p', { class: 'attr-note setup-editor-none' }, t('setup.editorHint'))];
    if (key === 'new') { heading = t('setup.new'); parts = newEditor(); }
    else if (info?.role) {
      heading = t(`col.role.${info.role}`);
      const readOnly = verify(draft.mapping, columns()).readOnly.some(r => r.role === info.role);
      parts = roleDetail(info, { t, columns: columns(), mapping: draft.mapping, readOnly, onRole: (role, colId) => update(setRole(draft, role, colId)), onRefused: refuse });
    } else if (info) { heading = info.label || '…'; parts = attributeEditor(info, cards); }
    return h('section', { class: 'setup-editor', 'aria-label': t('setup.editorLabel') }, back, h('h3', { class: 'setup-editor-title' }, heading), h('div', { class: 'setup-detail' }, ...parts, detailReason, detailAction));
  }

  // Le glisser : une ligne de la liste ou de l'encadré sur une autre change son rang ; sur une place de la fiche, elle y va.
  const keyOf = raw => (raw && (raw.startsWith('col:') || raw.startsWith('new:')) ? raw : raw ? keyOfColumn(raw) : null);
  const drag = { start: key => { dragged = keyOf(key); win.box.classList.add('is-dragging'); }, drop: (target, raw) => moveTo(keyOf(raw) ?? dragged, keyOf(target)) };
  win.box.addEventListener('dragend', () => { dragged = null; win.box.classList.remove('is-dragging'); });
  function moveTo(key, target) {
    if (!key || !target || key === target) return;
    const ids = draft.attributes;
    const idOf = k => (k.startsWith('col:') ? k.slice(4) : k);
    update(moveAttribute(draft, key, ids.indexOf(idOf(target))));
  }
  function placeAt(place, raw) {
    const key = raw === null ? draft.selected : keyOf(raw) ?? dragged;
    const card = attributeCards(draft, columns(), rows()).find(c => c.key === key);
    if (!card) { pvSay(t(raw === null ? 'setup.zonePick' : 'setup.dropUnknown')); return; }
    const problem = dropProblem(card, place);
    if (problem) { pvSay(`${card.label} : ${t(problem)}`); return; }
    update(setPresentation({ ...draft, selected: key }, withPlace(draft.presentation, card.colId ?? card.key, place, draft.mapping.color ?? null)));
    pvSay(t('setup.placed', { name: card.label, place: t(`setup.place.${place}`) }));
  }

  // L'aperçu : la fiche (dans l'aperçu, ou agrandie par-dessus) ou la colonne de gauche.
  function previewParts(cards) {
    const titleId = draft.mapping.title;
    const examples = sampleRows(rows(), titleId, cards.map(c => c.colId).filter(Boolean));
    const row = examples.length ? examples[view.example % examples.length] : null;
    const fiche = ficheOf({ draft, cards, columns: columns(), row, who: view.who, state: { labels: source.state.attributeLabels, logos: source.state.attributeLogos, allowed: source.state.attributeAllowed },
      words: { yes: t('side.yes'), no: t('side.no'), language: I18n.language }, agenda: source.state.agenda?.name ?? '', sample: t('setup.previewNone') });
    const onPart = part => { const key = partKey(part, draft); if (key) { view = { ...view, big: false }; pick(key); } else pvSay(t('setup.partNone')); };
    return { examples: examples.length, card: big => ficheBlock({ t, language: I18n.language, fiche, image: images ? id => images.load(id) : null, onPart, drag, big, selected: draft.selected }), hidden: fiche.hidden };
  }
  function previewBlock(cards) {
    const parts = previewParts(cards);
    const head = previewHead({ t, state: { mode: view.mode, who: view.who, examples: parts.examples }, on: {
      mode: mode => { view = { ...view, mode }; fill(); }, who: who => { view = { ...view, who }; fill(); },
      next: why => { if (!why) { view = { ...view, example: view.example + 1 }; fill(); } else pvSay(t(why)); }, grow: () => { view = { ...view, big: true }; fill(); } } });
    // La colonne de gauche cache à chacun ce qui lui est réservé, comme le volet (S-27) : « Voir comme » la change aussi.
    const filterCols = cards.filter(card => isFiltered(card, cards) && !hiddenFor(draft.visibility?.[card.colId ?? card.key], { role: view.who })).map(card => ({ ...(card.column ?? {}), id: card.colId ?? card.key, label: card.label || '…', isNew: card.isNew, choices: card.isNew ? (card.values ?? []).map(value => ({ value })) : card.column?.choices }));
    const body = view.mode === 'filters'
      ? [filtersBlock({ t, columns: filterCols, rows: rows(), labels: source.state.attributeLabels ?? new Map(), onPick: colId => pick(keyOfColumn(colId)) }), h('p', { class: 'attr-note' }, t(`setup.viewerNote.${view.who}`), ' ', t('setup.filtersNote'))]
      : [zonesBlock({ t, onZone: placeAt }), h('div', { class: 'setup-fiche-zoom' }, parts.card(false)), h('p', { class: 'attr-note setup-pv-note' }, t(`setup.viewerNote.${view.who}`), parts.hidden ? ` ${t('setup.hiddenCount', { n: parts.hidden })}` : '')];
    return { pane: h('aside', { class: 'setup-preview', 'aria-label': t('setup.previewLabel') }, head, h('div', { class: 'setup-pv-body' }, pvReason, ...body)), parts };
  }
  function bigBlock(parts) {
    const close = h('button', { type: 'button', class: 'gf-btn app-btn setup-big-close', on: { click: () => { view = { ...view, big: false }; fill(); win.body.querySelector('.setup-grow')?.focus(); } } }, icon('x'), t('setup.growClose'));
    const head = previewHead({ t, state: { mode: 'fiche', who: view.who, examples: parts.examples }, on: { mode: () => {}, who: who => { view = { ...view, who }; fill(); }, next: why => { if (!why) { view = { ...view, example: view.example + 1 }; fill(); } else pvSay(t(why)); }, grow: () => {} } });
    head.querySelector('.setup-pv-row')?.replaceChildren(h('b', { class: 'setup-big-title' }, t('setup.growTitle')), h('span', { class: 'setup-pv-space' }), close);
    return h('div', { class: 'setup-big', role: 'group', 'aria-label': t('setup.growTitle') }, head, zonesBlock({ t, onZone: placeAt }), pvReason, parts.card(true));
  }

  // Le pied : ce que « Enregistrer » écrira, en mots.
  function footNote(cards) {
    const names = new Map([...cards.map(c => [c.colId ?? c.key, c.label]), ...columns().map(c => [c.id, c.label])]);
    const list = draftChanges(JSON.parse(start), draft, { names, filterable: filterable(cards) });
    if (!list.length) return t('setup.changesNone');
    const said = list.slice(0, 2).map(change => t(change.key, { ...change.vars, role: change.vars.role ? t(`col.role.${change.vars.role}`) : '' }));
    return t('setup.changes', { list: said.join(' ; '), more: list.length > 2 ? t('setup.changesMore', { n: list.length - 2 }) : '' });
  }
  function refreshFoot(cards = attributeCards(draft, columns(), rows())) {
    const problem = draftIssue(draft, columns(), rows());
    ok.setAttribute('aria-disabled', String(Boolean(problem) || busy));
    ok.title = problem ? issueText(t, problem) : '';
    win.setTexts({ title: titleText(), sub: t('setup.sub'), note: failure ? issueText(t, failure) : footNote(cards), error: Boolean(failure), close: t('setup.closeTip') });
  }
  const titleText = () => { const name = source.state.agenda?.name ?? draft.tableId; return name ? t('setup.title', { name }) : t('setup.titleNone'); };

  // Le nom se prend au « change », au moment où la souris appuie sur la ligne suivante : redessiner tout de suite perdait ce clic. Le dessin attend le clic, ou un instant.
  let pending = null;
  const later = () => { clearTimeout(pending); pending = setTimeout(() => { if (win.isOpen()) fill(); }, 400); };
  function fill() {
    clearTimeout(pending);
    const active = win.body.contains(document.activeElement) ? document.activeElement.dataset?.card : null;
    cancel.textContent = t('app.cancel');
    ok.textContent = t('setup.save');
    const roles = roleCards(draft, columns());
    const cards = attributeCards(draft, columns(), rows());
    const byKey = new Map([...roles, ...cards].map(info => [info.key, info]));
    tableWhy.hidden = true;
    refuse('');
    const table = h('button', { type: 'button', class: 'gf-btn gf-btn-sm app-chip setup-table', id: 'setup-table', dataset: { table: draft.tableId ?? '' }, 'aria-haspopup': 'menu', title: source.state.scope ? t('setup.tableAgenda') : t('setup.tableTip'),
      'aria-disabled': source.state.scope ? 'true' : undefined }, source.state.scope ? t('setup.tableOfAgenda', { name: source.state.agenda?.name ?? '' }) : draft.tableId ? t('setup.table', { table: draft.tableId }) : t('setup.tableNone'));
    table.addEventListener('click', () => chooseTable(table));
    const list = listBlock({ t, roles, attributes: cards, selected: draft.selected, typeId: draft.mapping.color, presentation: draft.presentation, visibility: draft.visibility,
      filteredOf: card => isFiltered(card, cards), onPick: pick, drag, onKey: (key, step) => { const at = draft.attributes.indexOf(key.startsWith('col:') ? key.slice(4) : key) + step; if (at >= 0 && at < draft.attributes.length) { update(moveAttribute(draft, key, at)); win.body.querySelector(`.setup-li[data-card="${key}"]`)?.focus(); } } });
    list.prepend(h('div', { class: 'setup-top' }, table, newTable()), tableWhy);
    const preview = wide?.matches === false && !view.big ? null : previewBlock(cards);
    const grid = h('div', { class: 'setup-a', dataset: { nav } }, list, editorBlock(byKey, cards), preview?.pane ?? h('aside', { class: 'setup-preview', hidden: true }));
    win.body.replaceChildren(grid, ...(view.big ? [bigBlock(preview.parts)] : []));
    win.box.classList.toggle('is-big-preview', view.big);
    win.tools.replaceChildren(h('button', { type: 'button', class: 'gf-btn app-btn setup-pv-open', on: { click: () => { view = { ...view, big: true }; fill(); } } }, icon('table'), t('setup.previewShort')));
    refreshFoot(cards);
    if (view.big) win.body.querySelector('.setup-big-close')?.focus();
    else if (active) win.body.querySelector(`[data-card="${active}"]`)?.focus();
  }

  // Un refus d'« Enregistrer » dit ce qui manque et mène au champ : sa ligne de l'essentiel est choisie, son réglage s'ouvre (sous 560 px, à la place de la liste) et le premier choix
  // de colonne reçoit le clavier ; la phrase du pied nomme le champ.
  function leadTo(issue) {
    if (issue.role && roleCards(draft, columns()).some(card => card.role === issue.role)) {
      pick(`role:${issue.role}`);
      win.body.querySelector('.setup-editor .setup-chip:not([aria-disabled="true"])')?.focus();
    }
    say(issue.key, issue.role);
  }

  async function save() {
    if (busy) return;
    const problem = draftIssue(draft, columns(), rows());
    if (problem) { leadTo(problem); return; }
    busy = true;
    refreshFoot();
    try {
      const made = await source.saveSetup(draft);
      win.hide();
      onSaved(made);
    } catch (failure) {
      const issue = failureIssue(failure);
      say(issue.key, issue.role);
    } finally {
      busy = false;
      if (win.isOpen()) refreshFoot();
    }
  }

  // Les annuaires et les tables de lieux, demandés à chaque ouverture : la réponse d'une ouverture passée ne compte plus.
  let opening = 0;
  async function askLists() {
    const mine = ++opening;
    lists = { people: WAITING, places: WAITING };
    const tables = () => source.state.model?.tables ?? {};
    const [people, found] = await Promise.all([readList(async () => directoryChoices(await directories(), tables()), 'attr.reason.directoryNone', directoryRefusal),
      readList(async () => placeChoices(await places(), tables()), 'attr.reason.placesNone', placesRefusal)]);
    if (mine !== opening) return;
    lists = { people, places: found };
    dirs = people.list;
    if (win.isOpen()) fill();
  }

  // Le geste sous une carte « Personne » ou « Lieu » grisée : créer l'annuaire ou la table des lieux (la fenêtre de GFS s'ouvre par-dessus ; créé, ou déjà là, les listes sont relues et la
  // personne reprend là où elle en était : la sorte qu'elle voulait est choisie), ou réessayer de lire les annuaires. Une fenêtre fermée (`annule`) ne dit rien de plus ; un refus (écriture, accès) dit sa phrase et laisse le bouton pour recommencer.
  async function runHelp() {
    const help = helping;
    if (!help || helpBusy) return;
    const wanted = templateOf(help.kind);
    if (help.off) { refuse(t(help.off), kindProblem(wanted)); return; }
    helpBusy = true;
    showHelp(help);
    let say = null;
    try {
      if (help.action === 'create') {
        const outcome = directoryCreated(await (help.kind === 'place' ? createPlaces : createDirectory)(), help.kind);
        say = outcome.say;
        // La table que GFS vient de créer n'est pas encore dans le document lu.
        if (outcome.refresh) { await source.reload?.(); await askLists(); }
      } else {
        await askLists();
      }
    } catch (error) {
      say = (help.kind === 'place' ? createPlacesRefusal : directoryRefusal)(error);
    } finally {
      helpBusy = false;
    }
    if (!win.isOpen()) return;
    const still = kindProblem(wanted);
    if (!say && help.action === 'retry' && still === 'attr.reason.directoryFailed') say = 'attr.help.retryFailed';
    if (say) refuse(t(say), still);
    else if (still) refuse(t(still), still);
    else chooseKind(wanted);
  }
  detailAction.addEventListener('click', () => runHelp());

  // « Agrandir » se referme avant la fenêtre : Échap ferme d'abord la fiche agrandie.
  const requestClose = win.requestClose;
  win.requestClose = () => { if (view.big && !win.asking()) { view = { ...view, big: false }; fill(); return; } requestClose(); };

  return {
    open() {
      draft = fresh(source.state.tableId ?? source.tables()[0] ?? null);
      start = snapshot(draft);
      sample = { tableId: null, rows: [] };
      loadRows(draft.tableId);
      tab = 'create';
      picked = [];
      created = null;
      note = null;
      view = { mode: 'fiche', who: 'admin', example: 0, big: false };
      nav = 'list';
      failure = null;
      askLists();
      say(null);
      pvSay('');
      fill();
      win.show();
    },
    isOpen: () => win.isOpen(),
    close: () => win.hide(),
    retranslate() { if (win.isOpen()) fill(); },
  };
}
