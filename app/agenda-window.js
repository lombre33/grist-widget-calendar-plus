// La fenêtre « Nouvel agenda » (consigne 007 de GFS : « Nouveau › Agenda » dans l'explorateur) : une galerie de modèles comme « Depuis un modèle » de GFS (retour d'Antoine du
// 03/12 : « s'inspirer de la vue template de GFS »), le nom de l'agenda, ses exemples si on les veut et la phrase qui dit exactement ce qui sera créé. Rien n'est écrit avant « Créer l'agenda » (contrats de GFS 5.4 : un fichier vierge naît à son premier
// enregistrement) ; c'est l'hôte qui crée (onCreate). GFS range lui-même le nouvel agenda dans le dossier où la personne était.
import { h } from '../kit/js/dom.js';
import { createFrame } from './ui/frame.js';
import { AGENDAS_TABLE, EVENTS_TABLE, agendaName } from './grist/agenda-files.js';
import { templateColumnActions, templateProblem } from './grist/agenda-templates.js';
import { MACROS_TABLE } from './grist/macros.js';
import { CALENDAR_TEMPLATES, templateById } from './templates/catalog.js';

// La phrase de ce qui sera créé : les tables qui manquent encore, puis la ligne de l'agenda ; avec un modèle, les colonnes qu'il ajoute et ses exemples. `tables` : model.js.
// lang : la langue des libellés des colonnes nommées (recette du 04/12 : la phrase listait « Themes, Audience, Organizer… »).
export function agendaSummary(t, name, tables = {}, template = null, examples = false, lang = 'fr') {
  const missing = [AGENDAS_TABLE, EVENTS_TABLE].filter(id => !tables[id]);
  const shown = agendaName(name) || '…';
  const plan = template?.columns.length && !templateProblem(tables, template) ? templateColumnActions(tables, template, { lang }) : null;
  if (!plan) return missing.length ? t('agenda.summaryTables', { name: shown, tables: missing.join(', ') }) : t('agenda.summaryRow', { name: shown, table: AGENDAS_TABLE });
  // Avec un modèle, la phrase courte : les tables (celle des macros comprise), les colonnes ajoutées, puis les exemples.
  const created = [...missing, ...(plan.createdMacros ? [MACROS_TABLE] : [])];
  const parts = [created.length ? t('agenda.summaryTablesShort', { name: shown, tables: created.join(', ') }) : t('agenda.summaryRowShort', { name: shown, table: AGENDAS_TABLE })];
  // La colonne d'aide d'une Action (hors de GFS) est technique : elle n'est pas nommée.
  const named = plan.createdColumns.filter(id => !plan.helperColumns.includes(id));
  // Chaque colonne par le libellé qu'elle aura dans Grist (celui de son AddColumn), jamais par son identifiant.
  const labelOf = id => plan.actions.find(action => action[0] === 'AddColumn' && action[2] === id)?.[3]?.label ?? id;
  if (named.length) parts.push(t('agenda.summaryColumns', { columns: named.map(labelOf).join(', '), table: EVENTS_TABLE }));
  const sample = examples ? template.examples() : null;
  if (sample?.events.length) parts.push(t('agenda.summaryExamples', { count: sample.events.length }));
  return parts.join(' ');
}

// Pourquoi « Avec des exemples » est grisée (une clé de texte), ou null.
export const examplesProblem = template => (template?.examples().events.length ? null : 'agenda.noExamples');

const lang = I18n => (I18n.language === 'en' ? 'en' : 'fr');
// La vignette d'un modèle (modeles/<id>.webp, prise dans un vrai Grist : essais-modeles.cjs) ; le vierge a un « + » au trait.
const thumb = item => (item.id === CALENDAR_TEMPLATES[0].id ? h('span', { class: 'agenda-card-thumb agenda-card-blank', 'aria-hidden': 'true' })
  : h('img', { class: 'agenda-card-thumb', src: `./modeles/${item.id}.webp`, alt: '', loading: 'lazy', width: '96', height: '128' }));

// La galerie, comme « Nouveau › Depuis un modèle » de GFS : une carte par modèle (vignette et nom), un seul choisi (un groupe de boutons radio, flèches au clavier).
function gallery({ I18n, chosen, onPick }) {
  const cards = CALENDAR_TEMPLATES.map(item => h('button', {
    type: 'button', class: 'agenda-card', role: 'radio', 'aria-checked': String(item.id === chosen), tabindex: item.id === chosen ? '0' : '-1', dataset: { template: item.id },
    on: { click: () => onPick(item.id) },
  }, thumb(item), h('span', { class: 'agenda-card-name' }, item.name[lang(I18n)])));
  const group = h('div', { class: 'agenda-gallery', role: 'radiogroup', id: 'agenda-template', 'aria-label': I18n.t('agenda.template') }, ...cards);
  group.addEventListener('keydown', event => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    // Le modèle choisi maintenant (la carte cochée), pas celui de l'ouverture.
    const at = CALENDAR_TEMPLATES.findIndex(item => item.id === group.querySelector('[aria-checked="true"]')?.dataset.template);
    const next = CALENDAR_TEMPLATES[(at + step + CALENDAR_TEMPLATES.length) % CALENDAR_TEMPLATES.length].id;
    onPick(next, { focus: true });
  });
  return group;
}

// context() : { tables, problem, resolve? } (problem : la clé d'un refus qui grise « Créer l'agenda », ou null ; resolve(modèle) : le modèle tel qu'il s'installe) ; onCreate({ name, template, examples }) → promesse (refusée : la fenêtre dit
// pourquoi et reste ouverte) ; refusal(erreur) → la clé de texte d'un refus ; detail(erreur) → le message brut à montrer dessous, ou null.
export function createAgendaWindow({ I18n, context, onCreate, refusal, detail = () => null }) {
  const t = (key, vars) => I18n.t(key, vars);
  // Un nom tapé et pas encore créé serait perdu à la fermeture : la fenêtre le demande d'abord ; fermer rend « faux » à celui qui attendait (close).
  const win = createFrame({ id: 'app-agenda-window', titleId: 'app-agenda-title', size: 'lg', closing: () => close(false), guard: { dirty: () => name.value !== defaultName(template()),
    texts: () => ({ question: t('agenda.askClose'), back: t('win.askBack'), discard: t('agenda.askDiscard'), save: t('agenda.create') }), save: () => create() } });
  const { cancel, ok } = win.addButtons();
  const name = h('input', { type: 'text', id: 'agenda-name', class: 'attr-input', maxlength: '120' });
  const heading = h('h3', { class: 'agenda-detail-title' });
  const about = h('p', { class: 'agenda-detail-about', id: 'agenda-template-about' });
  const tags = h('p', { class: 'agenda-tags' });
  const examples = h('input', { type: 'checkbox', id: 'agenda-examples' });
  const examplesLabel = h('span');
  const summary = h('p', { class: 'attr-note attr-summary' });
  const errorLine = h('p', { class: 'attr-error', role: 'alert' });
  let busy = false;
  let settle = null;
  let chosenId = CALENDAR_TEMPLATES[0].id;
  let picker = null;
  // Le modèle vient de la galerie de GFS : la personne l'a déjà choisi, la fenêtre ne repose pas la question (audit de l'interface du 23/12/2026) ; « Changer de modèle » montre la galerie.
  let settled = false;
  const change = h('button', { type: 'button', class: 'gf-btn gf-btn-sm', id: 'agenda-change', on: { click: () => { settled = false; fill(); picker.querySelector('[aria-checked="true"]')?.focus(); } } });

  const say = (key, raw = null) => {
    errorLine.replaceChildren(...(key ? [t(key)] : []), ...(key && raw ? [h('small', { class: 'agenda-error-detail' }, raw)] : []));
    errorLine.hidden = !key;
  };
  // Le modèle tel qu'il s'installera ici (`context().resolve` : la Réservation de salles sur la table des lieux de GFS, rooms.js).
  const template = () => { const chosen = templateById(chosenId); return context().resolve?.(chosen) ?? chosen; };
  const withExamples = () => examples.checked && !examplesProblem(template());
  const problem = () => context().problem ?? templateProblem(context().tables, template()) ?? null;
  const defaultName = item => (item && item.id !== CALENDAR_TEMPLATES[0].id ? item.name[lang(I18n)] : t('agenda.defaultName'));
  function refresh() {
    const chosen = template();
    heading.textContent = chosen?.name[lang(I18n)] ?? '';
    about.textContent = chosen?.description[lang(I18n)] ?? '';
    tags.replaceChildren(...(chosen?.tags ?? []).map(tag => h('span', { class: 'agenda-tag' }, tag[lang(I18n)])));
    for (const card of picker?.children ?? []) {
      const on = card.dataset.template === chosenId;
      card.setAttribute('aria-checked', String(on));
      card.tabIndex = on ? 0 : -1;
    }
    const noSample = examplesProblem(chosen);
    examples.setAttribute('aria-disabled', String(Boolean(noSample)));
    examples.title = noSample ? t(noSample) : '';
    summary.textContent = agendaSummary(t, name.value, context().tables, chosen, withExamples(), lang(I18n));
    const refused = problem();
    ok.setAttribute('aria-disabled', String(Boolean(refused) || busy || !agendaName(name.value)));
    ok.title = refused ? t(refused) : agendaName(name.value) ? '' : t('agenda.noName');
  }
  // Choisir un modèle : son nom remplace celui qu'on n'a pas changé, ses exemples sont cochés s'il en a.
  function pick(id, { focus = false } = {}) {
    if (name.value === defaultName(template())) name.value = defaultName(templateById(id));
    chosenId = id;
    examples.checked = !examplesProblem(template());
    say(null);
    refresh();
    if (focus) picker.querySelector(`[data-template="${id}"]`)?.focus();
  }
  function fill() {
    win.setTexts({ title: t('agenda.title'), sub: t(settled ? 'agenda.subSettled' : 'agenda.sub'), note: t('agenda.note'), close: t('app.cancel') });
    cancel.textContent = t('app.cancel');
    ok.textContent = t('agenda.create');
    name.placeholder = t('agenda.namePlaceholder');
    examplesLabel.textContent = t('agenda.examples');
    picker = gallery({ I18n, chosen: chosenId, onPick: pick });
    change.textContent = t('agenda.change');
    const detail = h('div', { class: 'agenda-detail' }, h('div', { class: 'agenda-detail-head' }, heading, settled ? change : null), about, tags,
      h('label', { class: 'agenda-field', for: 'agenda-name' }, h('span', null, t('agenda.name')), name),
      h('label', { class: 'agenda-check', for: 'agenda-examples' }, examples, examplesLabel), summary, errorLine);
    win.body.replaceChildren(h('div', { class: `agenda-layout${settled ? ' is-settled' : ''}` }, settled ? h('div', { class: 'agenda-settled' }, thumb(template())) : picker, detail));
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
      say(refusal(failure), detail(failure));
    } finally {
      busy = false;
      refresh();
    }
  }
  name.addEventListener('input', () => { say(null); refresh(); });
  // Grisée, jamais masquée : la case ne se coche pas pour un modèle sans exemples.
  examples.addEventListener('click', event => { if (examples.getAttribute('aria-disabled') === 'true') event.preventDefault(); });
  examples.addEventListener('change', refresh);
  name.addEventListener('keydown', event => { if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); create(); } });
  cancel.addEventListener('click', () => win.requestClose());
  ok.addEventListener('click', create);

  return {
    // Ouvre la fenêtre (`templateId` : le modèle choisi d'avance dans la galerie de GFS, montré sans la galerie) ; la promesse rend vrai quand l'agenda est créé, faux quand la personne annule.
    open(templateId = null) {
      settle?.(false);
      const preset = templateById(templateId);
      chosenId = preset?.id ?? CALENDAR_TEMPLATES[0].id;
      settled = Boolean(preset);
      examples.checked = !examplesProblem(template());
      name.value = defaultName(template());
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
