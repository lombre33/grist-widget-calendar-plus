// L'hôte hors de Grist : le module sur des lignes de démonstration, qui bougent en mémoire seulement. Rien n'est écrit nulle part, et le bandeau le dit.
// Le volet de gauche y marche comme dans Grist, sur une colonne « Catégorie » de démonstration ; la coquille du lot C aussi (barre, bulles, Annuler / Rétablir), en mémoire.
import { h } from '../kit/js/dom.js';
import { eventDetails } from './bubble/details.js';
import { creationFields } from './grist/create-cells.js';
import { withTask } from './grist/checklist.js';
import { DEMO_ATTRIBUTES, DEMO_DESCRIPTION, DEMO_MACRO_COLUMN, demoColor, demoLine, demoMacros, demoRows } from './demo-rows.js';
import { createMacroBanner } from './macro/banner.js';
import { createFlash, createNotice } from './notice.js';
import { browserZone } from './bar/zone.js';
import { createIcsExport } from './export/export-host.js';
import { createExportWindow } from './export/export-window.js';
import { createRecapWindow } from './recap/recap-window.js';
import { createShell } from './shell.js';
import { attachSide } from './side/attach.js';
import { vividLines } from './side/vivid.js';
import { themeColors } from './agenda-host.js';
import { createUiProfile } from './ui/apply.js';
import { createUiWindow } from './ui/window.js';

// Les lignes de démonstration et leurs gestes, en mémoire : chaque geste rend de quoi se défaire et se refaire.
export function createDemoRows(initial = demoRows()) {
  let rows = initial;
  let nextId = Math.max(0, ...rows.map(row => row.id)) + 1;
  const put = row => { rows = [...rows.filter(r => r.id !== row.id), row]; };
  const drop = id => { rows = rows.filter(r => r.id !== id); };
  return {
    get rows() { return rows; },
    find: id => rows.find(row => row.id === id) ?? null,
    move(id, { debut, fin }) {
      const before = rows.find(row => row.id === id);
      if (!before) throw new Error('ligne introuvable');
      const after = { ...before, debut, fin };
      put(after);
      return { undo: async () => put(before), redo: async () => put(after) };
    },
    // Une tâche de la description cochée : rien quand elle est déjà dans cet état.
    toggleTask(id, { line, done }) {
      const before = rows.find(row => row.id === id);
      if (!before) throw new Error('ligne introuvable');
      const text = withTask(before.description ?? '', line, done);
      if (text === undefined) return null;
      const after = { ...before, description: text };
      put(after);
      return { undo: async () => put(before), redo: async () => put(after) };
    },
    create({ titre, debut, fin, values = {} }) {
      const name = String(titre ?? '').trim();
      if (!name) throw new Error('écriture refusée : titre vide');
      const row = { id: nextId++, titre: name, debut, fin: fin && fin !== debut ? fin : undefined };
      if (values.Categorie) Object.assign(row, { Categorie: values.Categorie, couleur: demoColor(values.Categorie) });
      put(row);
      return { id: row.id, undo: async () => drop(row.id), redo: async () => put(row) };
    },
  };
}

export function startDemo({ root, main, slot, I18n, storage, creerCalendrier }) {
  const t = (key, vars) => I18n.t(key, vars);
  const demo = createDemoRows();
  let calendar = null;
  const notice = createNotice(main, t);
  const flasher = createFlash(() => showNotice());
  const banner = h('div', { class: 'demo-banner', role: 'status' }, t('app.demo'));
  const side = attachSide({ app: root, I18n, storage, goTo: day => shell.onState(calendar.aller(day)), onFilters: () => afterFilters() });
  // Le volet a aussi la rubrique « Temps fort » (un macro-événement) ; la fiche garde la seule Catégorie.
  const sideColumns = [...DEMO_ATTRIBUTES, DEMO_MACRO_COLUMN];
  const macros = demoMacros();
  const labels = new Map([[DEMO_MACRO_COLUMN.id, new Map(macros[0].items.map(item => [item.id, item.name]))]]);
  const shownLines = () => side.shown(demo.rows, { columns: sideColumns }).map(demoLine);
  const draw = () => calendar.definir({ lignes: vividLines(shownLines(), themeColors(root)), options: { ...shell.options(), langue: I18n.language } });
  // Le fichier .ics de « Exporter » marche aussi sur la démonstration : un vrai fichier, de ses lignes en mémoire.
  const exportIcs = createIcsExport({ lines: shownLines, zone: browserZone, source: () => t('app.demoTable'), flash: flasher.flash });
  const recapWindow = createRecapWindow({ I18n, lines: shownLines, today: () => side.today() });
  side.panel.setRecap({ open: () => recapWindow.open() });
  // « Exporter » marche aussi sur la démonstration ; `shell` n'existe qu'un peu plus bas, d'où la flèche.
  const exportWindow = createExportWindow({ I18n, lines: shownLines, shown: () => shell.shown(), today: () => side.today(), ics: exportIcs });
  const refresh = () => {
    draw();
    side.panel.update({ table: t('app.demoTable'), rowCount: demo.rows.length, attributes: sideColumns, rows: demo.rows, labels, today: side.today() });
    shell.onState();
  };
  // Chaque retour (Annuler, Rétablir) redessine aussi.
  const steps = made => ({ undo: async () => { await made.undo(); refresh(); }, redo: async () => { await made.redo(); refresh(); } });
  // Le profil d'interface : « Pour tous » en mémoire (rien n'est enregistré), « Pour moi » dans le navigateur, comme dans Grist.
  const ui = createUiProfile({ root, storage });
  const shell = createShell({
    root, I18n, storage, side, flash: flasher.flash, redraw: () => draw(), ui, simplify: () => uiWindow.open(),
    adapter: {
      demo: true,
      readOnly: () => null,
      tableName: () => t('app.demoTable'),
      lineOf: id => demo.find(id),
      detailsOf: id => eventDetails({ table: t('app.demoTable'), row: demo.find(id), attributes: DEMO_ATTRIBUTES, colorColumn: DEMO_ATTRIBUTES[0], descriptionColumn: DEMO_DESCRIPTION,
        words: { yes: t('side.yes'), no: t('side.no') } }),
      // Les tâches et « Reporter » marchent en mémoire, comme les autres gestes de la démonstration.
      taskRefusal: () => null,
      toggleTask: async (id, task) => { const made = demo.toggleTask(id, task); refresh(); return made ? steps(made) : null; },
      moveRefusal: () => null,
      move: async (id, dates) => { const made = demo.move(id, dates); refresh(); return steps(made); },
      creationInfo: () => ({ table: t('app.demoTable'), agenda: t('app.demoTable'), timed: true, withEnd: true, fields: creationFields({ colorColumn: DEMO_ATTRIBUTES[0] }), person: 'person.notGfs', demo: true }),
      // L'annuaire est celui de Grist Factory Suite : la démonstration (jamais hébergée par GFS) le montre grisé, avec sa raison.
      personRefusal: () => 'person.notGfs',
      create: async demand => { const made = demo.create(demand); refresh(); return { id: made.id, ...steps(made) }; },
      refusal: () => 'refusal.other',
      query: () => side.panel.query,
      setQuery: text => side.panel.setQuery(text),
      today: () => side.today(),
    },
  });
  calendar = creerCalendrier({
    onOuvrir: (id, details) => shell.openEvent(id, details?.ancre),
    onDeplacer: async ({ id, debut, fin }) => { const line = demo.find(id); const made = demo.move(id, { debut, fin }); refresh(); shell.recordMove(line, { debut, fin }, steps(made)); },
    onAjouter: async ({ debut, titre }) => { const made = demo.create({ titre, debut }); refresh(); shell.record({ key: 'done.create', vars: { title: titre.trim(), table: t('app.demoTable') }, ...steps(made) }); },
    onCreer: request => shell.create(request),
    onEtat: next => { side.panel.update({ view: next.vue, current: next.jourCourant }); shell.onState(next); },
  });
  const uiWindow = createUiWindow({ I18n, profile: ui, page: {
    problem: () => null,
    refusal: () => 'refusal.other',
    async set(list) {
      const before = ui.page();
      const put = hidden => async () => ui.setPage(hidden);
      await put(list)();
      shell.record({ key: 'done.ui', undo: put(before), redo: put(list) });
    },
  } });
  slot.append(calendar.element);
  shell.attach(calendar);
  const macroBanner = createMacroBanner({ I18n, main, onClear: colId => side.panel.unpick(colId) });
  function afterFilters() {
    const jump = macroBanner.follow(macros, side.panel.filters.picked);
    draw();
    if (jump) shell.goToMacro(jump); else shell.onState();
  }
  refresh();
  main.append(banner);
  // Un avis passager (un geste fait, Annuler) prend la place du bandeau le temps de sa lecture.
  function showNotice() {
    notice.show(flasher.current);
    banner.hidden = Boolean(flasher.current);
  }
  return {
    menu: { exportWindow, simplify: { open: () => uiWindow.open() }, keys: { open: () => shell.openKeys() }, ui },
    barEnd: shell.barEnd,
    redraw: () => draw(),
    refresh() { refresh(); recapWindow.retranslate(); exportWindow.retranslate(); uiWindow.retranslate(); side.retranslate(); banner.textContent = t('app.demo'); showNotice(); shell.refresh(); },
  };
}
