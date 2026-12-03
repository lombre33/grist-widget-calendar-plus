// Les heures tapées à la main (retour d'Antoine du 03/12 : « il faut aussi pouvoir modifier à la main l'heure de début et de fin ») : deux champs d'heure, début et fin, dans
// la bulle de création à côté des durées toutes faites. Grisés avec leur raison quand la colonne ne garde pas l'heure, ou sans colonne Fin (charte : grisé jamais masqué).
// Des champs de texte, pas `type="time"` : celui-ci s'affiche selon la langue du navigateur (« 10:15 AM » en anglais, coupé dans le panneau de 700 × 400), le texte
// reste « 10:15 » partout et se lit large (« 14h15 », « 1415 », « 2 pm »). L'heure se valide en quittant le champ ou par Entrée, qui enregistre alors comme dans le titre.
// Aucun Grist : la bulle reçoit les heures tapées et décide.
import { h } from '../../kit/js/dom.js';

// t : les textes ; startReason, endReason : la raison (traduite) de griser un champ, ou null ; onStart(minutes), onEnd(minutes) : l'heure tapée (null si illisible), qui rend
// true quand la bulle la garde ; explain(texte) : la ligne de raison de la bulle ; onEnter() : Entrée dans un champ dont l'heure est gardée.
// Rend { element, set({ start, end }) } (« HH:MM », vide pour une journée).
export function timeFields({ t, startReason = null, endReason = null, onStart, onEnd, explain, onEnter }) {
  const field = (name, label, reason, onPick) => {
    const input = h('input', {
      type: 'text', class: `app-bubble-date app-time-field app-time-${name}`, 'aria-label': label, 'aria-disabled': reason ? 'true' : 'false', title: reason ?? label,
      placeholder: '--:--', autocomplete: 'off', spellcheck: 'false', maxlength: '8',
    });
    if (reason) input.readOnly = true;
    // La valeur posée par la bulle : rien à garder tant que le champ la montre.
    const commit = () => reason || input.value === input.dataset.shown || onPick(minutesOfTime(input.value)) !== false;
    input.addEventListener('click', () => { if (reason) explain(reason); });
    input.addEventListener('change', commit);
    input.addEventListener('keydown', event => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      if (commit()) onEnter();
    });
    return input;
  };
  const start = field('start', t('create.startTime'), startReason, onStart);
  const end = field('end', t('create.endTime'), endReason, onEnd);
  const element = h('span', { class: 'app-time-fields' }, start, h('span', { 'aria-hidden': 'true' }, '–'), end);
  const show = (input, value) => { input.value = value; input.dataset.shown = value; };
  return {
    element,
    set({ start: from, end: to }) {
      show(start, from);
      show(end, to);
    },
  };
}

// Une heure tapée → minutes depuis minuit : « 09:30 », « 9h30 », « 9 h 30 », « 9.30 », « 930 », « 0930 », « 9 », « 9h » ; « 2 pm », « 2:30 PM », « 12 am ».
// null pour un champ vide ou illisible (« 24:00 », « 10:60 », « 13 pm », « midi »).
export function minutesOfTime(text) {
  const value = String(text ?? '').trim().toLowerCase();
  const found = /^(\d{1,2})(?:\s*[:h.]\s*(\d{2})?)?\s*(am|pm)?$/.exec(value) ?? /^(\d{1,2})(\d{2})\s*(am|pm)?$/.exec(value);
  if (!found) return null;
  const [hour, minute, half] = [Number(found[1]), Number(found[2] ?? 0), found[3]];
  if (minute > 59) return null;
  if (half) return hour >= 1 && hour <= 12 ? ((hour % 12) + (half === 'pm' ? 12 : 0)) * 60 + minute : null;
  return hour < 24 ? hour * 60 + minute : null;
}
