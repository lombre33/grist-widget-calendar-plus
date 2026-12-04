// « Colonnes et attributs » du « ⋯ » d'un agenda (retour d'Antoine du 04/12 midi : « Ajouter un attribut » quitte la roue et le volet) dans un VRAI Grist 1.7.19 : la roue ne porte
// plus que le général ; « Nouvel attribut » crée une Action et un Macro-événement (leurs propres gestes) avec un Texte dans le même « Enregistrer », Annuler les retire,
// Rétablir les recrée ; Personne et Lieu restent grisés avec leur raison (le labo n'a pas GFS) ; « Sert de type » s'ouvre pour un Choix multiple passé en Choix unique.
// Lancer Grist (`sh test/grist/lancer-grist.sh`), puis `node test/grist/essai-nouvel-attribut.cjs`.
const path = require('node:path');
const assert = require('node:assert/strict');
const { demarrer, creerDocument, ouvrir } = require('./labo.cjs');

const sortie = process.env.CAL_CAPTURES || path.join(__dirname, 'captures');
const resultats = [];
async function essai(nom, fn) {
  try { await fn(); resultats.push(true); process.stdout.write(`ok   ${nom}\n`); } catch (e) { resultats.push(false); process.stdout.write(`FAIL ${nom}\n     ${String(e.message || e.stack).split('\n').slice(0, 14).join(' | ').slice(0, 1400)}\n`); }
}

const auj = new Date();
const minuit = Date.UTC(auj.getFullYear(), auj.getMonth(), auj.getDate()) / 1000;
const evenements = { id: 'Evenements', colonnes: [{ id: 'Titre', type: 'Text' }, { id: 'Debut', type: 'DateTime:Europe/Paris' }, { id: 'Fin', type: 'DateTime:Europe/Paris' },
  { id: 'Categorie', type: 'Choice', widgetOptions: { choices: ['Réunion', 'Atelier'] } }, { id: 'Chips', type: 'ChoiceList', widgetOptions: { choices: ['IA', 'Climat'] } }],
  lignes: { Titre: ['Atelier', 'Point'], Debut: [minuit + 9 * 3600, minuit + 11 * 3600], Fin: [minuit + 10 * 3600, minuit + 12 * 3600], Categorie: ['Atelier', 'Réunion'], Chips: [['L', 'IA'], ['L', 'Climat']] } };

(async () => {
  const labo = await demarrer({ largeur: 1100, hauteur: 760 });
  const { page } = labo;
  const shot = nom => page.screenshot({ path: path.join(sortie, `grist-nouvel-attribut-${nom}.png`) });
  const attendre = async (fn, ms = 10000) => { const fin = Date.now() + ms; let v; while (Date.now() < fin) { v = await fn().catch(() => null); if (v) return v; await page.waitForTimeout(250); } return v; };
  let doc;
  let cadre;
  const colonnes = async () => (await doc.api.colonnes(doc.id, 'Evenements')).map(c => c.id);

  await essai('la roue ne porte plus « Colonnes et attributs » ni « Ajouter un attribut » ; le « ⋯ » de l\'agenda porte « Colonnes et attributs… »', async () => {
    doc = await creerDocument(labo, { tables: [evenements], tableWidget: 'Evenements' });
    cadre = await ouvrir(labo, doc);
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'visible' });
    await cadre.click('#app-setup-window .pp-modal-primary');
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'hidden' });
    await cadre.click('#app-settings');
    const roue = await cadre.locator('#app-settings-menu [role^="menuitem"]').evaluateAll(els => els.map(e => e.dataset.id));
    assert.ok(!roue.includes('columns') && !roue.includes('attribute'), JSON.stringify(roue));
    assert.ok(roue.includes('export') && roue.includes('simplify') && roue.includes('trash'), JSON.stringify(roue));
    await page.keyboard.press('Escape');
    if (!(await cadre.locator('#side').isVisible())) await cadre.click('#app-side-toggle');
    assert.equal(await cadre.locator('.side-add-line').count(), 0, 'plus de « + Ajouter un attribut » au pied des rubriques');
    await cadre.locator('.side-agenda-line .side-more').first().click();
    const ligne = cadre.locator('#side-agenda-menu [data-id="columns"]');
    assert.equal(await ligne.getAttribute('aria-disabled'), null);
    await shot('menu-agenda');
    await ligne.click();
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'visible' });
  });

  await essai('« Sert de type » : Chips passé en Choix unique peut servir de type au même « Enregistrer » ; Catégorie est nommée', async () => {
    const fenetre = cadre.locator('#app-setup-window');
    await fenetre.locator('[data-card="col:Chips"]').click();
    assert.equal(await fenetre.locator('.setup-type').getAttribute('aria-disabled'), 'true');
    assert.match(await fenetre.locator(".setup-type-other").innerText(), /Categorie/);
    await fenetre.locator('.setup-kind .setup-chip[data-value="one"]').click();
    assert.equal(await fenetre.locator('.setup-type').getAttribute('aria-disabled'), null);
    await shot('sert-de-type');
    // On ne l'enregistre pas ici : les lignes portent des valeurs, et l'essai suit son cours sur la même table.
    await fenetre.locator('[data-card="col:Chips"]').click();
  });

  await essai('« Nouvel attribut » : Action, Macro-événement et Texte créés d\'un « Enregistrer » ; Personne et Lieu grisés avec leur raison (pas de GFS)', async () => {
    const fenetre = cadre.locator('#app-setup-window');
    await fenetre.locator('[data-card="new"]').click();
    assert.equal(await fenetre.locator('.setup-detail .attr-card').count(), 12);
    for (const sorte of ['person', 'place']) {
      const carte = fenetre.locator(`.setup-detail .attr-card[data-kind="${sorte}"]`);
      await attendre(async () => (await carte.getAttribute('aria-disabled')) === 'true');
      assert.equal(await carte.getAttribute('aria-disabled'), 'true', sorte);
    }
    await fenetre.locator('.setup-detail .attr-card[data-kind="act"]').click();
    await fenetre.locator('#setup-name').fill('Participation');
    await fenetre.locator('#setup-name').press('Tab'); // le nom se prend au « change » : la fenêtre se redessine avant le clic suivant
    await shot('nouvel-attribut-action');
    await fenetre.locator('[data-card="new"]').click();
    await fenetre.locator('.setup-detail .attr-card[data-kind="macro"]').click();
    await fenetre.locator('#setup-name').fill('Macro');
    await fenetre.locator('#setup-name').press('Tab'); // le nom se prend au « change » : la fenêtre se redessine avant le clic suivant
    await fenetre.locator('[data-card="new"]').click();
    await fenetre.locator('.setup-detail .attr-card[data-kind="text"]').click();
    await fenetre.locator('#setup-name').fill('Note');
    await fenetre.locator('#setup-name').press('Tab'); // le nom se prend au « change » : la fenêtre se redessine avant le clic suivant
    await fenetre.locator('.pp-modal-primary').click();
    await fenetre.locator('.pp-modal-box').waitFor({ state: 'hidden', timeout: 30000 });
    const apres = await attendre(async () => { const c = await colonnes(); return c.includes('Macro') && c.includes('Note') ? c : null; });
    assert.ok(apres, JSON.stringify(await colonnes()));
    assert.ok(apres.some(id => /^Participation/.test(id)), `les colonnes de l'Action : ${JSON.stringify(apres)}`);
    assert.ok((await doc.api.appeler(`/docs/${doc.id}/tables`)).corps.tables.some(t => t.id === 'Calendrier_Macros'), 'la table des macros naît avec le premier Macro-événement');
    const macro = (await doc.api.colonnes(doc.id, 'Evenements')).find(c => c.id === 'Macro');
    assert.equal(macro.fields.type, 'Ref:Calendrier_Macros');
  });

  await essai('Annuler retire les colonnes (Action, Macro-événement, Texte) ; Rétablir les recrée', async () => {
    await cadre.click('#app-undo');
    const parties = await attendre(async () => { const c = await colonnes(); return !c.includes('Macro') && !c.includes('Note') && !c.some(id => /^Participation/.test(id)) ? c : null; });
    assert.ok(parties, `retirées : ${JSON.stringify(await colonnes())}`);
    await cadre.click('#app-redo');
    const revenues = await attendre(async () => { const c = await colonnes(); return c.includes('Macro') && c.includes('Note') && c.some(id => /^Participation/.test(id)) ? c : null; });
    assert.ok(revenues, `recréées : ${JSON.stringify(await colonnes())}`);
  });

  await essai('aucune violation de la politique de sécurité', async () => {
    assert.deepEqual(labo.violations, []);
  });

  await labo.fermer();
  const echecs = resultats.filter(r => !r).length;
  process.stdout.write(`\n${resultats.length - echecs}/${resultats.length} essais passés\n`);
  process.exit(echecs ? 1 : 0);
})();
