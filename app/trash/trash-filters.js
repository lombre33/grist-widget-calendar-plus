// La barre de la fenêtre « Corbeille » (demande d'Antoine du 04/12 : « la corbeille doit permettre de filtrer, rechercher et voir par agenda ») : chercher (titre, lieu, type,
// description, agenda, personne), l'agenda (celui ouvert d'abord, ou tous), le type, le moment de la suppression et qui l'a mise à la corbeille. Une liste qui ne peut pas servir
// reste visible, grisée, avec sa raison (charte). Les éléments sont faits une fois : la saisie garde le clavier pendant que la liste suit. Le filtre vit dans la fenêtre, le temps
// de son ouverture : rien n'est écrit ni gardé.
import { h } from '../../kit/js/dom.js';
import { NO_FILTER, WHEN_CHOICES, filterChoices } from './trash-model.js';

// t(clé, valeurs) ; onChange(filtre) : le filtre a changé ; explain(texte) : la raison d'une liste grisée, sous la barre.
export function createTrashFilters({ t, onChange, explain }) {
  let filter = { ...NO_FILTER };
  const problems = {};
  const set = changes => { filter = { ...filter, ...changes }; onChange(filter); };
  // Un champ grisé (aria-disabled) dit sa raison au clic ou à la touche, sans s'ouvrir ni se remplir ; Tab et Échap passent (charte : grisé, jamais masqué).
  const guard = (element, key) => {
    const stop = event => {
      if (!problems[key] || event.key === 'Tab' || event.key === 'Escape') return;
      event.preventDefault();
      explain(problems[key]);
    };
    element.addEventListener('mousedown', stop);
    element.addEventListener('keydown', stop);
    element.addEventListener('beforeinput', stop);
    return element;
  };
  const search = guard(h('input', { type: 'search', id: 'trash-search', class: 'attr-input trash-search', autocomplete: 'off', on: { input: () => set({ query: search.value }) } }), 'query');
  // Une liste grisée qui change quand même (une autre voie que la souris ou le clavier) : son `change` dit la raison et la remet.
  const select = (id, key) => {
    const element = h('select', { id, class: 'attr-input', on: { change: () => {
      if (problems[key]) { explain(problems[key]); element.value = String(filter[key]); return; }
      set({ [key]: element.value });
    } } });
    return guard(element, key);
  };
  const lists = { agenda: select('trash-agenda', 'agenda'), kind: select('trash-kind', 'kind'), when: select('trash-when', 'when'), by: select('trash-by', 'by') };
  const labels = Object.fromEntries(Object.keys(lists).map(key => [key, h('span', { class: 'trash-filter-label' })]));
  const element = h('div', { class: 'trash-tools', role: 'search' }, search,
    ...Object.keys(lists).map(key => h('label', { class: 'trash-filter', dataset: { filter: key } }, labels[key], lists[key])));

  const option = (value, label) => h('option', { value: String(value) }, label);
  function fillList(key, options, problem) {
    const list = lists[key];
    list.replaceChildren(...options.map(([value, label]) => option(value, label)));
    list.value = String(filter[key]);
    if (list.value !== String(filter[key])) { filter = { ...filter, [key]: options[0]?.[0] ?? NO_FILTER[key] }; list.value = String(filter[key]); }
    problems[key] = problem;
    list.setAttribute('aria-disabled', problem ? 'true' : 'false');
    list.title = problem ?? '';
  }

  // info : ce que trashInfo rend (items, byAgenda, current, kindLabel, byLabel).
  function update(info) {
    const { agendas, kinds, people } = filterChoices(info.items);
    const empty = info.items.length ? null : t('trash.emptyFilters');
    search.placeholder = t('trash.search');
    search.setAttribute('aria-label', t('trash.search'));
    problems.query = empty;
    search.setAttribute('aria-disabled', empty ? 'true' : 'false');
    search.title = empty ?? '';
    labels.agenda.textContent = t('trash.agendaLabel');
    const current = info.current && !agendas.some(a => a.value === info.current) ? [{ value: info.current, label: info.agenda ?? '', count: 0 }] : [];
    fillList('agenda', [['all', t('trash.agendaAll', { n: info.items.length })], ...[...current, ...agendas].map(a => [a.value, t('trash.agendaOption', { name: a.label, n: a.count })])],
      info.byAgenda ? empty : t('trash.noAgendas'));
    labels.kind.textContent = info.kindLabel ?? t('trash.kindLabel');
    fillList('kind', [['', t('trash.kindAll')], ...kinds.map(k => [k.value, t('trash.agendaOption', { name: k.label, n: k.count })])], info.kindLabel ? empty : t('trash.noKind'));
    labels.when.textContent = t('trash.whenLabel');
    fillList('when', WHEN_CHOICES.map(when => [when, t(`trash.when.${when}`)]), empty);
    labels.by.textContent = t('trash.byLabel');
    const byProblem = !info.byLabel ? t('trash.byNone') : info.items.some(item => item.by) ? empty : t('trash.byAdmins');
    fillList('by', [['', t('trash.byAll')], ...people.map(p => [p.value, t('trash.agendaOption', { name: p.label, n: p.count })])], byProblem);
  }

  return {
    element,
    update,
    current: () => filter,
    // À l'ouverture : la recherche vide, l'agenda ouvert d'abord (tous hors d'un agenda).
    reset(info) {
      filter = { ...NO_FILTER, agenda: info.byAgenda && info.current ? info.current : 'all' };
      search.value = '';
      update(info);
    },
    // « Effacer les filtres » : tout sauf l'agenda choisi.
    clear(info) {
      filter = { ...NO_FILTER, agenda: filter.agenda };
      search.value = '';
      update(info);
      onChange(filter);
    },
    retranslate: update,
  };
}
