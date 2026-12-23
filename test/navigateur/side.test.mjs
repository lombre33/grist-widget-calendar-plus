// Le volet de gauche dans un vrai navigateur (Chromium), sur la démonstration : fermé et par-dessus le calendrier dans le panneau de 700 × 400, ouvert et à côté à 900 px et plus,
// le mini-mois qui mène au jour choisi, la rubrique « Catégorie » et la recherche qui filtrent les lignes données au module, le clavier, les deux langues.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { demarrer } from './banc.mjs';

let banc;
before(async () => { banc = await demarrer(); });
after(async () => { await banc?.arreter(); });

const ouvrir = options => banc.ouvrir(options);

const sansDate = page => page.locator('#app-undated .app-bar-count').innerText();
const titre = page => page.locator('#app-period').innerText();
// Passer en vue Semaine par le menu des vues de la barre (le volet par-dessus se ferme au clic à côté : on le rouvre).
async function semaine(page) {
  await page.locator('#app-views').click();
  await page.locator('#app-views-menu [role="menuitem"]', { hasText: 'Semaine' }).click();
  if (!await page.locator('#side').isVisible()) await page.locator('#app-side-toggle').click();
}
const etat = page => page.evaluate(() => ({ side: document.getElementById('app').dataset.side, mode: document.getElementById('app').dataset.sideMode }));

test('700 × 400 : le volet commence fermé, le bouton ☰ est en haut à gauche, et la barre du calendrier tient sur une ligne en français', async () => {
  const page = await ouvrir();
  assert.deepEqual(await etat(page), { side: 'closed', mode: 'over' });
  assert.equal(await page.locator('#side').isVisible(), false);
  const bouton = page.locator('#app-side-toggle');
  const boite = await bouton.boundingBox();
  // Le premier bouton de la barre de l'app, centré sur sa hauteur (44 px en panneau).
  const barre = await page.locator('.app-bar').boundingBox();
  assert.ok(boite.x <= 8 && Math.abs(boite.y + boite.height / 2 - (barre.y + barre.height / 2)) < 2, JSON.stringify(boite));
  assert.equal(await page.locator('.app-bar-start #app-side-toggle').count(), 1);
  assert.equal(await bouton.getAttribute('aria-expanded'), 'false');
  assert.match(await bouton.getAttribute('aria-label'), /Ouvrir le volet/);
  // Les mois au titre le plus long : la barre garde une seule ligne (44 px et des poussières).
  for (let mois = 0; mois < 12; mois += 1) {
    assert.ok((await page.locator('.app-bar').boundingBox()).height < 50, await titre(page));
    await page.locator('#app-next').click();
  }
  assert.deepEqual(page.erreurs, []);
  await page.contexte.close();
});

test('700 × 400 : ouvert, le volet passe par-dessus le calendrier et tient dans le cadre ; Échap le ferme et rend le focus au bouton ; un clic à côté aussi', async () => {
  const page = await ouvrir();
  const avant = await page.locator('.cal').boundingBox();
  await page.locator('#app-side-toggle').click();
  assert.deepEqual(await etat(page), { side: 'open', mode: 'over' });
  const volet = await page.locator('#side').boundingBox();
  assert.ok(volet.x === 0 && volet.height <= 400 && volet.width <= 260, JSON.stringify(volet));
  assert.deepEqual(await page.locator('.cal').boundingBox(), avant, 'le calendrier ne bouge pas');
  assert.equal(await page.locator('#app-side-toggle').getAttribute('aria-expanded'), 'true');
  // Le volet défile sous la recherche, jamais sous le bouton ☰ (vu dans Grist : une rubrique cochée en bas faisait passer l'agenda sous le bouton).
  await page.locator('.side-scroll').evaluate(e => { e.scrollTop = e.scrollHeight; });
  const bouton = await page.locator('#app-side-toggle').boundingBox();
  assert.ok((await page.locator('.side-scroll').boundingBox()).y >= bouton.y + bouton.height, 'la partie qui défile commence sous le bouton');
  assert.ok((await page.locator('.side-search').boundingBox()).y >= bouton.y + bouton.height, 'la recherche du volet est sous la barre');
  await page.locator('.side-search-input').focus();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#side').isVisible(), false);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'app-side-toggle');
  await page.locator('#app-side-toggle').click();
  await page.mouse.click(600, 300);
  assert.equal(await page.locator('#side').isVisible(), false);
  assert.deepEqual(page.erreurs, []);
  await page.contexte.close();
});

test('le mini-mois : changer de mois puis choisir un jour y mène le calendrier, et le volet par-dessus se referme', async () => {
  const page = await ouvrir();
  await page.locator('#app-side-toggle').click();
  await page.locator('.side-arrow-next').click();
  const mois = await page.locator('.side-month-title').innerText();
  await page.locator('.side-day:not(.side-day-out)').nth(10).click();
  assert.equal(await titre(page), mois);
  assert.equal(await page.locator('#side').isVisible(), false);
  await page.locator('#app-side-toggle').click();
  assert.equal(await page.locator('.side-day-shown').count(), 1, 'en vue Mois, le jour courant est souligné');
  await semaine(page);
  assert.equal(await page.locator('.side-day-shown').count(), 7, 'en vue Semaine, toute la semaine');
  assert.ok(await page.locator('.side-week').count() >= 5, 'les numéros de semaine');
  await page.contexte.close();
});

test('la rubrique « Catégorie » : ses choix dans l\'ordre de la colonne, puis « Sans valeur » ; cocher filtre les lignes données au calendrier, « Effacer les filtres » les rend', async () => {
  const page = await ouvrir();
  await page.locator('#app-side-toggle').click();
  const rubrique = page.locator('.side-section[data-key="attr:Categorie"]');
  assert.deepEqual(await rubrique.locator('.side-row .side-label').allInnerTexts(), ['Projet', 'Réunion', 'Jalon', 'Décision', 'Sans valeur']);
  assert.equal(await sansDate(page), '2');
  await rubrique.locator('.side-row', { hasText: 'Projet' }).click();
  assert.equal(await sansDate(page), '1', 'une seule ligne sans date est un Projet');
  assert.equal(await rubrique.locator('.side-row', { hasText: 'Projet' }).getAttribute('aria-checked'), 'true');
  assert.equal(await page.evaluate(() => document.activeElement.dataset.focus), 'Categorie|Projet', 'le clavier garde sa place');
  assert.equal(await rubrique.locator('.side-badge').innerText(), '1');
  await rubrique.locator('.side-row', { hasText: 'Réunion' }).click();
  assert.equal(await sansDate(page), '1', 'OU dans une rubrique');
  await page.locator('.side-clear').click();
  assert.equal(await sansDate(page), '2');
  assert.equal(await page.locator('.side-clear').count(), 0);
  await page.contexte.close();
});

test('la recherche filtre par le titre, sans accents ni casse, sans perdre la frappe', async () => {
  const page = await ouvrir();
  await page.locator('#app-side-toggle').click();
  await page.locator('.side-search-input').click();
  await page.keyboard.type('SAUVEGARDE');
  assert.equal(await sansDate(page), '1');
  assert.equal(await page.locator('.side-search-input').inputValue(), 'SAUVEGARDE');
  assert.equal(await page.evaluate(() => document.activeElement.className), 'side-search-input');
  await page.keyboard.press('Control+A');
  await page.keyboard.type('hebergeur');
  assert.equal(await page.locator('.cal-evt').allInnerTexts().then(t => t.filter(x => /hébergeur/.test(x)).length), 1);
  assert.equal(await sansDate(page), '0');
  await page.contexte.close();
});

test('« Masquer ce qui est passé » : une icône à bascule dans la barre, plus une case du volet (retours du 03/12) ; cache ce qui est fini, garde les lignes sans date ; « Effacer les filtres » ne la relâche pas', async () => {
  const page = await ouvrir({ largeur: 1440, hauteur: 850 });
  assert.equal(await page.locator('.side-section[data-key="period"], .side-past').count(), 0, 'plus rien dans le volet');
  const bascule = page.locator('#app-past');
  assert.equal(await bascule.getAttribute('aria-label'), 'Masquer ce qui est passé');
  assert.equal(await bascule.getAttribute('aria-pressed'), 'false');
  const avant = await page.locator('.cal-evt').count();
  await bascule.click();
  assert.equal(await sansDate(page), '2', 'les lignes sans date restent');
  assert.ok(await page.locator('.cal-evt').count() < avant, 'le passé est caché');
  assert.equal(await bascule.getAttribute('aria-pressed'), 'true');
  assert.match(await bascule.getAttribute('title'), /Afficher/);
  await page.locator('.side-row', { hasText: 'Projet' }).first().click();
  await page.locator('.side-clear').click();
  assert.equal(await bascule.getAttribute('aria-pressed'), 'true', 'effacer les filtres garde la bascule');
  await page.setViewportSize({ width: 900, height: 800 });
  assert.equal(await bascule.isVisible(), false, 'sous 940 px, la barre n\'a plus la place');
  await page.locator('#app-views').click();
  await page.locator('#app-views-menu [data-id="display"]').click();
  const dansOptions = page.locator('#app-display-window').getByLabel('Masquer ce qui est passé');
  assert.equal(await dansOptions.isChecked(), true, '« Options d\'affichage » la garde');
  await dansOptions.click();
  assert.equal(await bascule.getAttribute('aria-pressed'), 'false');
  assert.equal(await page.locator('.cal-evt').count(), avant);
  await page.contexte.close();
});

test('une rubrique se replie, et le reste à la visite suivante', async () => {
  const contexte = await banc.nouveauContexte({ viewport: { width: 1200, height: 700 }, locale: 'fr' });
  const page = await ouvrir({ contexte });
  await page.locator('.side-section[data-key="attr:Categorie"] .side-head').click();
  assert.equal(await page.locator('.side-section[data-key="attr:Categorie"] .side-row').count(), 0);
  await page.close();
  const encore = await ouvrir({ contexte });
  assert.equal(await encore.locator('.side-section[data-key="attr:Categorie"] .side-head').getAttribute('aria-expanded'), 'false');
  await contexte.close();
});

// 1240 px (1200 avant la 0.60.0) : la recherche de la barre part sous 1226 px depuis le bouton « Exporter ».
test('1240 × 700 : le volet est ouvert et pousse le calendrier ; fermé par la personne, il le reste à la visite suivante', async () => {
  const contexte = await banc.nouveauContexte({ viewport: { width: 1240, height: 700 }, locale: 'fr' });
  const page = await ouvrir({ contexte });
  assert.deepEqual(await etat(page), { side: 'open', mode: 'push' });
  assert.equal(Math.round((await page.locator('#side').boundingBox()).width), 240);
  assert.equal(Math.round((await page.locator('.cal').boundingBox()).x), 240);
  // La recherche est dans la barre de l'app ; celle du volet s'efface (elle revient sous 1226 px).
  assert.equal(await page.locator('.side-search').isVisible(), false);
  assert.equal(await page.locator('#app-search').isVisible(), true);
  await page.locator('#app-side-toggle').click();
  assert.equal(Math.round((await page.locator('.cal').boundingBox()).x), 0);
  await page.close();
  const encore = await ouvrir({ contexte });
  assert.deepEqual(await etat(encore), { side: 'closed', mode: 'push' });
  assert.deepEqual(encore.erreurs, []);
  await contexte.close();
});

test('en anglais, le volet parle anglais, et il se retraduit sans recharger', async () => {
  const page = await ouvrir({ largeur: 1200, hauteur: 700 });
  assert.equal(await page.locator('.side-search-input').getAttribute('placeholder'), 'Rechercher');
  assert.match(await page.locator('.side-search-input').getAttribute('aria-label'), /Rechercher un événement/);
  await page.locator('#app-settings').click();
  await page.locator('#app-settings-menu .app-menu-radio', { hasText: 'English' }).click();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.side-search-input').getAttribute('placeholder'), 'Search');
  assert.match(await page.locator('.side-search-input').getAttribute('aria-label'), /Search events/);
  assert.equal(await page.locator('#app-past').getAttribute('aria-label'), 'Hide past events');
  assert.match(await page.locator('#app-side-toggle').getAttribute('aria-label'), /Close the panel/);
  assert.deepEqual(page.erreurs, []);
  await page.contexte.close();
});

test('le « … » d\'une rubrique : la masquer (pour soi, gardé à la visite suivante), « Tout afficher » la rend ; « Retirer l\'attribut » est grisé hors de Grist', async () => {
  const contexte = await banc.nouveauContexte({ viewport: { width: 1200, height: 700 }, locale: 'fr' });
  const page = await ouvrir({ contexte });
  const plus = page.locator('.side-section[data-key="attr:Categorie"] .side-more');
  assert.equal(await plus.getAttribute('aria-label'), 'Rubrique « Catégorie » : options');
  await page.locator('.side-section[data-key="attr:Categorie"] .side-row', { hasText: 'Projet' }).click();
  assert.equal(await sansDate(page), '1');
  await plus.click();
  const retirer = page.locator('#side-rubric-menu [data-id="remove"]');
  assert.equal(await retirer.getAttribute('aria-disabled'), 'true');
  await retirer.click({ force: true }); // Playwright ne clique pas d'office un élément aria-disabled ; une personne, si
  assert.match(await page.locator('.app-menu:has(#side-rubric-menu) .app-menu-reason').innerText(), /Dans Grist seulement/);
  await page.locator('#side-rubric-menu [data-id="hide"]').click();
  assert.equal(await page.locator('.side-section[data-key="attr:Categorie"]').count(), 0);
  assert.equal(await sansDate(page), '2', 'une rubrique masquée ne filtre plus');
  assert.match(await page.locator('.side-hidden').innerText(), /Masquées : Catégorie/);
  await page.close();
  const encore = await ouvrir({ contexte });
  assert.equal(await encore.locator('.side-section[data-key="attr:Categorie"]').count(), 0, 'gardé dans le navigateur');
  await encore.locator('.side-hidden .side-link').click();
  assert.equal(await encore.locator('.side-section[data-key="attr:Categorie"]').count(), 1);
  assert.equal(await encore.locator('.side-hidden').count(), 0);
  assert.deepEqual(encore.erreurs, []);
  await contexte.close();
});

test('« Ajouter un attribut » n\'est plus au pied des rubriques (04/12 midi : il est dans « Colonnes et attributs » du « ⋯ » de l\'agenda) ; « Ajouter un agenda » reste, grisé hors de Grist', async () => {
  const page = await ouvrir({ largeur: 1200, hauteur: 700 });
  assert.equal(await page.locator('.side-add-line').count(), 0);
  assert.equal(await page.locator('[data-focus="add-attribute"]').count(), 0);
  // « Ajouter un agenda » (retour du 03/12) : grisé de même hors de Grist, jamais masqué.
  const agenda = page.locator('.side-add-agenda');
  assert.equal(await agenda.getAttribute('aria-disabled'), 'true');
  await agenda.click({ force: true });
  assert.match(await page.locator('.side-agenda-add .side-hint').innerText(), /Dans Grist seulement/);
  assert.equal(await page.locator('#app-attribute-window .pp-modal-box').isVisible().catch(() => false), false);
  await page.contexte.close();
});

test('« Temps passé… » sous les rubriques (retour du 03/12) : la fenêtre s\'ouvre sur la semaine, Mois et Année changent les colonnes, Fermer la referme ; les touches marchent ensuite', async () => {
  const page = await ouvrir({ largeur: 1200, hauteur: 700 });
  await page.locator('.side-recap').click();
  const fenetre = page.locator('#app-recap-window .pp-modal-box');
  await fenetre.waitFor();
  assert.equal(await fenetre.locator('h2').innerText(), 'Temps passé');
  assert.equal(await fenetre.locator('[data-scope="semaine"]').getAttribute('aria-checked'), 'true');
  await fenetre.locator('[data-scope="annee"]').click();
  assert.equal(await fenetre.locator('thead th').count() >= 14 || await fenetre.locator('.attr-note').count() > 0, true);
  await fenetre.locator('.pp-modal-actions button').click();
  await fenetre.waitFor({ state: 'hidden' });
  await page.keyboard.press('s');
  assert.match(await page.locator('#app-period').innerText(), /S\d+/, 'une fenêtre cachée ne bloque pas les raccourcis');
  assert.deepEqual(page.erreurs, []);
  await page.contexte.close();
});

// Retour d'Antoine du 03/12 : « 3 lignes » sous l'agenda, « pas du tout utile de compter le nb d'événements ».
test('la rubrique « Agendas » ne compte pas les événements : le nom seul, sans « N lignes »', async () => {
  const page = await ouvrir({ largeur: 1100, hauteur: 700 });
  try {
    if (!await page.locator('#side').isVisible()) await page.locator('#app-side-toggle').click();
    const ligne = page.locator('.side-agenda').first();
    await ligne.waitFor();
    assert.doesNotMatch(await ligne.innerText(), /\d+\s*(ligne|événement)/);
    assert.equal(await ligne.locator('small').count(), 0);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

// Recette du 04/12/2026 : un lecteur d'écran lisait « 2026-12-04 » sur chaque jour du mini-mois.
test('le mini-mois : chaque jour se lit en toutes lettres (« vendredi 4 décembre 2026 »), jamais « 2026-12-04 »', async () => {
  const page = await banc.ouvrir({ largeur: 1440, hauteur: 850 });
  try {
    const labels = await page.locator('.side-day').evaluateAll(list => list.map(el => el.getAttribute('aria-label')));
    assert.ok(labels.length >= 28);
    assert.ok(labels.every(l => !/^\d{4}-\d{2}-\d{2}$/.test(l) && /\d{4}$/.test(l)), labels.slice(0, 3).join(' | '));
  } finally {
    await page.contexte.close();
  }
});

// Règle d'Antoine du 04/12 midi : la roue porte le général, le « ⋯ » d'un agenda ce qui ne touche que lui. « Colonnes et attributs… » y est, grisé avec sa raison hors de Grist ou
// pour qui n'administre pas l'agenda, jamais masqué.
test('le « ⋯ » de l\'agenda principal porte « Colonnes et attributs… » : prêt, il ouvre la fenêtre ; refusé, grisé avec sa raison', async () => {
  const page = await ouvrir({ largeur: 1200, hauteur: 700 });
  const lignes = await page.evaluate(async () => {
    const { agendaRow } = await import('/app/side/agenda-lines.js');
    const { I18n } = await import('/kit/js/i18n.js');
    const t = (key, vars) => I18n.t(key, vars);
    const agenda = { kind: 'main', key: 't:Notes', name: 'Notes', shown: true, color: null, problem: null };
    const sortie = [];
    let ouvert = 0;
    for (const probleme of [null, 'menu.gristOnly', 'agenda.rights.admin']) {
      const actions = { color: () => {}, columns: () => { ouvert += 1; }, columnsProblem: () => probleme, remove: () => {} };
      document.body.append(agendaRow({ agenda, t, actions, onToggle: () => {} }));
      document.querySelector('.side-agenda-line:last-of-type .side-more').click();
      const ligne = document.querySelector('#side-agenda-menu [data-id="columns"]');
      sortie.push([ligne.textContent.split('\n')[0].trim(), ligne.getAttribute('aria-disabled')]);
      if (!probleme) ligne.click(); else ligne.click();
      document.querySelector('#side-agenda-menu')?.remove();
      document.querySelectorAll('.side-agenda-line').forEach(el => el.remove());
    }
    return { sortie, ouvert };
  });
  assert.deepEqual(lignes.sortie.map(l => l[1]), [null, 'true', 'true']);
  assert.match(lignes.sortie[0][0], /^Colonnes et attributs…/);
  assert.equal(lignes.ouvert, 1, 'seule la ligne prête ouvre la fenêtre');
  await page.contexte.close();
});
