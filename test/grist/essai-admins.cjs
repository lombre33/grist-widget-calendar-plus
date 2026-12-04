// « Qui administre cet agenda ? » hors de GFS, dans un VRAI Grist 1.7.19, à trois personnes (choix du porteur du 04/12, 11 h 42 : « Oui, au clic d'un propriétaire ») : la
// propriétaire coche le groupe « Com » et pose les règles depuis le widget ; un membre de « Com » administre l'agenda, une personne d'« Etab A » y contribue ; cocher « Etab A »
// s'annule et se rétablit ; « Retirer les règles… » rend le document comme avant. Grist sur le port 8485, avec sa page de connexion d'essai (voir essai-droits.cjs), puis
// `node test/grist/essai-admins.cjs`.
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
const TABLES = [
  { id: 'Evenements', colonnes: [{ id: 'Titre', type: 'Text' }, { id: 'Debut', type: 'DateTime:Europe/Paris' }, { id: 'Fin', type: 'DateTime:Europe/Paris' }],
    lignes: { Titre: ['Atelier'], Debut: [minuit + 9 * 3600], Fin: [minuit + 10 * 3600] } },
  { id: 'Equipes', colonnes: [{ id: 'Email', type: 'Text' }, { id: 'Groupe', type: 'Choice', widgetOptions: { choices: ['Com', 'Etab A'] } }],
    lignes: { Email: ['membre@example.test', 'autre@example.test'], Groupe: ['Com', 'Etab A'] } },
];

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
  const volet = async cadre => { if (!(await cadre.locator('#side').isVisible())) await cadre.click('#app-side-toggle'); await cadre.locator('#side').waitFor(); };
  // La ligne « Qui administre cet agenda ? » du menu « … » de l'agenda principal.
  const ligneAdmins = async cadre => {
    await volet(cadre);
    await cadre.locator('.side-agenda-line .side-more').first().click();
    const item = cadre.locator('#side-agenda-menu [data-id="admins"]');
    await item.waitFor();
    return item;
  };
  const fenetreAdmins = async (labo, cadre) => {
    const item = await ligneAdmins(cadre);
    assert.equal(await attendre(labo.page, async () => ((await item.getAttribute('aria-disabled')) !== 'true' ? 'oui' : null), 8000), 'oui', 'la ligne est permise');
    await item.click();
    const win = cadre.locator('#app-admins-window');
    await win.locator('.pp-modal-box').waitFor();
    await win.locator('.admins-reading').waitFor({ state: 'detached' });
    return win;
  };
  // « Simplifier l'affichage » de la roue : son introduction et la case « Pour tous » de la recherche.
  const simplifier = async (labo, cadre) => {
    await cadre.click('#app-settings');
    await cadre.locator('#app-settings-menu [data-id="simplify"]').click();
    const ui = cadre.locator('#app-ui-window');
    await ui.locator('.pp-modal-box').waitFor();
    return ui;
  };
  const agendas = async () => (await doc.api.table(doc.id, 'Calendrier_Agendas')).map(r => ({ id: r.id, ...r.fields }));
  const regles = async () => (await doc.api.table(doc.id, '_grist_ACLRules')).filter(r => r.fields.memo === 'Calendar+');
  const proprio = await personne(navigateur, widget, 'proprio@example.test');
  const membre = await personne(navigateur, widget, 'membre@example.test');
  const autre = await personne(navigateur, widget, 'autre@example.test');
  let doc;

  await essai('la propriétaire crée l\'agenda « PUI » ; la table d\'appariement « Equipes » est l\'attribut d\'utilisateur « Equipe » ; la fenêtre montre ses groupes, « Poser les règles » attend un groupe', async () => {
    doc = await creerDocument(proprio, { nom: 'Administrateurs', tables: TABLES, tableWidget: 'Evenements' });
    const partage = await api(proprio.page).appeler(`/docs/${doc.id}/access`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ delta: { users: { 'membre@example.test': 'editors', 'autre@example.test': 'editors' } } }) });
    assert.equal(partage.statut, 200);
    await doc.api.actions(doc.id, [['AddRecord', '_grist_ACLResources', -1, { tableId: '*', colIds: '*' }],
      ['AddRecord', '_grist_ACLRules', null, { resource: -1, userAttributes: JSON.stringify({ name: 'Equipe', tableId: 'Equipes', lookupColId: 'Email', charId: 'Email' }), rulePos: 1 }]]);
    const cadre = await ouvrir(proprio, doc);
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'visible' });
    await cadre.click('#app-setup-window .pp-modal-primary');
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'hidden' });
    await volet(cadre);
    const avant = await ligneAdmins(cadre);
    assert.equal(await avant.getAttribute('aria-disabled'), 'true', 'hors d\'un agenda : grisée');
    assert.match(await avant.getAttribute('title'), /^Ouvrez un agenda de Calendrier\+/);
    await proprio.page.keyboard.press('Escape');
    await cadre.click('.side-add-agenda');
    await cadre.locator('#side-add-agenda-menu [data-id="new"]').click();
    const nouvel = cadre.locator('#app-agenda-window');
    await nouvel.locator('.pp-modal-box').waitFor();
    await nouvel.locator('#agenda-template [data-template="agenda-simple"]').click();
    await nouvel.locator('#agenda-name').fill('PUI');
    await nouvel.locator('#agenda-examples').uncheck();
    await nouvel.locator('.pp-modal-primary').click();
    await nouvel.locator('.pp-modal-box').waitFor({ state: 'hidden', timeout: 30000 });
    const win = await fenetreAdmins(proprio, cadre);
    assert.match(await win.locator('.attr-intro').innerText(), /administrent « PUI »/);
    assert.equal(await win.locator('.admins-source').innerText(), 'Groupes lus dans Equipes › Groupe.');
    assert.deepEqual(await win.locator('.admins-group').allInnerTexts(), ['Com', 'Etab A']);
    assert.equal(await win.locator('.pp-modal-primary').getAttribute('aria-disabled'), 'true');
    assert.equal(await win.locator('.pp-modal-danger').getAttribute('aria-disabled'), 'true');
    await win.locator('.admins-group input[data-group="Com"]').check();
    await proprio.page.screenshot({ path: path.join(sortie, 'grist-admins-avant.png') });
    assert.deepEqual(proprio.erreurs, []);
  });

  await essai('« Poser les règles » : confirmation, puis la colonne « Administrateurs », le groupe « Com » et trois règles en un lot ; Grist recharge la page', async () => {
    const cadre = proprio.page.frames().find(f => f.url().startsWith(new URL(widget).origin));
    const win = cadre.locator('#app-admins-window');
    await win.locator('.pp-modal-primary').click();
    const confirmer = cadre.locator('#pp-dialog-modal .pp-modal-box');
    await confirmer.waitFor();
    assert.match(await confirmer.innerText(), /Poser les règles \?.*recharger la page de chaque personne.*Com administrera « PUI » avec les propriétaires/s);
    await proprio.page.screenshot({ path: path.join(sortie, 'grist-admins-confirmer.png') });
    await cadre.locator('#pp-dialog-modal .pp-modal-primary').click();
    const lignes = await attendre(proprio.page, async () => { const r = await regles(); return r.length === 3 ? r : null; });
    assert.equal(lignes?.length, 3, 'trois règles de Calendar+');
    const [pui] = await agendas();
    assert.deepEqual(pui.Admins, ['L', 'Com']);
    const colonne = (await doc.api.table(doc.id, '_grist_Tables_column')).find(c => c.fields.colId === 'Admins');
    assert.equal(colonne.fields.label, 'Administrateurs');
    assert.ok(await attendre(proprio.page, async () => cadre.isDetached()), 'Grist a rechargé la page');
  });

  await essai('un membre de « Com » administre : « Pour tous » réglable, l\'introduction dit l\'administration de l\'agenda ; « Qui administre » lui est grisé (il n\'est pas propriétaire)', async () => {
    const cadre = await ouvrir(membre, doc);
    const ui = await simplifier(membre, cadre);
    assert.ok(await attendre(membre.page, async () => /les propriétaires et les groupes cochés.*Votre rôle dans cet agenda : Administration\./s.test(await ui.locator('.attr-intro').innerText())),
      await ui.locator('.attr-intro').innerText());
    assert.equal(await ui.locator('input[data-focus="all:search"]').getAttribute('aria-disabled'), null);
    await membre.page.keyboard.press('Escape');
    const item = await ligneAdmins(cadre);
    assert.ok(await attendre(membre.page, async () => (await item.getAttribute('aria-disabled')) === 'true'));
    assert.match(await item.getAttribute('title'), /^Réservé aux propriétaires du document : eux seuls/);
    await membre.page.keyboard.press('Escape');
    assert.deepEqual(membre.erreurs, []);
  });

  await essai('une personne d\'« Etab A » contribue : « Pour tous » grisé avec la raison des groupes ; Grist lui cache la cellule et refuse les réglages', async () => {
    const cadre = await ouvrir(autre, doc);
    const ui = await simplifier(autre, cadre);
    assert.ok(await attendre(autre.page, async () => /Votre rôle dans cet agenda : Contributeur\./.test(await ui.locator('.attr-intro').innerText())));
    const pourTous = ui.locator('input[data-focus="all:search"]');
    assert.equal(await pourTous.getAttribute('aria-disabled'), 'true');
    await pourTous.click({ force: true });
    assert.match(await ui.locator('.app-ui-why').innerText(), /^Réservé à l'administration de cet agenda : les propriétaires du document et les groupes qu'ils ont cochés/);
    await autre.page.screenshot({ path: path.join(sortie, 'grist-admins-contributeur.png') });
    await autre.page.keyboard.press('Escape');
    const vu = await cadre.evaluate(async () => (await grist.docApi.fetchTable('Calendrier_Agendas')).Admins);
    assert.deepEqual(vu, [['C']]);
    const refus = await cadre.evaluate(async () => grist.docApi.applyUserActions([['UpdateRecord', 'Calendrier_Agendas', 1, { Settings: '{}' }]]).then(() => 'écrit', e => String(e.message)));
    assert.match(refus, /Blocked by column update access rules/);
    assert.deepEqual(autre.erreurs, []);
  });

  await essai('la propriétaire coche « Etab A » : la cellule s\'écrit sans recharger ; Annuler la remet, Rétablir la refait ; la personne d\'« Etab A » administre alors', async () => {
    const cadre = await ouvrir(proprio, doc);
    const win = await fenetreAdmins(proprio, cadre);
    assert.match(await win.locator('.admins-source').innerText(), /Pour en lire d'autres, retirez d'abord les règles/);
    assert.equal(await win.locator('.admins-group input[data-group="Com"]').isChecked(), true);
    assert.equal(await win.locator('.pp-modal-primary').getAttribute('aria-disabled'), 'true');
    await win.locator('.admins-group input[data-group="Etab A"]').click();
    assert.ok(await attendre(proprio.page, async () => (await agendas())[0].Admins?.length === 3), 'Com et Etab A');
    assert.ok(await attendre(proprio.page, async () => win.locator('.admins-group input[data-group="Etab A"]').isChecked()));
    assert.equal(cadre.isDetached(), false, 'une donnée : la page ne se recharge pas');
    await proprio.page.screenshot({ path: path.join(sortie, 'grist-admins-posees.png') });
    await win.locator('.pp-modal-actions button', { hasText: 'Fermer' }).click();
    await cadre.click('#app-undo');
    assert.ok(await attendre(proprio.page, async () => JSON.stringify((await agendas())[0].Admins) === '["L","Com"]'), 'Annuler');
    await cadre.click('#app-redo');
    assert.ok(await attendre(proprio.page, async () => JSON.stringify((await agendas())[0].Admins) === '["L","Com","Etab A"]'), 'Rétablir');
    const autreCadre = await ouvrir(autre, doc);
    const ui = await simplifier(autre, autreCadre);
    assert.ok(await attendre(autre.page, async () => /Votre rôle dans cet agenda : Administration\./.test(await ui.locator('.attr-intro').innerText())));
    await autre.page.keyboard.press('Escape');
    assert.deepEqual(proprio.erreurs, []);
  });

  await essai('« Retirer les règles… » : confirmation (danger), puis plus de règle ni de colonne ; Grist recharge ; l\'éditeur contribue de nouveau, comme avant', async () => {
    const cadre = await ouvrir(proprio, doc);
    const win = await fenetreAdmins(proprio, cadre);
    await win.locator('.pp-modal-danger').click();
    const confirmer = cadre.locator('#pp-dialog-modal .pp-modal-box');
    await confirmer.waitFor();
    assert.match(await confirmer.innerText(), /Retirer les règles \?.*ne s'annule pas/s);
    await cadre.locator('#pp-dialog-modal .pp-modal-primary').click();
    assert.ok(await attendre(proprio.page, async () => (await regles()).length === 0), 'plus de règle de Calendar+');
    assert.ok(await attendre(proprio.page, async () => !('Admins' in (await agendas())[0])), 'plus de colonne');
    assert.equal((await doc.api.table(doc.id, '_grist_ACLRules')).length, 2, 'les règles du document restent (l\'attribut d\'utilisateur)');
    const autreCadre = await ouvrir(autre, doc);
    const ui = await simplifier(autre, autreCadre);
    assert.ok(await attendre(autre.page, async () => /Votre rôle dans cet agenda : Contributeur\./.test(await ui.locator('.attr-intro').innerText())));
    assert.match(await ui.locator('.attr-intro').innerText(), /se règle par les propriétaires du document/);
    await autre.page.keyboard.press('Escape');
  });

  await navigateur.close();
  s.close();
  const ok = resultats.filter(Boolean).length;
  process.stdout.write(`\n${ok}/${resultats.length} essais passés\n`);
  process.exit(ok === resultats.length ? 0 : 1);
})().catch(error => { process.stdout.write(`${error.stack}\n`); process.exit(1); });
