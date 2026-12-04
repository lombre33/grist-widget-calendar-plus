// La fenêtre « Exporter » dans un vrai navigateur, sur la démonstration (retour du porteur du 04/12 : « le menu d'export a complètement disparu ? » ; point 9 : le mois par défaut,
// la semaine, le trimestre, l'année ou des dates au choix). L'horloge est fixée au mercredi 2 décembre 2026 : les lignes de démonstration (de la semaine du 30 novembre à la
// suivante + 2) tombent toutes en décembre. Dans Grist, les mêmes gestes se mesurent dans le labo (test/grist/recette.cjs, test/grist/essais-idees.cjs).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { demarrer } from './banc.mjs';

let banc;
before(async () => { banc = await demarrer(); });
after(async () => { await banc?.arreter(); });

async function essai({ largeur = 700, hauteur = 400, langue = 'fr' } = {}, corps) {
  const contexte = await banc.nouveauContexte({ viewport: { width: largeur, height: hauteur }, locale: langue, timezoneId: 'Europe/Paris', acceptDownloads: true });
  await contexte.clock.setFixedTime(new Date('2026-12-02T10:00:00+01:00'));
  const page = await banc.ouvrir({ contexte });
  try {
    await corps(page);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await contexte.close();
  }
}

const fenetre = page => page.locator('#app-export-window');
const plage = page => fenetre(page).locator('.export-range').innerText();
const compte = page => fenetre(page).locator('.export-count').innerText();
const format = (page, nom) => fenetre(page).locator(`.export-format[data-format="${nom}"]`);

test('en grand, « Exporter » est dans la barre, avant la roue ; il ouvre la fenêtre sur le mois', async () => {
  await essai({ largeur: 1440, hauteur: 850 }, async page => {
    const bouton = page.locator('#app-export');
    assert.ok(await bouton.isVisible(), 'le bouton de la barre (il manquait : seul « Exporter en .ics » de la roue existait)');
    assert.equal(await bouton.getAttribute('aria-label'), 'Exporter');
    assert.equal(await bouton.getAttribute('title'), 'Exporter : images et PDF pour LinkedIn, fichier .ics');
    const b = await bouton.boundingBox();
    const roue = await page.locator('#app-settings').boundingBox();
    assert.ok(b.x + b.width <= roue.x && b.x >= 0, `avant la roue : ${JSON.stringify({ b, roue })}`);
    await bouton.click();
    await fenetre(page).locator('#app-export-title').waitFor();
    assert.equal(await fenetre(page).locator('#app-export-title').innerText(), 'Exporter');
    assert.equal(await fenetre(page).locator('[data-period="mois"]').getAttribute('aria-pressed'), 'true', 'le mois par défaut');
    assert.equal(await plage(page), 'Décembre 2026');
    assert.equal(await compte(page), '9 événements sur cette période');
    await page.keyboard.press('Escape');
    assert.equal(await fenetre(page).locator('#app-export-title').isVisible(), false);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'app-export', 'le focus revient au bouton');
  });
});

test('700 × 400 : la barre laisse « Exporter » à la roue (la période d\'abord) ; « Exporter… » y est la première ligne utilisable et la fenêtre tient dans le panneau', async () => {
  await essai({}, async page => {
    assert.equal(await page.locator('#app-export').isVisible(), false);
    assert.ok(await page.locator('#app-bar').evaluate(bar => bar.scrollWidth <= bar.clientWidth), 'la barre ne déborde pas');
    await page.locator('#app-settings').click();
    assert.match(await page.evaluate(() => document.activeElement.textContent), /^Exporter…/);
    await page.keyboard.press('Enter');
    await fenetre(page).locator('#app-export-title').waitFor();
    assert.equal(await plage(page), 'Décembre 2026');
    const cadre = await fenetre(page).locator('.pp-modal-box').boundingBox();
    assert.ok(cadre.x >= 0 && cadre.y >= 0 && cadre.x + cadre.width <= 700 && cadre.y + cadre.height <= 400, JSON.stringify(cadre));
    const ics = format(page, 'ics');
    await ics.scrollIntoViewIfNeeded();
    assert.ok(await ics.isVisible(), 'on atteint le fichier .ics en faisant défiler la fenêtre');
  });
});

test('la période : semaine, trimestre, année, ‹ › ; une période vide grise le .ics avec sa raison', async () => {
  await essai({ largeur: 1440, hauteur: 850 }, async page => {
    await page.locator('#app-export').click();
    await fenetre(page).locator('[data-period="semaine"]').click();
    assert.equal(await plage(page), '30 nov. – 6 décembre 2026 · S49');
    assert.equal(await compte(page), '4 événements sur cette période');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.period), 'semaine', 'le focus reste sur le bouton choisi');
    await fenetre(page).locator('[data-period="trimestre"]').click();
    assert.equal(await plage(page), '4e trimestre 2026');
    await fenetre(page).locator('[data-period="annee"]').click();
    assert.equal(await plage(page), '2026');
    await fenetre(page).locator('[data-period="mois"]').click();
    await fenetre(page).locator('[data-shift="1"]').click();
    assert.equal(await plage(page), 'Janvier 2027');
    assert.equal(await compte(page), '0 événement sur cette période');
    const ics = format(page, 'ics');
    assert.equal(await ics.getAttribute('aria-disabled'), 'true');
    await ics.click({ force: true }); // un bouton grisé se clique quand même : il dit sa raison
    assert.equal(await fenetre(page).locator('.export-reason').innerText(), 'Aucun événement sur cette période : changez de période ou de filtres.');
    await fenetre(page).locator('[data-shift="-1"]').click();
    await fenetre(page).locator('[data-shift="-1"]').click();
    assert.equal(await plage(page), 'Novembre 2026');
    assert.equal(await compte(page), '1 événement sur cette période', 'le cahier des charges commence le 28 novembre');
  });
});

test('dates au choix : deux dates, parties du mois montré ; le compte suit ; une date effacée grise le .ics', async () => {
  await essai({ largeur: 1440, hauteur: 850 }, async page => {
    await page.locator('#app-export').click();
    await fenetre(page).locator('[data-period="dates"]').click();
    const du = fenetre(page).locator('#app-export-from');
    const au = fenetre(page).locator('#app-export-to');
    assert.equal(await du.inputValue(), '2026-12-01');
    assert.equal(await au.inputValue(), '2026-12-31');
    await au.fill('2026-12-08');
    assert.equal(await compte(page), '5 événements sur cette période');
    await du.fill('');
    assert.equal(await compte(page), 'Choisissez les deux dates.');
    assert.equal(await format(page, 'ics').getAttribute('aria-disabled'), 'true');
  });
});

test('images et PDF : grisés, la raison écrite dans la fenêtre (hors de GFS : « Dans GFS seulement ») et redite au clic ; le .ics télécharge les événements du mois', async () => {
  await essai({ largeur: 1440, hauteur: 850 }, async page => {
    await page.locator('#app-export').click();
    for (const nom of ['image', 'pdf', 'detail']) assert.equal(await format(page, nom).getAttribute('aria-disabled'), 'true', nom);
    const note = fenetre(page).locator('.export-pp-note');
    assert.equal(await note.innerText(), 'Dans GFS seulement : Publipostage+ y fabrique ces fichiers d\'après des modèles que vous pouvez modifier.', 'consigne 016 : GFS le permet ; hors de GFS, la raison le dit');
    for (const modele of ['agenda-linkedin-mois', 'agenda-pdf-detaille']) {
      const lien = fenetre(page).locator(`.export-model[data-model="${modele}"]`);
      assert.equal(await lien.getAttribute('aria-disabled'), 'true', `« Modifier le modèle » grisé, jamais masqué : ${modele}`);
      assert.equal(await lien.getAttribute('title'), await note.innerText());
    }
    const fond = () => note.evaluate(e => getComputedStyle(e).backgroundColor);
    const avant = await fond();
    assert.equal(await note.getAttribute('data-said'), null);
    await format(page, 'image').click({ force: true });
    await page.evaluate(() => new Promise(requestAnimationFrame));
    assert.match(await note.innerText(), /^Dans GFS seulement/, 'le clic redit la raison écrite sous les formats');
    assert.equal(await note.getAttribute('data-said'), 'true');
    assert.notEqual(await fond(), avant, 'et la met en valeur : le clic d\'un grisé change toujours l\'écran');
    assert.equal(await note.getAttribute('role'), 'status');
    assert.equal(await fenetre(page).locator('.export-reason').isVisible(), false, 'sans la doubler en bas de la fenêtre');
    assert.equal(await format(page, 'ics').getAttribute('aria-disabled'), 'false');
    const [telechargement] = await Promise.all([page.waitForEvent('download'), format(page, 'ics').click()]);
    assert.equal(telechargement.suggestedFilename(), 'Demonstration-Decembre-2026.ics');
    const texte = await readFile(await telechargement.path(), 'utf8');
    assert.equal((texte.match(/BEGIN:VEVENT/g) ?? []).length, 9);
    await page.getByText('9 événement(s) exporté(s) dans un fichier .ics').waitFor();
    assert.equal(await fenetre(page).locator('#app-export-title').isVisible(), false, 'le fichier parti, la fenêtre se ferme');
  });
});

test('la roue garde « Exporter… », qui ouvre la même fenêtre ; « Pour moi » d\'« Exporter » masque le bouton de la barre et la ligne de la roue', async () => {
  await essai({ largeur: 1440, hauteur: 850 }, async page => {
    await page.locator('#app-settings').click();
    const ligne = page.locator('#app-settings-menu [data-id="export"]');
    assert.match(await ligne.innerText(), /^Exporter…/);
    await ligne.click();
    await fenetre(page).locator('#app-export-title').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('#app-settings').click();
    await page.locator('#app-settings-menu [data-id="simplify"]').click();
    await page.locator('input[data-focus="me:export"]').click();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#app-export').isVisible(), false);
    await page.locator('#app-settings').click();
    assert.equal(await page.locator('#app-settings-menu [data-id="export"]').count(), 0);
  });
});

test('en anglais : la fenêtre, ses périodes et ses formats', async () => {
  await essai({ largeur: 1440, hauteur: 850, langue: 'en-GB' }, async page => {
    await page.locator('#app-settings').click();
    await page.locator('#app-settings-menu [role="menuitemradio"]', { hasText: 'English' }).click();
    await page.keyboard.press('Escape');
    await page.locator('#app-export').click();
    assert.equal(await plage(page), 'December 2026');
    assert.equal(await compte(page), '9 events in this period');
    assert.equal(await fenetre(page).locator('[data-period="trimestre"]').innerText(), 'Quarter');
    assert.match(await format(page, 'detail').innerText(), /^Detailed PDF/);
    assert.match(await fenetre(page).locator('.export-pp-note').innerText(), /^In GFS only/);
  });
});
