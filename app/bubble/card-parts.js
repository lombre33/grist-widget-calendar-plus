// Deux parties de la fiche d'un événement (idées d'Antoine du 02/12/2026) : la description et ses tâches à cocher, et la ligne « Reporter ». Grisées avec leur raison quand le
// geste ne peut pas s'écrire (charte : grisé jamais masqué).
import { h } from '../../kit/js/dom.js';
import { icon } from '../bar/bar.js';
import { postponeTargets } from './postpone.js';

// Une tâche : une case à cocher et son texte. La case suit le geste tout de suite ; si l'écriture échoue, elle revient. `toggle` rend une promesse.
function taskItem(item, { disabled, reason, toggle, showReason }) {
  const box = h('input', { type: 'checkbox', 'aria-disabled': disabled ? 'true' : 'false', title: disabled ? reason : null, dataset: { line: item.line } });
  box.checked = item.done;
  box.addEventListener('click', event => { if (disabled || box.dataset.busy) { event.preventDefault(); if (disabled) showReason(reason); } });
  box.addEventListener('change', async () => {
    const done = box.checked;
    box.dataset.busy = '1';
    try { await toggle({ line: item.line, done }); } catch (error) { box.checked = !done; } finally { delete box.dataset.busy; }
  });
  return h('label', { class: 'app-bubble-task' }, box, h('span', null, item.text));
}

// notes : { items, total, done } (checklist.js) ; tasks : { disabled, reason, toggle } ; t : les textes.
export function notesBlock(notes, { t, tasks, showReason }) {
  if (!notes) return null;
  const children = notes.items.map(item => (item.kind === 'task' ? taskItem(item, { ...tasks, showReason }) : h('p', { class: 'app-bubble-note' }, item.text)));
  const count = notes.total ? h('p', { class: 'app-bubble-tasks-count' }, t('tasks.count', { done: notes.done, total: notes.total })) : null;
  return h('div', { class: 'app-bubble-notes', role: 'group', 'aria-label': t('tasks.label') }, count, ...children);
}

// La ligne « Reporter » : trois pastilles et un jour au choix. postpone : { disabled, reason, today, format(jour) → texte lisible, run(jour) }.
export function postponeRow(line, { t, postpone, showReason }) {
  const go = day => (postpone.disabled ? showReason(postpone.reason) : postpone.run(day));
  const chip = ({ key, day }) => h('button', { type: 'button', class: 'app-chip', 'aria-disabled': postpone.disabled ? 'true' : 'false', title: postpone.disabled ? postpone.reason : `${t(`postpone.${key}`)} · ${postpone.format(day)}`,
    dataset: { postpone: key }, on: { click: () => go(day) } }, t(`postpone.${key}`));
  const picker = h('input', { type: 'date', class: 'app-bubble-date', 'aria-label': t('postpone.date'), 'aria-disabled': postpone.disabled ? 'true' : 'false', title: postpone.disabled ? postpone.reason : null });
  const apply = h('button', { type: 'button', class: 'app-chip', 'aria-disabled': postpone.disabled ? 'true' : 'false', title: postpone.disabled ? postpone.reason : null, dataset: { postpone: 'date' },
    on: { click: () => (picker.value ? go(picker.value) : showReason(postpone.disabled ? postpone.reason : t('postpone.pick'))) } }, t('postpone.apply'));
  if (postpone.disabled) picker.readOnly = true;
  return h('div', { class: 'app-bubble-row app-bubble-postpone', role: 'group', 'aria-label': t('postpone.label') }, icon('clock'),
    h('span', { class: 'app-bubble-postpone-label' }, t('postpone.label')),
    h('span', { class: 'app-chips' }, ...postponeTargets(line, postpone.today).map(chip), picker, apply));
}

// Les Actions d'un événement (responses.js) : pour chacune, ses choix en pastilles, le mien enfoncé, et le compte de chacun ; un clic répond (le même choix retire ma réponse).
// answer : { disabled, reason, respond(colId, valeur) → promesse, latest() → les Actions relues après l'écriture }. Grisées avec leur raison quand la personne ne peut pas répondre.
export function answersBlock(answers, { t, answer, showReason }) {
  if (!answers?.length) return null;
  const block = h('div', { class: 'app-bubble-answers', role: 'group', 'aria-label': t('answer.label') });
  const draw = list => block.replaceChildren(...list.map(item => answerRow(item, { t, answer, showReason, redraw: () => draw(answer.latest() ?? list) })));
  draw(answers);
  return block;
}

function answerRow(item, { t, answer, showReason, redraw }) {
  const pick = async value => {
    if (answer.disabled) { showReason(answer.reason); return; }
    try { await answer.respond(item.colId, value); } catch (error) { /* l'hôte a dit pourquoi */ }
    redraw();
  };
  const chips = item.choices.map(choice => h('button', {
    type: 'button', class: 'app-chip app-answer', 'aria-pressed': String(choice.mine), 'aria-disabled': answer.disabled ? 'true' : 'false', dataset: { answer: choice.value },
    title: answer.disabled ? answer.reason : t(choice.mine ? 'answer.undo' : 'answer.pick', { value: choice.value }), on: { click: () => pick(choice.value) },
  }, choice.value, choice.count ? h('span', { class: 'app-answer-count' }, String(choice.count)) : null));
  return h('div', { class: 'app-bubble-row app-bubble-answer' }, icon('check'), h('span', { class: 'app-bubble-answer-label' }, item.label),
    h('span', { class: 'app-chips' }, ...chips));
}
