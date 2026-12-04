// « Colonnes et attributs » sur la maquette A+ (choix d'Antoine du 04/12/2026) : l'aperçu est la vraie fiche d'un événement de la table, faite avec le brouillon ; un clic sur
// une partie de la fiche ouvre son réglage ; une place refuse ce qui n'y va pas ; le pied dit ce que « Enregistrer » écrira. L'encadré de la fiche et la bulle de création suivent
// l'ordre de la fenêtre, attributs et champs mêlés (l'aperçu fidèle l'a montré : un champ glissé avant un attribut ne bougeait pas dans la vraie fiche).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addCreated, attributeCards, editAttribute, initialDraft, moveAttribute, removeAttribute, setAttributeVisibility, setPresentation, setRole } from '../app/setup/setup-model.js';
import { dropProblem, ficheOf, keyOfColumn, partKey, sampleRows, sampleValue, VIEWERS } from '../app/setup/setup-fiche.js';
import { draftChanges } from '../app/setup/setup-changes.js';
import { inOrder, withFilter, withPlace } from '../app/grist/presentation.js';
import { eventDetails } from '../app/bubble/details.js';
import { creationFields } from '../app/grist/create-cells.js';
import { agendaView, stateFor } from '../app/grist/agenda-views.js';
import { templateOf } from '../app/grist/attribute-actions.js';
import { TEXTS } from '../app/texts.js';

const col = (id, type, extra = {}) => ({ id, label: id, type, isFormula: false, choices: [], options: null, ...extra });
const THEME = col('Theme', 'ChoiceList', { label: 'Thème', choices: [{ value: 'Soins' }, { value: 'Achats' }] });
const TYPE = col('Type', 'Choice', { choices: [{ value: 'Atelier', fill: '#e7f6ec', text: '#15803d' }] });
const BUDGET = col('Budget', 'Numeric');
const AFFICHE = col('Affiche', 'Attachments');
const columns = [col('Titre', 'Text'), col('Debut', 'Date'), THEME, TYPE, BUDGET, AFFICHE];
const mapping = { title: 'Titre', start: 'Debut', color: 'Type' };
const depart = (extra = {}) => initialDraft({ tableId: 'Rdv', mapping, attributes: ['Theme', 'Budget', 'Affiche'], saved: true, ...extra });
const JOUR = Date.UTC(2026, 11, 4) / 1000;
const lignes = [{ id: 1, Titre: 'Vide', Debut: JOUR }, { id: 2, Titre: 'Comité', Debut: JOUR, Theme: ['L', 'Soins'], Type: 'Atelier', Budget: 4 }, { id: 3, Theme: ['L', 'Achats'] }];
const fiche = (draft, row = lignes[1], who = 'admin') => ficheOf({ draft, cards: attributeCards(draft, columns, lignes), columns, row, who, words: { language: 'fr' }, agenda: 'PUI', sample: 'Exemple' });
const panel = result => result.details.items.map(item => item.colId ?? item.id);

test('les exemples : les lignes qui ont un titre, les plus remplies d\'abord ; la valeur d\'un attribut en texte court', () => {
  assert.deepEqual(sampleRows(lignes, 'Titre', ['Theme', 'Type', 'Budget']).map(row => row.id), [2, 1], 'sans titre, pas d\'exemple');
  assert.deepEqual(sampleRows([], 'Titre', ['Theme']), []);
  assert.deepEqual(sampleRows(lignes, null, ['Theme']), [], 'sans colonne de titre, aucun exemple');
  assert.deepEqual([sampleValue(lignes[1], 'Theme'), sampleValue(lignes[1], 'Budget'), sampleValue(lignes[0], 'Theme'), sampleValue({ Ok: true }, 'Ok'), sampleValue({ Ok: false }, 'Ok')], ['Soins', '4', '—', '✓', '—']);
});

test('la fiche de l\'aperçu : la vraie fiche d\'un événement, avec le brouillon (noms, ordre, places) ; sans ligne, un exemple vide d\'aujourd\'hui', () => {
  let draft = depart();
  let result = fiche(draft);
  assert.equal(result.line.titre, 'Comité');
  assert.equal(result.details.kind, 'Atelier', 'le type va au bandeau');
  assert.equal(result.details.agenda, 'PUI');
  assert.deepEqual(panel(result), ['Theme', 'Budget', 'Affiche']);
  draft = editAttribute(draft, 'col:Theme', { label: 'Sujet' });
  draft = moveAttribute(draft, 'col:Budget', 0);
  result = fiche(draft);
  assert.deepEqual(panel(result), ['Budget', 'Theme', 'Affiche'], 'un champ glissé avant un attribut passe avant lui');
  assert.equal(result.details.items[1].label, 'Sujet', 'le nom du brouillon');
  draft = setPresentation(draft, withPlace(draft.presentation, 'Theme', 'subtitle', 'Type'));
  result = fiche(draft);
  assert.equal(result.details.subtitle, 'Soins');
  assert.deepEqual(panel(result), ['Budget', 'Affiche'], 'en sous-titre, il quitte l\'encadré');
  const vide = fiche(depart(), null);
  assert.equal(vide.line.titre, 'Exemple');
  assert.equal(vide.line.debut, new Date().toLocaleDateString('sv-SE'));
  assert.deepEqual(panel(vide), ['Theme', 'Budget', 'Affiche'], 'sans ligne, l\'encadré montre ses attributs, vides');
  assert.deepEqual(vide.details.items[0].values, []);
});

test('la fiche de l\'aperçu : un attribut à créer y est, à sa place, avec ses valeurs ; « Voir comme » cache ce qui est réservé', () => {
  let draft = addCreated(depart(), templateOf('tag'), { name: 'Public', values: 'Élèves, Profs' });
  const key = draft.attributes.at(-1);
  draft = moveAttribute(draft, key, 0);
  const result = fiche(draft);
  assert.equal(panel(result)[0], key);
  assert.deepEqual(result.details.items[0].choices.map(c => c.value), ['Élèves', 'Profs']);
  draft = setAttributeVisibility(draft, 'Budget', 'admins');
  assert.deepEqual(VIEWERS, ['admin', 'contributor', 'visitor']);
  assert.ok(panel(fiche(draft, lignes[1], 'admin')).includes('Budget'));
  for (const who of ['contributor', 'visitor']) {
    const seen = fiche(draft, lignes[1], who);
    assert.ok(!panel(seen).includes('Budget'), who);
    assert.equal(seen.hidden, 1, `${who} : un attribut caché, dit sous la fiche`);
  }
});

test('un clic sur une partie de la fiche ouvre le réglage de ce qu\'elle montre', () => {
  const draft = setPresentation(depart(), withPlace(withPlace({}, 'Theme', 'subtitle', 'Type'), 'Affiche', 'logo', 'Type'));
  assert.equal(partKey({ kind: 'col', colId: 'Budget' }, draft), 'col:Budget');
  assert.equal(partKey({ kind: 'col', colId: 'new:3' }, draft), 'new:3');
  assert.equal(partKey({ kind: 'band' }, draft), 'col:Type', 'le bandeau : le premier attribut de l\'en-tête, le type');
  assert.equal(partKey({ kind: 'subtitle' }, draft), 'col:Theme');
  assert.equal(partKey({ kind: 'logo' }, draft), 'col:Affiche');
  assert.deepEqual(['title', 'when', 'place', 'people', 'description'].map(kind => partKey({ kind }, draft)), ['role:title', 'role:start', 'role:place', 'role:person', 'role:description']);
  assert.equal(partKey({ kind: 'band' }, depart({ mapping: { title: 'Titre', start: 'Debut' } })), null, 'sans type ni en-tête, le bandeau ne règle rien');
  assert.equal(partKey(null, draft), null);
  assert.equal(partKey({ kind: 'autre' }, draft), null);
  assert.deepEqual([keyOfColumn('Theme'), keyOfColumn('new:2')], ['col:Theme', 'new:2']);
});

test('les places de la fiche : seule une Image va en logo, une Image ne va ni en en-tête ni en sous-titre ; chaque raison est dite en français et en anglais', () => {
  const cards = attributeCards(depart(), columns, lignes);
  const card = id => cards.find(c => c.colId === id);
  assert.equal(dropProblem(card('Theme'), 'logo'), 'setup.place.logoKind');
  assert.equal(dropProblem(card('Affiche'), 'header'), 'setup.place.imageText');
  assert.equal(dropProblem(card('Affiche'), 'subtitle'), 'setup.place.imageText');
  assert.equal(dropProblem(card('Affiche'), 'logo'), null);
  assert.equal(dropProblem(card('Theme'), 'header'), null);
  assert.equal(dropProblem(card('Budget'), 'panel'), null);
  assert.equal(dropProblem(null, 'panel'), 'setup.dropUnknown');
  for (const key of ['setup.place.logoKind', 'setup.place.imageText', 'setup.dropUnknown', 'setup.zonePick', 'setup.placed', 'setup.partNone']) assert.ok(TEXTS[key]?.fr && TEXTS[key]?.en, key);
});

test('le pied dit ce que « Enregistrer » écrira : rien, puis chaque changement en mots', () => {
  const start = depart();
  const names = new Map(columns.map(c => [c.id, c.label]));
  const filterable = ['Theme', 'Type'];
  const keys = draft => draftChanges(start, draft, { names, filterable }).map(change => [change.key, change.vars]);
  assert.deepEqual(keys(start), []);
  assert.deepEqual(keys(editAttribute(start, 'col:Theme', { label: 'Sujet' })), [['setup.change.rename', { from: 'Thème', name: 'Sujet' }]]);
  assert.deepEqual(keys(moveAttribute(start, 'col:Budget', 0)), [['setup.change.order', {}]]);
  assert.deepEqual(keys(setPresentation(start, withPlace(start.presentation, 'Theme', 'subtitle', 'Type'))), [['setup.change.place.subtitle', { name: 'Thème' }]]);
  assert.deepEqual(keys(setPresentation(start, withFilter(start.presentation, 'Theme', false, filterable))), [['setup.change.filterOff', { name: 'Thème' }]]);
  assert.deepEqual(keys(setAttributeVisibility(start, 'Budget', 'admins')), [['setup.change.visibility.admins', { name: 'Budget' }]]);
  assert.deepEqual(keys(setRole(start, 'color', null)), [['setup.change.typeNone', { name: null }], ['setup.change.place.panel', { name: 'Type' }]], 'sans type, il quitte l\'en-tête pour l\'encadré');
  assert.deepEqual(keys(setRole(start, 'end', 'Debut')), [['setup.change.role', { role: 'end', column: 'Debut' }]]);
  assert.deepEqual(keys(removeAttribute(start, 'col:Budget')), [['setup.change.remove', { name: 'Budget' }]]);
  const created = addCreated(start, templateOf('text'), { name: 'Salle' });
  assert.deepEqual(keys(created), [['setup.change.create', { name: 'Salle' }]], 'un attribut à créer est dit une fois, ses réglages viennent avec lui');
  assert.deepEqual(draftChanges(null, start), []);
  for (const key of ['setup.changes', 'setup.changesMore', 'setup.changesNone', 'setup.change.rename', 'setup.change.order', 'setup.change.place.subtitle', 'setup.change.filterOff',
    'setup.change.visibility.admins', 'setup.change.typeNone', 'setup.change.role', 'setup.change.remove', 'setup.change.create']) assert.ok(TEXTS[key]?.fr && TEXTS[key]?.en, key);
});

test('l\'ordre de la fenêtre : la fiche, la bulle de création et chaque agenda affiché le suivent, attributs et champs mêlés ; sans liste, l\'ordre d\'avant', () => {
  assert.deepEqual(inOrder(['a', 'b', 'c', 'd'], ['c', 'a'], x => x), ['c', 'a', 'b', 'd'], 'ce que la liste ne nomme pas reste après, dans son ordre');
  const row = { id: 1, Theme: ['L', 'Soins'], Budget: 4 };
  const ids = order => eventDetails({ table: 'E', row, attributes: [THEME], fields: [BUDGET], order }).items.map(item => item.colId ?? item.id);
  assert.deepEqual(ids(null), ['Theme', 'Budget'], 'sans ordre : les attributs puis les champs, comme avant');
  assert.deepEqual(ids(['Budget', 'Theme']), ['Budget', 'Theme']);
  const bulle = order => creationFields({ colorColumn: TYPE, attributes: [THEME], fields: [BUDGET], order }).map(field => field.colId);
  assert.deepEqual(bulle(null), ['Type', 'Theme', 'Budget']);
  assert.deepEqual(bulle(['Budget', 'Theme']), ['Type', 'Budget', 'Theme'], 'le type reste en tête');
  const view = agendaView({ id: 2, name: 'Équipe', settings: { fields: ['Budget', 'Theme'] } }, columns, mapping);
  assert.deepEqual(view.order, ['Budget', 'Theme']);
  assert.equal(agendaView({ id: 3, settings: {} }, columns, mapping).order, null);
  const state = { scope: { id: 1 }, rows: [], lines: [], attributeOrder: ['Theme'], views: new Map([[2, view]]) };
  assert.deepEqual(stateFor(state, 2).attributeOrder, ['Budget', 'Theme'], 'un agenda affiché a son ordre à lui');
});
