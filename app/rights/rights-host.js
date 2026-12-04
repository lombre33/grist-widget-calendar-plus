// Les droits dans Grist (rights.js) : ce que GFS dit des agendas (`GfsLink.origins()`, consigne 008 de GFS ; correctif du kit 0009) et du propriétaire (`contexte.role.proprietaire`,
// contrats 5.2 point 8), ou, seule, la preuve du propriétaire (`ownerProof`, une promesse de true, false ou null). Redemandés à l'ouverture d'un agenda et au retour dans la page ;
// rien n'est gardé d'une session à l'autre (consigne 008, point 4). Un GFS d'avant (sans `origins`, ou qui rejette `GFS_INCONNU`), un refus, une absence de réponse : comme seule.
import { NO_RIGHTS, rightsOf, sameRights } from './rights.js';

const asBoolean = value => (typeof value === 'boolean' ? value : null);

// GfsLink : le lien du kit ; ownerProof() : seule, la preuve du propriétaire, ou null (rien n'est demandé) ; onChange(droits) : les droits de l'agenda ouvert ont changé ;
// doc : le document de la page (le retour dans la page relance la demande).
export function createRightsHost({ GfsLink, ownerProof = null, onChange = () => {}, doc = globalThis.document }) {
  let origins = null;
  let owner = null;
  let agendaId = null;
  let admins = null; // ce que la cellule `Admins` de l'agenda ouvert dit (groups.js) : relu avec l'agenda, rien n'est demandé pour lui
  let current = NO_RIGHTS;
  let asking = null;
  const hosted = () => GfsLink?.hosted === true || GfsLink?.context?.() != null;

  // `quiet` : l'hôte relit lui-même les droits (il vient d'ouvrir un agenda) ; on ne le prévient pas.
  function update(quiet = false) {
    const next = rightsOf({ origins, agendaId, owner, admins });
    if (sameRights(next, current)) return;
    current = next;
    if (!quiet) onChange(current);
  }

  async function ask() {
    if (hosted()) {
      const [answer] = await Promise.allSettled([typeof GfsLink.origins === 'function' ? GfsLink.origins() : Promise.reject(new Error('GFS_INCONNU'))]);
      origins = answer.status === 'fulfilled' ? answer.value : null;
      owner = asBoolean(GfsLink.context?.()?.role?.proprietaire);
    } else if (ownerProof) {
      owner = asBoolean(await ownerProof().catch(() => null));
    }
    update();
  }

  // Une demande à la fois ; une demande pendant la précédente la suit.
  function refresh() {
    asking = (asking ?? Promise.resolve()).then(ask, ask).finally(() => { asking = null; });
    return asking;
  }

  // Le retour dans la page (un autre onglet), ou dans le cadre de l'app (la personne revient de l'explorateur de GFS, où elle a pu partager l'agenda) : on redemande.
  doc?.addEventListener?.('visibilitychange', () => { if (doc.visibilityState === 'visible' && agendaId) refresh(); });
  doc?.defaultView?.addEventListener?.('focus', () => { if (agendaId) refresh(); });

  return {
    current: () => current,
    // Le propriétaire prouvé (true, false), ou null : « Qui administre cet agenda ? » est aux seuls propriétaires.
    owner: () => owner,
    // Les droits sur un autre agenda du document (la corbeille les montre tous, et plusieurs agendas s'affichent ensemble : app/grist/agenda-views.js) : d'après la même réponse de GFS et la même preuve, et la cellule `Admins` de cet agenda.
    forAgenda: (id, cell = null) => (id === agendaId ? current : rightsOf({ origins, agendaId: id, owner, admins: cell })),
    // L'agenda ouvert (son numéro de ligne, ou null) : un autre agenda s'ouvre, ou un agenda vient d'être créé ; ses droits se redemandent. `cell` : ce que dit sa cellule `Admins`
    // ('listed', 'hidden' ou null), relue à chaque lecture de l'agenda.
    follow(id, cell = null) {
      const next = Number.isInteger(id) && id > 0 ? id : null;
      const seen = next ? cell : null;
      if (seen !== admins) { admins = seen; if (next === agendaId) update(true); }
      if (next === agendaId) return null;
      agendaId = next;
      update(true);
      return next ? refresh() : null;
    },
    // La dernière réponse de `GfsLink.origins()` (consigne 008 : le volet range les agendas par origine), ou null.
    origins: () => origins,
    refresh,
  };
}
