// Le titre, le lieu et la description se modifient sur place dans la fiche, comme les valeurs de l'encadré (retour du 04/12/2026 : « le titre, le lieu, la description et
// les heures doivent aussi se modifier sur place »). Un clic ouvre un champ (une zone de texte pour la description) : Entrée enregistre (Ctrl+Entrée dans la description, où
// Entrée va à la ligne), la sortie du champ aussi, Échap annule. Sans le droit, la partie est grisée et le clic dit pourquoi ; une Référence se lit, avec sa raison.
import { h } from '../../kit/js/dom.js';

// role : details.roles.title | place | description ({ colId, edit, raw }) ; shown : ce qui se lit (un élément ou un texte) ; empty : le texte d'une partie vide ;
// cell : { disabled, reason, set(colId, valeur) } (card-panel.js) ; required : la raison quand le champ ne peut pas rester vide (le titre).
// display(texte) : ce qui se lit une fois la valeur enregistrée (la description repasse par ses tâches).
// separate : le texte de l'action, pour une partie qui garde ses propres boutons (les tâches de la description) : la partie se lit, l'action est un lien à côté.
export function inPlace({ role, shown, empty, label, className, multiline = false, required = null, display = text => text, separate = null, cell, t, showReason }) {
  const box = h(separate ? 'div' : 'span', { class: `app-inplace ${className}`.trim() });
  const editable = role && role.edit === 'text' && cell;
  const view = () => {
    const content = shown || h('span', { class: 'app-panel-empty' }, empty);
    if (!editable) {
      box.replaceChildren(h('span', { class: 'app-inplace-text', title: role && role.edit === 'locked' ? t('card.editInGrist') : null }, content));
      return;
    }
    const button = (cls, inner) => h('button', { type: 'button', class: cls, 'aria-disabled': cell.disabled ? 'true' : 'false', dataset: { edit: role.colId },
      title: cell.disabled ? cell.reason : t('card.editValue', { label }), on: { click: open } }, inner);
    if (separate) box.replaceChildren(...(shown ? [shown, button('gf-btn gf-btn-sm gf-btn-quiet app-link-button app-inplace-link', separate)] : [button('gf-btn gf-btn-sm gf-btn-quiet app-link-button app-inplace-link', empty)]));
    else box.replaceChildren(button('app-inplace-value', content));
  };
  function open() {
    if (cell.disabled) { showReason(cell.reason); return; }
    const input = h(multiline ? 'textarea' : 'input', { class: `app-panel-input app-inplace-input${multiline ? ' is-multiline' : ''}`, 'aria-label': label, autocomplete: 'off',
      ...(multiline ? { rows: 4 } : { type: 'text' }), dataset: { col: role.colId } });
    input.value = role.raw ?? '';
    let done = false;
    const finish = async keep => {
      if (done) return;
      const text = multiline ? input.value.replace(/\s+$/, '') : input.value.trim();
      if (keep && required && !text.trim()) { showReason(required); input.focus(); return; }
      done = true;
      if (!keep || text === String(role.raw ?? '')) { view(); return; }
      if ((await cell.set(role.colId, text, label)) === false) { view(); return; }
      role = { ...role, raw: text };
      shown = text ? display(text) : null;
      view();
    };
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter' && (!multiline || event.ctrlKey || event.metaKey)) { event.preventDefault(); finish(true); }
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); finish(false); }
    });
    input.addEventListener('blur', () => finish(true));
    box.replaceChildren(input);
    input.focus();
  }
  view();
  return box;
}
