// La fenêtre « Table et colonnes » et « Créer la table Événements » (choix du porteur du 01/12), sur une source d'essai : la proposition, le bouton grisé avec sa raison quand la
// table existe déjà, la création puis « Annuler la création ». Ce que Grist en fait (la table, ses colonnes, sa page) est mesuré dans le labo (test/grist/essais.cjs).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { demarrer } from './banc.mjs';

let banc;
before(async () => { banc = await demarrer(); });
after(async () => { await banc?.arreter(); });

// Une source d'essai : `tables` au départ ; createTable ajoute « Evenements », undoTable la retire. Les appels sont gardés dans globalThis.appels.
async function fenetre(page, tables) {
  await page.evaluate(async depart => {
    const { createColumnsWindow } = await import('/app/columns-window.js');
    const { I18n } = await import('/kit/js/i18n.js');
    const { recognize } = await import('/app/grist/mapping.js');
    const modele = { tables: depart };
    globalThis.appels = [];
    const source = {
      state: { status: 'setup', model: modele, sectionTable: 'Notes', tableId: 'Notes' },
      tables: () => Object.keys(modele.tables),
      columnsOf: id => modele.tables[id]?.columns ?? [],
      propose: id => recognize(modele.tables[id]?.columns ?? []),
      save: async () => ({ ok: true }),
      async createTable(langue, fuseau) {
        globalThis.appels.push(['createTable', langue, typeof fuseau]);
        modele.tables.Evenements = { columns: [['Titre', 'Text'], ['Debut', 'DateTime:UTC'], ['Fin', 'DateTime:UTC']].map(([id, type]) => ({ id, label: id, type, isFormula: false, choices: [] })) };
        return { tableId: 'Evenements' };
      },
      async undoTable(id) { globalThis.appels.push(['undoTable', id]); delete modele.tables[id]; },
    };
    createColumnsWindow({ I18n, source }).open();
  }, tables);
  return page.locator('#app-columns-window');
}

const colonne = (id, type) => ({ id, label: id, type, isFormula: false, choices: [] });

test('sans table qui convienne : la fenêtre le dit ; « Créer la table Événements » la crée et la relie ; « Annuler la création » revient à la table d\'avant', async () => {
  const page = await banc.ouvrir({ largeur: 1100, hauteur: 700 });
  try {
    const win = await fenetre(page, { Notes: { columns: [colonne('Texte', 'Text')] } });
    assert.match(await win.locator('.columns-new').innerText(), /Aucune table de ce document n'a un titre et une date/);
    const creer = win.locator('#col-new');
    assert.match(await creer.getAttribute('title'), /Ajoute à ce document la table Evenements et sa page/);
    await creer.click();
    await win.locator('#col-new-undo').waitFor();
    assert.equal(await win.locator('#col-new-undo').innerText(), 'Annuler la création');
    assert.deepEqual([await win.locator('#col-table').inputValue(), await win.locator('#col-title').inputValue(), await win.locator('#col-start').inputValue()], ['Evenements', 'Titre', 'Debut']);
    await win.locator('#col-new-undo').click();
    await win.locator('.columns-new', { hasText: 'Table Evenements retirée du document.' }).waitFor();
    assert.equal(await win.locator('#col-table').inputValue(), 'Notes');
    assert.deepEqual(await page.evaluate(() => globalThis.appels), [['createTable', 'fr', 'string'], ['undoTable', 'Evenements']]);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('une table qui convient : pas de phrase, le bouton reste ; une table Evenements déjà là : grisé, jamais masqué, et le clic dit pourquoi sans rien créer', async () => {
  const page = await banc.ouvrir({ largeur: 1100, hauteur: 700 });
  try {
    let win = await fenetre(page, { Notes: { columns: [colonne('Nom', 'Text'), colonne('Jour', 'Date')] } });
    assert.doesNotMatch(await win.locator('.columns-new').innerText(), /Aucune table/);
    assert.equal(await win.locator('#col-new').getAttribute('aria-disabled'), 'false');
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.getElementById('app-columns-window')?.remove()); // une fenêtre d'essai à la fois
    win = await fenetre(page, { Notes: { columns: [colonne('Texte', 'Text')] }, Evenements: { columns: [colonne('A', 'Any')] } });
    const creer = win.locator('#col-new');
    assert.equal(await creer.getAttribute('aria-disabled'), 'true');
    await creer.click({ force: true });
    assert.equal(await win.locator('.columns-new .columns-notice[role="status"]:not([hidden])').last().innerText(), 'La table Evenements existe déjà dans ce document : choisissez-la ci-dessus.');
    assert.deepEqual(await page.evaluate(() => globalThis.appels), []);
  } finally {
    await page.contexte.close();
  }
});
