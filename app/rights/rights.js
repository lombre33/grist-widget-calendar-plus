// Les droits de la personne sur l'agenda ouvert (demande d'Antoine du 04/12/2026 : « gérer les permissions par agenda », des administrateurs qui règlent l'interface et les
// attributs ; les autres utilisent l'agenda sans ces réglages). Trois rôles, ceux de la maquette du 03/12 :
// - administration : règle les attributs (« Colonnes et attributs », « Ajouter un attribut », « Retirer l'attribut »), ce que chacun voit (« Simplifier l'affichage › Pour tous »)
//   et la modération (« Publier », « Refuser ») ;
// - contributeur : écrit dans l'agenda, sans ces réglages ;
// - visiteur : le lit seulement (tout ce qui écrit est grisé, avec sa phrase).
// D'où vient le rôle :
// - dans GFS dont le partage couvre les agendas, des trois droits de « Partager… » (lecture, écriture, administration), que dit `GfsLink.origins()` (consigne 008 de GFS) ;
// - sinon (seul, ou GFS sans partage), des propriétaires du document (réponse d'Antoine du 04/12 : « Owner du document peut faire les modifs et éditeur non ») : un propriétaire
//   prouvé administre, une personne prouvée non propriétaire contribue ;
// - et des groupes que les propriétaires ont cochés pour l'agenda (« Qui administre cet agenda ? », app/rights/groups.js) : la cellule `Admins` que Grist montre dit
//   l'administration, celle qu'il cache dit « contributeur » ;
// - rien de sûr : `role` vaut null et tout reste comme avant (rien de grisé). Une indication, jamais une décision : Grist reste seul à refuser.
// Pur : aucun Grist, aucun DOM.

export const ROLES = Object.freeze(['admin', 'contributor', 'visitor']);
const BY_RIGHT = Object.freeze({ admin: 'admin', ecriture: 'contributor', lecture: 'visitor' });
export const NO_RIGHTS = Object.freeze({ role: null, source: null });

// Le droit que GFS dit pour un agenda (`fichiers` de `origines`) : son élément, par son numéro de ligne (en texte chez GFS) et le type « agenda » ; null s'il n'y est pas.
function fileOf(origins, agendaId) {
  const files = Array.isArray(origins?.fichiers) ? origins.fichiers : [];
  return files.find(file => file && typeof file === 'object' && file.type === 'agenda' && String(file.id) === String(agendaId)) ?? null;
}

// origins : la réponse de `GfsLink.origins()` ({ partage, fichiers }), ou null ; agendaId : l'agenda ouvert (numéro de ligne), ou null hors agenda ; owner : true ou false quand
// le propriétaire est prouvé (GFS, `contexte.role.proprietaire` ; seul, la preuve de Grist), null sinon ; admins : ce que la cellule `Admins` de l'agenda dit ('listed', 'hidden'
// ou null, groups.js `adminsState`). Rend { role, source } : `source` vaut 'gfs' (les droits de « Partager… »), 'owner' (les propriétaires du document), 'groups' (les groupes
// cochés pour l'agenda) ou null.
export function rightsOf({ origins = null, agendaId = null, owner = null, admins = null } = {}) {
  if (!Number.isInteger(agendaId) || agendaId <= 0) return NO_RIGHTS;
  if (origins?.partage === true && Array.isArray(origins.fichiers)) return { role: BY_RIGHT[fileOf(origins, agendaId)?.droit] ?? null, source: 'gfs' };
  if (owner === true) return { role: 'admin', source: 'owner' };
  if (admins === 'listed') return { role: 'admin', source: 'groups' };
  if (admins === 'hidden') return { role: 'contributor', source: 'groups' };
  if (owner === false) return { role: 'contributor', source: 'owner' };
  return NO_RIGHTS;
}

// Pourquoi un réglage de l'agenda est grisé pour cette personne (une clé de texte), ou null : il n'est réservé qu'à un rôle connu qui n'est pas l'administration.
export function adminRefusal(rights) {
  if (!rights?.role || rights.role === 'admin') return null;
  if (rights.source === 'groups') return 'rights.groupsOnly';
  return rights.source === 'gfs' ? 'rights.adminOnly' : 'rights.ownerOnly';
}

// Pourquoi une écriture dans l'agenda est grisée (une clé de texte), ou null : un visiteur le lit seulement (la phrase de la consigne 008 de GFS).
export const writeRefusal = rights => (rights?.role === 'visitor' ? 'rights.readOnly' : null);

// « Simplifier l'affichage » par rôle (maquette du 03/12) : les droits de GFS distinguent qui écrit (contributeurs, et l'administration avec eux) de qui lit (visiteurs).
// Seul, Grist ne dit pas qui lit seulement : une seule colonne, « Pour tous », réglée par les propriétaires.
export const byRoles = rights => rights?.source === 'gfs' && Boolean(rights.role);

// La liste des réglages de l'agenda qui dit ce qui est masqué pour cette personne : `uiVisitors` pour un visiteur (celle des contributeurs quand l'agenda n'en a pas), `ui` sinon.
export const uiKeyOf = rights => (byRoles(rights) && rights.role === 'visitor' ? 'uiVisitors' : 'ui');

// Deux droits qui disent la même chose (pour ne redessiner que ce qui change).
export const sameRights = (a, b) => (a?.role ?? null) === (b?.role ?? null) && (a?.source ?? null) === (b?.source ?? null);
