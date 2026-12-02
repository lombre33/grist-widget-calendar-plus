// « Créer la table Événements » (app/grist/new-table.js), choix du porteur du 01/12 : la table et ses six colonnes, nommées pour que la reconnaissance les relie seule, et quand
// la fenêtre la propose. Ce que Grist fait d'`AddTable` (le libellé gardé avec ses accents, la page créée, « Evenements2 » quand le nom est pris, `RemoveTable` qui retire la page)
// est mesuré dans le labo (test/grist/essais.cjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NEW_TABLE, newTableAction, newTableOffer, suits } from '../app/grist/new-table.js';
import { recognize } from '../app/grist/mapping.js';

const col = (id, type, label = id) => ({ id, label, type, isFormula: false, choices: [] });

test('l\'action : AddTable, sept colonnes de données sans formule ; Début et Fin gardent l\'heure dans le fuseau donné', () => {
  const [verb, table, columns] = newTableAction('fr', 'Europe/Paris');
  assert.equal(verb, 'AddTable');
  assert.equal(table, 'Evenements');
  assert.deepEqual(columns.map(c => [c.id, c.label, c.type]), [['Titre', 'Titre', 'Text'], ['Debut', 'Début', 'DateTime:Europe/Paris'], ['Fin', 'Fin', 'DateTime:Europe/Paris'],
    ['Categorie', 'Catégorie', 'Choice'], ['Lieu', 'Lieu', 'Text'], ['Personne', 'Personne', 'Text'], ['Description', 'Description', 'Text']]);
  assert.ok(columns.every(c => c.isFormula === false && !('formula' in c) && !('widgetOptions' in c)), 'aucune formule, aucun choix inventé');
  assert.equal(newTableAction('en-GB', 'UTC')[1], 'Events', 'en anglais, les noms anglais');
  assert.equal(newTableAction(undefined)[2][1].type, 'DateTime:UTC');
});

test('la reconnaissance relie seule les sept rôles de la table créée, en français comme en anglais', () => {
  for (const language of ['fr', 'en']) {
    const columns = newTableAction(language, 'UTC')[2].map(c => col(c.id, c.type, c.label));
    const { mapping } = recognize(columns);
    assert.deepEqual(Object.values(mapping), NEW_TABLE[language].columns.map(([id]) => id), language);
  }
});

test('la fenêtre : la phrase quand aucune table n\'a un titre et une date ; le bouton grisé quand la table existe déjà (casse ignorée)', () => {
  const vide = { Table1: { columns: [col('A', 'Any'), col('B', 'Any')] } };
  assert.deepEqual(newTableOffer(vide, 'fr'), { table: 'Evenements', needed: true, reason: null });
  assert.deepEqual(newTableOffer({}, 'fr'), { table: 'Evenements', needed: true, reason: null }, 'un document sans table');
  const projets = { Projets: { columns: [col('Nom', 'Text'), col('Echeance', 'Date')] } };
  assert.deepEqual(newTableOffer(projets, 'fr'), { table: 'Evenements', needed: false, reason: null }, 'une table convient : le bouton reste, sans la phrase');
  assert.equal(newTableOffer({ evenements: { columns: [col('A', 'Any')] } }, 'fr').reason, 'col.new.exists');
  assert.equal(newTableOffer({ Events: { columns: [] } }, 'en').reason, 'col.new.exists');
  assert.equal(suits([col('Nom', 'Text')]), false, 'un titre sans date');
  assert.equal(suits([col('Jour', 'Date')]), false, 'une date sans titre');
});
