// Les raccourcis du 03/12/2026 et la corbeille dans un vrai navigateur, sur la démonstration (au vrai clavier de Playwright) : chiffres, N et P, C, « / », « ? » et sa fenêtre,
// la roue (Corbeille… grisée hors de Grist, Raccourcis clavier…), l'outil « Mettre à la corbeille » de la fiche grisé avec sa raison. La corbeille elle-même s'écrit dans Grist :
// elle se mesure dans le labo (test/grist/essais-corbeille.cjs).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { demarrer } from './banc.mjs';

let banc;
before(async () => { banc = await demarrer(); });
after(async () => { await banc?.arreter(); });

async function avecLaPage(options, essai) {
  const page = await banc.ouvrir(options);
  try {
    await essai(page);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
}
const GRAND = { largeur: 1440, hauteur: 850 };
const vue = page => page.locator('#app-views').innerText();
const periode = page => page.locator('#app-period').innerText();

test('les chiffres 1 à 5 choisissent la vue ; N et P changent la période ; T revient à aujourd\'hui', async () => {
  await avecLaPage(GRAND, async page => {
    await page.keyboard.press('2');
    assert.equal(await vue(page), 'Semaine');
    await page.keyboard.press('1');
    assert.equal(await vue(page), 'Jour');
    await page.keyboard.press('3');
    assert.equal(await vue(page), 'Mois');
    const mois = await periode(page);
    await page.keyboard.press('n');
    assert.notEqual(await periode(page), mois);
    await page.keyboard.press('p');
    assert.equal(await periode(page), mois);
    await page.keyboard.press('p');
    await page.keyboard.press('t');
    assert.equal(await periode(page), mois);
    await page.keyboard.press('4');
    assert.equal(await vue(page), 'Année');
    await page.keyboard.press('5');
    assert.equal(await vue(page), 'Liste');
  });
});

test('la touche « 1 » d\'un clavier français (« & » sans Maj) donne aussi le Jour', async () => {
  await avecLaPage(GRAND, async page => {
    await page.keyboard.press('3');
    await page.evaluate(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: '&', code: 'Digit1', bubbles: true })));
    assert.equal(await vue(page), 'Jour');
  });
});

test('C ouvre la bulle de création ; Échap la ferme ; « / » met le clavier dans la recherche, où les lettres restent des lettres', async () => {
  await avecLaPage(GRAND, async page => {
    await page.keyboard.press('c');
    const bulle = page.locator('.app-bubble[role="dialog"]');
    await bulle.waitFor();
    await page.keyboard.press('Escape');
    await bulle.waitFor({ state: 'detached' });
    await page.keyboard.press('/');
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'app-search');
    await page.keyboard.type('s2');
    assert.equal(await page.locator('#app-search').inputValue(), 's2');
  });
});

test('à 700 × 400, « / » ouvre le volet et met le clavier dans sa recherche (celle de la barre n\'a plus la place)', async () => {
  await avecLaPage({ largeur: 700, hauteur: 400 }, async page => {
    await page.keyboard.press('/');
    assert.equal(await page.evaluate(() => document.activeElement?.className), 'side-search-input');
    assert.equal(await page.locator('#side').isVisible(), true);
  });
});

test('« ? » ouvre la fenêtre des raccourcis, en français et en anglais ; la roue l\'ouvre aussi ; Échap la ferme', async () => {
  for (const [langue, titre, touche] of [['fr', 'Raccourcis clavier', 'Suppr'], ['en', 'Keyboard shortcuts', 'Delete']]) {
    await avecLaPage({ ...GRAND, langue }, async page => {
      if (langue === 'en') {
        await page.click('#app-settings');
        await page.locator('#app-settings-menu [role="menuitemradio"]', { hasText: 'English' }).click();
        await page.keyboard.press('Escape');
      }
      await page.keyboard.press('?');
      const fenetre = page.locator('#app-keys-window .pp-modal-box');
      await fenetre.waitFor();
      assert.equal(await page.locator('#app-keys-title').innerText(), titre);
      assert.equal(await fenetre.locator('.keys-group').count(), 4);
      assert.ok((await fenetre.locator('kbd').allInnerTexts()).includes(touche));
      const boite = await fenetre.boundingBox();
      assert.ok(boite.width <= 1440 && boite.height <= 850);
      await page.keyboard.press('Escape');
      await fenetre.waitFor({ state: 'hidden' });
      await page.click('#app-settings');
      await page.locator('#app-settings-menu [data-id="keys"]').click();
      await fenetre.waitFor();
      await page.keyboard.press('Escape');
    });
  }
});

test('la fenêtre des raccourcis tient dans le panneau de 700 × 400 (seul son contenu défile), en clair et en sombre', async () => {
  for (const theme of ['light', 'dark']) {
    const contexte = await banc.nouveauContexte({ viewport: { width: 700, height: 400 }, locale: 'fr', colorScheme: theme });
    await avecLaPage({ contexte }, async page => {
      await page.keyboard.press('?');
      const boite = await page.locator('#app-keys-window .pp-modal-box').boundingBox();
      assert.ok(boite.x >= 0 && boite.y >= 0 && boite.x + boite.width <= 700 && boite.y + boite.height <= 400, JSON.stringify(boite));
      assert.equal(await page.locator('#app-keys-window .pp-modal-actions button').first().isVisible(), true, '« Fermer » reste visible');
    });
  }
});

test('hors de Grist : « Corbeille… » est dans la roue, grisée avec sa raison ; l\'outil de la fiche aussi, et Suppr sur la fiche dit pourquoi', async () => {
  await avecLaPage(GRAND, async page => {
    await page.click('#app-settings');
    const ligne = page.locator('#app-settings-menu [data-id="trash"]');
    assert.equal(await ligne.getAttribute('aria-disabled'), 'true');
    await page.keyboard.press('Escape');
    await page.keyboard.press('3');
    await page.locator('#calendar .cal-evt').first().click();
    const outil = page.locator('.app-event-card [data-tool="trash"]');
    assert.equal(await outil.getAttribute('aria-disabled'), 'true');
    assert.match(await outil.getAttribute('title'), /Dans Grist seulement/);
    await page.keyboard.press('Delete');
    await page.locator('.app-notice', { hasText: 'Dans Grist seulement' }).waitFor();
    assert.equal(await page.locator('.app-event-card').count(), 1, 'la fiche reste ouverte : rien n\'est parti');
  });
});
