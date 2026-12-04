// « Créé par » et « Mis à la corbeille par » (app/provenance/, demande d'Antoine du 04/12/2026, choix « Oui, partout ») dans un VRAI Grist, seul (sans GFS), avec deux personnes :
// la propriétaire (administration de l'agenda) et un éditeur (contributeur). Grist remplit les colonnes par leurs formules déclenchées ; la fiche et la corbeille ne les montrent
// qu'à la propriétaire. Un agenda d'avant la 0.65.0 (Calendrier_Events sans « Créé par ») : la colonne naît au premier « Créer », Annuler la retire, Rétablir la recrée.
// Le Grist à deux personnes du labo des droits (port 8485, voir test/grist/essai-droits.cjs pour le lancer), puis `node test/grist/essai-provenance.cjs`.
process.env.CAL_GRIST ||= 'http://localhost:8485';
process.env.CAL_CSP_GRIST = '1';
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { serveur, creerDocument, ouvrir, api, GRIST } = require('./labo.cjs');

const sortie = process.env.CAL_CAPTURES || path.join(__dirname, 'captures');
const resultats = [];
async function essai(nom, fn) {
  try { await fn(); resultats.push(true); process.stdout.write(`ok   ${nom}\n`); } catch (e) { resultats.push(false); process.stdout.write(`FAIL ${nom}\n     ${String(e.message || e.stack).split('\n').slice(0, 14).join(' | ').slice(0, 1500)}\n`); }
}

const auj = new Date();
const minuit = Date.UTC(auj.getFullYear(), auj.getMonth(), auj.getDate()) / 1000;
const vue = { id: 'Evenements', colonnes: [{ id: 'Titre', type: 'Text' }, { id: 'Debut', type: 'DateTime:Europe/Paris' }, { id: 'Fin', type: 'DateTime:Europe/Paris' }],
  lignes: { Titre: ['Atelier'], Debut: [minuit + 9 * 3600], Fin: [minuit + 10 * 3600] } };
const WHO = '(u"%s <%s>" % (user.Name, user.Email)) if user.Name and user.Name != user.Email else user.Email';

async function personne(navigateur, widget, email) {
  const contexte = await navigateur.newContext({ viewport: { width: 1100, height: 760 }, locale: 'fr-FR' });
  const plugin = await (await fetch(`${GRIST}/grist-plugin-api.js`)).text();
  await contexte.route('https://docs.getgrist.com/grist-plugin-api.js', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: plugin }));
  const page = await contexte.newPage();
  const erreurs = [];
  page.on('pageerror', e => erreurs.push(`erreur de page : ${e.message}`));
  await page.goto(`${GRIST}/test/login?username=${encodeURIComponent(email)}&name=${encodeURIComponent(email.split('@')[0])}&next=${encodeURIComponent(`${GRIST}/o/docs/`)}`);
  await page.waitForFunction(async () => (await (await fetch('/o/docs/api/orgs/docs/workspaces')).json())?.[0]?.id, null, { timeout: 30000 });
  return { contexte, page, erreurs, widget };
}

(async () => {
  const s = await serveur();
  const widget = `http://localhost:${s.address().port}/index.html`;
  const navigateur = await chromium.launch();
  const attendre = async (page, fn, ms = 15000) => { const fin = Date.now() + ms; let v; while (Date.now() < fin) { v = await fn().catch(() => null); if (v) return v; await page.waitForTimeout(250); } return v; };
  const proprio = await personne(navigateur, widget, 'proprio@example.test');
  const editeur = await personne(navigateur, widget, 'editeur@example.test');
  let doc;
  const ligne = async titre => (await doc.api.table(doc.id, 'Calendrier_Events')).find(l => l.fields.Title === titre)?.fields ?? null;
  const meta = async colId => (await doc.api.table(doc.id, '_grist_Tables_column')).find(r => r.fields.colId === colId)?.fields ?? null;
  const evt = (cadre, titre) => cadre.locator('.cal-evt, .cal-bloc, .cal-carte, .cal-agenda-ligne, .cal-agenda-carte', { hasText: titre }).first();
  async function creer(qui, cadre, titre) {
    await cadre.click('#app-create');
    const bulle = cadre.locator('.app-create');
    await bulle.waitFor();
    await bulle.locator('.app-create-title').fill(titre);
    await bulle.locator('.app-primary').click();
    assert.ok(await attendre(qui.page, async () => ligne(titre)), `« ${titre} » créé`);
  }
  async function fiche(cadre, titre) {
    await cadre.locator('body').press('5'); // la vue Liste
    await evt(cadre, titre).waitFor().catch(async error => { await cadre.page().screenshot({ path: path.join(sortie, 'grist-provenance-echec.png') }); throw error; });
    await evt(cadre, titre).click();
    const carte = cadre.locator('.app-event-card');
    await carte.waitFor();
    return carte;
  }
  async function corbeille(qui, cadre) {
    await cadre.click('#app-settings');
    await cadre.locator('#app-settings-menu [data-id="trash"]').click();
    const fenetre = cadre.locator('#app-trash-window .pp-modal-box');
    await fenetre.waitFor();
    return fenetre;
  }

  await essai('la propriétaire crée un agenda : « Créé par » naît avec Calendrier_Events (formule déclenchée, marquée) ; son événement porte son nom ; la fiche le dit', async () => {
    doc = await creerDocument(proprio, { nom: 'Provenance', tables: [vue], tableWidget: 'Evenements' });
    const cadre = await ouvrir(proprio, doc);
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'visible' });
    await cadre.click('#app-setup-window .pp-modal-primary');
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'hidden' });
    if (!(await cadre.locator('#side').isVisible())) await cadre.click('#app-side-toggle');
    await cadre.click('.side-add-agenda');
    await cadre.locator('#side-add-agenda-menu [data-id="new"]').click();
    const win = cadre.locator('#app-agenda-window');
    await win.locator('#agenda-template [data-template="agenda-simple"]').click();
    await win.locator('#agenda-name').fill('Équipe');
    await win.locator('#agenda-examples').uncheck();
    await win.locator('.pp-modal-primary').click();
    await win.locator('.pp-modal-box').waitFor({ state: 'hidden', timeout: 30000 });
    const col = await meta('CreatedBy');
    assert.ok(col, 'la colonne existe');
    assert.deepEqual([col.label, col.isFormula, col.formula, col.recalcWhen, JSON.parse(col.widgetOptions).calProvenance], ['Créé par', false, WHO, 0, 'created']);
    await creer(proprio, cadre, 'Comité');
    assert.equal((await ligne('Comité')).CreatedBy, 'proprio <proprio@example.test>', 'Grist écrit la personne');
    const carte = await fiche(cadre, 'Comité');
    await attendre(proprio.page, async () => (await carte.locator('.app-bubble-origin').count()) === 1);
    assert.equal(await carte.locator('.app-bubble-origin').innerText(), 'Créé par proprio');
    assert.equal(await carte.locator('.app-bubble-origin').getAttribute('title'), 'proprio@example.test');
    await proprio.page.screenshot({ path: path.join(sortie, 'grist-provenance-fiche.png') });
    // La première corbeille : les deux colonnes dans le même lot, la personne écrite par Grist.
    await carte.locator('[data-tool="trash"]').click();
    const avis = cadre.locator('.app-notice', { hasText: 'mis à la corbeille' });
    await avis.waitFor();
    assert.match(await avis.innerText(), /colonnes « Supprimé le » et « Mis à la corbeille par » ajoutées/);
    assert.ok(await attendre(proprio.page, async () => (await ligne('Comité'))?.DeletedBy === 'proprio <proprio@example.test>'), JSON.stringify(await ligne('Comité')));
    const by = await meta('DeletedBy');
    assert.deepEqual([by.label, by.recalcWhen, JSON.parse(by.widgetOptions).calProvenance], ['Mis à la corbeille par', 2, 'deleted']);
    const fenetre = await corbeille(proprio, cadre);
    assert.equal(await fenetre.locator('.trash-item', { hasText: 'Comité' }).locator('.trash-by').innerText(), 'Mis à la corbeille par proprio');
    await proprio.page.screenshot({ path: path.join(sortie, 'grist-provenance-corbeille.png') });
    await fenetre.locator('.trash-item', { hasText: 'Comité' }).locator('[data-trash="restore"]').click();
    assert.ok(await attendre(proprio.page, async () => (await ligne('Comité'))?.DeletedAt === null), 'restauré');
    assert.equal((await ligne('Comité')).DeletedBy, '', 'la personne se vide avec la date');
    await proprio.page.keyboard.press('Escape');
    assert.deepEqual(proprio.erreurs, []);
  });

  await essai('l\'éditeur (contributeur) crée et met à la corbeille : Grist écrit son nom ; ni la fiche ni la corbeille ne le lui montrent', async () => {
    const partage = await api(proprio.page).appeler(`/docs/${doc.id}/access`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ delta: { users: { 'editeur@example.test': 'editors' } } }) });
    assert.equal(partage.statut, 200, JSON.stringify(partage.corps));
    const cadre = await ouvrir(editeur, doc); // la vue retient l'agenda ouvert par la propriétaire (`cal_agenda`)
    await creer(editeur, cadre, 'Atelier éditeur');
    await creer(editeur, cadre, 'Brouillon éditeur');
    assert.equal((await ligne('Atelier éditeur')).CreatedBy, 'editeur <editeur@example.test>');
    const carte = await fiche(cadre, 'Atelier éditeur');
    await editeur.page.waitForTimeout(1500); // la preuve du propriétaire (403) est rendue
    assert.equal(await carte.locator('.app-bubble-origin').count(), 0, 'un contributeur ne voit pas qui a créé');
    await editeur.page.keyboard.press('Escape');
    const brouillon = await fiche(cadre, 'Brouillon éditeur');
    await brouillon.locator('[data-tool="trash"]').click();
    assert.ok(await attendre(editeur.page, async () => (await ligne('Brouillon éditeur'))?.DeletedBy === 'editeur <editeur@example.test>'));
    const fenetre = await corbeille(editeur, cadre);
    await fenetre.locator('.trash-item', { hasText: 'Brouillon éditeur' }).waitFor();
    assert.equal(await fenetre.locator('.trash-by').count(), 0, 'un contributeur ne voit pas qui a mis à la corbeille');
    await editeur.page.screenshot({ path: path.join(sortie, 'grist-provenance-editeur.png') });
    await editeur.page.keyboard.press('Escape');
    assert.deepEqual(editeur.erreurs, []);
  });

  await essai('la propriétaire relit : « Créé par editeur » dans la fiche, « Mis à la corbeille par editeur » dans la corbeille', async () => {
    const cadre = await ouvrir(proprio, doc);
    const carte = await fiche(cadre, 'Atelier éditeur');
    assert.ok(await attendre(proprio.page, async () => (await carte.locator('.app-bubble-origin').innerText()) === 'Créé par editeur'));
    await proprio.page.keyboard.press('Escape');
    const fenetre = await corbeille(proprio, cadre);
    assert.equal(await fenetre.locator('.trash-item', { hasText: 'Brouillon éditeur' }).locator('.trash-by').innerText(), 'Mis à la corbeille par editeur');
    await proprio.page.keyboard.press('Escape');
  });

  await essai('un agenda d\'avant la 0.65.0 : « Créé par » naît au premier « Créer », avec le nom ; Annuler retire la ligne et la colonne ; Rétablir les recrée', async () => {
    await doc.api.actions(doc.id, [['RemoveColumn', 'Calendrier_Events', 'CreatedBy']]);
    const cadre = await ouvrir(proprio, doc);
    await evt(cadre, 'Comité').waitFor().catch(() => {});
    await cadre.click('#app-create');
    const bulle = cadre.locator('.app-create');
    await bulle.waitFor();
    await bulle.locator('.app-create-title').fill('Revue');
    await bulle.locator('.app-primary').click();
    const avis = cadre.locator('.app-notice', { hasText: 'Revue' });
    await avis.waitFor();
    assert.match(await avis.innerText(), /colonne « Créé par » ajoutée/);
    assert.ok(await attendre(proprio.page, async () => (await ligne('Revue'))?.CreatedBy === 'proprio <proprio@example.test>'), JSON.stringify(await ligne('Revue')));
    assert.equal((await ligne('Atelier éditeur')).CreatedBy, '', 'pas de nom inventé pour une ligne d\'avant');
    await cadre.click('#app-undo');
    assert.ok(await attendre(proprio.page, async () => !(await ligne('Revue')) && !(await meta('CreatedBy'))), 'la ligne et la colonne repartent');
    await cadre.click('#app-redo');
    assert.ok(await attendre(proprio.page, async () => (await ligne('Revue'))?.CreatedBy === 'proprio <proprio@example.test>'), 'Rétablir : la colonne et la ligne, avec le nom');
    assert.equal(JSON.parse((await meta('CreatedBy')).widgetOptions).calProvenance, 'created');
    assert.deepEqual(proprio.erreurs, []);
  });

  await navigateur.close();
  s.close();
  const ok = resultats.filter(Boolean).length;
  process.stdout.write(`\n${ok}/${resultats.length} essais passés\n`);
  process.exit(ok === resultats.length ? 0 : 1);
})().catch(error => { process.stdout.write(`${error.stack}\n`); process.exit(1); });
