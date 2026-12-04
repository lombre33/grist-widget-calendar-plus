// La modération d'un agenda (maquette « Agenda PUI » du 03/12 : « Proposer un événement » et « À modérer ») : un agenda né d'un modèle qui le prévoit (le modèle PUI) dit dans ses
// réglages quelle colonne Choix porte le statut et ses valeurs : `moderation: { column, proposed, published, refused, validated?, establishment? }`. Un événement créé depuis
// Calendrier+ y naît « Proposé » ; « À modérer » liste ceux qui attendent une décision. Qui peut décider, c'est Grist qui le dit (ses règles d'accès), jamais l'app.
// Le circuit de validation (choix du porteur du 04/12, 11 h 42 : un groupe par établissement) : avec `validated`, deux étapes. L'établissement de l'événement (l'attribut
// `establishment`) le valide (« Proposé » → `validated`), puis l'administration le publie (`validated` → « Publié ») ; chaque étape peut refuser. Sans `validated`, une étape :
// l'administration publie ou refuse. Tant que GFS ne dit pas les groupes, l'administration de l'agenda est seule à valider les deux étapes.
// Pur : aucun Grist, aucun DOM.
import { baseType } from '../grist/dates.js';

const KEYS = ['column', 'proposed', 'published', 'refused'];
const OPTIONAL = ['validated', 'establishment'];
const text = value => (typeof value === 'string' && value.trim() ? value : null);

// La modération lue dans les réglages d'un agenda (du JSON déjà lu), ou undefined : les quatre textes (et ceux du circuit quand ils y sont), ou rien.
export function parseModeration(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const out = Object.fromEntries(KEYS.map(key => [key, text(value[key])]));
  if (!KEYS.every(key => out[key])) return undefined;
  for (const key of OPTIONAL) if (text(value[key])) out[key] = text(value[key]);
  return out;
}

// La modération de l'agenda ouvert, ou null : hors agenda, sans réglage, ou quand la colonne n'est pas (ou plus) un Choix de données qui a les trois valeurs.
export function moderationOf(state) {
  const wanted = state?.status === 'ready' ? state.agenda?.settings?.moderation : null;
  if (!wanted) return null;
  const column = (state.model?.tables?.[state.tableId]?.columns ?? []).find(c => c.id === wanted.column);
  if (!column || column.isFormula || baseType(column.type) !== 'Choice') return null;
  const values = new Set((column.choices ?? []).map(c => c.value));
  if (![wanted.proposed, wanted.published, wanted.refused].every(value => values.has(value))) return null;
  // Le circuit en deux étapes demande sa valeur dans la colonne ; l'établissement, une colonne de la table. Sinon, une étape.
  const { validated, establishment, ...rest } = wanted;
  const columns = state.model.tables[state.tableId]?.columns ?? [];
  return { ...rest, ...(validated && values.has(validated) ? { validated } : {}), ...(establishment && columns.some(c => c.id === establishment) ? { establishment } : {}) };
}

// L'étape où attend un événement de ce statut : 'validate' (l'établissement), 'publish' (l'administration), ou null (décidé, ou hors modération).
export function stepOf(moderation, status) {
  if (!moderation) return null;
  if (status === moderation.proposed) return moderation.validated ? 'validate' : 'publish';
  return moderation.validated && status === moderation.validated ? 'publish' : null;
}
// Les décisions de chaque étape (des clés de `moderation`).
export const STEP_DECISIONS = Object.freeze({ validate: ['validated', 'refused'], publish: ['published', 'refused'] });
export const canDecide = (moderation, status, decision) => Boolean(STEP_DECISIONS[stepOf(moderation, status)]?.includes(decision)) && Boolean(moderation?.[decision]);

// Une ligne neuve d'un agenda modéré naît « Proposé », sauf si le geste a déjà choisi un statut. Rend l'action telle quelle sinon.
export function proposedAction(action, moderation) {
  if (!moderation || !Array.isArray(action) || action[0] !== 'AddRecord') return action;
  const values = action[3] ?? {};
  return moderation.column in values ? action : [action[0], action[1], action[2], { ...values, [moderation.column]: moderation.proposed }];
}

// Les événements à modérer : ceux qui attendent une étape, le plus proche d'abord (sans date à la fin). `lines` : celles de la source (toLines), `rows` : ses lignes de Grist.
// Chacun porte `step` (stepOf) et, dans un circuit qui le dit, `establishment` (la valeur de son établissement, en texte, ou '').
export function pendingItems(rows, lines, moderation) {
  if (!moderation) return [];
  const waiting = new Map((rows ?? []).map(row => [row.id, row]).filter(([, row]) => stepOf(moderation, row[moderation.column])));
  const unit = row => (moderation.establishment ? String(row[moderation.establishment] ?? '') : '');
  return (lines ?? []).filter(line => waiting.has(line.id))
    .map(line => ({ ...line, step: stepOf(moderation, waiting.get(line.id)[moderation.column]), ...(moderation.establishment ? { establishment: unit(waiting.get(line.id)) } : {}) }))
    .sort((a, b) => (a.debut ? 0 : 1) - (b.debut ? 0 : 1) || String(a.debut ?? '').localeCompare(String(b.debut ?? '')) || a.id - b.id);
}

// Le calendrier dit le statut d'attente sur l'étiquette de l'événement (celle de sa catégorie) : « Proposé · Atelier », « Refusé · Atelier ». Le module du kit n'a pas de classe par
// événement : c'est la donnée qui le dit, sans toucher au module. `labels` : { proposed, validated, refused } (les valeurs du statut). Les publiés ne changent pas.
export function markStatus(lines, rows, moderation, labels) {
  if (!moderation) return lines;
  const status = new Map((rows ?? []).map(row => [row.id, row[moderation.column]]));
  return lines.map(line => {
    const value = status.get(line.id);
    const label = value === moderation.proposed ? labels.proposed : value === moderation.refused ? labels.refused
      : moderation.validated && value === moderation.validated ? labels.validated ?? null : null;
    // `categorieSeule` : la catégorie sans le statut, pour ce qui compte par type (« Temps passé », recette du 04/12 : « Proposé · Atelier » comptait à part d'« Atelier »).
    return label ? { ...line, categorie: line.categorie ? `${label} · ${line.categorie}` : label, categorieSeule: line.categorie ?? '' } : line;
  });
}

// La valeur du statut après l'étape de l'établissement (une donnée, en français comme les autres valeurs du modèle PUI).
export const VALIDATED = 'Validé par l\'établissement';

// Le circuit voulu (« Circuit de validation » de « À modérer ») : `moderation` les réglages de l'agenda tels qu'ils sont, `column` la colonne du statut (model.js) ;
// `steps` 1 ou 2, `establishment` la colonne de l'établissement (gardée en une étape). Rend { moderation (les réglages à écrire), choice (le ModifyColumn qui ajoute la valeur d'étape à la colonne
// du statut, dans un lot à part, comme toute modification de colonne : règle du courtier de GFS), restore (celui qui rend ses options d'avant) }.
export function circuitChange(tableId, moderation, column, { steps, establishment = null }) {
  const { validated, establishment: was, ...base } = moderation;
  // Repasser à une étape garde l'attribut de l'établissement : revenir à deux étapes le retrouve.
  if (steps !== 2) return { moderation: { ...base, ...(was ? { establishment: was } : {}) }, choice: null, restore: null };
  const value = validated ?? VALIDATED;
  const known = (column?.choices ?? []).map(c => c.value);
  const next = { ...base, validated: value, ...(establishment ? { establishment } : {}) };
  if (known.includes(value)) return { moderation: next, choice: null, restore: null };
  const options = column?.options ?? {};
  return { moderation: next, choice: ['ModifyColumn', tableId, column.id, { widgetOptions: JSON.stringify({ ...options, choices: [...known, value] }) }],
    restore: ['ModifyColumn', tableId, column.id, { widgetOptions: JSON.stringify({ ...options, choices: known }) }] };
}
