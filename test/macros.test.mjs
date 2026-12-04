// Les macro-événements (« go » du porteur du 03/12 ; table dédiée Calendrier_Macros acceptée par lui le même jour) : macros.js (pur), la source (création au clic, Annuler,
// lecture des macros) sur un port d'essai au format mesuré, et le saut de la coquille. Ce que Grist rend vraiment se mesure dans le labo (test/grist/essais-macros.cjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MACROS_TABLE, MACRO_COLUMNS, jumpOf, macroActions, macroItems, macroSpecs, macrosInfo, macrosTableAction, pickedMacro, referenced, spanDays, spanText,
} from '../app/grist/macros.js';
import { templateOf } from '../app/grist/attribute-actions.js';
import { createSource, OPTION_MAPPING, OPTION_TABLE } from '../app/grist/source.js';
import { macroJump } from '../app/shell.js';
import { TEXTS } from '../app/texts.js';

const DAY = 86400;
const day = text => Date.parse(`${text}T00:00:00Z`) / 1000;

test('la table la première fois : Name (texte), Start et End (des jours), Place ; jamais une formule', () => {
  const [verb, table, columns] = macrosTableAction();
  assert.equal(verb, 'AddTable');
  assert.equal(table, 'Calendrier_Macros');
  assert.equal(MACROS_TABLE, 'Calendrier_Macros');
  assert.deepEqual(columns.map(c => [c.id, c.type]), [['Name', 'Text'], ['Start', 'Date'], ['End', 'Date'], ['Place', 'Text']]);
  assert.ok(columns.every(c => c.isFormula === false));
});

test('macrosInfo : pas de table, la nôtre (avec le numéro de Name), ou une table du même nom qui n\'est pas la nôtre (grisée avec sa raison)', () => {
  assert.deepEqual(macrosInfo({}), { exists: false, nameRef: null, refusal: null });
  const ours = { [MACROS_TABLE]: { columns: [{ id: 'Name', ref: 41, type: 'Text' }, { id: 'Start', ref: 42, type: 'Date' }] } };
  assert.deepEqual(macrosInfo(ours), { exists: true, nameRef: 41, refusal: null });
  const other = { [MACROS_TABLE]: { columns: [{ id: 'Titre', ref: 41, type: 'Text' }] } };
  assert.equal(macrosInfo(other).refusal, 'attr.reason.macrosOther');
  assert.ok(TEXTS['attr.reason.macrosOther'].fr && TEXTS['attr.reason.macrosOther'].en);
});

test('macroActions : la table seule la première fois ; ensuite la Référence, qui montre Name dès son AddColumn (jamais un ModifyColumn, refusé par le courtier de GFS)', () => {
  const first = macroActions('Evenements', 'Temps_fort', 'Temps fort', { exists: false });
  assert.deepEqual(first.map(a => [a[0], a[1]]), [['AddTable', 'Calendrier_Macros']]);
  const more = macroActions('Evenements', 'Temps_fort', 'Temps fort', { exists: true, nameRef: 41 });
  assert.deepEqual(more, [['AddColumn', 'Evenements', 'Temps_fort', { type: 'Ref:Calendrier_Macros', label: 'Temps fort', isFormula: false, visibleCol: 41 }]]);
  assert.equal(templateOf('macro').macro, true);
});

const TABLES = {
  Evenements: { columns: [
    { id: 'Titre', ref: 1, type: 'Text' }, { id: 'Debut', ref: 2, type: 'DateTime:Europe/Paris' }, { id: 'Fin', ref: 3, type: 'DateTime:Europe/Paris' },
    { id: 'Macro', ref: 4, type: 'Ref:Calendrier_Macros', target: 'Calendrier_Macros', visible: 'Name' },
    { id: 'Parent', ref: 5, type: 'Ref:Evenements', target: 'Evenements', visible: 'Titre' },
    { id: 'Equipe', ref: 6, type: 'Ref:Equipes', target: 'Equipes', visible: 'Nom' },
    { id: 'Gens', ref: 7, type: 'RefList:Calendrier_Macros', target: 'Calendrier_Macros' },
  ] },
  Calendrier_Macros: { columns: [{ id: 'Name', type: 'Text' }, { id: 'Start', type: 'Date' }, { id: 'End', type: 'Date' }, { id: 'Place', type: 'Text' }] },
  Equipes: { columns: [{ id: 'Nom', type: 'Text' }] },
  Semaines: { columns: [{ id: 'Libelle', type: 'Text' }, { id: 'Lieu', type: 'Text' }, { id: 'Fin', type: 'Date' }, { id: 'Debut', type: 'Date' }] },
};
const MAPPING = { title: 'Titre', start: 'Debut', end: 'Fin' };

test('macroSpecs : une Référence vers une table datée est un macro-événement (la nôtre, une table à soi, la table lue elle-même) ; une table sans date ou une Liste de références, non', () => {
  const specs = macroSpecs(TABLES.Evenements.columns, TABLES, { tableId: 'Evenements', mapping: MAPPING });
  assert.deepEqual(specs.map(s => [s.colId, s.target, s.name, s.start, s.end, s.place]), [
    ['Macro', 'Calendrier_Macros', 'Name', 'Start', 'End', 'Place'],
    ['Parent', 'Evenements', 'Titre', 'Debut', 'Fin', null],
  ]);
  const own = macroSpecs([{ id: 'Semaine', type: 'Ref:Semaines', target: 'Semaines' }], TABLES);
  assert.deepEqual(own.map(s => [s.name, s.start, s.end, s.place]), [['Libelle', 'Debut', 'Fin', 'Lieu']], 'les noms des colonnes, pas leur ordre');
  assert.deepEqual(macroSpecs(null, TABLES), []);
});

test('macroItems : des jours, triés par début ; sans fin, la fin est le début ; une fin avant le début est ignorée ; sans début, pas de macro ; sans nom, « Sans nom (ligne 4) »', () => {
  const spec = macroSpecs(TABLES.Evenements.columns, TABLES, { tableId: 'Evenements', mapping: MAPPING })[0];
  const rows = [
    { id: 2, Name: 'Semaine de l\'innovation', Start: day('2026-11-23'), End: day('2026-11-27'), Place: ' Bordeaux ' },
    { id: 1, Name: 'Forum', Start: day('2026-10-05'), End: null, Place: '' },
    { id: 3, Name: 'Sans date', Start: null },
    { id: 4, Name: '', Start: day('2026-12-10'), End: day('2026-12-01') },
  ];
  assert.deepEqual(macroItems(rows, spec), [
    { id: 1, name: 'Forum', start: '2026-10-05', end: '2026-10-05', place: null },
    { id: 2, name: 'Semaine de l\'innovation', start: '2026-11-23', end: '2026-11-27', place: 'Bordeaux' },
    { id: 4, name: 'Sans nom (ligne 4)', start: '2026-12-10', end: '2026-12-10', place: null },
  ]);
  assert.deepEqual(macroItems(rows, spec, [2]).map(i => i.id), [2]);
  assert.deepEqual([...referenced([{ Macro: 2 }, { Macro: 0 }, { Macro: null }, { Macro: 2 }, { Macro: 5 }], 'Macro')], [2, 5]);
  const parent = macroSpecs(TABLES.Evenements.columns, TABLES, { tableId: 'Evenements', mapping: MAPPING })[1];
  assert.equal(macroItems([{ id: 9, Titre: 'Salon', Debut: day('2026-11-23') + 9 * 3600, Fin: day('2026-11-25') + 18 * 3600 }], parent)[0].end, '2026-11-25', 'une date et heure donne son jour');
});

test('pickedMacro : une seule case cochée dans une rubrique de macros donne la macro ; deux cases, « Sans valeur » seule ou une macro sans début, rien', () => {
  const macros = [{ colId: 'Macro', label: 'Temps fort', items: [{ id: 2, name: 'Semaine', start: '2026-11-23', end: '2026-11-27', place: null }] }];
  assert.deepEqual(pickedMacro(macros, { Macro: ['2'] }), { colId: 'Macro', label: 'Temps fort', item: macros[0].items[0] });
  assert.deepEqual(pickedMacro(macros, { Macro: ['2', ''] })?.item.id, 2, '« Sans valeur » en plus ne compte pas');
  assert.equal(pickedMacro(macros, { Macro: ['2', '3'] }), null);
  assert.equal(pickedMacro(macros, { Macro: [''] }), null);
  assert.equal(pickedMacro(macros, { Macro: ['7'] }), null);
  assert.equal(pickedMacro(macros, { Categorie: ['2'] }), null);
  assert.equal(pickedMacro(null, null), null);
});

test('jumpOf : son premier jour, en Semaine pour sept jours au plus, sinon en Mois ; une vue masquée ou absente n\'est pas prise ; spanText dans la langue de la page', () => {
  const week = { start: '2026-11-23', end: '2026-11-27' };
  const month = { start: '2026-11-02', end: '2026-11-20' };
  const all = ['jour', 'semaine', 'mois', 'annee', 'liste'];
  assert.equal(spanDays(week), 5);
  assert.deepEqual(jumpOf(week, all), { day: '2026-11-23', view: 'semaine' });
  assert.deepEqual(jumpOf(month, all), { day: '2026-11-02', view: 'mois' });
  assert.deepEqual(jumpOf(week, all, new Set(['view-semaine'])), { day: '2026-11-23', view: 'mois' });
  assert.deepEqual(jumpOf(week, ['liste']), { day: '2026-11-23', view: null });
  assert.equal(spanText(week, 'fr'), '23–27 nov. 2026');
  assert.match(spanText({ start: '2026-11-23', end: '2026-11-23' }, 'en'), /Nov 23, 2026/);
});

test('macroJump : la coquille passe en Semaine puis va au premier jour ; la vue déjà bonne ne change pas', () => {
  const calls = [];
  const calendar = { changerVue: v => { calls.push(['vue', v]); return { vue: v, vues: ['jour', 'semaine', 'mois', 'liste'] }; }, aller: d => { calls.push(['aller', d]); return { vue: 'semaine', vues: ['jour', 'semaine', 'mois', 'liste'] }; } };
  const ctx = { calendar, state: { vue: 'mois', vues: ['jour', 'semaine', 'mois', 'liste'] }, ui: null, bar: null, side: null };
  macroJump(ctx, { start: '2026-11-23', end: '2026-11-27' });
  assert.deepEqual(calls, [['vue', 'semaine'], ['aller', '2026-11-23']]);
  calls.length = 0;
  macroJump(ctx, { start: '2026-11-23', end: '2026-11-27' });
  assert.deepEqual(calls, [['aller', '2026-11-23']]);
});

// La source sur un port d'essai au format mesuré : les métadonnées changent quand le port reçoit une table ou une colonne, comme Grist.
function fakePort() {
  const meta = {
    tables: { id: [1], tableId: ['Evenements'], summarySourceTable: [0] },
    columns: { id: [10, 11, 12], parentId: [1, 1, 1], colId: ['Titre', 'Debut', 'Fin'], label: ['Titre', 'Début', 'Fin'], type: ['Text', 'Date', 'Date'], isFormula: [false, false, false],
      formula: ['', '', ''], widgetOptions: ['', '', ''], visibleCol: [0, 0, 0], parentPos: [1, 2, 3] },
  };
  const data = { Evenements: { id: [1, 2], Titre: ['Atelier', 'Revue'], Debut: [day('2026-11-24'), day('2026-11-25')], Fin: [0, 0] }, Calendrier_Macros: { id: [] } };
  let nextCol = 20;
  const addColumn = (tableRef, colId, type, extra = {}) => {
    const c = meta.columns;
    const id = nextCol++;
    c.id.push(id); c.parentId.push(tableRef); c.colId.push(colId); c.label.push(colId); c.type.push(type); c.isFormula.push(false); c.formula.push(''); c.widgetOptions.push('');
    c.visibleCol.push(extra.visibleCol ?? 0); c.parentPos.push(c.id.length);
    return id;
  };
  const port = {
    applied: [], refuse: null,
    async metadata() { return meta; },
    async sectionTable() { return 'Evenements'; },
    async fetchTable(tableId) { return data[tableId] ?? { id: [] }; },
    async apply(actions) {
      if (port.refuse && actions.some(a => a[0] === port.refuse)) throw new Error('refusé');
      port.applied.push(...actions);
      return actions.map(([verb, table, colId, info]) => {
        if (verb === 'AddTable') { meta.tables.id.push(2); meta.tables.tableId.push(table); meta.tables.summarySourceTable.push(0); colId.forEach(c => addColumn(2, c.id, c.type)); return { table_id: table }; }
        if (verb === 'AddColumn') return { colId, colRef: addColumn(1, colId, info.type, info) };
        if (verb === 'ModifyColumn') { meta.columns.visibleCol[meta.columns.colId.lastIndexOf(colId)] = info.visibleCol; return null; }
        return null;
      });
    },
    onOptions(fn) { queueMicrotask(() => fn({ [OPTION_TABLE]: 'Evenements', [OPTION_MAPPING]: MAPPING })); },
    async saveOptions() { return true; },
    subscribe() {}, watchOtherTable() {},
  };
  return { port, data };
}
const startSource = async port => { const source = createSource(port, { wait: () => Promise.resolve() }); await source.start(); return source; };

test('source.addAttribute (Macro-événement) : la table seule, puis la Référence qui montre Name dès son AddColumn (aucun ModifyColumn, refusé par GFS) ; la rubrique et les macros se lisent ; Annuler retire tout tant que c\'est vide', async () => {
  const { port, data } = fakePort();
  const source = await startSource(port);
  const made = await source.addAttribute(templateOf('macro'), { name: 'Temps fort' });
  assert.deepEqual(port.applied.map(a => a[0]), ['AddTable', 'AddColumn', 'SetDisplayFormula']);
  assert.equal(Number.isInteger(port.applied[1][3].visibleCol), true, 'la Référence vise Name dans son AddColumn');
  assert.equal(port.applied[2][4], '$Temps_fort.Name');
  assert.deepEqual(made, { tableId: 'Evenements', colId: 'Temps_fort', label: 'Temps fort', macro: true, macrosTable: true });
  // Une macro écrite dans Grist, un événement qui la désigne : la source la lit.
  data.Calendrier_Macros = { id: [1], Name: ['Semaine de l\'innovation'], Start: [day('2026-11-23')], End: [day('2026-11-27')], Place: ['Bordeaux'] };
  data.Evenements.Temps_fort = [1, 0];
  await source.reload();
  assert.deepEqual(source.state.macros, [{ colId: 'Temps_fort', label: 'Temps_fort', items: [{ id: 1, name: 'Semaine de l\'innovation', start: '2026-11-23', end: '2026-11-27', place: 'Bordeaux' }] }]);
  assert.ok(source.state.attributes.some(c => c.id === 'Temps_fort'), 'la Référence est une rubrique');
  port.applied.length = 0;
  data.Calendrier_Macros = { id: [] };
  data.Evenements.Temps_fort = [0, 0];
  await source.undoAttribute(made);
  assert.deepEqual(port.applied, [['RemoveColumn', 'Evenements', 'Temps_fort'], ['RemoveTable', 'Calendrier_Macros']]);
});

test('source : Annuler refusé quand la table des macros a reçu une ligne ; une seconde Macro ne recrée pas la table et montre Name d\'emblée', async () => {
  const { port, data } = fakePort();
  const source = await startSource(port);
  const made = await source.addAttribute(templateOf('macro'), { name: 'Temps fort' });
  data.Calendrier_Macros = { id: [1], Name: ['Forum'], Start: [day('2026-10-05')] };
  await assert.rejects(() => source.undoAttribute(made), /attribut rempli/);
  data.Calendrier_Macros = { id: [] };
  data.Evenements.Temps_fort = [1, 0];
  await assert.rejects(() => source.undoAttribute(made), /attribut rempli/, 'un événement rattaché : la colonne reste');
  port.applied.length = 0;
  await source.addAttribute(templateOf('macro'), { name: 'Saison' });
  assert.deepEqual(port.applied.map(a => a[0]), ['AddColumn', 'SetDisplayFormula']);
  assert.equal(Number.isInteger(port.applied[0][3].visibleCol), true);
});

test('source : refusée au second lot, la Référence et la table qui viennent de naître repartent, et l\'erreur remonte', async () => {
  const { port } = fakePort();
  const source = await startSource(port);
  port.refuse = 'SetDisplayFormula';
  await assert.rejects(() => source.addAttribute(templateOf('macro'), { name: 'Temps fort' }), /refusé/);
  assert.deepEqual(port.applied.slice(-2), [['RemoveColumn', 'Evenements', 'Temps_fort'], ['RemoveTable', 'Calendrier_Macros']]);
  const fresh = fakePort().port;
  const other = await startSource(fresh);
  fresh.refuse = 'AddColumn';
  await assert.rejects(() => other.addAttribute(templateOf('macro'), { name: 'Temps fort' }), /refusé/);
  assert.deepEqual(fresh.applied.map(a => a[0]), ['AddTable', 'RemoveTable'], 'la Référence refusée : la table née repart seule');
});

test('source : un nom déjà pris ou une table Calendrier_Macros qui n\'est pas la nôtre : rien n\'est écrit', async () => {
  const { port } = fakePort();
  const source = await startSource(port);
  await assert.rejects(() => source.addAttribute(templateOf('macro'), { name: 'Titre' }), /attr\.error\.exists/);
  assert.deepEqual(port.applied, []);
});

test('les textes des macros, en français et en anglais', () => {
  for (const key of ['attr.tpl.macro', 'attr.tpl.macro.desc', 'attr.tpl.macro.name', 'attr.summaryMacro', 'attr.summaryMacroMore', 'attr.createdMacro', 'macro.banner', 'macro.clear', 'macro.clearOf', 'attr.type.Ref']) {
    assert.ok(TEXTS[key]?.fr && TEXTS[key]?.en, key);
  }
  assert.ok(MACRO_COLUMNS.name === 'Name' && DAY === 86400);
});

test('la Référence d\'un événement vers son agenda (Calendrier_Agendas, qui a une date) n\'est jamais un macro-événement', async () => {
  const { macroSpecs } = await import('../app/grist/macros.js');
  const tables = { Calendrier_Agendas: { columns: [{ id: 'Name', type: 'Text' }, { id: 'ModifiedAt', type: 'DateTime:UTC' }] }, Calendrier_Macros: { columns: [{ id: 'Name', type: 'Text' }, { id: 'Start', type: 'Date' }] } };
  const columns = [{ id: 'Agenda', type: 'Ref:Calendrier_Agendas', target: 'Calendrier_Agendas' }, { id: 'Macro', type: 'Ref:Calendrier_Macros', target: 'Calendrier_Macros' }];
  assert.deepEqual(macroSpecs(columns, tables).map(s => s.colId), ['Macro']);
});
