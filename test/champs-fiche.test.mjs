// Les champs de la fiche (retour du 03/12) : Indicateur, Lien, Date et Texte se créent et se lisent dans la fiche, jamais comme rubrique du volet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fieldColumns, attributeColumns } from '../app/side/attributes.js';
import { fieldRow, fieldRows, linkOf } from '../app/bubble/fields.js';
import { eventDetails } from '../app/bubble/details.js';

const col = (id, type, extra = {}) => ({ id, label: id, type, isFormula: false, choices: [], ...extra });
const COLUMNS = [col('Titre', 'Text'), col('Debut', 'DateTime:Europe/Paris'), col('Lieu', 'Text'), col('Type', 'Choice', { choices: [{ value: 'A' }] }),
  col('Places', 'Numeric'), col('Inscription', 'Text', { widget: 'HyperLink' }), col('Limite', 'Date'), col('Consignes', 'Text'), col('Rappel', 'DateTime:UTC'), col('Nb', 'Int')];
const MAPPING = { title: 'Titre', start: 'Debut', place: 'Lieu' };

test('champs de la fiche : seulement ceux de la liste enregistrée, dans son ordre, de sorte libre, sans rôle ni doublon ; jamais reconnus seuls', () => {
  assert.deepEqual(fieldColumns(COLUMNS, MAPPING, undefined), [], 'une table a bien des colonnes Texte : rien sans liste');
  assert.deepEqual(fieldColumns(COLUMNS, MAPPING, ['Limite', 'Type', 'Places', 'Titre', 'Lieu', 'Places', 'Absente', 'Inscription', 'Consignes', 'Nb', 7]).map(c => c.id),
    ['Limite', 'Places', 'Inscription', 'Consignes', 'Nb']);
  assert.deepEqual(attributeColumns(COLUMNS, MAPPING, ['Places', 'Type', 'Consignes']).map(c => c.id), ['Type'], 'un champ n\'est jamais une rubrique');
});

test('lien : « libellé adresse » ou l\'adresse seule ; seulement http et https, sinon du texte', () => {
  assert.deepEqual(linkOf('Formulaire https://exemple.fr/inscrire'), { label: 'Formulaire', href: 'https://exemple.fr/inscrire' });
  assert.deepEqual(linkOf('https://exemple.fr'), { label: 'https://exemple.fr', href: 'https://exemple.fr' });
  assert.deepEqual(linkOf('javascript:alert(1)'), { label: 'javascript:alert(1)', href: null });
  assert.deepEqual(linkOf('voir le site'), { label: 'voir le site', href: null });
});

test('une ligne de champ : nombre à la française, date du jour (UTC), date et heure dans le fuseau, lien, texte ; vide = rien', () => {
  const [places, inscription, limite, consignes, rappel, nb] = ['Places', 'Inscription', 'Limite', 'Consignes', 'Rappel', 'Nb'].map(id => COLUMNS.find(c => c.id === id));
  assert.deepEqual(fieldRow(places, 1250.5, 'fr'), { id: 'Places', label: 'Places', kind: 'num', value: '1 250,5', href: null });
  assert.equal(fieldRow(places, 1250.5, 'en').value, '1,250.5');
  assert.equal(fieldRow(nb, 0, 'fr').value, '0', 'zéro se montre');
  assert.deepEqual(fieldRow(inscription, 'S\'inscrire https://exemple.fr/a', 'fr'), { id: 'Inscription', label: 'Inscription', kind: 'link', value: 'S\'inscrire', href: 'https://exemple.fr/a' });
  assert.equal(fieldRow(limite, Date.UTC(2026, 11, 14) / 1000, 'fr').value, '14 décembre 2026', 'minuit UTC, jamais la veille');
  assert.equal(fieldRow(rappel, Date.UTC(2026, 11, 14, 9, 30) / 1000, 'fr').value, '14 décembre 2026 à 09:30');
  assert.deepEqual(fieldRow(consignes, '  Apporter un badge  ', 'fr'), { id: 'Consignes', label: 'Consignes', kind: 'text', value: 'Apporter un badge', href: null });
  assert.equal(fieldRow(consignes, 'https://exemple.fr', 'fr').kind, 'link', 'une adresse seule dans un Texte devient un lien');
  for (const vide of [null, undefined, '', '   ']) assert.equal(fieldRow(consignes, vide, 'fr'), null);
  assert.deepEqual(fieldRows([places, consignes], null, 'fr'), []);
});

test('la fiche : les attributs, puis les champs remplis ; la colonne Description n\'y est jamais en double', () => {
  const type = COLUMNS.find(c => c.id === 'Type');
  const [places, consignes] = [COLUMNS.find(c => c.id === 'Places'), COLUMNS.find(c => c.id === 'Consignes')];
  const row = { id: 1, Type: 'A', Places: 30, Consignes: 'Badge' };
  const details = eventDetails({ table: 'Ev', row, attributes: [type], fields: [places, consignes], descriptionColumn: consignes, words: { language: 'fr' } });
  assert.deepEqual(details.rows.map(r => [r.id, r.kind, r.value]), [['Places', 'num', '30']]);
  assert.deepEqual(details.tags.map(tag => [tag.colId, tag.values]), [['Type', ['A']]], 'un attribut Choix se remplit dans la fiche (retour du 03/12) : il n\'est plus une ligne');
});
