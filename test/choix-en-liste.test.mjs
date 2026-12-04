// Point 8 d'Antoine (04/12/2026) : les choix d'un attribut en boutons ou « en liste avec filtre de recherche » ; la liste est le défaut au-delà de 5 choix. Ces tests gardent ce que
// la fiche et la bulle de création reçoivent (`display`) et la recherche ; le geste est gardé par test/navigateur/choix-liste.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { matchingChoices } from '../app/bubble/choice-list.js';
import { creationFields } from '../app/grist/create-cells.js';
import { eventDetails } from '../app/bubble/details.js';
import { TEXTS } from '../app/texts.js';

const choices = values => values.map(value => ({ value, fill: null, text: null }));
const col = (id, type, values) => ({ id, label: id, type, isFormula: false, choices: choices(values) });
const SIX = ['Bordeaux', 'Pessac', 'Talence', 'Mérignac', 'Bègles', 'Gradignan'];

test('la recherche ne tient compte ni des accents ni des majuscules, et garde l\'ordre', () => {
  const list = choices(SIX);
  assert.deepEqual(matchingChoices(list, 'beg').map(c => c.value), ['Bègles']);
  assert.deepEqual(matchingChoices(list, 'MER').map(c => c.value), ['Mérignac']);
  assert.deepEqual(matchingChoices(list, 'ac').map(c => c.value), ['Pessac', 'Mérignac']);
  assert.deepEqual(matchingChoices(list, '  ').map(c => c.value), SIX, 'rien de tapé : tout');
  assert.deepEqual(matchingChoices(list, 'zzz'), []);
});

test('la bulle de création : boutons jusqu\'à 5 choix, liste au-delà ; le réglage de « Colonnes et attributs » l\'emporte', () => {
  const attributes = [col('Ville', 'Choice', SIX), col('Public', 'ChoiceList', ['Élèves', 'Parents']), col('Note', 'Text', [])];
  const plain = creationFields({ attributes });
  assert.deepEqual(plain.map(f => f.display), ['list', 'buttons', undefined]);
  const chosen = creationFields({ attributes, presentation: { display: { Ville: 'buttons', Public: 'list' } } });
  assert.deepEqual(chosen.map(f => f.display), ['buttons', 'list', undefined]);
});

test('la fiche : un Tag dit son affichage (défaut, ou celui réglé)', () => {
  const attributes = [col('Ville', 'Choice', SIX), col('Public', 'ChoiceList', ['Élèves', 'Parents'])];
  const row = { id: 1, Ville: 'Pessac', Public: ['L', 'Élèves'] };
  const tags = presentation => eventDetails({ table: 'Evenements', row, attributes, presentation }).items.map(item => [item.colId, item.display]);
  assert.deepEqual(tags(null), [['Ville', 'list'], ['Public', 'buttons']]);
  assert.deepEqual(tags({ display: { Ville: 'buttons', Public: 'list' } }), [['Ville', 'buttons'], ['Public', 'list']]);
});

test('les textes de la liste sont en français et en anglais', () => {
  for (const key of ['choices.search', 'choices.searchLabel', 'choices.none']) assert.ok(TEXTS[key]?.fr && TEXTS[key]?.en, key);
});
