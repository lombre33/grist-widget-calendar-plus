// La marque blanche dans un vrai navigateur (consigne 014 de GFS) : la démonstration ouverte avec `?marque=0`, à 700 × 400, en clair et en sombre, en français et en anglais.
// Ni logo, ni nom ni site de Grist Factory (écran, onglet, fichier .ics), la ligne de licence reste, la roue prend la place du logo sans laisser de vide. Sans le paramètre, rien ne change.
// Dans Grist et dans GFS, les mêmes gestes se mesurent dans les labos (test/grist/essai-marque.cjs, labo de GFS).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { demarrer } from './banc.mjs';

let banc;
before(async () => { banc = await demarrer(); });
after(async () => { await banc?.arreter(); });

const CAPTURES = process.env.CAL_CAPTURES ?? null;

async function essai({ requete = '?marque=0', langue = 'fr', largeur = 700, hauteur = 400 } = {}, corps) {
  const contexte = await banc.nouveauContexte({ viewport: { width: largeur, height: hauteur }, locale: langue, timezoneId: 'Europe/Paris', acceptDownloads: true });
  await contexte.clock.setFixedTime(new Date('2026-12-02T10:00:00+01:00'));
  const page = await banc.ouvrir({ contexte, requete });
  try {
    await corps(page);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await contexte.close();
  }
}

// Tout le texte de la page et de ses attributs lisibles (infobulles, noms accessibles, textes de remplacement), plus le titre de l'onglet.
const toutLeTexte = page => page.evaluate(() => [document.title, document.body.innerText,
  ...[...document.querySelectorAll('[title], [aria-label], [alt]')].flatMap(e => [e.title, e.getAttribute('aria-label'), e.getAttribute('alt')])].filter(Boolean).join('\n'));

async function roue(page) {
  await page.locator('#app-settings').click();
  return page.locator('#app-settings-menu .app-menu-credits').innerText();
}

for (const theme of ['clair', 'sombre']) {
  test(`marque=0, ${theme}, 700 × 400 : ni logo ni nom de Grist Factory ; la roue au bout de la barre ; la licence seule dans les Crédits`, async () => {
    await essai({}, async page => {
      if (theme === 'sombre') {
        await page.locator('#app-settings').click();
        await page.locator('#app-settings-menu [role="menuitemradio"]', { hasText: 'Sombre' }).click();
        await page.keyboard.press('Escape');
      }
      assert.equal(await page.evaluate(() => document.documentElement.dataset.marque), 'blanche');
      assert.equal(await page.title(), 'Calendrier+', 'le titre de l\'onglet perd « · Grist Factory »');
      assert.equal(await page.locator('#app-logo').count(), 0, 'pas de logo');
      assert.equal(await page.locator('img[src*="grist-factory"]').count(), 0);
      const fin = await page.locator('.app-bar-end').evaluate(e => ({ dernier: e.lastElementChild?.id, droite: e.getBoundingClientRect().right }));
      assert.equal(fin.dernier, 'app-settings', 'la roue est la dernière, rien à la place du logo');
      const r = await page.locator('#app-settings').boundingBox();
      assert.ok(fin.droite - (r.x + r.width) <= 1, 'aucun vide après la roue');
      assert.ok(r.x + r.width <= 700, 'dans le cadre');
      assert.equal(await roue(page), 'Licence GNU GPL v3.0', 'seule la licence reste, rien à la place du nom et du site');
      assert.equal(await page.locator('#app-settings-menu a[href*="grist-factory"]').count(), 0);
      const tout = await toutLeTexte(page);
      assert.doesNotMatch(tout, /Grist Factory|grist-factory|\bGFS\b/i, tout);
      if (CAPTURES) await page.screenshot({ path: `${CAPTURES}/marque-blanche-${theme}.png` });
    });
  });
}

test('marque=0 en anglais : « License GNU GPL v3.0 », rien d\'autre', async () => {
  await essai({ langue: 'en-GB' }, async page => {
    await page.locator('#app-settings').click();
    await page.locator('#app-settings-menu [role="menuitemradio"]', { hasText: 'English' }).click();
    await page.keyboard.press('Escape');
    assert.equal(await roue(page), 'License GNU GPL v3.0');
    assert.doesNotMatch(await toutLeTexte(page), /Grist Factory|grist-factory|\bGFS\b/i);
  });
});

test('marque=0 : le fichier .ics de « Exporter » est signé « -//Calendrier+//FR » ; ses UID gardent leur domaine', async () => {
  await essai({ largeur: 1440, hauteur: 850 }, async page => {
    await page.locator('#app-export').click();
    // Consigne 015 : la raison des images et PDF nomme l'hôte par sa fonction, « Explorateur+ », jamais « GFS ».
    assert.match(await page.locator('#app-export-window .export-pp-note').innerText(), /^Dans Explorateur\+ seulement, et bientôt : .* Explorateur\+ doit d'abord/);
    assert.doesNotMatch(await toutLeTexte(page), /Grist Factory|grist-factory|\bGFS\b/i);
    const [telechargement] = await Promise.all([page.waitForEvent('download'), page.locator('#app-export-window .export-format[data-format="ics"]').click()]);
    const texte = await readFile(await telechargement.path(), 'utf8');
    assert.match(texte, /\r\nPRODID:-\/\/Calendrier\+\/\/FR\r\n/);
    assert.match(texte, /UID:[^\r]*@calendrier-plus\.grist-factory\.fr/, 'un identifiant déjà donné à un autre agenda ne change jamais');
    assert.doesNotMatch(texte.replace(/^UID:.*$/gm, ''), /Grist Factory|grist-factory|\bGFS\b/i);
  });
});

test('sans le paramètre, rien ne change : le logo après la roue, le titre, les Crédits et la signature du .ics', async () => {
  await essai({ requete: '', largeur: 1440, hauteur: 850 }, async page => {
    assert.equal(await page.evaluate(() => document.documentElement.dataset.marque ?? null), null);
    assert.equal(await page.title(), 'Calendrier+ · Grist Factory');
    assert.equal(await page.locator('.app-bar-end').evaluate(e => e.lastElementChild?.id), 'app-logo');
    assert.equal(await page.locator('#app-logo').getAttribute('alt'), 'Grist Factory');
    assert.equal(await roue(page), 'Grist Factory · grist-factory.fr · Licence GNU GPL v3.0');
    await page.keyboard.press('Escape');
    await page.locator('#app-export').click();
    assert.match(await page.locator('#app-export-window .export-pp-note').innerText(), /^Dans GFS seulement, et bientôt : .* GFS doit d'abord/, 'mot pour mot comme avant');
    const [telechargement] = await Promise.all([page.waitForEvent('download'), page.locator('#app-export-window .export-format[data-format="ics"]').click()]);
    assert.match(await readFile(await telechargement.path(), 'utf8'), /\r\nPRODID:-\/\/Grist Factory\/\/Calendrier\+\/\/FR\r\n/);
  });
});
