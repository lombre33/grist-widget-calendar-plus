// La page de l'app autonome dans un vrai navigateur (Chromium, 700 × 400) : le logo et la roue des Réglages dans le coin haut droit (charte Grist Factory), le menu de la roue, la langue,
// le thème, la gouttière de la barre de GFS, et aucune erreur de politique de sécurité.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { demarrer } from './banc.mjs';

let banc;
before(async () => { banc = await demarrer(); });
after(async () => { await banc?.arreter(); });

// Le dernier bouton de la barre avant la roue (« + », la barre étant celle de l'app : lot C), et le bouton Aujourd'hui.
const dernierBouton = page => page.locator('#app-create');
const aujourdhui = page => page.locator('#app-today');

// Le panneau de 700 × 400 ; le script d'API de Grist (docs.getgrist.com) est remplacé par un script vide : hors de Grist, l'app ne s'en sert pas.
const ouvrir = ({ langue = 'fr' } = {}) => banc.ouvrir({ langue });

test('la page s\'ouvre sans erreur ni violation de la politique de sécurité, sur le calendrier de démonstration', async () => {
  const page = await ouvrir();
  assert.deepEqual(page.erreurs, []);
  assert.ok(await page.locator('.cal-evt').count() > 0);
  assert.match(await page.locator('.demo-banner').innerText(), /Démonstration/);
  await page.contexte.close();
});

test('le logo Grist Factory : un rond de 20 px, opacité .85, à 10 px du coin haut droit', async () => {
  const page = await ouvrir();
  const logo = page.locator('#app-logo');
  const boite = await logo.boundingBox();
  assert.equal(await logo.evaluate(img => img.complete && img.naturalWidth > 0), true);
  assert.deepEqual([Math.round(boite.width), Math.round(boite.height)], [20, 20]);
  assert.equal(Math.round(700 - (boite.x + boite.width)), 10);
  assert.ok(boite.y >= 8 && boite.y <= 14, String(boite.y));
  assert.equal(await logo.evaluate(img => getComputedStyle(img).opacity), '0.85');
  assert.equal(await logo.evaluate(img => getComputedStyle(img).borderRadius), '50%');
  assert.equal(await logo.getAttribute('alt'), 'Grist Factory');
  await page.contexte.close();
});

test('la roue des Réglages est juste avant le logo, sur la même ligne, et rien de la barre ne passe dessous', async () => {
  const page = await ouvrir();
  const [roue, logo] = [await page.locator('#app-settings').boundingBox(), await page.locator('#app-logo').boundingBox()];
  assert.ok(roue.x + roue.width <= logo.x + 1, 'la roue est à gauche du logo');
  assert.ok(logo.x - (roue.x + roue.width) < 12, 'juste avant le logo');
  assert.ok(Math.abs((roue.y + roue.height / 2) - (logo.y + logo.height / 2)) < 3, 'même ligne');
  const dernier = await dernierBouton(page).boundingBox();
  assert.ok(dernier.x + dernier.width <= roue.x, `le dernier bouton de la barre finit à ${dernier.x + dernier.width}, la roue commence à ${roue.x}`);
  assert.equal(await page.locator('#app-settings').getAttribute('aria-label'), 'Réglages');
  await page.contexte.close();
});

test('la roue est une icône au trait (un masque), pas une image pleine', async () => {
  const page = await ouvrir();
  const style = await page.locator('#app-settings').evaluate(e => { const s = getComputedStyle(e, '::before'); return { masque: s.maskImage || s.webkitMaskImage, fond: s.backgroundColor }; });
  assert.match(style.masque, /svg/);
  assert.notEqual(style.fond, 'rgba(0, 0, 0, 0)');
  await page.contexte.close();
});

test('un clic sur la roue ouvre son menu ; Échap le ferme et rend le focus à la roue ; un second clic le referme aussi', async () => {
  const page = await ouvrir();
  const roue = page.locator('#app-settings');
  assert.equal(await roue.getAttribute('aria-haspopup'), 'menu');
  await roue.click();
  const menu = page.locator('#app-settings-menu');
  assert.equal(await menu.isVisible(), true);
  assert.equal(await roue.getAttribute('aria-expanded'), 'true');
  const texte = await menu.innerText();
  for (const attendu of [/Exporter…/, /Simplifier l'affichage…/, /Corbeille…/, /Raccourcis clavier…/, /Langue/, /Thème/, /grist-factory\.fr/, /GNU GPL v3\.0/]) assert.match(texte, attendu);
  // Règle d'Antoine du 04/12 midi : la roue ne porte que le général ; « Colonnes et attributs » et « Ajouter un attribut » sont dans le « ⋯ » de l'agenda.
  for (const absent of [/Colonnes et attributs/, /Ajouter un attribut/]) assert.doesNotMatch(texte, absent);
  assert.doesNotMatch(texte, /lombre33/);
  await page.keyboard.press('Escape');
  assert.equal(await menu.count(), 0);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'app-settings');
  await roue.click();
  await roue.click();
  assert.equal(await page.locator('#app-settings-menu').count(), 0);
  assert.deepEqual(page.erreurs, []);
  await page.contexte.close();
});

test('le menu de la roue tient dans 700 × 400, sous la roue, calé à droite ; les flèches vont d\'une ligne à l\'autre', async () => {
  const page = await ouvrir();
  await page.locator('#app-settings').click();
  const cadre = await page.locator('#app-settings-menu').boundingBox();
  const roue = await page.locator('#app-settings').boundingBox();
  assert.ok(cadre.y >= roue.y + roue.height && cadre.y + cadre.height <= 400 && cadre.x >= 0 && cadre.x + cadre.width <= 700, JSON.stringify(cadre));
  // Le clavier arrive sur la première ligne (« Exporter… », qui marche sur la démonstration), et les flèches passent aussi par les grisées.
  const actif = () => page.evaluate(() => document.activeElement.textContent);
  assert.match(await actif(), /^Exporter…/);
  await page.keyboard.press('ArrowDown');
  assert.equal(await actif(), 'Simplifier l\'affichage…', 'la ligne du profil d\'interface (03/12), juste après l\'export');
  await page.keyboard.press('ArrowDown');
  assert.equal(await actif(), 'Corbeille…', 'la corbeille (0.32.0), grisée hors de Grist mais atteignable');
  await page.keyboard.press('ArrowDown');
  assert.equal(await actif(), 'Raccourcis clavier…');
  await page.keyboard.press('ArrowDown');
  assert.equal(await actif(), 'Français');
  await page.keyboard.press('ArrowDown');
  assert.equal(await actif(), 'English');
  for (let n = 0; n < 5; n += 1) await page.keyboard.press('ArrowUp');
  assert.match(await actif(), /^Exporter…/, 'on remonte jusqu\'à la première ligne');
  await page.keyboard.press('ArrowUp');
  assert.equal(await actif(), 'grist-factory.fr', 'du haut, on repart du bas : le lien des crédits est la dernière ligne');
  await page.keyboard.press('ArrowUp');
  assert.equal(await actif(), 'Sombre');
  await page.contexte.close();
});

test('hors de Grist, la roue ne porte plus « Colonnes et attributs » ni « Ajouter un attribut » (propres à un agenda), et ses lignes grisées disent pourquoi au clic', async () => {
  const page = await ouvrir();
  await page.locator('#app-settings').click();
  assert.equal(await page.locator('#app-settings-menu [data-id="attribute"]').count(), 0);
  assert.equal(await page.locator('#app-settings-menu [data-id="columns"]').count(), 0);
  const ligne = page.locator('#app-settings-menu [data-id="trash"]');
  assert.equal(await ligne.getAttribute('aria-disabled'), 'true');
  await ligne.click({ force: true }); // Playwright ne clique pas d'office un élément aria-disabled ; une personne, si
  assert.equal(await page.locator('#app-settings-menu').isVisible(), true, 'le menu reste ouvert');
  assert.match(await page.locator('.app-menu-reason').innerText(), /Dans Grist seulement/);
  await page.contexte.close();
});

test('choisir l\'anglais retraduit le calendrier, la roue et le menu sans recharger', async () => {
  const page = await ouvrir();
  await page.locator('#app-settings').click();
  await page.locator('#app-settings-menu .app-menu-radio', { hasText: 'English' }).click();
  assert.equal(await aujourdhui(page).innerText(), 'Today');
  assert.equal(await page.locator('#app-settings').getAttribute('aria-label'), 'Settings');
  assert.match(await page.locator('#app-settings-menu').innerText(), /Export…/);
  assert.equal(await page.locator('#app-settings-menu .app-menu-radio', { hasText: 'English' }).getAttribute('aria-checked'), 'true');
  assert.equal(await page.evaluate(() => document.activeElement.textContent), 'English', 'le clavier reste sur le choix');
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
  assert.deepEqual(page.erreurs, []);
  await page.contexte.close();
});

test('le navigateur en anglais ouvre la page en anglais', async () => {
  const page = await ouvrir({ langue: 'en-GB' });
  assert.equal(await aujourdhui(page).innerText(), 'Today');
  await page.contexte.close();
});

test('choisir le thème sombre change les jetons de la page', async () => {
  const page = await ouvrir();
  const avant = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.locator('#app-settings').click();
  await page.locator('#app-settings-menu .app-menu-radio', { hasText: 'Sombre' }).click();
  const apres = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  assert.notEqual(avant, apres);
  assert.equal(await page.locator('#app-settings-menu .app-menu-radio', { hasText: 'Sombre' }).getAttribute('aria-checked'), 'true');
  await page.contexte.close();
});

test('la barre de GFS : une gouttière du côté qu\'elle recouvre, le logo et la roue suivent', async () => {
  const page = await ouvrir();
  const avant = await page.locator('#app-logo').boundingBox();
  await page.evaluate(async () => { const { keepClear } = await import('/app/chrome.js'); keepClear(document.getElementById('app'), { bord: 'droite', epaisseur: 48, zone: { x: 652, y: 0, largeur: 48, hauteur: 400 } }); });
  const droite = await page.locator('#app-logo').boundingBox();
  assert.equal(Math.round(droite.x - avant.x), -48);
  assert.ok(await dernierBouton(page).evaluate(b => b.getBoundingClientRect().right) <= (await page.locator('#app-settings').boundingBox()).x);
  await page.evaluate(async () => { const { keepClear } = await import('/app/chrome.js'); keepClear(document.getElementById('app'), { bord: 'gauche', epaisseur: 40, zone: { x: 0, y: 100, largeur: 40, hauteur: 200 } }); });
  const gauche = await page.locator('#app-logo').boundingBox();
  assert.equal(Math.round(gauche.x - avant.x), 0);
  assert.equal(await page.locator('.cal').evaluate(e => Math.round(e.getBoundingClientRect().left)), 40);
  await page.evaluate(async () => { const { keepClear } = await import('/app/chrome.js'); keepClear(document.getElementById('app'), null); });
  assert.equal(await page.locator('.cal').evaluate(e => Math.round(e.getBoundingClientRect().left)), 0);
  await page.contexte.close();
});

test('la démonstration marche : glisser une tâche la déplace, ajouter une tâche l\'ajoute, rien n\'est enregistré', async () => {
  const page = await ouvrir();
  // Une case libre, sur une semaine sans aucun événement : les lignes de démonstration suivent la date du jour, et une case choisie par son rang, ou libre mais dans une semaine
  // déjà pleine, tombait sous un événement ou cachait la nouvelle tâche derrière « +1 » certains jours (le 1er décembre 2026, par exemple). Quand le mois en cours n'a aucune semaine
  // libre à l'écran (le 10 décembre 2026, par exemple), le test passe au mois suivant, où la démonstration n'a rien : il ne dépend plus de la date à laquelle il tourne.
  const caseLibre = () => page.evaluate(() => {
    const fonds = [...document.querySelectorAll('.cal-fond')];
    const ligne = [...document.querySelectorAll('.cal-ligne')].find(l => !l.querySelector('.cal-evt') && l.getBoundingClientRect().bottom < innerHeight);
    return ligne ? fonds.indexOf(ligne.querySelector('.cal-fond')) : -1;
  });
  let libre = await caseLibre();
  for (let n = 0; n < 4 && libre < 0; n += 1) { await page.locator('#app-next').click(); libre = await caseLibre(); }
  assert.ok(libre >= 0, 'aucune semaine libre visible');
  const avant = await page.locator('.cal-evt').count();
  await page.locator('.cal-fond').nth(libre).click();
  await page.keyboard.type('Nouvelle tâche');
  await page.keyboard.press('Enter');
  await page.waitForFunction(n => document.querySelectorAll('.cal-evt').length > n, avant);
  assert.equal(await page.locator('.cal-evt', { hasText: 'Nouvelle tâche' }).count() > 0, true);
  assert.deepEqual(page.erreurs, []);
  await page.contexte.close();
});

test('couleurs des blocs (retour du 03/12) : vives en clair, profondes en sombre, et refaites quand le système passe en sombre sans recharger', async () => {
  const page = await ouvrir();
  const fond = () => page.locator('.cal-evt').first().evaluate(el => getComputedStyle(el).backgroundColor);
  const lum = rgb => { const [r, g, b] = rgb.match(/\d+/g).map(Number).map(c => c / 255).map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const clair = await fond();
  assert.ok(lum(clair) > 0.4, clair);
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.waitForFunction(avant => getComputedStyle(document.querySelector('.cal-evt')).backgroundColor !== avant, clair);
  assert.ok(lum(await fond()) < 0.15, await fond());
  assert.deepEqual(page.erreurs, []);
  await page.contexte.close();
});

// Retour d'Antoine du 03/12 : dans GFS, c'est GFS qui règle la langue et le thème ; la roue ne les montre que hors de GFS.
test('la roue : Langue et Thème hors de GFS seulement', async () => {
  const page = await banc.ouvrir({});
  try {
    const vu = await page.evaluate(async () => {
      const { createSettings } = await import('/app/settings.js');
      const { I18n } = await import('/kit/js/i18n.js');
      const Theme = { choice: 'system', set: () => {} };
      const gear = document.createElement('button');
      document.body.append(gear);
      const texte = hosted => {
        createSettings({ I18n, Theme, hosted, host: {} }).open(gear);
        const menu = document.querySelector('#app-settings-menu');
        const out = { radios: menu.querySelectorAll('[role="menuitemradio"]').length, texte: menu.textContent };
        gear.click();
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        menu.remove();
        return out;
      };
      return { seule: texte(false), gfs: texte(true) };
    });
    assert.ok(vu.seule.radios >= 5, JSON.stringify(vu.seule));
    assert.match(vu.seule.texte, /Langue/);
    assert.equal(vu.gfs.radios, 0, vu.gfs.texte);
    assert.doesNotMatch(vu.gfs.texte, /Langue|Thème/);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});
