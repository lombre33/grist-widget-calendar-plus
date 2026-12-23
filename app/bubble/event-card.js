// La fiche d'un événement en bulle près de lui (choix du porteur du 01/12 : « Bulle près de l'événement » ; mise en page D du 03/12) : un bandeau de la couleur de l'événement
// avec son type et son agenda, son titre, sa date, son lieu, ses personnes, sa description, puis l'encadré des attributs (card-panel.js), « Reporter », « Répéter », et le pied
// des boutons : les Actions et les liens. Tout se modifie sur place (retours du 04/12/2026).
import { h } from '../../kit/js/dom.js';
import { icon } from '../bar/bar.js';
import { reasonLine } from '../reason.js';
import { notesBlock, postponeRow } from './card-parts.js';
import { footBlock, panelBlock } from './card-panel.js';
import { inPlace } from './card-edit.js';
import { readChecklist } from '../grist/checklist.js';
import { cardPins } from './fold.js';
import { openBubble } from './popover.js';
import { repeatFold } from '../repeat/repeat-card.js';
import { cardWhen } from './card-times.js';

function row(name, main, small) {
  return h('div', { class: 'app-bubble-row' }, icon(name), h('span', { class: 'app-bubble-row-text' }, main, small ? h('small', null, ` · ${small}`) : null));
}

// Un outil de la fiche (en haut à droite) : grisé avec sa raison quand il ne peut pas servir.
function tool({ name, label, disabled, reason, run, showReason }) {
  return h('button', {
    type: 'button', class: 'gf-btn gf-btn-sm gf-btn-quiet app-bubble-tool', 'aria-label': label, title: disabled ? reason : label, 'aria-disabled': disabled ? 'true' : 'false', dataset: { tool: name },
    on: { click: () => (disabled ? showReason(reason) : run()) },
  }, icon(name));
}

// Le logo de la fiche (emplacements, retour du 04/12) : l'image de la colonne logo, en haut à droite près du titre ; montrée une fois lue (attachment-images.js), absente sinon.
function logoImage(logo, image, t) {
  const img = h('img', { class: 'app-bubble-logo', alt: t('card.logo'), hidden: true, dataset: { col: logo.colId } });
  image(logo.id).then(src => { if (src) { img.src = src; img.hidden = false; } else img.remove(); }, () => img.remove());
  return img;
}

// image(id) → Promise<`data:` | null> : l'image d'une Pièce jointe, pour `details.logo` ; null : pas de logo (la démonstration).
// trash (« Mettre à la corbeille », app/trash/) : { disabled, reason, run }, ou null quand le profil d'interface le masque.
// line : la ligne du module ; details : { agenda, kind, rows, notes } (details.js) ; person (« Ajouter une personne de l'annuaire », dans GFS) : { disabled, reason, run } ;
// tasks (cocher une tâche de la description) : { disabled, reason, toggle({ line, done }) } ; postpone (« Reporter ») : { disabled, reason, today, format, run(jour) } ; close : fermer la bulle. La fiche se ferme avant la fenêtre de l'annuaire : l'avis sous le calendrier dit ensuite ce qui est écrit, avec « Annuler ».
// answer (répondre aux Actions) : { disabled, reason, respond(colId, valeur), latest() } (card-parts.js).
// tag (remplir un Tag) : { disabled, reason, set(colId, valeur), latest() } ; pins : les parties épinglées ouvertes (fold.js).
// repeat (« Répéter », app/repeat/) : { disabled, reason, untilDisabled, untilReason, format(jour), set(change) }, ou null quand le profil d'interface le masque.
// times (les heures dans la ligne de la date, card-times.js) : { refused, timed, withEnd, move(ligne, dates) }, ou null (la date seule).
export function eventCardContent({ t, language, line, details, image = null, person = null, trash = null, tasks = null, postpone = null, repeat = null, times = null, answer = null, tag = null, cell = null, pins = cardPins(), close }) {
  const { element: reason, show: showReason } = reasonLine('app-bubble-reason');
  const band = h('div', { class: 'app-bubble-band' }, h('span', { class: 'app-bubble-band-text' }, [details.kind, details.agenda].filter(Boolean).join(' · ')),
    h('span', { class: 'app-bubble-tools' },
      person ? tool({ name: 'person-plus', label: t('person.add'), disabled: person.disabled, reason: person.reason, run: () => { close(); person.run(); }, showReason }) : null,
      trash ? tool({ name: 'trash', label: t('trash.tool'), disabled: trash.disabled, reason: trash.reason, run: () => trash.run(), showReason }) : null,
      tool({ name: 'x', label: t('card.close'), run: () => close({ focusAnchor: true }), showReason })));
  // Le bandeau prend la couleur du type comme Grist la montre : son fond et son texte ; un fond seul (texte par défaut de Grist) se pâlit sous le texte du thème ;
  // sans couleur, le bleu clair de la charte.
  const { fond, texte } = line.couleur ?? {};
  if (fond) band.style.setProperty('--band-fill', texte ? fond : `color-mix(in srgb, ${fond} 30%, var(--surface))`);
  if (texte) band.style.setProperty('--band-ink', texte);
  else if (fond) band.style.setProperty('--band-ink', 'var(--text)');
  // Le titre, le lieu et la description se modifient sur place (retour du 04/12), comme l'encadré ; les heures, dans la ligne de la date (card-times.js).
  const roles = details.roles ?? {};
  const edit = { cell, t, showReason };
  const logo = details.logo && image ? logoImage(details.logo, image, t) : null;
  const head = h('div', { class: `app-bubble-heading${logo ? ' has-logo' : ''}` }, logo,
    h('h2', { class: 'app-bubble-title' }, inPlace({ role: roles.title, shown: line.titre || t('card.untitled'), empty: t('card.untitled'), label: t('card.titleLabel'), className: 'app-title-edit',
      required: t('create.needTitle'), ...edit })),
    details.subtitle ? h('p', { class: 'app-bubble-subtitle' }, details.subtitle) : null,
    cardWhen(line, { t, language, times, showReason }));
  const place = line.lieu || roles.place ? h('div', { class: 'app-bubble-row' }, icon('pin'), inPlace({ role: roles.place, shown: line.lieu || null, empty: t('card.placeEmpty'), label: t('card.placeLabel'),
    className: 'app-bubble-row-text', ...edit })) : null;
  const people = (line.responsables ?? []).length ? row('person', line.responsables.join(', ')) : null;
  const rows = h('div', { class: 'app-bubble-rows' }, place, people);
  const notes = roles.description ? notesEdit(details.notes, roles.description, { tasks, ...edit }) : (tasks ? notesBlock(details.notes, { t, tasks, showReason }) : null);
  const panel = panelBlock(details.items, { t, tag, cell, showReason, image });
  const later = postpone ? postponeRow(line, { t, postpone, showReason, pins }) : null;
  const again = repeat ? repeatFold(line, { t, repeat, showReason, pins }) : null;
  const foot = footBlock({ answers: details.answers, links: details.links, answer, t, showReason });
  // La raison d'un geste grisé vit dans le pied collant, visible même quand la fiche défile (recette du 04/12 : « Ajouter une personne » grisé ne disait rien sur une
  // fiche longue) ; sans boutons au pied, un pied pour elle seule, qui ne se montre qu'avec une raison.
  const bottom = foot ?? h('div', { class: 'app-bubble-foot app-bubble-foot-reason' });
  bottom.prepend(reason);
  // Qui l'a créé, pour l'administration de l'agenda seule (app/provenance/) : le nom, l'adresse en infobulle.
  const origin = details.createdBy ? h('p', { class: 'app-bubble-origin', title: details.createdBy.email ?? undefined }, t('provenance.createdBy', { who: details.createdBy.name })) : null;
  // Les décisions de son circuit de validation (« Modéré par », app/moderation/review.js), pour elle seule aussi : « Publié : Nom ».
  const reviews = (details.reviews ?? []).map(r => h('p', { class: 'app-bubble-origin', dataset: { review: r.status }, title: r.email ?? undefined },
    t('provenance.reviewed', { status: r.status, who: r.name })));
  return [band, head, rows, notes, panel, later, again, origin, ...reviews, bottom].filter(Boolean);
}

// La description : ses tâches se cochent (notesBlock) ; un clic sur « Modifier la description » l'ouvre en entier dans une zone de texte (Ctrl+Entrée enregistre).
function notesEdit(notes, role, { tasks, cell, t, showReason }) {
  const shownOf = text => notesBlock(readChecklist(text), { t, tasks: tasks ?? { disabled: true, reason: '', toggle: () => {} }, showReason });
  return h('div', { class: 'app-bubble-description' }, inPlace({ role, shown: notes ? notesBlock(notes, { t, tasks: tasks ?? { disabled: true, reason: '', toggle: () => {} }, showReason }) : null,
    empty: t('card.descriptionEmpty'), label: t('card.descriptionLabel'), className: 'app-description-edit', multiline: true, display: shownOf, separate: t('card.descriptionEdit'), cell, t, showReason }));
}

export function openEventCard({ host, anchor, minTop, t, language, line, details, image = null, person = null, trash = null, tasks = null, postpone = null, repeat = null, times = null, answer = null, tag = null, cell = null, pins = cardPins() }) {
  let bubble = null;
  const close = options => bubble?.close(options);
  const content = eventCardContent({ t, language, line, details, image, person, trash, tasks, postpone, repeat, times, answer, tag, cell, pins, close });
  bubble = openBubble({ host, anchor, minTop, label: line.titre || t('card.untitled'), className: 'app-event-card', content });
  return bubble;
}
