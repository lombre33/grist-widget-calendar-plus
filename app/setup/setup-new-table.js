// « Créer la table Événements » dans la fenêtre unique d'un agenda (choix du porteur du 01/12), repris de l'ancienne fenêtre « Table et colonnes » : toujours là, sous la table ;
// la phrase dit quand aucune table ne convient ; grisé avec sa raison quand la table existe déjà, ou sans l'accès complet (grisé, jamais masqué). Une fois créée : ce qui a été
// fait, et « Annuler la création ». Sans état : setup-window.js garde `created` et `note` ({ key, vars } d'un résultat ou d'un refus).
import { h } from '../../kit/js/dom.js';
import { newTableOffer } from '../grist/new-table.js';
import { reasonLine } from '../reason.js';

export function newTableBlock({ source, t, language, created, note, onCreate, onUndo }) {
  const said = note ? h('p', { class: 'columns-notice', role: 'status' }, t(note.key, note.vars)) : null;
  if (created) {
    return h('div', { class: 'columns-new' }, h('p', { class: 'columns-notice', role: 'status' }, t('col.new.done', { table: created.tableId })),
      h('button', { type: 'button', class: 'gf-btn gf-btn-sm gf-btn-quiet app-link-button', id: 'col-new-undo', on: { click: onUndo } }, t('col.new.undo')), said);
  }
  const offer = newTableOffer(source.state.model?.tables ?? {}, language);
  const reason = source.state.status === 'access' ? 'status.access' : offer.reason;
  const why = reason ? t(reason, { table: offer.table }) : null;
  const { element: line, show } = reasonLine('columns-notice');
  const button = h('button', { type: 'button', class: 'gf-btn gf-btn-sm gf-btn-quiet app-link-button', id: 'col-new', 'aria-disabled': reason ? 'true' : 'false', title: why ?? t('col.new.tip', { table: offer.table }),
    on: { click: () => { if (reason) { said?.remove(); show(why); } else onCreate(); } } }, t('col.new.button'));
  return h('div', { class: 'columns-new' }, offer.needed ? h('p', { class: 'columns-notice' }, t('col.new.none')) : null, button, said, line);
}
