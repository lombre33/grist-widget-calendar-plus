// Les modèles de calendrier (demande d'Antoine du 03/12 ; choix « colonne Settings de l'agenda ») : le catalogue, ce qu'un modèle écrit dans Grist (ses colonnes partagées, ses
// réglages, ses exemples), Annuler et Rétablir, et le palier 2 (chaque agenda montre ses champs, son profil et sa vue). Les écritures sont mesurées dans un vrai Grist par
// test/grist/essais-modeles.cjs ; ici, la forme des actions et ce que la source en fait.
import test from 'node:test';
import assert from 'node:assert/strict';
import { AGENDAS_TABLE, EVENTS_TABLE, agendaOpening, eventBaseColumns, newAgendaActions } from '../app/grist/agenda-files.js';
import { exampleEventsAction, exampleMacrosAction, parseSettings, settingsText, templateColumnActions, templateDisplayActions, templateProblem, templateSettings } from '../app/grist/agenda-templates.js';
import { CALENDAR_TEMPLATES, BLANK, templateById } from '../app/templates/catalog.js';
import { PUI_EVENTS, PUI_MACROS } from '../app/templates/pui-data.js';
import { ELEMENTS, EVENTS_PROFILE, cleanHidden } from '../app/ui/profile.js';
import { MACROS_TABLE } from '../app/grist/macros.js';
import { FR_LABELS } from '../app/grist/column-labels.js';
import { agendaSummary, examplesProblem } from '../app/agenda-window.js';
import { knownOpening, openingView } from '../app/agenda-open.js';
import { createSource } from '../app/grist/source.js';
import { refusalReason } from '../app/grist/entries.js';
import { TEXTS } from '../app/texts.js';

const col = (id, type, extra = {}) => ({ id, label: id, type, isFormula: false, choices: [], widget: null, ...extra });
const PUI = templateById('evenements-innovation');
const BASE = eventBaseColumns().map(c => c.id);
const KEYS = new Set(ELEMENTS.map(e => e.key));
const SKIP = new Set(['day', 'from', 'to', 'endDay', 'macro']);

test('le catalogue : des identifiants uniques, nom et description en français et en anglais, le vierge d\'abord, le modèle de la maquette ensuite, neuf modèles en tout', () => {
  assert.equal(CALENDAR_TEMPLATES[0], BLANK);
  assert.equal(CALENDAR_TEMPLATES[1], PUI);
  assert.equal(CALENDAR_TEMPLATES.length, 10);
  assert.equal(new Set(CALENDAR_TEMPLATES.map(t => t.id)).size, CALENDAR_TEMPLATES.length);
  for (const t of CALENDAR_TEMPLATES) {
    assert.match(t.id, /^[a-z0-9-]+$/, t.id);
    for (const part of [t.name, t.description]) assert.ok(part.fr && part.en, t.id);
    for (const tag of t.tags) assert.ok(tag.fr && tag.en, t.id);
  }
  assert.equal(templateById('rien'), null);
  assert.equal(templateById('conges-absences').name.fr, 'Congés et absences');
});

test('chaque modèle : des colonnes valables, ses champs parmi ses colonnes ou celles de Calendrier_Events, un profil de clés connues qui laisse une vue, une vue d\'ouverture qui n\'est pas masquée', () => {
  for (const t of CALENDAR_TEMPLATES.filter(t => t.settings)) {
    const ids = t.columns.map(c => c.id);
    assert.equal(new Set(ids).size, ids.length, `${t.id} : pas de doublon`);
    for (const c of t.columns) {
      assert.match(c.id, /^[A-Z][A-Za-z]+$/, `${t.id} : ${c.id} (noms anglais, sans espace)`);
      assert.match(c.type, /^(Text|Numeric|Bool|Choice|ChoiceList|Ref:Calendrier_Macros)$/, `${t.id} : ${c.id}`);
      if (/^Choice/.test(c.type)) assert.ok(c.choices.length && c.choices.every(ch => typeof ch.value === 'string' && ch.value), `${t.id} : ${c.id} a ses choix`);
    }
    for (const field of t.settings.fields) assert.ok(ids.includes(field) || BASE.includes(field), `${t.id} : champ ${field}`);
    assert.ok(t.settings.ui.every(key => KEYS.has(key)), `${t.id} : profil`);
    assert.deepEqual(cleanHidden(t.settings.ui), [...t.settings.ui].sort((a, b) => [...KEYS].indexOf(a) - [...KEYS].indexOf(b)), `${t.id} : jamais toutes les vues`);
    assert.ok(!t.settings.ui.includes(`view-${t.settings.view}`), `${t.id} : la vue d'ouverture se voit`);
    for (const id of t.settings.side ?? []) assert.ok(t.settings.fields.includes(id), `${t.id} : rubrique ${id} parmi ses champs`);
  }
  assert.deepEqual(PUI.settings.ui, EVENTS_PROFILE.filter(key => key !== 'recap'), 'le modèle de la maquette : le profil « agenda d\'événements », récap montré comme dans la maquette');
  assert.deepEqual([PUI.settings.view, PUI.settings.mode, PUI.settings.side], ['semaine', 'evenements', ['Macro', 'Category', 'Organizer', 'Audience']], 'la Semaine en cartes et les quatre rubriques de la maquette');
});

test('une colonne partagée par deux modèles a la même sorte partout (Calendrier_Events est commune) ; un statut propre à un cas porte un nom à lui', () => {
  const kinds = new Map();
  for (const t of CALENDAR_TEMPLATES) for (const c of t.columns) {
    if (kinds.has(c.id)) assert.equal(kinds.get(c.id), c.type, `${c.id} (${t.id})`);
    kinds.set(c.id, c.type);
    const base = eventBaseColumns().find(b => b.id === c.id);
    if (base) assert.equal(base.type, c.type, `${c.id} : la sorte de la colonne de base`);
  }
  const statuses = ['Status', 'Approval', 'Booking', 'Stage', 'Editorial'].map(id => CALENDAR_TEMPLATES.filter(t => t.columns.some(c => c.id === id)).length);
  assert.deepEqual(statuses, [1, 1, 1, 1, 1]);
});

test('les exemples : des jours et des heures lisibles, une fin après le début, des valeurs qui sont des choix de la colonne, des colonnes qui existent, aucun prénom', () => {
  for (const t of CALENDAR_TEMPLATES) {
    const { events, macros } = t.examples();
    const answers = (t.actions ?? []).flatMap(a => a.choices.map(c => ({ id: `${a.id}_${c.id}`, type: 'Text', answers: true })));
    const columns = new Map([...eventBaseColumns(), ...t.columns, ...answers].map(c => [c.id, c]));
    for (const e of events) {
      assert.ok(Number.isInteger(e.day) && /^\d\d:\d\d$/.test(e.from) && /^\d\d:\d\d$/.test(e.to), `${t.id} : ${e.Title}`);
      assert.ok((e.endDay ?? e.day) > e.day || e.to > e.from, `${t.id} : ${e.Title} finit après son début`);
      assert.ok(e.Title, t.id);
      for (const [key, value] of Object.entries(e).filter(([k]) => !SKIP.has(k))) {
        const column = columns.get(key);
        assert.ok(column, `${t.id} : ${key}`);
        const allowed = column.choices?.map(c => c.value) ?? [];
        if (column.type === 'Choice' && allowed.length) assert.ok(allowed.includes(value), `${t.id} : ${key} = ${value}`);
        if (column.type === 'ChoiceList') assert.ok(value.every(v => allowed.includes(v)), `${t.id} : ${key} = ${value}`);
        if (column.answers) assert.ok(value.split('\n').every(v => /^[a-z-]+@exemple\.fr$/.test(v)), `${t.id} : ${key} = des adresses de services, jamais une personne`);
      }
      if (e.macro) assert.ok(macros.some(m => m.key === e.macro), `${t.id} : macro ${e.macro}`);
      if (/Person/.test(Object.keys(e).join())) assert.match(e.Person, /^(Agent|Service|Format|Organisme)/, 'des rôles, jamais des prénoms');
    }
  }
  assert.equal(PUI_EVENTS.length, 47);
  // Retour du porteur du 03/12 : « pour les autres templates, la donnée est vide ? » (4 à 6 exemples) : chaque vue doit avoir de quoi se lire.
  for (const t of CALENDAR_TEMPLATES.filter(x => x.settings)) assert.ok(t.examples().events.length >= 15, `${t.id} : ${t.examples().events.length} exemples`);
  for (const t of CALENDAR_TEMPLATES.filter(x => x.settings)) assert.ok(t.examples().events.some(e => e.day >= 0 && e.day <= 4), `${t.id} : la semaine en cours a des exemples`);
  assert.deepEqual(PUI_MACROS.map(m => m.key), ['sdi', 'fis']);
  assert.ok(PUI_EVENTS.filter(e => e.macro === 'sdi').length >= 5, 'la Semaine de l\'innovation regroupe des événements');
});

test('les réglages d\'un agenda (sa cellule Settings) : du JSON, les seules clés qui ont un sens ; vide ou illisible donne null', () => {
  assert.deepEqual(parseSettings('{"fields":["Category","Category",3],"ui":["mode"],"view":"mois","template":"x","autre":1}'), { fields: ['Category'], ui: ['mode'], view: 'mois', template: 'x' });
  assert.deepEqual(parseSettings({ view: 'gantt', ui: [] }), { ui: [], view: 'gantt' }, 'un profil vide : tout se voit');
  assert.deepEqual(parseSettings({ side: ['Macro', 'Macro', ''], mode: 'evenements' }), { side: ['Macro'], mode: 'evenements' });
  assert.equal(parseSettings({ mode: 'cartes' }), null, 'un affichage inconnu ne compte pas');
  for (const raw of ['', '  ', 'pas du json', '[1]', null, 3, '{"view":"siècle"}']) assert.equal(parseSettings(raw), null, String(raw));
  assert.equal(settingsText(null), '');
  assert.deepEqual(JSON.parse(settingsText(templateSettings(PUI))), { fields: PUI.settings.fields, side: PUI.settings.side, ui: PUI.settings.ui, view: 'semaine', mode: 'evenements', template: 'evenements-innovation',
    moderation: { column: 'Status', proposed: 'Proposé', published: 'Publié', refused: 'Refusé', validated: 'Validé par l\'établissement', establishment: 'Organizer' } });
  assert.equal(parseSettings({ moderation: { column: 'Status', proposed: 'P' } }), null, 'une modération incomplète ne compte pas');
  assert.equal(parseSettings({ moderation: ['Status'] }), null);
  assert.equal(templateSettings(BLANK), null);
});

test('un modèle sur un document neuf : la table des macros seule d\'abord, les colonnes qui manquent, les choix de Category dans le AddTable ; rien pour le vierge', () => {
  const plan = templateColumnActions({}, PUI);
  assert.equal(plan.createdMacros, true);
  assert.deepEqual(plan.tableActions.map(a => [a[0], a[1]]), [['AddTable', MACROS_TABLE]]);
  assert.deepEqual(plan.createdColumns, ['Themes', 'Audience', 'Organizer', 'Partners', 'Macro', 'Status', 'Registration', 'Seats', 'Participation_Going', 'Participation_Maybe', 'Participation_By']);
  assert.deepEqual(plan.helperColumns, ['Participation_By']);
  assert.deepEqual(plan.choiceActions, [], 'Category naît avec Calendrier_Events : ses choix vont dans son AddTable');
  assert.deepEqual(JSON.parse(plan.baseOptions.Category).choices, ['Atelier', 'Conférence', 'Table ronde', 'Visite', 'Webinaire', 'Salon', 'Afterwork']);
  assert.deepEqual(JSON.parse(plan.baseOptions.Category).choiceOptions.Atelier, { fillColor: '#E3ECFD', textColor: '#2A5BD7' });
  const fresh = newAgendaActions({}, { name: 'PUI', eventOptions: plan.baseOptions });
  assert.equal(fresh.actions[1][2].find(c => c.id === 'Category').widgetOptions, plan.baseOptions.Category);
  assert.equal(plan.actions.find(a => a[2] === 'Macro')[3].visibleCol, undefined, 'la table n\'existe pas encore : pas de numéro à viser');
  const registration = plan.actions.find(a => a[2] === 'Registration');
  assert.deepEqual(registration, ['AddColumn', EVENTS_TABLE, 'Registration', { type: 'Text', label: 'Registration', isFormula: false, widgetOptions: '{"widget":"HyperLink"}' }]);
  assert.deepEqual(plan.actions.filter(a => JSON.stringify(a).includes('"formula"')).map(a => [a[2], a[3].formula, a[3].recalcWhen]), [['Participation_By', 'user.Email', 2]], 'hors de GFS, la seule formule : l\'aide de l\'Action');
  const gfs = templateColumnActions({}, PUI, { trigger: false });
  assert.ok([...gfs.tableActions, ...gfs.actions].every(a => !JSON.stringify(a).includes('"formula"')), 'dans GFS, aucune formule');
  assert.deepEqual([gfs.createdColumns.at(-1), gfs.helperColumns], ['Participation_Maybe', []]);
  const after = templateColumnActions({ [MACROS_TABLE]: { columns: [col('Name', 'Text', { ref: 41 }), col('Start', 'Date')] } }, PUI);
  assert.deepEqual([after.tableActions, after.actions.find(a => a[2] === 'Macro')[3].visibleCol], [[], 41], 'la table née : la Référence la vise dans son AddColumn');
  const empty = { tableActions: [], actions: [], choiceActions: [], baseOptions: {}, createdColumns: [], helperColumns: [], createdMacros: false, restore: [] };
  assert.deepEqual(templateColumnActions({}, BLANK), empty);
  assert.deepEqual(templateColumnActions({}, null), empty);
});

test('les libellés des colonnes créées suivent la langue de l\'app (retour du 03/12 : « le template est en anglais ? ») ; les identifiants restent anglais', async () => {
  const plan = templateColumnActions({}, PUI, { lang: 'fr' });
  assert.deepEqual(plan.actions.map(a => [a[2], a[3].label]).slice(0, 4), [['Themes', 'Thématiques'], ['Audience', 'Public cible'], ['Organizer', 'Organisateur'], ['Partners', 'Partenaires']]);
  assert.deepEqual(plan.tableActions[0][2].map(c => [c.id, c.label]), [['Name', 'Nom'], ['Start', 'Début'], ['End', 'Fin'], ['Place', 'Lieu']]);
  const fresh = newAgendaActions({}, { name: 'PUI', lang: 'fr', settings: '{}' });
  assert.deepEqual(fresh.actions[0][2].map(c => c.label), ['Nom', 'Sorte', 'Modifié le', 'Modifié par', 'Réglages']);
  assert.deepEqual(fresh.actions[1][2].map(c => [c.id, c.label]).slice(0, 5), [['Agenda', 'Agenda'], ['Title', 'Titre'], ['Start', 'Début'], ['End', 'Fin'], ['Category', 'Catégorie']]);
  assert.equal(templateColumnActions({}, PUI, { lang: 'en' }).actions[0][3].label, 'Themes', 'en anglais, le libellé est l\'identifiant');
  for (const t of CALENDAR_TEMPLATES) for (const c of t.columns) assert.ok(FR_LABELS[c.id], `${t.id} : ${c.id} a son libellé français`);
  const port = fakeDoc(VUE);
  port.options = { ...options };
  const source = createSource(port, quick);
  await source.start();
  await source.newAgenda({ name: 'PUI', zone: 'UTC', template: PUI, examples: false, lang: 'fr' });
  assert.equal(source.state.attributes.find(c => c.id === 'Organizer').label, 'Organisateur', 'la rubrique et la fiche montrent le libellé');
});

test('un modèle sur des tables qui existent : une colonne de même sorte sert telle quelle, un Choix reçoit les choix qui lui manquent sans rien perdre, et Annuler les lui rend', () => {
  const tables = { [EVENTS_TABLE]: { columns: [...eventBaseColumns().filter(c => c.id !== 'Category'), col('Category', 'Choice', { choices: [{ value: 'Congé', fill: '#111111', text: null }, { value: 'Perso', fill: null, text: null }],
    options: { choices: ['Congé', 'Perso'], choiceOptions: { 'Congé': { fillColor: '#111111' } }, alignment: 'center' } }),
    col('Approval', 'Choice', { choices: [{ value: 'Demandé', fill: null, text: null }, { value: 'Validé', fill: null, text: null }, { value: 'Refusé', fill: null, text: null }] })] } };
  const leave = templateById('conges-absences');
  const { actions, choiceActions, createdColumns, restore } = templateColumnActions(tables, leave);
  assert.deepEqual(createdColumns, ['HalfDay']);
  assert.deepEqual(actions.map(a => a[0]), ['AddColumn']);
  const category = choiceActions.find(a => a[2] === 'Category');
  const options = JSON.parse(category[3].widgetOptions);
  assert.deepEqual(options.choices, ['Congé', 'Perso', 'RTT', 'Maladie', 'Formation', 'Télétravail'], 'les anciens d\'abord');
  assert.deepEqual(options.choiceOptions['Congé'], { fillColor: '#111111' }, 'la couleur qu\'on lui avait donnée reste');
  assert.equal(options.alignment, 'center', 'ses autres réglages aussi');
  assert.ok(!choiceActions.some(a => a[2] === 'Approval'), 'tous ses choix y sont : rien ne change');
  assert.deepEqual(restore, [['ModifyColumn', EVENTS_TABLE, 'Category', { widgetOptions: JSON.stringify({ choices: ['Congé', 'Perso'], choiceOptions: { 'Congé': { fillColor: '#111111' } }, alignment: 'center' }) }]]);
});

test('un modèle refusé : une colonne du même nom d\'une autre sorte ou en formule, ou une table Calendrier_Macros qui n\'est pas la nôtre ; rien n\'est écrit', () => {
  const clash = { [EVENTS_TABLE]: { columns: [...eventBaseColumns(), col('Seats', 'Text')] } };
  assert.equal(templateProblem(clash, PUI), 'agenda.templateClash');
  assert.throws(() => templateColumnActions(clash, PUI), /agenda\.templateClash/);
  assert.equal(templateProblem({ [EVENTS_TABLE]: { columns: [...eventBaseColumns(), col('Status', 'Choice', { isFormula: true })] } }, PUI), 'agenda.templateClash');
  assert.equal(templateProblem({ [EVENTS_TABLE]: { columns: [...eventBaseColumns(), col('Macro', 'Ref:Autre')] } }, PUI), 'agenda.templateClash');
  assert.equal(templateProblem({ [MACROS_TABLE]: { columns: [col('Titre', 'Text')] } }, PUI), 'attr.reason.macrosOther');
  assert.equal(templateProblem({ [MACROS_TABLE]: { columns: [col('Titre', 'Text')] } }, templateById('conges-absences')), null, 'un modèle sans macro ne regarde pas la table');
  assert.equal(refusalReason(new Error('écriture refusée : agenda.templateClash')), 'agenda.templateClash');
});

test('le lot suivant : la Référence Macro créée a sa colonne d\'aide (SetDisplayFormula seul, jamais un ModifyColumn)', () => {
  const tables = { [MACROS_TABLE]: { columns: [col('Name', 'Text', { ref: 41 }), col('Start', 'Date', { ref: 42 })] }, [EVENTS_TABLE]: { columns: [col('Macro', `Ref:${MACROS_TABLE}`, { ref: 77 }), col('Seats', 'Numeric', { ref: 78 })] } };
  assert.deepEqual(templateDisplayActions(tables, ['Macro', 'Seats']), [['SetDisplayFormula', EVENTS_TABLE, null, 77, '$Macro.Name']]);
  assert.deepEqual(templateDisplayActions(tables, ['Seats']), []);
});

test('les exemples : la semaine en cours pour jour 0, l\'heure dans le fuseau de la colonne, les listes de choix à la manière de Grist, la macro par son numéro, jamais une colonne absente', () => {
  const now = new Date(2026, 11, 3, 12); // un jeudi : le lundi est le 30/11
  const macros = exampleMacrosAction({ [MACROS_TABLE]: { columns: [col('Name', 'Text'), col('Start', 'Date'), col('End', 'Date')] } }, PUI.examples(), now);
  assert.deepEqual(macros, ['BulkAddRecord', MACROS_TABLE, [null, null], { Name: ['Semaine de l’innovation', 'Forum Innovation Santé'], Start: [Date.UTC(2026, 10, 30) / 1000, Date.UTC(2027, 0, 28) / 1000],
    End: [Date.UTC(2026, 11, 4) / 1000, Date.UTC(2027, 0, 30) / 1000] }], 'sans Place : la table n\'a pas la colonne');
  assert.equal(exampleMacrosAction({}, templateById('agenda-simple').examples(), now), null);
  const columns = [col('Agenda', `Ref:${AGENDAS_TABLE}`), col('Title', 'Text'), col('Start', 'DateTime:Europe/Paris'), col('End', 'DateTime:Europe/Paris'), col('Category', 'Choice'),
    col('Themes', 'ChoiceList'), col('Macro', `Ref:${MACROS_TABLE}`), col('Seats', 'Numeric'), col('Formule', 'Text', { isFormula: true })];
  const examples = { events: [{ day: 1, from: '09:30', to: '11:00', Title: 'Atelier', Category: 'Atelier', Themes: ['IA', 'Santé'], macro: 'sdi', Seats: 20, Formule: 'x', Organizer: 'Absent' },
    { day: 2, endDay: 3, from: '14:00', to: '12:00', Title: 'Salon', Themes: [] }], macros: [] };
  const [kind, table, ids, values] = exampleEventsAction({ [EVENTS_TABLE]: { columns } }, examples, { agendaId: 7, now, macroIds: { sdi: 3 } });
  assert.deepEqual([kind, table, ids], ['BulkAddRecord', EVENTS_TABLE, [null, null]]);
  assert.deepEqual(values.Agenda, [7, 7]);
  assert.deepEqual(values.Start, [Date.UTC(2026, 11, 1, 8, 30) / 1000, Date.UTC(2026, 11, 2, 13) / 1000], '09:30 à Paris en hiver : 08:30 UTC');
  assert.deepEqual(values.End, [Date.UTC(2026, 11, 1, 10) / 1000, Date.UTC(2026, 11, 3, 11) / 1000]);
  assert.deepEqual(values.Themes, [['L', 'IA', 'Santé'], null]);
  assert.deepEqual(values.Macro, [3, 0], 'sans macro : la Référence vide de Grist');
  assert.deepEqual(values.Seats, [20, null]);
  assert.deepEqual(values.Category, ['Atelier', '']);
  assert.ok(!('Organizer' in values) && !('Formule' in values), 'jamais une colonne absente ni une formule');
  assert.equal(exampleEventsAction({}, examples, { agendaId: 7, now }), null);
});

test('« Créer l\'agenda » depuis un modèle : la table des agendas naît avec Settings, une table d\'avant la reçoit seulement s\'il y a des réglages, les colonnes du modèle passent avant la ligne', () => {
  const settings = settingsText(templateSettings(PUI));
  const fresh = newAgendaActions({}, { name: 'PUI', zone: 'UTC', now: 1, settings, before: [['AddColumn', EVENTS_TABLE, 'Seats', {}]] });
  assert.deepEqual(fresh.actions.map(a => a[0]), ['AddTable', 'AddTable', 'AddColumn', 'AddRecord']);
  assert.equal(fresh.actions.at(-1)[3].Settings, settings);
  assert.equal(fresh.createdSettings, false);
  const old = { [AGENDAS_TABLE]: { columns: [col('Name', 'Text'), col('Kind', 'Text')] }, [EVENTS_TABLE]: { columns: eventBaseColumns() } };
  const next = newAgendaActions(old, { name: 'PUI', settings });
  assert.deepEqual(next.actions[0], ['AddColumn', AGENDAS_TABLE, 'Settings', { type: 'Text', label: 'Settings', isFormula: false }]);
  assert.deepEqual(next.actions[1][3], { Name: 'PUI', Kind: 'agenda', Settings: settings });
  assert.equal(next.createdSettings, true);
  assert.throws(() => newAgendaActions({ ...old, [AGENDAS_TABLE]: { columns: [col('Name', 'Text'), col('Settings', 'Text', { isFormula: true })] } }, { name: 'PUI', settings }), /agenda\.badAgendas/);
});

test('une ouverture de GFS « Depuis un modèle » ouvre la fenêtre sur ce modèle ; la fenêtre dit les colonnes ajoutées et le nombre d\'exemples ; « Avec des exemples » est grisée pour le vierge', () => {
  assert.deepEqual(agendaOpening({ fichier: null, type: 'agenda', raison: 'modele', modele: { id: 'evenements-innovation' } }), { kind: 'new', template: 'evenements-innovation' });
  assert.deepEqual(agendaOpening({ fichier: null, type: 'agenda', raison: 'modele', modele: null }), { kind: 'new' });
  assert.equal(knownOpening(agendaOpening({ fichier: null, type: 'agenda', raison: 'modele', modele: { id: 'inconnu' } })), null, 'un modèle inconnu ne s\'ouvre pas : jamais le vierge à sa place');
  assert.deepEqual(knownOpening({ kind: 'new', template: 'suivi-projet' }), { kind: 'new', template: 'suivi-projet' });
  assert.deepEqual(knownOpening({ kind: 'open', id: 3 }), { kind: 'open', id: 3 });
  const t = (key, vars = {}) => `${key}${JSON.stringify(vars)}`;
  const text = agendaSummary(t, 'PUI', {}, PUI, true);
  assert.match(text, /agenda\.summaryTablesShort\{"name":"PUI","tables":"Calendrier_Agendas, Calendrier_Events, Calendrier_Macros"\}/);
  assert.match(text, /agenda\.summaryColumns\{"columns":"Thématiques, Public cible, Organisateur, Partenaires, Macro-événement, Statut, Inscription, Places, Participation · Je participe, Participation · Peut-être","table":"Calendrier_Events"\}/, 'les libellés, jamais les identifiants (recette du 04/12) ; l\'aide de l\'Action n\'est pas nommée');
  assert.match(agendaSummary(t, 'PUI', {}, PUI, true, 'en'), /"columns":"Themes, Audience, Organizer/, 'en anglais, les libellés anglais');
  assert.match(agendaSummary(t, 'Congés', { Calendrier_Agendas: {}, Calendrier_Events: { columns: eventBaseColumns() } }, templateById('conges-absences')), /^agenda\.summaryRowShort/);
  assert.match(text, /agenda\.summaryExamples\{"count":47\}/);
  assert.doesNotMatch(agendaSummary(t, 'PUI', {}, PUI, false), /Examples/);
  assert.equal(agendaSummary(t, 'A', {}, BLANK, true), agendaSummary(t, 'A', {}));
  assert.equal(examplesProblem(BLANK), 'agenda.noExamples');
  assert.equal(examplesProblem(PUI), null);
});

// Recette du 04/12 : la fenêtre « Nouvel agenda » nommait les tables (Calendrier_Agendas, Calendrier_Events, Calendrier_Macros) : aucun nom technique à l'écran.
test('la phrase de « Nouvel agenda » ne nomme aucune table, en français comme en anglais', () => {
  for (const language of ['fr', 'en']) {
    const t = (key, vars = {}) => TEXTS[key][language].replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
    const lines = [agendaSummary(t, 'PUI', {}, PUI, true, language), agendaSummary(t, 'A', {}), agendaSummary(t, 'A', { Calendrier_Agendas: {}, Calendrier_Events: { columns: eventBaseColumns() } }),
      agendaSummary(t, 'Congés', { Calendrier_Agendas: {}, Calendrier_Events: { columns: eventBaseColumns() } }, templateById('conges-absences'), false, language)];
    for (const line of lines) assert.doesNotMatch(line, /Calendrier_|\{/, `${language} : ${line}`);
  }
});

test('la vue d\'ouverture d\'un agenda : une fois, quand il vient de s\'ouvrir', () => {
  let last = null;
  const memory = { get: () => last, set: id => { last = id; } };
  const ready = id => ({ status: 'ready', agenda: { id, settings: { view: 'gantt' } } });
  assert.deepEqual(openingView(ready(1), memory), { view: 'gantt', mode: null });
  assert.equal(openingView(ready(1), memory), null, 'la personne garde la vue choisie ensuite');
  assert.deepEqual(openingView({ status: 'ready', agenda: null }, memory), { view: null, mode: null }, 'plus d\'agenda : l\'affichage retenu revient');
  assert.equal(openingView({ status: 'ready', agenda: null }, memory), null);
  assert.deepEqual(openingView(ready(1), memory), { view: 'gantt', mode: null }, 'rouvert');
  assert.deepEqual(openingView({ status: 'ready', agenda: { id: 4, settings: { mode: 'evenements' } } }, memory), { view: null, mode: 'evenements' }, 'l\'affichage seul');
  assert.deepEqual(openingView({ status: 'ready', agenda: { id: 2, settings: null } }, memory), { view: null, mode: null });
  assert.equal(openingView({ status: 'agenda', agenda: { id: 3, settings: { view: 'mois' } } }, memory), null, 'un agenda qui ne se lit pas');
});

test('les textes des modèles sont en français et en anglais', () => {
  for (const key of ['agenda.template', 'agenda.examples', 'agenda.noExamples', 'agenda.summaryColumns', 'agenda.summaryTablesShort', 'agenda.summaryRowShort', 'agenda.summaryExamples', 'agenda.templateClash', 'agenda.none']) {
    assert.ok(TEXTS[key]?.fr && TEXTS[key]?.en, key);
  }
});

// Un petit document de Grist en mémoire, assez pour la source : tables, colonnes (avec leurs options), lignes.
function fakeDoc(initial = {}) {
  const doc = structuredClone(initial); // { [tableId]: { columns: [{ id, type, widgetOptions?, visibleCol? }], rows: [{ id, ... }] } }
  let nextRef = 100;
  for (const t of Object.values(doc)) t.columns = t.columns.map(c => ({ ref: nextRef++, ...c }));
  const port = {
    applied: [], options: null, doc,
    async metadata() {
      const ids = Object.keys(doc);
      const tables = { id: ids.map((_, i) => i + 1), tableId: ids, summarySourceTable: ids.map(() => 0) };
      const cols = ids.flatMap((tableId, i) => doc[tableId].columns.map((c, j) => ({ ...c, parentId: i + 1, pos: j })));
      const columns = { id: cols.map(c => c.ref), parentId: cols.map(c => c.parentId), colId: cols.map(c => c.id), label: cols.map(c => c.label ?? c.id), type: cols.map(c => c.type),
        isFormula: cols.map(() => false), formula: cols.map(() => ''), widgetOptions: cols.map(c => c.widgetOptions ?? ''), visibleCol: cols.map(c => c.visibleCol ?? 0), parentPos: cols.map(c => c.pos) };
      return { tables, columns };
    },
    async sectionTable() { return Object.keys(doc)[0] ?? null; },
    async fetchTable(id) {
      if (!doc[id]) throw new Error(`KeyError ${id}`);
      const names = ['id', ...doc[id].columns.map(c => c.id)];
      return Object.fromEntries(names.map(n => [n, doc[id].rows.map(r => r[n] ?? null)]));
    },
    refuse: null,
    async apply(actions) {
      if (port.refuse && actions.some(a => a[0] === port.refuse)) throw new Error(`GFS : ${port.refuse} non autorisé`);
      port.applied.push(...actions);
      return actions.map(action => applyOne(doc, action, () => nextRef++));
    },
    onOptions(fn) { queueMicrotask(() => fn(port.options ?? {})); },
    async saveOptions(next) { port.options = next; },
    subscribe() {},
    watchOtherTable() {},
  };
  return port;
}
function applyOne(doc, [kind, tableId, a, b], newRef) {
  const t = doc[tableId];
  const nextId = () => Math.max(0, ...t.rows.map(r => r.id)) + 1;
  switch (kind) {
    case 'AddTable': doc[tableId] = { columns: a.map(c => ({ ref: newRef(), id: c.id, label: c.label, type: c.type, widgetOptions: c.widgetOptions })), rows: [] }; return { table_id: tableId };
    case 'RemoveTable': delete doc[tableId]; return null;
    case 'AddColumn': { const ref = newRef(); t.columns.push({ ref, id: a, label: b.label, type: b.type, widgetOptions: b.widgetOptions, visibleCol: b.visibleCol }); return { colId: a, colRef: ref }; }
    case 'ModifyColumn': Object.assign(t.columns.find(c => c.id === a), b); return null;
    case 'RemoveColumn': t.columns = t.columns.filter(c => c.id !== a); t.rows.forEach(r => delete r[a]); return null;
    case 'SetDisplayFormula': return null;
    case 'AddRecord': { const id = a ?? nextId(); t.rows.push({ id, ...b }); return id; }
    case 'BulkAddRecord': return a.map((given, i) => { const id = given ?? nextId(); t.rows.push({ id, ...Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v[i]])) }); return id; });
    case 'UpdateRecord': Object.assign(t.rows.find(r => r.id === a), b); return null;
    case 'RemoveRecord': t.rows = t.rows.filter(r => r.id !== a); return null;
    case 'BulkRemoveRecord': t.rows = t.rows.filter(r => !a.includes(r.id)); return null;
    default: throw new Error(`action inconnue ${kind}`);
  }
}

const VUE = { Taches: { columns: [{ id: 'Nom', type: 'Text' }, { id: 'Echeance', type: 'Date' }], rows: [{ id: 1, Nom: 'Rendre le rapport', Echeance: Date.UTC(2026, 11, 4) / 1000 }] } };
const options = { cal_table: 'Taches', cal_mapping: { title: 'Nom', start: 'Echeance' }, cal_ui: ['search'] };
const quick = { wait: () => Promise.resolve() };

test('la source : le modèle de la maquette avec ses exemples, puis le palier 2 (ses champs, son profil), puis Annuler qui retire tout et Rétablir qui recrée tout', async () => {
  const port = fakeDoc(VUE);
  port.options = { ...options };
  const source = createSource(port, quick);
  await source.start();
  assert.deepEqual(source.ui(), ['search'], 'hors agenda : le profil de la page');
  const made = await source.newAgenda({ name: 'Événements PUI', zone: 'Europe/Paris', template: PUI, examples: true });
  assert.deepEqual(Object.keys(port.doc), ['Taches', MACROS_TABLE, AGENDAS_TABLE, EVENTS_TABLE], 'la table des macros d\'abord, seule dans son lot');
  const lots = port.applied.map(a => a[0]);
  assert.ok(!port.applied.some(a => a[0] === 'ModifyColumn'), `aucun ModifyColumn (refusé par le courtier de GFS) : ${lots.join()}`);
  assert.equal(port.doc[EVENTS_TABLE].rows.length, 47);
  assert.equal(port.doc[MACROS_TABLE].rows.length, 2);
  assert.ok(port.doc[EVENTS_TABLE].rows.filter(r => r.Macro === 1).length >= 5, 'les événements de la Semaine de l\'innovation la citent');
  assert.equal(port.doc[EVENTS_TABLE].columns.find(c => c.id === 'Macro').visibleCol, port.doc[MACROS_TABLE].columns.find(c => c.id === 'Name').ref, 'la Référence montre le nom');
  assert.deepEqual(source.agendaFields(), PUI.settings.fields);
  assert.deepEqual(source.state.attributes.map(c => c.id), ['Category', 'Organizer', 'Partners', 'Audience', 'Macro', 'Status', 'Themes'], 'les attributs de l\'agenda, dans son ordre');
  const { sideDataOf } = await import('../app/grist-host.js');
  assert.deepEqual(sideDataOf(source.state, '2026-12-01').attributes.map(c => c.id), ['Macro', 'Category', 'Organizer', 'Audience'], 'au volet, les quatre rubriques de la maquette');
  assert.deepEqual(source.ui(), PUI.settings.ui, 'son profil remplace celui de la page');
  assert.equal(source.state.lines.length, 47);
  assert.equal(source.state.mapping.color, 'Category', 'Status ne prend pas la place de la catégorie pour la couleur');
  assert.ok(source.state.lines.every(line => line.couleur), 'chaque exemple a la couleur de sa catégorie');
  assert.equal(source.state.macros.length, 1);
  assert.deepEqual(port.options, options, 'aucun réglage de la vue écrit');
  await made.undo();
  assert.deepEqual(Object.keys(port.doc), ['Taches'], 'tout repart : exemples, agenda, tables nées avec lui');
  assert.deepEqual([source.agenda(), source.state.tableId, source.ui()], [null, 'Taches', ['search']]);
  await made.redo();
  assert.equal(port.doc[EVENTS_TABLE].rows.length, 47);
  assert.equal(source.agenda().name, 'Événements PUI');
});

test('la source : un deuxième agenda d\'un autre modèle partage la table ; Annuler retire ses colonnes vides et rend ses choix à Category, sans toucher au premier ; un événement écrit le garde', async () => {
  const port = fakeDoc(VUE);
  port.options = { ...options };
  const source = createSource(port, quick);
  await source.start();
  await source.newAgenda({ name: 'Équipe', zone: 'UTC', template: templateById('agenda-simple'), examples: true });
  const before = structuredClone(port.doc[EVENTS_TABLE].columns);
  const made = await source.newAgenda({ name: 'Congés', zone: 'UTC', template: templateById('conges-absences'), examples: true });
  assert.deepEqual(port.doc[EVENTS_TABLE].columns.map(c => c.id).slice(-2), ['Approval', 'HalfDay']);
  assert.deepEqual(JSON.parse(port.doc[EVENTS_TABLE].columns.find(c => c.id === 'Category').widgetOptions).choices, ['Réunion', 'Projet', 'Jalon', 'Congé', 'RTT', 'Maladie', 'Formation', 'Télétravail']);
  const leaves = templateById('conges-absences').examples().events.length;
  const simple = templateById('agenda-simple').examples().events.length;
  assert.equal(source.state.lines.length, leaves, 'seulement ses événements');
  await made.undo();
  assert.deepEqual(port.doc[EVENTS_TABLE].columns.map(c => [c.id, c.widgetOptions ?? '']), before.map(c => [c.id, c.widgetOptions ?? '']), 'les colonnes d\'avant, avec leurs choix');
  assert.equal(port.doc[EVENTS_TABLE].rows.length, simple, 'les exemples du premier agenda restent');
  await made.redo();
  await source.create({ titre: 'Congé de printemps', debut: '2027-04-12T09:00', fin: '2027-04-16T18:00' });
  await assert.rejects(made.undo(), /agenda\.filled/);
});

// Retour du porteur du 03/12 : « il me manque la partie Action » ; un seul modèle cumule l'agenda PUI et le cahier des charges des communicants.
test('le modèle PUI porte l\'Action « Participation » : ses colonnes dans Calendrier_Events, libellées dans la langue, des réponses d\'exemple comptées dans la fiche ; Annuler retire aussi l\'aide remplie', async () => {
  const port = fakeDoc(VUE);
  port.options = { ...options };
  const source = createSource(port, quick);
  await source.start();
  await source.newAgenda({ name: 'Équipe', zone: 'UTC', template: templateById('agenda-simple'), examples: true });
  const made = await source.newAgenda({ name: 'PUI', zone: 'Europe/Paris', template: PUI, examples: true, lang: 'fr' });
  const cols = port.doc[EVENTS_TABLE].columns.filter(c => c.id.startsWith('Participation_'));
  assert.deepEqual(cols.map(c => [c.id, c.label]), [['Participation_Going', 'Participation · Je participe'], ['Participation_Maybe', 'Participation · Peut-être'], ['Participation_By', 'Participation · par']]);
  assert.deepEqual(source.state.actions.map(a => [a.key, a.choices.map(c => c.value), a.by]), [['Participation', ['Je participe', 'Peut-être'], 'Participation_By']]);
  assert.ok(!source.state.attributes.some(c => c.id.startsWith('Participation_')), 'jamais une rubrique');
  const { detailsOf } = await import('../app/grist/shell-adapter.js');
  const answered = source.state.rows.find(r => r.Participation_Going);
  assert.ok(detailsOf(source.state, answered.id, {}).answers[0].choices[0].count >= 1, 'la fiche compte les réponses d\'exemple');
  port.doc[EVENTS_TABLE].rows.filter(r => r.Agenda === 1).forEach(r => { r.Participation_By = 'moi@ex.fr'; }); // l'aide se remplit seule sur les lignes modifiées
  await made.undo();
  assert.ok(!port.doc[EVENTS_TABLE].columns.some(c => c.id.startsWith('Participation_')), 'les colonnes de l\'Action repartent, l\'aide remplie aussi');
  const gfs = fakeDoc(VUE);
  gfs.options = { ...options };
  const dansGfs = createSource(gfs, { ...quick, identity: { me: () => 'gfs@ex.fr', known: () => true, learn: () => {} } });
  await dansGfs.start();
  await dansGfs.newAgenda({ name: 'PUI', zone: 'UTC', template: PUI, lang: 'en' });
  assert.deepEqual(gfs.doc[EVENTS_TABLE].columns.filter(c => c.id.startsWith('Participation_')).map(c => c.label), ['Attendance · Going', 'Attendance · Maybe'], 'dans GFS, sans aide ni formule');
});

// Maquette « Agenda PUI » du 03/12 : « Proposer un événement » et « À modérer ».
test('la source, agenda modéré : un événement créé naît « Proposé » ; « Publier » et « Refuser » écrivent Status, avec Annuler et Rétablir ; hors d\'un agenda modéré, refusé', async () => {
  const port = fakeDoc(VUE);
  port.options = { ...options };
  const source = createSource(port, quick);
  await source.start();
  await assert.rejects(source.moderate(1, 'published'), /moderation\.none/, 'hors agenda');
  await source.newAgenda({ name: 'PUI', zone: 'Europe/Paris', template: PUI, lang: 'fr' });
  const made = await source.create({ titre: 'Atelier des communicants', debut: '2026-12-10T10:00', fin: '2026-12-10T12:00' });
  const row = () => port.doc[EVENTS_TABLE].rows.find(r => r.id === made.id);
  assert.equal(row().Status, 'Proposé', 'proposé en attendant qu\'on le publie');
  const forced = await source.create({ titre: 'Publié d\'office ?', debut: '2026-12-10T14:00', values: { Status: 'Publié' } });
  assert.equal(port.doc[EVENTS_TABLE].rows.find(r => r.id === forced.id).Status, 'Proposé', 'la bulle n\'écrit jamais le statut d\'un agenda modéré (fiche D du 03/12)');
  // Le modèle PUI a deux étapes (choix du porteur du 04/12) : l'établissement valide d'abord, et « Modéré par » naît à la première décision.
  await assert.rejects(source.moderate(made.id, 'published'), /moderation\.changed/, 'publier avant la validation de l\'établissement : refusé');
  const validated = await source.moderate(made.id, 'validated');
  assert.equal(row().Status, 'Validé par l\'établissement');
  assert.equal(validated.createdColumn, 'ReviewedBy', 'libellé dans la langue de l\'app (ici, l\'anglais)');
  assert.ok(port.doc[EVENTS_TABLE].columns.some(c => c.id === 'ReviewedBy'));
  await assert.rejects(source.moderate(made.id, 'validated'), /moderation\.changed/, 'déjà validé');
  const published = await source.moderate(made.id, 'published');
  assert.equal(row().Status, 'Publié');
  assert.equal(published.createdColumn, undefined, 'la colonne est déjà là');
  assert.deepEqual(published.undo, ['UpdateRecord', EVENTS_TABLE, made.id, { Status: 'Validé par l\'établissement' }]);
  await source.replay(published.undo, published.redo);
  assert.equal(row().Status, 'Validé par l\'établissement', 'Annuler');
  await source.replay(published.redo, published.undo);
  assert.equal(row().Status, 'Publié', 'Rétablir');
  await assert.rejects(source.moderate(made.id, 'refused'), /moderation\.changed/, 'publié : plus rien à décider');
  await source.moderate(forced.id, 'refused');
  assert.equal(port.doc[EVENTS_TABLE].rows.find(r => r.id === forced.id).Status, 'Refusé', 'refusé dès l\'étape de l\'établissement');
  await assert.rejects(source.moderate(made.id, 'deleted'), /moderation\.none/);
  await assert.rejects(source.moderate(999, 'published'), /ligne changée/);
  await source.newAgenda({ name: 'Équipe', zone: 'UTC', template: templateById('agenda-simple') });
  const other = await source.create({ titre: 'Point', debut: '2026-12-11T10:00' });
  assert.equal(port.doc[EVENTS_TABLE].rows.find(r => r.id === other.id).Status ?? null, null, 'un agenda sans modération n\'écrit pas de statut');
});

// Consigne 012 de GFS, points 1 et 2 (mesuré par GFS sur la 0.47.0) : sans adresse connue, le modèle à Action posait la colonne d'aide `user.Email`, le courtier refusait la formule
// et tout le lot échouait. Dans GFS, aucune action ne porte de formule, adresse connue ou non ; l'agenda naît.
test('dans GFS sans adresse connue : « Agenda d\'événements innovation » naît sans aucune formule (ni aide des Actions, ni « Créé par »)', async () => {
  const port = fakeDoc(VUE);
  port.options = { ...options };
  const source = createSource(port, { ...quick, identity: { me: () => null, known: () => false, learn: () => {}, hosted: () => true, who: () => null } });
  await source.start();
  const made = await source.newAgenda({ name: 'PUI', zone: 'Europe/Paris', template: PUI, examples: true, lang: 'fr' });
  assert.equal(typeof made.id, 'number', 'l\'agenda est créé');
  const withFormula = port.applied.filter(a => JSON.stringify(a[3] ?? {}).includes('"formula"') || a[3]?.isFormula || (Array.isArray(a[2]) && a[2].some(c => c?.formula || c?.isFormula)));
  assert.deepEqual(withFormula, [], 'aucune formule : le courtier de GFS les refuse');
  assert.ok(!port.doc[EVENTS_TABLE].columns.some(c => c.id === 'Participation_By'), 'pas de colonne d\'aide');
  assert.ok(port.doc[EVENTS_TABLE].columns.some(c => c.id === 'Participation_Going'), 'l\'Action est là');
});

test('dans GFS, dont le courtier refuse un ModifyColumn : le deuxième agenda naît quand même, ses colonnes et ses exemples aussi ; Category garde ses choix ; Annuler et Rétablir marchent', async () => {
  const port = fakeDoc(VUE);
  port.options = { ...options };
  port.refuse = 'ModifyColumn';
  const source = createSource(port, quick);
  await source.start();
  await source.newAgenda({ name: 'Événements PUI', zone: 'UTC', template: PUI, examples: true });
  assert.equal(port.doc[EVENTS_TABLE].rows.length, 47, 'un document neuf : aucun ModifyColumn à refuser');
  const made = await source.newAgenda({ name: 'Congés', zone: 'UTC', template: templateById('conges-absences'), examples: true });
  assert.equal(source.agenda().name, 'Congés');
  assert.deepEqual(port.doc[EVENTS_TABLE].columns.map(c => c.id).slice(-2), ['Approval', 'HalfDay']);
  assert.equal(JSON.parse(port.doc[EVENTS_TABLE].columns.find(c => c.id === 'Category').widgetOptions).choices.includes('RTT'), false, 'le refus laisse Category telle quelle');
  assert.equal(port.doc[EVENTS_TABLE].rows.length, 47 + templateById('conges-absences').examples().events.length);
  await made.undo();
  assert.equal(port.doc[EVENTS_TABLE].rows.length, 47);
  assert.ok(!port.doc[EVENTS_TABLE].columns.some(c => c.id === 'HalfDay'));
  await made.redo();
  assert.equal(source.agenda().name, 'Congés');
});

test('la source : les champs et le profil d\'un agenda d\'avant les modèles s\'écrivent dans Settings (la colonne vient alors), avec Annuler et Rétablir ; hors agenda, refusé', async () => {
  const port = fakeDoc({ ...VUE,
    [AGENDAS_TABLE]: { columns: [{ id: 'Name', type: 'Text' }, { id: 'Kind', type: 'Text' }], rows: [{ id: 1, Name: 'Équipe', Kind: 'agenda' }] },
    [EVENTS_TABLE]: { columns: eventBaseColumns().map(c => ({ id: c.id, type: c.type })), rows: [{ id: 1, Agenda: 1, Title: 'Point', Start: Date.UTC(2026, 11, 4, 9) / 1000 }] } });
  port.options = { ...options };
  const source = createSource(port, quick);
  await source.start();
  await assert.rejects(source.setAgendaFields(['Category']), /agenda\.none/);
  await source.openAgenda(1);
  assert.equal(source.agendaFields(), undefined, 'sans liste : les rubriques sont reconnues');
  assert.deepEqual(source.ui(), ['search'], 'sans profil : celui de la page');
  const fields = await source.setAgendaFields(['Category']);
  assert.ok(port.doc[AGENDAS_TABLE].columns.some(c => c.id === 'Settings'));
  assert.deepEqual(source.agendaFields(), ['Category']);
  assert.equal(await source.setAgendaFields(['Category']), null, 'rien ne change');
  const ui = await source.setUi(['mode', 'view-jour']);
  assert.deepEqual(source.ui(), ['mode', 'view-jour']);
  assert.deepEqual(JSON.parse(port.doc[AGENDAS_TABLE].rows[0].Settings), { fields: ['Category'], ui: ['mode', 'view-jour'] });
  assert.deepEqual(port.options, options, 'le profil de la page ne change pas');
  await ui.undo();
  assert.deepEqual(source.ui(), ['search']);
  await fields.undo();
  assert.ok(!port.doc[AGENDAS_TABLE].columns.some(c => c.id === 'Settings'), 'la colonne ajoutée repart, vide');
  await fields.redo();
  assert.deepEqual(source.agendaFields(), ['Category']);
});

test('droits par agenda (04/12) : les deux listes par rôle s\'écrivent en un geste, celle des visiteurs retombe sur celle des contributeurs ; la visibilité d\'un attribut s\'écrit avec Annuler ; hors agenda, refusé', async () => {
  const port = fakeDoc({ ...VUE,
    [AGENDAS_TABLE]: { columns: [{ id: 'Name', type: 'Text' }, { id: 'Kind', type: 'Text' }, { id: 'Settings', type: 'Text' }], rows: [{ id: 1, Name: 'Équipe', Kind: 'agenda', Settings: '' }] },
    [EVENTS_TABLE]: { columns: eventBaseColumns().map(c => ({ id: c.id, type: c.type })), rows: [] } });
  port.options = { ...options };
  const source = createSource(port, quick);
  await source.start();
  await assert.rejects(source.setUi({ ui: ['search'], uiVisitors: ['recap'] }), /agenda\.none/, 'deux listes hors agenda : refusé');
  await assert.rejects(source.setVisibility('Category', 'admins'), /agenda\.none/);
  assert.deepEqual(source.visibility(), {});
  await source.openAgenda(1);
  assert.deepEqual(source.ui('uiVisitors'), ['search'], 'sans liste : celle de la page');
  const lists = await source.setUi({ ui: ['mode'], uiVisitors: ['mode', 'recap'], autre: ['search'] });
  assert.deepEqual([source.ui(), source.ui('ui'), source.ui('uiVisitors')], [['mode'], ['mode'], ['mode', 'recap']]);
  assert.deepEqual(JSON.parse(port.doc[AGENDAS_TABLE].rows[0].Settings), { ui: ['mode'], uiVisitors: ['mode', 'recap'] }, 'une autre clé est écartée');
  const contributorsOnly = await source.setUi({ ui: ['search'] });
  assert.deepEqual(source.ui('uiVisitors'), ['mode', 'recap'], 'la liste des visiteurs reste quand seule celle des contributeurs change');
  await contributorsOnly.undo();
  const shown = await source.setVisibility('Category', 'admins');
  assert.deepEqual(source.visibility(), { Category: 'admins' });
  assert.equal(await source.setVisibility('Category', 'admins'), null, 'rien ne change');
  await source.setVisibility('Place', 'group:com');
  assert.deepEqual(source.visibility(), { Category: 'admins', Place: 'group:com' });
  await shown.undo();
  assert.deepEqual(source.visibility(), {}, 'Annuler reprend le réglage d\'avant ce geste');
  await shown.redo();
  assert.deepEqual(source.visibility(), { Category: 'admins' });
  await lists.undo();
  assert.deepEqual(source.ui('uiVisitors'), ['search']);
  await source.setVisibility('Category', null);
  assert.equal('visibility' in (JSON.parse(port.doc[AGENDAS_TABLE].rows[0].Settings || '{}')), false, 'tout le monde : rien d\'écrit');
});

test('hors de GFS, la page retient l\'agenda créé (cal_agenda, au seul geste) et le rouvre ; « Fermer l\'agenda » ramène la table de la vue, avec Annuler ; dans GFS, rien n\'est retenu', async () => {
  const port = fakeDoc(VUE);
  port.options = { ...options };
  const source = createSource(port, { ...quick, keepAgenda: true });
  await source.start();
  assert.equal(port.options.cal_agenda, undefined, 'rien d\'écrit au démarrage');
  const made = await source.newAgenda({ name: 'Équipe', zone: 'UTC', template: templateById('agenda-simple') });
  assert.equal(port.options.cal_agenda, made.id);
  const again = createSource(port, { ...quick, keepAgenda: true });
  await again.start();
  assert.deepEqual([again.state.status, again.agenda()?.name], ['ready', 'Équipe'], 'rouvert au rechargement');
  const closed = await again.closeAgenda();
  assert.deepEqual([port.options.cal_agenda, again.agenda(), again.state.tableId], [null, null, 'Taches']);
  await closed.undo();
  assert.deepEqual([port.options.cal_agenda, again.agenda()?.name], [made.id, 'Équipe']);
  const second = await again.newAgenda({ name: 'Congés', zone: 'UTC' });
  assert.equal(port.options.cal_agenda, second.id);
  await second.undo();
  assert.deepEqual([port.options.cal_agenda, again.agenda()?.name], [made.id, 'Équipe'], 'Annuler rouvre l\'agenda d\'avant');
  const gfs = fakeDoc(VUE);
  gfs.options = { ...options };
  const hosted = createSource(gfs, quick);
  await hosted.start();
  await hosted.newAgenda({ name: 'Équipe', zone: 'UTC' });
  assert.deepEqual(gfs.options, options, 'dans GFS, c\'est son ouverture qui dit l\'agenda');
  gfs.options = { ...options, cal_agenda: 1 };
  const ignored = createSource(gfs, quick);
  await ignored.start();
  assert.equal(ignored.agenda(), null);
});

test('modeles/modeles.json est à jour (node outils/modeles.mjs) et chaque vignette est là : WebP 240 × 320, 12 Ko au plus, prise dans un vrai Grist (essais-modeles.cjs)', async () => {
  const { readFileSync, statSync } = await import('node:fs');
  const { texte, catalogue } = await import('../outils/modeles.mjs');
  assert.equal(readFileSync(new URL('../modeles/modeles.json', import.meta.url), 'utf8'), texte());
  assert.equal(catalogue().length, CALENDAR_TEMPLATES.length - 1, 'tous sauf le vierge (« Nouveau › Agenda »)');
  for (const entry of catalogue()) {
    assert.deepEqual(Object.keys(entry), ['id', 'type', 'nom', 'description', 'etiquettes', 'vignette', 'tables']);
    assert.equal(entry.type, 'agenda');
    const file = new URL(`../modeles/${entry.vignette}`, import.meta.url);
    const bytes = readFileSync(file);
    assert.ok(statSync(file).size <= 12288, entry.vignette);
    assert.equal(bytes.toString('latin1', 0, 4) + bytes.toString('latin1', 8, 12), 'RIFFWEBP', entry.vignette);
    const chunk = bytes.toString('latin1', 12, 16);
    const size = chunk === 'VP8 ' ? [bytes.readUInt16LE(26) & 0x3fff, bytes.readUInt16LE(28) & 0x3fff]
      : chunk === 'VP8L' ? [1 + (bytes.readUInt32LE(21) & 0x3fff), 1 + ((bytes.readUInt32LE(21) >> 14) & 0x3fff)]
        : [1 + bytes.readUIntLE(24, 3), 1 + bytes.readUIntLE(27, 3)];
    assert.deepEqual(size, [240, 320], entry.vignette);
  }
});
