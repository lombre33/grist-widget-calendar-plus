// La fenêtre « Nouvel agenda » (consigne 007 de GFS : « Nouveau › Agenda » dans l'explorateur) : le nom de l'agenda, son modèle (catalog.js : ses champs, son affichage, ses
// exemples si on les veut) et la phrase qui dit exactement ce qui sera créé. Rien n'est écrit avant « Créer l'agenda » (contrats de GFS 5.4 : un fichier vierge naît à son premier
// enregistrement) ; c'est l'hôte qui crée (onCreate). GFS range lui-même le nouvel agenda dans le dossier où la personne était.
import { h } from '../kit/js/dom.js';
import { ModalBase } from '../kit/js/modal-base.js';
import { AGENDAS_TABLE, EVENTS_TABLE, agendaName } from './grist/agenda-files.js';
import { templateColumnActions, templateProblem } from './grist/agenda-templates.js';
import { MACROS_TABLE } from './grist/macros.js';
import { CALENDAR_TEMPLATES, templateById } from './templates/catalog.js';

// La phrase de ce qui sera créé : les tables qui manquent encore, puis la ligne de l'agenda ; avec un modèle, les colonnes qu'il ajoute et ses exemples. `tables` : model.js.
export function agendaSummary(t, name, tables = {}, template = null, examples = false) {
  const missing = [AGENDAS_TABLE, EVENTS_TABLE].filter(id => !tables[id]);
  const shown = agendaName(name) || '…';
  const plan = template?.columns.length && !templateProblem(tables, template) ? templateColumnActions(tables, template) : null;
  if (!plan) return missing.length ? t('agenda.summaryTables', { name: shown, tables: missing.join(', ') }) : t('agenda.summaryRow', { name: shown, table: AGENDAS_TABLE });
  // Avec un modèle, la phrase courte : les tables (celle des macros comprise), les colonnes ajoutées, puis les exemples.
  const created = [...missing, ...(plan.createdMacros ? [MACROS_TABLE] : [])];
  const parts = [created.length ? t('agenda.summaryTablesShort', { name: shown, tables: created.join(', ') }) : t('agenda.summaryRowShort', { name: shown, table: AGENDAS_TABLE })];
  if (plan.createdColumns.length) parts.push(t('agenda.summaryColumns', { columns: plan.createdColumns.join(', '), table: EVENTS_TABLE }));
  const sample = examples ? template.examples() : null;
  if (sample?.events.length) parts.push(t('agenda.summaryExamples', { count: sample.events.length }));
  return parts.join(' ');
}

// Pourquoi « Avec des exemples » est grisée (une clé de texte), ou null.
export const examplesProblem = template => (template?.examples().events.length ? null : 'agenda.noExamples');

// context() : { tables, problem } (problem : la clé d'un refus qui grise « Créer l'agenda », ou null) ; onCreate({ name, template, examples }) → promesse (refusée : la fenêtre dit
// pourquoi et reste ouverte) ; refusal(erreur) → la clé de texte d'un refus.
export function createAgendaWindow({ I18n, context, onCreate, refusal }) {
  const t = (key, vars) => I18n.t(key, vars);
  const win = ModalBase.create({ id: 'app-agenda-window', titleId: 'app-agenda-title', size: 'lg', onEscape: () => close(false) });
  const { cancel, ok } = win.addButtons();
  const name = h('input', { type: 'text', id: 'agenda-name', class: 'attr-input', maxlength: '120' });
  const pick = h('select', { id: 'agenda-template', class: 'attr-input' });
  const about = h('p', { class: 'attr-note', id: 'agenda-template-about' });
  const examples = h('input', { type: 'checkbox', id: 'agenda-examples' });
  const examplesLabel = h('span');
  const summary = h('p', { class: 'attr-note attr-summary' });
  const errorLine = h('p', { class: 'attr-error', role: 'alert' });
  let busy = false;
  let settle = null;

  const say = key => { errorLine.textContent = key ? t(key) : ''; errorLine.hidden = !key; };
  let chosenId = CALENDAR_TEMPLATES[0].id;
  const template = () => templateById(chosenId);
  const withExamples = () => examples.checked && !examplesProblem(template());
  const problem = () => context().problem ?? templateProblem(context().tables, template()) ?? null;
  function refresh() {
    const chosen = template();
    about.textContent = chosen?.description[I18n.language === 'en' ? 'en' : 'fr'] ?? '';
    const noSample = examplesProblem(chosen);
    examples.setAttribute('aria-disabled', String(Boolean(noSample)));
    examples.title = noSample ? t(noSample) : '';
    summary.textContent = agendaSummary(t, name.value, context().tables, chosen, withExamples());
    const refused = problem();
    ok.setAttribute('aria-disabled', String(Boolean(refused) || busy || !agendaName(name.value)));
    ok.title = refused ? t(refused) : agendaName(name.value) ? '' : t('agenda.noName');
  }
  function fill() {
    win.title.textContent = t('agenda.title');
    cancel.textContent = t('app.cancel');
    ok.textContent = t('agenda.create');
    name.placeholder = t('agenda.namePlaceholder');
    const lang = I18n.language === 'en' ? 'en' : 'fr';
    pick.replaceChildren(...CALENDAR_TEMPLATES.map(item => h('option', { value: item.id }, item.name[lang])));
    pick.value = chosenId;
    examplesLabel.textContent = t('agenda.examples');
    win.body.replaceChildren(h('p', { class: 'attr-intro' }, t('agenda.intro')),
      h('label', { class: 'attr-row', for: 'agenda-name' }, h('span', null, t('agenda.name')), name),
      h('label', { class: 'attr-row', for: 'agenda-template' }, h('span', null, t('agenda.template')), pick), about,
      h('label', { class: 'attr-check', for: 'agenda-examples' }, examples, examplesLabel), summary, errorLine);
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
      await onCreate({ name: agendaName(name.value), template: template(), examples: withExamples() });
      close(true);
    } catch (failure) {
      say(refusal(failure));
    } finally {
      busy = false;
      refresh();
    }
  }
  name.addEventListener('input', () => { say(null); refresh(); });
  pick.addEventListener('change', () => { chosenId = pick.value; say(null); refresh(); });
  // Grisée, jamais masquée : la case ne se coche pas pour un modèle sans exemples.
  examples.addEventListener('click', event => { if (examples.getAttribute('aria-disabled') === 'true') event.preventDefault(); });
  examples.addEventListener('change', refresh);
  name.addEventListener('keydown', event => { if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); create(); } });
  cancel.addEventListener('click', () => close(false));
  ok.addEventListener('click', create);

  return {
    // Ouvre la fenêtre (`templateId` : le modèle choisi d'avance, celui que GFS demande) ; la promesse rend vrai quand l'agenda est créé, faux quand la personne annule.
    open(templateId = null) {
      settle?.(false);
      const preset = templateById(templateId);
      chosenId = preset?.id ?? CALENDAR_TEMPLATES[0].id;
      examples.checked = Boolean(preset && !examplesProblem(preset));
      name.value = preset && preset.id !== CALENDAR_TEMPLATES[0].id ? preset.name[I18n.language === 'en' ? 'en' : 'fr'] : t('agenda.defaultName');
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
