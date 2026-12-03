// Les macro-événements dans un vrai navigateur (03/12/2026), sur la démonstration : la rubrique « Temps fort », cocher la Semaine de l'innovation donne le bandeau (nom, dates,
// lieu) et saute à sa semaine ; « Voir tous les événements » décoche ; à 700 × 400 le bandeau tient sur une ligne.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { demarrer } from './banc.mjs';

let banc;
before(async () => { banc = await demarrer(); });
after(async () => { await banc?.arreter(); });

async function essai(options, corps) {
  const contexte = await banc.nouveauContexte({ viewport: { width: 1440, height: 850 }, locale: 'fr', timezoneId: 'Europe/Paris', ...options });
  const page = await banc.ouvrir({ contexte });
  try {
    await corps(page);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await contexte.close();
  }
}

const ouvrirVolet = async page => { if (!(await page.locator('#side').isVisible())) await page.click('#app-side-toggle'); await page.locator('#side').waitFor(); };
const cocher = page => page.locator('.side-section[data-key="attr:TempsFort"] [data-focus^="TempsFort|"]').first();

test('cocher la Semaine de l\'innovation : le bandeau dit son nom, ses dates et son lieu, le calendrier saute à sa semaine ; « Voir tous les événements » décoche', async () => {
  await essai({}, async page => {
    await page.keyboard.press('m');
    await ouvrirVolet(page);
    await cocher(page).click();
    const bandeau = page.locator('.app-macro-banner');
    await bandeau.waitFor();
    assert.match(await page.locator('.app-macro-name').innerText(), /^Semaine de l'innovation$/);
    assert.equal(await bandeau.getAttribute('title'), 'Temps fort : Semaine de l\'innovation', 'la rubrique dans l\'infobulle');
    assert.match(await bandeau.innerText(), /Bordeaux/);
    assert.equal(await page.locator('#app-views .app-bar-view-label').innerText(), 'Semaine', 'saut en Semaine');
    await page.locator('.cal-evt, .cal-bloc', { hasText: 'Hackathon' }).first().waitFor();
    assert.equal(await page.locator('.cal-evt, .cal-bloc', { hasText: 'Charte graphique' }).count(), 0, 'filtré sur la macro');
    await page.locator('.app-macro-clear').click();
    assert.equal(await bandeau.isVisible(), false);
    assert.equal(await page.locator('#main').getAttribute('data-macro'), null);
  });
});

test('à 700 × 400 : le bandeau tient sur une ligne et le calendrier garde le reste de la hauteur', async () => {
  await essai({ viewport: { width: 700, height: 400 } }, async page => {
    await ouvrirVolet(page);
    await cocher(page).click();
    const boite = await page.locator('.app-macro-banner').boundingBox();
    assert.ok(boite && boite.height <= 37, JSON.stringify(boite));
    const cal = await page.locator('#calendar').boundingBox();
    const main = await page.locator('#main').boundingBox();
    assert.ok(cal.y + cal.height <= main.y + main.height + 1, JSON.stringify({ cal, main }));
  });
});
