// Les morceaux du volet de gauche, en DOM : une case à cocher, le mini-mois, une rubrique repliable. Ils ne gardent aucun état : panel.js les redessine.
import { h } from '../../kit/js/dom.js';
import { miniMonth } from './month.js';

const WEEKDAYS = { fr: ['L', 'M', 'M', 'J', 'V', 'S', 'D'], en: ['M', 'T', 'W', 'T', 'F', 'S', 'S'] };

// Une case à cocher (un bouton au rôle de case, pour garder le focus et le clavier) ; `swatch` et `ink` : la couleur du choix dans Grist, quand il en a une.
export function checkbox({ label, sub, on, swatch, ink, focus, onClick }) {
  const box = h('span', { class: 'side-check', 'aria-hidden': 'true', vars: swatch || ink ? { '--side-swatch': swatch ?? ink, '--side-ink': ink ?? swatch } : undefined });
  return h('button', { type: 'button', class: `side-row${swatch || ink ? ' side-row-color' : ''}`, role: 'checkbox', 'aria-checked': String(Boolean(on)), dataset: { focus }, on: { click: onClick } },
    box, h('span', { class: 'side-label' }, label, sub ? h('small', null, sub) : null));
}

// Le mini-mois qui contient `shown` : flèches, noms des jours, numéros de semaine, et un bouton par jour (data : today, view, current).
export function monthView({ t, language, shown, data, onShift, onPick }) {
  const m = miniMonth(shown, { today: data.today, view: data.view, current: data.current, language });
  const arrow = (n, key) => h('button', { type: 'button', class: `side-arrow side-arrow-${n < 0 ? 'prev' : 'next'}`, 'aria-label': t(key), title: t(key), dataset: { focus: key }, on: { click: () => onShift(n) } });
  const head = h('div', { class: 'side-month-head' }, h('span', { class: 'side-month-title' }, m.title), arrow(-1, 'side.prevMonth'), arrow(1, 'side.nextMonth'));
  const names = h('div', { class: 'side-month-grid side-month-names', 'aria-hidden': 'true' }, h('span', { class: 'side-week' }, t('side.weekShort')), (WEEKDAYS[language] ?? WEEKDAYS.fr).map(d => h('span', null, d)));
  const rows = m.weeks.map(week => h('div', { class: 'side-month-grid' },
    h('span', { class: 'side-week', title: t('side.week', { n: week.number }) }, String(week.number)),
    week.days.map(d => h('button', {
      type: 'button', class: ['side-day', d.out && 'side-day-out', d.today && 'side-day-today', d.shown && 'side-day-shown'].filter(Boolean).join(' '),
      'aria-label': d.day, 'aria-current': d.today ? 'date' : undefined, dataset: { focus: d.day }, on: { click: () => onPick(d.day) },
    }, String(d.n)))));
  return h('section', { class: 'side-month', 'aria-label': t('side.month') }, head, names, rows);
}

// Une rubrique : son titre (un bouton qui la replie), le nombre de cases cochées, et ses lignes quand elle est ouverte.
// `more` : un bouton à côté du titre (le menu « … » d'une rubrique d'attribut), jamais dans le bouton du titre.
export function sectionView({ key, title, rows, badge = 0, open, onToggle, more = null }) {
  const head = h('button', { type: 'button', class: 'side-head', 'aria-expanded': String(open), dataset: { focus: `head:${key}` }, on: { click: onToggle } },
    h('span', { class: 'side-head-title' }, title), badge ? h('span', { class: 'side-badge' }, String(badge)) : null, h('span', { class: `side-chevron${open ? ' side-open' : ''}`, 'aria-hidden': 'true' }));
  return h('section', { class: 'side-section', dataset: { key } }, more ? h('div', { class: 'side-head-row' }, head, more) : head, open ? rows : null);
}

// La ligne de l'agenda relié : la table lue, son nombre de lignes, et « … » vers la fenêtre des colonnes (dans Grist seulement).
export function agendaLine({ t, table, rowCount, onOpenColumns }) {
  const columns = onOpenColumns ? h('button', { type: 'button', class: 'side-act', 'aria-label': t('side.columns'), title: t('side.columns'), dataset: { focus: 'columns' }, on: { click: () => onOpenColumns() } }, h('span', { class: 'side-icon side-icon-more', 'aria-hidden': 'true' })) : null;
  return h('div', { class: 'side-line' }, h('span', { class: 'side-dot', 'aria-hidden': 'true' }), h('span', { class: 'side-label' }, table, h('small', null, t('side.rows', { n: rowCount }))), columns);
}
