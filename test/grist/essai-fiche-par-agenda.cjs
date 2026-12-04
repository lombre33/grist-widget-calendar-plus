// « Simplifier sa fiche… » (« ⋯ » d'un agenda) et la fiche qui suit l'agenda de son événement, dans un VRAI Grist 1.7.19, avec deux agendas affichés ensemble : « Communication »
// (modèle « Événements innovation », qui masque Reporter et Personne) ouvert, « Formations » coché ; la fiche d'un événement de « Formations » montre Reporter et Personne, et
// perd la Corbeille quand « Formations » la masque (sa liste Settings.ui) ; celle de « Communication » garde la Corbeille et reste sans Reporter ni Personne.
// Lancer Grist (`sh test/grist/lancer-grist.sh`), puis `node test/grist/essai-fiche-par-agenda.cjs`.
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

  await essai('deux agendas, un événement dans chacun, « Communication » ouvert et « Formations » coché', async () => {
    doc = await creerDocument(labo, { nom: 'Fiche par agenda', tables: [vue], tableWidget: 'Evenements' });
    cadre = await ouvrir(labo, doc);
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'visible' });
    await cadre.click('#app-setup-window .pp-modal-primary');
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'hidden' });
    formations = await nouvelAgenda('Formations');
    communication = await nouvelAgenda('Communication', 'evenements-innovation');
    await doc.api.actions(doc.id, [['BulkAddRecord', 'Calendrier_Events', [null, null], { Agenda: [formations, communication], Title: ['Atelier tableur', 'Post du forum'],
      Start: [minuit + 9 * 3600, minuit + 14 * 3600], End: [minuit + 10 * 3600, minuit + 15 * 3600] }]]);
    await cadre.locator('body').press('5');
    await evt('Post du forum').waitFor({ timeout: 30000 });
    await volet();
    await ligneAgenda(formations).locator('[role="checkbox"]').click();
    await evt('Atelier tableur').waitFor({ timeout: 15000 });
  });

  const outils = async titre => {
    await evt(titre).click();
    const carte = cadre.locator('.app-event-card');
    await carte.waitFor();
    const vus = { trash: await carte.locator('[data-tool="trash"]').count(), person: await carte.locator('[data-tool="person-plus"]').count(), postpone: await carte.locator('.app-bubble-postpone').count() };
    await page.keyboard.press('Escape');
    await carte.waitFor({ state: 'hidden' });
    return vus;
  };

  await essai('avant tout réglage : la fiche de « Formations » montre Reporter, Personne et Corbeille ; celle de « Communication » (profil du modèle) n\'a ni Reporter ni Personne', async () => {
    const formation = await outils('Atelier tableur');
    assert.ok(formation.trash && formation.person && formation.postpone, JSON.stringify(formation));
    const communique = await outils('Post du forum');
    assert.ok(communique.trash && !communique.person && !communique.postpone, JSON.stringify(communique));
  });

  await essai('« Simplifier sa fiche… » du « ⋯ » de « Formations » : l\'agenda passe en tête, la fenêtre ne montre que les outils de la fiche ; masquer la Corbeille l\'écrit dans ses réglages, et seul « Formations » la perd', async () => {
    await volet();
    await ligneAgenda(formations).locator('.side-more').click();
    await cadre.locator('#side-agenda-menu [data-id="card"]').click();
    const fenetre = cadre.locator('#app-ui-card-window');
    await fenetre.waitFor();
    assert.deepEqual(await fenetre.locator('input[data-focus^="all:"]').evaluateAll(l => l.map(e => e.dataset.focus.slice(4))), ['postpone', 'person', 'trash', 'repeat', 'times']);
    await fenetre.locator('input[data-focus="all:trash"]').click();
    const ecrit = await attendre(async () => {
      const reglages = JSON.parse((await agendas()).find(a => a.id === formations).Settings || '{}');
      return (reglages.ui ?? []).includes('trash') ? reglages.ui : null;
    });
    assert.deepEqual(ecrit, ['trash'], 'écrit dans les réglages de « Formations »');
    await shot('fenetre-fiche');
    await fenetre.locator('.pp-modal-actions button').click();
    await fenetre.waitFor({ state: 'hidden' });
    await evt('Atelier tableur').waitFor();
    const formation = await outils('Atelier tableur');
    assert.ok(!formation.trash && formation.person && formation.postpone, `Corbeille masquée par son agenda seulement : ${JSON.stringify(formation)}`);
    const communique = await outils('Post du forum');
    assert.ok(communique.trash && !communique.person && !communique.postpone, `« Communication » suit son propre profil : ${JSON.stringify(communique)}`);
    await shot('fiche');
  });

  await essai('la roue ne règle que la page : barre, vues, volet, roue ; aucun outil de la fiche', async () => {
    await cadre.click('#app-settings');
    await cadre.locator('#app-settings-menu [data-id="simplify"]').click();
    const roue = cadre.locator('#app-ui-window');
    await roue.waitFor();
    const cles = await roue.locator('input[data-focus^="all:"]').evaluateAll(l => l.map(e => e.dataset.focus.slice(4)));
    assert.ok(cles.includes('search') && cles.includes('side') && !cles.includes('trash'), JSON.stringify(cles));
    await roue.locator('.pp-modal-actions button').click();
  });

  await essai('aucune erreur dans la console du widget', async () => {
    assert.deepEqual(erreurs, []);
  });

  await labo.fermer();
  const echecs = resultats.filter(r => !r).length;
  process.stdout.write(`\n${resultats.length - echecs}/${resultats.length} essais passés\n`);
  process.exit(echecs ? 1 : 0);
})();
