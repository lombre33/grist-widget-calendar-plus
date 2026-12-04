// L'aperçu de « Colonnes et attributs » (maquette A+ choisie par Antoine le 04/12/2026) : la vraie fiche d'un événement de l'agenda, dessinée par event-card.js avec le brouillon de la
// fenêtre, ou la colonne de gauche (ses filtres). Au-dessus : « Voir comme » (administration, contribution, visite), « Autre exemple », « Agrandir » (la fiche à 100 %, par-dessus),
// et les places où déposer un attribut (En-tête, Sous-titre, Logo, Encadré). Un clic sur une partie de la fiche ouvre son réglage ; glisser une ligne de l'encadré change son rang ;
// une place cliquée reçoit l'attribut choisi (le clavier n'a pas à glisser). Les boutons de la fiche ne servent pas ici : l'aperçu se lit et se règle, il n'écrit pas.
import { h } from '../../kit/js/dom.js';
import { icon } from '../bar/bar.js';
import { eventCardContent } from '../bubble/event-card.js';
import { valuesOf } from '../side/attributes.js';
import { VIEWERS } from './setup-fiche.js';

export { sampleRow, sampleValue } from './setup-fiche.js';

export const ZONES = Object.freeze(['header', 'subtitle', 'logo', 'panel']);

// Des onglets en pastilles groupées (le segment du système commun) : `items` [{ id, label }], `current`, onPick(id).
export function segment({ label, items, current, onPick, cls = '' }) {
  return h('div', { class: `app-seg ${cls}`.trim(), role: 'radiogroup', 'aria-label': label }, items.map(item => h('button', {
    type: 'button', role: 'radio', class: 'app-seg-item', 'aria-checked': String(item.id === current), dataset: { seg: item.id }, on: { click: () => onPick(item.id) },
  }, item.label)));
}

// La partie de la fiche sous un élément cliqué (setup-fiche.js, partKey).
export function partOf(target) {
  const el = target instanceof Element ? target : null;
  if (!el) return null;
  const col = el.closest('[data-col].app-panel-row, [data-action], [data-link]');
  if (col) return { kind: 'col', colId: col.dataset.col ?? col.dataset.action ?? col.dataset.link };
  if (el.closest('.app-bubble-band')) return { kind: 'band' };
  if (el.closest('.app-bubble-subtitle')) return { kind: 'subtitle' };
  if (el.closest('.app-bubble-logo')) return { kind: 'logo' };
  if (el.closest('.app-bubble-title')) return { kind: 'title' };
  if (el.closest('.app-bubble-when')) return { kind: 'when' };
  if (el.closest('.app-bubble-description')) return { kind: 'description' };
  const row = el.closest('.app-bubble-row');
  if (row?.querySelector('.app-icon-pin')) return { kind: 'place' };
  if (row?.querySelector('.app-icon-person')) return { kind: 'people' };
  return null;
}

// La fiche, prête à régler : ses contrôles quittent l'ordre du clavier (la liste de gauche y mène), un clic choisit une partie, les lignes de l'encadré se glissent.
// fiche : { line, details } (setup-fiche.js) ; onPart(partie) ; drag : { start(colId), drop(colIdVisé, colIdGlissé) }.
// selected : la clé de la ligne choisie dans la liste (« col:Theme », « new:1 », « role:title »…) : sa partie de la fiche est cerclée.
const ROLE_PARTS = { 'role:title': '.app-bubble-title', 'role:start': '.app-bubble-when', 'role:end': '.app-bubble-when', 'role:description': '.app-bubble-description' };
export function ficheBlock({ t, language, fiche, image = null, onPart, drag, big = false, selected = null }) {
  const content = eventCardContent({ t, language, line: fiche.line, details: fiche.details, image, close: () => {} });
  const card = h('div', { class: `app-bubble app-event-card setup-fiche${big ? ' is-big' : ''}`, role: 'group', 'aria-label': t('setup.ficheLabel') }, content);
  for (const el of card.querySelectorAll('button, a, input, textarea, [tabindex]')) el.tabIndex = -1;
  const col = selected && !selected.startsWith('role:') ? selected.replace(/^col:/, '') : null;
  const marked = col ? [...card.querySelectorAll('.app-panel-row[data-col], .app-bubble-logo[data-col]')].filter(el => el.dataset.col === col) : [...card.querySelectorAll(ROLE_PARTS[selected] ?? ':not(*)')];
  for (const el of marked) el.classList.add('is-selected');
  card.addEventListener('click', event => { event.preventDefault(); event.stopPropagation(); onPart(partOf(event.target)); }, true);
  for (const row of card.querySelectorAll('.app-panel-row[data-col]')) {
    row.draggable = true;
    row.addEventListener('dragstart', event => { event.dataTransfer?.setData('text/plain', row.dataset.col); drag.start(row.dataset.col); });
    row.addEventListener('dragover', event => { event.preventDefault(); row.classList.add('is-target'); });
    row.addEventListener('dragleave', () => row.classList.remove('is-target'));
    row.addEventListener('drop', event => { event.preventDefault(); row.classList.remove('is-target'); drag.drop(row.dataset.col, event.dataTransfer?.getData('text/plain')); });
  }
  return card;
}

// Les places de la fiche : on y dépose un attribut glissé, ou on clique pour y mettre celui qui est choisi. onZone(place, cléGlissée | null).
export function zonesBlock({ t, onZone }) {
  return h('div', { class: 'setup-zones', role: 'group', 'aria-label': t('setup.zones') }, h('span', { class: 'setup-zones-label' }, t('setup.zonesLabel')), ZONES.map(place => {
    const zone = h('button', { type: 'button', class: 'setup-zone', dataset: { zone: place }, title: t('setup.zoneTip', { place: t(`setup.place.${place}`) }), on: { click: () => onZone(place, null) } }, t(`setup.place.${place}`));
    zone.addEventListener('dragover', event => { event.preventDefault(); zone.classList.add('is-target'); });
    zone.addEventListener('dragleave', () => zone.classList.remove('is-target'));
    zone.addEventListener('drop', event => { event.preventDefault(); zone.classList.remove('is-target'); onZone(place, event.dataTransfer?.getData('text/plain') || ''); });
    return zone;
  }));
}

// La colonne de gauche telle que la verront les personnes : une rubrique par attribut filtre, avec les valeurs que portent les événements. Un clic choisit l'attribut.
// columns : les colonnes des filtres, dans leur ordre (avec les noms du brouillon) ; rows, labels : comme le volet ; onPick(colId).
export function filtersBlock({ t, columns, rows, labels = new Map(), onPick }) {
  const words = { yes: t('side.yes'), no: t('side.no'), blank: t('side.blank') };
  if (!columns.length) return h('p', { class: 'attr-note setup-filters-none' }, t('setup.filtersNone'));
  return h('div', { class: 'setup-filters', role: 'group', 'aria-label': t('setup.filtersLabel') }, columns.map(column => {
    const values = column.isNew ? (column.choices ?? []).map(choice => ({ key: choice.value, label: choice.value })) : valuesOf(column, rows, { labels: labels.get(column.id) ?? null, words });
    return h('button', { type: 'button', class: 'setup-filter-rubric side-section', dataset: { col: column.id }, on: { click: () => onPick(column.id) } },
      h('span', { class: 'side-head' }, h('span', { class: 'side-head-title' }, column.label), h('span', { class: 'side-chevron side-open', 'aria-hidden': 'true' })),
      ...(values.length ? values.slice(0, 8).map(v => h('span', { class: 'side-row', role: 'presentation' }, h('span', { class: 'side-check', 'aria-hidden': 'true' }), h('span', { class: 'side-label' }, v.label)))
        : [h('span', { class: 'side-empty' }, t('side.noValue'))]),
      values.length > 8 ? h('small', { class: 'setup-filters-more' }, t('setup.filtersMore', { n: values.length - 8 })) : null);
  }));
}

// L'en-tête de l'aperçu : Fiche ou Colonne de gauche, Agrandir ; Voir comme, Autre exemple. state : { mode, who, examples } ; on : { mode, who, next, grow }.
export function previewHead({ t, state, on }) {
  // « Autre exemple » ne change que la fiche : dans la colonne de gauche, il est grisé et le dit ; avec un seul événement, de même.
  const why = state.mode === 'filters' ? 'setup.nextFilters' : state.examples > 1 ? null : 'setup.nextNone';
  const next = h('button', { type: 'button', class: 'app-link-button setup-next', 'aria-disabled': why ? 'true' : undefined, title: t(why ?? 'setup.nextTip'),
    on: { click: () => on.next(why) } }, t('setup.next'), icon('right'));
  return h('div', { class: 'setup-pv-head' },
    h('div', { class: 'setup-pv-row' }, segment({ label: t('setup.pvMode'), items: [{ id: 'fiche', label: t('setup.pvFiche') }, { id: 'filters', label: t('setup.pvFilters') }], current: state.mode, onPick: on.mode }),
      h('span', { class: 'setup-pv-space' }), h('button', { type: 'button', class: 'app-btn setup-grow', title: t('setup.growTip'), on: { click: () => on.grow() } }, icon('share'), t('setup.grow'))),
    h('div', { class: 'setup-pv-row' }, h('span', { class: 'setup-pv-label' }, t('setup.viewAs')),
      segment({ label: t('setup.viewAs'), items: VIEWERS.map(id => ({ id, label: t(`setup.viewer.${id}`) })), current: state.who, onPick: on.who }), h('span', { class: 'setup-pv-space' }), next));
}
