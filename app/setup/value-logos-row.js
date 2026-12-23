// Les logos des valeurs tapées (point 6 d'Antoine, 04/12/2026 ; choix sur carte : « Une table Valeurs pour tous ») dans « Colonnes et attributs » : une ligne par valeur, son image
// (celle de Grist, ou celle choisie et pas encore envoyée), « Choisir une image… » et « Retirer ». Rien ne part avant « Enregistrer » (value-logos-source.js). Une valeur prise dans une
// table a son logo dans cette table (« Logos des valeurs », setup-parts.js). Grisé avec sa raison, jamais masqué.
import { h } from '../../kit/js/dom.js';
import { imageFileProblem } from '../grist/attachment-images.js';

const LOGO_KINDS = ['one', 'tag'];

// Une vignette : l'image lue (une promesse de `data:`), ou une case vide.
function thumb(source) {
  const img = h('img', { class: 'setup-logo-thumb', alt: '', hidden: true });
  const box = h('span', { class: 'setup-logo-box', 'aria-hidden': 'true' }, img);
  source?.then(src => { if (src) { img.src = src; img.hidden = false; box.classList.add('is-filled'); } }, () => {});
  return box;
}

// info : la carte de l'attribut (setup-model.js) ; current : Map(valeur → pièce jointe) des logos déjà dans Grist ; chosen : { valeur : fichier | null } (null : à retirer) ;
// images : { load(id), preview(fichier) } (attachment-images.js), ou null hors de Grist ; onLogo(valeur, fichier | null | undefined) : undefined revient à ce qui est dans Grist.
export function typedLogosRow(info, { t, current = new Map(), chosen = {}, images = null, onLogo, onRefused }) {
  if (!LOGO_KINDS.includes(info.kind) || !(info.values ?? []).length || (info.isNew && info.linked)) return [];
  const reason = images ? null : t('valueLogo.gristOnly');
  const lines = info.values.map(value => {
    const picked = Object.hasOwn(chosen, value) ? chosen[value] : undefined;
    const has = picked === undefined ? current.has(value) : picked !== null;
    const source = picked ? images?.preview(picked) : picked === null ? null : current.has(value) ? images?.load(current.get(value)) : null;
    const input = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/gif,image/webp,image/svg+xml', class: 'setup-logo-file', tabindex: '-1', 'aria-hidden': 'true' });
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (!file) return;
      const problem = imageFileProblem(file);
      if (problem) onRefused(t(problem)); else onLogo(value, file);
    });
    const choose = h('button', { type: 'button', class: 'gf-btn gf-btn-sm gf-btn-quiet app-link-button setup-logo-choose', 'aria-disabled': reason ? 'true' : undefined, title: reason ?? t('valueLogo.chooseSub', { value }),
      on: { click: () => (reason ? onRefused(reason) : input.click()) } }, t(has ? 'valueLogo.change' : 'valueLogo.choose'));
    const remove = has ? h('button', { type: 'button', class: 'gf-btn gf-btn-sm gf-btn-quiet app-link-button setup-logo-remove', title: t('valueLogo.removeSub', { value }),
      on: { click: () => onLogo(value, current.has(value) ? null : undefined) } }, t('valueLogo.remove')) : null;
    const state = picked ? t('valueLogo.pending') : picked === null ? t('valueLogo.removing') : null;
    return h('div', { class: 'setup-logo-line', dataset: { value } }, thumb(source), h('span', { class: 'setup-logo-value' }, value),
      state ? h('small', { class: 'attr-note setup-logo-state' }, state) : null, choose, remove, input);
  });
  return [h('div', { class: 'attr-row setup-typed-logos' }, h('span', null, t('setup.valueLogos')), h('div', { class: 'setup-logo-lines' }, lines)),
    h('p', { class: 'attr-note setup-typed-logos-note' }, t('valueLogo.note'))];
}
