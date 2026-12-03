// La fenêtre « Nouvel agenda » (consigne 007 de GFS : « Nouveau › Agenda » dans l'explorateur) : le nom de l'agenda et la phrase qui dit exactement ce qui sera créé. Rien n'est
// écrit avant « Créer l'agenda » (contrats de GFS 5.4 : un fichier vierge naît à son premier enregistrement) ; c'est l'hôte qui crée (onCreate). GFS range lui-même le nouvel
// agenda dans le dossier où la personne était.
import { h } from '../kit/js/dom.js';
import { ModalBase } from '../kit/js/modal-base.js';
import { AGENDAS_TABLE, EVENTS_TABLE, agendaName } from './grist/agenda-files.js';

// La phrase de ce qui sera créé : les tables qui manquent encore, puis la ligne de l'agenda. `tables` : les tables du document (model.js).
export function agendaSummary(t, name, tables = {}) {
  const missing = [AGENDAS_TABLE, EVENTS_TABLE].filter(id => !tables[id]);
  const shown = agendaName(name) || '…';
  return missing.length ? t('agenda.summaryTables', { name: shown, tables: missing.join(', ') }) : t('agenda.summaryRow', { name: shown, table: AGENDAS_TABLE });
}

// context() : { tables, problem } (problem : la clé d'un refus qui grise « Créer l'agenda », ou null) ; onCreate(nom) → promesse (refusée : la fenêtre dit pourquoi et reste ouverte) ;
// refusal(erreur) → la clé de texte d'un refus.
export function createAgendaWindow({ I18n, context, onCreate, refusal }) {
  const t = (key, vars) => I18n.t(key, vars);
  const win = ModalBase.create({ id: 'app-agenda-window', titleId: 'app-agenda-title', size: 'sm', onEscape: () => close(false) });
  const { cancel, ok } = win.addButtons();
  const name = h('input', { type: 'text', id: 'agenda-name', class: 'attr-input', maxlength: '120' });
  const summary = h('p', { class: 'attr-note attr-summary' });
  const errorLine = h('p', { class: 'attr-error', role: 'alert' });
  let busy = false;
  let settle = null;

  const say = key => { errorLine.textContent = key ? t(key) : ''; errorLine.hidden = !key; };
  const problem = () => context().problem ?? null;
  function refresh() {
    summary.textContent = agendaSummary(t, name.value, context().tables);
    const refused = problem();
    ok.setAttribute('aria-disabled', String(Boolean(refused) || busy || !agendaName(name.value)));
    ok.title = refused ? t(refused) : agendaName(name.value) ? '' : t('agenda.noName');
  }
  function fill() {
    win.title.textContent = t('agenda.title');
    cancel.textContent = t('app.cancel');
    ok.textContent = t('agenda.create');
    name.placeholder = t('agenda.namePlaceholder');
    win.body.replaceChildren(h('p', { class: 'attr-intro' }, t('agenda.intro')),
      h('label', { class: 'attr-row', for: 'agenda-name' }, h('span', null, t('agenda.name')), name), summary, errorLine);
    refresh();
  }
  function close(created) {
    win.hide();
    const done = settle;
    settle = null;
    done?.(created);
  }
  async function create() {
    if (busy) return;
    const refused = problem() ?? (agendaName(name.value) ? null : 'agenda.noName');
    if (refused) { say(refused); return; }
    busy = true;
    refresh();
    try {
      await onCreate(agendaName(name.value));
      close(true);
    } catch (failure) {
      say(refusal(failure));
    } finally {
      busy = false;
      refresh();
    }
  }
  name.addEventListener('input', () => { say(null); refresh(); });
  name.addEventListener('keydown', event => { if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); create(); } });
  cancel.addEventListener('click', () => close(false));
  ok.addEventListener('click', create);

  return {
    // Ouvre la fenêtre ; la promesse rend vrai quand l'agenda est créé, faux quand la personne annule.
    open() {
      settle?.(false);
      name.value = t('agenda.defaultName');
      say(null);
      fill();
      const answer = new Promise(resolve => { settle = resolve; });
      win.show(name);
      name.select();
      return answer;
    },
    isOpen: () => win.isOpen(),
    retranslate() { if (win.isOpen()) fill(); },
  };
}
