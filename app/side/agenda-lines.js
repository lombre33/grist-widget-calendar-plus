// La rubrique « Agendas » de la colonne de gauche, en DOM : une ligne par agenda (sa case, sa couleur, son nom, ce qui ne va pas, son menu « … ») et « Ajouter un agenda ». Le nombre
// d'événements n'y est plus (retour d'Antoine du 03/12 : « pas du tout utile »).
// Sans état : panel.js la redessine. Les gestes viennent de l'hôte (`actions`) : null hors de Grist, la ligne reste alors visible et grisée, avec sa raison (charte).
import { h } from '../../kit/js/dom.js';
import { ColorMath } from '../../kit/js/color-math.js';
import { openMenu } from '../menu.js';

// Le menu « … » d'un agenda : sa couleur, « Colonnes et attributs… », « Qui administre cet agenda ? » et « Simplifier sa fiche… » pour la table lue et les agendas du document,
// « Fermer l'agenda » pour l'agenda ouvert, « Retirer » pour les tables superposées et les agendas en lien (la table reste dans Grist, le lien ne s'efface que de la vue).
// Un agenda du document affiché avec l'agenda ouvert : ses réglages s'ouvrent sur lui (`actions.lead` le met en tête de la page d'abord, ses cases restent cochées), grisés
// d'avance avec la raison de ses propres droits (`actions.agendaProblem`).
function agendaMenu({ agenda, t, actions, button }) {
  const gristOnly = t('menu.gristOnly');
  const own = agenda.kind === 'main' || agenda.kind === 'agenda';
  const other = agenda.kind === 'agenda' && !agenda.open;
  const onIt = run => (other && actions.lead ? () => actions.lead(agenda.id).then(done => { if (done !== false) run(); }) : run);
  const rights = other ? actions.agendaProblem?.(agenda.id) ?? null : null;
  const items = [
    { id: 'color', label: t('agenda.color'), sub: t('agenda.colorSub'), disabled: !actions.color, reason: gristOnly, onPick: () => actions.color(agenda, button) },
    ...(own ? settingsItems({ t, actions, other, rights, onIt, gristOnly }) : []),
    lastItem({ agenda, t, actions, own, other, gristOnly }),
  ].filter(Boolean);
  openMenu({ anchor: button, label: t('agenda.more', { name: agenda.name }), id: 'side-agenda-menu', items });
}

// Les réglages d'un agenda (la table lue, ou un agenda du document), propres à lui : ils ne sont plus dans la roue (règle d'Antoine du 04/12 midi).
function settingsItems({ t, actions, other, rights, onIt, gristOnly }) {
  // « Colonnes et attributs… » : ses attributs (dont « Nouvel attribut »), l'essentiel et la fiche ; grisé avec sa raison hors de Grist, et pour qui n'administre pas l'agenda
  // (app/rights/).
  const columnsWhy = actions.columns ? (other ? rights : actions.columnsProblem?.() ?? null) : 'menu.gristOnly';
  // « Qui administre cet agenda ? » (app/rights/admins-host.js) : grisé avec sa raison dans GFS, hors d'un agenda, pour qui n'est pas propriétaire, et hors de Grist. Permis, sans
  // raison (jamais une clé de texte vide : la console de GFS la signalait).
  const problem = actions.admins ? actions.admins.problem() : null;
  const adminsWhy = actions.admins ? (problem ? t(problem) : '') : gristOnly;
  return [
    { id: 'columns', label: t('side.columns'), sub: t('side.columnsSub'), disabled: Boolean(columnsWhy), reason: columnsWhy ? t(columnsWhy) : '', onPick: onIt(() => actions.columns()) },
    { id: 'admins', label: t('admins.menu'), sub: t('admins.menuSub'), disabled: !actions.admins || Boolean(problem), reason: adminsWhy, onPick: onIt(() => actions.admins.open()) },
    // « Simplifier sa fiche… » (retour du 04/12 midi : la roue règle la page, le « ⋯ » les outils de la fiche de cet agenda) : jamais masqué, grisé hors de Grist.
    { id: 'card', label: t('agenda.card'), sub: t('agenda.cardSub'), disabled: !actions.card || Boolean(rights), reason: rights ? t(rights) : gristOnly, onPick: onIt(() => actions.card.open()) },
  ];
}

// « Fermer l'agenda » pour l'agenda ouvert ; rien pour un autre agenda du document (il se retire en le décochant) ; « Retirer » pour les tables superposées et les agendas en lien.
function lastItem({ agenda, t, actions, own, other, gristOnly }) {
  if (own && actions.closeAgenda && actions.agendaOpen?.()) return other ? null : { id: 'close', label: t('agenda.close'), sub: t('agenda.closeSub'), onPick: () => actions.closeAgenda() };
  return { id: 'remove', label: t('agenda.remove'), sub: t(agenda.kind === 'feed' ? 'agenda.removeFeedSub' : 'agenda.removeTableSub'), disabled: !actions.remove, reason: gristOnly,
    onPick: () => actions.remove(agenda) };
}

// Une ligne : la case (cochée = montré) teintée de la couleur de l'agenda, le nom (et ce qui ne va pas, s'il y a lieu), et « … ».
export function agendaRow({ agenda, t, actions, onToggle }) {
  const check = h('button', {
    type: 'button', class: `side-row side-agenda${agenda.color ? ' side-row-color' : ''}`, role: 'checkbox', 'aria-checked': String(agenda.shown), dataset: { focus: `agenda:${agenda.key}` },
    title: t(agenda.shown ? 'agenda.hide' : 'agenda.show'), vars: agenda.color ? { '--side-swatch': agenda.color, '--side-ink': agenda.color, '--side-tick': ColorMath.inkOn(agenda.color) } : undefined, on: { click: () => onToggle(agenda.key) },
  }, h('span', { class: 'side-check', 'aria-hidden': 'true' }), h('span', { class: 'side-label' }, agenda.name, agenda.problem ? h('small', { title: t(agenda.problem) }, t('agenda.problem')) : null));
  // Un agenda du document : sa case l'affiche ou le retire de l'affichage (le titre le dit).
  if (agenda.kind === 'agenda') check.title = t(agenda.shown ? 'agenda.unshow' : 'agenda.showIt');
  const name = t('agenda.more', { name: agenda.name });
  const more = h('button', { type: 'button', class: 'gf-btn gf-btn-sm gf-btn-quiet side-more', 'aria-label': name, title: name, 'aria-haspopup': 'menu', 'aria-expanded': 'false', dataset: { focus: `agenda-more:${agenda.key}` } },
    h('span', { class: 'side-icon side-icon-more', 'aria-hidden': 'true' }));
  more.addEventListener('click', () => agendaMenu({ agenda, t, actions, button: more }));
  // `data-open` : l'agenda ouvert, celui que la page règle (ses rubriques, « Fermer l'agenda »).
  return h('div', { class: 'side-agenda-line', dataset: agenda.kind === 'agenda' ? { agenda: String(agenda.id), ...(agenda.open ? { open: 'true' } : {}) } : undefined }, check, more);
}

// Le titre d'un groupe d'agendas du document (consigne 008 de GFS) : « Mes agendas », « Partagés avec moi », « De l'Espace X ».
export function agendaGroupTitle({ group, t }) {
  const text = group.key === 'shared' ? t('agenda.groupShared') : group.space !== null && group.space !== undefined ? t('agenda.groupSpace', { space: group.space }) : t('agenda.groupMine');
  return h('p', { class: 'side-agenda-group', dataset: { group: group.key } }, text);
}

// « + Ajouter un agenda » : un nouvel agenda (depuis un modèle : choix d'Antoine du 03/12, le volet plutôt que la roue), une table du document par-dessus, ou un agenda en lien (.ics). Grisé avec sa raison hors de Grist ou avant que la table soit prête.
export function addAgendaLine({ t, actions }) {
  const problem = actions.add ? actions.add.problem() : 'menu.gristOnly';
  const why = h('p', { class: 'side-hint' });
  why.hidden = true;
  const button = h('button', {
    type: 'button', class: 'side-add side-add-agenda', 'aria-disabled': problem ? 'true' : undefined, 'aria-haspopup': problem ? undefined : 'menu', title: problem ? t(problem) : t('agenda.addSub'), dataset: { focus: 'add-agenda' },
    on: { click: () => {
      if (problem) { why.textContent = t(problem); why.hidden = false; return; }
      openMenu({ anchor: button, label: t('agenda.add'), id: 'side-add-agenda-menu', items: [
        { id: 'new', label: t('agenda.addNew'), sub: t('agenda.addNewSub'), disabled: !actions.add.create, reason: t('menu.gristOnly'), onPick: () => actions.add.create() },
        { id: 'table', label: t('agenda.addTable'), sub: t('agenda.addTableSub'), onPick: () => actions.add.table(button) },
        { id: 'feed', label: t('agenda.addFeed'), sub: t('menu.feedsSub'), onPick: () => actions.add.feed() },
      ] });
    } },
  }, h('span', { class: 'side-icon side-icon-plus', 'aria-hidden': 'true' }), t('agenda.add'));
  return h('div', { class: 'side-agenda-add' }, button, why);
}
