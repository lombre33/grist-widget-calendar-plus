// « Toujours enregistré » (règle 16, consigne 013 de GFS) dans un vrai navigateur : une valeur tapée dans la fiche et pas encore validée est écrite quand la page se cache ou se quitte, que GFS dit
// `fermer`, avec la même écriture qu'à Entrée ; la bulle de création, elle, n'écrit rien tant que « Enregistrer » n'est pas pressé.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { demarrer } from './banc.mjs';

let banc;
before(async () => { banc = await demarrer(); });
after(async () => { await banc?.arreter(); });

// La fiche d'un événement dont chaque écriture est gardée dans `ecrits` (colonne, valeur).
async function fiche(page) {
  await page.evaluate(async () => {
    const { eventCardContent } = await import('/app/bubble/event-card.js');
    const { cardPins } = await import('/app/bubble/fold.js');
    const { readChecklist } = await import('/app/grist/checklist.js');
    const { I18n } = await import('/kit/js/i18n.js');
    globalThis.ecrits = [];
    const cell = { disabled: false, reason: '', set: async (colId, value) => { globalThis.ecrits.push([colId, value]); return true; }, latest: () => [] };
    const tasks = { disabled: false, reason: '', toggle: async () => {} };
    const boite = Object.assign(document.createElement('div'), { id: 'fiche', className: 'app-bubble app-event-card' });
    boite.style.cssText = 'position: fixed; left: 8px; top: 8px; z-index: 50; width: 400px; background: var(--surface);';
    boite.append(...eventCardContent({ t: (k, v) => I18n.t(k, v), language: 'fr', line: { id: 3, titre: 'Atelier', lieu: '', debut: '2026-12-04T10:00', fin: '2026-12-04T11:00' },
      details: { agenda: 'Agenda', kind: '', rows: [], notes: readChecklist('Préparer'),
        roles: { title: { colId: 'Title', edit: 'text', raw: 'Atelier' }, place: { colId: 'Place', edit: 'text', raw: '' }, description: { colId: 'Description', edit: 'text', raw: 'Préparer' } } },
      cell, tasks, pins: cardPins(), close: () => {} }));
    document.body.append(boite);
  });
  return page.locator('#fiche');
}

test('un titre tapé et pas encore validé est écrit quand la page se cache ; une fois écrit, un second appel n\'écrit rien de plus', async () => {
  const page = await banc.ouvrir({ largeur: 1100, hauteur: 700 });
  try {
    const f = await fiche(page);
    await f.locator('.app-bubble-title [data-edit="Title"]').click();
    await f.locator('.app-bubble-title input').fill('Atelier pitch');
    assert.deepEqual(await page.evaluate(() => globalThis.ecrits), [], 'tant que rien ne valide, rien n\'est écrit (une écriture par geste, pas par frappe)');
    const aVoulu = await page.evaluate(async () => { const { commitOpenEdit } = await import('/app/grist/open-edit.js'); return commitOpenEdit(); });
    assert.equal(aVoulu, true);
    await page.waitForFunction(() => globalThis.ecrits.length === 1);
    assert.deepEqual(await page.evaluate(() => globalThis.ecrits), [['Title', 'Atelier pitch']]);
    assert.equal(await page.evaluate(async () => { const { commitOpenEdit } = await import('/app/grist/open-edit.js'); return commitOpenEdit(); }), false, 'plus aucun champ ouvert');
    assert.equal((await page.evaluate(() => globalThis.ecrits)).length, 1);
  } finally {
    await page.contexte.close();
  }
});

test('la description tapée est écrite par `pagehide` ; Échap abandonne la saisie de plein gré et rien n\'est écrit', async () => {
  const page = await banc.ouvrir({ largeur: 1100, hauteur: 700 });
  try {
    const f = await fiche(page);
    await page.evaluate(async () => { const { guardOpenEdits } = await import('/app/grist/open-edit.js'); guardOpenEdits(); });
    await f.locator('.app-bubble-title [data-edit="Title"]').click();
    await f.locator('.app-bubble-title input').fill('Abandonné');
    await f.locator('.app-bubble-title input').press('Escape');
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    assert.deepEqual(await page.evaluate(() => globalThis.ecrits), [], 'Échap : la personne a renoncé');
    await f.locator('[data-edit="Place"]').click();
    await f.locator('input[data-col="Place"]').fill('Amphi A');
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    await page.waitForFunction(() => globalThis.ecrits.length === 1);
    assert.deepEqual(await page.evaluate(() => globalThis.ecrits), [['Place', 'Amphi A']]);
  } finally {
    await page.contexte.close();
  }
});
