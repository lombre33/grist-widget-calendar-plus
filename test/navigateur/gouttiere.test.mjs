// La barre de GFS recouvre un bord du cadre (contrat 5.2, point 7 : rien de l'app ne passe sous la barre) : les menus et les bulles de l'app s'ouvrent, à 700 × 400, en deçà de la
// gouttière qu'elle laisse libre, aux quatre bords (repéré dans le labo de GFS, bord bas : le menu des vues et le « ⋯ » d'un agenda passaient dessous).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { demarrer } from './banc.mjs';

let banc;
before(async () => { banc = await demarrer(); });
after(async () => { await banc?.arreter(); });

const L = 700;
const H = 400;
const BORDS = [
  { bord: 'bas', epaisseur: 44, vue: b => b.y + b.height <= H - 44 },
  { bord: 'haut', epaisseur: 44, vue: b => b.y >= 44 },
  { bord: 'gauche', epaisseur: 40, vue: b => b.x >= 40 },
  { bord: 'droite', epaisseur: 48, vue: b => b.x + b.width <= L - 48 },
];
const garde = (page, bar) => page.evaluate(async bar => { const { keepClear } = await import('/app/chrome.js'); keepClear(document.getElementById('app'), bar); }, bar);
const barre = ({ bord, epaisseur }) => ({ bord, epaisseur, zone: { x: 0, y: 0, largeur: epaisseur, hauteur: epaisseur } });

test('les menus (roue, vues, « ⋯ » d\'un agenda) ne passent sous la barre de GFS à aucun bord ; ils défilent avant elle', async () => {
  const page = await banc.ouvrir({ largeur: L, hauteur: H });
  try {
    for (const b of BORDS) {
      await garde(page, barre(b));
      await page.locator('#app-settings').click();
      let menu = page.locator('#app-settings-menu');
      await menu.waitFor();
      assert.ok(b.vue(await menu.boundingBox()), `${b.bord} : la roue passe sous la barre (${JSON.stringify(await menu.boundingBox())})`);
      await page.keyboard.press('Escape');
      await page.locator('#app-views').click();
      menu = page.locator('.app-menu').last();
      await menu.waitFor();
      assert.ok(b.vue(await menu.boundingBox()), `${b.bord} : le menu des vues passe sous la barre (${JSON.stringify(await menu.boundingBox())})`);
      await page.keyboard.press('Escape');
      await page.locator('#app-side-toggle').click();
      await page.locator('.side-agenda-line .side-more').first().click({ force: true });
      menu = page.locator('#side-agenda-menu');
      await menu.waitFor();
      assert.ok(b.vue(await menu.boundingBox()), `${b.bord} : le menu de l'agenda passe sous la barre (${JSON.stringify(await menu.boundingBox())})`);
      await page.keyboard.press('Escape');
      await page.locator('#app-side-toggle').click({ force: true });
    }
    await garde(page, null);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('la bulle d\'un événement et la note du bas ne passent pas sous la barre de GFS', async () => {
  const page = await banc.ouvrir({ largeur: L, hauteur: H });
  try {
    for (const b of BORDS) {
      await garde(page, barre(b));
      const evenement = page.locator('.cal-evt:visible').first();
      await evenement.waitFor({ state: 'visible' });
      await evenement.click();
      const bulle = page.locator('.app-bubble[role="dialog"]');
      await bulle.waitFor();
      const boite = await bulle.boundingBox();
      assert.ok(b.vue(boite), `${b.bord} : la bulle passe sous la barre (${JSON.stringify(boite)})`);
      await page.keyboard.press('Escape');
    }
    await garde(page, barre({ bord: 'bas', epaisseur: 44 }));
    const note = await page.locator('.demo-banner').boundingBox();
    assert.ok(note.y + note.height <= H - 44, `la note du bas passe sous la barre (${JSON.stringify(note)})`);
    await garde(page, null);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});
