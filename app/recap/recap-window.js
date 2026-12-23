// La fenêtre « Temps passé » (roue), à la manière de Google Agenda (maquette E v2 d'Antoine, 04/12/2026) : Semaine, Mois ou Année, la période d'avant ou d'après ; d'abord les
// totaux (le total comparé à la période précédente, la moyenne, les événements comptés), puis la répartition par valeur de chaque attribut choisi (part, écart), enfin le détail
// par jour, semaine ou mois : une ligne par valeur, la ligne des totaux. Elle ne lit que les lignes que montre le calendrier (lines()) ; rien n'est écrit.
import { h } from '../../kit/js/dom.js';
import { reasonLine } from '../reason.js';
import { emptyScreen } from '../ui/empty.js';
import { createFrame } from '../ui/frame.js';
import { segment } from '../ui/segment.js';
import { icon } from '../bar/bar.js';
import { distributionOf, summaryOf } from './summary.js';
import { NO_TYPE, SCOPES, formatMinutes, shiftRange, timeRecap } from './time.js';

const dateOf = day => new Date(`${day}T12:00:00Z`);
const fmt = (language, options) => new Intl.DateTimeFormat(language === 'en' ? 'en-GB' : 'fr-FR', { timeZone: 'UTC', ...options });

// Le nom d'une colonne : « lun. 1 », « S49 », « janv. ».
export function periodLabel(scope, period, language) {
  if (scope === 'semaine') return fmt(language, { weekday: 'short', day: 'numeric' }).format(dateOf(period.from));
  if (scope === 'annee') return fmt(language, { month: 'short' }).format(dateOf(period.from));
  return `${language === 'en' ? 'W' : 'S'}${period.week}`;
}

// Le titre de la période : « 30 nov. – 6 déc. 2026 », « décembre 2026 », « 2026 ».
export function rangeLabel(scope, recap, language) {
  if (scope === 'annee') return recap.from.slice(0, 4);
  if (scope === 'mois') return fmt(language, { month: 'long', year: 'numeric' }).format(dateOf(recap.from));
  const short = fmt(language, { day: 'numeric', month: 'short' });
  return `${short.format(dateOf(recap.from))} – ${fmt(language, { day: 'numeric', month: 'short', year: 'numeric' }).format(dateOf(recap.to))}`;
}

const valueName = (key, { t, type }) => (key === NO_TYPE ? t(type ? 'recap.noType' : 'recap.noValue') : key);
const dot = couleur => h('span', { class: 'recap-dot', 'aria-hidden': 'true', vars: couleur ? { '--recap-fond': couleur.fond ?? couleur.texte, '--recap-texte': couleur.texte ?? couleur.fond } : undefined });

// L'écart à la période précédente, en mots : « +4 h (12 %) par rapport à la semaine précédente » ; `short` : sans le pourcentage, pour les lignes de la répartition.
export function versusText(versus, { t, scope, short = false }) {
  if (versus.kind === 'none') return '';
  const previous = t(`recap.previous.${scope}`);
  return t(`recap.${short ? 'versusShort' : 'versus'}.${versus.kind}`, { delta: formatMinutes(versus.minutes), percent: versus.percent, previous, compared: t(`recap.compared.${scope}`) });
}

// L'étiquette de la carte « Total » : « Cette semaine » seulement sur la période en cours ; sur une autre, le mot de la période (« Semaine »), qui ne ment pas.
export function totalLabel({ t, scope, here }) {
  return `${t('recap.cardTotal')} · ${t(here ? `recap.cardTotal.${scope}` : `recap.${scope}`)}`;
}

// Les trois cartes du haut : le total (et son écart), la moyenne, les événements comptés (et les journées entières laissées de côté).
function summaryCards(summary, { t, scope, here }) {
  const versus = versusText(summary.versus, { t, scope });
  const card = (id, label, value, note, extra = '') => h('div', { class: `recap-card ${extra}`.trim(), dataset: { card: id } }, h('span', { class: 'recap-card-label' }, label), h('strong', { class: 'recap-card-value' }, value),
    note ? h('span', { class: 'recap-card-note' }, note) : null);
  return h('div', { class: 'recap-cards', role: 'group', 'aria-label': t('recap.cardTotal') }, card('total', totalLabel({ t, scope, here }), formatMinutes(summary.total), versus, `is-${summary.versus.kind}`),
    card('average', t(`recap.cardAverage.${summary.unit}`), formatMinutes(summary.average), ''),
    card('events', t('recap.cardEvents'), String(summary.events), summary.allDay ? t('recap.cardEventsAllDay', { n: summary.allDay }) : summary.events ? '' : t('recap.cardEventsNone')));
}

// La répartition d'une mesure : une barre par valeur, sa part du total et son écart à la période précédente.
function distribution(rows, { t, scope, type }) {
  return h('ul', { class: 'recap-bars' }, rows.map(row => h('li', { class: 'recap-bar', dataset: { key: row.key } },
    h('span', { class: 'recap-bar-name' }, dot(row.couleur), valueName(row.key, { t, type })),
    h('span', { class: 'recap-bar-track', title: t('recap.share', { n: row.share }) }, h('span', { class: 'recap-bar-fill', vars: { '--recap-ratio': row.ratio, ...(row.couleur ? { '--recap-fond': row.couleur.fond ?? row.couleur.texte, '--recap-texte': row.couleur.texte ?? row.couleur.fond } : {}) } })),
    h('span', { class: 'recap-bar-hours' }, formatMinutes(row.minutes)),
    h('span', { class: 'recap-bar-share' }, `${row.share} %`),
    h('span', { class: `recap-bar-delta is-${row.versus.kind}`, title: versusText(row.versus, { t, scope, short: true }) }, row.versus.kind === 'up' ? `+${formatMinutes(row.versus.minutes)}` : row.versus.kind === 'down' ? `−${formatMinutes(row.versus.minutes)}` : ''))));
}

function table(recap, { scope, language, t, label, type }) {
  const head = h('tr', null, h('th', { scope: 'col' }, label), recap.periods.map(p => h('th', { scope: 'col' }, periodLabel(scope, p, language))), h('th', { scope: 'col' }, t('recap.total')));
  const rows = recap.groups.map(g => h('tr', null, h('th', { scope: 'row' }, dot(g.couleur), valueName(g.key, { t, type })),
    g.cells.map(m => h('td', null, formatMinutes(m))), h('td', { class: 'recap-total' }, formatMinutes(g.total))));
  const foot = h('tr', { class: 'recap-foot' }, h('th', { scope: 'row' }, t('recap.total')), recap.totals.map(m => h('td', null, formatMinutes(m))), h('td', { class: 'recap-total' }, formatMinutes(recap.total)));
  return h('div', { class: 'recap-scroll' }, h('table', { class: 'recap-table' }, h('thead', null, head), h('tbody', null, rows), h('tfoot', null, foot)));
}

// lines() : les lignes que montre le calendrier ; today() : le jour d'où partir ; measures() : sur quoi mesurer (measures.js : [{ id, label, keysOf }], le type en tête).
// Le choix des mesures (retour d'Antoine du 04/12 : « on laisse libre choix ») vaut pour la fenêtre ouverte : une répartition et un tableau par attribut choisi ; rien n'est gardé ni écrit.
export function createRecapWindow({ I18n, lines, today, measures = () => [] }) {
  const t = (key, vars) => I18n.t(key, vars);
  const win = createFrame({ id: 'app-recap-window', titleId: 'app-recap-title', size: 'lg' });
  const { cancel, ok } = win.addButtons();
  ok.remove(); // une fenêtre qui ne fait que montrer : « Fermer » seul
  cancel.addEventListener('click', () => win.requestClose());
  let scope = 'semaine';
  let day = null;
  let chosen = ['type'];

  // « Mesurer par » : une pastille par mesure, plusieurs à la fois ; la dernière ne se retire pas (sa raison est dite).
  function measureChips(list, say) {
    return h('div', { class: 'recap-measures', role: 'group', 'aria-label': t('recap.measure') }, h('span', { class: 'recap-measures-label' }, t('recap.measure')),
      list.map(m => h('button', { type: 'button', class: 'gf-btn gf-btn-sm app-chip recap-measure', 'aria-pressed': String(chosen.includes(m.id)), dataset: { measure: m.id }, on: { click: () => {
        if (chosen.includes(m.id) && chosen.length === 1) { say(t('recap.measureLast')); return; }
        chosen = chosen.includes(m.id) ? chosen.filter(id => id !== m.id) : list.map(x => x.id).filter(id => id === m.id || chosen.includes(id));
        fill();
      } } }, m.label ?? t('recap.type'))));
  }

  // La période, ses flèches, « Aujourd'hui » (grisé, avec sa raison, quand on y est déjà).
  function navigation(recap, say) {
    const seg = segment({ label: t('recap.scope'), cls: 'recap-scopes', current: scope, onPick: next => { scope = next; fill(); }, items: SCOPES.map(s => ({ id: s, label: t(`recap.${s}`) })) });
    seg.querySelectorAll('[data-seg]').forEach(button => { button.dataset.scope = button.dataset.seg; });
    const arrow = (n, key) => h('button', { type: 'button', class: `gf-btn gf-btn-sm gf-btn-quiet side-arrow side-arrow-${n < 0 ? 'prev' : 'next'}`, 'aria-label': t(key), title: t(key), dataset: { shift: String(n) }, on: { click: () => { day = shiftRange(scope, day, n); fill(); } } });
    const here = recap.from <= today() && today() <= recap.to;
    const now = h('button', { type: 'button', class: 'gf-btn app-btn recap-today', 'aria-disabled': here ? 'true' : undefined, title: t(here ? 'recap.todayHere' : 'recap.today'), on: { click: () => { if (here) say(t('recap.todayHere')); else { day = today(); fill(); } } } }, icon('calendar'), t('recap.today'));
    return h('div', { class: 'recap-nav' }, seg, arrow(-1, 'recap.prev'), arrow(1, 'recap.next'), h('strong', { class: 'recap-range', 'aria-live': 'polite' }, rangeLabel(scope, recap, I18n.language)), h('span', { class: 'recap-space' }), now);
  }

  function fill() {
    const language = I18n.language;
    const recap = timeRecap(lines(), { scope, day });
    const previous = timeRecap(lines(), { scope, day: shiftRange(scope, day, -1) });
    cancel.textContent = t('app.close');
    win.setTexts({ title: t('recap.title'), sub: t('recap.sub'), note: t('recap.readOnly'), close: t('app.close') });
    const list = measures().length ? measures() : [{ id: 'type', label: null, keysOf: undefined }];
    chosen = chosen.filter(id => list.some(m => m.id === id));
    if (!chosen.length) chosen = [list[0].id];
    const { element: why, show: say } = reasonLine('attr-note recap-measure-why');
    const shown = list.filter(m => chosen.includes(m.id));
    const sections = recap.groups.length ? shown.map(m => {
      const keysOf = m.keysOf ? { keysOf: m.keysOf } : {};
      const one = timeRecap(lines(), { scope, day, ...keysOf });
      const before = timeRecap(lines(), { scope, day: shiftRange(scope, day, -1), ...keysOf });
      const label = m.label ?? t('recap.type');
      const type = m.id === 'type';
      return h('section', { class: 'recap-section', dataset: { measure: m.id } }, h('h3', { class: 'recap-heading' }, t('recap.split', { measure: label })), distribution(distributionOf(one, before), { t, scope, type }),
        h('h4', { class: 'recap-heading recap-heading-detail' }, t(`recap.detail.${scope}`)), table(one, { scope, language, t, label, type }));
    }) : [emptyScreen({ name: 'clock', title: t('recap.empty'), text: t('recap.empty.text'), className: 'recap-empty' })];
    const several = shown.some(m => m.id !== 'type') ? h('p', { class: 'attr-note' }, t('recap.several')) : null;
    // replaceChildren écrirait « null » en texte (recette du 04/12) : seuls les éléments partent.
    win.body.replaceChildren(...[navigation(recap, say), list.length > 1 ? measureChips(list, say) : null, why, recap.groups.length ? summaryCards(summaryOf(recap, previous, scope), { t, scope, here: recap.from <= today() && today() <= recap.to }) : null, ...sections, several].filter(Boolean));
  }

  return {
    open() { day = today(); fill(); win.show(); },
    refresh() { if (win.isOpen()) fill(); },
    retranslate() { if (win.isOpen()) fill(); },
    isOpen: () => win.isOpen(),
  };
}
