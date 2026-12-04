// Le profil d'interface dans un vrai navigateur (« Simplifier l'affichage », 03/12/2026) : la ligne de la roue, la fenêtre et ses deux cases, le profil « agenda d'événements »
// (Heures | Événements, Jour et Gantt, Temps passé disparaissent ; le Mois et la Liste restent), « Pour moi » gardé à la visite suivante, Annuler. Sur la démonstration.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { demarrer } from './banc.mjs';

let banc;
before(async () => { banc = await demarrer(); });
after(async () => { await banc?.arreter(); });

const GRAND = { viewport: { width: 1440, height: 850 }, locale: 'fr', timezoneId: 'Europe/Paris' };

async function essai(options, corps) {
  const contexte = await banc.nouveauContexte({ ...GRAND, ...options });
  const page = await banc.ouvrir({ contexte });
  try {
    await corps(page, contexte);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await contexte.close();
  }
}

const ouvrirFenetre = async page => {
  await page.locator('#app-settings').click();
  await page.locator('#app-settings-menu [data-id="simplify"]').click();
  await page.locator('#app-ui-window [role="dialog"], #app-ui-window').first().waitFor();
};
const masque = page => page.locator('#app').getAttribute('data-hide');
const vues = async page => {
  await page.locator('#app-views').click();
  const ids = await page.locator('#app-views-menu [data-id^="view-"]').evaluateAll(list => list.map(el => el.dataset.id));
  await page.keyboard.press('Escape');
  return ids;
};

test('la roue a « Simplifier l\'affichage… » ; le profil « agenda d\'événements » masque pour tous, la vue Jour quitte le menu et la page passe au Mois ; Annuler remet tout', async () => {
  await essai({}, async page => {
    await page.keyboard.press('j');
    assert.ok((await vues(page)).includes('view-jour'));
    await ouvrirFenetre(page);
    assert.equal(await page.locator('#app-ui-title').innerText(), 'Simplifier l\'affichage');
    await page.locator('.app-ui-action[data-focus="events"]').click();
    assert.match(await masque(page), /\bmode\b.*\bview-jour\b.*\brecap\b/);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.app-bar > .app-bar-mode').isVisible(), false);
    assert.equal(await page.locator('.side-recap').count() ? await page.locator('.side-recap').isVisible() : false, false);
    assert.deepEqual(await vues(page), ['view-semaine', 'view-mois', 'view-annee', 'view-liste']);
    assert.notEqual(await page.locator('#app-period').innerText(), '', 'une vue reste montrée');
    await page.keyboard.press('j');
    assert.notEqual(await page.locator('#app-views .app-bar-view-label').innerText(), 'Jour', 'la touche J ne rouvre pas une vue masquée');
    await page.locator('#app-undo').click();
    assert.equal(await masque(page), null, 'Annuler retire le profil');
  });
});

test('« Pour moi » : masquer la recherche pour soi seulement, gardé à la visite suivante ; la case « Pour moi » d\'un élément masqué pour tous est grisée avec sa raison', async () => {
  await essai({}, async (page, contexte) => {
    await ouvrirFenetre(page);
    await page.locator('input[data-focus="me:search"]').click();
    assert.equal(await masque(page), 'search');
    await page.locator('input[data-focus="all:recap"]').click();
    const grisee = page.locator('input[data-focus="me:recap"]');
    assert.equal(await grisee.getAttribute('aria-disabled'), 'true');
    await grisee.click({ force: true });
    assert.equal(await grisee.isChecked(), false, 'la case grisée ne bouge pas');
    assert.match(await page.locator('.app-ui-why').innerText(), /Masqué pour tous/);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.app-bar-search').isVisible(), false);
    const suivante = await banc.ouvrir({ contexte });
    try {
      assert.equal(await suivante.locator('#app').getAttribute('data-hide'), 'search', '« Pour moi » revient ; « Pour tous » de la démonstration non (rien n\'est enregistré)');
    } finally {
      await suivante.close();
    }
  });
});

test('dans le panneau de 700 × 400, la fenêtre tient et défile ; « Créer » masqué : le bouton part et un clic dans une case vide n\'ouvre rien', async () => {
  await essai({ viewport: { width: 700, height: 400 } }, async page => {
    await ouvrirFenetre(page);
    const boite = await page.locator('#app-ui-window .pp-modal, #app-ui-window [role="dialog"]').first().boundingBox();
    assert.ok(boite && boite.height <= 400 && boite.width <= 700, JSON.stringify(boite));
    await page.locator('input[data-focus="all:create"]').click();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#app-create').isVisible(), false);
    await page.keyboard.press('m');
    await page.locator('.cal-jour, .cal-case').first().click({ position: { x: 5, y: 30 } }).catch(() => {});
    assert.equal(await page.locator('.app-bubble-create, #app-create-bubble').count(), 0);
  });
});

// Recette du 04/12/2026 : « Tout réafficher pour moi » ne changeait rien quand rien n'était masqué pour moi. Grisé, avec sa raison dite sous les boutons, visible.
test('« Tout réafficher » grisé quand rien n\'est masqué, sa raison sous les boutons ; actif dès qu\'un élément est masqué', async () => {
  await essai({}, async page => {
    await ouvrirFenetre(page);
    const win = page.locator('#app-ui-window');
    const pourMoi = win.locator('[data-focus="mine"]');
    assert.equal(await pourMoi.getAttribute('aria-disabled'), 'true');
    await pourMoi.click({ force: true });
    assert.equal(await win.locator('.app-ui-why').innerText(), 'Rien n\'est masqué pour vous.');
    const [raison, actions] = [await win.locator('.app-ui-why').boundingBox(), await win.locator('.app-ui-actions').boundingBox()];
    assert.ok(raison.y >= actions.y + actions.height - 1 && raison.y < actions.y + actions.height + 40, 'juste sous les boutons');
    await win.locator('[data-focus="me:search"]').click();
    assert.equal(await win.locator('[data-focus="mine"]').getAttribute('aria-disabled'), null);
  });
});
