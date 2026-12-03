// Les heures modifiables dans la fiche (retour d'Antoine du 03/12 : « il faut aussi pouvoir modifier à la main l'heure de début et de fin », directement dans la fiche), dans un
// vrai navigateur, sur la démonstration : la ligne de la date porte les deux champs ; chaque heure gardée s'écrit tout de suite, la fiche reste ouverte, Ctrl+Z la rend ; une
// journée se donne des heures ; un événement sur plusieurs jours grise les champs avec leur raison ; le panneau de 700 × 400. Dans Grist : test/grist/essais-heures.cjs.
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

async function attendre(lire, forme, message) {
  let vu = '';
  for (let essai = 0; essai < 40; essai += 1) {
    vu = await lire();
    if (forme.test(vu)) return vu;
    await new Promise(resolu => setTimeout(resolu, 50));
  }
  assert.fail(`${message ?? 'attendu'} : ${forme} ; vu : « ${vu} »`);
}

const GRAND = { largeur: 1440, hauteur: 850 };
const avis = page => page.locator('.app-notice > span').innerText();
const bloc = (page, titre) => page.locator('.cal-bloc:not(.cal-fantome)').filter({ hasText: titre });
const fiche = page => page.locator('.app-event-card');
const champ = (page, nom) => fiche(page).locator(`.app-time-${nom}`);
const taper = async (page, nom, texte, touche = 'Tab') => { await champ(page, nom).fill(texte); await champ(page, nom).press(touche); };
const heures = async page => [await champ(page, 'start').inputValue(), await champ(page, 'end').inputValue()];

test('la fiche : l\'heure de début tapée déplace l\'événement avec sa durée, l\'heure de fin la change ; la fiche reste ouverte, l\'avis le dit ; une fin avant le début est refusée ; Ctrl+Z rend tout', async () => {
  await avecLaPage(GRAND, async page => {
    await page.keyboard.press('s');
    await bloc(page, 'Point d\'équipe').click();
    assert.match(await fiche(page).locator('.app-bubble-when-text').innerText(), /^\S+ \d+ \S+ 20\d\d ·\s*$/);
    assert.deepEqual(await heures(page), ['09:30', '10:30']);
    await taper(page, 'start', '14h');
    await attendre(() => avis(page), /^« Point d'équipe » déplacé au .+, 14\sh$/);
    assert.match(await bloc(page, 'Point d\'équipe').locator('.cal-heure').innerText(), /14\sh\s–\s15\sh/);
    assert.equal(await fiche(page).count(), 1, 'la fiche reste ouverte');
    assert.deepEqual(await heures(page), ['14:00', '15:00']);
    await taper(page, 'end', '1545', 'Enter');
    await attendre(() => avis(page), /^« Point d'équipe » finit le .+, 15\sh\s45$/);
    assert.match(await bloc(page, 'Point d\'équipe').locator('.cal-heure').innerText(), /14\sh\s–\s15\sh\s45/);
    await taper(page, 'end', '13:00');
    assert.match(await fiche(page).locator('.app-bubble-reason').innerText(), /L'heure de fin doit venir après celle du début/);
    assert.deepEqual(await heures(page), ['14:00', '15:45'], 'l\'heure d\'avant revient');
    await taper(page, 'start', 'midi');
    assert.match(await fiche(page).locator('.app-bubble-reason').innerText(), /^Heure illisible/);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Control+z');
    await attendre(() => bloc(page, 'Point d\'équipe').locator('.cal-heure').innerText(), /14\sh\s–\s15\sh$/);
    await page.keyboard.press('Control+z');
    await attendre(() => bloc(page, 'Point d\'équipe').locator('.cal-heure').innerText(), /9\sh\s30\s–\s10\sh\s30/);
  });
});

test('la fiche : une journée se donne des heures en tapant le début ; sur plusieurs jours, les champs restent grisés et un clic dit pourquoi', async () => {
  await avecLaPage(GRAND, async page => {
    await page.keyboard.press('s');
    await page.locator('#calendar').getByText('Arbitrage budget', { exact: true }).first().click();
    assert.match(await fiche(page).locator('.app-bubble-when-text').innerText(), /· journée ·\s*$/);
    assert.deepEqual(await heures(page), ['', '']);
    await taper(page, 'start', '16:00');
    await attendre(() => avis(page), /^« Arbitrage budget » déplacé au .+, 16\sh$/);
    await bloc(page, 'Arbitrage budget').waitFor();
    assert.match(await bloc(page, 'Arbitrage budget').locator('.cal-heure').innerText(), /16\sh\s–\s17\sh/);
    await page.keyboard.press('Escape');
    await page.locator('#calendar').getByText('Rédiger le cahier des charges', { exact: true }).first().click();
    for (const nom of ['start', 'end']) assert.equal(await champ(page, nom).getAttribute('aria-disabled'), 'true', nom);
    await champ(page, 'start').click({ force: true }); // aria-disabled : Playwright le croit inactif
    assert.match(await fiche(page).locator('.app-bubble-reason').innerText(), /^Sur plusieurs jours/);
  });
});

test('700 × 400 : la fiche et ses heures tiennent dans le cadre, la ligne de la date sur deux lignes au plus', async () => {
  await avecLaPage({ largeur: 700, hauteur: 400 }, async page => {
    await page.keyboard.press('s');
    await bloc(page, 'Point d\'équipe').click();
    const [b, quand] = [await fiche(page).boundingBox(), await fiche(page).locator('.app-bubble-when').boundingBox()];
    assert.ok(b.y >= 0 && b.y + b.height <= 400 && b.x >= 0 && b.x + b.width <= 700, JSON.stringify(b));
    assert.ok(quand.height < 64, `la ligne de la date : ${quand.height} px`);
  });
});
