// Remplir un Tag depuis la fiche (retour d'Antoine du 03/12 : « je ne peux jamais remplir le niveau ») : les colonnes Choix et Choix multiple de données, leurs valeurs, l'action d'un clic.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cellValues, isTagColumn, tagAction, tagBlock } from '../app/grist/tags.js';
import { eventDetails } from '../app/bubble/details.js';
import { tagRefusal } from '../app/grist/shell-adapter.js';
import { createSource } from '../app/grist/source.js';
import { TEXTS } from '../app/texts.js';
import { replayConflict } from '../app/grist/entries.js';

const col = (id, type, extra = {}) => ({ id, label: id, type, isFormula: false, choices: [], ...extra });
const NIVEAU = col('Niveau', 'ChoiceList', { choices: [{ value: 'Débutant' }, { value: 'Confirmé', fill: '#ffeeaa' }, { value: 'Expert' }] });
const SALLE = col('Salle', 'Choice', { choices: [{ value: 'A' }, { value: 'B' }] });

test('un Tag : une colonne Choix ou Choix multiple de données qui a ses choix ; jamais une formule, une colonne sans choix, une Référence', () => {
  assert.deepEqual([NIVEAU, SALLE].map(isTagColumn), [true, true]);
  assert.equal(isTagColumn(col('Calcul', 'Choice', { isFormula: true, choices: [{ value: 'x' }] })), false);
  assert.equal(isTagColumn(col('Vide', 'ChoiceList')), false);
  assert.equal(isTagColumn(col('Lieu', 'Ref:Lieux')), false);
});

test('ses valeurs et ce que la fiche en montre : les choix dans leur ordre, les miens enfoncés, une valeur hors liste à la fin', () => {
  assert.deepEqual(cellValues(['L', 'Expert', 'Autre'], NIVEAU), ['Expert', 'Autre']);
  assert.deepEqual([cellValues(null, NIVEAU), cellValues('', SALLE), cellValues('B', SALLE)], [[], [], ['B']]);
  assert.deepEqual(tagBlock({ id: 1, Niveau: ['L', 'Expert', 'Autre'] }, NIVEAU), { colId: 'Niveau', label: 'Niveau', multi: true, values: ['Expert', 'Autre'], choices: [
    { value: 'Débutant', on: false, fill: null, text: null }, { value: 'Confirmé', on: false, fill: '#ffeeaa', text: null }, { value: 'Expert', on: true, fill: null, text: null }, { value: 'Autre', on: true, fill: null, text: null }] });
});

test('un clic : Choix multiple, la valeur s\'ajoute ou se retire (vide : null) ; Choix, elle remplace l\'autre ou se retire', () => {
  assert.deepEqual(tagAction('Ev', { id: 4, Niveau: null }, NIVEAU, 'Expert'), ['UpdateRecord', 'Ev', 4, { Niveau: ['L', 'Expert'] }]);
  assert.deepEqual(tagAction('Ev', { id: 4, Niveau: ['L', 'Expert'] }, NIVEAU, 'Débutant'), ['UpdateRecord', 'Ev', 4, { Niveau: ['L', 'Expert', 'Débutant'] }]);
  assert.deepEqual(tagAction('Ev', { id: 4, Niveau: ['L', 'Expert'] }, NIVEAU, 'Expert'), ['UpdateRecord', 'Ev', 4, { Niveau: null }]);
  assert.deepEqual(tagAction('Ev', { id: 4, Salle: 'A' }, SALLE, 'B'), ['UpdateRecord', 'Ev', 4, { Salle: 'B' }]);
  assert.deepEqual(tagAction('Ev', { id: 4, Salle: 'A' }, SALLE, 'A'), ['UpdateRecord', 'Ev', 4, { Salle: null }]);
});

test('la fiche : un Tag VIDE y est (c\'était le défaut : il n\'apparaissait nulle part) ; la colonne des couleurs n\'y est pas en double ; grisé en lecture seule ou sur une ligne d\'ailleurs', () => {
  const kind = col('Type', 'Choice', { choices: [{ value: 'Réunion' }] });
  const details = eventDetails({ table: 'Ev', row: { id: 1, Type: 'Réunion', Niveau: null, Salle: 'A' }, attributes: [kind, NIVEAU, SALLE], colorColumn: kind });
  assert.deepEqual(details.tags.map(t => [t.colId, t.values]), [['Niveau', []], ['Salle', ['A']]]);
  assert.deepEqual(details.rows, []);
  const ready = { status: 'ready', tableId: 'Ev', mapping: {}, model: { tables: {} } };
  assert.equal(tagRefusal(ready), null);
  assert.equal(tagRefusal({ status: 'access' }), 'status.access');
  assert.equal(tagRefusal(ready, { id: 'Conges:2' }), 'overlay.readOnly');
  assert.equal(tagRefusal({ status: 'setup' }), 'create.notReady');
  for (const key of ['fold.pin', 'fold.unpin', 'fold.empty', 'tag.add', 'tag.remove', 'done.tag']) assert.ok(TEXTS[key]?.fr && TEXTS[key]?.en, key);
});

test('la source : setTag relit la ligne, écrit la valeur, et rend de quoi Annuler et Rétablir ; une colonne qui n\'est pas un Tag est refusée', async () => {
  const data = { id: [1], Titre: ['Atelier'], Debut: [Date.UTC(2026, 11, 4) / 1000], Niveau: [null] };
  const applied = [];
  const port = {
    async metadata() {
      return { tables: { id: [1], tableId: ['Ev'], summarySourceTable: [0] },
        columns: { id: [1, 2, 3], parentId: [1, 1, 1], colId: ['Titre', 'Debut', 'Niveau'], label: ['Titre', 'Début', 'Niveau'], type: ['Text', 'Date', 'ChoiceList'], isFormula: [false, false, false],
          formula: ['', '', ''], widgetOptions: ['', '', JSON.stringify({ choices: ['Débutant', 'Expert'] })], visibleCol: [0, 0, 0], parentPos: [1, 2, 3] } };
    },
    async sectionTable() { return 'Ev'; },
    async fetchTable() { return data; },
    async apply(actions) { applied.push(...actions); for (const [, , rowId, values] of actions) if (values?.Niveau !== undefined && rowId === 1) data.Niveau[0] = values.Niveau; return [null]; },
    onOptions(fn) { queueMicrotask(() => fn({ cal_table: 'Ev', cal_mapping: { title: 'Titre', start: 'Debut' } })); },
    async saveOptions() {}, subscribe() {}, watchOtherTable() {},
  };
  const source = createSource(port, { wait: () => Promise.resolve() });
  await source.start();
  const steps = await source.setTag(1, 'Niveau', 'Expert');
  assert.deepEqual(applied.at(-1), ['UpdateRecord', 'Ev', 1, { Niveau: ['L', 'Expert'] }]);
  assert.deepEqual(steps.undo, ['UpdateRecord', 'Ev', 1, { Niveau: null }]);
  await assert.rejects(source.setTag(1, 'Titre', 'x'), /absente/);
});

test('Annuler un Tag : la liste relue dans Grist (une liste neuve) se compare par ses valeurs ; mesuré dans Grist 1.7.19, Annuler refusait « la ligne a changé »', () => {
  const redo = ['UpdateRecord', 'Ev', 1, { Niveau: ['L', 'Confirmé', 'Maître'] }];
  const undo = ['UpdateRecord', 'Ev', 1, { Niveau: ['L', 'Confirmé'] }];
  assert.equal(replayConflict(undo, redo, [{ id: 1, Niveau: ['L', 'Confirmé', 'Maître'] }]), null);
  assert.equal(replayConflict(undo, redo, [{ id: 1, Niveau: ['L', 'Maître', 'Confirmé'] }]), 'changed', 'un autre ordre a été écrit depuis');
  assert.equal(replayConflict(undo, redo, [{ id: 1, Niveau: ['L', 'Confirmé'] }]), 'changed');
});
