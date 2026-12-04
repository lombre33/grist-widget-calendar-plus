// La fiche en mise en page D (choix du porteur du 03/12/2026) : l'encadré suit l'ordre de « Colonnes et attributs », Tags et lignes mêlés ; les liens vont dans le pied.
import test from 'node:test';
import assert from 'node:assert/strict';
import { eventDetails } from '../app/bubble/details.js';

const col = (id, type, extra = {}) => ({ id, label: id, type, isFormula: false, choices: [], ...extra });
const TYPE = col('Type', 'Choice', { choices: [{ value: 'Atelier' }] });
const STATUT = col('Statut', 'Choice', { choices: [{ value: 'Brouillon' }, { value: 'Publié', fill: '#e7f6ec', text: '#15803d' }] });
const ORGA = col('Orga', 'Text', { label: 'Organisateur' });
const PUBLIC = col('Public', 'ChoiceList', { choices: [{ value: 'Étudiants' }, { value: 'Recherche' }] });
const PLACES = col('Places', 'Int');
const INSCRIPTION = col('Inscription', 'Text', { widget: 'HyperLink' });
const SITE = col('Site', 'Text');

test('l\'encadré : les attributs dans leur ordre, Tags et lignes mêlés, puis les champs, remplis ou vides (ils se remplissent dans la fiche, retour du 04/12) ; la couleur n\'y est pas en double', () => {
  const row = { id: 1, Type: 'Atelier', Statut: 'Publié', Orga: 'PUI', Public: null, Places: 20 };
  const details = eventDetails({ table: 'Agenda PUI', row, attributes: [TYPE, ORGA, STATUT, col('Vide', 'Text'), PUBLIC], fields: [PLACES], colorColumn: TYPE });
  assert.deepEqual(details.items.map(item => [item.type, item.colId ?? item.id]), [['row', 'Orga'], ['tag', 'Statut'], ['row', 'Vide'], ['tag', 'Public'], ['row', 'Places']]);
  assert.deepEqual(details.items[0], { type: 'row', id: 'Orga', label: 'Organisateur', value: 'PUI', kind: 'tag', href: null, colId: 'Orga', edit: 'text', raw: 'PUI' });
  assert.deepEqual(details.items[2], { type: 'row', id: 'Vide', label: 'Vide', value: '', kind: 'tag', href: null, colId: 'Vide', edit: 'text', raw: '' }, 'vide, il reste pour se remplir');
  assert.deepEqual([details.items[4].edit, details.items[4].raw], ['number', '20']);
  assert.deepEqual(details.items[1].choices.find(c => c.on), { value: 'Publié', on: true, fill: '#e7f6ec', text: '#15803d' }, 'la couleur du choix suit, pour la pastille');
  assert.deepEqual(details.items[3].values, [], 'un Tag vide reste, pour se remplir');
  assert.equal(details.kind, 'Atelier', 'le type va au bandeau');
  assert.equal(details.agenda, 'Agenda PUI');
  assert.deepEqual(details.tags.map(t => t.colId), ['Statut', 'Public'], 'details.tags reste (les gestes de la fiche s\'en servent)');
});

test('les liens remplis vont au pied, avec leur libellé ou, pour une adresse seule, le nom de la colonne ; ils restent dans l\'encadré, où ils se modifient (retour du 04/12)', () => {
  const row = { id: 1, Inscription: 'S\'inscrire https://exemple.fr/a', Site: 'https://pui.fr', Places: 3 };
  const details = eventDetails({ table: 'E', row, fields: [INSCRIPTION, PLACES, SITE] });
  assert.deepEqual(details.links, [{ id: 'Inscription', label: 'S\'inscrire', href: 'https://exemple.fr/a' }, { id: 'Site', label: 'Site', href: 'https://pui.fr' }]);
  assert.deepEqual(details.items.map(item => [item.id, item.edit, item.raw]), [['Inscription', 'text', 'S\'inscrire https://exemple.fr/a'], ['Places', 'number', '3'], ['Site', 'text', 'https://pui.fr']]);
  assert.equal(details.rows.length, 3, 'details.rows garde tout (ancienne forme)');
});

test('un lien qui n\'est pas http ou https reste du texte dans l\'encadré, jamais un bouton', () => {
  const details = eventDetails({ table: 'E', row: { id: 1, Site: 'javascript:alert(1)' }, fields: [SITE] });
  assert.equal(details.links, undefined);
  assert.deepEqual(details.items, [{ type: 'row', id: 'Site', label: 'Site', kind: 'text', value: 'javascript:alert(1)', href: null, colId: 'Site', edit: 'text', raw: 'javascript:alert(1)' }]);
});

test('sans ligne, ni encadré ni liens', () => {
  const details = eventDetails({ table: 'E', row: null, attributes: [STATUT], fields: [SITE] });
  assert.equal(details.items, undefined);
  assert.equal(details.links, undefined);
});
