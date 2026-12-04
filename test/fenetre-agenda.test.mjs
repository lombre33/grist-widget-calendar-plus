// La fenêtre unique d'un agenda (retours d'Antoine du 03/12) : le brouillon (setup-model.js) et le plan de « Enregistrer » (setup-source.js). Les formes des actions de Grist
// (ModifyColumn avec untieColIdFromLabel, RemoveColumn, AddColumn) sont celles mesurées dans Grist 1.7.19 (test/grist/sonde-attributs.cjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addCreated, attributesToSave, attributeCards, draftProblem, editAttribute, freeColumns, initialDraft, kindOf, moveAttribute, removeAttribute, roleCards, selectCard, setRole, useColumns, usedValue } from '../app/setup/setup-model.js';
import { keptValues, setupGestures, setupPlan } from '../app/grist/setup-source.js';
import { templateOf } from '../app/grist/attribute-actions.js';
import { sampleRow, sampleValue } from '../app/setup/setup-preview.js';

const col = (id, type, extra = {}) => ({ id, label: extra.label ?? id, type, isFormula: false, choices: (extra.values ?? []).map(value => ({ value })), options: extra.options ?? null, ...extra });
const columns = [
  col('Titre', 'Text'), col('Debut', 'DateTime:Europe/Paris'), col('Fin', 'DateTime:Europe/Paris'),
  col('Type', 'Choice', { values: ['Réunion', 'Atelier'], options: { choices: ['Réunion', 'Atelier'], choiceOptions: { Réunion: { fillColor: '#123' }, Atelier: { fillColor: '#456' } } } }),
  col('Theme', 'ChoiceList', { label: 'Thème', values: ['Achats', 'Soins'] }), col('Budget', 'Numeric'), col('Note', 'Text'), col('Vide', 'Bool'),
  col('Calcul', 'Text', { isFormula: true }), col('GFS_Id', 'Text'), col('Agenda', 'Ref:Calendrier_Agendas', { target: 'Calendrier_Agendas' }),
];
const rows = [{ id: 1, Titre: 'Comité', Debut: 1, Type: 'Atelier', Theme: ['L', 'Soins'], Budget: 3, Note: '' }, { id: 2, Titre: 'Point', Debut: 2, Type: null, Theme: null, Budget: null }];
const depart = () => initialDraft({ tableId: 'Rdv', mapping: { title: 'Titre', start: 'Debut', end: 'Fin', color: null }, attributes: ['Theme', 'Budget'] });

test('la sorte d\'une colonne, comme les cartes de « Nouvel attribut »', () => {
  assert.deepEqual(['Choice', 'ChoiceList', 'Numeric', 'Int', 'Text', 'Date', 'DateTime:UTC', 'Bool', 'RefList:Gens', 'Ref:Calendrier_Macros', 'Ref:Salles'].map(type => kindOf({ type, target: type.split(':')[1] })),
    ['one', 'tag', 'ind', 'ind', 'text', 'date', 'date', 'bool', 'person', 'macro', 'ref'], 'Choix unique et Choix multiple sont deux types (retour du 04/12)');
  assert.equal(kindOf({ type: 'Attachments' }), 'image');
  assert.equal(kindOf({ type: 'Text', widget: 'HyperLink' }), 'link');
});

test('l\'essentiel : une carte par rôle, Titre et Début requis, et la raison quand un rôle ne va pas', () => {
  const cards = roleCards(depart(), columns);
  assert.deepEqual(cards.map(c => [c.role, c.colId, c.required]).slice(0, 3), [['title', 'Titre', true], ['start', 'Debut', true], ['end', 'Fin', false]]);
  assert.ok(!cards.some(c => c.role === 'color'), 'pas de carte Catégorie : la couleur est l\'attribut qui sert de type (pas de doublon)');
  const avecType = initialDraft({ tableId: 'Rdv', mapping: { title: 'Titre', start: 'Debut', color: 'Type' }, attributes: ['Theme'] });
  assert.deepEqual([avecType.attributes, avecType.recognized], [['Type', 'Theme'], ['Type', 'Theme']], 'le type est toujours parmi les attributs, sans rien écrire de plus');
  const sansDebut = roleCards(setRole(depart(), 'start', ''), columns).find(c => c.role === 'start');
  assert.equal(sansDebut.colId, null);
  assert.match(sansDebut.problem, /^col\.error\./);
  assert.equal(draftProblem(setRole(depart(), 'start', ''), columns), sansDebut.problem, 'Enregistrer reste grisé avec la même raison');
});

test('les attributs dans l\'ordre de la fiche ; « Utiliser des colonnes existantes » n\'offre ni un rôle, ni un attribut, ni une formule, ni une colonne de GFS, ni la Référence vers l\'agenda', () => {
  const draft = depart();
  assert.deepEqual(attributeCards(draft, columns, rows).map(c => [c.colId, c.kind, c.label, c.values]), [['Theme', 'tag', 'Thème', ['Achats', 'Soins']], ['Budget', 'ind', 'Budget', null]]);
  assert.deepEqual(freeColumns(draft, columns).map(c => c.id), ['Type', 'Note', 'Vide']);
  const plus = useColumns(draft, ['Note', 'Vide', 'Theme']);
  assert.deepEqual(plus.attributes, ['Theme', 'Budget', 'Note', 'Vide'], 'une ou plusieurs colonnes, sans doublon');
});

test('glisser un attribut change sa place ; la carte choisie se rechoisit pour se refermer', () => {
  const draft = useColumns(depart(), ['Note']);
  assert.deepEqual(moveAttribute(draft, 'Note', 0).attributes, ['Note', 'Theme', 'Budget']);
  assert.deepEqual(moveAttribute(draft, 'Theme', 9).attributes, ['Budget', 'Note', 'Theme'], 'au-delà de la fin : à la fin');
  assert.deepEqual(moveAttribute(draft, 'Note', -3).attributes, ['Note', 'Theme', 'Budget']);
  assert.deepEqual(moveAttribute(draft, 'col:Note', 0).attributes, ['Note', 'Theme', 'Budget'], 'la clé d\'une carte (« col:… ») vaut son identifiant');
  assert.equal(moveAttribute(draft, 'col:Inconnue', 0), draft, 'une clé inconnue ne s\'ajoute pas');
  const choisi = selectCard(draft, 'col:Theme');
  assert.equal(choisi.selected, 'col:Theme');
  assert.equal(selectCard(choisi, 'col:Theme').selected, null);
});

test('créer une colonne : elle a sa clé jusqu\'à « Enregistrer », son nom et ses valeurs se changent dans le brouillon, « Ne pas créer » la retire', () => {
  let draft = addCreated(depart(), templateOf('tag'), { name: 'Public', values: 'Interne, Externe' });
  const key = draft.selected;
  assert.match(key, /^new:\d+$/);
  assert.equal(draft.attributes.at(-1), key);
  draft = editAttribute(draft, key, { label: 'Publics' });
  draft = editAttribute(draft, key, { values: ['Interne', 'Externe', 'Mixte'] });
  const card = attributeCards(draft, columns, rows).at(-1);
  assert.deepEqual([card.isNew, card.label, card.values], [true, 'Publics', ['Interne', 'Externe', 'Mixte']]);
  assert.equal(draftProblem(draft, columns), null);
  assert.equal(draftProblem(editAttribute(draft, key, { label: 'Thème' }), columns), 'attr.error.exists', 'un nom déjà pris');
  const sans = removeAttribute(draft, key);
  assert.deepEqual([sans.created, sans.attributes, sans.deleted], [[], ['Theme', 'Budget'], []]);
});

test('renommer : un nom vide ou déjà pris grise Enregistrer ; des valeurs vides aussi', () => {
  assert.equal(draftProblem(editAttribute(depart(), 'Theme', { label: '  ' }), columns), 'attr.error.name');
  assert.equal(draftProblem(editAttribute(depart(), 'Theme', { label: 'budget' }), columns), 'attr.error.exists');
  assert.equal(draftProblem(editAttribute(depart(), 'Theme', { label: 'Thèmes' }), columns), null);
  assert.deepEqual(editAttribute(depart(), 'col:Theme', { label: 'Thèmes' }).edits, { Theme: { label: 'Thèmes' } }, 'par la clé de sa carte');
  const retire = removeAttribute(depart(), 'col:Theme');
  assert.deepEqual([retire.deleted, retire.attributes], [['Theme'], ['Budget']]);
  assert.equal(draftProblem(editAttribute(depart(), 'Theme', { values: [] }), columns), 'attr.error.values');
});

test('une valeur encore portée par un événement reste : Calendrier+ n\'efface jamais une valeur écrite', () => {
  const theme = columns.find(c => c.id === 'Theme');
  assert.equal(usedValue(theme, ['Achats'], rows), 'Soins');
  assert.equal(usedValue(theme, ['Soins'], rows), null);
  assert.deepEqual(keptValues(theme, ['Achats', 'Logistique'], rows), ['Achats', 'Logistique', 'Soins']);
});

test('le plan d\'Enregistrer : créer, renommer sans changer l\'identifiant, changer les valeurs en gardant leurs couleurs, supprimer une colonne vide ; et le chemin du retour', () => {
  let draft = addCreated(depart(), templateOf('text'), { name: 'Salle' });
  draft = editAttribute(draft, 'Theme', { label: 'Thèmes' });
  draft = editAttribute(draft, 'Type', { values: ['Réunion', 'Visite'] });
  draft = removeAttribute(useColumns(draft, ['Vide']), 'Vide');
  const plan = setupPlan(draft, columns, rows);
  assert.deepEqual(plan.forward, [
    ['AddColumn', 'Rdv', 'Salle', { type: 'Text', label: 'Salle', isFormula: false }],
    ['ModifyColumn', 'Rdv', 'Theme', { label: 'Thèmes', untieColIdFromLabel: true }],
    ['ModifyColumn', 'Rdv', 'Type', { widgetOptions: JSON.stringify({ choices: ['Réunion', 'Visite', 'Atelier'], choiceOptions: { Réunion: { fillColor: '#123' }, Atelier: { fillColor: '#456' } } }) }],
    ['RemoveColumn', 'Rdv', 'Vide'],
  ]);
  assert.deepEqual(plan.backward, [
    ['AddColumn', 'Rdv', 'Vide', { type: 'Bool', label: 'Vide', isFormula: false, widgetOptions: '{}' }],
    ['ModifyColumn', 'Rdv', 'Type', { widgetOptions: JSON.stringify(columns[3].options) }],
    ['ModifyColumn', 'Rdv', 'Theme', { label: 'Thème' }],
  ]);
  assert.equal(plan.createdAt.get(draft.created[0].key), 0);
});

test('le plan ne supprime jamais une colonne remplie : elle quitte seulement la fiche', () => {
  const draft = removeAttribute(depart(), 'Budget');
  assert.deepEqual(draft.attributes, ['Theme']);
  assert.deepEqual(setupPlan(draft, columns, rows).forward, [], 'Budget a une valeur : aucune action de Grist');
});

// Une source d'essai : port.apply garde les lots, saveOption garde les réglages.
function banc({ scope = null, filled = false, agendaList = undefined, withAgenda = true } = {}) {
  const lots = [];
  let tour = 0;
  let options = { cal_table: 'Rdv', cal_attributes: ['Theme', 'Budget'] };
  let fields = agendaList;
  const agendaSaves = [];
  const port = {
    apply: async actions => { lots.push(actions); tour += 1; return actions.map(a => (a[0] === 'AddColumn' ? { colRef: 50, colId: `${a[2]}_${tour}` } : null)); },
    fetchTable: async () => ({ id: [1], Salle_1: [filled ? 'B12' : ''], Salle_3: [''], Budget: [3] }),
  };
  const gestes = setupGestures({
    state: { scope, tableId: 'Rdv' }, port, pending: { track: p => p }, reload: async () => {}, columnsOf: () => columns,
    ...(scope && withAgenda ? { saveAgenda: async list => { agendaSaves.push(list); fields = list; }, savedAttributes: () => fields } : {}),
    saveOption: async changes => { options = { ...options, ...changes }; }, currentOptions: () => ({ ...options }), keys: { table: 'cal_table', mapping: 'cal_mapping', attributes: 'cal_attributes' },
  });
  return { gestes, lots, options: () => options, fields: () => fields, agendaSaves };
}

test('Enregistrer : un lot de Grist, puis les réglages de la vue avec l\'identifiant que Grist a rendu ; Annuler revient, Rétablir refait', async () => {
  const { gestes, lots, options } = banc();
  const draft = moveAttribute(addCreated(depart(), templateOf('text'), { name: 'Salle' }), 'Budget', 0);
  const fait = await gestes.saveSetup(draft);
  assert.equal(lots.length, 1);
  assert.deepEqual(options().cal_attributes, ['Budget', 'Theme', 'Salle_1'], 'l\'ordre de la fiche, et la colonne sous son vrai identifiant');
  assert.equal(options().cal_mapping.title, 'Titre');
  await fait.undo();
  assert.deepEqual(lots[1], [['RemoveColumn', 'Rdv', 'Salle_1']]);
  assert.deepEqual(options().cal_attributes, ['Theme', 'Budget']);
  await fait.redo();
  assert.deepEqual(lots[2], lots[0]);
  assert.deepEqual(options().cal_attributes, ['Budget', 'Theme', 'Salle_3'], 'Rétablir : l\'identifiant que Grist rend cette fois');
  await fait.undo();
  assert.deepEqual(lots[3], [['RemoveColumn', 'Rdv', 'Salle_3']], 'Annuler après Rétablir retire la colonne recréée');
});

test('Annuler refuse quand la colonne créée a reçu une valeur ; un agenda refuse Enregistrer sur une autre table, ou sans ses réglages', async () => {
  const { gestes } = banc({ filled: true });
  const fait = await gestes.saveSetup(addCreated(depart(), templateOf('text'), { name: 'Salle' }));
  await assert.rejects(fait.undo(), /attribut rempli/);
  await assert.rejects(banc({ scope: { agenda: 1 }, withAgenda: false }).gestes.saveSetup(depart()), /agenda\.columns/);
  const autre = initialDraft({ tableId: 'Autre', mapping: { title: 'Titre', start: 'Debut' }, attributes: [] });
  await assert.rejects(banc({ scope: { agenda: 1 } }).gestes.saveSetup(autre), /agenda\.columns/);
});

// Retour du porteur du 03/12 : l'admin d'un agenda né d'un modèle doit pouvoir changer ses attributs (l'ancien code refusait tout Enregistrer dans un agenda).
test('dans un agenda, Enregistrer crée la colonne et écrit la liste dans les réglages de l\'agenda, jamais dans ceux de la vue ; Annuler et Rétablir', async () => {
  const { gestes, lots, options, fields, agendaSaves } = banc({ scope: { agenda: 1 }, agendaList: ['Theme', 'Budget'] });
  const avant = options();
  const fait = await gestes.saveSetup(moveAttribute(addCreated(depart(), templateOf('text'), { name: 'Salle' }), 'Budget', 0));
  assert.equal(lots.length, 1);
  assert.deepEqual(fields(), ['Budget', 'Theme', 'Salle_1']);
  assert.deepEqual(options(), avant, 'les réglages de la vue ne bougent pas');
  await fait.undo();
  assert.deepEqual(lots[1], [['RemoveColumn', 'Rdv', 'Salle_1']]);
  assert.deepEqual(fields(), ['Theme', 'Budget']);
  await fait.redo();
  assert.deepEqual(fields(), ['Budget', 'Theme', 'Salle_3']);
  assert.equal(agendaSaves.length, 3);
});

test('dans un agenda sans liste (rubriques reconnues), Annuler rend l\'agenda sans liste', async () => {
  const { gestes, fields } = banc({ scope: { agenda: 1 } });
  const fait = await gestes.saveSetup(addCreated(depart(), templateOf('text'), { name: 'Salle' }));
  assert.deepEqual(fields(), ['Theme', 'Budget', 'Salle_1']);
  await fait.undo();
  assert.equal(fields(), undefined);
});

test('une liste reconnue que la personne ne touche pas ne s\'écrit pas (la reconnaissance reste vivante) ; déplacée, complétée ou enregistrée, elle s\'écrit', async () => {
  const reconnue = initialDraft({ tableId: 'Rdv', mapping: { title: 'Titre', start: 'Debut' }, attributes: ['Type', 'Theme'] });
  assert.equal(attributesToSave(reconnue, ['Type', 'Theme']), undefined);
  assert.deepEqual(attributesToSave(moveAttribute(reconnue, 'Theme', 0), ['Theme', 'Type']), ['Theme', 'Type']);
  assert.deepEqual(attributesToSave(useColumns(reconnue, ['Budget']), ['Type', 'Theme', 'Budget']), ['Type', 'Theme', 'Budget']);
  const enregistree = initialDraft({ tableId: 'Rdv', mapping: {}, attributes: ['Type'], saved: true });
  assert.deepEqual(attributesToSave(enregistree, ['Type']), ['Type']);
  const { gestes, options } = banc();
  await gestes.saveSetup(initialDraft({ tableId: 'Rdv', mapping: { title: 'Titre', start: 'Debut' }, attributes: ['Theme', 'Budget'] }));
  assert.equal(options().cal_attributes, undefined, 'mesuré dans le labo : écrite d\'office, elle figeait les rubriques');
});

test('l\'aperçu de la fiche : la ligne la plus remplie qui a un titre, et des valeurs courtes', () => {
  assert.equal(sampleRow(rows, 'Titre', ['Theme', 'Budget']).id, 1);
  assert.equal(sampleRow(rows, null, ['Theme']), null);
  assert.deepEqual([sampleValue(rows[0], 'Theme'), sampleValue(rows[0], 'Budget'), sampleValue(rows[0], 'Note'), sampleValue({ a: true }, 'a'), sampleValue({ a: false }, 'a')], ['Soins', '3', '—', '✓', '—']);
});
