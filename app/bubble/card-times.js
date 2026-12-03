// Les heures modifiables dans la fiche (retour d'Antoine du 03/12 : « il faut aussi pouvoir modifier à la main l'heure de début et de fin », directement dans la fiche) : la ligne de
// la date sous le titre porte les deux champs d'heure de la bulle de création (time-fields.js). Le début garde la durée, la fin la change ; chaque heure gardée s'écrit tout de
// suite par l'hôte, entre dans la pile (Annuler, Ctrl+Z) et la fiche reste ouverte. Une occurrence change l'heure de toute sa série (l'hôte la ramène à sa série).
// Grisés avec leur raison : hors de Grist, ligne d'ailleurs ou à formule, colonne Début sans heure, événement sur plusieurs jours ou sans date (charte : grisé jamais masqué).
import { h } from '../../kit/js/dom.js';
import { ecartEnJours } from '../../kit/js/calendrier/noyau/dates.js';
import { draftFrom, draftTimes, requestOf, setEnd, setStart } from './draft.js';
import { timeFields } from './time-fields.js';
import { dayOf, eventWhen, longDay, minutesOf } from './when.js';

// Ce que montre la ligne de la date (pur) : { draft, text, startReason, endReason } — `text` avant les champs, les raisons en clés de texte (null : actif).
// times : { refused (clé, ou null), timed (la colonne Début garde l'heure), withEnd (une colonne Fin s'écrit) }.
export function cardTimes(line, { refused = null, timed = true, withEnd = true } = {}) {
  if (!line?.debut) return { draft: null, text: null, startReason: refused ?? 'times.noDate', endReason: refused ?? 'times.noDate' };
  const day = dayOf(line.debut);
  const start = minutesOf(line.debut);
  const last = dayOf(line.fin) ?? day;
  const end = minutesOf(line.fin);
  // Plusieurs jours : une journée qui en couvre d'autres, ou 24 h et plus (une soirée qui finit après minuit reste d'un jour).
  const span = start === null || end === null ? null : ecartEnJours(day, last) * 1440 + end - start;
  const multi = start === null ? last > day : (span ?? 0) >= 1440;
  const startReason = refused ?? (!timed ? 'create.dateOnly' : multi ? 'times.multiDay' : null);
  return { draft: multi ? null : draftFrom(line, { timed }), text: multi ? null : { day, allDay: start === null }, startReason, endReason: startReason ?? (withEnd ? null : 'create.noEnd') };
}

// La ligne de la date de la fiche. times : { refused (clé, ou null), timed, withEnd, move(ligne, { debut, fin }) → promesse de true (écrit) ou false (refusé, déjà dit) },
// ou null (profil d'interface : la date seule) ; showReason(texte) : la ligne de raison de la fiche.
export function cardWhen(line, { t, language, times, showReason }) {
  const words = { allDay: t('card.allDay'), noDate: t('card.noDate') };
  const element = h('p', { class: 'app-bubble-when' });
  if (!times) { element.textContent = eventWhen(line, language, words); return element; }
  let current = line;
  let state = cardTimes(line, times);
  let queue = Promise.resolve();
  const label = h('span', { class: 'app-bubble-when-text' });
  const fields = timeFields({
    t, explain: showReason, onEnter: () => {},
    startReason: state.startReason && t(state.startReason), endReason: state.endReason && t(state.endReason),
    onStart: minutes => keep(minutes, setStart(state.draft, minutes)),
    onEnd: minutes => keep(minutes, setEnd(state.draft, minutes), 'create.endBefore'),
  });
  function draw() {
    const { text } = state;
    label.textContent = text ? `${longDay(text.day, language)} · ${text.allDay ? `${words.allDay} · ` : ''}` : `${eventWhen(current, language, words)} · `;
    fields.set(state.draft ? draftTimes(state.draft) : { start: '', end: '' });
  }
  // Une heure gardée s'affiche tout de suite et part à l'hôte, dans l'ordre des gestes ; un refus de l'hôte remet l'heure d'avant.
  function keep(minutes, next, refusal) {
    if (!next) { showReason(t(minutes === null ? 'create.timeUnreadable' : refusal)); draw(); return false; }
    showReason('');
    const [before, dates] = [current, requestOf(next)];
    current = { ...current, ...dates };
    state = { ...state, draft: next, text: { day: next.day, allDay: next.minute === null } };
    draw();
    queue = queue.then(() => times.move(before, dates)).then(written => {
      if (written) return;
      current = before;
      state = cardTimes(before, times);
      draw();
    });
    return true;
  }
  draw();
  element.append(label, fields.element);
  return element;
}
