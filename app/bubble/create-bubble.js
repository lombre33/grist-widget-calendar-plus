// La bulle de création (maquette v4.1, capture 29) : le titre, la date et ses heures de début et de fin tapées à la main (retour du 03/12), les pastilles de durée (30 min, 1 h,
// 1 h 30, 2 h, Journée), celles d'une colonne Choix, la personne choisie
// dans l'annuaire de GFS (grisé avec sa raison ailleurs), la table où la ligne s'écrit, « Plus d'options » (la ligne est créée puis sélectionnée dans Grist, où le reste se remplit)
// et « Enregistrer ». Entrée enregistre, Échap ferme. Rien ne s'écrit sans titre.
import { h } from '../../kit/js/dom.js';
import { icon } from '../bar/bar.js';
import { DURATIONS, draftFrom, draftTimes, isPicked, pickDuration, requestOf, setEnd, setStart } from './draft.js';
import { timeFields } from './time-fields.js';
import { longDay } from './when.js';
import { reasonLine } from '../reason.js';
import { openBubble } from './popover.js';

const durationLabel = (t, minutes) => (minutes ? t(`create.min${minutes}`) : t('create.allDay'));

function chip({ label, on, disabled, reason, dot, onPick, explain }) {
  const button = h('button', {
    type: 'button', class: 'app-chip', 'aria-pressed': String(Boolean(on)), 'aria-disabled': disabled ? 'true' : 'false', title: disabled ? reason : label,
    on: { click: () => (disabled ? explain(reason) : onPick()) },
  }, dot ? h('span', { class: 'app-chip-dot', 'aria-hidden': 'true' }) : null, label);
  if (dot) button.style.setProperty('--chip-dot', dot);
  return button;
}

// La ligne « Personne » : le nom choisi (avec de quoi le retirer) et « Choisir dans l'annuaire… », grisé avec sa raison (`refused`, déjà traduite) hors de GFS ou sans colonne.
function personRow({ t, refused, explain, pickPerson }) {
  let chosen = null;
  const slot = h('span', { class: 'app-bubble-row-text app-create-person' });
  async function choose() {
    try {
      const picked = await pickPerson();
      if (picked?.name) { chosen = picked; explain(''); render(); }
    } catch (error) {
      explain(error?.reasonText ?? t('person.failed'));
    }
  }
  function render() {
    const name = chosen?.name ?? '';
    const pick = h('button', { type: 'button', class: 'app-link-button', 'aria-disabled': refused ? 'true' : 'false', title: refused ?? t('person.pickTip'),
      on: { click: () => (refused ? explain(refused) : choose()) } }, name ? t('person.change') : t('person.pick'));
    const clear = name ? h('button', { type: 'button', class: 'app-bubble-tool app-create-person-clear', 'aria-label': t('person.clear', { name }), title: t('person.clear', { name }),
      on: { click: () => { chosen = null; render(); slot.querySelector('.app-link-button')?.focus(); } } }, icon('x')) : null;
    slot.replaceChildren(...[name ? h('span', { class: 'app-create-person-name' }, name) : null, clear, pick].filter(Boolean));
  }
  render();
  return { element: h('div', { class: 'app-bubble-row' }, icon('person'), slot), chosen: () => chosen };
}

// info : { table, timed, withEnd, choices, person, demo } (`person` : la clé de la raison de griser l'annuaire, ou null) ; save(demande) et more(demande) : des promesses (refusées :
// la bulle reste ouverte, avec la raison) ; pickPerson() : la fenêtre de l'annuaire de GFS, qui rend la personne choisie ({ name, table, ligne }) ou null.
export function createBubbleContent({ t, language, request, info, save, more, close, pickPerson = async () => null }) {
  let draft = draftFrom(request, { timed: info.timed });
  let choice = null;
  const title = h('input', { type: 'text', class: 'app-create-title', 'aria-label': t('create.titleLabel'), placeholder: t('create.title'), autocomplete: 'off' });
  const day = h('span', { class: 'app-create-day' });
  const durations = h('div', { class: 'app-chips app-chips-indent' });
  const choices = h('div', { class: 'app-chips' });
  const { element: reason, show: explain } = reasonLine('app-bubble-reason');
  // Une durée demande une colonne Début qui garde l'heure et une colonne Fin ; « Journée » marche toujours.
  const durationReason = !info.timed ? t('create.dateOnly') : (!info.withEnd ? t('create.noEnd') : null);
  const person = personRow({ t, refused: info.person === null ? null : t(info.person ?? 'person.notGfs'), explain, pickPerson });
  // Les heures tapées : le début garde la durée, la fin la change. Une heure illisible, ou une fin qui ne vient pas après le début, est refusée, dite, et l'heure d'avant revient.
  const typed = (minutes, next, refusal) => {
    if (next) draft = next;
    explain(next ? '' : t(minutes === null ? 'create.timeUnreadable' : refusal));
    render();
    return Boolean(next);
  };
  const times = timeFields({
    t, explain, onEnter: () => submit(save), startReason: info.timed ? null : t('create.dateOnly'), endReason: durationReason,
    onStart: minutes => typed(minutes, setStart(draft, minutes)),
    onEnd: minutes => typed(minutes, setEnd(draft, minutes), 'create.endBefore'),
  });

  function render() {
    day.textContent = `${longDay(draft.day, language, { withYear: false })} ·`;
    times.set(draftTimes(draft));
    durations.replaceChildren(...[...DURATIONS, 0].map(minutes => chip({
      label: durationLabel(t, minutes), on: isPicked(draft, minutes), explain, disabled: Boolean(minutes && durationReason), reason: durationReason,
      onPick: () => { draft = pickDuration(draft, minutes); render(); },
    })));
    if (info.choices) choices.replaceChildren(...info.choices.options.map(option => chip({ label: option.value, on: choice === option.value, dot: option.text || option.fill, explain, onPick: () => { choice = choice === option.value ? null : option.value; render(); } })));
  }

  async function submit(run) {
    if (!title.value.trim()) { explain(t('create.needTitle')); title.focus(); return; }
    explain('');
    try {
      await run({ titre: title.value, ...requestOf(draft), choice: choice && info.choices ? { colId: info.choices.colId, value: choice } : null, person: person.chosen() });
      close();
    } catch (error) {
      explain(error?.reasonText ?? t('refusal.other'));
    }
  }

  title.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); submit(save); } });
  render();
  const kind = h('div', { class: 'app-create-head' }, h('span', { class: 'app-create-kind' }, t('create.kind')),
    h('button', { type: 'button', class: 'app-bubble-tool', 'aria-label': t('card.close'), title: t('card.close'), on: { click: () => close({ focusAnchor: true }) } }, icon('x')));
  const moreButton = h('button', { type: 'button', class: 'app-link-button', 'aria-disabled': info.demo ? 'true' : 'false', title: info.demo ? t('create.moreDemo') : t('create.moreTip'),
    on: { click: () => (info.demo ? explain(t('create.moreDemo')) : submit(more)) } }, t('create.more'));
  const foot = h('div', { class: 'app-create-foot' }, moreButton, h('button', { type: 'button', class: 'app-primary', on: { click: () => submit(save) } }, t('create.save')));
  return {
    title,
    content: [kind, title, h('div', { class: 'app-bubble-row app-create-when' }, icon('clock'), day, times.element), durations,
      info.choices ? h('div', { class: 'app-bubble-row app-bubble-row-top', title: info.choices.label }, icon('tag'), choices) : null, person.element,
      h('p', { class: 'app-create-note' }, info.demo ? t('create.noteDemo') : t('create.note', { table: info.table })), reason, foot].filter(Boolean),
  };
}

// Rend une promesse tenue quand la bulle se ferme (enregistrée ou non) : le module garde la case marquée, ou le bloc fantôme, jusque-là.
export function openCreateBubble({ host, anchor, minTop, point, t, language, request, info, save, more, pickPerson }) {
  return new Promise(resolve => {
    let bubble = null;
    const close = options => bubble?.close(options);
    const { title, content } = createBubbleContent({ t, language, request, info, save, more, close, pickPerson });
    bubble = openBubble({ host, anchor, minTop, point, label: t('create.kind'), className: 'app-create', content, focus: title, onClose: () => resolve() });
  });
}
