// Retour du porteur du 04/12/2026 : « FR et anglais, aucune harmonisation ». Un agenda créé avant la 0.36.0 (ou en anglais) garde dans Grist les intitulés « Category »,
// « Organizer », « Registration »… La fiche, la bulle, le volet et le bouton du lien les montraient tels quels. Les colonnes que Calendrier+ crée suivent la langue de l'app ;
// un intitulé changé par la personne reste le sien ; une table qui n'est pas à Calendrier+ n'est jamais touchée ; rien n'est écrit dans Grist.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { docModel, relabel } from '../app/grist/model.js';
import { ownLabel } from '../app/grist/column-labels.js';
import { createSource } from '../app/grist/source.js';

const META = {
  tables: { id: [1, 2], tableId: ['Calendrier_Events', 'Projets'], summarySourceTable: [0, 0] },
  columns: {
    id: [10, 11, 12, 13, 14, 15, 20], parentId: [1, 1, 1, 1, 1, 1, 2],
    colId: ['Title', 'Start', 'Category', 'Organizer', 'Registration', 'Place', 'Title'],
    label: ['Title', 'Début', 'Category', 'Organizer', 'Registration', 'Salle', 'Title'],
    type: ['Text', 'Date', 'Choice', 'Choice', 'Text', 'Text', 'Text'], isFormula: [false, false, false, false, false, false, false], formula: ['', '', '', '', '', '', ''],
    widgetOptions: ['', '', '', '', '', '', ''], visibleCol: [0, 0, 0, 0, 0, 0, 0], parentPos: [1, 2, 3, 4, 5, 6, 1],
  },
};
const labels = (model, table) => model.tables[table].columns.map(c => c.label);

test('ownLabel : l\'identifiant ou sa traduction suivent la langue ; un intitulé à soi, ou une colonne inconnue, restent', () => {
  assert.equal(ownLabel('Category', 'Category', 'fr'), 'Catégorie');
  assert.equal(ownLabel('Category', 'Catégorie', 'en'), 'Category');
  assert.equal(ownLabel('Registration', 'Registration', 'fr'), 'Inscription');
  assert.equal(ownLabel('Place', 'Salle', 'fr'), 'Salle');
  assert.equal(ownLabel('Budget', 'Budget', 'fr'), 'Budget');
});

test('relabel : en français, les colonnes de Calendrier_ s\'appellent en français ; en anglais, l\'inverse ; la table Projets est laissée telle quelle', () => {
  const model = relabel(docModel(META.tables, META.columns), 'fr');
  assert.deepEqual(labels(model, 'Calendrier_Events'), ['Titre', 'Début', 'Catégorie', 'Organisateur', 'Inscription', 'Salle']);
  assert.deepEqual(labels(model, 'Projets'), ['Title']);
  relabel(model, 'en');
  assert.deepEqual(labels(model, 'Calendrier_Events'), ['Title', 'Start', 'Category', 'Organizer', 'Registration', 'Salle']);
});

test('la source : les intitulés suivent la langue à la lecture et au changement de langue, sans rien écrire', async () => {
  let lang = 'fr';
  const port = {
    applied: [], saved: [],
    async metadata() { return META; }, async sectionTable() { return 'Calendrier_Events'; }, async fetchTable() { return { id: [] }; },
    async apply(actions) { port.applied.push(...actions); return []; }, onOptions() {}, async saveOptions(next) { port.saved.push(next); }, subscribe() {}, watchOtherTable() {},
  };
  const source = createSource(port, { wait: () => Promise.resolve(), language: () => lang });
  await source.start();
  assert.equal(source.columnsOf('Calendrier_Events').find(c => c.id === 'Organizer').label, 'Organisateur');
  lang = 'en';
  source.relabel();
  assert.equal(source.columnsOf('Calendrier_Events').find(c => c.id === 'Organizer').label, 'Organizer');
  assert.deepEqual([port.applied, port.saved], [[], []]);
});
