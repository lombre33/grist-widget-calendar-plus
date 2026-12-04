// La fenêtre « À modérer » (maquette « Agenda PUI » du 03/12) : les événements qui attendent une décision dans l'agenda ouvert, le plus proche d'abord, chacun avec sa date, son
// lieu, son étape (dans un circuit en deux étapes) et « Voir », puis « Valider » ou « Publier », et « Refuser ». En bas, « Circuit de validation » : une ou deux étapes, et
// l'attribut qui dit l'établissement de l'événement (choix du porteur du 04/12, 11 h 42). La fenêtre n'écrit rien elle-même : l'hôte le fait (`onDecide`, `onCircuit`), et
// chaque geste entre dans la pile Annuler / Rétablir.
import { h } from '../../kit/js/dom.js';
import { createFrame } from '../ui/frame.js';
import { eventWhen } from '../bubble/when.js';
import { reasonLine } from '../reason.js';

const DECIDE = { validate: 'validate', publish: 'publish' };

// info() : { name, column, published, validated, refused (les valeurs), items: [ligne du module + step, establishment], circuit: { steps, establishment, candidates: [{ id,
// label }], busy (des événements attendent la publication), unitLabel } } ; onDecide(id, 'validated' | 'published' | 'refused'), onView(id), onCircuit({ steps, establishment }) :
// des promesses ; problem() : la raison de griser les décisions et le circuit (l'administration de l'agenda, app/rights/), ou null. « Voir » reste à tous.
export function createModerationWindow({ I18n, info, onDecide, onView, onCircuit = async () => {}, problem = () => null }) {
  const t = (key, vars) => I18n.t(key, vars);
  const win = createFrame({ id: 'app-moderation-window', titleId: 'app-moderation-title', size: 'lg' });
  const { cancel, ok } = win.addButtons();
  ok.remove(); // une liste de décisions : pas de bouton principal, « Fermer » seul
  cancel.addEventListener('click', () => win.hide());
  const list = h('ul', { class: 'trash-list', role: 'list' });
  const { element: why, show: explain } = reasonLine('attr-note app-ui-why');
  let busy = false;
  const run = async gesture => {
    if (busy) return;
    busy = true;
    try { await gesture(); } catch (error) { /* l'hôte a dit pourquoi */ } finally { busy = false; }
  };
  // Un bouton grisé (jamais masqué) : le clic dit pourquoi, sous l'introduction.
  const chip = ({ key, label, tip, refused, pressed, onClick }) => h('button', { type: 'button', class: 'app-chip', dataset: { moderate: key },
    'aria-disabled': refused ? 'true' : undefined, 'aria-pressed': pressed === undefined ? undefined : String(pressed), title: refused ? t(refused) : tip,
    on: { click: refused ? () => explain(t(refused)) : onClick } }, label);

  function stepLine(item, current) {
    if (current.circuit.steps !== 2) return null;
    if (item.step === 'publish') return t('mod.stepPublish');
    return item.establishment ? t('mod.stepValidateOf', { unit: item.establishment }) : t('mod.stepValidate');
  }

  function itemRow(item, current) {
    const title = item.titre || t('card.untitled');
    const when = eventWhen(item, I18n.language, { allDay: t('card.allDay'), noDate: t('card.noDate') });
    const refused = problem();
    const step = stepLine(item, current);
    const first = item.step === DECIDE.validate
      ? chip({ key: 'validate', label: t('mod.validate'), tip: t('mod.validateTip', { title, value: current.validated }), refused, onClick: () => run(() => onDecide(item.id, 'validated')) })
      : chip({ key: 'publish', label: t('mod.publish'), tip: t('mod.publishTip', { title, value: current.published }), refused, onClick: () => run(() => onDecide(item.id, 'published')) });
    return h('li', { class: 'trash-item', dataset: { id: String(item.id), step: item.step }, 'aria-label': [title, when, step].filter(Boolean).join(' · ') },
      h('span', { class: 'trash-text' }, h('strong', { class: 'trash-title' }, title), h('small', { class: 'trash-when' }, [when, item.lieu].filter(Boolean).join(' · ')),
        step ? h('small', { class: 'trash-by mod-step' }, step) : null),
      h('span', { class: 'app-chips' },
        chip({ key: 'view', label: t('mod.view'), tip: t('mod.viewTip', { title }), onClick: () => { win.hide(); onView(item.id); } }),
        first,
        chip({ key: 'refuse', label: t('mod.refuse'), tip: t('mod.refuseTip', { title, value: current.refused }), refused, onClick: () => run(() => onDecide(item.id, 'refused')) })));
  }

  // « Circuit de validation » : une ou deux étapes, et l'attribut de l'établissement. Réglage de l'agenda : l'administration seule ; repasser à une étape attend que plus aucun
  // événement n'attende la publication ; deux étapes demandent un attribut qui dise l'établissement.
  function circuitPart(current) {
    const { circuit } = current;
    const refused = problem();
    const oneRefused = refused ?? (circuit.steps === 2 && circuit.busy ? 'moderation.stepsBusy' : null);
    const twoRefused = refused ?? (circuit.candidates.length ? null : 'moderation.noUnit');
    const choose = steps => run(() => onCircuit({ steps, establishment: circuit.establishment ?? circuit.candidates[0]?.id ?? null }));
    const select = h('select', { id: 'mod-unit', class: 'attr-input', 'aria-label': t('mod.unitLabel'), 'aria-disabled': refused ? 'true' : undefined,
      on: { change: () => (refused ? (explain(t(refused)), fill()) : run(() => onCircuit({ steps: 2, establishment: select.value }))) } },
    circuit.candidates.map(c => h('option', { value: c.id, selected: c.id === circuit.establishment || undefined }, c.label)));
    return h('section', { class: 'mod-circuit', 'aria-labelledby': 'mod-circuit-title' },
      h('h3', { id: 'mod-circuit-title', class: 'setup-heading' }, t('mod.circuit')),
      h('span', { class: 'app-chips', role: 'group', 'aria-label': t('mod.circuit') },
        chip({ key: 'one-step', label: t('mod.oneStep'), tip: t('mod.oneStepTip'), refused: circuit.steps === 1 ? null : oneRefused, pressed: circuit.steps === 1,
          onClick: () => (circuit.steps === 1 ? null : choose(1)) }),
        chip({ key: 'two-steps', label: t('mod.twoSteps'), tip: t('mod.twoStepsTip'), refused: circuit.steps === 2 ? null : twoRefused, pressed: circuit.steps === 2,
          onClick: () => (circuit.steps === 2 ? null : choose(2)) })),
      circuit.steps === 2 ? h('label', { class: 'attr-note mod-unit' }, `${t('mod.unitLabel')} `, select) : null,
      h('p', { class: 'attr-note' }, t(circuit.steps === 2 ? 'mod.twoStepsNote' : 'mod.oneStepNote')));
  }

  function fill() {
    const current = info();
    win.setTexts({ title: t('mod.title'), sub: t('mod.sub'), note: t('mod.note'), close: t('app.close') });
    cancel.textContent = t('app.close');
    list.setAttribute('aria-label', t('mod.list'));
    list.replaceChildren(...current.items.map(item => itemRow(item, current)));
    const intro = h('p', { class: 'attr-intro' }, t(current.circuit.steps === 2 ? 'mod.introTwo' : 'mod.intro', { name: current.name, column: current.column }));
    win.body.replaceChildren(intro, why, current.items.length ? list : h('p', { class: 'attr-note trash-none' }, t('mod.empty')), circuitPart(current));
  }

  return {
    open() { fill(); win.show(() => list.querySelector('button') ?? cancel); },
    // La source a changé (une décision, une écriture ailleurs) : la liste suit, le clavier reste sur la même ligne quand elle est encore là.
    refresh() {
      if (!win.isOpen()) return;
      const at = [...list.children].indexOf(document.activeElement?.closest?.('li'));
      fill();
      if (at >= 0) (list.children[Math.min(at, list.children.length - 1)]?.querySelector('[data-moderate="publish"], [data-moderate="validate"]') ?? cancel).focus();
    },
    retranslate() { if (win.isOpen()) fill(); },
    isOpen: () => win.isOpen(),
  };
}
