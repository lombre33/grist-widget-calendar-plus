// Les filtres du volet quand plusieurs agendas sont affichés (lot 3, conception du 04/12/2026, section 4) : la rubrique « Commun » (les attributs que filtrent au moins deux
// agendas affichés, chacun avec les agendas qui le partagent), puis une rubrique repliable par agenda (la pastille de sa couleur, son nom, ses attributs à lui ; repliée, son
// badge dit combien de ses filtres sont actifs). Le plan vient de l'hôte (app/grist/filter-layout.js) ; les cases restent celles du volet (une case par valeur). Des morceaux de
// DOM sans état : panel.js les redessine.
import { h } from '../../kit/js/dom.js';
import { hasValue } from './attributes.js';
import { rubricMore, rubricRows } from './rubrics.js';

const MANY_VALUES = 8;

// Un attribut dans une rubrique de groupe : son titre et son menu « … », la ligne des agendas qui le partagent (« Commun »), puis ses cases.
function attributeBlock(panel, { column, rows, labels, sub, remove }) {
  const { t } = panel;
  const data = { rows, labels: new Map([[column.id, labels?.get(column.id)]]) };
  const { rows: boxes, badge, count } = rubricRows({ column, data, filters: panel.filters, t, onFilters: next => panel.changeFilters(next) });
  const more = rubricMore({ column, t, onHide: colId => panel.setHidden(() => panel.hidden.add(colId)), onRemove: remove.onRemove, removeProblem: remove.problem });
  const title = h('p', { class: 'side-subhead' }, h('span', { class: 'side-subhead-title' }, column.label), sub ? h('small', { class: 'side-subhead-sub' }, sub) : null);
  return { badge, count, nodes: [h('div', { class: 'side-subhead-row', dataset: { col: column.id } }, title, more), ...boxes] };
}

// Une rubrique de groupe : ses attributs les uns sous les autres ; ouverte d'emblée tant qu'elle a peu de cases (comme une rubrique seule).
function groupSection(panel, section, { key, title, blocks }) {
  const badge = blocks.reduce((n, block) => n + block.badge, 0);
  const count = blocks.reduce((n, block) => n + block.count, 0);
  return section(panel, key, title, blocks.flatMap(block => block.nodes), { badge, openByDefault: key === 'filters:common' || count <= MANY_VALUES });
}

// « Retirer l'attribut » : de l'agenda ouvert, tel quel ; d'un autre agenda, après l'avoir mis en tête (`lead`, comme ses autres réglages), grisé d'avance avec la raison de ses
// droits ; de « Commun », grisé : l'attribut sert à plusieurs agendas, il se retire de chacun.
function removalOf(panel, agendaId, openId) {
  const actions = panel.actions;
  const agendas = actions.agendas ?? {};
  if (!actions.removeAttribute) return { onRemove: null, problem: () => null };
  if (agendaId === null) return { onRemove: () => {}, problem: () => 'side.removeShared' };
  if (agendaId === openId) return { onRemove: actions.removeAttribute, problem: actions.removeProblem ?? (() => null) };
  return { onRemove: column => agendas.lead?.(agendaId).then(done => { if (done !== false) actions.removeAttribute(column); }),
    problem: () => agendas.agendaProblem?.(agendaId) ?? null };
}

// Les rubriques « Commun » et par agenda, ou null quand un seul agenda est affiché (les rubriques d'avant).
export function filterGroups(panel, section) {
  const { layout } = panel.known;
  if (!layout) return null;
  const { t } = panel;
  const openId = panel.known.agendaSource?.agendas?.open ?? null;
  const names = new Map(layout.agendas.map(agenda => [agenda.id, agenda.name]));
  // Une rubrique se montre quand elle a une valeur, ou une case cochée (pour pouvoir la décocher) ; jamais quand la personne l'a masquée.
  const shown = (column, rows) => !panel.hidden.has(column.id) && (hasValue(column, rows) || Boolean(panel.filters.picked[column.id]?.length));
  const common = layout.common.filter(entry => shown(entry.column, entry.rows)).map(entry => attributeBlock(panel, { ...entry,
    sub: entry.agendas.map(id => names.get(id)).filter(Boolean).join(', '), remove: removalOf(panel, null, openId) }));
  const sections = common.length ? [groupSection(panel, section, { key: 'filters:common', title: t('side.common'), blocks: common })] : [];
  for (const agenda of layout.agendas) {
    const blocks = agenda.columns.filter(column => shown(column, agenda.rows))
      .map(column => attributeBlock(panel, { column, rows: agenda.rows, labels: agenda.labels, remove: removalOf(panel, agenda.id, openId) }));
    if (!blocks.length) continue;
    const title = [h('span', { class: 'side-agenda-dot', 'aria-hidden': 'true', vars: agenda.color ? { '--side-swatch': agenda.color } : undefined }), agenda.name];
    sections.push(groupSection(panel, section, { key: `filters:agenda:${agenda.id}`, title, blocks }));
  }
  return sections;
}

// Les rubriques vides (sans valeur ni case cochée) du plan, pour la ligne « Sans valeur pour l'instant ».
export function emptyColumns(panel) {
  const { layout } = panel.known;
  const entries = [...layout.common, ...layout.agendas.flatMap(agenda => agenda.columns.map(column => ({ column, rows: agenda.rows })))];
  return entries.filter(({ column, rows }) => !panel.hidden.has(column.id) && !hasValue(column, rows) && !panel.filters.picked[column.id]?.length).map(entry => entry.column);
}
