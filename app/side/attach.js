// Brancher le volet de gauche sur un hôte (Grist ou la démonstration) : le volet, son bouton ☰, et le chemin des filtres vers les lignes données au module.
import { aujourdhui } from '../../kit/js/calendrier/noyau/dates.js';
import { filterLines } from './filters.js';
import { mountSide } from './frame.js';
import { createSidePanel } from './panel.js';

// app : le cadre de la page (#app) ; goTo(jour) : montrer ce jour dans le calendrier ; onFilters() : redessiner le calendrier avec les filtres neufs.
// actions : les gestes sur les attributs (dans Grist seulement), voir panel.js.
export function attachSide({ app, I18n, storage, goTo, onFilters, onOpenColumns = null, actions = {}, media }) {
  let side = null;
  const panel = createSidePanel({ I18n, storage, onFilters, onGoTo: day => { goTo(day); side?.afterGoTo(); }, onOpenColumns, actions });
  side = mountSide({ app, panel, I18n, storage, media });
  return {
    panel,
    side,
    // Les lignes à montrer : celles qui passent les filtres. rows : les lignes de la table (par identifiant), columns : les colonnes des rubriques.
    shown: (lines, { rows = lines, columns = [] } = {}) => filterLines(lines, rows, panel.filters, { columns, today: aujourdhui() }),
    today: () => aujourdhui(),
    retranslate() { panel.retranslate(); side.retranslate(); },
  };
}
