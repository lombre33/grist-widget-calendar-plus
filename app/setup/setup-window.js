// La fenêtre unique d'un agenda (retours d'Antoine du 03/12) : la table lue, l'essentiel (Titre, Début…) et les attributs en cartes, comme « Nouvel attribut » ; le détail de la
// carte choisie dessous ; puis l'aperçu de la fiche, où l'on fait glisser les attributs pour changer leur ordre. Rien n'est écrit avant « Enregistrer » (setup-source.js).
import { h } from '../../kit/js/dom.js';
import { ModalBase } from '../../kit/js/modal-base.js';
import { openMenu } from '../menu.js';
import { createValuesEditor } from '../attribute-values.js';
import { refusalReason } from '../grist/entries.js';
import { verify } from '../grist/mapping.js';
import { directoryChoices, directoryRefusal, parseValues, placeChoices, placesRefusal } from '../grist/attribute-actions.js';
import { macrosInfo } from '../grist/macros.js';
import { isSpecial } from '../grist/setup-source.js';
import { WAITING, kindReason, listRow, readList } from '../kind-lists.js';
import { linkTargets, linkedRow } from './linked-values.js';
import { FILTER_KINDS, addCreated, attributeCards, draftProblem, editAttribute, freeColumns, initialDraft, kindOf, moveAttribute, removeAttribute, roleCards, selectCard, setAttributeVisibility, setPresentation, setRole, setValueLogo, useColumns } from './setup-model.js';
import { withDisplay, withFilter, withPlace, withValueLogos } from '../grist/presentation.js';
import { typedLogosRow } from './value-logos-row.js';
import { attributeCard, attributeDetail, newCard, newDetail, roleCard, roleDetail } from './setup-parts.js';
import { previewBlock, sampleRow } from './setup-preview.js';
import { newTableBlock } from './setup-new-table.js';
import { browserZone } from '../bar/zone.js';

const failureKey = failure => /(attr|col)\.error\.\w+|valueLogo\.\w+|setup\.specialTable/.exec(String(failure?.message ?? ''))?.[0] ?? refusalReason(failure);

// source : la source de Grist (state, tables(), columnsOf(), propose(), attributeOrder(), saveSetup(brouillon), createTable(), undoTable()) ; onSaved(fait) : { undo, redo } pour la
// pile de la coquille.
// directories() : les annuaires que GFS dit (promesse, refusée hors de GFS) : proposés d'abord comme table de valeurs, et pour « Nouvel attribut › Personne » ;
// places() : ses tables de lieux (consigne 017), pour « Nouvel attribut › Lieu ».
// images : { load(id), preview(fichier) } (attachment-images.js) pour les logos des valeurs tapées ; null hors de Grist.
const absent = async () => { throw new Error('GFS absent'); };
export function createSetupWindow({ I18n, source, onSaved = () => {}, directories = absent, places = absent, images = null }) {
  const t = (key, vars) => I18n.t(key, vars);
  const win = ModalBase.create({ id: 'app-setup-window', titleId: 'app-setup-title', size: 'lg' });
  const { cancel, ok } = win.addButtons();
  cancel.addEventListener('click', () => win.hide());
  let draft = null;
  let tab = 'create';
  let picked = [];
  let busy = false;
  // Les annuaires et les tables de lieux de GFS, lus à l'ouverture (linked-values.js, Personne et Lieu) ; aucun hors de GFS.
  let dirs = [];
  let lists = { people: WAITING, places: WAITING };
  const errorLine = h('p', { class: 'attr-error', role: 'alert' });
  // La raison d'un refus se dit au bas du corps, qui défile : elle est amenée dans la vue (recette du 04/12 : le clic sur « Enregistrer » grisé paraissait mort).
  const say = key => { errorLine.textContent = key ? t(key) : ''; errorLine.hidden = !key; if (key) errorLine.scrollIntoView?.({ block: 'nearest' }); };
  // La raison d'un choix grisé de la carte choisie (recette du 04/12 : elle s'écrivait au bas de la fenêtre, hors de la vue) : juste sous la carte, et amenée dans la vue.
  const detailReason = h('p', { class: 'attr-error setup-detail-reason', role: 'status', hidden: true });
  const refuse = text => { detailReason.textContent = text ?? ''; detailReason.hidden = !text; if (text) detailReason.scrollIntoView?.({ block: 'nearest' }); };
  const values = createValuesEditor({ t, onChange: text => change({ values: parseValues(text) }), onEnter: () => {} });

  const columns = () => source.columnsOf(draft.tableId);
  // Les lignes de la table choisie (l'aperçu, et « vide » ou non pour Supprimer) : lues à l'ouverture et à chaque changement de table.
  let sample = { tableId: null, rows: [] };
  const rows = () => (sample.tableId === draft.tableId ? sample.rows : []);
  async function loadRows(tableId) {
    if (!tableId || sample.tableId === tableId) return;
    try { sample = { tableId, rows: (await source.tableRows?.(tableId)) ?? [] }; } catch (failure) { sample = { tableId, rows: [] }; }
    if (win.isOpen() && draft?.tableId === tableId) fill();
  }
  // Une carte choisie : son détail vient sous les cartes ; on l'amène à l'écran (le panneau ne fait que 400 px de haut).
  const update = next => {
    const picked = next.selected && next.selected !== draft?.selected;
    draft = next;
    say(null);
    fill();
    loadRows(draft.tableId);
    if (picked) win.body.querySelector('.setup-detail')?.scrollIntoView?.({ block: 'nearest' });
  };
  const change = edit => { draft = editAttribute(draft, draft.selected, edit); say(null); refreshOk(); };

  // Dans un agenda, la pastille est grisée : sa raison se dit juste sous elle, pas au bas de la fenêtre où elle ne se voyait pas (recette du 04/12).
  const tableWhy = h('p', { class: 'attr-note setup-table-why', role: 'status', hidden: true });
  function chooseTable(anchor) {
    if (source.state.scope) { tableWhy.textContent = t('setup.tableAgenda'); tableWhy.hidden = false; return; }
    openMenu({ anchor, id: 'app-setup-tables', label: t('col.table'), items: source.tables().map(id => ({ id, label: id === source.state.sectionTable ? `${id} (${t('col.viewTable')})` : id, current: id === draft.tableId, onPick: () => update(fresh(id)) })) });
  }

  // « Créer la table Événements » (setup-new-table.js) : la création, puis « Annuler la création », qui revient à la table d'avant.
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
      update(fresh(made.tableId));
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
      update(fresh(back));
    } catch (failure) {
      note = { key: /table remplie/.test(String(failure?.message)) ? 'col.new.filled' : refusalReason(failure), vars };
      fill();
    }
  }
  const newTable = () => (source.state.scope ? '' : newTableBlock({ source, t, language: I18n.language, created, note, onCreate: createTable, onUndo: undoTable }));

  function detail(cardsByKey) {
    const key = draft.selected;
    if (!key) return [];
    if (key === 'new') {
      const free = freeColumns(draft, columns()).map(c => ({ ...c, kind: kindOf(c) }));
      return newDetail({ t, tab, free, picked, reasonOf: kindProblem, onRefused: refuse, onTab: next => { tab = next; fill(); },
        onKind: tpl => update(addCreated(draft, tpl, { name: t(`attr.tpl.${tpl.id}.name`), values: tpl.withValues ? t(`attr.tpl.${tpl.id}.values`) : '', directory: tpl.directory ? lists[tpl.directory].list[0] ?? null : null })),
        onPickFree: id => { picked = picked.includes(id) ? picked.filter(x => x !== id) : [...picked, id]; fill(); }, onUse: () => { const next = useColumns(draft, picked); picked = []; update({ ...next, selected: null }); } });
    }
    const info = cardsByKey.get(key);
    if (!info) return [];
    if (info.role) {
      const readOnly = verify(draft.mapping, columns()).readOnly.some(r => r.role === info.role);
      return roleDetail(info, { t, columns: columns(), mapping: draft.mapping, readOnly, onRole: (role, colId) => update(setRole(draft, role, colId)), onRefused: refuse });
    }
    if (info.values) values.set(info.values.join(', '));
    // Les filtres (presentation.js) : la liste enregistrée, sinon tous les attributs qui peuvent l'être, dans l'ordre de la fiche.
    const filterable = [...cardsByKey.values()].filter(card => !card.role && FILTER_KINDS.includes(card.kind)).map(card => card.colId ?? card.key);
    const id = info.colId ?? info.key;
    const filtered = Array.isArray(draft.presentation.side) ? draft.presentation.side.includes(id) : filterable.includes(id);
    return attributeDetail(info, { t, table: draft.tableId, inAgenda: Boolean(source.state.scope), rows: rows(), isType: Boolean(info.colId) && draft.mapping.color === info.colId, values: info.values ? values : null,
      presentation: draft.presentation, typeId: draft.mapping.color ?? null, typeLabel: [...cardsByKey.values()].find(card => card.colId && card.colId === draft.mapping.color)?.label ?? null, tables: source.state.model?.tables ?? {}, filtered,
      typedLogos: typedLogosRow(info, { t, current: source.state.attributeLogos?.get(id) ?? new Map(), chosen: draft.valueLogos?.[id] ?? {}, images, onRefused: refuse,
        onLogo: (value, file) => update(setValueLogo(draft, id, value, file)) }),
      linking: typed => linkedRow({ t, linked: info.linked, typed, tables: source.state.model?.tables ?? {}, onRefused: refuse, onLink: linked => { change({ linked }); fill(); },
        targets: linkTargets({ tables: source.state.model?.tables ?? {}, eventsTable: draft.tableId, directories: dirs }) }),
      picking: info.created?.template.directory ? listRow({ t, list: lists[info.created.template.directory].list, chosen: info.created.directory, id: 'setup-directory',
        word: info.created.template.directory === 'places' ? 'attr.placesTable' : 'attr.directory', onPick: entry => { change({ directory: entry }); fill(); } }) : null,
      visibility: draft.visibility, rights: source.rights?.() ?? null, onVisibility: value => update(setAttributeVisibility(draft, id, value)),
      onRename: name => { change({ label: name }); later(); }, onType: on => update(setRole(draft, 'color', on ? info.colId : null)), onRemove: () => update(removeAttribute(draft, key)),
      onKind: kind => update(editAttribute(draft, key, { kind })), onFilter: on => update(setPresentation(draft, withFilter(draft.presentation, id, on, filterable))),
      onDisplay: mode => update(setPresentation(draft, withDisplay(draft.presentation, id, mode))),
      onPlace: place => update(setPresentation(draft, withPlace(draft.presentation, id, place, draft.mapping.color ?? null))),
      onValueLogos: column => update(setPresentation(draft, withValueLogos(draft.presentation, id, column))), onRefused: refuse });
  }

  // Pourquoi une sorte de « Nouvel attribut » est grisée : Personne et Lieu attendent GFS, un Macro-événement sa table (kind-lists.js) ; une Action et un Macro-événement se créent
  // par leurs propres gestes dans la table lue, prête (setup-source.js).
  function kindProblem(template) {
    const tables = source.state.model?.tables ?? {};
    const own = kindReason(template, lists, macrosInfo(tables));
    if (own || !isSpecial(template)) return own;
    return source.addSpecial && source.state.status === 'ready' && draft.tableId === source.state.tableId ? null : 'setup.specialTable';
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

  function refreshOk() {
    const problem = draftProblem(draft, columns(), rows());
    ok.setAttribute('aria-disabled', String(Boolean(problem) || busy));
    ok.title = problem ? t(problem) : '';
  }

  // Le nom se prend au « change », au moment où la souris appuie sur la carte suivante : redessiner tout de suite perdait ce clic. Le dessin attend le clic (qui redessine), ou un instant.
  let pending = null;
  const later = () => { clearTimeout(pending); pending = setTimeout(() => { if (win.isOpen()) fill(); }, 400); };
  function fill() {
    clearTimeout(pending);
    const name = source.state.agenda?.name ?? draft.tableId;
    win.title.textContent = name ? t('setup.title', { name }) : t('setup.titleNone');
    cancel.textContent = t('app.cancel');
    ok.textContent = t('setup.save');
    const roles = roleCards(draft, columns());
    const attributes = attributeCards(draft, columns(), rows());
    const byKey = new Map([...roles, ...attributes].map(info => [info.key, info]));
    const pick = key => update(selectCard(draft, key));
    const table = h('button', { type: 'button', class: 'app-chip setup-table', id: 'setup-table', dataset: { table: draft.tableId ?? '' }, 'aria-haspopup': 'menu', title: source.state.scope ? t('setup.tableAgenda') : t('setup.tableTip'), 'aria-disabled': source.state.scope ? 'true' : undefined },
      source.state.scope ? t('setup.tableOfAgenda', { name: source.state.agenda?.name ?? '' }) : draft.tableId ? t('setup.table', { table: draft.tableId }) : t('setup.tableNone'));
    tableWhy.hidden = true;
    refuse('');
    table.addEventListener('click', () => chooseTable(table));
    const row = sampleRow(rows(), draft.mapping.title, attributes.map(a => a.colId).filter(Boolean));
    win.body.replaceChildren(
      h('p', { class: 'attr-intro' }, t('setup.intro')), h('div', { class: 'setup-top' }, table, newTable()), tableWhy,
      h('h3', { class: 'setup-heading' }, t('setup.essentials')),
      h('div', { class: 'attr-grid setup-grid', role: 'group', 'aria-label': t('setup.essentials') }, roles.map(info => roleCard(info, { t, selected: draft.selected, onPick: pick }))),
      h('h3', { class: 'setup-heading' }, t('setup.attributes')),
      h('div', { class: 'attr-grid setup-grid', role: 'group', 'aria-label': t('setup.attributes') }, attributes.map(info => attributeCard(info, { t, selected: draft.selected, onPick: pick, typeId: draft.mapping.color })), newCard({ t, selected: draft.selected, onPick: pick })),
      h('div', { class: 'setup-detail' }, ...detail(byKey), detailReason),
      h('h3', { class: 'setup-heading' }, t('setup.preview')),
      previewBlock({ t, cards: attributes, row, titleId: draft.mapping.title, onMove: (key, to, keyboard) => { update(moveAttribute(draft, key, to)); if (keyboard) win.body.querySelector(`.setup-preview-row[data-key="${key}"]`)?.focus(); } }),
      errorLine);
    refreshOk();
  }

  async function save() {
    if (busy) return;
    const problem = draftProblem(draft, columns(), rows());
    if (problem) { say(problem); return; }
    busy = true;
    refreshOk();
    try {
      const made = await source.saveSetup(draft);
      win.hide();
      onSaved(made);
    } catch (failure) {
      say(failureKey(failure));
    } finally {
      busy = false;
      if (win.isOpen()) refreshOk();
    }
  }
  ok.addEventListener('click', save);

  return {
    open() {
      draft = fresh(source.state.tableId ?? source.tables()[0] ?? null);
      sample = { tableId: null, rows: [] };
      loadRows(draft.tableId);
      tab = 'create';
      picked = [];
      created = null;
      note = null;
      askLists();
      say(null);
      fill();
      win.show();
    },
    isOpen: () => win.isOpen(),
    close: () => win.hide(),
    retranslate() { if (win.isOpen()) fill(); },
  };
}
