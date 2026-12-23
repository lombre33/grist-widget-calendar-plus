// Des mots courts (audit de l'interface du 23/12/2026, lot 3) : aucun texte de l'app ne dépasse 200 caractères, dans aucune des deux langues ; ce qui est plus long se replie
// (le « ? » d'une fenêtre, « Comment le dire à Grist ») ou se coupe en étapes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TEXTS } from '../app/texts.js';

const MAX = 200;
test('aucun texte ne dépasse 200 caractères, en français ni en anglais', () => {
  const long = Object.entries(TEXTS).flatMap(([key, text]) => Object.entries(text).filter(([, words]) => words.length > MAX).map(([language, words]) => `${key} (${language}) : ${words.length}`));
  assert.deepEqual(long, []);
});
