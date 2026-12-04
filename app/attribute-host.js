// Les gestes sur les attributs dans Grist (lot A2) : la fenêtre « Nouvel attribut », « Annuler » juste après la création, « Retirer l'attribut ». La source écrit ; ici, on dit à la
// personne ce qui s'est passé, par l'avis sous le calendrier (`flash`).
import { createAttributeWindow } from './attribute-window.js';
import { directoryChoices, placeChoices } from './grist/attribute-actions.js';
import { macrosInfo } from './grist/macros.js';
import { refusalReason } from './grist/entries.js';
import { adminRefusal } from './rights/rights.js';

// La raison d'un « Annuler » refusé : la colonne a reçu des valeurs depuis (Calendrier+ ne les efface jamais), ou Grist refuse.
export const undoRefusal = error => (/attribut rempli/.test(String(error?.message ?? '')) ? 'attr.filled' : refusalReason(error));

// getState() : l'état de la source ; flash(key, { vars, action, long }) : l'avis, avec un bouton (`action` : { key, run }) et une durée longue pour ce qui se garde ;
// directories() : les annuaires que GFS dit (`GfsLink.directories()`), refusée hors de GFS ; places() : ses tables de lieux (`GfsLink.places()`, consigne 017), de même.
const absent = async () => { throw new Error('GFS absent'); };
export function createAttributeHost({ I18n, source, getState, flash, directories = absent, places = absent }) {
  // Où va l'attribut, dit sans nom technique (recette du 04/12) : dans un agenda, les événements de tous les agendas ; sinon, la table lue par son nom.
  const where = tableId => (getState()?.agenda ? I18n.t('attr.whereAgendas') : I18n.t('attr.whereTable', { table: tableId ?? '' }));
  const context = () => ({ table: getState()?.tableId ?? '', where: where(getState()?.tableId), columns: source.columnsOf(getState()?.tableId), 
    macros: macrosInfo(source.docTables?.() ?? {}) });

  async function undo(made) {
    const vars = { name: made.label, table: where(made.tableId) };
    try {
      await source.undoAttribute(made);
      flash('attr.undone', { vars });
    } catch (error) {
      flash(undoRefusal(error), { vars, long: true });
    }
  }

  const win = createAttributeWindow({
    I18n, context,
    directories: async () => directoryChoices(await directories(), source.docTables?.() ?? {}),
    places: async () => placeChoices(await places(), source.docTables?.() ?? {}),
    onCreate: async (template, draft) => {
      // La langue de l'app, pour les libellés d'une table que l'attribut crée (column-labels.js).
      const made = await source.addAttribute(template, { ...draft, lang: I18n.language === 'en' ? 'en' : 'fr' });
      flash(template.responses ? 'attr.createdResponses' : template.macro ? 'attr.createdMacro' : template.field ? 'attr.createdField' : 'attr.created', { vars: { name: made.label, table: where(made.tableId) }, action: { key: 'app.cancel', run: () => undo(made) }, long: true });
    },
  });

  return {
    window: win,
    // Les attributs d'un agenda se règlent par son administration (app/rights/) : grisé, avec sa raison, pour les autres rôles.
    addAttribute: { open: () => win.open(), problem: () => (getState()?.status === 'ready' ? adminRefusal(getState()?.rights) : 'menu.notReady') },
    // « Retirer l'attribut » du menu « … » d'une rubrique : la même règle.
    removeProblem: () => adminRefusal(getState()?.rights),
    async removeAttribute(column) {
      const refused = adminRefusal(getState()?.rights);
      if (refused) { flash(refused); return; }
      try {
        await source.removeAttribute(column.id);
        flash(source.keptInView?.() ? 'attr.removedKept' : 'attr.removed', { vars: { name: column.label }, long: true });
      } catch (error) {
        flash(refusalReason(error));
      }
    },
  };
}
