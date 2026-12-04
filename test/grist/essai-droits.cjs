// Les droits par agenda, seule (sans GFS), dans un VRAI Grist (demande du porteur du 04/12/2026 : « Owner du document peut faire les modifs et éditeur non ») : deux personnes,
// la propriétaire et un éditeur, ouvrent le même agenda. La preuve du propriétaire (app/rights/owner-proof.js, `GET …/webhooks` avec le jeton du widget) rend 200 puis 403 ;
// l'éditeur lit « Simplifier l'affichage › Pour tous » et « Colonnes et attributs » (« ⋯ » de l'agenda, 0.78.0) grisés avec la raison des propriétaires, garde « Pour moi » et crée.
// Il faut un Grist qui connaisse deux personnes : celui-ci, avec la page de connexion d'essai de Grist (aucune donnée gardée), sur le port 8485 :
//   docker run -d --rm --name grist-droits --network host -e PORT=8485 -e GRIST_TEST_LOGIN=1 -e GRIST_SESSION_SECRET=labo -e GRIST_SANDBOX_FLAVOR=unsandboxed \
//     -e APP_HOME_URL=http://localhost:8485 -e GRIST_ALLOW_AUTOMATIC_VERSION_CHECKING=false -e GRIST_IN_SERVICE=true gristlabs/grist:1.7.19
// puis `node test/grist/essai-droits.cjs` (la page servie au labo permet ce Grist dans sa politique, CAL_CSP_GRIST).
process.env.CAL_GRIST ||= 'http://localhost:8485';
process.env.CAL_CSP_GRIST = '1';
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { serveur, creerDocument, ouvrir, api, menuAgenda, GRIST } = require('./labo.cjs');

const sortie = process.env.CAL_CAPTURES || path.join(__dirname, 'captures');
const resultats = [];
async function essai(nom, fn) {
  try { await fn(); resultats.push(true); process.stdout.write(`ok   ${nom}\n`); } catch (e) { resultats.push(false); process.stdout.write(`FAIL ${nom}\n     ${String(e.message || e.stack).split('\n').slice(0, 14).join(' | ').slice(0, 1500)}\n`); }
}

const JOUR = 86400;
const auj = new Date();
const minuit = Date.UTC(auj.getFullYear(), auj.getMonth(), auj.getDate()) / 1000;
const evenements = { id: 'Evenements', colonnes: [{ id: 'Titre', type: 'Text' }, { id: 'Debut', type: 'DateTime:Europe/Paris' }, { id: 'Fin', type: 'DateTime:Europe/Paris' }],
  lignes: { Titre: ['Atelier'], Debut: [minuit + 9 * 3600], Fin: [minuit + 10 * 3600] } };

// Une personne : son contexte, connectée par la page d'essai de Grist ; les réponses de la preuve du propriétaire et les violations de la politique de la page sont notées.
async function personne(navigateur, widget, email) {
  const contexte = await navigateur.newContext({ viewport: { width: 1100, height: 760 }, locale: 'fr-FR' });
  const plugin = await (await fetch(`${GRIST}/grist-plugin-api.js`)).text();
  await contexte.route('https://docs.getgrist.com/grist-plugin-api.js', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: plugin }));
  await contexte.addInitScript(() => document.addEventListener('securitypolicyviolation', e => { if (!/grist-plugin-api\.js/.test(e.sourceFile || '')) console.error(`VIOLATION ${e.violatedDirective} ${e.blockedURI}`); }));
  const page = await contexte.newPage();
  const preuves = [];
  const violations = [];
  page.on('response', r => { if (r.url().includes('/webhooks?auth=')) preuves.push(r.status()); });
  page.on('console', m => { if (m.type() === 'error' && m.text().startsWith('VIOLATION')) violations.push(m.text()); });
  page.on('pageerror', e => violations.push(`erreur de page : ${e.message}`));
  await page.goto(`${GRIST}/test/login?username=${encodeURIComponent(email)}&name=${encodeURIComponent(email.split('@')[0])}&next=${encodeURIComponent(`${GRIST}/o/docs/`)}`);
  await page.waitForFunction(async () => (await (await fetch('/o/docs/api/orgs/docs/workspaces')).json())?.[0]?.id, null, { timeout: 30000 });
  return { contexte, page, preuves, violations, widget };
}

(async () => {
  const s = await serveur();
  const widget = `http://localhost:${s.address().port}/index.html`;
  const navigateur = await chromium.launch();
  const attendre = async (page, fn, ms = 15000) => { const fin = Date.now() + ms; let v; while (Date.now() < fin) { v = await fn().catch(() => null); if (v) return v; await page.waitForTimeout(250); } return v; };
  const volet = async cadre => { if (!(await cadre.locator('#side').isVisible())) await cadre.click('#app-side-toggle'); await cadre.locator('#side').waitFor(); };
  const roue = async (cadre, id) => {
    await cadre.click('#app-settings');
    const item = cadre.locator(`#app-settings-menu [data-id="${id}"]`);
    await item.waitFor();
    return item;
  };
  // « Colonnes et attributs… » du « ⋯ » de l'agenda (0.78.0 : plus dans la roue, « Ajouter un attribut » non plus) : son menu est rouvert à chaque essai, les droits
  // arrivent après l'ouverture (la preuve du propriétaire).
  const colonnesGrise = async (personneDe, cadre, attendu) => attendre(personneDe.page, async () => {
    await personneDe.page.keyboard.press('Escape');
    const ligne = await menuAgenda(cadre, 'columns');
    return (await ligne.getAttribute('aria-disabled')) === attendu ? ligne : null;
  });
  const proprio = await personne(navigateur, widget, 'proprio@example.test');
  const editeur = await personne(navigateur, widget, 'editeur@example.test');
  let doc;

  await essai('la propriétaire crée un agenda : la preuve rend 200, elle administre (« Colonnes et attributs » permis, « Pour tous » réglable, raison des propriétaires dans l\'introduction)', async () => {
    doc = await creerDocument(proprio, { nom: 'Droits', tables: [evenements], tableWidget: 'Evenements' });
    const cadre = await ouvrir(proprio, doc);
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'visible' });
    await cadre.click('#app-setup-window .pp-modal-primary');
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'hidden' });
    await volet(cadre);
    await cadre.click('.side-add-agenda');
    await cadre.locator('#side-add-agenda-menu [data-id="new"]').click();
    const win = cadre.locator('#app-agenda-window');
    await win.locator('.pp-modal-box').waitFor();
    await win.locator('#agenda-template [data-template="agenda-simple"]').click();
    await win.locator('#agenda-name').fill('Équipe');
    await win.locator('#agenda-examples').uncheck();
    await win.locator('.pp-modal-primary').click();
    await win.locator('.pp-modal-box').waitFor({ state: 'hidden', timeout: 30000 });
    assert.ok(await attendre(proprio.page, async () => proprio.preuves.includes(200)), `la preuve : ${JSON.stringify(proprio.preuves)}`);
    assert.ok(await colonnesGrise(proprio, cadre, null), '« Colonnes et attributs » permis');
    await proprio.page.keyboard.press('Escape');
    await (await roue(cadre, 'simplify')).click();
    const ui = cadre.locator('#app-ui-window');
    await ui.locator('.pp-modal-box').waitFor();
    assert.match(await ui.locator('.attr-intro').innerText(), /se règle par les propriétaires du document.*Votre rôle dans cet agenda : Administration\./s);
    assert.equal(await ui.locator('input[data-focus="all:search"]').getAttribute('aria-disabled'), null);
    await ui.locator('input[data-focus="all:search"]').click();
    assert.ok(await attendre(proprio.page, async () => JSON.parse((await doc.api.table(doc.id, 'Calendrier_Agendas'))[0].fields.Settings || '{}').ui?.includes('search')), 'Settings.ui écrit');
    await proprio.page.screenshot({ path: path.join(sortie, 'grist-droits-proprio.png') });
    await proprio.page.keyboard.press('Escape');
    assert.deepEqual(proprio.violations, []);
  });

  // Point 4 d'Antoine (04/12) : « Visible par » dans « Colonnes et attributs ». Un attribut neuf, « Niveau », réservé à l'administration, enregistré avec la colonne qu'il crée.
  await essai('la propriétaire crée « Niveau » réservé à l\'administration : Settings.visibility le garde sous son identifiant ; « Un groupe… » grisé sans GFS', async () => {
    const cadre = await ouvrir(proprio, doc);
    await (await menuAgenda(cadre, 'columns')).click();
    const fenetre = cadre.locator('#app-setup-window');
    await fenetre.locator('.pp-modal-box').waitFor();
    await fenetre.locator('[data-card="new"]').click();
    await fenetre.locator('.attr-card[data-kind="tag"]').click();
    const groupe = fenetre.locator('.setup-visibility [data-value="group"]');
    assert.equal(await groupe.getAttribute('aria-disabled'), 'true');
    await groupe.click({ force: true });
    await fenetre.locator('.setup-visibility [data-value="admins"]').click();
    assert.equal(await fenetre.locator('.setup-visibility [aria-pressed="true"]').getAttribute('data-value'), 'admins');
    assert.match(await fenetre.locator('.setup-visibility-note').innerText(), /pas une protection/, 'la note dit que ce n\'est pas une protection');
    await proprio.page.screenshot({ path: path.join(sortie, 'grist-droits-visible-par.png') });
    await fenetre.locator('.pp-modal-primary').click();
    await fenetre.locator('.pp-modal-box').waitFor({ state: 'hidden', timeout: 15000 });
    const reglages = await attendre(proprio.page, async () => { const r = JSON.parse((await doc.api.table(doc.id, 'Calendrier_Agendas'))[0].fields.Settings || '{}'); return r.visibility ? r : null; });
    const [colId, valeur] = Object.entries(reglages?.visibility ?? {})[0] ?? [];
    assert.equal(valeur, 'admins', JSON.stringify(reglages));
    assert.ok(reglages.fields.includes(colId), 'l\'identifiant que Grist a donné à la colonne');
    await cadre.click('#app-create');
    assert.ok((await cadre.locator('.app-create .app-panel-label').allTextContents()).includes('Niveau'), 'l\'administration le voit');
    await proprio.page.keyboard.press('Escape');
  });

  await essai('l\'éditeur ouvre le même agenda : la preuve rend 403, il contribue (« Pour tous » et « Colonnes et attributs » grisés avec la raison ; « Pour moi » et « Créer » permis)', async () => {
    const partage = await api(proprio.page).appeler(`/docs/${doc.id}/access`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ delta: { users: { 'editeur@example.test': 'editors' } } }) });
    assert.equal(partage.statut, 200, JSON.stringify(partage.corps));
    const cadre = await ouvrir(editeur, doc);
    assert.ok(await attendre(editeur.page, async () => editeur.preuves.includes(403)), `la preuve : ${JSON.stringify(editeur.preuves)}`);
    assert.ok(!editeur.preuves.includes(200));
    assert.ok(await attendre(editeur.page, async () => (await cadre.locator('#app').getAttribute('data-hide'))?.includes('search')), 'le profil « Pour tous » de l\'agenda s\'applique');
    const colonnes = await colonnesGrise(editeur, cadre, 'true');
    assert.ok(colonnes, '« Colonnes et attributs » grisé');
    await colonnes.click({ force: true });
    assert.match(await cadre.locator('.app-menu:has(#side-agenda-menu) .app-menu-reason').innerText(), /^Réservé aux propriétaires du document/);
    await cadre.click('#app-settings');
    const roueEditeur = await cadre.locator('#app-settings-menu [role^="menuitem"]').evaluateAll(els => els.map(e => e.dataset.id));
    assert.ok(!roueEditeur.includes('columns') && !roueEditeur.includes('attribute'), JSON.stringify(roueEditeur));
    await editeur.page.keyboard.press('Escape');
    await (await roue(cadre, 'simplify')).click();
    const ui = cadre.locator('#app-ui-window');
    await ui.locator('.pp-modal-box').waitFor();
    assert.match(await ui.locator('.attr-intro').innerText(), /Votre rôle dans cet agenda : Contributeur\./);
    const pourTous = ui.locator('input[data-focus="all:recap"]');
    assert.equal(await pourTous.getAttribute('aria-disabled'), 'true');
    await pourTous.click({ force: true });
    assert.match(await ui.locator('.app-ui-why').innerText(), /^Réservé aux propriétaires du document/);
    assert.equal(await ui.locator('input[data-focus="me:recap"]').getAttribute('aria-disabled'), null, '« Pour moi » permis');
    assert.equal(await ui.locator('input[data-focus="me:search"]').getAttribute('aria-disabled'), 'true', 'masqué pour tous : « Pour moi » ne le rend pas');
    await editeur.page.screenshot({ path: path.join(sortie, 'grist-droits-editeur.png') });
    await editeur.page.keyboard.press('Escape');
    assert.notEqual(await cadre.locator('#app-create').getAttribute('aria-disabled'), 'true', 'un éditeur crée des événements');
    await cadre.click('#app-create');
    assert.ok(!(await cadre.locator('.app-create .app-panel-label').allTextContents()).includes('Niveau'), '« Niveau », réservé à l\'administration, n\'est pas dans la création');
    await editeur.page.keyboard.press('Escape');
    const reglages = JSON.parse((await doc.api.table(doc.id, 'Calendrier_Agendas'))[0].fields.Settings || '{}');
    assert.deepEqual(reglages.ui, ['search'], 'rien n\'a été écrit par l\'éditeur');
    assert.equal(Object.values(reglages.visibility ?? {})[0], 'admins');
    assert.deepEqual(editeur.violations, []);
  });

  await navigateur.close();
  s.close();
  const ok = resultats.filter(Boolean).length;
  process.stdout.write(`\n${ok}/${resultats.length} essais passés\n`);
  process.exit(ok === resultats.length ? 0 : 1);
})().catch(error => { process.stdout.write(`${error.stack}\n`); process.exit(1); });
