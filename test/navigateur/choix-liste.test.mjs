// Point 8 d'Antoine (04/12/2026) : les choix d'un attribut « en liste avec filtre de recherche ». Dans la bulle de création et dans la fiche : taper filtre la liste (sans accents),
// un clic pose ou retire, Entrée pose le seul choix trouvé, Échap vide la recherche sans fermer la bulle ; la liste tient dans le panneau de 700 × 400.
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

const VILLES = ['Bordeaux', 'Pessac', 'Talence', 'Mérignac', 'Bègles', 'Gradignan', 'Cenon'].map(value => ({ value, fill: null, text: null }));

test('bulle de création : la Ville en liste avec recherche ; deux Publics en liste ; ce qui est coché part', async () => {
  await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
    await page.evaluate(async villes => {
      const { createBubbleContent } = await import('/app/bubble/create-bubble.js');
      const { I18n } = await import('/kit/js/i18n.js');
      const boite = Object.assign(document.createElement('div'), { id: 'essai', className: 'app-bubble app-create' });
      boite.style.cssText = 'position: fixed; left: 8px; top: 8px; z-index: 50; background: var(--surface);';
      globalThis.demandes = [];
      globalThis.fermee = false;
      const fields = [{ colId: 'Ville', label: 'Ville', kind: 'choice', choices: villes, display: 'list' }, { colId: 'Public', label: 'Public', kind: 'choices', choices: villes.slice(0, 3), display: 'list' }];
      const { content } = createBubbleContent({ t: (cle, vars) => I18n.t(cle, vars), language: 'fr', request: { debut: '2026-12-04', fin: '2026-12-04' },
        info: { table: 'Evenements', agenda: 'Evenements', timed: true, withEnd: true, fields, person: null, demo: false },
        save: async demande => { globalThis.demandes.push(demande); }, more: async () => {}, close: () => { globalThis.fermee = true; } });
      boite.append(...content);
      document.body.append(boite);
    }, VILLES);
    const ville = page.locator('#essai .app-panel-row[data-col="Ville"]');
    // Repliée (audit de l'interface du 23/12/2026) : un champ, la liste au clic, une seule ouverte à la fois.
    const champ = ville.locator('.app-choice-button');
    assert.equal(await champ.innerText(), 'Choisir…');
    assert.equal(await ville.locator('.app-choice-list').isVisible(), false, 'repliée à l\'ouverture');
    assert.ok((await ville.boundingBox()).height <= 36, 'une ligne par attribut');
    await champ.click();
    assert.equal(await champ.getAttribute('aria-expanded'), 'true');
    assert.equal(await page.evaluate(() => document.activeElement?.className), 'app-choice-search', 'la recherche a le curseur');
    assert.equal(await ville.locator('.app-choice-option').count(), 7);
    assert.equal(await ville.locator('.app-chip').count(), 0, 'pas de boutons');
    await ville.locator('.app-choice-search').fill('meri');
    assert.deepEqual(await ville.locator('.app-choice-option').allTextContents(), ['Mérignac']);
    await ville.locator('.app-choice-search').press('Enter');
    assert.equal(await champ.innerText(), 'Mérignac', 'le choix se lit dans le champ');
    assert.equal(await ville.locator('.app-choice-list').isVisible(), false, 'un choix unique pris, la liste se replie');
    assert.equal(await page.evaluate(() => document.activeElement?.className.includes('app-choice-button')), true, 'le clavier revient au champ');
    await page.keyboard.press('ArrowDown');
    assert.equal(await ville.locator('[data-choice="Mérignac"]').getAttribute('aria-selected'), 'true');
    await ville.locator('.app-choice-search').fill('zzz');
    assert.equal(await ville.locator('.app-choice-none').textContent(), 'Aucun choix ne correspond');
    await ville.locator('.app-choice-search').press('Escape');
    assert.equal(await ville.locator('.app-choice-search').inputValue(), '');
    assert.equal(await page.evaluate(() => globalThis.fermee), false, 'Échap vide la recherche, la bulle reste');
    await ville.locator('.app-choice-search').press('Escape');
    assert.equal(await ville.locator('.app-choice-list').isVisible(), false, 'le second Échap replie la liste');
    assert.equal(await page.evaluate(() => globalThis.fermee), false, 'et la bulle reste ouverte');
    await champ.click();
    await ville.locator('[data-choice="Pessac"]').click();
    assert.deepEqual(await ville.locator('[aria-selected="true"]').allTextContents(), ['Pessac'], 'un Choix n\'en garde qu\'un');
    const publics = page.locator('#essai .app-panel-row[data-col="Public"]');
    await champ.click();
    await publics.locator('.app-choice-button').click();
    assert.equal(await ville.locator('.app-choice-list').isVisible(), false, 'une seule liste ouverte à la fois');
    await publics.locator('[data-choice="Bordeaux"]').click();
    await publics.locator('[data-choice="Talence"]').click();
    assert.equal(await publics.locator('.app-choice-list').isVisible(), true, 'un choix multiple laisse la liste ouverte');
    assert.equal(await publics.locator('.app-choice-button').innerText(), 'Bordeaux, Talence');
    await champ.click();
    const [box, bulle] = [await ville.locator('.app-choice-list').boundingBox(), await page.locator('#essai').boundingBox()];
    assert.ok(box.x + box.width <= bulle.x + bulle.width, JSON.stringify({ box, bulle }));
    await page.locator('#essai .app-create-title').fill('Forum');
    await page.locator('#essai .app-primary').click();
    await page.waitForFunction(() => globalThis.demandes.length === 1);
    assert.deepEqual(await page.evaluate(() => globalThis.demandes[0].values), { Ville: 'Pessac', Public: ['Bordeaux', 'Talence'] });
  });
});

test('fiche : un Tag en liste s\'ouvre sur la recherche ; un clic écrit ; grisé, la raison est dite', async () => {
  await avecLaPage({ largeur: 700, hauteur: 400 }, async page => {
    await page.evaluate(async villes => {
      const { panelBlock } = await import('/app/bubble/card-panel.js');
      const { I18n } = await import('/kit/js/i18n.js');
      globalThis.ecrits = [];
      globalThis.raisons = [];
      let on = ['Pessac'];
      const item = () => ({ type: 'tag', colId: 'Ville', label: 'Ville', multi: true, display: 'list', choices: villes.map(c => ({ ...c, on: on.includes(c.value) })) });
      const tag = { disabled: false, reason: '', set: async (colId, value) => { globalThis.ecrits.push([colId, value]); on = on.includes(value) ? on.filter(v => v !== value) : [...on, value]; }, latest: () => [item()] };
      const boite = Object.assign(document.createElement('div'), { id: 'essai', className: 'app-bubble' });
      boite.style.cssText = 'position: fixed; left: 8px; top: 8px; z-index: 50; background: var(--surface);';
      boite.append(panelBlock([item()], { t: (cle, vars) => I18n.t(cle, vars), tag, showReason: r => globalThis.raisons.push(r) }));
      const grise = Object.assign(document.createElement('div'), { id: 'grise' });
      grise.append(panelBlock([item()], { t: (cle, vars) => I18n.t(cle, vars), tag: { ...tag, disabled: true, reason: 'Lecture seule' }, showReason: r => globalThis.raisons.push(r) }));
      boite.append(grise);
      document.body.append(boite);
    }, VILLES);
    const ligne = page.locator('#essai > .app-bubble-panel .app-bubble-tag');
    assert.deepEqual(await ligne.locator('.app-panel-values').allTextContents(), ['Pessac']);
    assert.equal(await ligne.locator('.app-choice-list').isVisible(), false, 'fermée tant qu\'on n\'a pas cliqué la valeur');
    await ligne.locator('.app-panel-value').click();
    assert.equal(await page.evaluate(() => document.activeElement?.className), 'app-choice-search', 'la recherche a le curseur');
    await page.keyboard.type('cen');
    await ligne.locator('[data-choice="Cenon"]').click();
    assert.deepEqual(await page.evaluate(() => globalThis.ecrits), [['Ville', 'Cenon']]);
    assert.equal(await ligne.locator('[data-choice="Cenon"]').getAttribute('aria-selected'), 'true', 'relu après l\'écriture, la recherche gardée');
    const grisee = page.locator('#grise .app-bubble-tag');
    await grisee.locator('.app-panel-value').click();
    await grisee.locator('[data-choice="Talence"]').click({ force: true });
    assert.deepEqual(await page.evaluate(() => globalThis.raisons), ['Lecture seule']);
    assert.equal(await page.evaluate(() => globalThis.ecrits.length), 1);
  });
});
