// « Qui administre cet agenda ? » dans l'hôte de Grist : la ligne du menu « … » de l'agenda (grisée avec sa raison dans GFS, hors d'un agenda, pour qui n'est pas propriétaire),
// la fenêtre, et chaque groupe coché ou décoché dans la pile Annuler / Rétablir. La source (admins-source.js) lit et écrit.
import { createAdminsWindow } from './admins-window.js';

// Pourquoi la ligne du menu est grisée (une clé de texte), ou null. `hosted` : dans GFS (l'administration s'y donne par « Partager… ») ; `owner` : le propriétaire prouvé
// (rights-host.js), null quand la preuve ne dit rien (la fenêtre lit alors les règles : vides, elle le dit).
export function adminsMenuProblem({ hosted = false, state = null, owner = null } = {}) {
  if (hosted) return 'admins.gfs';
  if (state?.status !== 'ready' || !Number.isInteger(state?.scope?.id)) return 'admins.noAgenda';
  return owner === false ? 'admins.ownerOnly' : null;
}

// getState() : l'état de la source ; record(geste) : la pile ; flash(clé) ; refusal(erreur) → clé ; hosted(), owner() : voir adminsMenuProblem.
export function createAdminsHost({ I18n, source, getState, record, flash, refusal, hosted = () => false, owner = () => null }) {
  const name = () => getState()?.agenda?.name ?? '';
  const window = createAdminsWindow({
    I18n, name, refusal,
    load: chosen => source.adminsInfo(chosen),
    onPose: wanted => source.setAdminRules(wanted),
    onRemove: () => source.removeAdminRules(),
    async onToggle(groups) {
      const made = await source.setAdmins(groups);
      record({ key: groups.length ? 'admins.set' : 'admins.cleared', vars: { name: name(), groups: groups.join(', ') },
        undo: () => source.replay(made.undo, made.redo), redo: () => source.replay(made.redo, made.undo) });
    },
  });
  const problem = () => adminsMenuProblem({ hosted: hosted(), state: getState(), owner: owner() });
  return {
    window,
    // Pour le menu « … » de l'agenda (agenda-lines.js).
    action: { problem, open: () => { const why = problem(); if (why) flash(why); else window.open(); } },
  };
}
