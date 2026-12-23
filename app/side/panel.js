// La colonne de gauche (maquette v4.1, docs/plan.md section 8, lots A et A2) : la recherche, le mini-mois, l'agenda relié, « À venir seulement », une rubrique par attribut (avec son
// menu « … ») et « Ajouter un attribut ». Elle ne lit ni n'écrit Grist : l'hôte lui donne la table, les attributs et les lignes, reçoit les filtres (`onFilters`), le jour choisi
// (`onGoTo`), et fait les gestes sur les attributs (`actions`). Ses choix d'affichage (rubriques repliées ou masquées) restent dans le navigateur de la personne, par le stockage du kit.
import { h } from '../../kit/js/dom.js';
import { reasonLine } from '../reason.js';
import { activeCount, emptyFilters, keepColumns, parkColumns } from './filters.js';
import { emptyColumns, filterGroups } from './filter-groups.js';
import { shiftMonth } from './month.js';
import { addAgendaLine, agendaGroupTitle, agendaRow } from './agenda-lines.js';
import { HIDDEN_AGENDAS_KEY, agendaList } from './agendas.js';
import { hasValue } from './attributes.js';
import { emptyLine, hiddenLine, rubricMore, rubricRows } from './rubrics.js';
import { isPlainObject, isTextList, readStore, writeStore } from './store.js';
import { checkbox, monthView, sectionView } from './views.js';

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

// Les agendas : la table lue (ou les agendas du document, rangés par origine dans GFS), les tables superposées, les agendas en lien ; chacun se cache pour soi (sa case) et prend sa
// couleur (son menu). Un agenda du document s'affiche ou se retire de l'affichage par sa case (`actions.agendas.show`). Le badge compte les agendas cachés (pas les agendas du
// document qu'on n'a pas cochés : ne pas les afficher est l'habitude).
function agendaSection(panel) {
  const { known, t } = panel;
  if (!known.table) return null;
  const list = agendaList({ table: known.table, rowCount: known.rowCount, ...known.agendaSource, hidden: [...panel.hiddenAgendas] });
  const actions = { ...(panel.actions.agendas ?? {}), columns: panel.onOpenColumns, columnsProblem: panel.actions.columnsProblem ?? null, card: panel.actions.card ?? null };
  // La case d'un agenda : l'agenda ouvert (celui que la page règle) reste affiché, sa case cache ou montre ses événements, comme avant le lot 1 ; un autre agenda du document
  // s'affiche ou se retire (pour la visite), et perd d'abord le « caché » qu'il avait quand il était l'agenda ouvert.
  const toggle = agenda => {
    if (agenda.kind !== 'agenda' || agenda.open) return panel.toggleAgenda(agenda.key);
    if (panel.hiddenAgendas.has(agenda.key)) panel.toggleAgenda(agenda.key);
    return actions.show?.(agenda.id, !agenda.shown);
  };
  const titled = new Set(list.filter(agenda => agenda.kind === 'agenda').map(agenda => agenda.group.key)).size > 1;
  const rows = list.flatMap((agenda, i) => {
    const row = agendaRow({ agenda, t, actions, onToggle: () => toggle(agenda) });
    const starts = titled && agenda.kind === 'agenda' && list[i - 1]?.group?.key !== agenda.group.key;
    return starts ? [agendaGroupTitle({ group: agenda.group, t }), row] : [row];
  });
  const badge = list.filter(agenda => !agenda.shown && (agenda.kind !== 'agenda' || agenda.open)).length;
  return section(panel, 'agendas', t('side.agendas'), [...rows, addAgendaLine({ t, actions })], { badge });
}

// « Masquer ce qui est passé » : une case seule, sans rubrique (l'ancienne rubrique « Période » n'avait qu'elle et son nom ne disait rien, retour du 03/12).

// Une rubrique se montre quand une ligne a une valeur, ou quand une de ses cases est cochée (pour pouvoir la décocher).
const isFilled = (panel, column) => hasValue(column, panel.known.rows) || Boolean(panel.filters.picked[column.id]?.length);

function attributeSection(panel, column) {
  const { t } = panel;
  const { rows, badge, count } = rubricRows({ column, data: panel.known, filters: panel.filters, t, onFilters: next => panel.changeFilters(next) });
  const more = rubricMore({ column, t, onHide: colId => panel.setHidden(() => panel.hidden.add(colId)), onRemove: panel.actions.removeAttribute ?? null,
    removeProblem: panel.actions.removeProblem ?? (() => null) });
  return section(panel, `attr:${column.id}`, column.label, rows, { badge, openByDefault: count <= MANY_VALUES, more });
}

// Sous les rubriques : l'aide quand la table n'a aucun attribut, les rubriques masquées, « Ajouter un attribut », et « Effacer les filtres » quand il y en a.
function footLines(panel, searchField) {
  const { known, t, filters } = panel;
  const count = activeCount(filters);
  const masked = known.attributes.filter(column => panel.hidden.has(column.id));
  const empties = known.layout ? emptyColumns(panel) : known.attributes.filter(column => !panel.hidden.has(column.id) && !isFilled(panel, column));
  // « Effacer les filtres » efface tout, les cases mises de côté avec leur agenda décoché comprises (conception du 04/12, section 4).
  const clearAll = () => { searchField.value = ''; panel.parked = {}; panel.changeFilters({ ...emptyFilters(), upcoming: filters.upcoming }); searchField.focus(); };
  const clear = count ? h('button', { type: 'button', class: 'gf-btn gf-btn-sm side-clear', on: { click: clearAll } }, t('side.clear', { n: count })) : null;
  if (!known.table) return [clear];
  const hint = known.attributes.length ? null : h('p', { class: 'side-hint' }, t('side.noAttributes'));
  return [hint, emptyLine({ columns: empties, t }), recapLine(panel), hiddenLine({ columns: masked, t, onShowAll: () => panel.setHidden(() => masked.forEach(c => panel.hidden.delete(c.id))) }), clear];
}

// « Temps passé… » (retour du 03/12) : le récap des heures par type, sous les rubriques (la roue n'a plus de place dans le panneau de 700 × 400).
function recapLine(panel) {
  const recap = panel.actions.recap;
  if (!recap) return null;
  return h('button', { type: 'button', class: 'side-add side-recap', title: panel.t('menu.recapSub'), dataset: { focus: 'recap' }, on: { click: () => recap.open() } },
    h('span', { class: 'side-icon side-icon-clock', 'aria-hidden': 'true' }), panel.t('menu.recap'));
}

// « Créer » en tête du volet quand la barre de l'hôte est là (lot C) : grisé avec sa raison en lecture seule, dite dessous au clic.
function createArea() {
  const slot = h('div', { class: 'side-create-slot' });
  const { element: why, show: explain } = reasonLine('side-hint side-create-why');
  return {
    slot,
    render(create) {
      if (!create) { redraw(slot, []); return; }
      const button = h('button', { type: 'button', class: 'gf-btn gf-btn-lg side-create', id: 'side-create', 'aria-disabled': create.disabled ? 'true' : 'false', title: create.disabled ? create.reason : create.title,
        on: { click: () => (create.disabled ? explain(create.reason) : create.onClick(button)) } }, h('span', { class: 'side-icon side-icon-plus', 'aria-hidden': 'true' }), create.label);
      redraw(slot, [button, create.disabled ? why : null]);
    },
  };
}

// Les cases d'une colonne qui n'est plus une rubrique se mettent de côté, celles d'une colonne qui revient lui sont rendues ; vrai quand les filtres ont changé.
function parkPicks(panel, colIds) {
  const { filters, parked } = parkColumns(panel.filters, panel.parked, colIds);
  const changed = JSON.stringify(filters.picked) !== JSON.stringify(panel.filters.picked);
  panel.filters = filters;
  panel.parked = parked;
  return changed;
}

// actions : { columnsProblem() → clé | null (« Colonnes et attributs… » du « ⋯ » d'un agenda), removeAttribute(column) | null, removeProblem() → clé | null } (rien hors de Grist : les lignes restent, grisées).
export function createSidePanel({ I18n, storage, onFilters = () => {}, onGoTo = () => {}, onOpenColumns = null, actions = {} }) {
  const t = (key, vars) => I18n.t(key, vars);
  const element = h('aside', { id: 'side', class: 'side', 'aria-label': t('side.label') });
  // Les rubriques ouvertes ou repliées par la personne ({ clé: true | false } ; sans choix, plus de huit cases commencent repliées), et celles qu'elle a masquées.
  const panel = {
    t, I18n, storage, actions, onGoTo, onOpenColumns, filters: emptyFilters(), parked: {}, month: null,
    known: { table: null, rowCount: 0, agendaSource: {}, attributes: [], rows: [], labels: new Map(), layout: null, view: 'mois', current: null, today: null, create: null },
    choices: readStore(storage, SECTIONS_KEY, isPlainObject, {}), hidden: new Set(readStore(storage, HIDDEN_KEY, isTextList, [])),
    hiddenAgendas: new Set(readStore(storage, HIDDEN_AGENDAS_KEY, isTextList, [])),
  };
  const shown = () => panel.known.attributes.filter(column => !panel.hidden.has(column.id));
  // Le champ de recherche est construit une fois : le redessiner ferait perdre la frappe en cours.
  const searchField = h('input', { type: 'search', class: 'side-search-input', on: { input: () => { panel.filters = { ...panel.filters, query: searchField.value }; onFilters(panel.filters); panel.renderSections(); } } });
  const createSlot = createArea();
  const monthSlot = h('div', { class: 'side-month-slot' });
  const body = h('div', { class: 'side-sections' });
  // La recherche reste en haut, à côté du bouton ☰ ; le reste défile dessous.
  element.append(h('label', { class: 'side-search' }, h('span', { class: 'side-icon side-icon-search', 'aria-hidden': 'true' }), searchField), h('div', { class: 'side-scroll' }, createSlot.slot, monthSlot, body));

  panel.toggleAgenda = key => {
    if (panel.hiddenAgendas.has(key)) panel.hiddenAgendas.delete(key); else panel.hiddenAgendas.add(key);
    writeStore(storage, HIDDEN_AGENDAS_KEY, [...panel.hiddenAgendas]);
    onFilters(panel.filters);
    panel.renderSections();
  };
  panel.changeFilters = next => { panel.filters = next; onFilters(next); panel.render(); };
  panel.setHidden = change => { change(); writeStore(storage, HIDDEN_KEY, [...panel.hidden]); panel.changeFilters(keepColumns(panel.filters, shown().map(c => c.id))); };
  // Plusieurs agendas affichés : « Commun », puis une rubrique par agenda (filter-groups.js) ; sinon une rubrique par attribut.
  const rubrics = () => filterGroups(panel, section) ?? shown().filter(column => isFilled(panel, column)).map(column => attributeSection(panel, column));
  panel.renderSections = () => redraw(body, [agendaSection(panel), ...rubrics(), ...footLines(panel, searchField)]);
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
    // Les agendas que la personne a cachés (leurs clés « table:… » ou « feed:… »).
    hiddenAgendas: () => [...panel.hiddenAgendas],
    // La recherche de la barre de l'hôte (lot C) : la même que celle du volet.
    get query() { return panel.filters.query; },
    setQuery(text) {
      if (text === panel.filters.query) return;
      panel.filters = { ...panel.filters, query: String(text ?? '') };
      if (searchField.value !== panel.filters.query) searchField.value = panel.filters.query;
      onFilters(panel.filters);
      panel.renderSections();
    },
    // « Masquer ce qui est passé », la bascule de la barre (retour du 03/12) : le volet garde le filtre, la barre le montre.
    setUpcoming(on) { panel.changeFilters({ ...panel.filters, upcoming: Boolean(on) }); },
    // Le profil d'interface masque les rubriques : leurs cases cochées tombent (un filtre qu'on ne voit plus ne reste pas).
    clearPicked() { if (Object.keys(panel.filters.picked).length) panel.changeFilters({ ...panel.filters, picked: {} }); },
    // « Voir tous les événements » du bandeau d'un macro-événement : les cases de cette seule rubrique tombent.
    unpick(colId) {
      if (!(colId in panel.filters.picked)) return;
      const { [colId]: dropped, ...picked } = panel.filters.picked;
      panel.changeFilters({ ...panel.filters, picked });
    },
    // L'hôte donne ce qu'il sait ; les cases d'une colonne qui n'est plus une rubrique se mettent de côté, et reviennent avec elle (un agenda décoché, puis recoché : lot 3) ;
    // l'hôte est prévenu du changement.
    update(next) {
      panel.known = { ...panel.known, ...next };
      if (parkPicks(panel, shown().map(c => c.id))) onFilters(panel.filters);
      panel.render();
    },
    // Les gestes sur les agendas (couleur, retirer, ajouter) : donnés par l'hôte de Grist après sa naissance ; sans eux, les lignes restent grisées avec leur raison.
    setAgendaActions(actions) { panel.actions = { ...panel.actions, agendas: actions }; panel.render(); },
    // « Temps passé… » : { open() }, donné par l'hôte (Grist ou la démonstration).
    setRecap(recap) { panel.actions = { ...panel.actions, recap }; panel.render(); },
    retranslate() { panel.render(); },
  };
}
