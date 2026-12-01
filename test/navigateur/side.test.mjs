// Le volet de gauche dans un vrai navigateur (Chromium), sur la démonstration : fermé et par-dessus le calendrier dans le panneau de 700 × 400, ouvert et à côté à 900 px et plus,
// le mini-mois qui mène au jour choisi, la rubrique « Catégorie » et la recherche qui filtrent les lignes données au module, le clavier, les deux langues.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('../../', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg' };

let serveur;
let navigateur;
let adresse;
before(async () => {
  serveur = http.createServer((requete, reponse) => {
    const chemin = normalize(join(root, decodeURIComponent(requete.url.split('?')[0])));
    if (!chemin.startsWith(root) || !existsSync(chemin) || statSync(chemin).isDirectory()) { reponse.writeHead(404).end(); return; }
    reponse.writeHead(200, { 'content-type': TYPES[extname(chemin)] || 'application/octet-stream' });
    createReadStream(chemin).pipe(reponse);
  });
  await new Promise(resolu => serveur.listen(0, '127.0.0.1', resolu));
  adresse = `http://127.0.0.1:${serveur.address().port}`;
  navigateur = await chromium.launch();
});
after(async () => { await navigateur?.close(); serveur?.close(); });

async function ouvrir({ largeur = 700, hauteur = 400, langue = 'fr', contexte = null } = {}) {
  const ctx = contexte ?? await navigateur.newContext({ viewport: { width: largeur, height: hauteur }, locale: langue });
  const page = await ctx.newPage();
  await page.route('https://docs.getgrist.com/grist-plugin-api.js', route => route.fulfill({ status: 200, contentType: 'text/javascript', body: '' }));
  const erreurs = [];
  page.on('pageerror', erreur => erreurs.push(String(erreur)));
  page.on('console', message => { if (['error', 'warning'].includes(message.type())) erreurs.push(message.text()); });
  await page.goto(`${adresse}/index.html`);
  await page.waitForSelector('.app-bar');
  page.erreurs = erreurs;
  page.contexte = ctx;
  return page;
}

const sansDate = page => page.locator('#app-undated .app-bar-count').innerText();
const titre = page => page.locator('#app-period').innerText();
// Passer en vue Semaine par le menu des vues de la barre (le volet par-dessus se ferme au clic à côté : on le rouvre).
async function semaine(page) {
  await page.locator('#app-views').click();
  await page.locator('#app-views-menu [role="menuitem"]', { hasText: 'Semaine' }).click();
  if (!await page.locator('#side').isVisible()) await page.locator('#app-side-toggle').click();
}
const etat = page => page.evaluate(() => ({ side: document.getElementById('app').dataset.side, mode: document.getElementById('app').dataset.sideMode }));

test('700 × 400 : le volet commence fermé, le bouton ☰ est en haut à gauche, et la barre du calendrier tient sur une ligne en français', async () => {
  const page = await ouvrir();
  assert.deepEqual(await etat(page), { side: 'closed', mode: 'over' });
  assert.equal(await page.locator('#side').isVisible(), false);
  const bouton = page.locator('#app-side-toggle');
  const boite = await bouton.boundingBox();
  // Le premier bouton de la barre de l'app, centré sur sa hauteur (44 px en panneau).
  const barre = await page.locator('.app-bar').boundingBox();
  assert.ok(boite.x <= 8 && Math.abs(boite.y + boite.height / 2 - (barre.y + barre.height / 2)) < 2, JSON.stringify(boite));
  assert.equal(await page.locator('.app-bar-start #app-side-toggle').count(), 1);
  assert.equal(await bouton.getAttribute('aria-expanded'), 'false');
  assert.match(await bouton.getAttribute('aria-label'), /Ouvrir le volet/);
  // Les mois au titre le plus long : la barre garde une seule ligne (44 px et des poussières).
  for (let mois = 0; mois < 12; mois += 1) {
    assert.ok((await page.locator('.app-bar').boundingBox()).height < 50, await titre(page));
    await page.locator('#app-next').click();
  }
  assert.deepEqual(page.erreurs, []);
  await page.contexte.close();
});

test('700 × 400 : ouvert, le volet passe par-dessus le calendrier et tient dans le cadre ; Échap le ferme et rend le focus au bouton ; un clic à côté aussi', async () => {
  const page = await ouvrir();
  const avant = await page.locator('.cal').boundingBox();
  await page.locator('#app-side-toggle').click();
  assert.deepEqual(await etat(page), { side: 'open', mode: 'over' });
  const volet = await page.locator('#side').boundingBox();
  assert.ok(volet.x === 0 && volet.height <= 400 && volet.width <= 260, JSON.stringify(volet));
  assert.deepEqual(await page.locator('.cal').boundingBox(), avant, 'le calendrier ne bouge pas');
  assert.equal(await page.locator('#app-side-toggle').getAttribute('aria-expanded'), 'true');
  // Le volet défile sous la recherche, jamais sous le bouton ☰ (vu dans Grist : une rubrique cochée en bas faisait passer l'agenda sous le bouton).
  await page.locator('.side-scroll').evaluate(e => { e.scrollTop = e.scrollHeight; });
  const bouton = await page.locator('#app-side-toggle').boundingBox();
  assert.ok((await page.locator('.side-scroll').boundingBox()).y >= bouton.y + bouton.height, 'la partie qui défile commence sous le bouton');
  assert.ok((await page.locator('.side-search').boundingBox()).y >= bouton.y + bouton.height, 'la recherche du volet est sous la barre');
  await page.locator('.side-search-input').focus();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#side').isVisible(), false);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'app-side-toggle');
  await page.locator('#app-side-toggle').click();
  await page.mouse.click(600, 300);
  assert.equal(await page.locator('#side').isVisible(), false);
  assert.deepEqual(page.erreurs, []);
  await page.contexte.close();
});

test('le mini-mois : changer de mois puis choisir un jour y mène le calendrier, et le volet par-dessus se referme', async () => {
  const page = await ouvrir();
  await page.locator('#app-side-toggle').click();
  await page.locator('.side-arrow-next').click();
  const mois = await page.locator('.side-month-title').innerText();
  await page.locator('.side-day:not(.side-day-out)').nth(10).click();
  assert.equal(await titre(page), mois);
  assert.equal(await page.locator('#side').isVisible(), false);
  await page.locator('#app-side-toggle').click();
  assert.equal(await page.locator('.side-day-shown').count(), 1, 'en vue Mois, le jour courant est souligné');
  await semaine(page);
  assert.equal(await page.locator('.side-day-shown').count(), 7, 'en vue Semaine, toute la semaine');
  assert.ok(await page.locator('.side-week').count() >= 5, 'les numéros de semaine');
  await page.contexte.close();
});

test('la rubrique « Catégorie » : ses choix dans l\'ordre de la colonne, puis « Sans valeur » ; cocher filtre les lignes données au calendrier, « Effacer les filtres » les rend', async () => {
  const page = await ouvrir();
  await page.locator('#app-side-toggle').click();
  const rubrique = page.locator('.side-section[data-key="attr:Categorie"]');
  assert.deepEqual(await rubrique.locator('.side-row .side-label').allInnerTexts(), ['Projet', 'Réunion', 'Jalon', 'Décision', 'Sans valeur']);
  assert.equal(await sansDate(page), '2');
  await rubrique.locator('.side-row', { hasText: 'Projet' }).click();
  assert.equal(await sansDate(page), '1', 'une seule ligne sans date est un Projet');
  assert.equal(await rubrique.locator('.side-row', { hasText: 'Projet' }).getAttribute('aria-checked'), 'true');
  assert.equal(await page.evaluate(() => document.activeElement.dataset.focus), 'Categorie|Projet', 'le clavier garde sa place');
  assert.equal(await rubrique.locator('.side-badge').innerText(), '1');
  await rubrique.locator('.side-row', { hasText: 'Réunion' }).click();
  assert.equal(await sansDate(page), '1', 'OU dans une rubrique');
  await page.locator('.side-clear').click();
  assert.equal(await sansDate(page), '2');
  assert.equal(await page.locator('.side-clear').count(), 0);
  await page.contexte.close();
});

test('la recherche filtre par le titre, sans accents ni casse, sans perdre la frappe', async () => {
  const page = await ouvrir();
  await page.locator('#app-side-toggle').click();
  await page.locator('.side-search-input').click();
  await page.keyboard.type('SAUVEGARDE');
  assert.equal(await sansDate(page), '1');
  assert.equal(await page.locator('.side-search-input').inputValue(), 'SAUVEGARDE');
  assert.equal(await page.evaluate(() => document.activeElement.className), 'side-search-input');
  await page.keyboard.press('Control+A');
  await page.keyboard.type('hebergeur');
  assert.equal(await page.locator('.cal-evt').allInnerTexts().then(t => t.filter(x => /hébergeur/.test(x)).length), 1);
  assert.equal(await sansDate(page), '0');
  await page.contexte.close();
});

test('« À venir seulement » cache ce qui est fini et garde les lignes sans date', async () => {
  const page = await ouvrir();
  await page.locator('#app-side-toggle').click();
  await page.locator('.side-row', { hasText: 'À venir seulement' }).click();
  assert.equal(await sansDate(page), '2');
  assert.equal(await page.locator('.side-section[data-key="period"] .side-badge').innerText(), '1');
  await page.contexte.close();
});

test('une rubrique se replie, et le reste à la visite suivante', async () => {
  const contexte = await navigateur.newContext({ viewport: { width: 1200, height: 700 }, locale: 'fr' });
  const page = await ouvrir({ contexte });
  await page.locator('.side-section[data-key="attr:Categorie"] .side-head').click();
  assert.equal(await page.locator('.side-section[data-key="attr:Categorie"] .side-row').count(), 0);
  await page.close();
  const encore = await ouvrir({ contexte });
  assert.equal(await encore.locator('.side-section[data-key="attr:Categorie"] .side-head').getAttribute('aria-expanded'), 'false');
  await contexte.close();
});

test('1200 × 700 : le volet est ouvert et pousse le calendrier ; fermé par la personne, il le reste à la visite suivante', async () => {
  const contexte = await navigateur.newContext({ viewport: { width: 1200, height: 700 }, locale: 'fr' });
  const page = await ouvrir({ contexte });
  assert.deepEqual(await etat(page), { side: 'open', mode: 'push' });
  assert.equal(Math.round((await page.locator('#side').boundingBox()).width), 240);
  assert.equal(Math.round((await page.locator('.cal').boundingBox()).x), 240);
  // La recherche est dans la barre de l'app ; celle du volet s'efface (elle revient sous 1150 px).
  assert.equal(await page.locator('.side-search').isVisible(), false);
  assert.equal(await page.locator('#app-search').isVisible(), true);
  await page.locator('#app-side-toggle').click();
  assert.equal(Math.round((await page.locator('.cal').boundingBox()).x), 0);
  await page.close();
  const encore = await ouvrir({ contexte });
  assert.deepEqual(await etat(encore), { side: 'closed', mode: 'push' });
  assert.deepEqual(encore.erreurs, []);
  await contexte.close();
});

test('en anglais, le volet parle anglais, et il se retraduit sans recharger', async () => {
  const page = await ouvrir({ largeur: 1200, hauteur: 700 });
  assert.equal(await page.locator('.side-search-input').getAttribute('placeholder'), 'Rechercher');
  assert.match(await page.locator('.side-search-input').getAttribute('aria-label'), /Rechercher un événement/);
  await page.locator('#app-settings').click();
  await page.locator('#app-settings-menu .app-menu-radio', { hasText: 'English' }).click();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.side-search-input').getAttribute('placeholder'), 'Search');
  assert.match(await page.locator('.side-search-input').getAttribute('aria-label'), /Search events/);
  assert.match(await page.locator('#side').innerText(), /Upcoming only/);
  assert.match(await page.locator('#app-side-toggle').getAttribute('aria-label'), /Close the panel/);
  assert.deepEqual(page.erreurs, []);
  await page.contexte.close();
});

test('le « … » d\'une rubrique : la masquer (pour soi, gardé à la visite suivante), « Tout afficher » la rend ; « Retirer l\'attribut » est grisé hors de Grist', async () => {
  const contexte = await navigateur.newContext({ viewport: { width: 1200, height: 700 }, locale: 'fr' });
  const page = await ouvrir({ contexte });
  const plus = page.locator('.side-section[data-key="attr:Categorie"] .side-more');
  assert.equal(await plus.getAttribute('aria-label'), 'Rubrique « Catégorie » : options');
  await page.locator('.side-section[data-key="attr:Categorie"] .side-row', { hasText: 'Projet' }).click();
  assert.equal(await sansDate(page), '1');
  await plus.click();
  const retirer = page.locator('#side-rubric-menu [data-id="remove"]');
  assert.equal(await retirer.getAttribute('aria-disabled'), 'true');
  await retirer.click({ force: true }); // Playwright ne clique pas d'office un élément aria-disabled ; une personne, si
  assert.match(await page.locator('#side-rubric-menu .app-menu-reason').innerText(), /Dans Grist seulement/);
  await page.locator('#side-rubric-menu [data-id="hide"]').click();
  assert.equal(await page.locator('.side-section[data-key="attr:Categorie"]').count(), 0);
  assert.equal(await sansDate(page), '2', 'une rubrique masquée ne filtre plus');
  assert.match(await page.locator('.side-hidden').innerText(), /Masquées : Catégorie/);
  await page.close();
  const encore = await ouvrir({ contexte });
  assert.equal(await encore.locator('.side-section[data-key="attr:Categorie"]').count(), 0, 'gardé dans le navigateur');
  await encore.locator('.side-hidden .side-link').click();
  assert.equal(await encore.locator('.side-section[data-key="attr:Categorie"]').count(), 1);
  assert.equal(await encore.locator('.side-hidden').count(), 0);
  assert.deepEqual(encore.erreurs, []);
  await contexte.close();
});

test('« Ajouter un attribut » au pied des rubriques : grisé hors de Grist, la raison dite au clic', async () => {
  const page = await ouvrir({ largeur: 1200, hauteur: 700 });
  const ajouter = page.locator('.side-add');
  assert.equal(await ajouter.getAttribute('aria-disabled'), 'true');
  await ajouter.click({ force: true });
  assert.match(await page.locator('.side-add-line .side-hint').innerText(), /Dans Grist seulement/);
  assert.equal(await page.locator('#app-attribute-window .pp-modal-box').isVisible().catch(() => false), false);
  await page.contexte.close();
});
