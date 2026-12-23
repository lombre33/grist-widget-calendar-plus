// La fenêtre « Qui administre cet agenda ? » (menu « … » de l'agenda, hors de GFS ; choix du porteur du 04/12, 11 h 42) : les groupes d'une table d'appariement de Grist, cochés
// pour l'agenda ouvert, administrent l'agenda avec les propriétaires du document. Avant les règles, cocher prépare « Poser les règles » ; après, chaque case s'enregistre aussitôt
// (Annuler et Rétablir la défont), et « Retirer les règles… » revient en arrière. Poser et retirer rechargent la page de chacun (Grist) : une confirmation d'abord. Chaque geste
// impossible reste visible, grisé, avec sa raison (charte). La fenêtre n'écrit rien elle-même : l'hôte le fait (`onPose`, `onRemove`, `onToggle`).
import { h } from '../../kit/js/dom.js';
import { Dialogs } from '../../kit/js/dialogs.js';
import { createFrame } from '../ui/frame.js';
import { reasonLine } from '../reason.js';
import { groupsProblem, poseProblem, removeProblem } from './groups.js';

// La source des groupes montrée : celle des règles posées, sinon celle choisie dans la fenêtre, sinon la première.
const sourceOf = (view, chosen) => (view.posed ? view.source : view.sources.find(s => s.key === chosen) ?? view.source);

// load(chosen) : une promesse de ce que la fenêtre montre (admins-source.js `adminsInfo`) ; name() : le nom de l'agenda ouvert ; onPose({ key, groups }), onRemove(),
// onToggle(groups) : des promesses (l'hôte écrit, et entre un groupe coché dans la pile) ; refusal(erreur) → la clé de la raison d'un refus, dite dans la fenêtre (elle est
// modale : l'avis sous le calendrier ne se voit pas) ; confirm : la confirmation du kit.
export function createAdminsWindow({ I18n, load, name, onPose, onRemove, onToggle, refusal = () => 'refusal.other', confirm = options => Dialogs.confirm(options) }) {
  const t = (key, vars) => I18n.t(key, vars);
  const win = createFrame({ id: 'app-admins-window', titleId: 'app-admins-title', size: 'md' });
  const { first: removeButton, cancel, ok: poseButton } = win.addButtons('pp-modal-danger');
  cancel.addEventListener('click', () => win.hide());
  const { element: why, show: explain } = reasonLine('attr-note app-ui-why');
  let view = null;
  let chosen = null;
  let picked = [];
  let busy = false;
  let seq = 0;

  const run = async (gesture, { quiet = true } = {}) => {
    if (busy) return;
    if (quiet) explain('');
    busy = true;
    try { await gesture(); } catch (error) { explain(t(refusal(error))); } finally { busy = false; }
  };
  // Relire Grist (les règles, la cellule de l'agenda) ; seule la dernière lecture compte.
  async function reread() {
    const mine = ++seq;
    try {
      const next = await load(chosen);
      if (mine !== seq) return;
      view = next;
      if (view.posed) picked = view.groups;
      fill();
    } catch (error) {
      if (mine === seq) explain(t('admins.readFailed'));
    }
  }
  const gray = (button, problem, tip) => {
    button.setAttribute('aria-disabled', problem ? 'true' : 'false');
    button.title = problem ? t(problem) : tip;
  };

  // Une case par groupe ; grisée (jamais masquée) quand la personne ne peut pas lire les règles.
  function groupBox(group) {
    const problem = groupsProblem(view);
    const input = h('input', { type: 'checkbox', checked: picked.includes(group), 'aria-disabled': problem ? 'true' : undefined, title: problem ? t(problem) : undefined,
      dataset: { group }, on: { click: event => toggle(event, group, problem) } });
    return h('label', { class: 'agenda-check admins-group' }, input, h('span', null, group));
  }
  function toggle(event, group, problem) {
    if (problem || busy) { event.preventDefault(); if (problem) explain(t(problem)); return; }
    const next = picked.includes(group) ? picked.filter(g => g !== group) : [...picked, group];
    if (!view.posed) { picked = next; fill(group); return; }
    event.preventDefault(); // la case suit Grist, relue après l'écriture
    run(async () => { await onToggle(next); await reread(); });
  }

  // Le choix de la source des groupes (avant les règles, quand le document en a plusieurs), ou la phrase qui la nomme.
  function sourceLine(source) {
    if (view.posed) return h('p', { class: 'attr-note admins-source' }, t('admins.sourceFixed', { label: source.label }));
    if (view.sources.length === 1) return h('p', { class: 'attr-note admins-source' }, t('admins.sourceOne', { label: source.label }));
    const select = h('select', { id: 'admins-source', class: 'attr-input', on: { change: () => { chosen = select.value; picked = []; fill(); } } },
      view.sources.map(s => h('option', { value: s.key, selected: s.key === source.key || undefined }, s.label)));
    return h('label', { class: 'attr-note admins-source' }, `${t('admins.sourceLabel')} `, select);
  }

  // Ce qui empêche de choisir des groupes (une phrase seule, sans case ni liste), ou null.
  function blocker() {
    if (!view.readable) return 'admins.ownerOnly';
    if (view.posed) return null;
    if (view.clash) return 'admins.clash';
    if (!view.attributes) return 'admins.noAttribute';
    return view.sources.length ? null : 'admins.noSource';
  }

  // Grist ne sait pas encore qui est dans quel groupe : les trois gestes à faire dans Grist, repliés sous leur titre (audit du 23/12 : 737 caractères à l'ouverture).
  const howTo = () => h('details', { class: 'app-more' }, h('summary', null, t('admins.howTo')), h('ol', null, ['admins.howTo1', 'admins.howTo2', 'admins.howTo3'].map(key => h('li', null, t(key)))));

  function groupsPart() {
    const source = sourceOf(view, chosen);
    const values = [...new Set([...(source?.values ?? []), ...view.groups, ...picked])];
    const list = values.length
      ? h('fieldset', { class: 'admins-groups' }, h('legend', { class: 'setup-heading' }, t('admins.groups', { name: name() })), values.map(groupBox))
      : h('p', { class: 'attr-note admins-none' }, t('admins.noValues', { label: source?.label ?? '' }));
    return [sourceLine(source), list, h('p', { class: 'attr-note' }, t(view.posed ? 'admins.posedNote' : 'admins.notPosedNote'))];
  }

  // `focusGroup` : la case qui garde le clavier après un redessin.
  function fill(focusGroup = null) {
    win.setTexts({ title: t('admins.menu'), sub: t('admins.sub'), help: t('admins.help'), close: t('app.close') });
    cancel.textContent = t('app.close');
    poseButton.textContent = t('admins.pose');
    removeButton.textContent = t('admins.remove');
    const intro = h('p', { class: 'attr-intro' }, t('admins.intro', { name: name() }));
    if (!view) {
      win.body.replaceChildren(intro, why, h('p', { class: 'attr-note admins-reading' }, t('admins.reading')));
      gray(poseButton, 'admins.reading', '');
      gray(removeButton, 'admins.reading', '');
      return;
    }
    const stop = blocker();
    win.body.replaceChildren(intro, why, ...(stop ? [h('p', { class: 'attr-note admins-blocker' }, t(stop)), stop === 'admins.noAttribute' ? howTo() : null].filter(Boolean) : groupsPart()));
    gray(poseButton, poseProblem(view, picked), t('admins.poseTip'));
    gray(removeButton, removeProblem(view), t('admins.removeTip'));
    if (focusGroup) win.body.querySelector(`input[data-group="${CSS.escape(focusGroup)}"]`)?.focus();
  }

  async function pose() {
    const problem = view ? poseProblem(view, picked) : 'admins.reading';
    if (problem) { explain(t(problem)); return; }
    const groups = picked.join(', ');
    if (!(await confirm({ title: t('admins.poseConfirmTitle'), message: t('admins.poseConfirm', { groups, n: picked.length, name: name() }), confirmLabel: t('admins.pose') }))) return;
    explain(t('admins.reloading'));
    await run(async () => { await onPose({ key: sourceOf(view, chosen).key, groups: picked }); await reread(); }, { quiet: false });
  }
  async function remove() {
    const problem = view ? removeProblem(view) : 'admins.reading';
    if (problem) { explain(t(problem)); return; }
    if (!(await confirm({ title: t('admins.removeConfirmTitle'), message: t('admins.removeConfirm'), confirmLabel: t('admins.removeOk'), danger: true }))) return;
    explain(t('admins.reloading'));
    await run(async () => { await onRemove(); await reread(); }, { quiet: false });
  }
  poseButton.addEventListener('click', () => { pose(); });
  removeButton.addEventListener('click', () => { remove(); });

  return {
    async open() {
      view = null;
      chosen = null;
      picked = [];
      explain('');
      fill();
      win.show(() => cancel);
      const mine = ++seq;
      try {
        const next = await load(null);
        if (mine !== seq) return;
        view = next;
        picked = view.groups;
        fill();
        (win.body.querySelector('input, select') ?? cancel).focus();
      } catch (error) {
        if (mine === seq) explain(t('admins.readFailed'));
      }
    },
    // La source a changé (Annuler, Rétablir, une écriture ailleurs) : la fenêtre relit Grist.
    refresh() { if (win.isOpen() && view && !busy) reread(); },
    retranslate() { if (win.isOpen()) fill(); },
    isOpen: () => win.isOpen(),
  };
}
