// La fenêtre « Temps passé » (roue) : Semaine, Mois ou Année, la période d'avant ou d'après, puis un tableau : une ligne par type d'événement (sa couleur, ses heures par colonne,
// son total), la ligne des totaux, et combien de journées entières ne comptent pas. Elle ne lit que les lignes que montre le calendrier (lines()) ; rien n'est écrit.
import { h } from '../../kit/js/dom.js';
import { ModalBase } from '../../kit/js/modal-base.js';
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

function table(recap, { scope, language, t, label, type }) {
  const head = h('tr', null, h('th', { scope: 'col' }, label), recap.periods.map(p => h('th', { scope: 'col' }, periodLabel(scope, p, language))), h('th', { scope: 'col' }, t('recap.total')));
  const rows = recap.groups.map(g => h('tr', null,
    h('th', { scope: 'row' }, h('span', { class: 'recap-dot', 'aria-hidden': 'true', vars: g.couleur ? { '--recap-fond': g.couleur.fond ?? g.couleur.texte, '--recap-texte': g.couleur.texte ?? g.couleur.fond } : undefined }),
      g.key === NO_TYPE ? t(type ? 'recap.noType' : 'recap.noValue') : g.key),
    g.cells.map(m => h('td', null, formatMinutes(m))), h('td', { class: 'recap-total' }, formatMinutes(g.total))));
  const foot = h('tr', { class: 'recap-foot' }, h('th', { scope: 'row' }, t('recap.total')), recap.totals.map(m => h('td', null, formatMinutes(m))), h('td', { class: 'recap-total' }, formatMinutes(recap.total)));
  return h('div', { class: 'recap-scroll' }, h('table', { class: 'recap-table' }, h('thead', null, head), h('tbody', null, rows), h('tfoot', null, foot)));
}

// lines() : les lignes que montre le calendrier ; today() : le jour d'où partir ; measures() : sur quoi mesurer (measures.js : [{ id, label, keysOf }], le type en tête).
// Le choix des mesures (retour d'Antoine du 04/12 : « on laisse libre choix ») vaut pour la fenêtre ouverte : un tableau par attribut choisi ; rien n'est gardé ni écrit.
export function createRecapWindow({ I18n, lines, today, measures = () => [] }) {
  const t = (key, vars) => I18n.t(key, vars);
  const win = ModalBase.create({ id: 'app-recap-window', titleId: 'app-recap-title', size: 'lg' });
  const { cancel, ok } = win.addButtons();
  ok.remove(); // une fenêtre qui ne fait que montrer : « Fermer » seul
  cancel.addEventListener('click', () => win.hide());
  let scope = 'semaine';
  let day = null;
  let chosen = ['type'];

  // « Mesurer par » : une pastille par mesure, plusieurs à la fois ; la dernière ne se retire pas (sa raison est dite).
  function measureChips(list, why) {
    return h('div', { class: 'recap-measures', role: 'group', 'aria-label': t('recap.measure') }, h('span', { class: 'recap-measures-label' }, t('recap.measure')),
      list.map(m => h('button', { type: 'button', class: 'app-chip recap-measure', 'aria-pressed': String(chosen.includes(m.id)), dataset: { measure: m.id }, on: { click: () => {
        if (chosen.includes(m.id) && chosen.length === 1) { why.textContent = t('recap.measureLast'); why.hidden = false; return; }
        chosen = chosen.includes(m.id) ? chosen.filter(id => id !== m.id) : list.map(x => x.id).filter(id => id === m.id || chosen.includes(id));
        fill();
      } } }, m.label ?? t('recap.type'))));
  }

  function fill() {
    const language = I18n.language;
    const recap = timeRecap(lines(), { scope, day });
    win.title.textContent = t('recap.title');
    cancel.textContent = t('app.close');
    const seg = h('span', { class: 'app-bar-mode recap-scopes', role: 'group', 'aria-label': t('recap.scope') }, SCOPES.map(s => h('button', {
      type: 'button', class: 'app-bar-mode-button', 'aria-pressed': String(s === scope), dataset: { scope: s }, on: { click: () => { scope = s; fill(); } } }, t(`recap.${s}`))));
    const arrow = (n, key) => h('button', { type: 'button', class: `side-arrow side-arrow-${n < 0 ? 'prev' : 'next'}`, 'aria-label': t(key), title: t(key), dataset: { shift: String(n) }, on: { click: () => { day = shiftRange(scope, day, n); fill(); } } });
    const nav = h('div', { class: 'recap-nav' }, seg, arrow(-1, 'recap.prev'), h('strong', { class: 'recap-range', 'aria-live': 'polite' }, rangeLabel(scope, recap, language)), arrow(1, 'recap.next'));
    const list = measures().length ? measures() : [{ id: 'type', label: null, keysOf: undefined }];
    chosen = chosen.filter(id => list.some(m => m.id === id));
    if (!chosen.length) chosen = [list[0].id];
    const why = h('p', { class: 'attr-note recap-measure-why', role: 'status', hidden: true });
    const shown = list.filter(m => chosen.includes(m.id));
    const tables = recap.groups.length ? shown.map(m => {
      const one = timeRecap(lines(), { scope, day, ...(m.keysOf ? { keysOf: m.keysOf } : {}) });
      return h('section', { class: 'recap-section', dataset: { measure: m.id } }, shown.length > 1 ? h('h3', { class: 'setup-heading' }, m.label ?? t('recap.type')) : null,
        table(one, { scope, language, t, label: m.label ?? t('recap.type'), type: m.id === 'type' }));
    }) : [h('p', { class: 'attr-note' }, t('recap.empty'))];
    const allDay = recap.allDay ? h('p', { class: 'attr-note' }, t('recap.allDay', { n: recap.allDay })) : null;
    const several = shown.some(m => m.id !== 'type') ? h('p', { class: 'attr-note' }, t('recap.several')) : null;
    // replaceChildren écrirait « null » en texte (recette du 04/12) : seuls les éléments partent.
    win.body.replaceChildren(...[h('p', { class: 'attr-intro' }, t('recap.intro')), nav, list.length > 1 ? measureChips(list, why) : null, why, ...tables, several, allDay].filter(Boolean));
  }

  return {
    open() { day = today(); fill(); win.show(); },
    refresh() { if (win.isOpen()) fill(); },
    retranslate() { if (win.isOpen()) fill(); },
    isOpen: () => win.isOpen(),
  };
}
