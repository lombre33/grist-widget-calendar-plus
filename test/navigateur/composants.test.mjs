// Un seul jeu de composants, vu à l'écran (audit de l'interface du 23/12/2026, lot 2) : trois hauteurs de bouton, un arrondi, un seul bleu plein par écran, un grisé lisible, des zones de
// clic de 24 px au moins, dans le panneau de 700 × 400.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { demarrer } from './banc.mjs';

let banc;
before(async () => { banc = await demarrer(); });
after(async () => { await banc?.arreter(); });

// Ce que l'écran montre : les boutons du kit, les bleus pleins, les grisés, les zones de clic trop petites (une case compte avec son étiquette ; un lien dans une phrase est à part).
const releve = page => page.evaluate(() => {
  const voile = [...document.querySelectorAll('.pp-modal')].find(e => !e.hidden && e.getClientRects().length);
  const vus = [...(voile ?? document).querySelectorAll('button, input, select, textarea, a')].filter(e => e.getClientRects().length && e.checkVisibility({ visibilityProperty: true }) && !e.closest('#calendar, .cp-body'));
  const sonde = document.createElement('span');
  sonde.className = 'gf-btn gf-btn-primary';
  document.body.append(sonde);
  const plein = getComputedStyle(sonde).backgroundColor;
  sonde.remove();
  const nom = e => (e.id || e.getAttribute('aria-label') || e.textContent || e.className).trim().slice(0, 40);
  const cible = e => (e.closest('label') ?? e).getBoundingClientRect();
  return {
    hauteurs: [...new Set(vus.filter(e => e.matches('.gf-btn')).map(e => Math.round(e.getBoundingClientRect().height)))].sort(),
    arrondis: [...new Set(vus.filter(e => e.matches('.gf-btn')).map(e => getComputedStyle(e).borderTopLeftRadius))],
    bleus: vus.filter(e => e.matches('button, a') && getComputedStyle(e).backgroundColor === plein && !e.matches('.side-day')).map(nom),
    transparents: vus.filter(e => e.getAttribute('aria-disabled') === 'true' && getComputedStyle(e).opacity !== '1').map(nom),
    pleinsGrises: vus.filter(e => e.matches('.gf-btn[aria-disabled="true"]') && getComputedStyle(e).borderTopStyle !== 'dashed').map(nom),
    petites: vus.filter(e => !e.matches('p a, small a, .app-menu-note a, .side-link') && (cible(e).height < 23.5 || cible(e).width < 23.5)).map(e => `${nom(e)} ${Math.round(cible(e).width)}×${Math.round(cible(e).height)}`),
  };
});

const ECRANS = [
  { nom: 'accueil', bleus: ['app-create'], ouvrir: async () => {} },
  { nom: 'volet', bleus: ['app-create'], ouvrir: async page => { await page.locator('#app-side-toggle').click(); await page.locator('#side-create').waitFor(); } },
  { nom: 'fiche', bleus: ['app-create'], ouvrir: async page => { await page.locator('.cal-evt, .cal-bloc, .cal-carte').first().click(); await page.locator('.app-bubble').waitFor(); } },
  { nom: 'Exporter', bleus: [], ouvrir: async page => { await page.locator('#app-settings').click(); await page.locator('.app-menu [data-id="export"]').click(); await page.locator('#app-export-window .pp-modal-box').waitFor(); } },
  { nom: 'Simplifier', bleus: [], ouvrir: async page => { await page.locator('#app-settings').click(); await page.locator('.app-menu [data-id="simplify"]').click(); await page.locator('#app-ui-window .pp-modal-box').waitFor(); } },
];

for (const ecran of ECRANS) {
  test(`700 × 400, ${ecran.nom} : boutons de 24, 26 ou 30 px, un arrondi, un bleu plein au plus, un grisé lisible, des zones de 24 px`, async () => {
    const page = await banc.ouvrir({ largeur: 700, hauteur: 400 });
    try {
      await ecran.ouvrir(page);
      const vu = await releve(page);
      assert.ok(vu.hauteurs.length > 0 && vu.hauteurs.every(h => [24, 26, 30].includes(h)), `hauteurs : ${vu.hauteurs}`);
      assert.deepEqual(vu.arrondis, ['7px']);
      assert.deepEqual(vu.bleus, ecran.bleus);
      assert.deepEqual(vu.transparents, []);
      assert.deepEqual(vu.pleinsGrises, []);
      assert.deepEqual(vu.petites, []);
    } finally { await page.context().close(); }
  });
}

test('une case de « Simplifier l\'affichage » se coche en cliquant à côté du carré, dans sa zone de 24 px', async () => {
  const page = await banc.ouvrir({ largeur: 700, hauteur: 400 });
  try {
    await ECRANS[4].ouvrir(page);
    const zone = page.locator('.app-box:has([data-focus="me:search"])');
    const { x, y, width, height } = await zone.boundingBox();
    assert.ok(width >= 24 && height >= 24, `${width} × ${height}`);
    const avant = await page.locator('[data-focus="me:search"]').isChecked();
    await page.mouse.click(x + 2, y + 2);
    assert.equal(await page.locator('[data-focus="me:search"]').isChecked(), !avant);
  } finally { await page.context().close(); }
});

test('sur le bandeau de la fiche, un outil grisé prend l\'encre du bandeau, pas le gris de la page : lisible en clair comme en sombre (2,2:1 mesuré en sombre le 23/12/2026)', async () => {
  const page = await banc.ouvrir();
  try {
    await page.locator('.cal-evt, .cal-bloc, .cal-carte').first().click();
    await page.locator('.app-bubble-band').waitFor();
    const vu = await page.evaluate(() => {
      const bandeau = document.querySelector('.app-bubble-band');
      const outil = bandeau.querySelector('button');
      outil.setAttribute('aria-disabled', 'true');
      return { encre: getComputedStyle(bandeau).color, outil: getComputedStyle(outil).color, bord: getComputedStyle(outil).borderTopColor, trait: getComputedStyle(outil).borderTopStyle };
    });
    assert.equal(vu.outil, vu.encre);
    assert.equal(vu.bord, vu.encre);
    assert.equal(vu.trait, 'dashed');
  } finally { await page.context().close(); }
});
