// Les morceaux de la fenêtre unique d'un agenda, en DOM : les cartes (l'essentiel, les attributs, « Nouvel attribut »), comme la grille de « Nouvel attribut » (retour d'Antoine
// du 03/12 : « une bonne base »), et le détail de la carte choisie. Sans état : setup-window.js les redessine à chaque geste.
import { h } from '../../kit/js/dom.js';
import { TEMPLATES, badgeOf } from '../grist/attribute-actions.js';
import { choicesFor } from '../grist/mapping.js';
import { FILTER_KINDS, VALUE_KINDS, usedValue } from './setup-model.js';
import { kindChoices } from './attribute-kinds.js';
import { PLACES, displayOf, placeOf } from '../grist/presentation.js';
import { VISIBILITY_CHOICES, choiceOf, visibilityProblem, visibilityValue } from '../rights/visibility.js';
import { imageColumns } from '../grist/ref-labels.js';
import { isRefTagColumn } from '../grist/tags.js';

// Les sortes à créer qui ne sont pas une simple colonne : leur détail dit ce qu'elles sont.
const SPECIAL_KINDS = Object.freeze(['person', 'place', 'act', 'macro']);

const ROLE_ICONS = { title: 'text', start: 'date', end: 'date', color: 'tag', place: 'text', person: 'person', description: 'text' };

// Une carte : son icône, son badge (requis, nouveau, à choisir), son nom et ce qu'elle tient. `pressed` : choisie ; `problem` : bordure d'alerte et raison en infobulle.
export function card({ key, icon, name, sub = '', badge = null, pressed = false, problem = null, colId = null, isType = false, t, onPick }) {
  return h('button', {
    type: 'button', class: `attr-card setup-card attr-icon-${icon}${problem ? ' setup-card-problem' : ''}`, 'aria-pressed': String(pressed), dataset: { card: key, col: colId ?? '', type: isType ? 'true' : undefined },
    title: problem ? t(problem) : sub, on: { click: () => onPick(key) },
  }, h('span', { class: 'attr-card-top' }, h('span', { class: 'attr-card-icon', 'aria-hidden': 'true' }), badge ? h('span', { class: 'attr-card-badge' }, badge) : null),
  h('span', { class: 'setup-card-name' }, name), sub ? h('small', { class: 'setup-card-sub' }, sub) : null);
}

export function roleCard(info, { t, selected, onPick }) {
  const badge = info.required ? t('setup.required') : null;
  return card({ key: info.key, icon: ROLE_ICONS[info.role], name: t(`col.role.${info.role}`), sub: info.label ?? t('setup.unset'), badge, pressed: selected === info.key, problem: info.problem, colId: info.colId, t, onPick });
}

export function attributeCard(info, { t, selected, onPick, typeId }) {
  const isType = Boolean(info.colId) && info.colId === typeId;
  const badge = info.isNew ? t('setup.newBadge') : isType ? t('setup.typeBadge') : null;
  return card({ key: info.key, icon: info.kind === 'ref' ? 'one' : info.kind, name: info.label || '…', sub: t(`attr.tpl.${info.kind}`), badge, pressed: selected === info.key, colId: info.colId, isType, t, onPick });
}

export const newCard = ({ t, selected, onPick }) => card({ key: 'new', icon: 'plus', name: t('setup.new'), pressed: selected === 'new', t, onPick });

// Une rangée de pastilles qu'on presse (une colonne pour un rôle ; plusieurs colonnes à utiliser). Une pastille qui ne convient pas reste visible, grisée (charte : grisé, jamais
// masqué) : son infobulle dit pourquoi, et son clic aussi (onRefused).
export function chips({ items, pressed, onPick, onRefused = () => {}, label }) {
  return h('div', { class: 'setup-chips', role: 'group', 'aria-label': label },
    items.map(item => h('button', { type: 'button', class: 'app-chip setup-chip', 'aria-pressed': String(pressed.includes(item.value)), 'aria-disabled': item.disabled ? 'true' : undefined, dataset: { value: item.value }, title: item.title ?? '',
      on: { click: () => (item.disabled ? onRefused(item.title) : onPick(item.value)) } }, item.label)));
}

function reasonText(reason, t) {
  const [kind, other] = String(reason).split('.');
  return t(`col.reason.${kind}`, other ? { role: t(`col.role.${other}`) } : {});
}

const TYPE_WORDS = ['Text', 'Numeric', 'Int', 'Bool', 'Date', 'DateTime', 'Choice', 'ChoiceList', 'Ref', 'RefList', 'Attachments', 'Any'];

// Le détail d'un rôle : la phrase de ce qu'il fait, puis toutes les colonnes de la table en pastilles, celles qui ne conviennent pas grisées avec leur raison (type, déjà prise),
// et « Aucune » quand il n'est pas requis. `readOnly` : une colonne à formule se lit sans s'écrire, on le dit.
export function roleDetail(info, { t, columns, mapping, readOnly, onRole, onRefused }) {
  const all = choicesFor(info.role, columns, mapping).filter(choice => choice.value !== '');
  // Le type en mots (recette du 04/12 : l'infobulle montrait « Choice », « DateTime », « Ref »).
  const typeText = type => (TYPE_WORDS.includes(type) ? t(`attr.type.${type}`) : type);
  const items = all.map(c => ({ value: c.value, label: c.label, disabled: c.disabled, title: c.reason ? `${typeText(c.type)} · ${reasonText(c.reason, t)}` : typeText(c.type) }));
  if (!info.required) items.push({ value: '', label: t('setup.roleNone') });
  return [
    h('p', { class: 'attr-desc' }, t(`col.consequence.${info.role}`)),
    all.length ? chips({ items, pressed: [info.colId ?? ''], label: t('setup.roleColumns'), onPick: value => onRole(info.role, value), onRefused }) : h('p', { class: 'attr-note' }, t('setup.roleNoChoice')),
    readOnly ? h('p', { class: 'attr-note', role: 'status' }, t('col.formula', { roles: t(`col.role.${info.role}`) })) : null,
  ];
}

// Une case à cocher de la fiche de réglage (sert de type, filtre à gauche) : grisée avec sa raison, jamais masquée.
function check({ cls, on, label, sub, reason, onToggle }) {
  return h('button', { type: 'button', class: `app-menu-check ${cls}`, role: 'checkbox', 'aria-checked': String(on), 'aria-disabled': reason ? 'true' : undefined, title: reason ?? sub,
    on: { click: () => { if (!reason) onToggle(!on); } } }, h('span', { class: 'app-menu-box', 'aria-hidden': 'true' }), h('span', { class: 'app-menu-text' }, h('span', { class: 'app-menu-label' }, label), h('small', { class: 'app-menu-sub' }, reason ?? sub)));
}

// Le type d'un attribut existant (retour d'Antoine du 04/12, point 4) : le sien et ceux où il peut passer sans rien perdre (attribute-kinds.js), en pastilles ; une pastille
// grisée dit pourquoi au clic.
function kindRow(info, { t, rows, isType, onKind, onRefused }) {
  if (info.isNew || !info.column) return null;
  const items = kindChoices(info.column, info.from, rows, { isType }).map(choice => ({ value: choice.kind, label: t(`attr.tpl.${choice.kind}`), disabled: Boolean(choice.problem), title: choice.problem ? t(choice.problem) : t(`attr.tpl.${choice.kind}.desc`) }));
  return h('div', { class: 'attr-row setup-kind' }, h('span', null, t('setup.kind')), items.length > 1 ? chips({ items, pressed: [info.kind], label: t('setup.kind'), onPick: onKind, onRefused })
    : h('span', { class: 'attr-note', title: t('setup.kindNone') }, t(`attr.tpl.${info.kind}`)));
}

// L'affichage des choix (point 8) : automatique (des boutons jusqu'à 5 choix, une liste avec recherche au-delà), des boutons, ou une liste avec recherche.
function displayRow(info, { t, presentation, onDisplay, onRefused }) {
  // Les attributs à choix, et ceux dont les choix sont les lignes d'une autre table (une Référence, une Personne).
  const usable = [...VALUE_KINDS, 'ref', 'person', 'place'].includes(info.kind);
  const chosen = presentation?.display?.[info.colId ?? info.key] ?? 'auto';
  const reason = usable ? null : t('setup.displayKind');
  const items = ['auto', 'buttons', 'list'].map(mode => ({ value: mode, label: t(`setup.display.${mode}`), disabled: !usable, title: reason ?? t(`setup.display.${mode}Sub`) }));
  return h('div', { class: 'attr-row setup-display' }, h('span', null, t('setup.display')), chips({ items, pressed: [chosen], label: t('setup.display'), onPick: mode => onDisplay(mode === 'auto' ? null : mode), onRefused: () => onRefused(reason) }));
}

// L'emplacement dans la fiche (retour du 04/12) : l'encadré, le bandeau, le sous-titre, le logo (une Image seule) ; une pastille grisée dit pourquoi au clic.
function placeRow(info, { t, presentation, typeId, onPlace, onRefused }) {
  const id = info.colId ?? info.key;
  const chosen = placeOf(presentation, id, typeId);
  const image = info.kind === 'image';
  const problem = place => (place === 'logo' && !image ? 'setup.place.logoKind' : ['header', 'subtitle'].includes(place) && image ? 'setup.place.imageText' : null);
  const items = PLACES.map(place => ({ value: place, label: t(`setup.place.${place}`), disabled: Boolean(problem(place)), title: problem(place) ? t(problem(place)) : t(`setup.place.${place}Sub`) }));
  const row = h('div', { class: 'attr-row setup-place' }, h('span', null, t('setup.place')), chips({ items, pressed: [chosen], label: t('setup.place'), onPick: onPlace, onRefused }));
  return chosen === 'panel' ? [row] : [row, h('p', { class: 'attr-note setup-place-note' }, t('setup.place.note'))];
}

// Les logos des valeurs d'un attribut aux valeurs prises dans une table (point 6) : une colonne Image de cette table (la première par défaut), ou « Sans logo ». Sans colonne Image,
// la ligne le dit. Les valeurs tapées à la main n'ont pas encore de logo (la table « Valeurs » viendra).
function valueLogosRow(info, { t, tables, presentation, onValueLogos, onRefused }) {
  const target = info.isNew ? info.linked?.table : isRefTagColumn(info.column) ? info.column.target : null;
  if (!target) return [];
  const id = info.colId ?? info.key;
  const images = imageColumns({ tables }, target);
  const chosen = presentation?.logos?.[id];
  const pressed = chosen === '' ? '' : images.find(c => c.id === chosen)?.id ?? images[0]?.id ?? '';
  const items = [...images.map(c => ({ value: c.id, label: c.label ?? c.id, title: t('setup.valueLogosSub') })), { value: '', label: t('setup.valueLogosNone'), title: t('setup.valueLogosNoneSub') }];
  const row = h('div', { class: 'attr-row setup-value-logos' }, h('span', null, t('setup.valueLogos')), chips({ items, pressed: [pressed], label: t('setup.valueLogos'),
    onPick: value => onValueLogos(value === (images[0]?.id ?? '') ? null : value), onRefused }));
  return images.length ? [row] : [row, h('p', { class: 'attr-note setup-value-logos-note' }, t('setup.valueLogosNoImage', { table: target }))];
}

// « Visible par » (point 4, droits par agenda : app/rights/) : tout le monde, l'administration de l'agenda, ou un groupe de GFS ; un choix grisé dit pourquoi au clic. Hors d'un agenda,
// seul « Tout le monde » a un sens. Un confort d'affichage, pas une protection : la note le dit.
function visibilityRow(info, { t, inAgenda, visibility, rights, onVisibility, onRefused }) {
  const chosen = choiceOf(visibility?.[info.colId ?? info.key]);
  const problem = choice => (choice === 'all' ? null : inAgenda ? visibilityProblem(choice, rights, null) : 'setup.visibilityAgenda');
  const items = VISIBILITY_CHOICES.map(choice => ({ value: choice, label: t(`visibility.${choice}`), disabled: Boolean(problem(choice)), title: problem(choice) ? t(problem(choice)) : t('visibility.note') }));
  const row = h('div', { class: 'attr-row setup-visibility' }, h('span', null, t('visibility.label')), chips({ items, pressed: [chosen], label: t('visibility.label'), onPick: choice => onVisibility(visibilityValue(choice)), onRefused }));
  return chosen === 'all' ? row : [row, h('p', { class: 'attr-note setup-visibility-note' }, t('visibility.note'))];
}

// Les valeurs tapées : celles d'un Choix, et les choix d'une Action à créer (« Je participe, Je ne participe pas »).
const typedRow = (info, values, t) => (values && [...VALUE_KINDS, 'act'].includes(info.kind) ? h('div', { class: 'attr-row attr-row-values' }, h('span', null, t('attr.values')), values.element) : null);

// Le détail d'un attribut : son nom, son type, ses valeurs (une valeur portée par un événement ne se retire pas), filtre à gauche, affichage des choix, « sert de type », et
// Supprimer ou Retirer. `inAgenda` : la colonne est commune aux événements de tous les agendas (aucun nom de table technique à l'écran).
export function attributeDetail(info, { t, table, inAgenda = false, rows, isType, values, presentation = {}, typeId = null, typeLabel = null, tables = {}, typedLogos = [], filtered = false, linking = null, picking = null, visibility = {}, rights = null, onVisibility = () => {}, onRename, onType, onKind = () => {}, onFilter = () => {}, onDisplay = () => {}, onPlace = () => {}, onValueLogos = () => {}, onRefused = () => {}, onRemove }) {
  const name = h('input', { type: 'text', id: 'setup-name', class: 'attr-input', value: info.label ?? '' });
  name.addEventListener('change', () => onRename(name.value));
  const lost = info.column && info.values ? usedValue(info.column, info.values, rows) : null;
  // « Sert de type » : un Choix unique existant seulement. Un attribut à créer n'a pas encore de colonne (le cocher vidait le type d'avant, recette du 04/12) ; des valeurs prises
  // dans une table (une Référence) n'ont pas de couleur. Grisé avec sa raison, jamais masqué.
  // Un Choix multiple passé en Choix unique dans ce brouillon peut servir de type : les deux changent au même « Enregistrer » (retour du 04/12).
  const canType = !info.isNew && info.kind === 'one';
  const typeReason = canType ? null : !info.isNew || info.created?.template.type !== 'Choice' ? 'setup.typeOnlyChoice' : info.linked ? 'setup.typeLinked' : 'setup.typeNew';
  const remove = info.isNew ? ['setup.dropNew', null] : info.empty ? ['setup.delete', 'setup.deleteSub'] : ['setup.detach', 'setup.detachSub'];
  const where = inAgenda ? (info.isNew ? t('setup.columnNewAgenda') : t('setup.columnAgenda', { column: info.label ?? info.colId })) : info.isNew ? t('setup.columnNew', { table }) : t('setup.column', { column: info.label ?? info.colId, table });
  return [
    h('p', { class: 'attr-note' }, where),
    h('label', { class: 'attr-row', for: 'setup-name' }, h('span', null, t('attr.name')), name),
    // Une Personne, un Lieu, une Action, un Macro-événement à créer : ce qu'ils sont, et pour les deux premiers, l'annuaire ou la table des lieux (`picking`).
    info.isNew && SPECIAL_KINDS.includes(info.kind) ? h('p', { class: 'attr-desc' }, t(`attr.tpl.${info.kind}.desc`)) : null,
    info.isNew && picking ? picking : null,
    kindRow(info, { t, rows, isType, onKind, onRefused }),
    info.kind !== info.from && !info.isNew ? h('p', { class: 'attr-note', role: 'status' }, t('setup.kindNote')) : null,
    // Un attribut à créer : ses valeurs tapées ici, ou prises dans une table (`linking`, linked-values.js, règle d'interopérabilité du 04/12).
    ...(info.isNew && linking && VALUE_KINDS.includes(info.kind) ? linking(typedRow(info, values, t)) : [typedRow(info, values, t)]),
    lost ? h('p', { class: 'attr-error', role: 'status' }, t('setup.valueUsed', { value: lost })) : null,
    // Les logos des valeurs tapées (value-logos-row.js), sous leurs valeurs.
    ...typedLogos,
    check({ cls: 'setup-filter', on: filtered && FILTER_KINDS.includes(info.kind), label: t('setup.filter'), sub: t('setup.filterSub'), reason: FILTER_KINDS.includes(info.kind) ? null : t('setup.filterKind'), onToggle: onFilter }),
    displayRow(info, { t, presentation, onDisplay, onRefused }),
    ...placeRow(info, { t, presentation, typeId, onPlace, onRefused }),
    ...valueLogosRow(info, { t, tables, presentation, onValueLogos, onRefused }),
    ...[visibilityRow(info, { t, inAgenda, visibility, rights, onVisibility, onRefused })].flat(),
    h('button', { type: 'button', class: 'app-menu-check setup-type', role: 'checkbox', 'aria-checked': String(isType), 'aria-disabled': canType ? undefined : 'true', title: canType ? t('setup.typeSub') : t(typeReason),
      on: { click: () => (canType ? onType(!isType) : onRefused(t(typeReason))) } }, h('span', { class: 'app-menu-box', 'aria-hidden': 'true' }), h('span', { class: 'app-menu-text' }, h('span', { class: 'app-menu-label' }, t('setup.type')), h('small', { class: 'app-menu-sub' }, t('setup.typeSub')))),
    // Un seul attribut sert de type : celui d'aujourd'hui est nommé (retour du 04/12 : « pourquoi Sert de type est grisé ? »).
    typeLabel && !isType ? h('p', { class: 'attr-note setup-type-other' }, t(canType ? 'setup.typeOther' : 'setup.typeOtherOnly', { name: typeLabel })) : null,
    h('div', { class: 'setup-remove' }, h('button', { type: 'button', class: 'app-link-button', id: 'setup-remove', on: { click: onRemove } }, t(remove[0])), remove[1] ? h('small', { class: 'attr-note' }, t(remove[1])) : null),
  ];
}

// « Nouvel attribut » : deux onglets, « Créer une colonne » (les sortes de « Nouvel attribut ») et « Utiliser des colonnes existantes » (une ou plusieurs, en pastilles).
// `reasonOf(sorte)` : pourquoi une sorte est grisée (une clé de texte), ou null ; une carte grisée dit pourquoi au clic (onRefused), jamais masquée.
export function newDetail({ t, tab, free, picked, kind, reasonOf = () => null, onTab, onKind, onPickFree, onUse, onRefused = () => {} }) {
  const tabs = h('div', { class: 'setup-tabs', role: 'tablist' }, ['create', 'use'].map(id => h('button', { type: 'button', role: 'tab', class: 'setup-tab', 'aria-selected': String(tab === id), dataset: { tab: id }, on: { click: () => onTab(id) } }, t(id === 'create' ? 'setup.createTab' : 'setup.useTab'))));
  if (tab === 'use') {
    if (!free.length) return [tabs, h('p', { class: 'attr-note' }, t('setup.useNone'))];
    return [tabs, h('p', { class: 'attr-note' }, t('setup.useHint')), chips({ items: free.map(c => ({ value: c.id, label: c.label, title: t(`attr.tpl.${c.kind}`) })), pressed: picked, label: t('setup.useTab'), onPick: onPickFree }),
      h('button', { type: 'button', class: 'app-link-button', id: 'setup-use', 'aria-disabled': picked.length ? undefined : 'true', on: { click: () => { if (picked.length) onUse(); } } }, picked.length ? t('setup.useAdd', { n: picked.length }) : t('setup.usePick'))];
  }
  // Toutes les sortes (retour d'Antoine du 04/12 midi : « Ajouter un attribut » quitte la roue et le volet, Personne, Lieu, Action et Macro-événement viennent ici).
  const grid = h('div', { class: 'attr-grid', role: 'group', 'aria-label': t('attr.kinds') }, TEMPLATES.map(tpl => {
    const reason = reasonOf(tpl);
    return h('button', { type: 'button', class: `attr-card attr-icon-${tpl.id}`, 'aria-pressed': String(kind === tpl.id), 'aria-disabled': reason ? 'true' : undefined, dataset: { kind: tpl.id },
      title: t(reason ?? `attr.tpl.${tpl.id}.desc`), on: { click: () => (reason ? onRefused(t(reason)) : onKind(tpl)) } },
    h('span', { class: 'attr-card-top' }, h('span', { class: 'attr-card-icon', 'aria-hidden': 'true' }), reason ? h('span', { class: 'attr-card-badge' }, t(badgeOf(reason))) : null), t(`attr.tpl.${tpl.id}`));
  }));
  return [tabs, grid];
}
