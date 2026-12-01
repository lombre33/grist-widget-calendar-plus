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

// actions : { addAttribute: { open(), problem() } | null, removeAttribute(column) | null } (rien hors de Grist : les lignes restent, grisées).
export function createSidePanel({ I18n, storage, onFilters = () => {}, onGoTo = () => {}, onOpenColumns = null, actions = {} }) {
  const t = (key, vars) => I18n.t(key, vars);
  const element = h('aside', { id: 'side', class: 'side', 'aria-label': t('side.label') });
  let filters = emptyFilters();
  // Les rubriques ouvertes ou repliées par la personne ({ clé: true | false } ; sans choix, plus de huit cases commencent repliées), et celles qu'elle a masquées.
  const choices = readStore(storage, SECTIONS_KEY, isPlainObject, {});
  const hidden = new Set(readStore(storage, HIDDEN_KEY, isTextList, []));
  let data = { table: null, rowCount: 0, attributes: [], rows: [], labels: new Map(), view: 'mois', current: null, today: null, create: null };
  let month = null;
  // Le champ de recherche est construit une fois : le redessiner ferait perdre la frappe en cours.
  const searchField = h('input', { type: 'search', class: 'side-search-input', on: { input: () => { filters = { ...filters, query: searchField.value }; onFilters(filters); renderSections(); } } });
  // « Créer » en tête du volet quand la barre de l'hôte est là (lot C) : grisé avec sa raison en lecture seule.
  const createSlot = h('div', { class: 'side-create-slot' });
  const monthSlot = h('div', { class: 'side-month-slot' });
  const body = h('div', { class: 'side-sections' });
  // La recherche reste en haut, à côté du bouton ☰ ; le reste défile dessous.
  element.append(h('label', { class: 'side-search' }, h('span', { class: 'side-icon side-icon-search', 'aria-hidden': 'true' }), searchField), h('div', { class: 'side-scroll' }, createSlot, monthSlot, body));

  const changeFilters = next => { filters = next; onFilters(filters); render(); };
  const shown = () => data.attributes.filter(column => !hidden.has(column.id));
  const setHidden = change => { change(); writeStore(storage, HIDDEN_KEY, [...hidden]); changeFilters(keepColumns(filters, shown().map(c => c.id))); };

  function monthBlock() {
    const shown = month ?? data.current ?? data.today;
    if (!shown) return null;
    return monthView({ t, language: I18n.language, shown, data,
      onShift: n => { month = shiftMonth(shown, n); render(); },
      onPick: day => { month = null; onGoTo(day); } });
  }

  function section(key, title, rows, { badge = 0, openByDefault = true, more = null } = {}) {
    const open = typeof choices[key] === 'boolean' ? choices[key] : openByDefault;
    return sectionView({ key, title, rows, badge, open, more, onToggle: () => { choices[key] = !open; writeStore(storage, SECTIONS_KEY, choices); renderSections(); } });
  }

  const agendaSection = () => (data.table ? section('agendas', t('side.agendas'), [agendaLine({ t, table: data.table, rowCount: data.rowCount, onOpenColumns })]) : null);

  function periodSection() {
    const row = checkbox({ label: t('side.upcoming'), sub: t('side.upcomingSub'), on: filters.upcoming, focus: 'upcoming', onClick: () => changeFilters({ ...filters, upcoming: !filters.upcoming }) });
    return section('period', t('side.period'), [row], { badge: filters.upcoming ? 1 : 0 });
  }

  function attributeSection(column) {
    const { rows, badge, count } = rubricRows({ column, data, filters, t, onFilters: changeFilters });
    const more = rubricMore({ column, t, onHide: colId => setHidden(() => hidden.add(colId)), onRemove: actions.removeAttribute ?? null });
    return section(`attr:${column.id}`, column.label, rows, { badge, openByDefault: count <= MANY_VALUES, more });
  }

  function renderSections() {
    const count = activeCount(filters);
    const masked = data.attributes.filter(column => hidden.has(column.id));
    const hint = data.table && !data.attributes.length ? h('p', { class: 'side-hint' }, t('side.noAttributes')) : null;
    const clear = count ? h('button', { type: 'button', class: 'side-clear', on: { click: () => { searchField.value = ''; changeFilters(emptyFilters()); searchField.focus(); } } }, t('side.clear', { n: count })) : null;
    const extra = data.table ? [hint, hiddenLine({ columns: masked, t, onShowAll: () => setHidden(() => masked.forEach(c => hidden.delete(c.id))) }), addLine({ t, addAttribute: actions.addAttribute ?? null })] : [];
    redraw(body, [agendaSection(), periodSection(), ...shown().map(attributeSection), ...extra, clear]);
  }

  function createButton() {
    const create = data.create;
    if (!create) return null;
    const button = h('button', { type: 'button', class: 'side-create', id: 'side-create', 'aria-disabled': create.disabled ? 'true' : 'false', title: create.disabled ? create.reason : create.title,
      on: { click: () => (create.disabled ? reason.show(create.reason) : create.onClick(button)) } }, h('span', { class: 'side-icon side-icon-plus', 'aria-hidden': 'true' }), create.label);
    return button;
  }
  const reason = (() => {
    const line = h('p', { class: 'side-hint side-create-why', role: 'status' });
    line.hidden = true;
    return { line, show: text => { line.textContent = text ?? ''; line.hidden = !text; } };
  })();

  function render() {
    element.setAttribute('aria-label', t('side.label'));
    redraw(createSlot, [createButton(), data.create?.disabled ? reason.line : null]);
    searchField.placeholder = t('side.search');
    searchField.setAttribute('aria-label', t('side.searchLabel'));
    if (searchField.value !== filters.query) searchField.value = filters.query;
    redraw(monthSlot, [monthBlock()]);
    renderSections();
  }

  render();
  return {
    element,
    get filters() { return filters; },
    // La recherche de la barre de l'hôte (lot C) : la même que celle du volet.
    get query() { return filters.query; },
    setQuery(text) {
      if (text === filters.query) return;
      filters = { ...filters, query: String(text ?? '') };
      if (searchField.value !== filters.query) searchField.value = filters.query;
      onFilters(filters);
      renderSections();
    },
    // L'hôte donne ce qu'il sait ; les cases d'une colonne qui n'est plus une rubrique tombent (et l'hôte en est prévenu).
    update(next) {
      data = { ...data, ...next };
      const kept = keepColumns(filters, shown().map(c => c.id));
      const changed = JSON.stringify(kept.picked) !== JSON.stringify(filters.picked);
      filters = kept;
      if (changed) onFilters(filters);
      render();
    },
    retranslate() { render(); },
  };
}
