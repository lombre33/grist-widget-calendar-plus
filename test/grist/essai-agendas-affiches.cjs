// Plusieurs agendas affichés ensemble dans un VRAI Grist (lot 1 des agendas multiples, choix d'Antoine du 04/12 : un agenda = un fichier de GFS, affichés ensemble et cumulés) :
// « Formations » puis « Communication » (modéré, modèle « Événements innovation ») ; « Communication » ouvert, le volet montre les deux, « Formations » décoché ; le cocher montre ses
// événements, d'une autre couleur ; la fiche de chacun dit son agenda ; la bulle de création propose « Agenda » et l'événement s'écrit dans celui choisi (Annuler le retire) ;
// le « ⋯ » de « Formations » ouvre « Colonnes et attributs » sur lui ; rien n'est écrit dans les réglages de la vue en cochant. Lancer Grist (`sh test/grist/lancer-grist.sh`), puis
// `node test/grist/essai-agendas-affiches.cjs`.
const path = require('node:path');
const assert = require('node:assert/strict');
const { demarrer, creerDocument, ouvrir } = require('./labo.cjs');

const sortie = process.env.CAL_CAPTURES || path.join(__dirname, 'captures');
const resultats = [];
async function essai(nom, fn) {
  try { await fn(); resultats.push(true); process.stdout.write(`ok   ${nom}\n`); } catch (e) { resultats.push(false); process.stdout.write(`FAIL ${nom}\n     ${String(e.message || e.stack).split('\n').slice(0, 14).join(' | ').slice(0, 1500)}\n`); }
}

const auj = new Date();
const minuit = Date.UTC(auj.getFullYear(), auj.getMonth(), auj.getDate()) / 1000;
const vue = { id: 'Evenements', colonnes: [{ id: 'Titre', type: 'Text' }, { id: 'Debut', type: 'DateTime:Europe/Paris' }], lignes: { Titre: ['Hors agenda'], Debut: [minuit + 9 * 3600] } };

(async () => {
  const labo = await demarrer({ largeur: 1100, hauteur: 700 });
  const { page } = labo;
  const erreurs = [];
  page.on('pageerror', e => erreurs.push(e.message));
  page.on('console', m => { if (m.type() === 'error' || /clé inconnue/.test(m.text())) erreurs.push(m.text()); });
  const shot = nom => page.screenshot({ path: path.join(sortie, `grist-agendas-affiches-${nom}.png`) });
  const attendre = async (fn, ms = 15000) => { const fin = Date.now() + ms; let v; while (Date.now() < fin) { v = await fn().catch(() => null); if (v) return v; await page.waitForTimeout(250); } return v; };
  let doc;
  let cadre;
  const evenements = async () => (await doc.api.table(doc.id, 'Calendrier_Events')).map(r => ({ id: r.id, ...r.fields }));
  const agendas = async () => (await doc.api.table(doc.id, 'Calendrier_Agendas')).map(r => ({ id: r.id, ...r.fields }));
  const volet = async () => {
    if (!(await cadre.locator('#side').isVisible())) await cadre.click('#app-side-toggle');
    const tete = cadre.locator('.side-section[data-key="agendas"] .side-head[aria-expanded="false"]');
    if (await tete.count()) await tete.click();
  };
  const evt = titre => cadre.locator('.cal-evt, .cal-bloc, .cal-carte, .cal-agenda-ligne, .cal-agenda-carte', { hasText: titre }).first();
  const visible = async titre => (await cadre.locator('.cal-evt, .cal-bloc, .cal-carte, .cal-agenda-ligne, .cal-agenda-carte', { hasText: titre }).count()) > 0;
  const ligneAgenda = id => cadre.locator(`.side-agenda-line[data-agenda="${id}"]`);
  async function nouvelAgenda(nom, modele = 'agenda-simple') {
    await volet();
    await cadre.click('.side-add-agenda');
    await cadre.locator('#side-add-agenda-menu [data-id="new"]').click();
    const win = cadre.locator('#app-agenda-window');
    await win.locator('.pp-modal-box').waitFor();
    await win.locator(`#agenda-template [data-template="${modele}"]`).click();
    await win.locator('#agenda-name').fill(nom);
    if (await win.locator('#agenda-examples').count()) await win.locator('#agenda-examples').uncheck();
    await win.locator('.pp-modal-primary').click();
    await win.locator('.pp-modal-box').waitFor({ state: 'hidden', timeout: 30000 });
    return (await agendas()).find(a => a.Name === nom).id;
  }
  let formations;
  let communication;
  let options;
  // Les réglages de la vue : ce que Grist garde dans le document, et son bouton « Enregistrer » sur la vue quand un réglage attend (mesuré le 25/11).
  const reglages = async () => ({ doc: (await doc.api.appeler(`/docs/${doc.id}/sql?q=${encodeURIComponent('select options from _grist_Views_section order by id')}`)).corps,
    attente: await page.locator('.test-section-menu-small-btn-save').count() });

  await essai('deux agendas, « Formations » puis « Communication » (modèle PUI, modéré) ; un événement dans chacun', async () => {
    doc = await creerDocument(labo, { nom: 'Agendas affichés', tables: [vue], tableWidget: 'Evenements' });
    cadre = await ouvrir(labo, doc);
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'visible' });
    await cadre.click('#app-setup-window .pp-modal-primary');
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'hidden' });
    formations = await nouvelAgenda('Formations');
    communication = await nouvelAgenda('Communication', 'evenements-innovation');
    await doc.api.actions(doc.id, [['BulkAddRecord', 'Calendrier_Events', [null, null], { Agenda: [formations, communication], Title: ['Atelier tableur', 'Post du forum'],
      Start: [minuit + 9 * 3600, minuit + 14 * 3600], End: [minuit + 10 * 3600, minuit + 15 * 3600] }]]);
    await cadre.locator('body').press('5'); // la vue Liste
    await evt('Post du forum').waitFor({ timeout: 30000 });
    assert.equal(await visible('Atelier tableur'), false, '« Communication » s\'ouvre seul');
    options = await reglages();
  });

  await essai('le volet : une case par agenda du document ; « Communication » (ouvert) coché, « Formations » non ; un seul groupe hors de GFS', async () => {
    await volet();
    assert.equal(await ligneAgenda(formations).locator('[role="checkbox"]').getAttribute('aria-checked'), 'false');
    assert.equal(await ligneAgenda(communication).locator('[role="checkbox"]').getAttribute('aria-checked'), 'true');
    assert.equal(await ligneAgenda(communication).getAttribute('data-open'), 'true');
    assert.equal(await cadre.locator('.side-agenda-group').count(), 0, 'hors de GFS, un seul groupe : pas de titre');
    await shot('volet');
  });

  await essai('cocher « Formations » : ses événements s\'ajoutent, d\'une autre couleur que ceux de « Communication » ; rien n\'est écrit dans Grist', async () => {
    const avant = JSON.stringify(await evenements());
    await ligneAgenda(formations).locator('[role="checkbox"]').click();
    await evt('Atelier tableur').waitFor({ timeout: 15000 });
    assert.ok(await visible('Post du forum'));
    assert.equal(await ligneAgenda(formations).locator('[role="checkbox"]').getAttribute('aria-checked'), 'true');
    // La couleur que le module reçoit (`--cal-fond`, kit/js/calendrier/index.js), sur l'événement ou sur sa partie teintée.
    const fond = async titre => evt(titre).evaluate(el => [el, ...el.querySelectorAll('*')].map(n => n.style?.getPropertyValue('--cal-fond')).find(Boolean) ?? null);
    const [a, b] = [await fond('Atelier tableur'), await fond('Post du forum')];
    assert.ok(a && b && a !== b, `deux agendas, deux couleurs : ${a} et ${b}`);
    assert.equal(JSON.stringify(await evenements()), avant);
    await shot('deux');
  });

  await essai('la fiche de chaque événement dit son agenda', async () => {
    await evt('Atelier tableur').click();
    const carte = cadre.locator('.app-event-card');
    await carte.waitFor();
    assert.match(await carte.locator('.app-bubble-band-text').textContent(), /Formations/);
    await page.keyboard.press('Escape');
    await carte.waitFor({ state: 'hidden' });
    await evt('Post du forum').click();
    await carte.waitFor();
    assert.match(await carte.locator('.app-bubble-band-text').textContent(), /Communication/);
    await shot('fiche');
    await page.keyboard.press('Escape');
    await carte.waitFor({ state: 'hidden' });
  });

  await essai('la bulle de création : « Agenda » propose les deux ; « Formations » choisi, l\'événement s\'y écrit, sans statut ; Annuler le retire', async () => {
    await cadre.click('#app-create');
    const bulle = cadre.locator('.app-create');
    await bulle.waitFor();
    const ligne = bulle.locator('.app-create-agenda');
    assert.deepEqual(await ligne.locator('.app-chip').allTextContents(), ['Communication', 'Formations']);
    assert.equal(await ligne.locator(`[data-agenda="${communication}"]`).getAttribute('aria-pressed'), 'true', 'l\'agenda ouvert d\'abord');
    await ligne.locator(`[data-agenda="${formations}"]`).click();
    assert.match(await bulle.locator('.app-create-kind').textContent(), /Formations/);
    assert.match(await bulle.locator('.app-create-note').textContent(), /« Formations »/);
    await bulle.locator('.app-create-title').fill('Cours du soir');
    await shot('bulle');
    await bulle.locator('.app-primary').click();
    const cree = await attendre(async () => (await evenements()).find(e => e.Title === 'Cours du soir'));
    assert.equal(cree?.Agenda, formations);
    assert.ok(!cree.Status, 'pas de statut « Proposé » : « Formations » n\'est pas modéré');
    await cadre.locator('.app-notice', { hasText: 'Cours du soir' }).waitFor();
    assert.match(await cadre.locator('.app-notice').first().textContent(), /Formations/);
    await cadre.click('#app-undo');
    assert.ok(await attendre(async () => !(await evenements()).some(e => e.Title === 'Cours du soir')), 'Annuler le retire');
  });

  await essai('dans « Communication » (modéré), la bulle revient sur le dernier choisi (« Formations ») ; dans « Communication » (modéré), l\'événement naît « Proposé »', async () => {
    await cadre.click('#app-create');
    const bulle = cadre.locator('.app-create');
    await bulle.waitFor();
    const ligne = bulle.locator('.app-create-agenda');
    assert.equal(await ligne.locator(`[data-agenda="${formations}"]`).getAttribute('aria-pressed'), 'true', 'le dernier choisi revient');
    await ligne.locator(`[data-agenda="${communication}"]`).click();
    await bulle.locator('.app-create-title').fill('Annonce');
    await bulle.locator('.app-primary').click();
    const cree = await attendre(async () => (await evenements()).find(e => e.Title === 'Annonce'));
    assert.equal(cree?.Agenda, communication);
    assert.equal(cree.Status, 'Proposé');
  });

  await essai('décocher « Formations » : ses événements partent ; le « ⋯ » de « Formations » ouvre « Colonnes et attributs » sur lui, ses cases restent', async () => {
    await volet();
    await ligneAgenda(formations).locator('[role="checkbox"]').click();
    assert.ok(await attendre(async () => !(await visible('Atelier tableur'))), '« Atelier tableur » quitte le calendrier');
    await ligneAgenda(formations).locator('[role="checkbox"]').click();
    await evt('Atelier tableur').waitFor({ timeout: 15000 });
    await ligneAgenda(formations).locator('.side-more').click();
    assert.deepEqual(await cadre.locator('#side-agenda-menu [data-id]').evaluateAll(items => items.map(i => i.dataset.id)), ['color', 'columns', 'admins', 'card']);
    await cadre.locator('#side-agenda-menu [data-id="columns"]').click();
    const win = cadre.locator('#app-setup-window');
    await win.locator('.pp-modal-box').waitFor();
    assert.match(await win.locator('#setup-table').textContent(), /Formations/);
    await shot('colonnes');
    await page.keyboard.press('Escape');
    await win.locator('.pp-modal-box').waitFor({ state: 'hidden' });
    assert.equal(await ligneAgenda(formations).getAttribute('data-open'), 'true', '« Formations » en tête');
    assert.ok(await visible('Post du forum') && await visible('Atelier tableur'), 'les deux restent affichés');
  });

  await essai('rien n\'a été écrit dans les réglages de la vue par les cases ; aucune erreur dans la page', async () => {
    assert.deepEqual(await reglages(), options);
    assert.deepEqual(erreurs, []);
  });

  await labo.fermer();
  const ok = resultats.filter(Boolean).length;
  process.stdout.write(`\n${ok}/${resultats.length} essais réussis\n`);
  process.exit(ok === resultats.length ? 0 : 1);
})();
