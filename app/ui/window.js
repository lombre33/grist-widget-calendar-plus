// La fenêtre « Simplifier l'affichage » (roue) : chaque élément qu'on peut masquer, rangé par endroit, avec ses cases. Sans rôles connus : « Pour tous » (le réglage de la vue ou de
// l'agenda, au geste de qui peut le régler, avec Annuler) et « Pour moi » (le navigateur). Dans un agenda dont GFS dit les droits (app/rights/, maquette du 03/12) : « Contributeurs »,
// « Visiteurs » et « Pour moi » ; seule l'administration de l'agenda règle les deux premières. Une case cochée = l'élément se voit. Le profil « agenda d'événements » coche d'un clic la
// maquette de l'agenda PUI. Une case indisponible reste visible, grisée, avec sa raison (charte).
import { h } from '../../kit/js/dom.js';
import { createFrame } from './frame.js';
import { reasonLine } from '../reason.js';
import { ELEMENTS, EVENTS_PROFILE, GROUPS, scoped, toggled } from './profile.js';

// Les colonnes réglées pour d'autres que soi : une seule (« Pour tous ») sans rôles, deux (contributeurs, visiteurs) avec.
// `focus` : le début de `data-focus` des cases (le clavier revient sur la même case après une écriture ; les essais les retrouvent).
const COLUMNS_FOR_ALL = [{ key: 'ui', head: 'ui.forAll', of: 'ui.forAllOf', focus: 'all' }];
const COLUMNS_BY_ROLE = [{ key: 'ui', head: 'ui.contributors', of: 'ui.contributorsOf', focus: 'contributors' }, { key: 'uiVisitors', head: 'ui.visitors', of: 'ui.visitorsOf', focus: 'visitors' }];

// La case d'une ligne, dans un carré de 24 px qui se clique en entier ; `disabled` : grisée, le clic dit pourquoi.
function box({ on, label, disabled, reason, onToggle, focus, explain }) {
  return h('label', { class: 'app-box' }, h('input', {
    type: 'checkbox', checked: on, 'aria-label': label, 'aria-disabled': disabled ? 'true' : undefined, title: disabled ? reason : undefined, dataset: { focus },
    on: { click: event => { if (disabled) { event.preventDefault(); explain(reason); return; } onToggle(); } },
  }));
}

// lists : { ui, uiVisitors? } (ce qui est masqué pour chaque colonne) ; columns : COLUMNS_FOR_ALL ou COLUMNS_BY_ROLE ; byRole : les rôles sont connus (la raison de « Pour moi ») ;
// groups : les endroits que la fenêtre règle.
function rows({ t, profile, problem, lists, columns, byRole, groups, setLists, explain }) {
  const forMe = profile.page();
  const mine = profile.mine();
  const hidden = profile.hidden();
  return groups.flatMap(group => [
    h('tr', { class: 'app-ui-group' }, h('th', { scope: 'colgroup', colspan: String(columns.length + 2) }, t(`ui.group.${group}`))),
    ...ELEMENTS.filter(element => element.group === group).map(({ key }) => {
      const label = t(`ui.el.${key}`);
      const others = columns.map(column => box({ on: !lists[column.key].includes(key), label: t(column.of, { label }), disabled: Boolean(problem), reason: problem ? t(problem) : '',
        onToggle: () => setLists({ [column.key]: toggled(lists[column.key], key) }), focus: `${column.focus}:${key}`, explain }));
      const me = box({ on: !hidden.has(key), label: t('ui.forMeOf', { label }), disabled: forMe.includes(key), reason: t(byRole ? 'ui.hiddenForRole' : 'ui.hiddenForAll'),
        onToggle: () => profile.setMine(toggled(mine, key)), focus: `me:${key}`, explain });
      return h('tr', null, h('th', { scope: 'row' }, label), ...others.map(cell => h('td', null, cell)), h('td', null, me));
    }),
  ]);
}

// profile : createUiProfile (apply.js) ; page : { problem() → clé | null, set(liste | { ui, uiVisitors }) → promesse (l'hôte écrit et entre le geste dans la pile),
// refusal(erreur) → clé, roles() → null, ou { role, byRole, lists: { ui, uiVisitors } } dans un agenda dont les rôles sont connus (app/rights/), intro() → la clé de l'introduction }.
// Retour d'Antoine du 04/12 midi : la roue règle la page (barre, vues, colonne de gauche, roue) ; le « ⋯ » d'un agenda règle sa fiche (`scope: 'card'`, « Simplifier sa fiche »).
// Les deux écrivent la même liste, chacune pour ses endroits seulement : ce que l'autre a masqué ne bouge pas.
export function createUiWindow({ I18n, profile, page, scope = 'page' }) {
  const t = (key, vars) => I18n.t(key, vars);
  const groups = GROUPS.filter(group => (group === 'card') === (scope === 'card'));
  const keys = ELEMENTS.filter(element => groups.includes(element.group)).map(element => element.key);
  const win = createFrame({ id: scope === 'card' ? 'app-ui-card-window' : 'app-ui-window', titleId: scope === 'card' ? 'app-ui-card-title' : 'app-ui-title', size: 'md' });
  const { cancel, ok } = win.addButtons();
  ok.remove(); // chaque case agit tout de suite : « Fermer » seul
  cancel.addEventListener('click', () => win.requestClose());
  const { element: why, show: explain } = reasonLine('attr-note app-ui-why');
  let busy = false;

  // Une liste seule (« Pour tous » sans rôles) ou les deux colonnes par rôle, écrites en un geste.
  async function setLists(changes) {
    const problem = page.problem();
    if (problem) { explain(t(problem)); return; }
    busy = true;
    fill();
    try {
      await page.set(page.roles?.()?.byRole ? changes : changes.ui);
    } catch (error) {
      explain(t(page.refusal(error)));
    } finally {
      busy = false;
      fill();
    }
  }

  function actionsRow(problem, lists, columns) {
    const action = (label, run, disabled, focus) => h('button', { type: 'button', class: 'gf-btn app-btn app-ui-action', 'aria-disabled': disabled ? 'true' : undefined, title: disabled ? t(disabled) : undefined,
      dataset: { focus }, on: { click: () => (disabled ? explain(t(disabled)) : run()) } }, label);
    // Une liste pour toutes les colonnes, pour les endroits de cette fenêtre seulement.
    const all = value => Object.fromEntries(columns.map(column => [column.key, scoped(lists[column.key], keys, value)]));
    const anyHidden = columns.some(column => lists[column.key].some(key => keys.includes(key)));
    return h('div', { class: 'app-ui-actions' },
      action(t('ui.events'), () => setLists(all(EVENTS_PROFILE)), problem, 'events'),
      // Rien à réafficher : grisé, avec sa raison (recette du 04/12 : le clic ne changeait rien à l'écran).
      action(t('ui.showAllForAll'), () => setLists(all([])), problem ?? (anyHidden ? null : 'ui.nothingForAll'), 'all'),
      action(t('ui.showAllForMe'), () => profile.setMine(scoped(profile.mine(), keys, [])), profile.mine().some(key => keys.includes(key)) ? null : 'ui.nothingForMe', 'mine'));
  }

  function fill() {
    const active = win.body.contains(document.activeElement) ? document.activeElement.dataset?.focus : null;
    const problem = busy ? 'ui.busy' : page.problem();
    const roles = page.roles?.() ?? null;
    const columns = roles?.byRole ? COLUMNS_BY_ROLE : COLUMNS_FOR_ALL;
    const lists = roles?.lists ?? { ui: profile.page() };
    // Ce que règle chaque colonne, où vont les choix « Pour moi » et le rôle de la personne : derrière le « ? ».
    const help = [t(page.intro?.() ?? 'ui.intro'), t(page.mineKey?.() ?? 'ui.mineBrowser'), roles?.role ? t('rights.yourRole', { role: t(`rights.role.${roles.role}`) }) : ''].filter(Boolean).join(' ');
    win.setTexts({ title: t(scope === 'card' ? 'ui.cardTitle' : 'ui.title'), sub: t(scope === 'card' ? 'ui.cardSub' : 'ui.sub'), help, note: t('ui.note'), close: t('app.close') });
    cancel.textContent = t('app.close');
    const head = h('tr', null, h('th', { scope: 'col' }, t('ui.element')), ...columns.map(column => h('th', { scope: 'col' }, t(column.head))), h('th', { scope: 'col' }, t('ui.forMe')));
    const table = h('div', { class: 'app-ui-scroll' }, h('table', { class: 'app-ui-table' }, h('thead', null, head),
      h('tbody', null, rows({ t, profile, problem, lists, columns, byRole: Boolean(roles?.byRole), groups, setLists, explain }))));
    // La raison d'un clic grisé se dit sous les boutons, visible sans défiler (recette du 04/12).
    win.body.replaceChildren(actionsRow(problem, lists, columns), why, table);
    if (active) [...win.body.querySelectorAll('[data-focus]')].find(el => el.dataset.focus === active)?.focus();
  }

  profile.onChange(() => { if (win.isOpen()) fill(); });
  return {
    open() { fill(); win.show(); },
    // Les droits ou les réglages ont changé pendant que la fenêtre est ouverte.
    refresh() { if (win.isOpen() && !busy) fill(); },
    retranslate() { if (win.isOpen()) fill(); },
  };
}
