// La bulle de création (maquette v4.1, capture 29 ; fiche D du 03/12) : le bandeau « Événement · agenda », le titre, la date et ses heures de début et de fin tapées à la main
// (retour du 03/12), les pastilles de durée (30 min, 1 h, 1 h 30, 2 h, Journée), l'encadré des attributs de la fiche (create-fields.js), la personne choisie
// dans l'annuaire de GFS (grisé avec sa raison ailleurs), la table où la ligne s'écrit, « Plus d'options » (la ligne est créée puis sélectionnée dans Grist, où le reste se remplit)
// et « Enregistrer ». Entrée enregistre, Échap ferme. Rien ne s'écrit sans titre.
import { h } from '../../kit/js/dom.js';
import { icon } from '../bar/bar.js';
import { DURATIONS, draftFrom, draftTimes, isPicked, pickDuration, requestOf, setDay, setEnd, setEndDay, setStart } from './draft.js';
import { timeFields } from './time-fields.js';
import { createFields } from './create-fields.js';
import { reasonLine } from '../reason.js';
import { openBubble } from './popover.js';
import { weekdayOf } from './when.js';
import { roomPreset } from '../reservation/reservation-model.js';

const durationLabel = (t, minutes) => (minutes ? t(`create.min${minutes}`) : t('create.allDay'));

function chip({ label, on, disabled, reason, onPick, explain }) {
  const button = h('button', {
    type: 'button', class: 'gf-btn gf-btn-sm app-chip', 'aria-pressed': String(Boolean(on)), 'aria-disabled': disabled ? 'true' : 'false', title: disabled ? reason : label,
    on: { click: () => (disabled ? explain(reason) : onPick()) },
  }, label);
  return button;
}

// Un champ de jour (retour d'Antoine du 04/12, point 10 : « on ne peut pas changer la date ») : le sélecteur de date du navigateur, grisé avec sa raison quand il ne sert pas.
// onPick(jour) rend true quand la bulle le garde ; sinon le jour d'avant revient.
function dayField({ name, label, language, onPick, explain }) {
  const input = h('input', { type: 'date', class: `app-bubble-date app-date-field app-date-${name}`, 'aria-label': label, title: label, required: true });
  const weekday = h('span', { class: 'app-date-weekday', 'aria-hidden': 'true' });
  let reason = null;
  input.addEventListener('click', () => { if (reason) explain(reason); });
  input.addEventListener('change', () => { if (reason || !onPick(input.value)) input.value = input.dataset.shown ?? ''; });
  return {
    element: h('span', { class: 'app-date-pair' }, input, weekday),
    set(value, why = null) {
      reason = why;
      input.value = value;
      weekday.textContent = weekdayOf(value, language);
      input.dataset.shown = value;
      input.readOnly = Boolean(why);
      input.setAttribute('aria-disabled', why ? 'true' : 'false');
      input.title = why ?? label;
    },
  };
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
    const pick = h('button', { type: 'button', class: 'gf-btn gf-btn-sm gf-btn-quiet app-link-button', 'aria-disabled': refused ? 'true' : 'false', title: refused ?? t('person.pickTip'),
      on: { click: () => (refused ? explain(refused) : choose()) } }, name ? t('person.change') : t('person.pick'));
    const clear = name ? h('button', { type: 'button', class: 'gf-btn gf-btn-sm gf-btn-quiet app-bubble-tool app-create-person-clear', 'aria-label': t('person.clear', { name }), title: t('person.clear', { name }),
      on: { click: () => { chosen = null; render(); slot.querySelector('.app-link-button')?.focus(); } } }, icon('x')) : null;
    slot.replaceChildren(...[name ? h('span', { class: 'app-create-person-name' }, name) : null, clear, pick].filter(Boolean));
  }
  render();
  return { element: h('div', { class: 'app-bubble-row' }, icon('person'), slot), chosen: () => chosen };
}

// La ligne « Agenda » (lot 1 des agendas multiples) : quand plusieurs agendas sont affichés, une pastille par agenda (le point de sa couleur) ; le choix change l'agenda où
// l'événement s'écrit, et les champs de la bulle suivent les siens. Un agenda où l'on ne peut pas écrire reste, grisé avec sa raison (`refused`, déjà traduite), dite au clic.
function agendaRow({ t, info, onPick, explain }) {
  const box = h('span', { class: 'app-chips' });
  const element = h('div', { class: 'app-bubble-row app-create-agenda', title: t('create.agendaTip') }, icon('calendar'), h('span', { class: 'app-create-agenda-label' }, t('create.agenda')), box);
  const draw = chosen => box.replaceChildren(...(info.agendas ?? []).map(agenda => {
    const chip = h('button', { type: 'button', class: 'gf-btn gf-btn-sm app-chip app-create-choice', 'aria-pressed': String(agenda.id === chosen), 'aria-disabled': agenda.refused ? 'true' : 'false',
      title: agenda.refused ?? agenda.name, dataset: { agenda: String(agenda.id) },
      on: { click: () => { if (agenda.refused) explain(agenda.refused); else if (agenda.id !== chosen) onPick(agenda.id); } } },
    agenda.color ? h('span', { class: 'app-chip-dot', 'aria-hidden': 'true' }) : null, agenda.name);
    if (agenda.color) chip.style.setProperty('--chip-dot', agenda.color);
    return chip;
  }));
  draw(info.agendaId);
  return { element: info.agendas?.length > 1 ? element : null, draw };
}

// info : { table, agenda, timed, withEnd, fields, person, demo } (`fields` : les attributs de la fiche, create-cells.js) (`person` : la clé de la raison de griser l'annuaire, ou null) ; save(demande) et more(demande) : des promesses (refusées :
// la bulle reste ouverte, avec la raison) ; pickPerson() : la fenêtre de l'annuaire de GFS, qui rend la personne choisie ({ name, table, ligne }) ou null.
// Plusieurs agendas affichés : `agendas` ([{ id, name, color }]), `agendaId` (celui choisi d'emblée) et `infoFor(numéro)`, ce que la bulle devient pour un autre agenda ; la
// demande porte alors `agenda`, le numéro de celui choisi.
// reservation : { lieu: { nom, table, ligne } } quand GFS a ouvert l'app depuis « Réserver » (consigne 020) : la salle est posée dans la Référence vers la table des lieux (jamais écrite
// sans « Enregistrer »), dite en tête de la bulle ; la demande porte alors `room` (la colonne), pour revérifier la salle à l'écriture. Le titre reste à la personne.
export function createBubbleContent({ t, language, request, info: given, save, more, close, pickPerson = async () => null, reservation = null }) {
  let info = given;
  let draft = draftFrom(request, { timed: info.timed });
  const title = h('input', { type: 'text', class: 'app-create-title', 'aria-label': t('create.titleLabel'), placeholder: t('create.title'), autocomplete: 'off' });
  const dated = (next, refusal) => { if (next) draft = next; explain(next ? '' : t(refusal)); render(); return Boolean(next); };
  const day = dayField({ name: 'start', label: t('create.day'), language, explain: text => explain(text), onPick: value => dated(setDay(draft, value), 'create.dayUnreadable') });
  const until = dayField({ name: 'end', label: t('create.until'), language, explain: text => explain(text), onPick: value => dated(setEndDay(draft, value), 'create.untilBefore') });
  const durations = h('div', { class: 'app-chips app-chips-indent' });
  const { element: reason, show: explain } = reasonLine('app-bubble-reason');
  // Une durée demande une colonne Début qui garde l'heure et une colonne Fin ; « Journée » marche toujours.
  const durationReason = !info.timed ? t('create.dateOnly') : (!info.withEnd ? t('create.noEnd') : null);
  const person = personRow({ t, refused: info.person === null ? null : t(info.person ?? 'person.notGfs'), explain, pickPerson });
  const roomOf = current => (reservation ? roomPreset(current.fields, reservation.lieu) : null);
  let room = roomOf(info);
  const fieldsOf = () => createFields(info.fields, { t, onEnter: () => submit(save), preset: room ? { [room.colId]: room.value } : {} });
  let fields = fieldsOf();
  const fieldsSlot = h('div', { class: 'app-create-fields-slot' }, fields.element);
  // Un autre agenda : ses champs, son nom dans le bandeau et la note ; le titre, le jour et les heures restent.
  const agendas = agendaRow({ t, info, explain, onPick: id => {
    info = { ...info.infoFor(id), agendas: given.agendas, infoFor: given.infoFor };
    room = roomOf(info);
    fields = fieldsOf();
    drawRoom();
    fieldsSlot.replaceChildren(...[fields.element].filter(Boolean));
    agendas.draw(info.agendaId);
    kindText.textContent = [t('create.kind'), info.agenda].filter(Boolean).join(' · ');
    note.textContent = noteText();
    explain('');
  } });
  // Les heures tapées : le début garde la durée, la fin la change. Une heure illisible, ou une fin qui ne vient pas après le début, est refusée, dite, et l'heure d'avant revient.
  const typed = (minutes, next, refusal) => dated(next, minutes === null ? 'create.timeUnreadable' : refusal);
  const times = timeFields({
    t, explain, onEnter: () => submit(save), startReason: info.timed ? null : t('create.dateOnly'), endReason: durationReason,
    onStart: minutes => typed(minutes, setStart(draft, minutes)),
    onEnd: minutes => typed(minutes, setEnd(draft, minutes), 'create.endBefore'),
  });

  function render() {
    day.set(draft.day);
    // Le dernier jour : pour une journée seulement (avec des heures, l'événement finit le jour de son heure de fin), et seulement avec une colonne Fin.
    until.set(draft.endDay ?? draft.day, !info.withEnd ? t('create.noEnd') : draft.minute !== null ? t('create.untilTimed') : null);
    times.set(draftTimes(draft));
    durations.replaceChildren(...[...DURATIONS, 0].map(minutes => chip({
      label: durationLabel(t, minutes), on: isPicked(draft, minutes), explain, disabled: Boolean(minutes && durationReason), reason: durationReason,
      onPick: () => { draft = pickDuration(draft, minutes); render(); },
    })));
  }

  async function submit(run) {
    if (!title.value.trim()) { explain(t('create.needTitle')); title.focus(); return; }
    const filled = fields.read();
    if (filled.problem) { explain(filled.problem); filled.input?.focus(); return; }
    explain('');
    try {
      await run({ titre: title.value, ...requestOf(draft), values: filled.values, person: person.chosen(), ...(Number.isInteger(info.agendaId) ? { agenda: info.agendaId } : {}),
        ...(room ? { room: { colId: room.colId } } : {}) });
      close();
    } catch (error) {
      explain(error?.reasonText ?? t('refusal.other'));
    }
  }

  title.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); submit(save); } });
  render();
  const kindText = h('span', { class: 'app-bubble-band-text app-create-kind' }, [t('create.kind'), info.agenda].filter(Boolean).join(' · '));
  const kind = h('div', { class: 'app-bubble-band app-create-head' }, kindText,
    h('button', { type: 'button', class: 'gf-btn gf-btn-sm gf-btn-quiet app-bubble-tool', 'aria-label': t('card.close'), title: t('card.close'), dataset: { tool: 'x' }, on: { click: () => close({ focusAnchor: true }) } }, icon('x')));
  const noteText = () => (info.demo ? t('create.noteDemo') : info.inAgenda ? t('create.noteAgenda', { agenda: info.agenda }) : t('create.note', { table: info.table }));
  const note = h('p', { class: 'app-create-note' }, noteText());
  // « Réserver » : la salle demandée, dite avec son nom ; quand l'agenda n'a pas d'attribut Lieu relié à la table des lieux, la phrase le dit (la salle n'est alors pas écrite).
  const roomName = h('span', { class: 'app-bubble-row-text app-create-room-name' });
  const roomNote = h('p', { class: 'app-create-note app-create-room-note', role: 'status' });
  const roomRow = reservation ? h('div', { class: 'app-bubble-row app-create-room' }, icon('pin'), roomName) : null;
  function drawRoom() {
    if (!reservation) return;
    const name = reservation.lieu.nom || reservation.lieu.table || '';
    roomName.textContent = t('reserve.room', { room: name });
    roomNote.textContent = room ? '' : t('reserve.notWritten', { room: name });
    roomNote.hidden = Boolean(room);
  }
  drawRoom();
  // « Plus d'options » crée l'événement et ouvre sa fiche, démonstration comprise (recette du 04/12 : grisé en démonstration alors que la fiche y existe).
  const moreButton = h('button', { type: 'button', class: 'gf-btn gf-btn-sm gf-btn-quiet app-link-button', title: t('create.moreTip'), on: { click: () => submit(more) } }, t('create.more'));
  // La raison d'un refus vit dans le pied, qui reste visible quand la bulle défile (retour du 04/12/2026 : sans titre, « Plus d'options » semblait ne rien faire).
  const foot = h('div', { class: 'app-create-foot' }, reason,
    h('div', { class: 'app-create-foot-buttons' }, moreButton, h('button', { type: 'button', class: 'gf-btn gf-btn-lg gf-btn-primary app-primary', on: { click: () => submit(save) } }, t('create.save'))));
  return {
    title,
    content: [kind, title,
      h('div', { class: 'app-create-when' }, h('div', { class: 'app-bubble-row' }, icon('clock'), day.element, times.element),
        h('div', { class: 'app-bubble-row app-create-until' }, h('span', { class: 'app-create-until-label' }, t('create.until')), until.element), durations),
      roomRow, roomRow ? roomNote : null, agendas.element, fieldsSlot, person.element, note, foot].filter(Boolean),
  };
}

// Rend une promesse tenue quand la bulle se ferme (enregistrée ou non) : le module garde la case marquée, ou le bloc fantôme, jusque-là.
export function openCreateBubble({ host, anchor, minTop, point, t, language, request, info, save, more, pickPerson, reservation = null }) {
  return new Promise(resolve => {
    let bubble = null;
    const close = options => bubble?.close(options);
    const { title, content } = createBubbleContent({ t, language, request, info, save, more, close, pickPerson, reservation });
    bubble = openBubble({ host, anchor, minTop, point, label: t('create.kind'), className: 'app-create', content, focus: title, onClose: () => resolve() });
  });
}
