// Plusieurs agendas affichés ensemble (lot 1 de la conception du 04/12/2026, « Calendar+ : concevoir les agendas multiples » ; choix d'Antoine : un agenda est un fichier de GFS,
// tous dans le même document Grist, affichés ensemble et cumulés). Une règle : chaque événement suit son agenda (sa fiche, son circuit, ses droits), l'affichage suit la page, les
// cases suivent la personne. L'agenda ouvert (par GFS, « Nouvel agenda » ou la page) reste celui que la page règle (ses rubriques, « Colonnes et attributs ») ; la personne coche
// d'autres agendas du document, dont les événements se lisent dans la même table (`Calendrier_Events`, déjà lue en entier) et se montrent avec les siens.
// Les cases cochées valent pour la séance : rien dans le navigateur (règle d'Antoine du 03/12) ; le stockage par personne de GFS, quand il viendra, les gardera.
// Pur : aucun Grist, aucun DOM.
import { AGENDA, AGENDA_COLUMNS } from './agenda-files.js';
import { parseSettings } from './agenda-templates.js';
import { unnamedAgenda } from './unnamed.js';
import { adminsState } from '../rights/groups.js';
import { attributeColumns, cleanAttributes, fieldColumns } from '../side/attributes.js';
import { cleanPresentation, filterColumns } from './presentation.js';
import { writeRefusal } from '../rights/rights.js';

// Les agendas du document que la personne lit (les lignes de `Calendrier_Agendas` que Grist lui donne), dans l'ordre de la table : { id, name, settings, admins }.
export function agendasOf(rows) {
  return (rows ?? []).filter(row => Number.isInteger(row?.id) && row.id > 0).map(row => ({
    id: row.id,
    name: String(row[AGENDA_COLUMNS.name] ?? '').trim() || unnamedAgenda(row.id),
    settings: parseSettings(row[AGENDA_COLUMNS.settings]),
    admins: adminsState(row),
  }));
}

// L'agenda d'un événement (sa Référence `Agenda`), ou null.
export function agendaOfRow(row) {
  const id = Number(row?.[AGENDA]);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// Les événements des agendas donnés (`ids` : leurs numéros) parmi les lignes de `Calendrier_Events`.
export function eventsOfAgendas(rows, ids) {
  const wanted = new Set(ids ?? []);
  return (rows ?? []).filter(row => wanted.has(agendaOfRow(row)));
}

// Les agendas affichés : l'agenda ouvert d'abord, toujours (la page le règle ; sa case cache seulement ses événements, comme avant), puis les autres cochés, dans l'ordre de la
// table. `checked` : les cases de la personne (un Set de numéros), ou null tant qu'elle n'a rien coché (l'agenda ouvert, seul). Un agenda que Grist ne donne plus (supprimé,
// partage retiré) tombe.
export function displayedIds(openId, checked, agendas) {
  if (!Number.isInteger(openId)) return [];
  const wanted = checked ?? new Set();
  const others = (agendas ?? []).map(agenda => agenda.id).filter(id => id !== openId && wanted.has(id));
  return [openId, ...others];
}

// Ce qu'un agenda montre de la table commune : ses attributs (rubriques et fiche), ses champs de fiche et sa présentation (en-tête, sous-titre, logo, filtres), d'après ses
// réglages (`Settings`) ; sans liste à lui, les attributs reconnus, comme un agenda ouvert seul.
export function agendaView(agenda, columns, mapping) {
  const saved = cleanAttributes(agenda?.settings?.fields);
  return { agenda, attributes: attributeColumns(columns, mapping, saved), fields: fieldColumns(columns, mapping, saved), order: Array.isArray(saved) ? saved : null, presentation: cleanPresentation(agenda?.settings) };
}

// L'état vu depuis un agenda affiché : ses seuls événements, ses attributs, ses réglages, ses étiquettes et ses droits (`views` : Map(numéro → vue), posée par la source et
// complétée des droits par l'hôte). Hors agenda, ou pour un agenda qui n'est pas affiché : l'état tel quel. Les fonctions qui lisent un état d'agenda (la fiche, la bulle de
// création, le circuit, les refus) s'en servent sans rien changer en elles.
export function stateFor(state, id) {
  const view = state?.scope ? state.views?.get?.(id) : null;
  if (!view) return state;
  const rows = (state.rows ?? []).filter(row => agendaOfRow(row) === id);
  const own = new Set(rows.map(row => row.id));
  return {
    ...state,
    agenda: { ...view.agenda, problem: null },
    scope: { ...state.scope, id },
    rows,
    lines: (state.lines ?? []).filter(line => own.has(line.id)),
    attributes: view.attributes,
    fields: view.fields,
    attributeOrder: view.order ?? null,
    presentation: view.presentation,
    attributeLabels: view.labels ?? state.attributeLabels,
    attributeLogos: view.logos ?? state.attributeLogos,
    attributeAllowed: view.allowed ?? state.attributeAllowed,
    rights: view.rights ?? state.rights,
  };
}

// L'agenda de l'événement `id` (le numéro de sa ligne), parmi les lignes lues ; null hors agenda.
export const agendaOfEvent = (state, id) => (state?.scope ? agendaOfRow((state.rows ?? []).find(row => row.id === id)) : null);

// L'état vu depuis l'agenda de l'événement `id` (stateFor) ; l'état tel quel quand l'événement n'est pas d'un agenda affiché.
export const stateOfEvent = (state, id) => stateFor(state, agendaOfEvent(state, id));

// Les rubriques d'un agenda (son état vu par stateFor) : celles que sa présentation choisit (`side`), sinon tous ses attributs.
export const rubricsOf = view => filterColumns(view?.attributes ?? [], view?.presentation ?? view?.agenda?.settings);

// Les lignes de chaque agenda affiché, passées par ce qui dépend de lui : `each(état de l'agenda, rubriques qui le filtrent)` rend ses lignes. Plusieurs agendas affichés : chacun
// est filtré par ses propres rubriques (filter-layout.js, lot 3) : un filtre ne retire aucun événement d'un agenda qui n'a pas cette rubrique. Un seul agenda, ou hors agenda :
// l'état entier et tous ses attributs.
export function perAgenda(state, each) {
  if (!severalShown(state) || !state.views?.size) return each(state, state?.attributes ?? []);
  return [...state.views.keys()].flatMap(id => {
    const view = stateFor(state, id);
    return each(view, rubricsOf(view));
  });
}

// Plusieurs agendas sont-ils affichés ?
export const severalShown = state => (state?.scope?.ids?.length ?? 0) > 1;

// Les agendas où créer : les agendas affichés où la personne peut écrire (pas visiteur), dans l'ordre du volet : [{ id, name }].
export function creationAgendas(state) {
  if (!state?.scope || !state.views?.size) return [];
  return [...state.views.values()].filter(view => !writeRefusal(view.rights)).map(view => ({ id: view.agenda.id, name: view.agenda.name }));
}

// La ligne « Agenda » de la bulle : tous les agendas affichés, dans l'ordre du volet ; ceux où la personne ne peut pas écrire restent, grisés avec leur raison (charte : grisé, jamais
// masqué) : [{ id, name, refused }] (`refused` : une clé de texte, ou null).
export function bubbleAgendas(state) {
  if (!state?.scope || !state.views?.size) return [];
  return [...state.views.values()].map(view => ({ id: view.agenda.id, name: view.agenda.name, refused: writeRefusal(view.rights) }));
}

// L'agenda où la bulle crée par défaut : le dernier choisi (`last`) s'il l'accepte encore, sinon l'agenda ouvert, sinon le premier qui l'accepte ; null quand aucun ne l'accepte
// (ou hors agenda : la table lue).
export function creationAgenda(state, last = null) {
  const ids = creationAgendas(state).map(agenda => agenda.id);
  if (ids.includes(last)) return last;
  if (ids.includes(state?.scope?.id)) return state.scope.id;
  return ids[0] ?? null;
}

// Les groupes du volet « Agendas » (consigne 008 de GFS, point 2) : « Mes agendas » (`moi`), « Partagés avec moi » (`partage`), puis un groupe par Espace (`espace`, son nom en
// titre). Un groupe vide ne se montre pas. Sans réponse utile de GFS (pas de partage, `fichiers` absents, seule), un seul groupe, « Mes agendas ». Un agenda que GFS ne dit pas
// (il n'est plus vivant chez GFS) n'est pas listé, sauf l'agenda ouvert. Rend [{ key, space, agendas }] : `key` vaut 'mine', 'shared' ou 'space:<nom>'.
export function agendaGroups(agendas, origins, openId = null) {
  const files = agendaFiles(origins);
  if (!files) return agendas?.length ? [{ key: 'mine', space: null, agendas }] : [];
  const byId = new Map(files.map(file => [String(file.id), file]));
  const groups = new Map([['mine', []], ['shared', []]]);
  const spaces = new Map();
  for (const agenda of agendas ?? []) {
    const file = byId.get(String(agenda.id));
    if (!file && agenda.id !== openId) continue;
    const space = spaceOf(file);
    if (space === null) groups.get(file?.origine === 'partage' ? 'shared' : 'mine').push(agenda);
    else spaces.set(space, [...(spaces.get(space) ?? []), agenda]);
  }
  const ordered = [...spaces.keys()].sort((a, b) => a.localeCompare(b));
  return [
    ...['mine', 'shared'].map(key => ({ key, space: null, agendas: groups.get(key) })),
    ...ordered.map(space => ({ key: `space:${space}`, space, agendas: spaces.get(space) })),
  ].filter(group => group.agendas.length);
}

// Les agendas que GFS dit (`fichiers` de type « agenda »), ou null quand sa réponse ne sert pas (pas de partage, pas de liste).
const agendaFiles = origins => (origins?.partage === true && Array.isArray(origins.fichiers) ? origins.fichiers.filter(file => file?.type === 'agenda') : null);

// L'Espace d'un agenda que GFS range dans un Espace (son nom), ou null.
const spaceOf = file => (file?.origine === 'espace' ? String(file.espace ?? '').trim() : null);
