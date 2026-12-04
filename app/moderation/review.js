// « Modéré par » : l'historique des décisions du circuit de validation d'un agenda modéré (choix du porteur du 04/12, 11 h 42 ; proposition « Calendar+ : circuit de validation » :
// « qui a validé chaque étape se garde comme « Créé par » »). Une seule colonne pour toutes les étapes (le moins de colonnes possible) : une ligne par décision,
// « <statut> · <personne> », dans l'ordre. Hors de GFS, Grist la remplit lui-même, par une formule déclenchée à chaque modification de la ligne (recalcWhen 2, comme « Mis à la
// corbeille par ») ; dans GFS, où une app ne pose pas de formule, Calendar+ écrit la même chose (`nextReview`). Revenir à un statut d'avant (Annuler) retire les décisions qui le
// suivaient ; revenir à « Proposé » vide tout. Mesuré dans Grist 1.7.19 (test/grist/sonde-moderation.cjs). Pur : aucun Grist, aucun DOM.
import { WHO, parseWho, shownColumnOf } from '../provenance/provenance.js';

export const REVIEW_SEPARATOR = ' · ';
// Un texte en littéral de Python (celui de JSON en est un).
const py = text => JSON.stringify(String(text));

// La formule de la colonne : `statusColId` la colonne du statut, `proposed` sa valeur d'attente.
export function reviewFormula(statusColId, proposed) {
  return [
    `s = $${statusColId}`,
    `if not s or s == ${py(proposed)}:`,
    '  return ""',
    'lines = (value or "").splitlines()',
    'for i, line in enumerate(lines):',
    `  if line.startswith(s + ${py(REVIEW_SEPARATOR)}):`,
    '    return "\\n".join(lines[:i + 1])',
    `return "\\n".join(lines + [s + ${py(REVIEW_SEPARATOR)} + (${WHO})])`,
  ].join('\n');
}

// Ce que la formule rendrait (dans GFS, Calendar+ l'écrit) : `previous` la valeur d'avant, `status` le statut écrit, `who` la personne (« Nom <adresse> »).
export function nextReview(previous, status, who, proposed) {
  if (!status || status === proposed) return '';
  const lines = String(previous ?? '').split('\n').filter(Boolean);
  const at = lines.findIndex(line => line.startsWith(`${status}${REVIEW_SEPARATOR}`));
  if (at >= 0) return lines.slice(0, at + 1).join('\n');
  return [...lines, `${status}${REVIEW_SEPARATOR}${who ?? ''}`].join('\n');
}

// Les décisions lues : [{ status, name, email }], dans l'ordre ; une ligne illisible est laissée de côté.
export function parseReview(text) {
  return String(text ?? '').split('\n').map(line => {
    const at = line.indexOf(REVIEW_SEPARATOR);
    if (at <= 0) return null;
    const who = parseWho(line.slice(at + REVIEW_SEPARATOR.length));
    return who ? { status: line.slice(0, at), ...who } : null;
  }).filter(Boolean);
}

// Les décisions d'un événement pour la personne qui regarde (la fiche) : celles de « Modéré par », que l'administration de l'agenda seule lit (comme « Créé par »), ou [].
export function reviewsOf(state, row) {
  const column = row ? shownColumnOf(state, 'reviewed') : null;
  return column ? parseReview(row[column.id]) : [];
}
