// Les gestes sur les attributs dans Grist (lot A2) : la fenêtre « Nouvel attribut », « Annuler » juste après la création, « Retirer l'attribut ». La source écrit ; ici, on dit à la
// personne ce qui s'est passé, par l'avis sous le calendrier (`flash`).
import { createAttributeWindow } from './attribute-window.js';
import { directoryChoices } from './grist/attribute-actions.js';
import { responsesInfo } from './grist/responses.js';
import { macrosInfo } from './grist/macros.js';
import { refusalReason } from './grist/entries.js';

// La raison d'un « Annuler » refusé : la colonne a reçu des valeurs depuis (Calendrier+ ne les efface jamais), ou Grist refuse.
export const undoRefusal = error => (/attribut rempli/.test(String(error?.message ?? '')) ? 'attr.filled' : refusalReason(error));

// getState() : l'état de la source ; flash(key, { vars, action, long }) : l'avis, avec un bouton (`action` : { key, run }) et une durée longue pour ce qui se garde ;
// directories() : les annuaires que GFS dit (`GfsLink.directories()`), refusée hors de GFS.
export function createAttributeHost({ I18n, source, getState, flash, directories = async () => { throw new Error('GFS absent'); } }) {
  const context = () => ({ table: getState()?.tableId ?? '', columns: source.columnsOf(getState()?.tableId), responses: responsesInfo(source.docTables?.() ?? {}, getState()?.tableId),
    macros: macrosInfo(source.docTables?.() ?? {}) });

  async function undo(made) {
    const vars = { name: made.label, table: made.tableId };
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
    onCreate: async (template, draft) => {
      // La langue de l'app, pour les libellés d'une table que l'attribut crée (column-labels.js).
      const made = await source.addAttribute(template, { ...draft, lang: I18n.language === 'en' ? 'en' : 'fr' });
      flash(template.responses ? 'attr.createdResponses' : template.macro ? 'attr.createdMacro' : template.field ? 'attr.createdField' : 'attr.created', { vars: { name: made.label, table: made.tableId }, action: { key: 'app.cancel', run: () => undo(made) }, long: true });
    },
  });

  return {
    window: win,
    addAttribute: { open: () => win.open(), problem: () => (getState()?.status === 'ready' ? null : 'menu.notReady') },
    async removeAttribute(column) {
      try {
        await source.removeAttribute(column.id);
        flash(source.keptInView?.() ? 'attr.removedKept' : 'attr.removed', { vars: { name: column.label }, long: true });
      } catch (error) {
        flash(refusalReason(error));
      }
    },
  };
}
