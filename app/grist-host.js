// L'hôte dans Grist : le module du kit sur la table choisie. La source (grist/source.js) lit et écrit ; ici, on branche les rappels du module, l'avis de l'état (accès, colonnes,
// lignes écartées, refus d'écriture, attribut créé), la fenêtre des colonnes, le volet de gauche, les gestes sur les attributs, la coquille du lot C (barre, bulles, Annuler /
// Rétablir) et la réponse à « fermer » de GFS (consignes 013 et 014 : rien ne part avant la fin des écritures en cours).
import { createAgendaHost } from './agenda-host.js';
import { attachAgendaFiles } from './agenda-open.js';
import { createRecapWindow } from './recap/recap-window.js';
import { measuresOf } from './recap/measures.js';
import { createAttributeHost } from './attribute-host.js';
import { browserZone } from './bar/zone.js';
import { createIcsExport, saveFile } from './export/export-host.js';
import { createPpExport } from './export/fabrication.js';
import { createExportWindow } from './export/export-window.js';
import { overlayChoices } from './grist/overlay.js';
import { usableProject } from './grist/tuesday.js';
import { openOverlayMenu } from './overlay-menu.js';
import { attachFeeds, feedNotice } from './feeds/feeds-attach.js';
import { createSetupWindow } from './setup/setup-window.js';
import { createStartWindow } from './setup/start-window.js';
import { refusalReason } from './grist/entries.js';
import { answerClose } from './grist/pending.js';
import { closeAnswer, guardOpenEdits } from './grist/open-edit.js';
import { createGristPort } from './grist/port.js';
import { gristShellAdapter } from './grist/shell-adapter.js';
import { createSource } from './grist/source.js';
import { readStore, writeStore } from './side/store.js';
import { createFlash, createNotice } from './notice.js';
import { createShell } from './shell.js';
import { attachSide } from './side/attach.js';
import { pageProblem } from './ui/profile.js';
import { createMacroBanner } from './macro/banner.js';
import { createUiProfile } from './ui/apply.js';
import { createUiWindow } from './ui/window.js';
import { adminRefusal, byRoles, uiKeyOf, writeRefusal } from './rights/rights.js';
import { createOwnerProof } from './rights/owner-proof.js';
import { createAttachmentImages } from './grist/attachment-images.js';
import { createRightsHost } from './rights/rights-host.js';
import { attachDemande } from './demande/demande-host.js';
import { createAdminsHost } from './rights/admins-host.js';
import { whoText } from './provenance/provenance.js';
import { visibleColumns } from './rights/visibility.js';
import { createTrashHost } from './trash/trash-host.js';
import { createModerationHost } from './moderation/moderation-host.js';
import { markStatus, moderationOf } from './moderation/moderation-model.js';
import { expandAll, needsRecenter, repeatWindow, seriesIdOf, seriesMove } from './repeat/repeat-model.js';
import { filterColumns } from './grist/presentation.js';
import { agendaGroups, creationAgendas, perAgenda, severalShown } from './grist/agenda-views.js';
import { createShownStore, SHOWN_KEY } from './grist/shown-store.js';
import { filterLayout, layoutColumns, layoutLabels } from './grist/filter-layout.js';

const VIEW_KEY = 'cal_view';

// L'heure du moment dans le fuseau des lignes (celui de la colonne Début), en « AAAA-MM-JJTHH:mm » : ce qui finit avant est passé.
export function nowIn(zone, date = new Date()) {
  try {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date).map(p => [p.type, p.value]));
    return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
  } catch (error) {
    return date.toISOString().slice(0, 16);
  }
}

// L'avis que la personne lit sous le calendrier, selon l'état : { key, vars, action } ou null.
// `asking` : le démarrage (ou « Nouvel agenda ») est ouvert et pose déjà la question : l'avis ne la répète pas sous la fenêtre (audit de l'interface du 23/12/2026).
export function noticeFor(state, { asking = false } = {}) {
  if (!state || state.status === 'loading' || (asking && state.status === 'setup')) return null;
  if (state.status === 'access') return { key: 'status.access' };
  if (state.status === 'setup') return { key: 'status.columns', action: 'col.open' };
  if (state.status === 'agenda') return { key: state.agenda?.problem ?? 'agenda.missing' };
  if (state.status === 'error') return { key: 'status.error' };
  if (state.unreadable > 0) return { key: 'status.unreadable', vars: { n: state.unreadable } };
  const broken = (state.overlays ?? []).find(o => o.problem);
  if (broken) return { key: 'status.overlay', vars: { table: broken.tableId } };
  if (!state.abilities?.move) return { key: 'status.formula' };
  return null;
}

// Ce que le volet de gauche montre de la source : la table lue, ses lignes et ses rubriques quand elle est prête, rien sinon (accès, colonnes à choisir, erreur).
// Plusieurs agendas affichés : le plan des filtres (filter-layout.js, lot 3 : « Commun », puis une rubrique par agenda, chacune avec sa couleur, `colorOf(numéro)`).
export function sideDataOf(state, today, colorOf = () => null) {
  if (state?.status !== 'ready') return { table: null, rowCount: 0, attributes: [], rows: [], labels: new Map(), today, layout: null };
  const layout = filterLayout(state);
  if (layout) {
    return { table: state.tableId, rowCount: state.rows.length, attributes: layoutColumns(layout), rows: state.rows, labels: layoutLabels(layout), today,
      layout: { ...layout, agendas: layout.agendas.map(agenda => ({ ...agenda, color: colorOf(agenda.id) })) } };
  }
  // Les rubriques du volet : celles que la présentation choisit (`side`, dans son ordre : réglages de l'agenda ou de la vue, presentation.js), sinon toutes ; les autres restent
  // dans la fiche.
  const attributes = filterColumns(state.attributes, state.presentation ?? state.agenda?.settings);
  return { table: state.tableId, rowCount: state.rows.length, attributes, rows: state.rows, labels: state.attributeLabels, today, layout: null };
}

// L'état de la source vu par la personne : son rôle (`rights`) et, hors administration, sans les attributs que l'agenda restreint (Settings.visibility) : ni rubrique, ni fiche,
// ni champ de création. Un confort d'affichage, pas une protection : la donnée reste lisible dans Grist (les règles d'accès protègent, voir GFS-ETAT).
// Plusieurs agendas affichés (app/grist/agenda-views.js) : chaque vue d'agenda reçoit les droits de la personne sur lui (`rightsFor(numéro, cellule Admins)`) et perd, de même, les
// attributs qu'il restreint.
export function withRights(raw, rights, rightsFor = null) {
  const visibility = raw.agenda?.settings?.visibility;
  const views = raw.views ? new Map([...raw.views].map(([id, view]) => {
    const own = id === raw.scope?.id ? rights : rightsFor?.(id, view.agenda?.admins ?? null) ?? rights;
    const hidden = view.agenda?.settings?.visibility;
    return [id, { ...view, rights: own, attributes: visibleColumns(view.attributes, hidden, own), fields: visibleColumns(view.fields, hidden, own) }];
  })) : raw.views;
  return { ...raw, rights, attributes: visibleColumns(raw.attributes, visibility, rights), fields: visibleColumns(raw.fields, visibility, rights), ...(views ? { views } : {}) };
}

// Ce que le volet montre des agendas du document quand un agenda est ouvert : leurs groupes par origine (consigne 008), ceux affichés et l'agenda ouvert ; null hors agenda.
export function documentAgendasOf(state, origins) {
  if (state?.status !== 'ready' || !state.scope) return null;
  return { groups: agendaGroups(state.agendas ?? [], origins, state.scope.id), shown: state.scope.ids ?? [state.scope.id], open: state.scope.id };
}

// L'annuaire de GFS (contrats de GFS 5.4, points 16 et 17) : seulement quand GFS héberge l'app et a répondu ; la fenêtre est la sienne, l'app ne reçoit que la personne choisie.
// `list()` demande les annuaires du document (`GfsLink.directories()`) et retient leurs tables : une Référence vers l'une d'elles reçoit la ligne de la personne choisie (la fiche
// en dégrise son outil). Demandés au démarrage, puis à chaque ouverture de « Nouvel attribut » ; un refus (GFS d'avant, déclaration absente) ne laisse que le nom en texte.
export function directoryOf(GfsLink) {
  let tables = [];
  const hosted = () => GfsLink.context?.() != null;
  async function list() {
    if (!hosted() || typeof GfsLink.directories !== 'function') throw new Error('GFS absent');
    try {
      const found = await GfsLink.directories();
      tables = found.map(entry => entry.table);
      return found;
    } catch (error) {
      tables = [];
      throw error;
    }
  }
  // « Créer un annuaire » (consigne 019, `GfsLink.createDirectory()`, kit 0.47.0) : la fenêtre « Nouvel annuaire » de GFS s'ouvre par-dessus l'app ; rend { cree: true } ou
  // { cree: false, raison } (acces, existe, ecriture, annule, inconnue) ; un GFS d'avant rejette `GFS_INCONNU`. L'app n'écrit ni la table de l'annuaire ni une ligne.
  async function create() {
    if (!hosted() || typeof GfsLink.createDirectory !== 'function') throw new Error('GFS absent');
    return GfsLink.createDirectory();
  }
  if (hosted()) list().catch(() => {});
  return { hosted, choose: titre => GfsLink.choosePerson({ titre }), list, create, tables: () => tables };
}

// Les tables de lieux de GFS (consigne 017, `GfsLink.places()`) : demandées au démarrage, puis à chaque ouverture de « Nouvel attribut » ; `known()` rend la dernière réponse (le
// modèle « Réservation de salles » en pioche les salles), [] hors de GFS, d'un GFS d'avant (`GFS_INCONNU`) ou sans table de lieux.
export function placesOf(GfsLink) {
  let known = [];
  const hosted = () => GfsLink.context?.() != null;
  async function list() {
    if (!hosted() || typeof GfsLink.places !== 'function') throw new Error('GFS absent');
    try {
      known = await GfsLink.places();
      return known;
    } catch (error) {
      known = [];
      throw error;
    }
  }
  // « Créer la table des lieux » (consigne 023, `GfsLink.createPlaces()`, kit 0.49.0) : la fenêtre de GFS s'ouvre par-dessus l'app, rien n'est écrit avant son bouton ; même réponse que
  // « Créer un annuaire ». L'app n'écrit ni la table ni une ligne.
  async function create() {
    if (!hosted() || typeof GfsLink.createPlaces !== 'function') throw new Error('GFS absent');
    return GfsLink.createPlaces();
  }
  if (hosted()) list().catch(() => {});
  return { list, create, known: () => known };
}

// La couleur des tables superposées : le fond creusé et le texte gris de la charte (jetons du kit), jamais une couleur écrite ici.
export function overlayTint(element) {
  try {
    const css = getComputedStyle(element);
    const fond = css.getPropertyValue('--surface-sunken').trim();
    const texte = css.getPropertyValue('--text-muted').trim();
    return fond || texte ? { fond: fond || null, texte: texte || null } : null;
  } catch (error) {
    return null;
  }
}

function readView(GfsLink) {
  try { return GfsLink.storageGet(VIEW_KEY) ?? undefined; } catch (error) { return undefined; }
}

// root : le cadre de la page (#app) ; main : la place du calendrier et des avis (#main) ; slot : celle du module (#calendar).
// Qui répond aux Actions : l'adresse que GFS donne à l'app qui l'a déclarée (`identite`), sinon celle que Grist a écrite sur la première réponse de la personne, gardée dans son
// navigateur (`cal_me`, une clé de stockage : rien n'est écrit dans le document pour cela).
const ME_KEY = 'cal_me';
const isEmail = value => typeof value === 'string' && /^[^@\s]+@[^@\s]+$/.test(value);
// Pour « Créé par » et « Mis à la corbeille par » (app/provenance/) : `hosted()` (dans GFS, pas de formule : l'app écrit) et `who()`, la personne que GFS dit (« Nom <adresse> »
// quand GFS donne le nom, l'adresse seule sinon), ou null.
function identityOf(GfsLink, storage) {
  const person = () => { try { return GfsLink.identity?.() ?? null; } catch (error) { return null; } };
  const given = () => person()?.email ?? null;
  return { me: () => given() ?? readStore(storage, ME_KEY, isEmail, null), known: () => Boolean(given()), learn: email => { if (isEmail(email)) writeStore(storage, ME_KEY, email); },
    hosted: () => GfsLink.hosted === true || GfsLink.context?.() != null, who: () => whoText(person()) };
}

// Les cases « Agendas » de la personne (shown-store.js) : dans GFS, son stockage par personne, rangé dans le document ; hors de GFS, la visite (jamais le navigateur).
export function shownStoreOf(GfsLink) {
  if (!(GfsLink.hosted === true || GfsLink.context?.() != null)) return createShownStore();
  return createShownStore({ read: () => GfsLink.storageGet(SHOWN_KEY), write: text => { try { GfsLink.storageSet(SHOWN_KEY, text); } catch (error) { /* GFS refuse : la visite seulement */ } } });
}

export function startGrist({ grist, root, main, slot, I18n, GfsLink, storage, creerCalendrier }) {
  const t = (key, vars) => I18n.t(key, vars);
  let state = null;
  let raw = null; // l'état tel que la source le donne ; `state` y ajoute le rôle et retire les attributs restreints (app/rights/)
  let setupShown = false;
  let shownLines = [];
  // Les événements périodiques se déplient autour du jour montré (app/repeat/) ; la fenêtre se recentre quand le calendrier s'en éloigne.
  let repeatCenter = null;
  const view = readView(GfsLink);
  const notice = createNotice(main, t, () => openColumns());
  const flasher = createFlash(() => render());
  const flash = flasher.flash;

  // Le rôle de la personne dans l'agenda ouvert (app/rights/) : d'après GFS, ou seule d'après la preuve du propriétaire ; une indication, Grist seul refuse.
  const rights = createRightsHost({ GfsLink, ownerProof: createOwnerProof({ grist }), onChange: () => { if (raw) applyState(); uiWindow.refresh(); uiCardWindow.refresh(); } });
  // Les images des Pièces jointes : le logo de la fiche, les logos des valeurs (lus et envoyés, attachment-images.js).
  const images = createAttachmentImages({ grist });
  const source = createSource(createGristPort(grist, { hosted: GfsLink.hosted === true || GfsLink.context?.() != null }), { onChange: next => { raw = next; applyState(); }, identity: identityOf(GfsLink, storage),
    keepAgenda: !(GfsLink.hosted === true || GfsLink.context?.() != null), language: () => I18n.language, upload: file => images.upload(file), shown: shownStoreOf(GfsLink) });
  // Les événements qu'une autre app demande de créer (consigne 028 de GFS, `GfsLink.onDemande`) : inscrit tout de suite, avant de dessiner l'interface, car GFS démarre l'app cachée pour
  // cette seule demande et lui laisse 90 secondes pour être prête (app/demande/).
  attachDemande({ GfsLink, source, rights, I18n });
  // Grist garde les réglages posés par le widget en attente, avec son propre bouton « Enregistrer » sur la vue (mesuré dans Grist 1.7.19) : on le dit.
  // La fenêtre unique de l'agenda (retours d'Antoine du 03/12) : elle remplace « Table et colonnes ».
  const directory = directoryOf(GfsLink);
  const columns = createSetupWindow({ I18n, source, directories: () => directory.list(), createDirectory: () => directory.create(), places: () => places.list(), createPlaces: () => places.create(), images,
    onSaved: made => shell.record({ key: 'setup.saved', vars: {}, undo: made.undo, redo: made.redo, hint: source.keptInView() ? null : 'done.keepHint' }) });
  // Le démarrage d'un calendrier sur une table (retour d'Antoine du 10/12) : tant que la table et ses colonnes ne sont pas retenues, c'est lui qui s'ouvre, pas la fenêtre des attributs.
  // « Partir d'un modèle d'agenda » ouvre « Nouvel agenda » ; annulé, le démarrage revient.
  const start = createStartWindow({ I18n, source, onToggle: () => render(), onTemplate: () => { const asked = agendaFiles.window.open(); render(); return asked; },
    onSaved: (made, { table }) => shell.record({ key: 'start.saved', vars: { table }, undo: made.undo, redo: made.redo, hint: source.keptInView() ? null : 'done.keepHint' }) });
  // Seule une ligne de la table lue se sélectionne ; une ligne superposée (« Table:id ») n'est pas dans la vue de Grist.
  const select = id => { const rowId = seriesIdOf(id); if (typeof rowId !== 'number') return; try { grist.setCursorPos?.({ rowId }); } catch (error) { /* une autre table que celle de la vue : rien à montrer */ } };
  const places = placesOf(GfsLink);
  const attributes = createAttributeHost({ I18n, source, getState: () => state, flash, directories: () => directory.list(), places: () => places.list() });

  const guarded = action => async request => {
    try {
      return await action(request);
    } catch (error) {
      flash(refusalReason(error));
      throw error; // le module remet l'événement à sa place, ou rend le champ avec le titre gardé
    }
  };

  // Le volet de gauche : ses filtres passent sur les lignes avant le module ; son « … » ouvre la fenêtre des colonnes.
  const side = attachSide({ app: root, I18n, storage, goTo: day => shell.onState(calendar.aller(day)), onFilters: () => afterFilters(), onOpenColumns: () => openColumns(),
    actions: { columnsProblem: () => columnsProblem(), card: { open: () => uiCardWindow.open() }, removeAttribute: column => attributes.removeAttribute(column), removeProblem: attributes.removeProblem, agendas: null } });
  // Les agendas en lien (liens .ics relus à l'ouverture) : par-dessus, en lecture seule, au fuseau de la colonne Début.
  const linked = attachFeeds({ I18n, source, getState: () => state, record: entry => shell.record(entry), zone: () => adapter.timeZone() ?? browserZone(), today: () => side.today(),
    onChange: () => render() });
  const adapter = gristShellAdapter({ getState: () => state, source, side, select, t, today: () => side.today(), language: () => I18n.language, directory, feeds: linked.feeds,
    images, agendaColor: id => agendas.colorOf(id) });
  // Le profil d'interface : « Pour tous » est le réglage `cal_ui` de la vue, « Pour moi » reste dans le navigateur (app/ui/).
  const ui = createUiProfile({ root, storage });
  const shell = createShell({ root, I18n, storage, side, flash, redraw: () => drawCalendar(), adapter, ui, simplify: () => uiWindow.open(), mineKey: () => uiPage.mineKey() });
  // La corbeille (roue › Corbeille…) : restaurer, supprimer définitivement, vider ; chaque geste entre dans la pile Annuler / Rétablir.
  const trash = createTrashHost({ I18n, source, getState: () => state, record: entry => shell.record(entry), flash, refusal: refusalReason, tableName: () => adapter.tableName(),
    rightsFor: (id, cell) => rights.forAgenda(id, cell) });
  // « À modérer » (agenda modéré, app/moderation/) : le bouton de la barre lit l'adaptateur ; « Voir » va au jour de l'événement et ouvre sa fiche.
  // « À modérer » porte sur l'agenda ouvert, même quand d'autres sont affichés (leurs événements gardent leur statut sur l'étiquette) : jamais la décision d'un agenda pour un autre.
  const moderation = createModerationHost({ I18n, source, getState: () => state, record: entry => shell.record(entry), flash, refusal: refusalReason, show: id => showEvent(id) });
  adapter.moderation = () => moderation.bar();
  adapter.openModeration = () => moderation.window.open();
  function showEvent(id) {
    const day = String(lineOf(id)?.debut ?? '').slice(0, 10);
    if (day) shell.onState(calendar.aller(day));
    requestAnimationFrame(() => {
      const element = [...root.querySelectorAll(`#calendar [data-id="${CSS.escape(String(id))}"]`)].find(el => el.offsetParent);
      if (element) shell.openEvent(id, element);
    });
  }
  // « Simplifier l'affichage › Pour tous » : un geste de la pile Annuler / Rétablir, comme une table superposée.
  const uiPage = {
    problem: () => pageProblem(state?.status) ?? adminRefusal(state?.rights),
    refusal: refusalReason,
    // Les rôles connus : une colonne par rôle (d'après GFS) ; seule, le propriétaire règle pour tous.
    roles: () => (state?.rights?.role ? { role: state.rights.role, byRole: byRoles(state.rights), lists: { ui: source.ui('ui'), uiVisitors: source.ui('uiVisitors') } } : null),
    intro: () => (byRoles(state?.rights) ? 'ui.introRoles' : { owner: 'ui.introOwners', groups: 'ui.introAdmins' }[state?.rights?.source] ?? 'ui.intro'),
    // Où vont les choix « Pour moi » : dans GFS, dans le document (contrats 5.3) ; seule, dans le navigateur.
    mineKey: () => (GfsLink.hosted === true ? 'ui.mineGfs' : 'ui.mineBrowser'),
    async set(list) {
      const steps = await source.setUi(list);
      if (steps) shell.record({ key: 'done.ui', undo: steps.undo, redo: steps.redo, hint: source.keptInView() ? null : 'done.keepHint' });
    },
  };
  // La roue règle la page ; « Simplifier sa fiche… » du « ⋯ » d'un agenda règle les outils de sa fiche (même liste, chacun ses endroits).
  const uiWindow = createUiWindow({ I18n, profile: ui, page: uiPage });
  const uiCardWindow = createUiWindow({ I18n, profile: ui, page: uiPage, scope: 'card' });
  // « Exporter » (barre et roue) : la fenêtre des formats, sur une période ; le .ics prend les lignes que montrent les filtres, au fuseau de la colonne Début, au nom de l'agenda.
  const exportIcs = createIcsExport({ lines: () => shownLines, zone: () => adapter.timeZone() ?? browserZone(), source: () => state?.tableId ?? '', name: () => adapter.tableName() ?? '', flash,
    refusal: () => (state?.status === 'ready' ? null : 'create.notReady') });
  const exportWindow = createExportWindow({ I18n, lines: () => shownLines, shown: () => shell.shown(), today: () => side.today(), ics: exportIcs,
    pp: createPpExport({ GfsLink, table: () => state?.tableId ?? '', save: saveFile }), name: () => adapter.tableName() ?? '',
    // Le macro-événement coché seul (le bandeau) et la table de sa Référence : son programme (fabrication-plan.js).
    programme: () => ({ picked: banner.picked(), tableId: state?.tableId ?? null,
      target: state?.model?.tables?.[state?.tableId]?.columns?.find(c => c.id === banner.picked()?.colId)?.target ?? null }) });
  const lineOf = id => adapter.lineOf(id);
  // « Temps passé… » (roue) : les heures par type, ou par les attributs choisis, des lignes montrées ; rien n'est écrit.
  // « Temps passé » mesure par le type, ou par les attributs que la personne choisit (measures.js, retour d'Antoine du 04/12).
  const recapMeasures = () => (state?.status === 'ready' ? measuresOf(state, (state.model?.tables[state.tableId]?.columns ?? []).find(c => c.id === state.mapping?.color) ?? null, { yes: I18n.t('create.yes') }) : []);
  const recapWindow = createRecapWindow({ I18n, lines: () => shownLines, today: () => side.today(), measures: recapMeasures });
  side.panel.setRecap({ open: () => recapWindow.open() });
  // « Superposer une table » : cocher une table est un geste de la pile Annuler / Rétablir ; Grist garde le réglage en attente de son « Enregistrer », et l'avis le dit.
  async function toggleOverlay(tableId, on) {
    try {
      // Les tâches d'un projet de Tuesday se disent par le nom du projet (« Tâches de « Site web » ajoutées au calendrier »).
      const project = usableProject(state?.tuesday, tableId, state?.model?.tables?.[tableId]?.columns ?? []);
      const steps = await source.setOverlay(tableId, on);
      if (steps) shell.record({ key: `done.${project ? (on ? 'tuesday' : 'untuesday') : on ? 'overlay' : 'unoverlay'}`, vars: { table: project?.name || tableId }, undo: steps.undo, redo: steps.redo, hint: source.keptInView() ? null : 'done.keepHint' });
    } catch (error) {
      flash(refusalReason(error));
    }
  }
  const overlays = {
    problem: () => (state?.status === 'ready' ? null : 'menu.notReady'),
    open: (anchor, align = 'end') => openOverlayMenu({ anchor, align, t, choices: () => overlayChoices(state.model, state.tableId, source.overlays(), state.tuesday), toggle: toggleOverlay, feeds: () => linked.menu.open() }),
  };
  // Les agendas de la colonne de gauche : leur couleur, « Retirer », « Ajouter un agenda ».
  const agendas = createAgendaHost({ t, getState: () => state, source, linked, toggleOverlay, openOverlays: anchor => overlays.open(anchor, 'start'), record: entry => shell.record(entry), flash, refusal: refusalReason,
    files: { create: () => agendaFiles.window.open(), close: () => agendaFiles.close(), isOpen: () => Boolean(source.agenda()) }, documentAgendas: () => documentAgendasOf(state, rights.origins()) });
  // « Qui administre cet agenda ? » (hors de GFS) : des groupes de Grist administrent l'agenda avec les propriétaires (app/rights/groups.js).
  const admins = createAdminsHost({ I18n, source, getState: () => state, record: entry => shell.record(entry), flash, refusal: refusalReason,
    hosted: () => GfsLink.hosted === true || GfsLink.context?.() != null, owner: () => rights.owner() });
  side.panel.setAgendaActions({ ...agendas.actions, admins: admins.action,
    // Un autre agenda du document : ses réglages sont grisés d'avance pour qui ne l'administre pas (ses propres droits).
    agendaProblem: id => adminRefusal(state?.views?.get(id)?.rights ?? rights.forAgenda(id, (state?.agendas ?? []).find(agenda => agenda.id === id)?.admins ?? null)) });
  const calendar = creerCalendrier({
    onOuvrir: (id, details) => { select(id); shell.openEvent(id, details?.ancre); },
    // Une occurrence glissée déplace toute sa série du même écart (repeat-model.js).
    onDeplacer: guarded(async ({ id, debut, fin }) => { const line = lineOf(id); shell.recordMove(line, { debut, fin }, toSteps(await source.move(seriesIdOf(id), seriesMove(line, { debut, fin })))); }),
    onAjouter: guarded(async request => {
      const made = await source.add({ ...request, agenda: adapter.creationAgenda() ?? undefined });
      if (made.undo) shell.record({ key: made.createdColumn ? 'done.createAgendaNew' : 'done.create', vars: { title: request.titre.trim(), table: adapter.tableName() ?? '', column: made.createdColumn ?? '' }, ...toSteps(made) });
    }),
    onCreer: request => shell.create(request),
    onEtat: next => {
      try { GfsLink.storageSet(VIEW_KEY, next.vue); } catch (error) { /* le navigateur refuse : la vue ne sera pas retenue */ }
      side.panel.update({ view: next.vue, current: next.jourCourant });
      shell.onState(next);
      if (needsRecenter(repeatCenter, next.jourCourant)) { repeatCenter = next.jourCourant; Promise.resolve().then(drawCalendar); }
    },
  });
  // `steps` : un geste qui a aussi créé une colonne (« Créé par », app/provenance/) se défait lui-même.
  const toSteps = steps => (steps ? steps.steps ?? ({ undo: () => source.replay(steps.undo, steps.redo), redo: () => source.replay(steps.redo, steps.undo) }) : null);
  slot.append(calendar.element);
  shell.attach(calendar);
  // Le bandeau d'un macro-événement coché seul, et le saut à ses dates quand il vient d'être coché (macros.js).
  const banner = createMacroBanner({ I18n, main, onClear: colId => side.panel.unpick(colId) });
  function afterFilters() {
    const jump = banner.follow(state?.macros, side.panel.filters.picked);
    drawCalendar();
    if (jump) shell.goToMacro(jump); else shell.onState();
  }

  // L'état que l'app montre : celui de la source avec le rôle, sans les attributs qu'une restriction cache à la personne (Settings.visibility de l'agenda ; la source garde tout).
  function applyState() {
    rights.follow(raw?.scope?.id ?? null, raw?.agenda?.admins ?? null);
    source.setRights(rights.current());
    state = raw ? withRights(raw, rights.current(), (id, cell) => rights.forAgenda(id, cell)) : raw;
    render();
  }

  // Les lignes montrées : celles de la table lue passées par les filtres du volet, puis les superposées et celles des agendas en lien (recherche et « Masquer ce qui est passé » seulement :
  // les cases des rubriques portent sur la table lue) ; sans les agendas cachés, chacune de la couleur de son agenda quand elle n'a pas la sienne (gris de la charte par défaut).
  // L'étiquette d'un événement en attente : la valeur du statut elle-même (« Proposé », « Refusé »), telle que Grist la garde.
  // Plusieurs agendas affichés : chacun avec son circuit, et les rubriques qu'il a (agenda-views.js `perAgenda`) ; les événements d'un agenda qu'on lit seulement ne se glissent pas.
  const statusLabels = own => { const m = moderationOf(own); return { proposed: m?.proposed, validated: m?.validated, refused: m?.refused }; };
  const agendaLines = (own, rubrics) => {
    const lines = side.shown(expandAll(markStatus(own.lines, own.rows, moderationOf(own), statusLabels(own)), repeatWindow(repeatCenter ??= side.today())), { rows: own.rows, columns: rubrics });
    return severalShown(state) && writeRefusal(own.rights) ? lines.map(line => ({ ...line, modifiable: false })) : lines;
  };
  // Le calendrier se lit seulement quand on ne peut écrire dans aucun agenda affiché (ou, seul, dans l'agenda ouvert).
  const readOnlyPage = () => (severalShown(state) ? !creationAgendas(state).length : Boolean(writeRefusal(state?.rights)));
  function drawCalendar() {
    const ready = state?.status === 'ready';
    const lines = ready ? agendas.paint([
      ...perAgenda(state, agendaLines),
      ...side.shown([...(state.overlays ?? []).flatMap(o => o.lines), ...linked.feeds.lines()], { rows: [], columns: [] }),
    ], { hidden: side.panel.hiddenAgendas(), element: root, fallback: overlayTint(root), now: side.panel.filters.upcoming ? null : nowIn(adapter.timeZone() ?? browserZone()) }) : [];
    shownLines = lines;
    calendar.definir({ lignes: lines, options: { ...shell.options(), langue: I18n.language, lectureSeule: !(ready && state.abilities.move) || readOnlyPage(), vue: view } });
  }

  function render() {
    ui.setScope(state?.tableId ?? null);
    ui.setPage(source.ui(uiKeyOf(state?.rights)));
    linked.sync();
    banner.follow(state?.macros, side.panel.filters.picked);
    drawCalendar();
    side.panel.update({ ...sideDataOf(state, side.today(), id => agendas.colorOf(id)), agendaSource: agendas.source() });
    trash.window.refresh();
    moderation.window.refresh();
    admins.window.refresh();
    exportWindow.refresh();
    notice.show(flasher.current ?? noticeFor(state, { asking: start.isOpen() || agendaFiles.window.isOpen() }) ?? (state?.status === 'ready' ? feedNotice(linked.feeds.results()) : null));
    shell.onState();
    const opening = agendaFiles.openingView(state);
    if (opening) shell.openView(opening);
    if (state?.status === 'setup' && !setupShown && !columns.isOpen() && !start.isOpen() && !agendaFiles.busy()) { setupShown = true; start.open(); }
  }

  // « Table et colonnes » choisit la table de la vue : un agenda ouvert a les siennes (celles de Calendrier+), la fenêtre est grisée avec sa raison.
  // Dans un agenda, la fenêtre s'ouvre aussi : sa table est fixe, ses attributs s'enregistrent dans ses réglages (setup-source.js).
  const columnsProblem = () => adminRefusal(state?.rights);
  // Tant que le calendrier ne lit pas encore de table (`setup`), c'est le démarrage qui s'ouvre ; ensuite, la fenêtre des colonnes et des attributs.
  function openColumns() {
    const refused = columnsProblem();
    if (refused) flash(refused); else if (state?.status === 'setup') start.open(); else columns.open();
  }
  const agendaFiles = attachAgendaFiles({ I18n, source, record: entry => shell.record(entry), GfsLink, places: () => places.known(), onOpened: () => { columns.close(); start.close(); }, reserve: booking => shell.reserve(booking) });

  grist.ready({ requiredAccess: 'full', onEditOptions: () => openColumns() });
  GfsLink.onClose?.(() => closeAnswer(source.pending, answerClose));
  guardOpenEdits();
  render();
  agendaFiles.start().then(() => { render(); agendaFiles.reserveFirst(); }); // « Nouvel agenda » annulé sur un document sans table datée : la fenêtre des colonnes vient alors

  return {
    menu: { overlays, exportWindow, simplify: { open: () => uiWindow.open() }, trash: trash.menu, keys: { open: () => shell.openKeys() }, ui },
    barEnd: shell.barEnd,
    // Le thème a changé : la couleur des tables superposées suit.
    redraw: () => drawCalendar(),
    refresh() { source.relabel(); render(); columns.retranslate(); start.retranslate(); side.retranslate(); attributes.window.retranslate(); linked.window.retranslate(); recapWindow.retranslate(); exportWindow.retranslate(); uiWindow.retranslate(); uiCardWindow.retranslate(); agendaFiles.window.retranslate(); trash.window.retranslate(); moderation.window.retranslate(); admins.window.retranslate(); shell.refresh(); },
  };
}
