// Retour d'Antoine du 04/12 midi (règle roue / « ⋯ ») : la roue règle la page (barre, vues, colonne de gauche, roue) ; « Simplifier sa fiche… » du « ⋯ » d'un agenda règle les outils de
// sa fiche. Les deux écrivent la même liste, chacune pour ses endroits seulement. Sur une source d'essai (la liste vit dans `globalThis.ecrit`).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { demarrer } from './banc.mjs';

let banc;
before(async () => { banc = await demarrer(); });
after(async () => { await banc?.arreter(); });

async function fenetres(page, depart) {
  await page.evaluate(async depart => {
    const { createUiWindow } = await import('/app/ui/window.js');
    const { createUiProfile } = await import('/app/ui/apply.js');
    const { I18n } = await import('/kit/js/i18n.js');
    const profile = createUiProfile({ root: document.getElementById('app'), storage: null });
    globalThis.ecrit = [];
    profile.setPage(depart);
    const hote = { problem: () => null, refusal: () => 'status.error', roles: () => null, async set(liste) { globalThis.ecrit.push(liste); profile.setPage(liste); } };
    globalThis.fenetres = { page: createUiWindow({ I18n, profile, page: hote }), fiche: createUiWindow({ I18n, profile, page: hote, scope: 'card' }) };
  }, depart);
}

const cases = (page, id) => page.locator(`${id} input[data-focus^="all:"]`).evaluateAll(list => list.map(el => el.dataset.focus.slice(4)));

test('la fenêtre de la roue ne montre que la page, celle de la fiche que ses outils', async () => {
  const page = await banc.ouvrir({});
  try {
    await fenetres(page, []);
    await page.evaluate(() => globalThis.fenetres.page.open());
    const roue = await cases(page, '#app-ui-window');
    assert.ok(roue.includes('search') && roue.includes('view-jour') && roue.includes('side') && roue.includes('trashBin'), JSON.stringify(roue));
    assert.ok(!roue.some(key => ['postpone', 'person', 'trash', 'repeat', 'times'].includes(key)), 'aucun outil de la fiche dans la roue');
    assert.equal(await page.locator('#app-ui-title:visible').innerText(), 'Simplifier l\'affichage');
    await page.keyboard.press('Escape');
    await page.evaluate(() => globalThis.fenetres.fiche.open());
    assert.deepEqual(await cases(page, '#app-ui-card-window'), ['postpone', 'person', 'trash', 'repeat', 'times']);
    assert.equal(await page.locator('#app-ui-card-title').innerText(), 'Simplifier sa fiche');
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('chaque fenêtre ne change que ses endroits : la fiche garde ce que la roue a masqué, et le profil « agenda d\'événements » de l\'une ne touche pas l\'autre', async () => {
  const page = await banc.ouvrir({});
  try {
    await fenetres(page, ['search', 'repeat']);
    await page.evaluate(() => globalThis.fenetres.fiche.open());
    await page.locator('#app-ui-card-window input[data-focus="all:times"]').click();
    assert.deepEqual(await page.evaluate(() => globalThis.ecrit.at(-1)), ['search', 'repeat', 'times'], 'la recherche, masquée depuis la roue, reste');
    await page.locator('#app-ui-card-window .app-ui-action[data-focus="events"]').click();
    const apres = await page.evaluate(() => globalThis.ecrit.at(-1));
    assert.deepEqual(apres.filter(key => ['postpone', 'person'].includes(key)), ['postpone', 'person'], 'le profil règle la fiche');
    assert.ok(apres.includes('search') && !apres.includes('view-jour') && !apres.includes('mode'), `et pas la page : ${apres}`);
    await page.locator('#app-ui-card-window .app-ui-action[data-focus="all"]').click();
    assert.deepEqual(await page.evaluate(() => globalThis.ecrit.at(-1)), ['search'], '« Tout réafficher » ne réaffiche que la fiche');
    await page.keyboard.press('Escape');
    await page.evaluate(() => globalThis.fenetres.page.open());
    await page.locator('#app-ui-window .app-ui-action[data-focus="events"]').click();
    const roue = await page.evaluate(() => globalThis.ecrit.at(-1));
    assert.ok(roue.includes('mode') && roue.includes('view-jour') && !roue.includes('postpone'), `la roue règle la page : ${roue}`);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});
