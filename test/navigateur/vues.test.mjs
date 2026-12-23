// Le lot D dans un vrai navigateur (maquette v4.1) : Heures | Événements et « Grille des heures », les vues Année et Liste, la Catégorie et le Lieu sur les cartes, la Liste
// et la fiche, le fuseau dans le coin de l'en-tête des jours, la Liste à la place du Mois quand le cadre devient étroit. Sur la démonstration, avec le kit qui porte le
// correctif 0003 (le module dit ses vues dans `etat().vues`).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { demarrer } from './banc.mjs';

let banc;
before(async () => {
  assert.ok(existsSync(new URL('../../kit/js/calendrier/vue/annee.js', import.meta.url)), 'ces essais demandent le kit avec le correctif 0003 (docs/demandes-gfs/)');
  banc = await demarrer();
});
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

const periode = page => page.locator('#app-period').innerText();
const net = texte => texte.replace(/\s+/g, ' ').trim();
const choixGardes = page => page.evaluate(() => JSON.parse(Object.entries(localStorage).find(([key]) => key.endsWith('cal_display'))?.[1] ?? 'null'));

// « Options d'affichage… » du menu des vues : la fenêtre, puis un de ses réglages.
const options = async page => { await page.locator('#app-views').click(); await page.locator('#app-views-menu [data-id="display"]').click(); await page.locator('#app-display-window .pp-modal-box').waitFor(); return page.locator('#app-display-window'); };

test('Heures | Événements : les cartes à la place de la grille, le même choix que dans « Options d\'affichage », gardée à la visite suivante ; au Mois aussi (kit 0.41.0), caché en Liste', async () => {
  await essai({}, async (page, contexte) => {
    await page.keyboard.press('s');
    const titre = await periode(page);
    await page.locator('#app-mode-events').click();
    assert.equal(await page.locator('.cal-heures').count(), 0);
    assert.equal(await page.locator('.cal-cartes-col').count(), 7);
    assert.equal(await page.locator('#app-mode-events').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#app-mode-hours').getAttribute('aria-pressed'), 'false');
    assert.equal(await periode(page), titre, 'la période ne change pas');
    assert.equal(await (await options(page)).locator('[data-seg="events"]').getAttribute('aria-checked'), 'true');
    await page.keyboard.press('Escape');
    assert.equal((await choixGardes(page)).hours, false);
    await page.close();
    const encore = await banc.ouvrir({ contexte });
    await encore.keyboard.press('s');
    assert.equal(await encore.locator('.cal-cartes-col').count(), 7, 'gardé dans le navigateur');
    await (await options(encore)).locator('[data-seg="hours"]').click();
    assert.equal(await encore.locator('.cal-heures').count(), 1);
    assert.equal(await encore.locator('#app-mode-hours').getAttribute('aria-pressed'), 'true');
    await encore.keyboard.press('Escape');
    await encore.keyboard.press('m');
    assert.equal(await encore.locator('.app-bar-mode').isVisible(), true, 'en Mois : le mode « Événements » en cases du kit 0.41.0 (correctif 0008)');
    await encore.keyboard.press('l');
    assert.equal(await encore.locator('.app-bar-mode').isVisible(), false, 'en Liste, aucun mode');
    assert.deepEqual(encore.erreurs, []);
  });
});

test('les cartes disent l\'heure, la catégorie (la colonne des couleurs), le titre et le lieu ; la fiche en bulle dit le lieu', async () => {
  await essai({}, async page => {
    await page.keyboard.press('s');
    await page.locator('#app-mode-events').click();
    const carte = page.locator('.cal-carte', { hasText: 'Point d\'équipe' });
    assert.equal(net(await carte.locator('.cal-carte-heure').innerText()), '9 h 30 – 10 h 30');
    assert.equal(await carte.locator('.cal-carte-type').textContent(), 'Réunion');
    assert.equal(await carte.locator('.cal-carte-lieu').innerText(), 'Salle 2');
    await carte.click();
    const bulle = page.locator('.app-bubble[role="dialog"]');
    assert.equal(await bulle.locator('.app-bubble-row').first().innerText(), 'Salle 2', 'le lieu en tête des lignes de la fiche');
    assert.equal(await bulle.locator('.app-bubble-row .app-icon-pin').count(), 1);
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.id), '3', 'Échap rend le clavier à la carte');
  });
});

test('le coin de l\'en-tête des jours dit la ville du fuseau (« Paris ») ; le numéro de semaine est dans le titre de la barre', async () => {
  await essai({}, async page => {
    await page.keyboard.press('s');
    assert.equal(await page.locator('.cal-coin').innerText(), 'Paris');
    assert.match(await periode(page), / · S\d+$/);
    assert.equal(await page.locator('.cal-tete-jour').count(), 7);
  });
});

test('l\'Année : douze mois ; l\'en-tête d\'un mois l\'ouvre en vue Mois ; un jour ouvre la bulle de création de l\'app', async () => {
  await essai({}, async page => {
    await page.keyboard.press('a');
    assert.equal(await page.locator('.cal-an-mois').count(), 12);
    const annee = await periode(page);
    await page.locator('.cal-an-mois').nth(2).locator('.cal-an-tete').click();
    assert.equal(await page.locator('#app-views').innerText(), 'Mois');
    assert.match(await periode(page), new RegExp(`^Mars ${annee}$`));
    await page.keyboard.press('a');
    await page.locator('.cal-an-jour').nth(40).click();
    assert.equal(await page.locator('.app-create').isVisible(), true, 'la bulle de création de l\'app, pas la saisie du module');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.app-create').count(), 0);
  });
});

test('la Liste : par Date, les cartes avec leur affiche ; par Catégorie, une section par valeur de « Catégorie » ; une carte ouvre la fiche', async () => {
  await essai({}, async page => {
    await page.keyboard.press('l');
    assert.match(await periode(page), /^À partir du \d+ \S+$/);
    assert.ok(await page.locator('.cal-agenda-jour').count() >= 3);
    const point = page.locator('.cal-agenda-carte', { hasText: 'Point d\'équipe' });
    assert.equal(await point.locator('.cal-affiche-type').textContent(), 'Réunion');
    assert.equal(await point.locator('.cal-agenda-lieu').innerText(), 'Salle 2');
    await page.locator('.cal-agenda-choix[data-groupe="categorie"]').click();
    const titres = await page.locator('.cal-agenda-groupe-titre').allTextContents();
    assert.ok(titres.some(t => /^Réunion · 3$/.test(t)), titres.join(' | '));
    assert.ok(titres.at(-1).startsWith('Sans catégorie'), 'les lignes sans catégorie en dernier');
    await page.locator('.cal-agenda-ligne', { hasText: 'Atelier maquettes' }).click();
    assert.equal(await page.locator('.app-bubble-title').innerText(), 'Atelier maquettes');
  });
});

test('le cadre devient étroit : le Mois passe en Liste ; la Semaine en cartes montre ses jours en onglets', async () => {
  await essai({ viewport: { width: 1200, height: 700 } }, async page => {
    await page.keyboard.press('m');
    await page.setViewportSize({ width: 700, height: 400 });
    await page.waitForFunction(() => document.querySelector('#app-views')?.textContent.includes('Liste'));
    assert.equal(await page.locator('.cal-agenda-corps').count(), 1);
    await page.keyboard.press('m');
    assert.equal(await page.locator('#app-views').innerText(), 'Mois', 'déjà étroit : le Mois choisi reste');
    await page.keyboard.press('s');
    assert.equal(await page.locator('.app-bar-mode').isVisible(), false, 'en panneau, Heures | Événements laisse sa place (maquette) : « Options d\'affichage » le garde');
    await (await options(page)).locator('[data-seg="events"]').click();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.cal-onglet').count(), 7);
    assert.equal(await page.locator('.cal-cartes-col:visible').count(), 1, 'la seule colonne du jour courant');
    const largeur = await page.evaluate(() => document.documentElement.scrollWidth);
    assert.ok(largeur <= 700, `rien ne déborde : ${largeur}`);
  });
});

test('en anglais : « From November 23 », les vues et Heures | Événements parlent anglais', async () => {
  await essai({ locale: 'en-US' }, async page => {
    await page.keyboard.press('l');
    assert.match(await periode(page), /^From [A-Z][a-z]+ \d+$/);
    assert.equal(await page.locator('#app-views').innerText(), 'List');
    await page.keyboard.press('y');
    assert.equal(await page.locator('#app-views').innerText(), 'Year');
    await page.keyboard.press('w');
    assert.equal(await page.locator('#app-mode-events').innerText(), 'Events');
    assert.equal(await page.locator('#app-mode-events').getAttribute('title'), 'Only the events, as cards');
  });
});

// Retour d'Antoine du 03/12 (capture) : le menu des vues défilait en largeur et coupait les raccourcis ; la largeur allait à la liste, plus large que son cadre.
for (const barres of [false, true]) {
  test(`le menu des vues ne défile pas en largeur, raccourcis entiers, à 700 × 400${barres ? ' (avec une barre de défilement verticale qui prend sa place)' : ''}`, async () => {
    const page = await banc.ouvrir({ largeur: 700, hauteur: 400 });
    try {
      await page.locator('#app-views').click();
      const vu = await page.evaluate(barres => {
        const cadre = document.querySelector('#app-views-menu').closest('.app-menu');
        // Une barre classique (Windows, Firefox) : on la simule en retirant sa largeur au cadre.
        if (barres) cadre.style.setProperty('padding-right', '21px');
        const droite = cadre.getBoundingClientRect().right;
        const touches = [...cadre.querySelectorAll('.app-menu-key')].map(k => k.getBoundingClientRect().right);
        return { large: cadre.scrollWidth - cadre.clientWidth, coupees: touches.filter(r => r > droite - 1).length, n: touches.length };
      }, barres);
      assert.equal(vu.large, 0, JSON.stringify(vu));
      assert.equal(vu.coupees, 0, JSON.stringify(vu));
      assert.ok(vu.n >= 5);
    } finally {
      await page.contexte.close();
    }
  });
}

// Retour d'Antoine du 03/12 : choisir le premier jour de la semaine.
test('« La semaine commence le » Dimanche : le Mois et le mini-mois partent du dimanche', async () => {
  const page = await banc.ouvrir({ largeur: 1100, hauteur: 700 });
  try {
    await (await options(page)).locator('[data-seg="0"]').click();
    await page.keyboard.press('Escape');
    const entete = await page.locator('#calendar').evaluate(el => el.textContent);
    assert.match(entete, /DIM\.?\s*LUN|dim\.?\s*lun/i, entete.slice(0, 200));
    if (!await page.locator('#side').isVisible()) await page.locator('#app-side-toggle').click();
    const initiales = await page.locator('.side-month-names span').allInnerTexts();
    assert.deepEqual(initiales.slice(1), ['D', 'L', 'M', 'M', 'J', 'V', 'S']);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('la vue « Personnalisée » (kit 0.40.0) : au menu des vues ; « Options d\'affichage » en ôte le dimanche, la semaine n\'a plus que six jours, gardé à la visite suivante ; le dernier jour reste', async () => {
  await essai({}, async page => {
    await page.locator('#app-views').click();
    await page.locator('#app-views-menu [role="menuitem"]', { hasText: 'Personnalisée' }).click();
    assert.equal(await page.locator('.cal-tete-jour').count(), 7);
    const jours = (await options(page)).locator('[role="group"][aria-label="Vue Personnalisée"] button');
    assert.deepEqual(await jours.allInnerTexts(), ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim']);
    await jours.nth(6).click();
    await page.waitForFunction(() => document.querySelectorAll('.cal-tete-jour').length === 6);
    assert.equal(await jours.nth(6).getAttribute('aria-pressed'), 'false');
    assert.deepEqual((await choixGardes(page)).customDays, [1, 2, 3, 4, 5, 6]);
    for (const n of [0, 1, 2, 3, 4]) await jours.nth(n).click();
    await jours.nth(5).click();
    assert.equal(await jours.nth(5).getAttribute('aria-pressed'), 'true', 'le samedi, seul coché, reste');
    assert.equal(await page.locator('.display-why').innerText(), 'Un jour au moins reste montré.');
    await page.waitForFunction(() => document.querySelectorAll('.cal-tete-jour').length === 1);
  });
});
