// L'hôte dans Grist : le module du kit sur la table choisie. La source (grist/source.js) lit et écrit ; ici, on branche les rappels du module, l'avis de l'état (accès, colonnes,
// lignes écartées, refus d'écriture, attribut créé), la fenêtre des colonnes, le volet de gauche, les gestes sur les attributs, et la réponse à « fermer » de GFS (consignes 013 et
// 014 : rien ne part avant la fin des écritures en cours).
import { h } from '../kit/js/dom.js';
import { createAttributeHost } from './attribute-host.js';
import { createColumnsWindow } from './columns-window.js';
import { refusalReason } from './grist/entries.js';
import { answerClose } from './grist/pending.js';
import { createGristPort } from './grist/port.js';
import { createSource } from './grist/source.js';
import { attachSide } from './side/attach.js';

const VIEW_KEY = 'cal_view';
const FLASH_MS = 6000;
const SAVED_FLASH_MS = 15000;

// L'avis que la personne lit sous le calendrier, selon l'état : { key, vars, action } ou null.
export function noticeFor(state) {
  if (!state || state.status === 'loading') return null;
  if (state.status === 'access') return { key: 'status.access' };
  if (state.status === 'setup') return { key: 'status.columns', action: 'col.open' };
  if (state.status === 'error') return { key: 'status.error' };
  if (state.unreadable > 0) return { key: 'status.unreadable', vars: { n: state.unreadable } };
  if (!state.abilities?.move) return { key: 'status.formula' };
  return null;
}

// Ce que le volet de gauche montre de la source : la table lue, ses lignes et ses rubriques quand elle est prête, rien sinon (accès, colonnes à choisir, erreur).
export function sideDataOf(state, today) {
  if (state?.status !== 'ready') return { table: null, rowCount: 0, attributes: [], rows: [], labels: new Map(), today };
  return { table: state.tableId, rowCount: state.rows.length, attributes: state.attributes, rows: state.rows, labels: state.attributeLabels, today };
}

// L'avis sous le calendrier : un texte, et un bouton quand un geste règle la chose (`action` : 'col.open' pour la fenêtre des colonnes, ou { key, run }).
function createNotice(main, t, openColumns) {
  const text = h('span');
  let run = null;
  const button = h('button', { type: 'button', class: 'app-notice-action', on: { click: () => run?.() } });
  const element = h('div', { class: 'app-notice', role: 'status' }, text, button);
  element.hidden = true;
  main.append(element);
  return {
    show(shown) {
      element.hidden = !shown;
      if (!shown) return;
      const action = typeof shown.action === 'string' ? { key: shown.action, run: openColumns } : shown.action;
      text.textContent = t(shown.key, shown.vars ?? {});
      button.hidden = !action;
      run = action?.run ?? null;
      if (action) button.textContent = t(action.key);
    },
  };
}

function readView(GfsLink) {
  try { return GfsLink.storageGet(VIEW_KEY) ?? undefined; } catch (error) { return undefined; }
}

// root : le cadre de la page (#app) ; main : la place du calendrier et des avis (#main) ; slot : celle du module (#calendar).
export function startGrist({ grist, root, main, slot, I18n, GfsLink, storage, creerCalendrier }) {
  const t = (key, vars) => I18n.t(key, vars);
  let state = null;
  let flashed = null;
  let flashTimer = null;
  let setupShown = false;
  const view = readView(GfsLink);
  const notice = createNotice(main, t, () => columns.open());

  const source = createSource(createGristPort(grist), { onChange: next => { state = next; render(); } });
  // Grist garde les réglages posés par le widget en attente, avec son propre bouton « Enregistrer » sur la vue (mesuré dans Grist 1.7.19) : on le dit.
  const columns = createColumnsWindow({ I18n, source, onSaved: () => flash('col.keep', { long: true }), onError: error => flash(refusalReason(error)) });

  function flash(key, { vars, action, long = false } = {}) {
    flashed = { key, vars, action };
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => { flashed = null; render(); }, long ? SAVED_FLASH_MS : FLASH_MS);
    render();
  }
  const attributes = createAttributeHost({ I18n, source, getState: () => state, flash });

  const guarded = action => async request => {
    try {
      await action(request);
    } catch (error) {
      flash(refusalReason(error));
      throw error; // le module remet l'événement à sa place, ou rend le champ avec le titre gardé
    }
  };

  // Le volet de gauche : ses filtres passent sur les lignes avant le module ; son « … » ouvre la fenêtre des colonnes.
  const side = attachSide({ app: root, I18n, storage, goTo: day => calendar.aller(day), onFilters: () => drawCalendar(), onOpenColumns: () => columns.open(),
    actions: { addAttribute: attributes.addAttribute, removeAttribute: column => attributes.removeAttribute(column) } });
  const calendar = creerCalendrier({
    onOuvrir: id => { try { grist.setCursorPos?.({ rowId: id }); } catch (error) { /* une autre table que celle de la vue : rien à montrer */ } },
    onDeplacer: guarded(({ id, debut, fin }) => source.move(id, { debut, fin })),
    onAjouter: guarded(request => source.add(request)),
    onEtat: ({ vue, jourCourant }) => {
      try { GfsLink.storageSet(VIEW_KEY, vue); } catch (error) { /* le navigateur refuse : la vue ne sera pas retenue */ }
      side.panel.update({ view: vue, current: jourCourant });
    },
  });
  slot.append(calendar.element);

  function drawCalendar() {
    const ready = state?.status === 'ready';
    const lines = ready ? side.shown(state.lines, { rows: state.rows, columns: state.attributes }) : [];
    calendar.definir({ lignes: lines, options: { langue: I18n.language, lectureSeule: !(ready && state.abilities.move), vue: view } });
  }

  function render() {
    drawCalendar();
    side.panel.update(sideDataOf(state, side.today()));
    notice.show(flashed ?? noticeFor(state));
    if (state?.status === 'setup' && !setupShown && !columns.isOpen()) { setupShown = true; columns.open(); }
  }

  grist.ready({ requiredAccess: 'full', onEditOptions: () => columns.open() });
  GfsLink.onClose?.(() => answerClose(source.pending));
  render();
  source.start();

  return {
    menu: { openColumns: () => columns.open(), addAttribute: attributes.addAttribute },
    refresh() { render(); columns.retranslate(); side.retranslate(); attributes.window.retranslate(); },
  };
}
