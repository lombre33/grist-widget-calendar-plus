// L'annuaire de GFS dans un vrai navigateur : grisé avec sa raison dans la démonstration (jamais hébergée par GFS), puis la bulle de création et la fiche telles que GFS
// les verra, sur un hôte d'essai qui rend la personne choisie. Ce que GFS fait de `choisirPersonne` se mesure chez lui, dans son labo, avec la vraie app.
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

test('démonstration : « Ajouter une personne de l\'annuaire » (fiche) et « Choisir dans l\'annuaire… » (création) sont grisés, jamais masqués, et disent pourquoi', async () => {
  await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
    await page.keyboard.press('s');
    await page.locator('.cal-bloc:not(.cal-fantome)').filter({ hasText: 'Point d\'équipe' }).click();
    const fiche = page.locator('.app-bubble[role="dialog"]');
    const outil = fiche.locator('[data-tool="person-plus"]');
    assert.equal(await outil.getAttribute('aria-label'), 'Ajouter une personne de l\'annuaire');
    assert.equal(await outil.getAttribute('aria-disabled'), 'true');
    await outil.click({ force: true });
    assert.equal(await fiche.locator('.app-bubble-reason').innerText(), 'Dans Grist Factory Suite seulement : l\'annuaire est celui de GFS.');
    assert.equal(await fiche.count(), 1, 'un outil grisé ne ferme pas la fiche');
    await page.keyboard.press('Escape');
    await page.locator('#side-create').click();
    const bulle = page.locator('.app-create');
    const choisir = bulle.locator('.app-create-person .app-link-button');
    assert.equal(await choisir.innerText(), 'Choisir dans l\'annuaire…');
    assert.equal(await choisir.getAttribute('aria-disabled'), 'true');
    await choisir.click({ force: true });
    assert.equal(await bulle.locator('.app-bubble-reason').innerText(), 'Dans Grist Factory Suite seulement : l\'annuaire est celui de GFS.');
    assert.equal(await bulle.locator('.app-create-person-name').count(), 0);
  });
});

test('700 × 400 en anglais : la ligne de l\'annuaire tient dans la bulle de création, qui tient dans le cadre', async () => {
  await avecLaPage({ langue: 'en-GB' }, async page => {
    await page.locator('#app-create').click();
    const bulle = page.locator('.app-create');
    assert.equal(await bulle.locator('.app-create-person .app-link-button').innerText(), 'Choose from the directory…');
    const [b, barre] = [await bulle.boundingBox(), await page.locator('.app-bar').boundingBox()];
    assert.ok(b.x >= 0 && b.x + b.width <= 700 && b.y >= barre.y + barre.height && b.y + b.height <= 400, JSON.stringify(b));
    const ligne = await bulle.locator('.app-bubble-row:has(.app-create-person)').boundingBox();
    assert.ok(ligne.height <= 24, `la ligne ne grandit pas la bulle : ${ligne.height}`);
  });
});

// La bulle de création comme dans GFS : un hôte d'essai rend « Camille Martin », puis rien (la personne annule), puis un refus.
async function bulleHebergee(page) {
  await page.evaluate(async () => {
    const { createBubbleContent } = await import('/app/bubble/create-bubble.js');
    const { I18n } = await import('/kit/js/i18n.js');
    const boite = Object.assign(document.createElement('div'), { id: 'essai', className: 'app-bubble app-create' });
    boite.style.cssText = 'position: fixed; left: 8px; top: 8px; z-index: 50; width: 340px; background: var(--surface);';
    globalThis.demandes = [];
    let appels = 0;
    const pickPerson = async () => {
      appels += 1;
      if (appels === 3) throw Object.assign(new Error('refusé'), { reasonText: 'GFS ne laisse pas encore Calendrier+ choisir dans l\'annuaire.' });
      return appels === 2 ? '' : 'Camille Martin';
    };
    const { content } = createBubbleContent({ t: (cle, vars) => I18n.t(cle, vars), language: 'fr', request: { debut: '2026-12-02', fin: '2026-12-02' },
      info: { table: 'Evenements', timed: true, withEnd: true, choices: null, person: null, demo: false },
      save: async demande => { globalThis.demandes.push(demande); }, more: async () => {}, close: () => {}, pickPerson });
    boite.append(...content);
    document.body.append(boite);
  });
  return page.locator('#essai');
}

test('dans GFS : « Choisir dans l\'annuaire… » pose le nom, « Changer… » le garde si la personne annule, un refus se dit ; Enregistrer l\'envoie ; × le retire', async () => {
  await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
    const bulle = await bulleHebergee(page);
    const choisir = bulle.locator('.app-create-person .app-link-button');
    assert.equal(await choisir.getAttribute('aria-disabled'), 'false');
    assert.match(await choisir.getAttribute('title'), /seul le nom de la personne choisie s'écrit/);
    await choisir.click();
    assert.equal(await bulle.locator('.app-create-person-name').innerText(), 'Camille Martin');
    assert.equal(await choisir.innerText(), 'Changer…');
    await choisir.click();
    assert.equal(await bulle.locator('.app-create-person-name').innerText(), 'Camille Martin', 'annulé dans GFS : le nom reste');
    await choisir.click();
    assert.equal(await bulle.locator('.app-bubble-reason').innerText(), 'GFS ne laisse pas encore Calendrier+ choisir dans l\'annuaire.');
    await bulle.locator('.app-create-title').fill('Revue');
    await bulle.locator('.app-primary').click();
    assert.equal(await page.evaluate(() => globalThis.demandes[0].person), 'Camille Martin');
    const retirer = bulle.locator('.app-create-person-clear');
    assert.equal(await retirer.getAttribute('aria-label'), 'Retirer Camille Martin');
    await retirer.click();
    assert.equal(await bulle.locator('.app-create-person-name').count(), 0);
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Choisir dans l\'annuaire…', 'le clavier revient au bouton');
    await bulle.locator('.app-primary').click();
    assert.equal(await page.evaluate(() => globalThis.demandes[1].person), null);
  });
});

test('dans GFS : l\'outil de la fiche ferme la fiche puis ouvre l\'annuaire (l\'avis dira ensuite ce qui est écrit)', async () => {
  await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
    const ordre = await page.evaluate(async () => {
      const { eventCardContent } = await import('/app/bubble/event-card.js');
      const { I18n } = await import('/kit/js/i18n.js');
      const traces = [];
      const contenu = eventCardContent({ t: (cle, vars) => I18n.t(cle, vars), language: 'fr', line: { id: 4, titre: 'Atelier', debut: '2026-12-02', fin: '2026-12-02', responsables: ['Ada'] },
        details: { agenda: 'Evenements', kind: '', rows: [] }, showInGrist: { run: () => {} }, person: { run: () => traces.push('annuaire') }, close: () => traces.push('fermée') });
      const boite = Object.assign(document.createElement('div'), { id: 'essai' });
      boite.append(...contenu);
      document.body.append(boite);
      const outil = boite.querySelector('[data-tool="person-plus"]');
      outil.click();
      return [outil.getAttribute('aria-disabled'), outil.title, ...traces];
    });
    assert.deepEqual(ordre, ['false', 'Ajouter une personne de l\'annuaire', 'fermée', 'annuaire']);
  });
});

// Consigne 003 de GFS : la fiche ouverte avec un adaptateur dont `personRefusal()` rend null (dans GFS, la colonne Personne prête) a son outil actif.
test('dans GFS : la fiche ouverte avec un adaptateur qui rend null a son outil « Ajouter une personne de l\'annuaire » actif (aria-disabled="false")', async () => {
  await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
    const etat = await page.evaluate(async () => {
      const { eventCardContent } = await import('/app/bubble/event-card.js');
      const { cardTools } = await import('/app/shell.js');
      const { I18n } = await import('/kit/js/i18n.js');
      const t = (cle, vars) => I18n.t(cle, vars);
      const line = { id: 4, titre: 'Atelier', debut: '2026-12-02', fin: '2026-12-02', responsables: [] };
      const outils = cardTools({ t, adapter: { personRefusal: () => null, showInGrist: () => {} } }, line);
      const contenu = eventCardContent({ t, language: 'fr', line, details: { agenda: 'Evenements', kind: '', rows: [] }, ...outils, close: () => {} });
      const boite = Object.assign(document.createElement('div'), { id: 'essai' });
      boite.append(...contenu);
      document.body.append(boite);
      const outil = boite.querySelector('[data-tool="person-plus"]');
      return [outil.getAttribute('aria-disabled'), boite.querySelector('.app-bubble-reason')?.textContent ?? ''];
    });
    assert.deepEqual(etat, ['false', '']);
  });
});
