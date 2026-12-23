// « Options d'affichage » (audit de l'interface du 23/12/2026, lot 4) : le menu des vues tient en huit lignes sans défiler, ses réglages ont leur fenêtre, en deux groupes (« Pour moi »,
// « Pour ce document »), qui tient sans défiler dans le panneau de 700 × 400.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { demarrer } from './banc.mjs';

let banc;
before(async () => { banc = await demarrer(); });
after(async () => { await banc?.arreter(); });

async function ouvrir({ langue = 'fr', largeur = 700, hauteur = 400 } = {}) {
  const page = await banc.ouvrir({ largeur, hauteur, langue });
  await page.locator('#app-views').click();
  return page;
}
const fenetre = async page => { await page.locator('#app-views-menu [data-id="display"]').click(); const boite = page.locator('#app-display-window'); await boite.locator('.pp-modal-box').waitFor(); return boite; };

for (const langue of ['fr', 'en']) {
  test(`700 × 400, ${langue} : le menu des vues a huit lignes et ne défile pas ; la fenêtre non plus`, async () => {
    const page = await ouvrir({ langue });
    try {
      const menu = page.locator('.app-menu');
      assert.equal(await menu.locator('[role="menuitem"]').count(), 8);
      assert.ok(await menu.evaluate(e => e.scrollHeight <= e.clientHeight), 'le menu défile');
      const boite = await fenetre(page);
      assert.deepEqual(await boite.locator('.gf-section-title').allInnerTexts(), langue === 'fr' ? ['Pour moi', 'Pour ce document'] : ['For me', 'For this document']);
      const corps = await boite.locator('.pp-modal-body').evaluate(e => [e.scrollHeight, e.clientHeight]);
      assert.ok(corps[0] <= corps[1], `le corps défile : ${corps}`);
      assert.deepEqual(page.erreurs, []);
    } finally { await page.contexte.close(); }
  });
}

test('chaque réglage agit tout de suite et le clavier y reste ; un réglage au bout de sa course dit pourquoi', async () => {
  const page = await ouvrir({ largeur: 1100, hauteur: 700 });
  try {
    await page.keyboard.press('Escape');
    await page.keyboard.press('m');
    await page.locator('#app-views').click();
    const boite = await fenetre(page);
    assert.equal(await boite.locator('[data-seg="hours"]').innerText(), 'Grille', 'au Mois, le même mot que dans la barre');
    await boite.locator('[data-seg="events"]').click();
    assert.ok(await page.locator('.cal-cartes-case, .cal-cartes-mois').count() > 0, 'le Mois en événements');
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.seg), 'events');
    await boite.locator('[data-seg="hours"]').click();
    await boite.getByLabel('Numéros de semaine').click();
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.focus), 'weekNumbers');
    const plusTot = boite.getByRole('button', { name: 'Commencer plus tôt' });
    for (let i = 0; i < 8; i += 1) await plusTot.click();
    assert.equal(await boite.locator('[data-hour="start"]').innerText(), '0 h');
    assert.equal(await plusTot.getAttribute('aria-disabled'), 'true');
    await plusTot.click({ force: true });
    assert.equal(await boite.locator('.display-why').innerText(), 'La journée va de 0 h à 24 h et dure deux heures au moins.');
    await boite.locator('[data-seg="6"]').click();
    assert.equal(await boite.locator('.display-why').isVisible(), false, 'la raison part au geste suivant');
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'app-views', 'fermée, le clavier revient au bouton des vues');
    await page.keyboard.press('s');
    assert.doesNotMatch(await page.locator('#app-period').innerText(), /S\d+/, 'le numéro de semaine a quitté le titre');
    assert.deepEqual(page.erreurs, []);
  } finally { await page.contexte.close(); }
});

test('« Pour ce document » ouvre « Simplifier l\'affichage » ; un « Masquer ce qui est passé » que la page masque n\'y est pas', async () => {
  const page = await ouvrir();
  try {
    const boite = await fenetre(page);
    await boite.locator('[data-focus="simplify"]').click();
    await page.locator('#app-ui-window .pp-modal-box').waitFor();
    assert.equal(await boite.isVisible(), false, 'une fenêtre à la fois');
    await page.locator('#app-ui-window [data-focus="all:past"]').click();
    await page.keyboard.press('Escape');
    await page.locator('#app-views').click();
    const encore = await fenetre(page);
    assert.equal(await encore.getByLabel('Masquer ce qui est passé').count(), 0);
  } finally { await page.contexte.close(); }
});
