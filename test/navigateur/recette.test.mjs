// La recette (docs/recette.md) sur la démonstration, dans le panneau de 700 × 400 : chaque zone ouverte tour à tour, en français puis en anglais.
//  - Libellés : aucun mot de l'autre langue, aucun identifiant de colonne, nom technique, clé de texte ni trou (règles de test/grist/recette-libelles.cjs).
//  - Clics : chaque bouton de la zone, actif ou grisé, change quelque chose à l'écran (capture avant et après). Retour du 04/12 : « Plus d'options » et « Modifier »
//    semblaient ne rien faire. La même recette se passe dans un vrai Grist, sur un agenda du modèle PUI : test/grist/recette.cjs.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { demarrer } from './banc.mjs';
import { demoRows, demoMacros, DEMO_ATTRIBUTES, DEMO_MACRO_COLUMN, DEMO_DESCRIPTION } from '../../app/demo-rows.js';

const { analyserTextes } = createRequire(import.meta.url)('../grist/recette-libelles.cjs');

let banc;
before(async () => { banc = await demarrer(); });
after(async () => { await banc?.arreter(); });

// Le texte des lignes de démonstration est une donnée, pas un libellé de l'app.
const DONNEES = [...demoRows(new Date()).flatMap(r => Object.values(r).filter(v => typeof v === 'string')), ...demoMacros(new Date()).flatMap(m => m.items.flatMap(i => Object.values(i).filter(v => typeof v === 'string'))),
  ...DEMO_ATTRIBUTES.flatMap(a => a.choices.map(c => c.value))];
const COLONNES = [...DEMO_ATTRIBUTES, DEMO_MACRO_COLUMN, DEMO_DESCRIPTION].map(c => ({ id: c.id, label: c.label }));
const PERMIS = ['Français', 'English', 'Grist Factory', 'Grist'];

// Un champ grisé (« Jusqu'au » d'un événement à heures) se clique aussi : il doit dire sa raison.
const BOUTONS = 'button, [role^="menuitem"], [role="button"], [role="tab"], input[type="checkbox"], input[type="radio"], input[aria-disabled="true"]';
// Un choix déjà fait (la vue en cours, la langue choisie) n'a rien à changer quand on le reclique : il n'est pas compté.
// La période choisie de « Exporter » (un groupe de boutons, un seul enfoncé) aussi.
const DEJA_CHOISI = '[aria-current="true"], [role="menuitemradio"][aria-checked="true"], [role="tab"][aria-selected="true"], [role="radio"][aria-checked="true"], .export-periods [aria-pressed="true"], .mod-circuit [aria-pressed="true"]';
// Le volet passe par-dessus le calendrier dans le panneau étroit : il est refermé avant d'ouvrir une autre zone.
const fermerVolet = async page => { if (await page.locator('#side').isVisible()) await page.click('#app-side-toggle'); };
// La barre part de la période suivante : « Aujourd'hui » a ainsi quelque chose à faire.
const ZONES = [
  { nom: 'barre', ouvrir: async page => { await fermerVolet(page); await page.click('#app-next'); }, portee: '#app-bar' },
  { nom: 'roue', ouvrir: async page => { await fermerVolet(page); await page.click('#app-settings'); }, portee: '#app-settings-menu' },
  { nom: 'menu des vues', ouvrir: async page => { await fermerVolet(page); await page.click('#app-views'); }, portee: '.app-menu' },
  { nom: 'Options d\'affichage', ouvrir: async page => { await fermerVolet(page); await page.click('#app-views'); await page.locator('#app-views-menu [data-id="display"]').click(); }, portee: '#app-display-window .pp-modal-box' },
  { nom: 'volet', ouvrir: async page => { if (!(await page.locator('#side').isVisible())) await page.click('#app-side-toggle'); }, portee: '#side' },
  { nom: 'fiche', ouvrir: async page => { await fermerVolet(page); await page.locator('#calendar .cal-carte:visible, #calendar .cal-evt:visible, #calendar .cal-bloc:visible').first().click(); }, portee: '.app-bubble[role="dialog"]' },
  { nom: 'bulle de création', ouvrir: async page => { await fermerVolet(page); await page.click('#app-create'); }, portee: '.app-create' },
  // « Exporter » (0.60.0) : à 700 × 400, le bouton laisse sa place à la période ; la fenêtre s'ouvre par la roue.
  { nom: 'Exporter', ouvrir: async page => { await fermerVolet(page); await page.click('#app-settings'); await page.locator('#app-settings-menu [data-id="export"]').click(); }, portee: '#app-export-window .pp-modal-box' },
];

// Tout le texte visible de la page : texte, aria-label, title, placeholder.
const lireTextes = page => page.evaluate(() => {
  const out = [];
  const visible = e => e.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) ?? true;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const p = n.parentElement;
    if (p && n.textContent.trim() && !['SCRIPT', 'STYLE', 'TEMPLATE'].includes(p.tagName) && visible(p)) out.push({ texte: n.textContent.trim(), ou: p.className || p.tagName });
  }
  for (const e of document.querySelectorAll('[aria-label], [title], [placeholder]')) {
    if (!visible(e)) continue;
    for (const a of ['aria-label', 'title', 'placeholder']) if (e.getAttribute(a)?.trim()) out.push({ texte: e.getAttribute(a).trim(), ou: `${e.tagName.toLowerCase()}.${e.className}` });
  }
  return out;
});

async function choisirLangue(page, langue) {
  if (langue === 'en') {
    await page.click('#app-settings');
    await page.locator('#app-settings-menu [role="menuitemradio"]', { hasText: 'English' }).click();
    await page.keyboard.press('Escape');
  }
}

async function ouvrirEn(langue) {
  const page = await banc.ouvrir({ langue });
  await choisirLangue(page, langue);
  return page;
}

for (const langue of ['fr', 'en']) {
  test(`libellés (${langue}) : chaque zone de la démonstration, sans mot de l'autre langue, identifiant de colonne, nom technique, clé ni trou`, async () => {
    const page = await ouvrirEn(langue);
    const constats = [];
    try {
      for (const zone of ZONES) {
        await page.reload();
        await page.waitForSelector('.app-bar');
        await choisirLangue(page, langue);
        await zone.ouvrir(page);
        await page.waitForTimeout(250);
        for (const c of analyserTextes(await lireTextes(page), { langue, colonnes: COLONNES, donnees: DONNEES, permis: PERMIS })) constats.push(`[${zone.nom}] ${c.regle} : ${c.detail} (${c.ou})`);
      }
      assert.deepEqual([...new Set(constats)], []);
      assert.deepEqual(page.erreurs, []);
    } finally { await page.contexte.close(); }
  });
}

// Un bouton est « sans effet » quand la page est la même, au pixel près, avant et après son clic (la souris déjà posée dessus, pour que le survol ne compte pas).
for (const zone of ZONES) {
  test(`clics (${zone.nom}) : chaque bouton, actif ou grisé, change quelque chose à l'écran`, async () => {
    const page = await ouvrirEn('fr');
    const sansEffet = [];
    try {
      await zone.ouvrir(page);
      const n = await page.locator(zone.portee).first().locator(BOUTONS).filter({ visible: true }).count();
      assert.ok(n > 0, `aucun bouton dans « ${zone.nom} »`);
      for (let i = 0; i < n; i++) {
        await page.reload();
        await page.waitForSelector('.app-bar');
        await zone.ouvrir(page);
        await page.waitForTimeout(200);
        const bouton = page.locator(zone.portee).first().locator(BOUTONS).filter({ visible: true }).nth(i);
        if (!(await bouton.count()) || await bouton.evaluate((e, sel) => e.matches(sel), DEJA_CHOISI)) continue;
        const nom = ((await bouton.innerText().catch(() => '')) || (await bouton.getAttribute('aria-label')) || (await bouton.getAttribute('title')) || `n° ${i}`).trim().split('\n')[0];
        await bouton.hover();
        await page.waitForTimeout(300);
        const avant = await page.screenshot();
        // Un téléchargement ou une page ouverte (un lien) est un effet, même si la page ne change pas.
        const telechargement = Promise.race([page.waitForEvent('download', { timeout: 900 }), page.contexte.waitForEvent('page', { timeout: 900 })]).then(() => true, () => false);
        // force : un bouton grisé (aria-disabled) se clique quand même, il doit dire sa raison.
        await bouton.click({ force: true });
        await page.waitForTimeout(700);
        if (avant.equals(await page.screenshot()) && !(await telechargement)) sansEffet.push(nom);
      }
      assert.deepEqual(sansEffet, [], `sans effet visible dans « ${zone.nom} »`);
    } finally { await page.contexte.close(); }
  });
}
