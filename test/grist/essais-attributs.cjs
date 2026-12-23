// L'éditeur d'attributs (retours d'Antoine du 04/12, points 4 et 8) dans un VRAI Grist 1.7.19 : dans « Colonnes et attributs », l'affichage des choix (boutons ou liste avec
// recherche), le filtre à gauche et le type d'un attribut ; gardés sans le bouton « Enregistrer » de Grist, appliqués à la fiche, à la création et au volet.
// Lancer Grist (`sh test/grist/lancer-grist.sh`), puis `node test/grist/essais-attributs.cjs` (CAL_ESSAIS= filtre par nom).
const path = require('node:path');
const assert = require('node:assert/strict');
const { demarrer, creerDocument, ouvrir, menuAgenda, passerDemarrage } = require('./labo.cjs');

const sortie = process.env.CAL_CAPTURES || path.join(__dirname, 'captures');
const filtre = (process.env.CAL_ESSAIS || '').split(',').map(x => x.trim()).filter(Boolean);
const resultats = [];
async function essai(nom, fn) {
  if (filtre.length && !filtre.some(m => nom.includes(m))) return;
  try { await fn(); resultats.push(true); process.stdout.write(`ok   ${nom}\n`); } catch (e) { resultats.push(false); process.stdout.write(`FAIL ${nom}\n     ${String(e.message || e.stack).split('\n').slice(0, 14).join(' | ').slice(0, 1500)}\n`); }
}

const JOUR = 86400;
const auj = new Date();
const minuit = Date.UTC(auj.getFullYear(), auj.getMonth(), auj.getDate()) / 1000;
const VILLES = ['Bordeaux', 'Pessac', 'Talence', 'Mérignac', 'Bègles', 'Gradignan', 'Cenon'];
const evenements = {
  id: 'Evenements',
  colonnes: [
    { id: 'Titre', type: 'Text' }, { id: 'Debut', type: 'DateTime:Europe/Paris' }, { id: 'Fin', type: 'DateTime:Europe/Paris' },
    { id: 'Type', type: 'Choice', widgetOptions: { choices: ['Réunion', 'Atelier'] } },
    { id: 'Ville', type: 'Choice', widgetOptions: { choices: VILLES } },
    { id: 'Public', type: 'ChoiceList', widgetOptions: { choices: ['Élèves', 'Parents'] } },
    { id: 'Code', type: 'Text' },
  ],
  lignes: {
    Titre: ['Forum', 'Conseil'], Debut: [minuit + 9 * 3600, minuit + JOUR + 14 * 3600], Fin: [minuit + 10 * 3600, minuit + JOUR + 15 * 3600],
    Type: ['Atelier', 'Réunion'], Ville: ['Pessac', null], Public: [['L', 'Élèves'], null], Code: ['B12', 'A1'],
  },
};

const etablissements = { id: 'Etablissements', colonnes: [{ id: 'Nom', type: 'Text' }, { id: 'Ville', type: 'Text' }],
  lignes: { Nom: ['Lycée Montaigne', 'Collège Cheverus', 'École Anatole France'], Ville: ['Bordeaux', 'Bordeaux', 'Talence'] } };

(async () => {
  const labo = await demarrer({ largeur: 1100, hauteur: 700 });
  const { page } = labo;
  const shot = nom => page.screenshot({ path: path.join(sortie, `grist-attributs-${nom}.png`) });
  const boutonSave = () => page.locator('[class*="small-btn-save"], [class*="test-btn-save"]').count();
  const options = async doc => {
    const r = await doc.api.appeler(`/docs/${doc.id}/tables/_grist_Views_section/records`);
    const custom = r.corps.records.map(x => JSON.parse(x.fields.options || '{}').customView).filter(Boolean).map(c => JSON.parse(c));
    return custom.find(c => c.widgetOptions)?.widgetOptions ?? null;
  };
  const ligne = async (doc, titre) => (await doc.api.table(doc.id, 'Evenements')).find(l => l.fields.Titre === titre)?.fields ?? null;
  let doc;
  let cadre;
  const ouvrirVolet = async () => { if (!(await cadre.locator('#side').isVisible())) await cadre.click('#app-side-toggle'); await cadre.locator('#side').waitFor(); };

  await essai('« Colonnes et attributs » : Public en liste, Ville laissée en automatique (7 choix : liste), Public hors des filtres ; gardé sans « Enregistrer » de Grist', async () => {
    doc = await creerDocument(labo, { tables: [evenements, etablissements], tableWidget: 'Evenements' });
    cadre = await ouvrir(labo, doc);
    // Depuis la 0.88.0, une vue sans réglage ouvre le démarrage ; « Colonnes et attributs » est au « ⋯ » de l'agenda.
    await passerDemarrage(cadre);
    await (await menuAgenda(cadre, 'columns')).click();
    const fenetre = cadre.locator('#app-setup-window');
    await fenetre.locator('.pp-modal-box').waitFor();
    await fenetre.locator('[data-card="col:Ville"]').click();
    assert.equal(await fenetre.locator('.setup-display [aria-pressed="true"]').getAttribute('data-value'), 'auto');
    // Recette du 04/12 : un grisé dit sa raison juste sous la carte, dans la vue (avant : au bas de la fenêtre).
    await fenetre.locator('[data-card="col:Type"]').click();
    await fenetre.locator('.setup-kind [data-value="tag"]').click({ force: true });
    const raison = fenetre.locator('.setup-detail-reason');
    assert.match(await raison.innerText(), /type/i);
    const [r, corps] = [await raison.boundingBox(), await fenetre.locator('.pp-modal-body').boundingBox()];
    assert.ok(r.y >= corps.y && r.y + r.height <= corps.y + corps.height + 1, JSON.stringify({ r, corps }));
    await shot('raison');
    await fenetre.locator('[data-card="col:Public"]').click();
    await fenetre.locator('.setup-display [data-value="list"]').click();
    await fenetre.locator('.setup-filter').click();
    assert.equal(await fenetre.locator('.setup-filter').getAttribute('aria-checked'), 'false');
    await shot('reglage');
    await fenetre.locator('.pp-modal-primary').click();
    await fenetre.locator('.pp-modal-box').waitFor({ state: 'hidden' });
    const presentation = (await options(doc))?.cal_presentation;
    assert.deepEqual(presentation?.display, { Public: 'list' }, JSON.stringify(presentation));
    assert.ok(Array.isArray(presentation?.side) && !presentation.side.includes('Public') && presentation.side.includes('Ville'), JSON.stringify(presentation));
    assert.equal(await boutonSave(), 0, 'pas de bouton « Enregistrer » dans Grist');
    await ouvrirVolet();
    assert.equal(await cadre.locator('#side .side-section[data-key="attr:Public"]').count(), 0, 'Public n\'est plus un filtre');
    assert.equal(await cadre.locator('#side .side-section[data-key="attr:Ville"]').count(), 1);
  });

  await essai('fiche : Ville en liste avec recherche ; taper « cen » puis cliquer écrit Cenon dans Grist ; Public en liste ; Annuler rend Pessac', async () => {
    await cadre.locator('.cal-evt, .cal-bloc', { hasText: 'Forum' }).first().click();
    const fiche = cadre.locator('.app-bubble[role="dialog"]');
    await fiche.waitFor();
    const ville = fiche.locator('.app-bubble-tag[data-col="Ville"]');
    await ville.locator('.app-panel-value').click();
    await ville.locator('.app-choice-search').fill('cen');
    assert.deepEqual(await ville.locator('.app-choice-option').allTextContents(), ['Cenon']);
    await shot('fiche-liste');
    await ville.locator('[data-choice="Cenon"]').click();
    for (let i = 0; i < 20 && (await ligne(doc, 'Forum')).Ville !== 'Cenon'; i++) await page.waitForTimeout(250);
    assert.equal((await ligne(doc, 'Forum')).Ville, 'Cenon');
    const publics = fiche.locator('.app-bubble-tag[data-col="Public"]');
    await publics.locator('.app-panel-value').click();
    assert.equal(await publics.locator('.app-choice-list').count(), 1, 'Public réglé en liste');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await cadre.click('#app-undo');
    for (let i = 0; i < 20 && (await ligne(doc, 'Forum')).Ville !== 'Pessac'; i++) await page.waitForTimeout(250);
    assert.equal((await ligne(doc, 'Forum')).Ville, 'Pessac');
  });

  await essai('création : Ville et Public en liste ; ce qui est coché part dans la ligne neuve ; Annuler la retire', async () => {
    await cadre.locator('.app-bubble[role="dialog"] [data-tool="x"]').click().catch(() => {});
    await cadre.click('#app-create');
    const bulle = cadre.locator('.app-create');
    await bulle.waitFor();
    assert.equal(await bulle.locator('[data-col="Ville"] .app-choice-list').count(), 1);
    assert.equal(await bulle.locator('[data-col="Public"] .app-choice-list').count(), 1);
    assert.equal(await bulle.locator('[data-col="Type"] .app-chip').count(), 2, 'Type (2 choix) reste en boutons');
    await bulle.locator('[data-col="Ville"] .app-choice-button').click();
    await bulle.locator('[data-col="Ville"] .app-choice-search').fill('bègles');
    await bulle.locator('[data-col="Ville"] .app-choice-search').press('Enter');
    await bulle.locator('[data-col="Public"] .app-choice-button').click();
    await bulle.locator('[data-col="Public"] [data-choice="Parents"]').click();
    await bulle.locator('.app-create-title').fill('Créé en liste');
    await shot('creation-liste');
    await bulle.locator('.app-primary').click();
    for (let i = 0; i < 20 && !(await ligne(doc, 'Créé en liste')); i++) await page.waitForTimeout(250);
    const faite = await ligne(doc, 'Créé en liste');
    assert.deepEqual([faite.Ville, faite.Public], ['Bègles', ['L', 'Parents']]);
    await cadre.click('#app-undo');
    for (let i = 0; i < 20 && (await ligne(doc, 'Créé en liste')); i++) await page.waitForTimeout(250);
    assert.equal(await ligne(doc, 'Créé en liste'), null);
  });

  await essai('rechargé : l\'affichage et les filtres sont relus de la vue', async () => {
    cadre = await ouvrir(labo, doc);
    await cadre.locator('.cal-evt, .cal-bloc', { hasText: 'Forum' }).first().click();
    const publics = cadre.locator('.app-bubble[role="dialog"] .app-bubble-tag[data-col="Public"]');
    await publics.locator('.app-panel-value').click();
    assert.equal(await publics.locator('.app-choice-list').count(), 1);
    await page.keyboard.press('Escape');
    await ouvrirVolet();
    assert.equal(await cadre.locator('#side .side-section[data-key="attr:Public"]').count(), 0);
  });

  await essai('type : Code (Texte) passe en Choix unique, ses valeurs écrites deviennent ses choix ; Annuler rend le Texte', async () => {
    await page.keyboard.press('Escape');
    await (await menuAgenda(cadre, 'columns')).click(); // 0.78.0 : au « ⋯ » de l'agenda, plus dans la roue
    const fenetre = cadre.locator('#app-setup-window');
    await fenetre.locator('.pp-modal-box').waitFor();
    // Code, un Texte, n'est pas un attribut d'office : « Nouvel attribut › Utiliser des colonnes existantes ». Un Texte n'a ni affichage à régler ni filtre : grisés.
    await fenetre.locator('[data-card="new"]').click();
    await fenetre.locator('.setup-tab[data-tab="use"]').click();
    await fenetre.locator('.setup-chip[data-value="Code"]').click();
    await fenetre.locator('#setup-use').click();
    await fenetre.locator('[data-card="col:Code"]').click();
    assert.equal(await fenetre.locator('.setup-display .setup-chip').first().getAttribute('aria-disabled'), 'true', 'un Texte n\'a pas d\'affichage à régler : grisé');
    assert.equal(await fenetre.locator('.setup-filter').getAttribute('aria-disabled'), 'true', 'ni de filtre');
    await fenetre.locator('.setup-kind [data-value="one"]').click();
    assert.equal(await fenetre.locator('.setup-display .setup-chip').first().getAttribute('aria-disabled'), null, 'devenu Choix unique : l\'affichage se règle');
    await shot('type');
    await fenetre.locator('.pp-modal-primary').click();
    await fenetre.locator('.pp-modal-box').waitFor({ state: 'hidden' });
    const colonne = async () => (await doc.api.colonnes(doc.id, 'Evenements')).find(c => c.id === 'Code').fields;
    for (let i = 0; i < 20 && (await colonne()).type !== 'Choice'; i++) await page.waitForTimeout(250);
    const salle = await colonne();
    assert.equal(salle.type, 'Choice');
    assert.deepEqual(JSON.parse(salle.widgetOptions).choices, ['B12', 'A1']);
    assert.equal((await ligne(doc, 'Forum')).Code, 'B12', 'la valeur reste');
    await cadre.click('#app-undo');
    for (let i = 0; i < 20 && (await colonne()).type !== 'Text'; i++) await page.waitForTimeout(250);
    assert.equal((await colonne()).type, 'Text', 'Annuler rend le Texte');
    assert.equal((await ligne(doc, 'Forum')).Code, 'B12');
  });

  // Règle d'interopérabilité d'Antoine (04/12) : les valeurs d'un attribut prises dans une autre table, sans les recopier.
  await essai('valeurs prises dans une table : « Établissement » (Choix unique) pris dans Etablissements, nommé par Nom ; une Référence qui montre les noms ; la fiche et la création choisissent parmi les lignes ; Annuler', async () => {
    await (await menuAgenda(cadre, 'columns')).click(); // 0.78.0 : au « ⋯ » de l'agenda, plus dans la roue
    const fenetre = cadre.locator('#app-setup-window');
    await fenetre.locator('.pp-modal-box').waitFor();
    await fenetre.locator('[data-card="new"]').click();
    await fenetre.locator('.attr-card[data-kind="one"]').click();
    await fenetre.locator('#setup-name').fill('Établissement');
    await fenetre.locator('#setup-name').dispatchEvent('change');
    await fenetre.locator('.setup-linked [data-value="table"]').click();
    await fenetre.locator('#setup-linked-table').selectOption({ label: 'Etablissements' });
    assert.equal(await fenetre.locator('#setup-linked-column option:checked').innerText(), 'Nom');
    assert.match(await fenetre.locator('.setup-linked-note').innerText(), /lignes de « Etablissements »/);
    await shot('valeurs-table');
    await fenetre.locator('.pp-modal-primary').click();
    await fenetre.locator('.pp-modal-box').waitFor({ state: 'hidden', timeout: 15000 });
    const colonne = async () => (await doc.api.colonnes(doc.id, 'Evenements')).find(c => c.fields.label === 'Établissement')?.fields ?? null;
    for (let i = 0; i < 20 && !(await colonne())?.displayCol; i++) await page.waitForTimeout(250);
    const etab = await colonne();
    assert.equal(etab.type, 'Ref:Etablissements');
    assert.ok(etab.visibleCol > 0 && etab.displayCol > 0, JSON.stringify(etab));
    const colId = (await doc.api.colonnes(doc.id, 'Evenements')).find(c => c.fields.label === 'Établissement').id;
    await cadre.locator('.cal-evt, .cal-bloc', { hasText: 'Forum' }).first().click();
    const fiche = cadre.locator('.app-bubble[role="dialog"]');
    const ligneEtab = fiche.locator(`.app-bubble-tag[data-col="${colId}"]`);
    await ligneEtab.locator('.app-panel-value').click();
    assert.deepEqual(await ligneEtab.locator('.app-tag').allTextContents(), ['Collège Cheverus', 'École Anatole France', 'Lycée Montaigne'], 'les lignes, rangées par leur nom');
    await ligneEtab.locator('.app-tag', { hasText: 'Lycée Montaigne' }).click();
    for (let i = 0; i < 20 && (await ligne(doc, 'Forum'))[colId] !== 1; i++) await page.waitForTimeout(250);
    assert.equal((await ligne(doc, 'Forum'))[colId], 1, 'le numéro de la ligne visée');
    assert.match(await cadre.locator('.app-notice').last().innerText(), /Lycée Montaigne/, 'l\'avis dit le nom, pas le numéro');
    await shot('valeurs-table-fiche');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await cadre.click('#app-create');
    const bulle = cadre.locator('.app-create');
    await bulle.waitFor();
    await bulle.locator(`[data-col="${colId}"] .app-chip`, { hasText: 'École Anatole France' }).click();
    await bulle.locator('.app-create-title').fill('Créé avec un établissement');
    await bulle.locator('.app-primary').click();
    for (let i = 0; i < 20 && !(await ligne(doc, 'Créé avec un établissement')); i++) await page.waitForTimeout(250);
    assert.equal((await ligne(doc, 'Créé avec un établissement'))[colId], 3);
    await cadre.click('#app-undo');
    for (let i = 0; i < 20 && (await ligne(doc, 'Créé avec un établissement')); i++) await page.waitForTimeout(250);
    assert.equal(await ligne(doc, 'Créé avec un établissement'), null);
  });

  await essai('aucune violation de la politique de sécurité, aucune erreur de page', async () => {
    assert.deepEqual(labo.violations, []);
  });

  await labo.fermer();
  const echecs = resultats.filter(r => !r).length;
  process.stdout.write(`\n${resultats.length - echecs}/${resultats.length} essais passés\n`);
  process.exit(echecs ? 1 : 0);
})();
