// Retour d'Antoine du 04/12 midi : « Ajouter un attribut » quitte la roue et le volet ; Personne, Lieu, Action et Macro-événement se créent depuis « Colonnes et attributs ›
// Nouvel attribut » de l'agenda (son « ⋯ »). Personne et Lieu entrent dans le lot d'« Enregistrer », avec la colonne d'aide qui montre le nom ; une Action et un Macro-événement
// gardent leurs gestes (source.js : addSpecial), appelés par « Enregistrer », défaits par « Annuler ». Ce que Grist en fait se mesure dans test/grist/essai-nouvel-attribut.cjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addCreated, editAttribute, draftProblem, freeName, initialDraft, FILTER_KINDS } from '../app/setup/setup-model.js';
import { isSpecial, setupGestures, setupPlan } from '../app/grist/setup-source.js';
import { TEMPLATES, templateOf } from '../app/grist/attribute-actions.js';
import { WAITING, kindReason } from '../app/kind-lists.js';

const col = (id, type, extra = {}) => ({ id, label: id, type, isFormula: false, choices: [], ...extra });
const columns = [col('Titre', 'Text'), col('Debut', 'DateTime:UTC')];
const GENS = { name: 'Annuaire', table: 'Personnes', column: 'Nom', ref: 41 };
const LIEUX = { name: 'Lieux', table: 'GFS_Places', column: 'Name', ref: 70 };
const depart = () => initialDraft({ tableId: 'Rdv', mapping: { title: 'Titre', start: 'Debut' }, attributes: [] });

test('Personne et Lieu dans le lot : la Référence vers la table dite, qui montre son nom, et la colonne d\'aide ensuite', () => {
  let draft = addCreated(depart(), templateOf('person'), { name: 'Intervenants', directory: GENS });
  draft = addCreated(draft, templateOf('place'), { name: 'Salle', directory: LIEUX });
  assert.equal(draftProblem(draft, columns), null);
  const plan = setupPlan(draft, columns, []);
  assert.deepEqual(plan.forward, [
    ['AddColumn', 'Rdv', 'Intervenants', { type: 'RefList:Personnes', label: 'Intervenants', isFormula: false, visibleCol: 41 }],
    ['AddColumn', 'Rdv', 'Salle', { type: 'Ref:GFS_Places', label: 'Salle', isFormula: false, visibleCol: 70 }],
  ]);
  assert.deepEqual([...plan.shownBy.values()], ['Nom', 'Name']);
  assert.equal(draftProblem(addCreated(depart(), templateOf('place'), { name: 'Salle' }), columns), 'attr.error.places', 'sans table des lieux : refusé avec sa raison');
  const second = editAttribute(draft, draft.created[1].key, { directory: { ...LIEUX, table: 'Sites', column: 'Libelle', ref: 81 } });
  assert.equal(setupPlan(second, columns, []).forward[1][3].type, 'Ref:Sites', 'la table choisie dans la liste part avec la création');
  assert.ok(FILTER_KINDS.includes('place'), 'un Lieu peut être un filtre à gauche');
});

test('une Action et un Macro-événement ne sont pas dans le lot : leurs propres gestes', () => {
  assert.deepEqual(TEMPLATES.filter(isSpecial).map(tpl => tpl.id), ['act', 'macro']);
  const draft = addCreated(addCreated(depart(), templateOf('act'), { name: 'Participation', values: 'Je participe, Je ne participe pas' }), templateOf('macro'), { name: 'Macro' });
  assert.equal(draftProblem(draft, columns), null);
  assert.deepEqual(setupPlan(draft, columns, []).forward, []);
  assert.equal(draftProblem(addCreated(depart(), templateOf('act'), { name: 'Participation', values: '' }), columns), 'attr.error.values', 'une Action sans choix est refusée');
});

// Une source d'essai : `special` garde ce qu'il crée et défait ; port.apply garde les lots.
function banc({ tableId = 'Rdv', failLot = false, salle = 0 } = {}) {
  const lots = [];
  const specials = [];
  let options = { cal_table: 'Rdv', cal_attributes: [] };
  const port = {
    apply: async actions => { if (failLot && actions[0][0] === 'AddColumn') throw new Error('Grist a refusé'); lots.push(actions); return actions.map(a => (a[0] === 'AddColumn' ? { colRef: 90, colId: a[2] } : null)); },
    fetchTable: async () => ({ id: [1], Salle: [salle] }),
  };
  const special = {
    add: async (template, draft) => { specials.push(['add', template.id, draft.name, draft.values]); return template.responses ? { colId: 'Participation_Je', colIds: ['Participation_Je'], responses: true } : { colId: draft.name, macro: true }; },
    undo: async made => { specials.push(['undo', made.colId]); },
  };
  const gestes = setupGestures({ state: { scope: null, tableId }, port, pending: { track: p => p }, reload: async () => {}, columnsOf: () => columns, special,
    saveOption: async changes => { options = { ...options, ...changes }; }, currentOptions: () => ({ ...options }), keys: { table: 'cal_table', mapping: 'cal_mapping', attributes: 'cal_attributes' } });
  return { gestes, lots, specials, options: () => options };
}

test('Enregistrer : l\'Action et le Macro-événement par leurs gestes, puis le lot ; l\'Action n\'entre pas dans la fiche ; Annuler les défait, Rétablir les refait', async () => {
  const { gestes, lots, specials, options } = banc();
  let draft = addCreated(depart(), templateOf('act'), { name: 'Participation', values: 'Je participe' });
  draft = addCreated(draft, templateOf('macro'), { name: 'Macro' });
  draft = addCreated(draft, templateOf('place'), { name: 'Salle', directory: LIEUX });
  const fait = await gestes.saveSetup(draft);
  assert.deepEqual(specials, [['add', 'act', 'Participation', 'Je participe'], ['add', 'macro', 'Macro', '']]);
  assert.deepEqual(lots[0], [['AddColumn', 'Rdv', 'Salle', { type: 'Ref:GFS_Places', label: 'Salle', isFormula: false, visibleCol: 70 }]]);
  assert.deepEqual(lots[1], [['SetDisplayFormula', 'Rdv', null, 90, '$Salle.Name']], 'la colonne d\'aide du Lieu');
  assert.deepEqual(options().cal_attributes, ['Macro', 'Salle'], 'l\'Action se reconnaît seule (responses.js), le Macro-événement et le Lieu entrent dans la fiche');
  await fait.undo();
  assert.deepEqual(specials.slice(2), [['undo', 'Macro'], ['undo', 'Participation_Je']]);
  assert.deepEqual(lots[2], [['RemoveColumn', 'Rdv', 'Salle']]);
  await fait.redo();
  assert.equal(specials.filter(s => s[0] === 'add').length, 4, 'Rétablir les recrée');
});

test('le lot refusé : l\'Action déjà créée repart ; une autre table que celle de l\'agenda : refusé avant d\'écrire', async () => {
  const refus = banc({ failLot: true });
  const draft = addCreated(addCreated(depart(), templateOf('act'), { name: 'Participation', values: 'Je participe' }), templateOf('text'), { name: 'Note' });
  await assert.rejects(refus.gestes.saveSetup(draft), /Grist a refusé/);
  assert.deepEqual(refus.specials, [['add', 'act', 'Participation', 'Je participe'], ['undo', 'Participation_Je']]);
  const ailleurs = banc({ tableId: 'Autre' });
  await assert.rejects(ailleurs.gestes.saveSetup(draft), /setup\.specialTable/);
  assert.deepEqual([ailleurs.specials, ailleurs.lots], [[], []]);
});

test('pourquoi une sorte est grisée : Personne et Lieu attendent GFS, un Macro-événement sa table ; les autres sont prêtes', () => {
  const lists = { people: WAITING, places: { status: 'off', list: [], reason: 'attr.reason.placesNone' } };
  assert.equal(kindReason(templateOf('person'), lists), 'attr.reason.directoryWait');
  assert.equal(kindReason(templateOf('place'), lists), 'attr.reason.placesNone');
  assert.equal(kindReason(templateOf('macro'), lists, { refusal: 'attr.reason.macrosForeign' }), 'attr.reason.macrosForeign');
  assert.equal(kindReason(templateOf('act'), lists), null);
  assert.equal(kindReason(templateOf('person'), { ...lists, people: { status: 'ready', list: [GENS] } }), null);
});

test('Annuler un Lieu créé : une Référence vide vaut 0 dans Grist et ne bloque pas ; un lieu choisi depuis, si', async () => {
  const draft = addCreated(depart(), templateOf('place'), { name: 'Salle', directory: LIEUX });
  const vide = banc();
  await (await vide.gestes.saveSetup(draft)).undo();
  assert.deepEqual(vide.lots.at(-1), [['RemoveColumn', 'Rdv', 'Salle']], 'avant : « attribut rempli » pour une colonne de 0');
  const rempli = banc({ salle: 5 });
  await assert.rejects((await rempli.gestes.saveSetup(draft)).undo(), /attribut rempli/);
});

test('le nom proposé à un attribut neuf n\'est jamais déjà pris : « Lieu » d\'un agenda qui a sa colonne Lieu devient « Salle », sinon un numéro', () => {
  const place = [{ id: 'Place', label: 'Lieu' }];
  assert.equal(freeName(['Lieu', 'Salle'], []), 'Lieu');
  assert.equal(freeName(['Lieu', 'Salle'], place), 'Salle');
  assert.equal(freeName(['Lieu', 'Salle'], [...place, { id: 'Salle', label: 'Salle' }]), 'Lieu 2');
  assert.equal(freeName(['Étape'], [{ id: 'Etape', label: 'Phase' }]), 'Étape 2', 'l\'identifiant que Grist donnerait compte aussi');
  assert.equal(freeName(['Statut'], [], [{ name: 'Statut' }, { name: 'Statut 2' }]), 'Statut 3', 'ceux du brouillon comptent');
});
