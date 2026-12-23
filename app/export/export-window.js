// La fenêtre « Exporter » (le bouton de la barre de la maquette v4, et « Exporter… » dans la roue ; retour du porteur du 04/12 : « le menu d'export a complètement disparu ? ») :
// la période (le mois par défaut, la semaine, le trimestre, l'année ou des dates au choix : point 9 du porteur du 04/12), combien d'événements elle compte, puis le format.
// Le fichier .ics part tout de suite. Les images et les PDF pour LinkedIn sont fabriqués par Publipostage+ dans GFS, avec des modèles modifiables (choix du porteur du 30/11 ;
// consigne 016 de GFS, pp-section.js) ; hors de GFS ils sont grisés, et la fenêtre dit pourquoi, en toutes lettres. Les événements ne sont pas modifiés.
import { h } from '../../kit/js/dom.js';
import { createFrame } from '../ui/frame.js';
import { reasonLine } from '../reason.js';
import { DEFAULT_PERIOD, PERIODS, anchorDay, linesIn, periodName, periodRange, shiftPeriod } from './period.js';
import { createPpSection, formatButton } from './pp-section.js';

// lines() : les lignes que montrent les filtres ; shown() : { jourCourant, debut, fin, firstDay } du calendrier ; today() ; ics : l'export .ics (export-host.js) ;
// pp : l'export par Publipostage+ (fabrication.js), null dans la démonstration ; name() : l'agenda ou la table, au début du nom des fichiers ; programme() : le macro-événement
// coché seul, { picked, tableId, target } (son programme), ou null.
export function createExportWindow({ I18n, lines, shown, today, ics, pp = null, name = () => '', programme = () => null }) {
  const t = (key, vars) => I18n.t(key, vars);
  const win = createFrame({ id: 'app-export-window', titleId: 'app-export-title', size: 'md' });
  const { cancel, ok } = win.addButtons();
  ok.remove(); // chaque format a son bouton : « Fermer » seul en pied
  cancel.addEventListener('click', () => win.hide());
  const reason = reasonLine('attr-note export-reason');
  let kind = DEFAULT_PERIOD;
  let day = null;
  let custom = null;
  const forLinkedIn = createPpSection({ t, pp, redraw: focus => { if (win.isOpen()) fill(focus); } });

  const firstDay = () => shown()?.firstDay ?? 1;
  const range = () => periodRange(kind, day, { firstDay: firstDay(), custom });

  // Redessine le contenu ; `focus` : le sélecteur de l'élément qui avait le focus (le bouton cliqué, la date tapée), pour le lui rendre.
  function fill(focus = null) {
    const language = I18n.language;
    const current = range();
    const list = linesIn(lines(), current);
    win.setTexts({ title: t('export.title'), sub: t('export.sub'), help: t('export.intro'), note: t('export.note'), close: t('app.close') });
    cancel.textContent = t('app.close');
    reason.show('');
    const periods = h('span', { class: 'app-seg export-periods', role: 'group', 'aria-label': t('export.period') }, PERIODS.map(p => h('button', {
      type: 'button', class: 'app-seg-item app-bar-mode-button', 'aria-pressed': String(p === kind), dataset: { period: p }, on: { click: () => pick(p) } }, t(`export.p.${p}`))));
    const where = kind === 'dates' ? datesRow(current) : arrowsRow(current, language);
    const count = h('p', { class: 'export-count', 'aria-live': 'polite' }, current ? t('export.count', { n: list.length }) : t('export.noDates'));
    const refused = current && list.length ? ics.problem(list) : null;
    const icsProblem = !current ? t('export.noDates') : !list.length ? t('export.emptyPeriod') : refused ? t(refused) : null;
    const file = formatButton({ format: 'ics', t, problem: icsProblem, onPick: () => runIcs(list, periodName(kind, current, language)), say: text => reason.show(text) });
    win.body.replaceChildren(
      h('div', { class: 'export-period' }, periods, where), count,
      h('h3', { class: 'export-group' }, t('export.forLinkedIn')), ...forLinkedIn.render({ kind, range: current, list, language, name: name(), programme: programme() }),
      h('h3', { class: 'export-group' }, t('export.forAgenda')), h('div', { class: 'export-formats' }, file),
      reason.element);
    if (focus) win.body.querySelector(focus)?.focus();
  }

  function arrowsRow(current, language) {
    const arrow = (n, key) => h('button', { type: 'button', class: `gf-btn gf-btn-sm gf-btn-quiet side-arrow side-arrow-${n < 0 ? 'prev' : 'next'}`, 'aria-label': t(key), title: t(key), dataset: { shift: String(n) },
      on: { click: () => { day = shiftPeriod(kind, day, n, { firstDay: firstDay() }); fill(`[data-shift="${n}"]`); } } });
    return h('span', { class: 'export-nav' }, arrow(-1, 'export.prev'), h('strong', { class: 'export-range', 'aria-live': 'polite' }, periodName(kind, current, language)), arrow(1, 'export.next'));
  }

  // Deux dates du navigateur (une date, pas une heure : rien n'est coupé selon la langue) ; le changement d'une date redessine le compte.
  function datesRow(current) {
    const input = (id, key, value) => h('label', { class: 'export-date' }, t(key), h('input', { type: 'date', id, value: value ?? '',
      on: { change: event => { custom = { ...custom, [key === 'export.from' ? 'from' : 'to']: event.target.value }; fill(`#${id}`); } } }));
    return h('span', { class: 'export-nav' }, input('app-export-from', 'export.from', current?.from ?? custom?.from), input('app-export-to', 'export.to', current?.to ?? custom?.to));
  }

  // Une autre période : les dates au choix partent de la période qu'on quitte (le mois montré, par défaut).
  function pick(next) {
    if (next === 'dates' && !custom) custom = range();
    kind = next;
    fill(`[data-period="${next}"]`);
  }

  // Le fichier part, la fenêtre se ferme : l'avis de l'hôte dit combien d'événements sont partis.
  async function runIcs(list, label) {
    const made = await ics.run({ lines: list, label });
    if (made?.count) win.hide();
  }

  return {
    open() {
      kind = DEFAULT_PERIOD;
      custom = null;
      day = anchorDay(shown(), today());
      forLinkedIn.reset();
      fill();
      win.show();
    },
    refresh() { if (win.isOpen()) fill(); },
    retranslate() { if (win.isOpen()) fill(); },
    isOpen: () => win.isOpen(),
  };
}
