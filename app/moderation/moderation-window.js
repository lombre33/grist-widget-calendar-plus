// La fenêtre « À modérer » (maquette « Agenda PUI » du 03/12) : les événements qui attendent une décision dans l'agenda ouvert, le plus proche d'abord, chacun avec sa date, son
// lieu, son étape (dans un circuit en deux étapes) et « Voir », puis « Valider » ou « Publier », et « Refuser ». En bas, « Circuit de validation » : une ou deux étapes, et
// l'attribut qui dit l'établissement de l'événement (choix du porteur du 04/12, 11 h 42). La fenêtre n'écrit rien elle-même : l'hôte le fait (`onDecide`, `onCircuit`), et
// chaque geste entre dans la pile Annuler / Rétablir.
import { h } from '../../kit/js/dom.js';
import { emptyScreen } from '../ui/empty.js';
import { createFrame } from '../ui/frame.js';
import { itemRow } from './moderation-item.js';
import { reasonLine } from '../reason.js';

// info() : { name, column, published, validated, refused (les valeurs), items: [ligne du module + step, establishment], circuit: { steps, establishment, candidates: [{ id,
// label }], busy (des événements attendent la publication), unitLabel } } ; onDecide(id, 'validated' | 'published' | 'refused'), onView(id), onCircuit({ steps, establishment }) :
// des promesses ; problem() : la raison de griser les décisions et le circuit (l'administration de l'agenda, app/rights/), ou null. « Voir » reste à tous.
// Plusieurs agendas affichés (lot 3, `several`) : chaque événement porte son agenda (`agendaName`), ses valeurs (`values`), son circuit (`twoSteps`) et la raison de griser ses
// décisions (`refusal`) ; le circuit montré est celui de l'agenda choisi au-dessus de lui (`circuit.agendas`), `info(numéro)` et `problem(numéro)` le disent, et `onCircuit` reçoit
// `agendaId`.
export function createModerationWindow({ I18n, info, onDecide, onView, onCircuit = async () => {}, problem = () => null }) {
  const t = (key, vars) => I18n.t(key, vars);
  const win = createFrame({ id: 'app-moderation-window', titleId: 'app-moderation-title', size: 'lg' });
  const { cancel, ok } = win.addButtons();
  ok.remove(); // une liste de décisions : pas de bouton principal, « Fermer » seul
  cancel.addEventListener('click', () => win.hide());
  const list = h('ul', { class: 'trash-list', role: 'list' });
  const { element: why, show: explain } = reasonLine('attr-note app-ui-why');
  let busy = false;
  let circuitId = null;
  const run = async gesture => {
    if (busy) return;
    busy = true;
    try { await gesture(); } catch (error) { /* l'hôte a dit pourquoi */ } finally { busy = false; }
  };
  // Un bouton grisé (jamais masqué) : le clic dit pourquoi, sous l'introduction.
  const chip = ({ key, label, tip, refused, pressed, onClick }) => h('button', { type: 'button', class: 'gf-btn gf-btn-sm app-chip', dataset: { moderate: key },
    'aria-disabled': refused ? 'true' : undefined, 'aria-pressed': pressed === undefined ? undefined : String(pressed), title: refused ? t(refused) : tip,
    on: { click: refused ? () => explain(t(refused)) : onClick } }, label);

  // « Circuit de validation » : une ou deux étapes, et l'attribut de l'établissement. Réglage de l'agenda : l'administration seule ; repasser à une étape attend que plus aucun
  // événement n'attende la publication ; deux étapes demandent un attribut qui dise l'établissement.
  function circuitPart(current) {
    const { circuit } = current;
    const refused = problem(circuitId);
    const oneRefused = refused ?? (circuit.steps === 2 && circuit.busy ? 'moderation.stepsBusy' : null);
    const twoRefused = refused ?? (circuit.candidates.length ? null : 'moderation.noUnit');
    const target = circuit.agendaId !== undefined ? { agendaId: circuit.agendaId } : {};
    const choose = steps => run(() => onCircuit({ ...target, steps, establishment: circuit.establishment ?? circuit.candidates[0]?.id ?? null }));
    const select = h('select', { id: 'mod-unit', class: 'attr-input', 'aria-label': t('mod.unitLabel'), 'aria-disabled': refused ? 'true' : undefined,
      on: { change: () => (refused ? (explain(t(refused)), fill()) : run(() => onCircuit({ ...target, steps: 2, establishment: select.value }))) } },
    circuit.candidates.map(c => h('option', { value: c.id, selected: c.id === circuit.establishment || undefined }, c.label)));
    return h('section', { class: 'mod-circuit', 'aria-labelledby': 'mod-circuit-title' },
      h('h3', { id: 'mod-circuit-title', class: 'setup-heading' }, t('mod.circuit')),
      circuitAgendas(circuit),
      h('span', { class: 'app-chips', role: 'group', 'aria-label': t('mod.circuit') },
        chip({ key: 'one-step', label: t('mod.oneStep'), tip: t('mod.oneStepTip'), refused: circuit.steps === 1 ? null : oneRefused, pressed: circuit.steps === 1,
          onClick: () => (circuit.steps === 1 ? null : choose(1)) }),
        chip({ key: 'two-steps', label: t('mod.twoSteps'), tip: t('mod.twoStepsTip'), refused: circuit.steps === 2 ? null : twoRefused, pressed: circuit.steps === 2,
          onClick: () => (circuit.steps === 2 ? null : choose(2)) })),
      circuit.steps === 2 ? h('label', { class: 'attr-note mod-unit' }, `${t('mod.unitLabel')} `, select) : null,
      h('p', { class: 'attr-note' }, t(circuit.steps === 2 ? 'mod.twoStepsNote' : 'mod.oneStepNote')));
  }

  // Plusieurs agendas modérés affichés : l'agenda dont le circuit se règle, une pastille chacun (le circuit est propre à chaque agenda).
  function circuitAgendas(circuit) {
    if ((circuit.agendas?.length ?? 0) < 2) return null;
    return h('span', { class: 'app-chips mod-circuit-agendas', role: 'group', 'aria-label': t('mod.circuitAgenda') }, circuit.agendas.map(agenda => chip({ key: `agenda-${agenda.id}`,
      label: agenda.name, tip: t('mod.circuitAgendaTip', { name: agenda.name }), pressed: agenda.id === circuit.agendaId, onClick: () => { circuitId = agenda.id; explain(''); fill(); } })));
  }

  // Ce que chaque ligne emploie de la fenêtre (moderation-item.js).
  const rowContext = { t, language: () => I18n.language, chip, problem: () => problem(circuitId), run, onDecide, onView: id => { win.hide(); onView(id); } };

  function fill() {
    const current = info(circuitId);
    const help = current.several ? t('mod.introSeveral', { names: current.names.join(', ') })
      : t(current.circuit.steps === 2 ? 'mod.introTwo' : 'mod.intro', { name: current.name, column: current.column });
    win.setTexts({ title: t('mod.title'), sub: t('mod.sub'), help, note: t('mod.note'), close: t('app.close') });
    cancel.textContent = t('app.close');
    list.setAttribute('aria-label', t('mod.list'));
    list.replaceChildren(...current.items.map(item => itemRow(rowContext, item, current)));
    win.body.replaceChildren(why, current.items.length ? list : emptyScreen({ name: 'check', title: t('mod.empty'), text: t('mod.empty.text'), className: 'mod-none' }), circuitPart(current));
  }

  return {
    open() { circuitId = null; fill(); win.show(() => list.querySelector('button') ?? cancel); },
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
