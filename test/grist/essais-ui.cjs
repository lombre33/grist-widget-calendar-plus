// Le profil d'interface (« Simplifier l'affichage », 0.22.0) dans un VRAI Grist (labo.cjs) : le réglage `cal_ui` gardé dans la vue sans le bouton « Enregistrer » de Grist,
// relu au rechargement, Annuler ; « Pour moi » reste dans le navigateur ; en accès « Lire la table », la case « Pour tous » ne casse rien.
// Lancer Grist (`sh test/grist/lancer-grist.sh`), puis `node test/grist/essais-ui.cjs` (CAL_ESSAIS= filtre par nom).
const assert = require('node:assert/strict');
const { demarrer, creerDocument, ouvrir, menuAgenda } = require('./labo.cjs');

const filtre = (process.env.CAL_ESSAIS || '').split(',').map(x => x.trim()).filter(Boolean);
const resultats = [];
async function essai(nom, fn) {
  if (filtre.length && !filtre.some(m => nom.includes(m))) return;
  try { await fn(); resultats.push(true); process.stdout.write(`ok   ${nom}\n`); } catch (e) { resultats.push(false); process.stdout.write(`FAIL ${nom}\n     ${String(e.message || e.stack).split('\n').slice(0, 14).join(' | ').slice(0, 1500)}\n`); }
}

const JOUR = 86400;
const auj = new Date();
const minuit = Date.UTC(auj.getFullYear(), auj.getMonth(), auj.getDate()) / 1000;
const evenements = {
  id: 'Evenements',
  colonnes: [{ id: 'Titre', type: 'Text' }, { id: 'Debut', type: 'DateTime:Europe/Paris' }, { id: 'Fin', type: 'DateTime:Europe/Paris' }],
  lignes: { Titre: ['Atelier', 'Revue'], Debut: [minuit + JOUR + 9 * 3600, minuit + JOUR + 14 * 3600], Fin: [minuit + JOUR + 10 * 3600, minuit + JOUR + 15 * 3600] },
};

(async () => {
  const labo = await demarrer({ largeur: 1100, hauteur: 700 });
  const { page } = labo;
  const boutonSave = () => page.locator('[class*="small-btn-save"], [class*="test-btn-save"]').count();
  const options = async doc => {
    const r = await doc.api.appeler(`/docs/${doc.id}/tables/_grist_Views_section/records`);
    const custom = r.corps.records.map(x => JSON.parse(x.fields.options || '{}').customView).filter(Boolean).map(c => JSON.parse(c));
    return custom.find(c => c.widgetOptions)?.widgetOptions ?? null;
  };
  // Document neuf : la fenêtre des colonnes s'ouvre seule, on l'enregistre ; ensuite le calendrier se dessine.
  const pret = async (cadre, neuf = false) => {
    if (neuf) {
      await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'visible' });
      await cadre.click('#app-setup-window .pp-modal-primary');
      await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'hidden' });
    }
    await cadre.locator('.cal-evt, .cal-bloc', { hasText: 'Atelier' }).first().waitFor();
  };
  const fenetre = async cadre => {
    await cadre.click('#app-settings');
    await cadre.click('#app-settings-menu [data-id="simplify"]');
    await cadre.locator('#app-ui-title').waitFor();
  };
  const vues = async cadre => {
    await cadre.click('#app-views');
    const ids = await cadre.locator('#app-views-menu [data-id^="view-"]').evaluateAll(l => l.map(el => el.dataset.id));
    await cadre.press('body', 'Escape');
    return ids;
  };
  const attendre = async (fn, ms = 6000) => { const fin = Date.now() + ms; let v; while (Date.now() < fin) { v = await fn(); if (v) return v; await page.waitForTimeout(200); } return v; };
  let doc;
  let cadre;

  await essai('« Pour tous » : le profil « agenda d\'événements » est gardé dans la vue sans le bouton « Enregistrer » de Grist, et relu au rechargement', async () => {
    doc = await creerDocument(labo, { tables: [evenements], tableWidget: 'Evenements' });
    cadre = await ouvrir(labo, doc);
    await pret(cadre, true);
    await fenetre(cadre);
    await cadre.click('.app-ui-action[data-focus="events"]');
    const gardé = await attendre(async () => (await options(doc))?.cal_ui?.length ? (await options(doc)).cal_ui : null);
    assert.ok(gardé?.includes('view-jour') && gardé.includes('recap'), JSON.stringify(gardé));
    assert.equal((await options(doc)).cal_table, 'Evenements', 'les autres réglages restent');
    assert.equal(await boutonSave(), 0, 'pas de bouton « Enregistrer » dans Grist');
    await cadre.press('body', 'Escape');
    assert.equal(await cadre.locator('.app-bar > .app-bar-mode').isVisible(), false);
    cadre = await ouvrir(labo, doc);
    await pret(cadre);
    await attendre(async () => /view-jour/.test(await cadre.locator('#app').getAttribute('data-hide') ?? ''));
    assert.match(await cadre.locator('#app').getAttribute('data-hide'), /\bmode\b.*\bview-jour\b/);
    assert.ok(!(await vues(cadre)).includes('view-jour'), 'la vue Jour reste hors du menu');
  });

  await essai('Annuler retire le profil de la vue ; Rétablir le remet', async () => {
    await cadre.click('#app-settings');
    await cadre.click('#app-settings-menu [data-id="simplify"]');
    await cadre.click('input[data-focus="all:search"]');
    assert.ok(await attendre(async () => (await options(doc))?.cal_ui?.includes('search')));
    await cadre.press('body', 'Escape');
    await cadre.click('#app-undo');
    assert.ok(await attendre(async () => !(await options(doc))?.cal_ui?.includes('search')), 'Annuler écrit le réglage d\'avant');
    await cadre.click('#app-redo');
    assert.ok(await attendre(async () => (await options(doc))?.cal_ui?.includes('search')), 'Rétablir le remet');
  });

  await essai('« Pour moi » : rien n\'est écrit dans la vue, gardé dans le navigateur au rechargement', async () => {
    const avant = JSON.stringify((await options(doc)).cal_ui);
    await fenetre(cadre);
    await cadre.click('input[data-focus="me:month"]');
    await cadre.press('body', 'Escape');
    await page.waitForTimeout(800);
    assert.equal(JSON.stringify((await options(doc)).cal_ui), avant);
    cadre = await ouvrir(labo, doc);
    await pret(cadre);
    assert.ok(await attendre(async () => /\bmonth\b/.test(await cadre.locator('#app').getAttribute('data-hide') ?? '')));
  });

  // 0.79.0 (retour d'Antoine du 04/12 midi) : la roue règle la page, « Simplifier sa fiche… » du « ⋯ » de l'agenda règle les outils de la fiche ; même liste, chacune ses endroits.
  await essai('« Simplifier sa fiche… » (« ⋯ » de l\'agenda) : ses cases ne règlent que les outils de la fiche ; son « Tout réafficher pour tous » laisse ce que la roue a masqué', async () => {
    const page_ = cle => !['postpone', 'person', 'trash', 'repeat', 'times'].includes(cle);
    const avant = ((await options(doc))?.cal_ui ?? []).filter(page_);
    assert.ok(avant.length, `la roue a masqué des endroits de la page : ${JSON.stringify(avant)}`);
    const ligne = await menuAgenda(cadre, 'card');
    assert.equal(await ligne.getAttribute('aria-disabled'), null, 'permis dans Grist');
    await ligne.click();
    const fiche = cadre.locator('#app-ui-card-window');
    await fiche.locator('.pp-modal-box').waitFor();
    const cases = await fiche.locator('input[data-focus^="all:"]').evaluateAll(l => l.map(e => e.dataset.focus.slice(4)));
    assert.ok(cases.length && cases.every(c => !page_(c)), `les seuls outils de la fiche : ${JSON.stringify(cases)}`);
    await fiche.locator('input[data-focus="all:trash"]').click();
    const apres = await attendre(async () => ((await options(doc))?.cal_ui ?? []).includes('trash') ? (await options(doc)).cal_ui : null);
    assert.ok(apres, 'la corbeille de la fiche masquée pour tous');
    assert.deepEqual(apres.filter(page_), avant, 'ce que la roue a masqué ne bouge pas');
    await fiche.locator('.app-ui-action[data-focus="all"]').click();
    assert.ok(await attendre(async () => !((await options(doc))?.cal_ui ?? []).some(c => !page_(c))), 'les outils de la fiche réaffichés');
    assert.deepEqual(((await options(doc))?.cal_ui ?? []).filter(page_), avant, 'la page reste comme la roue l\'a réglée');
    await cadre.press('body', 'Escape');
  });

  await essai('« Tout réafficher pour tous » vide le réglage de la vue', async () => {
    await fenetre(cadre);
    await cadre.click('.app-ui-action[data-focus="all"]');
    assert.ok(await attendre(async () => ((await options(doc))?.cal_ui ?? []).length === 0));
    await cadre.click('.app-ui-action[data-focus="mine"]');
    await cadre.press('body', 'Escape');
    assert.equal(await cadre.locator('#app').getAttribute('data-hide'), null);
  });

  await essai('accès « Lire la table » : la case « Pour tous » est grisée et demande l\'accès complet ; « Pour moi » marche', async () => {
    const lecture = await creerDocument(labo, { nom: 'Lecture', tables: [evenements], tableWidget: 'Evenements', acces: 'read table' });
    const c = await ouvrir(labo, lecture);
    await c.waitForSelector('.app-notice:not([hidden])');
    await c.click('#app-settings');
    await c.click('#app-settings-menu [data-id="simplify"]');
    await c.locator('#app-ui-title').waitFor();
    const tous = c.locator('input[data-focus="all:recap"]');
    assert.equal(await tous.getAttribute('aria-disabled'), 'true');
    await tous.click({ force: true });
    assert.match(await c.locator('#app-ui-window .app-ui-why').innerText(), /accès complet/i);
    await c.click('input[data-focus="me:search"]');
    assert.equal(await c.locator('#app').getAttribute('data-hide'), 'search');
    assert.equal(await boutonSave(), 0);
    await c.click('.app-ui-action[data-focus="mine"]');
  });

  await essai('aucune violation de la politique de sécurité, aucune erreur de page', async () => {
    assert.deepEqual(labo.violations, []);
  });

  await labo.fermer();
  const echecs = resultats.filter(r => !r).length;
  process.stdout.write(`\n${resultats.length - echecs}/${resultats.length} essais passés\n`);
  process.exit(echecs ? 1 : 0);
})();
