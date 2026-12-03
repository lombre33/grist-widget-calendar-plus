// La fiche d'un événement en bulle près de lui (maquette v4.1, captures 30 et 41 ; choix du porteur du 01/12 : « Bulle près de l'événement ») : le carré de sa couleur, son titre,
// sa date, puis son lieu, ses personnes, son agenda (la table) et ses attributs remplis. « Afficher dans Grist » sélectionne la ligne dans Grist, où sa fiche complète se lit et se modifie.
import { h } from '../../kit/js/dom.js';
import { icon } from '../bar/bar.js';
import { reasonLine } from '../reason.js';
import { answersBlock, notesBlock, postponeRow, tagsBlock } from './card-parts.js';
import { cardPins } from './fold.js';
import { openBubble } from './popover.js';
import { repeatFold } from '../repeat/repeat-card.js';
import { eventWhen } from './when.js';

function row(name, main, small) {
  return h('div', { class: 'app-bubble-row' }, icon(name), h('span', { class: 'app-bubble-row-text' }, main, small ? h('small', null, ` · ${small}`) : null));
}

// L'icône d'une ligne d'attribut ou de champ (details.js, fields.js).
const ROW_ICONS = { tag: 'tag', num: 'hash', link: 'link', date: 'calendar', text: 'text' };
// Un lien s'ouvre dans un nouvel onglet, sans rien dire à la page ouverte.
const rowMain = r => (r.href ? h('a', { class: 'app-bubble-link', href: r.href, target: '_blank', rel: 'noopener noreferrer' }, r.value) : r.value);

// Un outil de la fiche (en haut à droite) : grisé avec sa raison quand il ne peut pas servir.
function tool({ name, label, disabled, reason, run, showReason }) {
  return h('button', {
    type: 'button', class: 'app-bubble-tool', 'aria-label': label, title: disabled ? reason : label, 'aria-disabled': disabled ? 'true' : 'false', dataset: { tool: name },
    on: { click: () => (disabled ? showReason(reason) : run()) },
  }, icon(name));
}

// trash (« Mettre à la corbeille », app/trash/) : { disabled, reason, run }, ou null quand le profil d'interface le masque.
// line : la ligne du module ; details : { agenda, kind, rows, notes } (details.js) ; showInGrist (null : masqué par le profil d'interface) et person (« Ajouter une personne de l'annuaire », dans GFS) : { disabled, reason, run } ;
// tasks (cocher une tâche de la description) : { disabled, reason, toggle({ line, done }) } ; postpone (« Reporter ») : { disabled, reason, today, format, run(jour) } ; close : fermer la bulle. La fiche se ferme avant la fenêtre de l'annuaire : l'avis sous le calendrier dit ensuite ce qui est écrit, avec « Annuler ».
// answer (répondre aux Actions) : { disabled, reason, respond(colId, valeur), latest() } (card-parts.js).
// tag (remplir un Tag) : { disabled, reason, set(colId, valeur), latest() } ; pins : les parties épinglées ouvertes (fold.js).
// repeat (« Répéter », app/repeat/) : { disabled, reason, untilDisabled, untilReason, format(jour), set(change) }, ou null quand le profil d'interface le masque.
export function eventCardContent({ t, language, line, details, showInGrist, person = null, trash = null, tasks = null, postpone = null, repeat = null, answer = null, tag = null, pins = cardPins(), close }) {
  const { element: reason, show: showReason } = reasonLine('app-bubble-reason');
  const square = h('span', { class: 'app-bubble-square', 'aria-hidden': 'true' });
  if (line.couleur?.texte || line.couleur?.fond) square.style.setProperty('--event-ink', line.couleur.texte || line.couleur.fond);
  const place = line.lieu ? row('pin', line.lieu) : null;
  const people = (line.responsables ?? []).length ? row('person', line.responsables.join(', ')) : null;
  const agenda = details.agenda ? row('calendar', details.agenda, details.kind) : null;
  const tools = h('div', { class: 'app-bubble-tools' },
    person ? tool({ name: 'person-plus', label: t('person.add'), disabled: person.disabled, reason: person.reason, run: () => { close(); person.run(); }, showReason }) : null,
    showInGrist ? tool({ name: 'table', label: t('card.showInGrist'), disabled: showInGrist.disabled, reason: showInGrist.reason, run: () => { showInGrist.run(); close(); }, showReason }) : null,
    trash ? tool({ name: 'trash', label: t('trash.tool'), disabled: trash.disabled, reason: trash.reason, run: () => trash.run(), showReason }) : null,
    tool({ name: 'x', label: t('card.close'), run: () => close({ focusAnchor: true }), showReason }));
  const head = h('div', { class: 'app-bubble-head' }, square, h('div', { class: 'app-bubble-heading' },
    h('h2', { class: 'app-bubble-title' }, line.titre || t('card.untitled')),
    h('p', { class: 'app-bubble-when' }, eventWhen(line, language, { allDay: t('card.allDay'), noDate: t('card.noDate') }))));
  const rows = h('div', { class: 'app-bubble-rows' }, place, people, agenda, ...details.rows.map(r => row(ROW_ICONS[r.kind] ?? 'tag', rowMain(r), r.label)));
  const notes = tasks ? notesBlock(details.notes, { t, tasks, showReason }) : null;
  const answers = answer ? answersBlock(details.answers, { t, answer, showReason }) : null;
  const tags = tag ? tagsBlock(details.tags, { t, tag, showReason, pins }) : null;
  const later = postpone ? postponeRow(line, { t, postpone, showReason, pins }) : null;
  const again = repeat ? repeatFold(line, { t, repeat, showReason, pins }) : null;
  return [tools, head, rows, tags, answers, notes, later, again, reason].filter(Boolean);
}

export function openEventCard({ host, anchor, minTop, t, language, line, details, showInGrist, person = null, trash = null, tasks = null, postpone = null, repeat = null, answer = null, tag = null, pins = cardPins() }) {
  let bubble = null;
  const close = options => bubble?.close(options);
  const content = eventCardContent({ t, language, line, details, showInGrist, person, trash, tasks, postpone, repeat, answer, tag, pins, close });
  bubble = openBubble({ host, anchor, minTop, label: line.titre || t('card.untitled'), className: 'app-event-card', content });
  return bubble;
}
