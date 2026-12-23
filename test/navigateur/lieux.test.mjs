// « Nouvel attribut › Lieu » (consigne 017 de GFS, 04/12/2026) dans un vrai navigateur : ouvert quand GFS dit une table de lieux, grisé avec la phrase commune sinon (l'app seule,
// un GFS d'avant, aucune table), jamais masqué ; la phrase dit la Référence créée ; douze sortes tiennent à 700 × 400. Ce que GFS fait de `lieux` se mesure dans son labo.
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

// lieux : la réponse de `places()` (une liste, 'absent' pour l'app seule, 'ancien' pour un GFS d'avant) ; les annuaires répondent [] (Personne grisée).
async function fenetre(page, lieux) {
  await page.evaluate(async lieux => {
    const { createAttributeWindow } = await import('/app/attribute-window.js');
    const { I18n } = await import('/kit/js/i18n.js');
    globalThis.cree = null;
    const places = async () => {
      if (lieux === 'absent') throw new Error('GFS absent');
      if (lieux === 'ancien') throw Object.assign(new Error('x'), { code: 'GFS_INCONNU' });
      return lieux;
    };
    const win = createAttributeWindow({ I18n, context: () => ({ table: 'Evenements', columns: [{ id: 'Titre', label: 'Titre' }] }), directories: async () => [], places,
      onCreate: async (template, draft) => { globalThis.cree = { kind: template.id, name: draft.name, directory: draft.directory }; } });
    await win.open();
  }, lieux);
  return page.locator('#app-attribute-window');
}

const LIEUX = { name: 'Lieux', table: 'GFS_Places', column: 'Name', ref: 70, use: 'Use', capacity: 'Capacity' };
const SITES = { name: 'Sites', table: 'Sites', column: 'Libelle', ref: 81, use: null, capacity: null };

test('« Lieu » avec une table de lieux : ouvert ; la table dite, la phrase de la Référence ; « Créer la colonne » envoie la table', async () => {
  await avecLaPage({}, async page => {
    const win = await fenetre(page, [LIEUX]);
    const carte = win.locator('.attr-card[data-kind="place"]');
    assert.equal(await carte.getAttribute('aria-disabled'), null);
    assert.equal(await carte.innerText(), 'Lieu');
    await carte.click();
    assert.equal(await win.locator('#attr-name').inputValue(), 'Lieu');
    assert.equal(await win.locator('.attr-directory').innerText(), 'Lieux\nLieux');
    assert.match(await win.locator('.attr-summary').innerText(), /Calendrier\+ va créer la colonne Lieu \(Référence vers GFS_Places, qui montre Name\) dans la table Evenements/);
    await win.locator('#attr-name').fill('Salle');
    await win.locator('.pp-modal-primary').click();
    await page.waitForFunction(() => globalThis.cree);
    assert.deepEqual(await page.evaluate(() => globalThis.cree), { kind: 'place', name: 'Salle', directory: LIEUX });
  });
});

test('« Lieu » avec deux tables de lieux : la liste « Lieux » ; la seconde choisie part avec la création', async () => {
  await avecLaPage({}, async page => {
    const win = await fenetre(page, [LIEUX, SITES]);
    await win.locator('.attr-card[data-kind="place"]').click();
    await win.locator('#attr-directory').selectOption({ label: 'Sites' });
    assert.match(await win.locator('.attr-summary').innerText(), /Référence vers Sites, qui montre Libelle/);
    await win.locator('.pp-modal-primary').click();
    await page.waitForFunction(() => globalThis.cree);
    assert.equal(await page.evaluate(() => globalThis.cree.directory.table), 'Sites');
  });
});

test('« Lieu » sans table de lieux, seule ou dans un GFS d\'avant : grisé avec la phrase commune et « Sans lieux », jamais masqué ; Personne garde la sienne', async () => {
  for (const lieux of [[], 'absent', 'ancien']) {
    await avecLaPage({}, async page => {
      const win = await fenetre(page, lieux);
      const carte = win.locator('.attr-card[data-kind="place"]');
      await page.waitForFunction(() => document.querySelector('#app-attribute-window .attr-card[data-kind="place"] .attr-card-badge')?.textContent !== 'Vérification…');
      assert.equal(await carte.getAttribute('aria-disabled'), 'true', String(lieux));
      assert.equal(await carte.locator('.attr-card-badge').textContent(), 'Sans lieux');
      await carte.click({ force: true });
      assert.equal(await win.locator('.attr-reason').innerText(), Array.isArray(lieux) ? 'Le document n\'a pas encore de table des lieux : créez-la pour choisir une salle ou un bureau.'
        : 'Le document n\'a pas encore de lieux : créez un annuaire des lieux ou réglez le plan dans GFS.');
      assert.equal(await win.locator('#attr-name').count(), 0, 'rien n\'est choisi');
      assert.equal(await win.locator('.attr-card[data-kind="person"] .attr-card-badge').textContent(), 'Sans annuaire');
    });
  }
});

test('700 × 400 en anglais : douze sortes sur deux rangées, « Place » prête, la fenêtre tient sans défiler', async () => {
  await avecLaPage({ langue: 'en-GB' }, async page => {
    const win = await fenetre(page, [LIEUX]);
    await win.locator('.attr-card[data-kind="place"]').click();
    assert.equal(await win.locator('#attr-name').inputValue(), 'Place');
    assert.match(await win.locator('.attr-summary').innerText(), /Reference to GFS_Places, showing Name/);
    const boite = await win.locator('.pp-modal-box').boundingBox();
    assert.ok(boite.y >= 0 && boite.y + boite.height <= 400 && boite.x + boite.width <= 700, JSON.stringify(boite));
    const rangees = new Set(await win.locator('.attr-card').evaluateAll(cartes => cartes.map(c => Math.round(c.getBoundingClientRect().top))));
    assert.equal(rangees.size, 2, 'deux rangées');
    assert.ok(await win.locator('.pp-modal-body').evaluate(el => el.scrollHeight <= el.clientHeight + 1), 'sans défiler');
    if (process.env.CAL_CAPTURES) await win.locator('.pp-modal-box').screenshot({ path: `${process.env.CAL_CAPTURES}/nouvel-attribut-lieu.png` });
  });
});
