// Une ligne de « À modérer » : le titre, la date et le lieu, l'agenda (plusieurs agendas affichés), l'étape (circuit en deux étapes), puis « Voir », « Valider » ou « Publier », et
// « Refuser ». Un bouton grisé (jamais masqué) dit pourquoi au clic. `ctx` : ce que la fenêtre prête (createModerationWindow) : { t, language(), chip(...), problem() : la raison
// de griser quand l'événement ne porte pas la sienne, run(geste), onDecide(id, décision), onView(id) }.
import { h } from '../../kit/js/dom.js';
import { eventWhen } from '../bubble/when.js';

function stepLine(t, item, current) {
  if (!(item.twoSteps ?? current.circuit.steps === 2)) return null;
  if (item.step === 'publish') return t('mod.stepPublish');
  return item.establishment ? t('mod.stepValidateOf', { unit: item.establishment }) : t('mod.stepValidate');
}

export function itemRow(ctx, item, current) {
  const { t, chip, run, onDecide } = ctx;
  const title = item.titre || t('card.untitled');
  const when = eventWhen(item, ctx.language(), { allDay: t('card.allDay'), noDate: t('card.noDate') });
  // Plusieurs agendas affichés : la raison de griser est celle de l'agenda de l'événement ; sinon, celle de l'agenda dont la fenêtre règle le circuit.
  const refused = item.refusal !== undefined ? item.refusal : ctx.problem();
  const values = item.values ?? current;
  const step = stepLine(t, item, current);
  const first = item.step === 'validate'
    ? chip({ key: 'validate', label: t('mod.validate'), tip: t('mod.validateTip', { title, value: values.validated }), refused, onClick: () => run(() => onDecide(item.id, 'validated')) })
    : chip({ key: 'publish', label: t('mod.publish'), tip: t('mod.publishTip', { title, value: values.published }), refused, onClick: () => run(() => onDecide(item.id, 'published')) });
  const agenda = current.several && item.agendaName ? h('small', { class: 'trash-agenda mod-agenda' }, item.agendaName) : null;
  return h('li', { class: 'trash-item', dataset: { id: String(item.id), step: item.step, ...(item.agendaId ? { agenda: String(item.agendaId) } : {}) },
    'aria-label': [title, when, step, current.several ? item.agendaName : null].filter(Boolean).join(' · ') },
    h('span', { class: 'trash-text' }, h('strong', { class: 'trash-title' }, title), h('small', { class: 'trash-when' }, [when, item.lieu].filter(Boolean).join(' · ')),
      agenda, step ? h('small', { class: 'trash-by mod-step' }, step) : null),
    h('span', { class: 'app-chips' },
      chip({ key: 'view', label: t('mod.view'), tip: t('mod.viewTip', { title }), onClick: () => ctx.onView(item.id) }),
      first,
      chip({ key: 'refuse', label: t('mod.refuse'), tip: t('mod.refuseTip', { title, value: values.refused }), refused, onClick: () => run(() => onDecide(item.id, 'refused')) })));
}
