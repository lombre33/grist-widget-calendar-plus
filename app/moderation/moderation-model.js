// La modération d'un agenda (maquette « Agenda PUI » du 03/12 : « Proposer un événement » et « À modérer ») : un agenda né d'un modèle qui le prévoit (le modèle PUI) dit dans ses
// réglages quelle colonne Choix porte le statut et ses trois valeurs : `moderation: { column, proposed, published, refused }`. Un événement créé depuis Calendrier+ y naît
// « Proposé » ; « À modérer » liste les proposés, « Publier » et « Refuser » écrivent le statut. Qui peut publier, c'est Grist qui le dit (ses règles d'accès), jamais l'app.
// Pur : aucun Grist, aucun DOM.
import { baseType } from '../grist/dates.js';

const KEYS = ['column', 'proposed', 'published', 'refused'];
const text = value => (typeof value === 'string' && value.trim() ? value : null);

// La modération lue dans les réglages d'un agenda (du JSON déjà lu), ou undefined : les quatre textes, ou rien.
export function parseModeration(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const out = Object.fromEntries(KEYS.map(key => [key, text(value[key])]));
  return KEYS.every(key => out[key]) ? out : undefined;
}

// La modération de l'agenda ouvert, ou null : hors agenda, sans réglage, ou quand la colonne n'est pas (ou plus) un Choix de données qui a les trois valeurs.
export function moderationOf(state) {
  const wanted = state?.status === 'ready' ? state.agenda?.settings?.moderation : null;
  if (!wanted) return null;
  const column = (state.model?.tables?.[state.tableId]?.columns ?? []).find(c => c.id === wanted.column);
  if (!column || column.isFormula || baseType(column.type) !== 'Choice') return null;
  const values = new Set((column.choices ?? []).map(c => c.value));
  return [wanted.proposed, wanted.published, wanted.refused].every(value => values.has(value)) ? wanted : null;
}

// Une ligne neuve d'un agenda modéré naît « Proposé », sauf si le geste a déjà choisi un statut. Rend l'action telle quelle sinon.
export function proposedAction(action, moderation) {
  if (!moderation || !Array.isArray(action) || action[0] !== 'AddRecord') return action;
  const values = action[3] ?? {};
  return moderation.column in values ? action : [action[0], action[1], action[2], { ...values, [moderation.column]: moderation.proposed }];
}

// Les événements à modérer : les lignes au statut « Proposé », la plus proche d'abord (sans date à la fin). `lines` : celles de la source (toLines), `rows` : ses lignes de Grist.
export function pendingItems(rows, lines, moderation) {
  if (!moderation) return [];
  const proposed = new Set((rows ?? []).filter(row => row[moderation.column] === moderation.proposed).map(row => row.id));
  return (lines ?? []).filter(line => proposed.has(line.id))
    .sort((a, b) => (a.debut ? 0 : 1) - (b.debut ? 0 : 1) || String(a.debut ?? '').localeCompare(String(b.debut ?? '')) || a.id - b.id);
}

// Le calendrier dit le statut d'attente sur l'étiquette de l'événement (celle de sa catégorie) : « Proposé · Atelier », « Refusé · Atelier ». Le module du kit n'a pas de classe par
// événement : c'est la donnée qui le dit, sans toucher au module. `labels` : { proposed, refused } dans la langue de l'app. Les publiés ne changent pas.
export function markStatus(lines, rows, moderation, labels) {
  if (!moderation) return lines;
  const status = new Map((rows ?? []).map(row => [row.id, row[moderation.column]]));
  return lines.map(line => {
    const value = status.get(line.id);
    const label = value === moderation.proposed ? labels.proposed : value === moderation.refused ? labels.refused : null;
    // `categorieSeule` : la catégorie sans le statut, pour ce qui compte par type (« Temps passé », recette du 04/12 : « Proposé · Atelier » comptait à part d'« Atelier »).
    return label ? { ...line, categorie: line.categorie ? `${label} · ${line.categorie}` : label, categorieSeule: line.categorie ?? '' } : line;
  });
}
