// Les idées d'Antoine du 02/12/2026 dans un vrai navigateur, sur la démonstration : les tâches de la description cochées dans la fiche (avec Annuler), « Reporter » et
// « Exporter en .ics » (un vrai fichier téléchargé). Dans Grist, les mêmes gestes se mesurent dans le labo (test/grist/essais.cjs).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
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

const ouvrirFiche = async (page, titre) => {
  await page.locator('#calendar').getByText(titre, { exact: true }).first().click();
  return page.locator('.app-bubble[role="dialog"]');
};

test('la fiche montre la description et ses tâches ; cocher l\'écrit, l\'avis le dit, et Annuler la décoche', async () => {
  await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
    let fiche = await ouvrirFiche(page, 'Rédiger le cahier des charges');
    const notes = fiche.locator('.app-bubble-notes');
    assert.equal(await notes.locator('.app-bubble-tasks-count').innerText(), '1 sur 3 tâches faites');
    assert.equal(await notes.locator('.app-bubble-note').innerText(), 'Étapes :');
    const cases = notes.locator('input[type="checkbox"]');
    assert.deepEqual(await cases.evaluateAll(list => list.map(c => c.checked)), [true, false, false]);
    await notes.getByText('Rédiger la première version').click();
    await page.getByText('Tâche cochée dans « Rédiger le cahier des charges »').waitFor();
    assert.equal(await cases.nth(1).isChecked(), true);
    await page.keyboard.press('Escape');
    await page.locator('#app-undo').click();
    await page.getByText('Annulé : Tâche cochée dans « Rédiger le cahier des charges »').waitFor();
    fiche = await ouvrirFiche(page, 'Rédiger le cahier des charges');
    assert.deepEqual(await fiche.locator('.app-bubble-notes input').evaluateAll(list => list.map(c => c.checked)), [true, false, false]);
    assert.equal(await fiche.locator('.app-bubble-notes').getAttribute('aria-label'), 'Description et tâches');
  });
});

test('« Reporter » : trois pastilles et un jour au choix ; « +1 semaine » déplace l\'événement, heure gardée, et Annuler le remet', async () => {
  await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
    await page.keyboard.press('s');
    let fiche = page.locator('.app-bubble[role="dialog"]');
    await page.locator('.cal-bloc:not(.cal-fantome)').filter({ hasText: 'Point d\'équipe' }).click();
    const ligne = fiche.locator('.app-bubble-postpone');
    assert.deepEqual(await ligne.locator('.app-chip').allInnerTexts(), ['Demain', 'Lundi prochain', '+1 semaine', 'OK']);
    await ligne.locator('[data-postpone="date"]').click();
    assert.equal(await fiche.locator('.app-bubble-reason').innerText(), 'Choisissez d\'abord un jour.', 'sans jour choisi, OK dit pourquoi');
    await ligne.locator('[data-postpone="week"]').click();
    assert.equal(await fiche.count(), 0, 'la fiche se ferme');
    await page.getByText(/« Point d'équipe » déplacé au .*9.h.30/).waitFor();
    const bloc = page.locator('.cal-bloc:not(.cal-fantome)').filter({ hasText: 'Point d\'équipe' });
    assert.equal(await bloc.count(), 0, 'il a quitté la semaine montrée');
    await page.locator('#app-undo').click();
    await bloc.waitFor();
  });
});

test('« Exporter en .ics » (roue) : un vrai fichier téléchargé, avec les événements datés de la démonstration', async () => {
  await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
    await page.locator('#app-settings').click();
    const ligne = page.locator('#app-settings-menu [data-id="export"]');
    assert.notEqual(await ligne.getAttribute('aria-disabled'), 'true');
    const [telechargement] = await Promise.all([page.waitForEvent('download'), ligne.click()]);
    assert.match(telechargement.suggestedFilename(), /\.ics$/);
    const texte = await readFile(await telechargement.path(), 'utf8');
    assert.ok(texte.startsWith('BEGIN:VCALENDAR\r\n'));
    assert.equal((texte.match(/BEGIN:VEVENT/g) ?? []).length, 7, 'sept événements datés, les deux « Sans date » laissés');
    assert.ok(texte.includes('SUMMARY:Point d\'équipe'));
    await page.getByText('7 événement(s) exporté(s) ; 2 sans date laissé(s) de côté').waitFor();
  });
});

test('700 × 400 : la fiche avec ses tâches et « Reporter » tient dans le cadre (elle défile ; trop haute pour passer sous la barre, elle monte en haut, comme les autres bulles)', async () => {
  await avecLaPage({ langue: 'en-GB' }, async page => {
    const fiche = await ouvrirFiche(page, 'Rédiger le cahier des charges');
    assert.equal(await fiche.locator('.app-bubble-tasks-count').innerText(), '1 of 3 tasks done');
    assert.equal(await fiche.locator('.app-bubble-postpone-label').innerText(), 'Postpone');
    const b = await fiche.boundingBox();
    assert.ok(b.x >= 0 && b.x + b.width <= 700 && b.y >= 0 && b.y + b.height <= 400, JSON.stringify(b));
    await fiche.locator('[data-postpone="tomorrow"]').scrollIntoViewIfNeeded();
    assert.ok(await fiche.locator('[data-postpone="tomorrow"]').isVisible(), 'on atteint « Reporter » en faisant défiler la fiche');
  });
});
