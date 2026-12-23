// Le cadre commun des fenêtres de Calendrier+ (refonte du 04/12/2026, maquette A+ choisie par Antoine) : sur la base du kit (ModalBase, qu'on ne modifie pas), l'en-tête porte le
// titre, une phrase qui dit ce que fait la fenêtre et si elle écrit dans Grist, et une croix qui ferme comme Échap ; le pied porte à gauche ce qui sera écrit (ou la règle de la
// fenêtre), à droite ses boutons. L'explication (à quoi sert la fenêtre, où cela s'écrit) attend derrière le « ? » de l'en-tête : la fenêtre s'ouvre sur ce qu'on vient y faire
// (audit du 23/12/2026). Une fenêtre qui tient un brouillon demande avant de le perdre : « Fermer sans enregistrer ? », avec Revenir, Fermer sans enregistrer et
// Enregistrer, dans le pied, à la place des boutons.
import { h } from '../../kit/js/dom.js';
import { I18n } from '../../kit/js/i18n.js';
import { ModalBase } from '../../kit/js/modal-base.js';
import { icon } from '../bar/bar.js';

// L'explication d'une fenêtre, repliée derrière un « ? » à côté de la croix. À 400 px de haut, où la phrase sous le titre se tait, elle la redit ; sans explication à elle, une
// fenêtre n'a donc son « ? » qu'à cette hauteur (css/fenetres.css). L'état ouvert ou fermé tient tant que la fenêtre est ouverte, jamais au-delà.
function createHelp(id) {
  const again = h('p', { class: 'app-win-help-sub' });
  const more = h('p', { class: 'app-win-help-text' });
  const element = h('div', { class: 'app-win-help', id: `${id}-help`, hidden: true }, again, more);
  const button = h('button', { type: 'button', class: 'gf-btn gf-btn-sm app-win-q', hidden: true, 'aria-expanded': 'false', 'aria-controls': element.id, dataset: { winHelp: '' } }, '?');
  const open = yes => {
    element.hidden = !yes;
    button.setAttribute('aria-expanded', String(yes));
  };
  button.addEventListener('click', () => open(element.hidden));
  return {
    element, button, open,
    set({ sub, help }) {
      again.textContent = sub;
      more.textContent = help;
      more.hidden = !help;
      button.hidden = !sub && !help;
      button.classList.toggle('is-sub-only', !help);
      button.title = I18n.t('win.help');
      button.setAttribute('aria-label', button.title);
    },
  };
}

// id, titleId, size : comme ModalBase ; wide : la grande fenêtre, qui prend le panneau entier (1240 px au plus) ; guard : { dirty() → vrai quand un changement serait perdu,
// texts() → { question, back, discard, save }, save() → enregistre } pour demander avant de fermer ; closing() : ce que fermer fait (la fenêtre qui attend une réponse y rend la
// sienne), par défaut la cacher.
export function createFrame({ id, titleId, size = 'md', wide = false, boxClass = '', guard = null, closing = null }) {
  let frame = null;
  const win = ModalBase.create({ id, titleId, size, boxClass: [wide ? 'app-win-wide' : '', boxClass].filter(Boolean).join(' ') || undefined, onEscape: () => frame.requestClose() });
  const head = win.box.querySelector('.pp-modal-header');
  const sub = h('p', { class: 'app-win-sub', hidden: true });
  const tools = h('span', { class: 'app-win-tools' });
  const closeButton = h('button', { type: 'button', class: 'gf-btn gf-btn-sm gf-btn-quiet app-win-x', dataset: { winClose: '' } }, icon('x'));
  closeButton.addEventListener('click', () => frame.requestClose());
  head.classList.add('app-win-head');
  const about = createHelp(id);
  head.replaceChildren(h('div', { class: 'app-win-titles' }, win.title, sub), tools, about.button, closeButton);
  head.after(about.element);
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

  const { hide, show } = win;
  frame = Object.assign(win, {
    sub, tools, note, closeButton, asking, help: about.element,
    // Les textes du cadre, posés par la fenêtre à chaque dessin (la langue peut changer) : `sub` et `note` vides les cachent.
    // `error` : la note est un refus (en rouge, annoncé tout de suite) ; `help` : l'explication derrière le « ? ».
    setTexts({ title, sub: subText = '', help = '', note: noteText = '', error = false, close }) {
      if (title !== undefined) win.title.textContent = title;
      sub.textContent = subText;
      sub.hidden = !subText;
      about.set({ sub: subText, help });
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
    show(...args) { about.open(false); return show(...args); },
    hide() { showAsk(false); hide(); },
  });
  return frame;
}
