// La fiche d'un événement en bulle près de lui (maquette v4.1, captures 30 et 41 ; choix du porteur du 01/12 : « Bulle près de l'événement ») : le carré de sa couleur, son titre,
// sa date, puis son lieu, ses personnes, son agenda (la table) et ses attributs remplis. « Afficher dans Grist » sélectionne la ligne dans Grist, où sa fiche complète se lit et se modifie.
import { h } from '../../kit/js/dom.js';
import { icon } from '../bar/bar.js';
import { openBubble } from './popover.js';
import { eventWhen } from './when.js';

function row(name, main, small) {
  return h('div', { class: 'app-bubble-row' }, icon(name), h('span', { class: 'app-bubble-row-text' }, main, small ? h('small', null, ` · ${small}`) : null));
}

// Un outil de la fiche (en haut à droite) : grisé avec sa raison quand il ne peut pas servir.
function tool({ name, label, disabled, reason, run, showReason }) {
  return h('button', {
    type: 'button', class: 'app-bubble-tool', 'aria-label': label, title: disabled ? reason : label, 'aria-disabled': disabled ? 'true' : 'false', dataset: { tool: name },
    on: { click: () => (disabled ? showReason(reason) : run()) },
  }, icon(name));
}

// line : la ligne du module ; details : { agenda, kind, rows } (details.js) ; showInGrist : { disabled, reason, run } ; close : fermer la bulle.
export function eventCardContent({ t, language, line, details, showInGrist, close }) {
  const reason = h('p', { class: 'app-bubble-reason', role: 'status' });
  reason.hidden = true;
  const showReason = text => { reason.textContent = text ?? ''; reason.hidden = !text; };
  const square = h('span', { class: 'app-bubble-square', 'aria-hidden': 'true' });
  if (line.couleur?.texte || line.couleur?.fond) square.style.setProperty('--event-ink', line.couleur.texte || line.couleur.fond);
  const place = line.lieu ? row('pin', line.lieu) : null;
  const people = (line.responsables ?? []).length ? row('person', line.responsables.join(', ')) : null;
  const agenda = details.agenda ? row('calendar', details.agenda, details.kind) : null;
  const tools = h('div', { class: 'app-bubble-tools' },
    tool({ name: 'table', label: t('card.showInGrist'), disabled: showInGrist.disabled, reason: showInGrist.reason, run: () => { showInGrist.run(); close(); }, showReason }),
    tool({ name: 'x', label: t('card.close'), run: () => close({ focusAnchor: true }), showReason }));
  const head = h('div', { class: 'app-bubble-head' }, square, h('div', { class: 'app-bubble-heading' },
    h('h2', { class: 'app-bubble-title' }, line.titre || t('card.untitled')),
    h('p', { class: 'app-bubble-when' }, eventWhen(line, language, { allDay: t('card.allDay'), noDate: t('card.noDate') }))));
  const rows = h('div', { class: 'app-bubble-rows' }, place, people, agenda, ...details.rows.map(r => row('tag', r.value, r.label)));
  return [tools, head, rows, reason];
}

export function openEventCard({ host, anchor, minTop, t, language, line, details, showInGrist }) {
  let bubble = null;
  const close = options => bubble?.close(options);
  bubble = openBubble({ host, anchor, minTop, label: line.titre || t('card.untitled'), className: 'app-event-card', content: eventCardContent({ t, language, line, details, showInGrist, close }) });
  return bubble;
}
