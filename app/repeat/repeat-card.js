// La partie « Répéter » de la fiche d'un événement (app/repeat/) : repliée par défaut comme « Reporter », son résumé dit la répétition (« Chaque semaine, jusqu'au 31 mars ») ;
// ouverte, une pastille par répétition (la sienne enfoncée) et la fin de la répétition (un jour, « Appliquer », « Sans fin »). Ouverte depuis une occurrence, elle dit que le geste
// vaut pour toute la série. Grisée avec sa raison quand le geste ne peut pas s'écrire (charte : grisé jamais masqué).
import { h } from '../../kit/js/dom.js';
import { foldSection } from '../bubble/fold.js';
import { CHOIX_DE_REPETITION } from '../../kit/js/calendrier/noyau/repetitions.js';

// Le résumé de la répétition d'une ligne, dans la langue de l'interface. format(jour) : le jour lisible.
export function repeatSummary(repetition, { t, format }) {
  if (!repetition) return t('repeat.none');
  if (repetition.inconnue) return t('repeat.unknown', { text: repetition.text });
  const rule = repetition.key ? t(`repeat.${repetition.key}`) : repetition.text;
  return repetition.until ? t('repeat.summaryUntil', { rule, date: format(repetition.until) }) : rule;
}

const disabledAttrs = (disabled, reason) => ({ 'aria-disabled': disabled ? 'true' : 'false', title: disabled ? reason : null });

// repeat : { disabled, reason, untilDisabled, untilReason, format(jour), set(change) } (change : { key } ou { until }) ; pins : fold.js ; showReason : la ligne de raison de la fiche.
export function repeatFold(line, { t, repeat, showReason, pins }) {
  const current = line.repetition ?? null;
  const pick = key => (repeat.disabled ? showReason(repeat.reason) : repeat.set({ key }));
  const chip = (key, label) => h('button', {
    type: 'button', class: 'gf-btn gf-btn-sm app-chip', 'aria-pressed': String((current?.key ?? null) === key && !current?.inconnue), dataset: { repeat: key ?? 'none' },
    ...disabledAttrs(repeat.disabled, repeat.reason), on: { click: () => pick(key) },
  }, label);
  const chips = [chip(null, t('repeat.none')), ...CHOIX_DE_REPETITION.map(choice => chip(choice.key, t(`repeat.${choice.key}`)))];
  const picker = h('input', { type: 'date', class: 'app-bubble-date', 'aria-label': t('repeat.until'), ...disabledAttrs(repeat.untilDisabled, repeat.untilReason) });
  picker.value = current?.until ?? '';
  if (repeat.untilDisabled) picker.readOnly = true;
  const until = value => (repeat.untilDisabled ? showReason(repeat.untilReason) : repeat.set({ until: value }));
  const apply = h('button', { type: 'button', class: 'gf-btn gf-btn-sm app-chip', dataset: { repeat: 'until' }, ...disabledAttrs(repeat.untilDisabled, repeat.untilReason),
    on: { click: () => (picker.value || repeat.untilDisabled ? until(picker.value) : showReason(t('repeat.untilPick'))) } }, t('repeat.untilApply'));
  const forever = h('button', { type: 'button', class: 'gf-btn gf-btn-sm app-chip', dataset: { repeat: 'forever' }, ...disabledAttrs(repeat.untilDisabled, repeat.untilReason),
    on: { click: () => until(null) } }, t('repeat.forever'));
  const series = line.occurrence ? h('p', { class: 'app-bubble-note app-repeat-series' }, t('repeat.series', { date: repeat.format(line.serie.debut.slice(0, 10)) })) : null;
  const untilRow = h('span', { class: 'app-chips app-repeat-until' }, h('span', { class: 'app-repeat-until-label' }, t('repeat.until')), picker, apply, forever);
  return foldSection({ key: 'repeat', name: 'repeat', label: t('repeat.label'), summary: repeatSummary(current, { t, format: repeat.format }), pins, t, className: 'app-bubble-repeat',
    body: h('div', { class: 'app-repeat-body' }, series, h('span', { class: 'app-chips' }, ...chips), untilRow) });
}
