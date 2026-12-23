// Les événements qu'une autre app demande à Calendrier+ de créer (consigne 028 de GFS, `GfsLink.onDemande`, contrats de GFS 5.4 point 30 ; première demande : Board+ transforme ses notes en
// événements). Chaque app n'écrit que chez elle : l'autre demande, Calendrier+ écrit, avec ses règles à lui, comme pour une saisie de la personne. Ce module décide, sans toucher à Grist ni
// au DOM : les dates, l'agenda de chaque événement, les cellules du lieu et de la note, et la réponse que GFS attend (un élément par événement demandé : `crees` ou `refuses`).
import { baseType } from '../grist/dates.js';
import { fieldKind } from '../grist/create-cells.js';
import { refusalDetail, refusalReason } from '../grist/entries.js';
import { draftFrom, requestOf } from '../bubble/draft.js';

export const ACTION = 'evenement.creer';
// GFS rend la raison d'un refus telle quelle, 300 signes au plus (le kit la coupe aussi).
export const REASON_MAX = 300;

// Les codes que GFS connaît pour un refus d'événement (consigne 028).
export const CODES = Object.freeze({ access: 'GFS_ACCES', missing: 'GFS_INTROUVABLE', refused: 'GFS_REFUSE', failed: 'GFS_ECHEC' });

const refusal = (code, key, vars = {}) => ({ code, key, vars });
const clean = text => String(text ?? '').normalize('NFC').trim();
const lower = text => clean(text).toLocaleLowerCase('fr');

// Les dates d'un événement demandé, comme celles que la bulle de création écrirait. `debut` et `fin` sont un jour (`AAAA-MM-JJ`) ou un jour et une heure (`AAAA-MM-JJTHH:MM`), l'heure de
// la personne, sans fuseau : la colonne Début les range dans son propre fuseau, comme une saisie. **Journée entière** (un jour, sans heure) : `fin` est le dernier jour compris, comme
// la pastille « Journée » de la bulle (la colonne Fin reçoit ce jour-là, jamais le lendemain) ; sans `fin`, un seul jour. **Avec heures** : sans `fin`, la durée de la bulle (une heure,
// qui peut passer minuit) ; `fin` égale à `debut` n'est pas un intervalle : la même durée (la bulle ne sait pas écrire une durée nulle). Rend { debut, fin }, ce que `createAction` attend.
export function momentsOf({ debut, fin }) {
  if (!String(debut).includes('T')) return { debut, fin: fin ?? debut };
  return requestOf(draftFrom({ debut, fin: fin ?? debut }, { timed: true }));
}

// Les agendas qui portent ce nom (celui que l'app demandeuse écrit) : d'abord le nom exact, sinon sans tenir compte des majuscules ; plusieurs quand le document en a deux du même nom.
export function agendasNamed(name, agendas = []) {
  const wanted = clean(name);
  const exact = agendas.filter(agenda => clean(agenda.name) === wanted);
  if (exact.length) return exact;
  return agendas.filter(agenda => lower(agenda.name) === lower(wanted));
}

// L'agenda sans nom demandé : celui qui est ouvert s'il accepte l'écriture, sinon le premier du document où la personne peut écrire (l'ordre du volet), sinon aucun.
export function defaultAgenda(agendas = [], { writable = () => true, openId = null } = {}) {
  return agendas.find(agenda => agenda.id === openId && writable(agenda)) ?? agendas.find(agenda => writable(agenda)) ?? null;
}

// L'agenda de chaque événement : rend { groups: Map(numéro d'agenda → [{ index, event }]), refused: Map(index → refus) } (un refus : { code, key, vars }, `key` une clé de texte).
// `writable(agenda)` : la personne peut y écrire ; un agenda inconnu, deux du même nom ou en lecture seule refuse l'événement, jamais un agenda créé à sa place.
export function planAgendas(events, agendas, { writable = () => true, openId = null } = {}) {
  const groups = new Map();
  const refused = new Map();
  const fallback = defaultAgenda(agendas, { writable, openId });
  events.forEach((event, index) => {
    let agenda;
    if (event.agenda === undefined) {
      agenda = fallback;
      if (!agenda) { refused.set(index, refusal(CODES.access, 'demande.noWritable')); return; }
    } else {
      const found = agendasNamed(event.agenda, agendas);
      if (!found.length) { refused.set(index, refusal(CODES.missing, 'demande.agendaUnknown', { name: clean(event.agenda) })); return; }
      if (found.length > 1) { refused.set(index, refusal(CODES.refused, 'demande.agendaTwice', { name: clean(event.agenda) })); return; }
      [agenda] = found;
      if (!writable(agenda)) { refused.set(index, refusal(CODES.access, 'demande.agendaReadOnly', { name: agenda.name })); return; }
    }
    groups.set(agenda.id, [...(groups.get(agenda.id) ?? []), { index, event }]);
  });
  return { groups, refused };
}

// Le numéro de la ligne que `text` désigne parmi des étiquettes (Map(numéro → texte)) : le texte exact, sinon sans tenir compte des majuscules ; null si aucune.
function idByLabel(labels, text) {
  const wanted = clean(text);
  const list = labels instanceof Map ? [...labels] : [];
  return (list.find(([, label]) => clean(label) === wanted) ?? list.find(([, label]) => lower(label) === lower(wanted)))?.[0] ?? null;
}

// La valeur de la colonne du lieu pour ce texte, ou un refus : une colonne Texte le prend telle quelle ; un Choix ou une Référence (la table des lieux) doit connaître ce lieu, et un
// agenda qui limite ses choix (`allowed`) ne l'offre pas toujours ; jamais un lieu inventé.
function placeCell(place, column, { name, labels, allowed }) {
  const unknown = refusal(CODES.missing, 'demande.placeUnknown', { place: clean(place), name });
  switch (fieldKind(column)) {
    case 'text': return { value: clean(place) };
    case 'choice': case 'choices': {
      const found = column.choices.find(choice => clean(choice.value) === clean(place)) ?? column.choices.find(choice => lower(choice.value) === lower(place));
      if (!found) return { refusal: unknown };
      return { value: fieldKind(column) === 'choices' ? [found.value] : found.value };
    }
    case 'ref': case 'refs': {
      const id = idByLabel(labels?.get(column.id), place);
      const only = allowed?.get(column.id);
      if (id === null || (only instanceof Set && !only.has(id))) return { refusal: unknown };
      return { value: fieldKind(column) === 'refs' ? [id] : id };
    }
    default: return { refusal: refusal(CODES.refused, 'demande.noPlaceColumn', { name }) };
  }
}

// Les cellules du lieu et de la note d'un événement, dans les colonnes que l'agenda relie à ces rôles (jamais une colonne absente ou à formule : l'événement est alors refusé, la
// réponse ne sait pas dire « créé sans son lieu »). `view` : { name, mapping, columns, labels, allowed } de l'agenda ouvert. Rend { values: { colId: valeur } } ou { refusal }.
export function cellsOf(event, { name, mapping = {}, columns = [], labels = null, allowed = null } = {}) {
  const values = {};
  const columnOf = role => columns.find(column => column.id === mapping[role] && !column.isFormula) ?? null;
  if (event.lieu !== undefined) {
    const column = columnOf('place');
    if (!column) return { refusal: refusal(CODES.refused, 'demande.noPlaceColumn', { name }) };
    const cell = placeCell(event.lieu, column, { name, labels, allowed });
    if (cell.refusal) return cell;
    values[column.id] = cell.value;
  }
  if (event.note !== undefined) {
    const column = columnOf('description');
    if (!column || baseType(column.type) !== 'Text') return { refusal: refusal(CODES.refused, 'demande.noNoteColumn', { name }) };
    values[column.id] = event.note;
  }
  return { values };
}

// Pourquoi Grist ou l'app a refusé d'écrire un événement : l'accès pour un refus de droits de Grist, un échec sinon, avec le mot de Grist quand l'app ne sait pas le nommer.
export function failureOf(error, name) {
  if (refusalReason(error) === 'refusal.rights') return { refusal: refusal(CODES.access, 'demande.refusedByGrist', { name }) };
  return { refusal: refusal(CODES.failed, 'demande.failed', { name }), detail: refusalDetail(error) };
}

// Un refus en réponse : { index, code, raison }, la raison dans la langue de l'app (`t`) et coupée à 300 signes.
export function refusedItem(t, index, { code, key, vars }, detail = null) {
  const text = `${t(key, vars)}${detail ? ` (${detail})` : ''}`;
  return { index, code, raison: text.length > REASON_MAX ? `${text.slice(0, REASON_MAX - 1)}…` : text };
}

// La réponse de l'app à GFS : un élément par événement demandé, dans l'ordre. `created` : [{ index, id, agenda }] ; `refused` : [{ index, code, raison }].
export function replyOf({ created = [], refused = [] } = {}) {
  const byIndex = (a, b) => a.index - b.index;
  return { crees: created.map(({ index, id, agenda }) => ({ index, id: String(id), ...(agenda ? { agenda } : {}) })).sort(byIndex), refuses: [...refused].sort(byIndex) };
}
