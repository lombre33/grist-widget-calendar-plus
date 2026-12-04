// « Qui administre cet agenda ? » dans Grist (app/rights/groups.js) : lire les règles d'accès, les tables d'appariement et la cellule `Admins` de l'agenda ouvert ; poser et retirer
// les règles de Calendrier+ (un lot chacun : Grist recharge alors la page de chaque personne, mesuré dans Grist 1.7.19 : ces deux gestes n'entrent pas dans la pile Annuler /
// Rétablir, l'un défait l'autre) ; cocher ou décocher un groupe, une donnée de l'agenda, qui rend { undo, redo } comme les autres gestes. Ici, aucun DOM.
import { columnOf, rowsOf } from '../grist/model.js';
import { AGENDAS_TABLE, agendaRow } from '../grist/agenda-files.js';
import { ADMINS, adminsAction, adminsChoicesAction, adminsColumnAction, adminsView, poseProblem, removeProblem, removeRulesActions, rulesActions,
  userAttributesOf } from './groups.js';

const refused = reason => new Error(`écriture refusée : ${reason}`);
const ACL_RULES = '_grist_ACLRules';
const ACL_RESOURCES = '_grist_ACLResources';

// lang() : 'fr' ou 'en' (l'intitulé de la colonne née ici).
export function adminsGestures({ state, port, pending, reload, lang = () => 'en' }) {
  // Une table que Grist refuse (les règles, pour qui n'est pas propriétaire : il les rend vides) se lit vide.
  const read = async tableId => { try { return rowsOf(await port.fetchTable(tableId)); } catch (error) { return []; } };
  const agendaId = () => (Number.isInteger(state.scope?.id) ? state.scope.id : null);

  // Ce que la fenêtre montre (groups.js `adminsView`), avec `agendaId` et les lignes des règles (leur rang pour en poser d'autres après).
  async function adminsInfo(chosen = null) {
    const [ruleRows, resourceRows, agendas] = await Promise.all([read(ACL_RULES), read(ACL_RESOURCES), read(AGENDAS_TABLE)]);
    const tables = [...new Set(userAttributesOf(ruleRows).map(a => a.tableId))];
    const rowsByTable = Object.fromEntries(await Promise.all(tables.map(async tableId => [tableId, await read(tableId)])));
    const row = agendaRow(agendas, agendaId());
    return { ...adminsView({ ruleRows, resourceRows, model: state.model, rowsByTable, row, chosen }), agendaId: agendaId(), ruleRows };
  }

  async function ready(chosen = null) {
    if (!agendaId()) throw refused('admins.noAgenda');
    return adminsInfo(chosen);
  }

  return {
    adminsInfo,
    // « Poser les règles » : la colonne `Admins` (ou ses choix), les groupes cochés de l'agenda ouvert et les règles, en un lot. Grist recharge la page : la promesse ne revient
    // que s'il ne l'a pas fait.
    async setAdminRules({ key, groups }) {
      const view = await ready(key);
      const problem = poseProblem(view, groups);
      if (problem) throw refused(problem);
      const column = columnOf(state.model, AGENDAS_TABLE, ADMINS);
      const values = [...new Set([...view.source.values, ...groups])];
      const shape = column ? adminsChoicesAction(column, values) : adminsColumnAction(values, lang());
      await pending.track(port.apply([...(shape ? [shape] : []), adminsAction(view.agendaId, groups), ...rulesActions(view.source, view.ruleRows)]));
      await reload();
    },
    // « Retirer les règles » : les règles de Calendrier+, leurs ressources et la colonne `Admins` (avec les groupes de chaque agenda), en un lot.
    async removeAdminRules() {
      const view = await ready();
      const problem = removeProblem(view);
      if (problem) throw refused(problem);
      await pending.track(port.apply(removeRulesActions(view.rules, Boolean(columnOf(state.model, AGENDAS_TABLE, ADMINS)))));
      await reload();
    },
    // Cocher ou décocher un groupe, les règles posées : la cellule de l'agenda ouvert (et les choix de la colonne quand un groupe y manque). Rend { undo, redo }, que l'hôte
    // rejoue par `source.replay`.
    async setAdmins(groups) {
      const view = await ready();
      if (!view.readable) throw refused('admins.ownerOnly');
      const column = columnOf(state.model, AGENDAS_TABLE, ADMINS);
      if (!view.posed || !column) throw refused('admins.notPosed');
      const choices = adminsChoicesAction(column, groups);
      const put = adminsAction(view.agendaId, groups);
      await pending.track(port.apply([...(choices ? [choices] : []), put]));
      await reload();
      return { undo: adminsAction(view.agendaId, view.groups), redo: put };
    },
  };
}
