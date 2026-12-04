// Le cadre commun des fenêtres de Calendrier+ (refonte du 04/12/2026, maquette A+ choisie par Antoine) : sur la base du kit (ModalBase, qu'on ne modifie pas), l'en-tête porte le
// titre, une phrase qui dit ce que fait la fenêtre et si elle écrit dans Grist, et une croix qui ferme comme Échap ; le pied porte à gauche ce qui sera écrit (ou la règle de la
// fenêtre), à droite ses boutons. Une fenêtre qui tient un brouillon demande avant de le perdre : « Fermer sans enregistrer ? », avec Revenir, Fermer sans enregistrer et
// Enregistrer, dans le pied, à la place des boutons.
import { h } from '../../kit/js/dom.js';
import { ModalBase } from '../../kit/js/modal-base.js';
import { icon } from '../bar/bar.js';

// id, titleId, size : comme ModalBase ; wide : la grande fenêtre, qui prend le panneau entier (1240 px au plus) ; guard : { dirty() → vrai quand un changement serait perdu,
// texts() → { question, back, discard, save }, save() → enregistre } pour demander avant de fermer ; closing() : ce que fermer fait (la fenêtre qui attend une réponse y rend la
// sienne), par défaut la cacher.
export function createFrame({ id, titleId, size = 'md', wide = false, boxClass = '', guard = null, closing = null }) {
  let frame = null;
  const win = ModalBase.create({ id, titleId, size, boxClass: [wide ? 'app-win-wide' : '', boxClass].filter(Boolean).join(' ') || undefined, onEscape: () => frame.requestClose() });
  const head = win.box.querySelector('.pp-modal-header');
  const sub = h('p', { class: 'app-win-sub', hidden: true });
  const tools = h('span', { class: 'app-win-tools' });
  const closeButton = h('button', { type: 'button', class: 'app-win-x', dataset: { winClose: '' } }, icon('x'));
  closeButton.addEventListener('click', () => frame.requestClose());
  head.classList.add('app-win-head');
  head.replaceChildren(h('div', { class: 'app-win-titles' }, win.title, sub), tools, closeButton);
  const note = h('span', { class: 'app-win-note', hidden: true });
  win.actions.prepend(note);

  // La question avant de perdre un brouillon : elle prend la place des boutons, le temps d'y répondre.
  const question = h('span', { class: 'app-win-ask-text' });
  const back = h('button', { type: 'button', dataset: { ask: 'back' } });
  const discard = h('button', { type: 'button', dataset: { ask: 'discard' } });
  const save = h('button', { type: 'button', class: 'pp-modal-primary', dataset: { ask: 'save' } });
  // Elle n'est dans la fenêtre que le temps de la question : un seul bouton principal à la fois.
  const ask = h('div', { class: 'pp-modal-actions app-win-ask', role: 'group' }, question, h('span', { class: 'pp-modal-spacer' }), back, discard, save);
  const asking = () => ask.isConnected;
  const showAsk = yes => {
    if (yes) win.actions.after(ask); else ask.remove();
    win.actions.hidden = yes;
    if (yes) back.focus();
  };
  back.addEventListener('click', () => showAsk(false));
  const dismiss = () => (closing ? closing() : win.hide());
  discard.addEventListener('click', () => { showAsk(false); dismiss(); });
  save.addEventListener('click', () => { showAsk(false); guard?.save(); });

  const hide = win.hide;
  frame = Object.assign(win, {
    sub, tools, note, closeButton, asking,
    // Les textes du cadre, posés par la fenêtre à chaque dessin (la langue peut changer) : `sub` et `note` vides les cachent.
    // `error` : la note est un refus (en rouge, annoncé tout de suite).
    setTexts({ title, sub: subText = '', note: noteText = '', error = false, close }) {
      if (title !== undefined) win.title.textContent = title;
      sub.textContent = subText;
      sub.hidden = !subText;
      note.textContent = noteText;
      note.hidden = !noteText;
      note.classList.toggle('is-error', Boolean(error));
      if (error) note.setAttribute('role', 'alert'); else note.removeAttribute('role');
      if (close) { closeButton.setAttribute('aria-label', close); closeButton.title = close; }
      if (guard) {
        const words = guard.texts();
        question.textContent = words.question;
        back.textContent = words.back;
        discard.textContent = words.discard;
        save.textContent = words.save;
      }
    },
    // Fermer : tout de suite, sauf un brouillon qui serait perdu ; Échap pendant la question y répond « Revenir ».
    requestClose() {
      if (asking()) { showAsk(false); return; }
      if (guard?.dirty()) { showAsk(true); return; }
      dismiss();
    },
    hide() { showAsk(false); hide(); },
  });
  return frame;
}
