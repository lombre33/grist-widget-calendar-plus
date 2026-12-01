// L'accessibilité de la page telle que Chromium la rend (relevé de l'audit gwaudit, axe-core) : un seul repère principal, qui porte le calendrier ; un seul titre de niveau 1,
// la période de la barre, qui suit la vue. Les rôles du module (la grille sans faux tableau, les onglets des jours) sont essayés dans le kit (correctif 0004).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { demarrer } from './banc.mjs';

let banc;
before(async () => { banc = await demarrer(); });
after(async () => { await banc?.arreter(); });

const lire = page => page.evaluate(() => ({
  principaux: [...document.querySelectorAll('main, [role="main"]')].map(e => e.id),
  calendrierDedans: Boolean(document.querySelector('main #calendar .cal')),
  titres: [...document.querySelectorAll('h1, [role="heading"][aria-level="1"]')].map(e => e.id || e.tagName.toLowerCase()),
  periode: document.getElementById('app-period')?.textContent ?? '',
}));

for (const [largeur, hauteur] of [[1440, 850], [700, 400]]) {
  test(`${largeur} × ${hauteur} : un seul repère principal, autour du calendrier ; un seul titre de niveau 1, la période, dans chaque vue`, async () => {
    const contexte = await banc.nouveauContexte({ viewport: { width: largeur, height: hauteur }, locale: 'fr', timezoneId: 'Europe/Paris' });
    const page = await banc.ouvrir({ contexte });
    try {
      const vues = [];
      for (const touche of ['j', 's', 'm']) {
        await page.keyboard.press(touche);
        const lu = await lire(page);
        assert.deepEqual(lu.principaux, ['main'], touche);
        assert.equal(lu.calendrierDedans, true, touche);
        assert.deepEqual(lu.titres, ['app-period'], touche);
        assert.ok(lu.periode.length > 0, touche);
        vues.push(lu.periode);
      }
      assert.equal(new Set(vues).size, 3, `le titre suit la vue : ${vues.join(' | ')}`);
      assert.deepEqual(page.erreurs, []);
    } finally {
      await contexte.close();
    }
  });
}

test('le menu de la roue : rien que des lignes, des groupes et des séparateurs dans le menu ; le lien des crédits est une ligne atteinte aux flèches ; la raison d\'une ligne grisée se lit sous le menu', async () => {
  const contexte = await banc.nouveauContexte({ viewport: { width: 1440, height: 850 }, locale: 'fr', timezoneId: 'Europe/Paris' });
  const page = await banc.ouvrir({ contexte });
  try {
    await page.locator('#app-settings').click();
    const menu = page.locator('#app-settings-menu');
    assert.equal(await menu.getAttribute('role'), 'menu');
    const fautes = await menu.evaluate(m => [...m.querySelectorAll('[role], a, button')]
      .filter(e => !['menuitem', 'menuitemradio', 'menuitemcheckbox', 'group', 'separator'].includes(e.getAttribute('role'))).map(e => e.outerHTML.slice(0, 80)));
    assert.deepEqual(fautes, [], 'axe-core : aria-required-children');
    await page.locator('#app-settings-menu [role="menuitemradio"]').first().focus();
    for (let i = 0; i < 12 && !(await page.evaluate(() => document.activeElement?.tagName === 'A')); i++) await page.keyboard.press('ArrowUp');
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('href')), 'https://grist-factory.fr', 'le lien des crédits se rejoint aux flèches');
    await menu.locator('[role="menuitem"][aria-disabled="true"]').first().click({ force: true });
    const raison = page.locator('.app-menu-reason');
    assert.equal(await raison.isVisible(), true);
    assert.equal(await raison.evaluate(r => Boolean(r.closest('[role="menu"]'))), false, 'la raison (role="status") est hors du menu');
    assert.ok((await raison.innerText()).length > 0);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await contexte.close();
  }
});
