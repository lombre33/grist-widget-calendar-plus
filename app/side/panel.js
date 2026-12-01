// La colonne de gauche (maquette v4.1, docs/plan.md section 8, lot A) : la recherche, le mini-mois, l'agenda relié, « À venir seulement » et une rubrique par attribut.
// Elle ne lit ni n'écrit Grist : l'hôte lui donne la table, les attributs et les lignes, et reçoit les filtres (`onFilters`) et le jour choisi (`onGoTo`). Ses choix d'affichage
// (ouverte ou non, rubriques repliées) restent dans le navigateur de la personne, par le stockage du kit.
import { h } from '../../kit/js/dom.js';
import { valuesOf } from './attributes.js';
import { activeCount, emptyFilters, keepColumns, togglePick } from './filters.js';
import { shiftMonth } from './month.js';
import { agendaLine, checkbox, monthView, sectionView } from './views.js';

const SECTIONS_KEY = 'cal_side_sections';
const MANY_VALUES = 8;

// Les rubriques que la personne a ouvertes ou repliées elle-même : { clé: true | false }. Sans choix, une rubrique de plus de huit cases commence repliée.
function readChoices(storage) {
  try {
    const value = JSON.parse(storage.get(SECTIONS_KEY) ?? '{}');
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch (error) {
    return {};
  }
}

function writeChoices(storage, choices) {
  try { storage.set(SECTIONS_KEY, JSON.stringify(choices)); } catch (error) { /* le navigateur refuse : le choix vaut pour cette visite */ }
}

// Redessiner un bloc sans perdre la place du clavier : l'élément qui avait le focus est retrouvé par sa clé `data-focus`.
function redraw(container, children) {
  const active = container.contains(document.activeElement) ? document.activeElement.dataset?.focus : null;
  container.replaceChildren(...children.filter(Boolean));
  if (active) [...container.querySelectorAll('[data-focus]')].find(el => el.dataset.focus === active)?.focus();
}

export function createSidePanel({ I18n, storage, onFilters = () => {}, onGoTo = () => {}, onOpenColumns = null }) {
  const t = (key, vars) => I18n.t(key, vars);
  const element = h('aside', { id: 'side', class: 'side', 'aria-label': t('side.label') });
  let filters = emptyFilters();
  const choices = readChoices(storage);
  let data = { table: null, rowCount: 0, attributes: [], rows: [], labels: new Map(), view: 'mois', current: null, today: null };
  let month = null;
  // Le champ de recherche est construit une fois : le redessiner ferait perdre la frappe en cours.
  const searchField = h('input', { type: 'search', class: 'side-search-input', on: { input: () => { filters = { ...filters, query: searchField.value }; onFilters(filters); renderSections(); } } });
  const monthSlot = h('div', { class: 'side-month-slot' });
  const body = h('div', { class: 'side-sections' });
  // La recherche reste en haut, à côté du bouton ☰ ; le reste défile dessous.
  element.append(h('label', { class: 'side-search' }, h('span', { class: 'side-icon side-icon-search', 'aria-hidden': 'true' }), searchField), h('div', { class: 'side-scroll' }, monthSlot, body));

  const changeFilters = next => { filters = next; onFilters(filters); render(); };

  function monthBlock() {
    const shown = month ?? data.current ?? data.today;
    if (!shown) return null;
    return monthView({ t, language: I18n.language, shown, data,
      onShift: n => { month = shiftMonth(shown, n); render(); },
      onPick: day => { month = null; onGoTo(day); } });
  }

  function section(key, title, rows, { badge = 0, openByDefault = true } = {}) {
    const open = typeof choices[key] === 'boolean' ? choices[key] : openByDefault;
    return sectionView({ key, title, rows, badge, open, onToggle: () => { choices[key] = !open; writeChoices(storage, choices); renderSections(); } });
  }

  const agendaSection = () => (data.table ? section('agendas', t('side.agendas'), [agendaLine({ t, table: data.table, rowCount: data.rowCount, onOpenColumns })]) : null);

  function periodSection() {
    const row = checkbox({ label: t('side.upcoming'), sub: t('side.upcomingSub'), on: filters.upcoming, focus: 'upcoming', onClick: () => changeFilters({ ...filters, upcoming: !filters.upcoming }) });
    return section('period', t('side.period'), [row], { badge: filters.upcoming ? 1 : 0 });
  }

  function attributeSection(column) {
    const words = { yes: t('side.yes'), no: t('side.no'), blank: t('side.blank') };
    const values = valuesOf(column, data.rows, { labels: data.labels.get(column.id), words });
    const picked = filters.picked[column.id] ?? [];
    const rows = values.length
      ? values.map(v => checkbox({ label: v.label, on: picked.includes(v.key), swatch: v.fill, ink: v.text, focus: `${column.id}|${v.key}`, onClick: () => changeFilters(togglePick(filters, column.id, v.key)) }))
      : [h('p', { class: 'side-empty' }, t('side.noValue'))];
    return section(`attr:${column.id}`, column.label, rows, { badge: picked.length, openByDefault: values.length <= MANY_VALUES });
  }

  function renderSections() {
    const count = activeCount(filters);
    const attributes = data.attributes.map(attributeSection);
    const hint = data.table && !data.attributes.length ? h('p', { class: 'side-hint' }, t('side.noAttributes')) : null;
    const clear = count ? h('button', { type: 'button', class: 'side-clear', on: { click: () => { searchField.value = ''; changeFilters(emptyFilters()); searchField.focus(); } } }, t('side.clear', { n: count })) : null;
    redraw(body, [agendaSection(), periodSection(), ...attributes, hint, clear]);
  }

  function render() {
    element.setAttribute('aria-label', t('side.label'));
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
    // L'hôte donne ce qu'il sait ; les cases d'une colonne qui n'est plus une rubrique tombent (et l'hôte en est prévenu).
    update(next) {
      data = { ...data, ...next };
      const kept = keepColumns(filters, data.attributes.map(c => c.id));
      const changed = JSON.stringify(kept.picked) !== JSON.stringify(filters.picked);
      filters = kept;
      if (changed) onFilters(filters);
      render();
    },
    retranslate() { render(); },
  };
}
