// La fenêtre unique « Colonnes et attributs » (retours d'Antoine du 03/12) sur une source d'essai : « Créer la table Événements » (choix du porteur du 01/12), le bouton grisé avec
// sa raison quand la table existe déjà, la création puis « Annuler la création » ; les cartes, le détail, l'aperçu qu'on réordonne, Enregistrer. Ce que Grist en fait (la table,
// ses colonnes, sa page) est mesuré dans le labo (test/grist/essais.cjs).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { demarrer } from './banc.mjs';

let banc;
before(async () => { banc = await demarrer(); });
after(async () => { await banc?.arreter(); });

// Une source d'essai : `tables` au départ ; createTable ajoute « Evenements », undoTable la retire. Les appels sont gardés dans globalThis.appels.
// annuaires, lieux : ce que GFS dit (`directories()`, `places()`), ou 'absent' (l'app seule) ; ready : la source est prête (une Action, un Macro-événement s'y créent).
async function fenetre(page, tables, { attributs = [], lignes = [], annuaires = 'absent', lieux = 'absent', prete = false } = {}) {
  await page.evaluate(async ([depart, attributs, lignes, annuaires, lieux, prete]) => {
    const { createSetupWindow } = await import('/app/setup/setup-window.js');
    const { I18n } = await import('/kit/js/i18n.js');
    const { recognize } = await import('/app/grist/mapping.js');
    const modele = { tables: depart };
    globalThis.appels = [];
    const source = {
      state: { status: prete ? 'ready' : 'setup', model: modele, sectionTable: 'Notes', tableId: 'Notes', rows: lignes },
      ...(prete ? { addSpecial: async () => ({ colId: 'x' }) } : {}),
      attributeOrder: () => ({ ids: attributs, saved: true }),
      tableRows: async () => lignes,
      async saveSetup(brouillon) { globalThis.appels.push(['saveSetup', JSON.parse(JSON.stringify(brouillon))]); return { undo: async () => {}, redo: async () => {} }; },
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
    const reponse = liste => async () => { if (liste === 'absent') throw new Error('GFS absent'); return liste; };
    createSetupWindow({ I18n, source, directories: reponse(annuaires), places: reponse(lieux), onSaved: fait => globalThis.appels.push(['onSaved', typeof fait.undo]) }).open();
  }, [tables, attributs, lignes, annuaires, lieux, prete]);
  return page.locator('#app-setup-window');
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
    const carte = role => win.locator(`[data-card="role:${role}"]`).getAttribute('data-col');
    assert.deepEqual([await win.locator('#setup-table').getAttribute('data-table'), await carte('title'), await carte('start')], ['Evenements', 'Titre', 'Debut']);
    await win.locator('#col-new-undo').click();
    await win.locator('.columns-new', { hasText: 'Table Evenements retirée du document.' }).waitFor();
    assert.equal(await win.locator('#setup-table').getAttribute('data-table'), 'Notes');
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
    await page.evaluate(() => document.getElementById('app-setup-window')?.remove()); // une fenêtre d'essai à la fois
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

const rdv = { Notes: { columns: [colonne('Titre', 'Text'), colonne('Debut', 'DateTime:UTC'), colonne('Note', 'Text'), { ...colonne('Theme', 'ChoiceList'), label: 'Thème', choices: [{ value: 'Soins' }, { value: 'Achats' }] }, colonne('Budget', 'Numeric'), colonne('Rang', 'Int')] } };
const lignesRdv = [{ id: 1, Titre: 'Comité', Debut: 1, Theme: ['L', 'Soins'], Budget: 4 }];

test('à 700 × 400 : l\'essentiel et les attributs en cartes, sans défilement horizontal ; une colonne qui ne convient pas reste grisée et dit pourquoi au clic', async () => {
  const page = await banc.ouvrir({ largeur: 700, hauteur: 400 });
  try {
    const win = await fenetre(page, rdv, { attributs: ['Theme', 'Budget'], lignes: lignesRdv });
    await win.locator('.pp-modal-box').waitFor();
    assert.match(await win.locator('#app-setup-title').innerText(), /Agenda « Notes »/);
    // Maquette A+ (04/12) : à 700 × 400, la liste des champs et le réglage côte à côte ; l'aperçu passe sous « Aperçu », dans l'en-tête.
    assert.deepEqual(await win.locator('.setup-li-group').first().locator('.setup-card-name').allInnerTexts(), ['Titre', 'Début', 'Fin', 'Lieu', 'Personne', 'Description']);
    assert.deepEqual(await win.locator('.setup-grid .setup-card-name').allInnerTexts(), ['Thème', 'Budget']);
    assert.equal(await win.locator('[data-card="new"]').innerText(), 'Nouvel attribut');
    assert.equal(await win.locator('.setup-a > .setup-preview').isVisible(), false);
    assert.equal(await win.locator('.setup-pv-open').isVisible(), true);
    const corps = win.locator('.pp-modal-body');
    for (const zone of ['.pp-modal-body', '.setup-list', '.setup-editor']) assert.equal(await win.locator(zone).evaluate(el => el.scrollWidth <= el.clientWidth), true, `${zone} : pas de défilement horizontal`);
    await win.locator('[data-card="role:start"]').click();
    const note = win.locator('.setup-chip[data-value="Note"]');
    assert.equal(await note.getAttribute('aria-disabled'), 'true', 'grisée, jamais masquée');
    await note.click({ force: true });
    assert.match(await win.locator('.setup-detail-reason').innerText(), /type qui ne convient pas/);
    // Recette du 04/12 : la raison d'un grisé s'écrivait au bas de la fenêtre, hors de la vue ; elle est juste sous la carte, et visible après le clic.
    const visible = async () => { const [r, c] = [await win.locator('.setup-detail-reason').boundingBox(), await corps.boundingBox()]; return r.y >= c.y && r.y + r.height <= c.y + c.height + 1; };
    assert.ok(await visible(), 'la raison est dans la vue');
    await win.locator('[data-card="col:Budget"]').click();
    for (const [quoi, attendu] of [['.setup-display .setup-chip[data-value="list"]', /attributs à choix/], ['.setup-type', /Choix unique/]]) {
      await win.locator(quoi).click({ force: true });
      assert.match(await win.locator('.setup-detail-reason').innerText(), attendu, quoi);
      assert.ok(await visible(), `${quoi} : la raison est dans la vue`);
    }
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('l\'aperçu de la fiche : Alt + flèche haut déplace un attribut ; renommer, ajouter une colonne existante, puis Enregistrer remet le brouillon à la source', async () => {
  const page = await banc.ouvrir({ largeur: 1100, hauteur: 700 });
  try {
    const win = await fenetre(page, rdv, { attributs: ['Theme', 'Budget'], lignes: lignesRdv });
    // L'aperçu est la vraie fiche d'un événement de la table (maquette A+ du 04/12), à droite de la liste et du réglage.
    const fiche = win.locator('.setup-preview .setup-fiche');
    await fiche.locator('.app-bubble-title', { hasText: 'Comité' }).waitFor();
    const noms = () => fiche.locator('.app-panel-row .app-panel-label').allTextContents();
    assert.deepEqual(await noms(), ['Thème', 'Budget']);
    assert.equal(await win.locator('.app-win-note').innerText(), 'Rien à enregistrer pour l\'instant.');
    await win.locator('[data-card="col:Budget"]').focus();
    await page.keyboard.press('Alt+ArrowUp');
    assert.deepEqual(await win.locator('.setup-grid .setup-card-name').allInnerTexts(), ['Budget', 'Thème']);
    assert.deepEqual(await noms(), ['Budget', 'Thème'], 'la fiche suit');
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.card), 'col:Budget', 'le focus suit la ligne déplacée');
    assert.equal(await win.locator('.app-win-note').innerText(), 'À l\'enregistrement : nouvel ordre de la fiche.');
    await win.locator('[data-card="col:Theme"]').click();
    await win.locator('#setup-name').fill('Thèmes');
    await win.locator('#setup-name').press('Tab');
    await win.locator('[data-card="new"]').click();
    await win.locator('.setup-tab[data-tab="use"]').click();
    await win.locator('.setup-chip[data-value="Rang"]').click();
    await win.locator('#setup-use').click();
    assert.deepEqual(await noms(), ['Budget', 'Thèmes', 'Rang']);
    assert.match(await win.locator('.app-win-note').innerText(), /^À l'enregistrement : « Thème » renommé en « Thèmes » ; nouvel ordre de la fiche/);
    await win.locator('.pp-modal-primary').click();
    await win.locator('.pp-modal-box').waitFor({ state: 'hidden' });
    const [[nom, brouillon], [dit, undo]] = await page.evaluate(() => globalThis.appels);
    assert.equal(nom, 'saveSetup');
    assert.deepEqual([brouillon.tableId, brouillon.attributes, brouillon.edits], ['Notes', ['Budget', 'Theme', 'Rang'], { Theme: { label: 'Thèmes' } }]);
    assert.deepEqual([dit, undo], ['onSaved', 'function'], 'Annuler et Rétablir passent à la pile');
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

// Retour d'Antoine du 04/12 midi : « pourquoi "sert de type" est grisé sur mes attributs ? ». Chips passé de Choix multiple à Choix unique restait grisé jusqu'à « Enregistrer » ;
// la case s'ouvre au même geste, la note nomme l'attribut qui sert de type aujourd'hui, et « Enregistrer » envoie le nouveau type avec la nouvelle sorte.
test('« Sert de type » : Chips passé en Choix unique peut servir de type sans enregistrer d\'abord ; la note nomme « Catégorie »', async () => {
  const page = await banc.ouvrir({ largeur: 700, hauteur: 400 });
  try {
    const tables = { Notes: { columns: [colonne('Titre', 'Text'), colonne('Debut', 'DateTime:UTC'), { ...colonne('Categorie', 'Choice'), label: 'Catégorie', choices: [{ value: 'Réunion' }] },
      { ...colonne('Chips', 'ChoiceList'), choices: [{ value: 'IA' }, { value: 'Climat' }] }] } };
    const win = await fenetre(page, tables, { attributs: ['Categorie', 'Chips'], lignes: [{ id: 1, Titre: 'A', Debut: 1, Chips: ['L', 'IA'] }, { id: 2, Titre: 'B', Debut: 2, Chips: ['L', 'Climat'] }] });
    await win.locator('[data-card="col:Chips"]').click();
    const caseType = win.locator('.setup-type');
    assert.equal(await caseType.getAttribute('aria-disabled'), 'true', 'en Choix multiple, grisée');
    assert.equal(await win.locator('.setup-type-other').innerText(), '« Catégorie » sert de type aujourd\'hui.');
    await win.locator('.setup-kind .setup-chip[data-value="one"]').click();
    assert.equal(await caseType.getAttribute('aria-disabled'), null, 'passée en Choix unique, la case s\'ouvre sans enregistrer');
    assert.match(await win.locator('.setup-type-other').innerText(), /« Catégorie » sert de type aujourd'hui : un seul attribut le peut, le cocher ici le remplace\./);
    await caseType.click();
    assert.equal(await caseType.getAttribute('aria-checked'), 'true');
    assert.equal(await win.locator('.setup-type-other').count(), 0, 'la note part quand il sert de type');
    await win.locator('.pp-modal-primary').click();
    await win.locator('.pp-modal-box').waitFor({ state: 'hidden' });
    const [[nom, brouillon]] = await page.evaluate(() => globalThis.appels);
    assert.equal(nom, 'saveSetup');
    assert.equal(brouillon.mapping.color, 'Chips');
    assert.equal(brouillon.edits.Chips.kind, 'one');
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

// Retour d'Antoine du 04/12 midi : « Ajouter un attribut » quitte la roue et le volet ; « Nouvel attribut » de l'agenda propose toutes les sortes (Personne, Lieu, Action,
// Macro-événement), grisées avec leur raison tant que GFS ne dit rien, jamais masquées.
test('« Nouvel attribut » : douze sortes, Personne et Lieu grisés hors de GFS avec leur raison ; avec GFS, la table dite, un Lieu créé part dans Enregistrer', async () => {
  const page = await banc.ouvrir({ largeur: 700, hauteur: 400 });
  try {
    const avecNumeros = { Notes: { columns: rdv.Notes.columns.map((c, i) => ({ ...c, ref: 10 + i })) } };
    const win = await fenetre(page, avecNumeros, { annuaires: [{ nom: 'Annuaire', table: 'Notes', colonneNom: 'Titre' }], lieux: [{ nom: 'Lieux', table: 'Notes', colonneNom: 'Titre' }], prete: true,
      attributs: ['Theme'], lignes: lignesRdv });
    await win.locator('[data-card="new"]').click();
    assert.equal(await win.locator('.setup-detail .attr-card').count(), 12, 'toutes les sortes');
    await page.waitForFunction(() => !document.querySelector('#app-setup-window .attr-card[data-kind="place"] .attr-card-badge'));
    for (const sorte of ['person', 'place', 'act', 'macro']) assert.equal(await win.locator(`.setup-detail .attr-card[data-kind="${sorte}"]`).getAttribute('aria-disabled'), null, sorte);
    await win.locator('.setup-detail .attr-card[data-kind="place"]').click();
    assert.equal(await win.locator('#setup-name').inputValue(), 'Lieu');
    assert.equal(await win.locator('.attr-directory').innerText(), 'Lieux\nLieux');
    assert.equal(await win.locator('#setup-name').getAttribute('type'), 'text');
    await win.locator('.pp-modal-primary').click();
    await win.locator('.pp-modal-box').waitFor({ state: 'hidden' });
    const [[nom, brouillon]] = await page.evaluate(() => globalThis.appels);
    assert.equal(nom, 'saveSetup');
    assert.deepEqual(brouillon.created.map(c => [c.template.id, c.name, c.directory.table]), [['place', 'Lieu', 'Notes']]);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('« Nouvel attribut » hors de GFS ou sans source prête : Personne, Lieu, Action et Macro-événement grisés, la raison dite sous la grille au clic, rien n\'est créé', async () => {
  const page = await banc.ouvrir({ largeur: 700, hauteur: 400 });
  try {
    const win = await fenetre(page, rdv, { attributs: ['Theme'], lignes: lignesRdv });
    await win.locator('[data-card="new"]').click();
    await page.waitForFunction(() => document.querySelector('#app-setup-window .attr-card[data-kind="place"] .attr-card-badge')?.textContent !== 'Vérification…');
    const attendu = { person: /annuaire/i, place: /lieux/i, act: /agenda lit déjà/, macro: /agenda lit déjà/ };
    for (const [sorte, motif] of Object.entries(attendu)) {
      const carte = win.locator(`.setup-detail .attr-card[data-kind="${sorte}"]`);
      assert.equal(await carte.getAttribute('aria-disabled'), 'true', sorte);
      await carte.click({ force: true });
      assert.match(await win.locator('.setup-detail-reason').innerText(), motif, sorte);
    }
    assert.equal(await win.locator('#setup-name').count(), 0, 'rien n\'est choisi');
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

// Défaut vu pendant l'essai du 04/12 : taper un nom puis cliquer tout de suite une autre carte perdait le clic (la fenêtre se redessinait quand le nom était pris, entre l'appui et
// le relâchement de la souris).
test('taper un nom puis cliquer directement une autre carte : le clic compte, et le nom est gardé', async () => {
  const page = await banc.ouvrir({ largeur: 700, hauteur: 400 });
  try {
    const win = await fenetre(page, rdv, { attributs: ['Theme', 'Budget'], lignes: lignesRdv });
    await win.locator('[data-card="col:Theme"]').click();
    await win.locator('#setup-name').fill('Thèmes');
    await win.locator('[data-card="col:Budget"]').click();
    assert.equal(await win.locator('#setup-name').inputValue(), 'Budget', 'la carte cliquée est choisie');
    assert.match(await win.locator('[data-card="col:Theme"] .setup-card-name').innerText(), /Thèmes/, 'le nom tapé est gardé et montré');
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

// Défaut vu en recette (04/12) : « Enregistrer » avec un nom déjà pris écrivait sa raison au bas du corps qui défile, hors de la fenêtre : le clic paraissait mort.
test('« Enregistrer » refusé (nom déjà pris) : la raison s\'amène dans la vue, à 700 × 400', async () => {
  const page = await banc.ouvrir({ largeur: 700, hauteur: 400 });
  try {
    const win = await fenetre(page, rdv, { attributs: ['Theme', 'Budget'], lignes: lignesRdv });
    await win.locator('[data-card="new"]').click();
    await win.locator('.setup-detail .attr-card[data-kind="text"]').click();
    await win.locator('#setup-name').fill('Budget');
    await win.locator('#setup-name').press('Tab');
    await win.locator('.pp-modal-primary').click({ force: true });
    // Maquette A+ : le refus se dit dans le pied, à côté du bouton, à la place de ce qui sera écrit.
    const raison = win.locator('.app-win-note.is-error');
    assert.match(await raison.innerText(), /existe déjà/);
    assert.equal(await raison.getAttribute('role'), 'alert');
    const [r, c] = [await raison.boundingBox(), await win.locator('.pp-modal-box').boundingBox()];
    assert.ok(r.y >= c.y && r.y + r.height <= c.y + c.height + 1, JSON.stringify({ r, c }));
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

// Retour d'Antoine du 10/12/2026 : « Enregistrer » sur une table dont le Titre et le Début ne se devinent pas disait « Choisissez une colonne pour {role}. » en rouge dans le pied.
// Le pied nomme maintenant le champ, la ligne du champ s'ouvre dans le réglage, le clavier va à son premier choix.
test('« Enregistrer » avec un Titre ou un Début qui manque : le pied nomme le champ (jamais « {role} »), son réglage s\'ouvre et le clavier y va, en français et en anglais', async () => {
  const page = await banc.ouvrir({ largeur: 1100, hauteur: 700 });
  try {
    const win = await fenetre(page, { Notes: { columns: [colonne('Cree_le', 'DateTime:UTC'), colonne('Modifie_le', 'DateTime:UTC'), colonne('Chiffre', 'Numeric')] } });
    const pied = win.locator('.app-win-note');
    assert.equal(await win.locator('.pp-modal-primary').getAttribute('aria-disabled'), 'true', 'Enregistrer est grisé tant que le Titre manque');
    assert.equal(await win.locator('.pp-modal-primary').getAttribute('title'), 'Choisissez une colonne pour le champ « Titre ».', 'l\'infobulle nomme le champ aussi');
    assert.equal(await win.locator('[data-card="role:title"]').getAttribute('title'), 'Choisissez une colonne pour le champ « Titre ».', 'et la ligne du champ');
    await win.locator('.pp-modal-primary').click({ force: true });
    const texte = await pied.innerText();
    assert.equal(texte, 'Choisissez une colonne pour le champ « Titre ».');
    assert.doesNotMatch(texte, /[{}]/);
    assert.equal(await pied.getAttribute('role'), 'alert');
    assert.equal(await win.locator('[data-card="role:title"]').getAttribute('aria-pressed'), 'true', 'la ligne du champ manquant est choisie : son réglage s\'ouvre');
    assert.equal(await win.locator('.setup-editor-title').innerText(), 'Titre');
    assert.equal(await win.locator('.setup-chip').first().evaluate(el => el === document.activeElement || el.getAttribute('aria-disabled') === 'true'), true);
    assert.deepEqual(await page.evaluate(() => globalThis.appels), [], 'rien n\'est écrit');
    // Le Début ensuite : le même refus, pour l'autre champ, en anglais.
    await page.evaluate(() => document.getElementById('app-setup-window')?.remove());
    const anglais = await banc.ouvrir({ largeur: 1100, hauteur: 700, langue: 'en' });
    try {
      await anglais.evaluate(async () => { (await import('/kit/js/i18n.js')).I18n.setLanguage('en'); });
      const w2 = await fenetre(anglais, { Notes: { columns: [colonne('Nom', 'Text'), colonne('Chiffre', 'Numeric')] } });
      await w2.locator('[data-card="role:start"]').click();
      await w2.locator('.pp-modal-primary').click({ force: true });
      assert.equal(await w2.locator('.app-win-note').innerText(), 'Choose a column for the "Start" field.');
    } finally { await anglais.contexte.close(); }
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});
