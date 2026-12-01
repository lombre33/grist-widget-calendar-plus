// La colonne de gauche (maquette v4.1, docs/plan.md section 8, lots A et A2) : la recherche, le mini-mois, l'agenda relié, « À venir seulement », une rubrique par attribut (avec son
// menu « … ») et « Ajouter un attribut ». Elle ne lit ni n'écrit Grist : l'hôte lui donne la table, les attributs et les lignes, reçoit les filtres (`onFilters`), le jour choisi
// (`onGoTo`), et fait les gestes sur les attributs (`actions`). Ses choix d'affichage (rubriques repliées ou masquées) restent dans le navigateur de la personne, par le stockage du kit.
import { h } from '../../kit/js/dom.js';
import { activeCount, emptyFilters, keepColumns } from './filters.js';
import { shiftMonth } from './month.js';
import { addLine, hiddenLine, rubricMore, rubricRows } from './rubrics.js';
import { isPlainObject, isTextList, readStore, writeStore } from './store.js';
import { agendaLine, checkbox, monthView, sectionView } from './views.js';

const SECTIONS_KEY = 'cal_side_sections';
const HIDDEN_KEY = 'cal_side_hidden';
const MANY_VALUES = 8;

// Redessiner un bloc sans perdre la place du clavier : l'élément qui avait le focus est retrouvé par sa clé `data-focus`.
function redraw(container, children) {
  const active = container.contains(document.activeElement) ? document.activeElement.dataset?.focus : null;
  container.replaceChildren(...children.filter(Boolean));
  if (active) [...container.querySelectorAll('[data-focus]')].find(el => el.dataset.focus === active)?.focus();
}

// Les morceaux du volet, sur `panel` : ce que l'hôte a donné (`known`), les filtres, les rubriques ouvertes ou masquées, et les gestes qui redessinent (createSidePanel).
function monthBlock(panel) {
  const shown = panel.month ?? panel.known.current ?? panel.known.today;
  if (!shown) return null;
  return monthView({ t: panel.t, language: panel.I18n.language, shown, data: panel.known,
    onShift: n => { panel.month = shiftMonth(shown, n); panel.render(); },
    onPick: day => { panel.month = null; panel.onGoTo(day); } });
}

function section(panel, key, title, rows, { badge = 0, openByDefault = true, more = null } = {}) {
  const open = typeof panel.choices[key] === 'boolean' ? panel.choices[key] : openByDefault;
  const onToggle = () => { panel.choices[key] = !open; writeStore(panel.storage, SECTIONS_KEY, panel.choices); panel.renderSections(); };
  return sectionView({ key, title, rows, badge, open, more, onToggle });
}

function agendaSection(panel) {
  const { known, t } = panel;
  return known.table ? section(panel, 'agendas', t('side.agendas'), [agendaLine({ t, table: known.table, rowCount: known.rowCount, onOpenColumns: panel.onOpenColumns })]) : null;
}

function periodSection(panel) {
  const { filters, t } = panel;
  const row = checkbox({ label: t('side.upcoming'), sub: t('side.upcomingSub'), on: filters.upcoming, focus: 'upcoming', onClick: () => panel.changeFilters({ ...filters, upcoming: !filters.upcoming }) });
  return section(panel, 'period', t('side.period'), [row], { badge: filters.upcoming ? 1 : 0 });
}

function attributeSection(panel, column) {
  const { t } = panel;
  const { rows, badge, count } = rubricRows({ column, data: panel.known, filters: panel.filters, t, onFilters: next => panel.changeFilters(next) });
  const more = rubricMore({ column, t, onHide: colId => panel.setHidden(() => panel.hidden.add(colId)), onRemove: panel.actions.removeAttribute ?? null });
  return section(panel, `attr:${column.id}`, column.label, rows, { badge, openByDefault: count <= MANY_VALUES, more });
}

// Sous les rubriques : l'aide quand la table n'a aucun attribut, les rubriques masquées, « Ajouter un attribut », et « Effacer les filtres » quand il y en a.
function footLines(panel, searchField) {
  const { known, t, filters } = panel;
  const count = activeCount(filters);
  const masked = known.attributes.filter(column => panel.hidden.has(column.id));
  const clear = count ? h('button', { type: 'button', class: 'side-clear', on: { click: () => { searchField.value = ''; panel.changeFilters(emptyFilters()); searchField.focus(); } } }, t('side.clear', { n: count })) : null;
  if (!known.table) return [clear];
  const hint = known.attributes.length ? null : h('p', { class: 'side-hint' }, t('side.noAttributes'));
  return [hint, hiddenLine({ columns: masked, t, onShowAll: () => panel.setHidden(() => masked.forEach(c => panel.hidden.delete(c.id))) }), addLine({ t, addAttribute: panel.actions.addAttribute ?? null }), clear];
}

// « Créer » en tête du volet quand la barre de l'hôte est là (lot C) : grisé avec sa raison en lecture seule, dite dessous au clic.
function createArea() {
  const slot = h('div', { class: 'side-create-slot' });
  const why = h('p', { class: 'side-hint side-create-why', role: 'status' });
  why.hidden = true;
  const explain = text => { why.textContent = text ?? ''; why.hidden = !text; };
  return {
    slot,
    render(create) {
      if (!create) { redraw(slot, []); return; }
      const button = h('button', { type: 'button', class: 'side-create', id: 'side-create', 'aria-disabled': create.disabled ? 'true' : 'false', title: create.disabled ? create.reason : create.title,
        on: { click: () => (create.disabled ? explain(create.reason) : create.onClick(button)) } }, h('span', { class: 'side-icon side-icon-plus', 'aria-hidden': 'true' }), create.label);
      redraw(slot, [button, create.disabled ? why : null]);
    },
  };
}

// actions : { addAttribute: { open(), problem() } | null, removeAttribute(column) | null } (rien hors de Grist : les lignes restent, grisées).
export function createSidePanel({ I18n, storage, onFilters = () => {}, onGoTo = () => {}, onOpenColumns = null, actions = {} }) {
  const t = (key, vars) => I18n.t(key, vars);
  const element = h('aside', { id: 'side', class: 'side', 'aria-label': t('side.label') });
  // Les rubriques ouvertes ou repliées par la personne ({ clé: true | false } ; sans choix, plus de huit cases commencent repliées), et celles qu'elle a masquées.
  const panel = {
    t, I18n, storage, actions, onGoTo, onOpenColumns, filters: emptyFilters(), month: null,
    known: { table: null, rowCount: 0, attributes: [], rows: [], labels: new Map(), view: 'mois', current: null, today: null, create: null },
    choices: readStore(storage, SECTIONS_KEY, isPlainObject, {}), hidden: new Set(readStore(storage, HIDDEN_KEY, isTextList, [])),
  };
  const shown = () => panel.known.attributes.filter(column => !panel.hidden.has(column.id));
  // Le champ de recherche est construit une fois : le redessiner ferait perdre la frappe en cours.
  const searchField = h('input', { type: 'search', class: 'side-search-input', on: { input: () => { panel.filters = { ...panel.filters, query: searchField.value }; onFilters(panel.filters); panel.renderSections(); } } });
  const createSlot = createArea();
  const monthSlot = h('div', { class: 'side-month-slot' });
  const body = h('div', { class: 'side-sections' });
  // La recherche reste en haut, à côté du bouton ☰ ; le reste défile dessous.
  element.append(h('label', { class: 'side-search' }, h('span', { class: 'side-icon side-icon-search', 'aria-hidden': 'true' }), searchField), h('div', { class: 'side-scroll' }, createSlot.slot, monthSlot, body));

  panel.changeFilters = next => { panel.filters = next; onFilters(next); panel.render(); };
  panel.setHidden = change => { change(); writeStore(storage, HIDDEN_KEY, [...panel.hidden]); panel.changeFilters(keepColumns(panel.filters, shown().map(c => c.id))); };
  panel.renderSections = () => redraw(body, [agendaSection(panel), periodSection(panel), ...shown().map(column => attributeSection(panel, column)), ...footLines(panel, searchField)]);
  panel.render = () => {
    element.setAttribute('aria-label', t('side.label'));
    createSlot.render(panel.known.create);
    searchField.placeholder = t('side.search');
    searchField.setAttribute('aria-label', t('side.searchLabel'));
    if (searchField.value !== panel.filters.query) searchField.value = panel.filters.query;
    redraw(monthSlot, [monthBlock(panel)]);
    panel.renderSections();
  };

  panel.render();
  return {
    element,
    get filters() { return panel.filters; },
    // La recherche de la barre de l'hôte (lot C) : la même que celle du volet.
    get query() { return panel.filters.query; },
    setQuery(text) {
      if (text === panel.filters.query) return;
      panel.filters = { ...panel.filters, query: String(text ?? '') };
      if (searchField.value !== panel.filters.query) searchField.value = panel.filters.query;
      onFilters(panel.filters);
      panel.renderSections();
    },
    // L'hôte donne ce qu'il sait ; les cases d'une colonne qui n'est plus une rubrique tombent (et l'hôte en est prévenu).
    update(next) {
      panel.known = { ...panel.known, ...next };
      const kept = keepColumns(panel.filters, shown().map(c => c.id));
      const changed = JSON.stringify(kept.picked) !== JSON.stringify(panel.filters.picked);
      panel.filters = kept;
      if (changed) onFilters(kept);
      panel.render();
    },
    retranslate() { panel.render(); },
  };
}
