// La visibilité d'un attribut dans un agenda (point 4 d'Antoine du 04/12/2026) : par défaut tout le monde le voit ; l'administration de l'agenda peut le réserver à elle-même, ou à un
// groupe de GFS. Le réglage vit dans `Settings` de l'agenda : `visibility` = { colId: 'admins' | 'group:<clé du groupe>' } ; une colonne absente = tout le monde. Le choix se fait dans
// « Colonnes et attributs » (app/setup/), enregistré avec le reste de la fenêtre.
// Un confort d'affichage, pas une protection : la cellule reste dans la ligne que Grist donne à quiconque lit l'agenda. L'administration (et quiconque quand le rôle n'est pas connu)
// voit tout. Pur : aucun Grist, aucun DOM.

export const VISIBILITY_CHOICES = Object.freeze(['all', 'admins', 'group']);
const MAX_ENTRIES = 200;
const MAX_TEXT = 120;
const GROUP_PREFIX = 'group:';

const groupKey = value => (typeof value === 'string' && value.startsWith(GROUP_PREFIX) ? value.slice(GROUP_PREFIX.length) : null);
const validKey = key => typeof key === 'string' && key.trim() !== '' && key.length <= MAX_TEXT;
const validValue = value => value === 'admins' || validKey(groupKey(value));

// Garde d'un réglage lu ce qui a un sens : un objet { colId: valeur }, avec des valeurs connues ; jamais « all » (la valeur par défaut ne s'écrit pas).
export function cleanVisibility(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  return Object.fromEntries(Object.entries(raw).filter(([colId, value]) => validKey(colId) && validValue(value)).slice(0, MAX_ENTRIES));
}

// Le choix que porte une valeur : 'all', 'admins' ou 'group' ; et la clé du groupe, ou null.
export const choiceOf = value => (value === 'admins' ? 'admins' : validKey(groupKey(value)) ? 'group' : 'all');
export const groupOf = value => (validKey(groupKey(value)) ? groupKey(value) : null);

// La valeur à écrire pour un choix (null pour « tout le monde ») ; `group` : la clé du groupe choisi.
export function visibilityValue(choice, group = null) {
  if (choice === 'admins') return 'admins';
  if (choice === 'group' && validKey(group)) return `${GROUP_PREFIX}${group}`;
  return null;
}

// Un réglage neuf où `colId` prend `value` (null le rend à tout le monde).
export function withVisibility(visibility, colId, value) {
  const next = { ...cleanVisibility(visibility) };
  if (validValue(value)) next[colId] = value; else delete next[colId];
  return cleanVisibility(next);
}

// Pourquoi un choix est grisé dans la fenêtre (une clé de texte), ou null. `rights` : les droits de la personne (rights.js) ; `groups` : les groupes que GFS dit, ou null tant
// qu'il ne les dit pas (demande à GFS du 04/12).
// - « Administration de l'agenda » : il faut savoir qui administre (GFS, ou la preuve du propriétaire) ; sinon l'attribut resterait visible de tous.
// - « Un groupe » : les groupes sont ceux de GFS ; hors de GFS, ou tant que GFS ne les dit pas, grisé.
export function visibilityProblem(choice, rights, groups = null) {
  if (choice === 'all') return null;
  if (choice === 'admins') return rights?.role ? null : 'visibility.noAdmins';
  if (choice === 'group') {
    if (rights?.source !== 'gfs') return 'visibility.groupsGfs';
    if (!Array.isArray(groups)) return 'visibility.groupsSoon';
    return groups.length ? null : 'visibility.noGroups';
  }
  return 'visibility.unknown';
}

// La colonne est-elle masquée pour cette personne ? `mine` : les clés des groupes de la personne, ou null quand GFS ne les dit pas (un attribut réservé à un groupe reste alors masqué).
export function hiddenFor(value, rights, mine = null) {
  if (!rights?.role || rights.role === 'admin') return false;
  if (value === 'admins') return true;
  const key = groupOf(value);
  return key ? !(Array.isArray(mine) && mine.includes(key)) : false;
}

// Les colonnes que la personne voit, dans leur ordre.
export function visibleColumns(columns, visibility, rights, mine = null) {
  const clean = cleanVisibility(visibility);
  return (columns ?? []).filter(column => !hiddenFor(clean[column?.id], rights, mine));
}
