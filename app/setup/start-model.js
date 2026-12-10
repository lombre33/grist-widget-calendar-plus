// Le démarrage d'un calendrier sur une table (retour d'Antoine du 10/12/2026 : « il faut grandement améliorer l'onboarding », la fenêtre « Colonnes et attributs » mêlait tout) :
// deux étapes, d'abord la table, puis les deux colonnes sans lesquelles rien ne s'affiche, Titre et Début, proposées d'après la table ; le reste (Fin, Lieu, Personne,
// Description) est facultatif et reconnu seul ; les attributs et la fiche se règlent plus tard, dans « Colonnes et attributs ». Pur : aucun Grist, aucun DOM.
import { ROLES, REQUIRED, accepts, choicesFor, recognize, verify } from '../grist/mapping.js';
import { fromGrist, isDateType } from '../grist/dates.js';

// Les colonnes facultatives, dans l'ordre où le démarrage les propose ; la Catégorie (le type) est un attribut : elle se règle dans « Colonnes et attributs ».
export const OPTIONAL_ROLES = Object.freeze(ROLES.filter(role => !REQUIRED.includes(role) && role !== 'color'));
export { REQUIRED };

// Les tables que Calendrier+ garde pour ses agendas (Calendrier_Agendas, Calendrier_Events…) et celles que GFS tient pour lui (GFS_Filing, GFS_Directories…) ne se proposent pas : un agenda
// se crée par « Partir d'un modèle d'agenda », et leur nom n'est pas à l'écran. « Notes_GFS » (une table de la personne) se propose.
export const isOwnTable = tableId => /^(Calendrier|GFS)_/.test(String(tableId));

// Pourquoi une table ne peut pas être lue (une clé de texte), ou null : il lui faut une colonne de texte pour le Titre et une colonne de date pour le Début.
export function tableReason(columns = []) {
  if (!columns.some(column => accepts('start', column))) return 'start.table.noDate';
  if (!columns.some(column => accepts('title', column))) return 'start.table.noText';
  return null;
}

// Les tables proposées : celles du document (hors tables de Calendrier+), la table de la vue d'abord, puis celles qui conviennent, puis celles qui ne conviennent pas (grisées, avec leur
// raison : jamais masquées). tables : { [tableId]: { columns } } (model.js) ; view : la table de la vue (Grist).
export function startTables(tables = {}, view = null) {
  const list = Object.keys(tables).filter(id => !isOwnTable(id)).map(id => ({ id, isView: id === view, reason: tableReason(tables[id].columns), columns: tables[id].columns.length }));
  const rank = item => (item.reason ? 2 : item.isView ? 0 : 1);
  return list.map((item, at) => ({ item, at })).sort((a, b) => rank(a.item) - rank(b.item) || a.at - b.at).map(({ item }) => item);
}

// La table choisie au départ : celle qui est déjà retenue (réglage de la vue), sinon celle de la vue de Grist, si elle peut être lue ; sinon la première qui le peut ; sinon aucune.
export function firstTable(choices, wanted = null) {
  const usable = choices.filter(choice => !choice.reason);
  return (usable.find(choice => choice.id === wanted) ?? usable.find(choice => choice.isView) ?? usable[0])?.id ?? null;
}

// Les colonnes d'une table au départ : celles qu'un réglage enregistré garde (`saved`), sinon celles que la reconnaissance propose (`recognized`, par défaut `recognize`). Une colonne
// enregistrée qui n'existe plus est mise de côté (`lost`) : la fenêtre le dit au lieu de la proposer encore. { mapping, ambiguous, suggested, lost } ; `suggested` : les rôles dont la
// colonne vient de la reconnaissance (la fenêtre les marque « proposée » tant que la personne n'y touche pas).
export function startMapping(columns, { saved = null, recognized = null } = {}) {
  const found = recognized ?? recognize(columns);
  const ids = new Set(columns.map(column => column.id));
  const lost = {};
  const mapping = {};
  const suggested = {};
  for (const role of ROLES) {
    const colId = saved?.[role] ?? found.mapping[role] ?? null;
    if (colId && !ids.has(colId)) { lost[role] = colId; mapping[role] = null; } else mapping[role] = colId;
    suggested[role] = Boolean(mapping[role]) && !saved?.[role];
  }
  return { mapping, ambiguous: found.ambiguous ?? {}, suggested, lost };
}

// Choisir une colonne pour un champ : un champ requis (Titre, Début) prend la colonne que la reconnaissance avait donnée à un champ facultatif (la Description, la Fin) : le champ
// facultatif se vide, il ne bloque pas le requis. Un champ facultatif ne prend jamais la colonne d'un autre (elle est grisée pour lui).
export function assign(mapping, role, colId) {
  const next = { ...mapping, [role]: colId || null };
  if (colId && REQUIRED.includes(role)) for (const other of ROLES) if (other !== role && !REQUIRED.includes(other) && next[other] === colId) next[other] = null;
  return next;
}

// Les choix d'une colonne pour un rôle : d'abord celles qui conviennent, puis celles qui ne conviennent pas, grisées avec leur raison (type, déjà prise pour un autre champ).
// { value, label, type, disabled, reason }.
export function columnOptions(role, columns, mapping) {
  const seen = REQUIRED.includes(role) ? Object.fromEntries(Object.entries(mapping).filter(([other]) => other === role || REQUIRED.includes(other))) : mapping;
  const all = choicesFor(role, columns, seen).filter(choice => choice.value !== '');
  return [...all.filter(choice => !choice.disabled), ...all.filter(choice => choice.disabled)];
}

// Plusieurs colonnes conviennent à un champ et aucune n'est retenue : la fenêtre le dit (« Plusieurs colonnes conviennent : choisissez-en une »).
export const severalFit = (role, columns, mapping) => !mapping[role] && columnOptions(role, columns, mapping).filter(option => !option.disabled).length > 1;

// Ce qui empêche de continuer, { key, role } ou null : le premier champ requis qui manque, ou une colonne qui ne va pas (mêmes textes que « Colonnes et attributs »).
export function startIssue(mapping, columns) {
  const error = verify(mapping, columns).errors[0];
  return error ? { key: `col.error.${error.reason}`, role: error.role } : null;
}

// Le texte court d'un jour de Grist (« jeu. 10 déc. 2026 », avec « 14 h 30 » quand la colonne a l'heure), dans la langue donnée ; le texte tel quel quand il ne se lit pas.
export function whenText(text, language = 'fr') {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/.exec(String(text ?? ''));
  if (!match) return String(text ?? '');
  const [year, month, day] = match.slice(1, 4).map(Number);
  const when = new Date(Date.UTC(year, month - 1, day));
  const locale = language === 'en' ? 'en-GB' : 'fr-FR';
  const dayText = new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(when);
  if (match[4] === undefined) return dayText;
  return language === 'en' ? `${dayText}, ${match[4]}:${match[5]}` : `${dayText}, ${Number(match[4])} h ${match[5]}`;
}

// Un aperçu des lignes de la table avec le Titre et le Début choisis : { total, dated, sample: [{ title, when }] }. `dated` : les lignes qui ont un début lisible (les autres ne se
// montrent pas dans le calendrier) ; `sample` : les premières de celles-là (3 au plus), le jour déjà mis en forme. Un Début qui n'est pas une date reste vide.
export function startPreview(rows = [], mapping = {}, columns = [], language = 'fr', limit = 3) {
  const start = columns.find(column => column.id === mapping.start);
  const title = columns.find(column => column.id === mapping.title);
  const total = rows.length;
  if (!start || !isDateType(start.type)) return { total, dated: 0, sample: [] };
  const dated = rows.filter(row => fromGrist(row[start.id], start.type) !== null);
  const sample = title ? dated.slice(0, limit).map(row => ({ title: String(row[title.id] ?? '').trim(), when: whenText(fromGrist(row[start.id], start.type), language) })) : [];
  return { total, dated: dated.length, sample };
}
