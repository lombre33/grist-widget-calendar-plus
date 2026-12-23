// Le lot C dans un vrai navigateur (maquette v4.1) : la barre unique de l'app, le menu des vues et ses choix d'affichage, la fiche en bulle, la bulle de création, Annuler /
// Rétablir et les raccourcis, sur la démonstration (kit 0.34.0 : le module laisse sa barre et sa création à l'app ; avec le correctif 0003, ses cinq vues et ses cartes).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { demarrer } from './banc.mjs';

let banc;
before(async () => { banc = await demarrer(); });
after(async () => { await banc?.arreter(); });

const GRAND = { largeur: 1440, hauteur: 850 };

// Ouvre la page, vérifie qu'aucune erreur n'est passée, et ferme.
async function avecLaBarre(options, essai) {
  const page = await banc.ouvrir(options);
  try {
    assert.equal(await page.locator('.cal-barre').count(), 0, 'la barre du module laisse sa place');
    await essai(page);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
}

// Attendre qu'un texte prenne la forme voulue (les gestes écrits et leurs retours sont des promesses).
async function attendre(lire, forme, message) {
  let vu = '';
  for (let essai = 0; essai < 40; essai += 1) {
    vu = await lire();
    if (forme.test(vu)) return vu;
    await new Promise(resolu => setTimeout(resolu, 50));
  }
  assert.fail(`${message ?? 'attendu'} : ${forme} ; vu : « ${vu} »`);
}

const avis = page => page.locator('.app-notice > span').innerText();
const periode = page => page.locator('#app-period').innerText();
const blocs = page => page.locator('.cal-bloc:not(.cal-fantome)');
const visibles = page => page.evaluate(() => [...document.querySelectorAll('.app-bar > *, .app-bar-start > *, .app-bar-end > *')]
  .filter(e => e.getBoundingClientRect().width > 0 && !e.matches('.app-bar-start, .app-bar-end, .app-bar-grow')).map(e => e.id || e.className.split(' ')[0]));

test('1440 × 850 : la barre unique de la maquette, dans son ordre, sur une ligne de 44 px, la roue et le logo au bout ; la barre du module n\'est plus là', async () => {
  await avecLaBarre(GRAND, async page => {
    await page.keyboard.press('s');
    assert.deepEqual(await visibles(page), ['app-side-toggle', 'app-bar-table', 'app-today', 'app-prev', 'app-next', 'app-period', 'app-bar-search', 'app-undo', 'app-redo',
      'app-bar-mode', 'app-past', 'app-undated', 'app-views', 'app-export', 'app-settings', 'app-logo'], 'volet ouvert en grand : « + » laisse sa place à « Créer » en tête du volet ; « Exporter » avant la roue (maquette v4)');
    assert.equal(Math.round((await page.locator('.app-bar').boundingBox()).height), 44);
    assert.equal(await page.locator('.cal-barre').count(), 0);
    assert.equal(await page.locator('.app-bar-end #app-settings').count(), 1);
    assert.equal(await page.locator('.app-bar-end #app-logo').count(), 1);
    assert.equal(await page.locator('.app-bar-table').innerText(), 'Démonstration');
    assert.match(await periode(page), /^\d+ .* 20\d\d · S\d+$/);
    assert.equal(await page.locator('#app-mode-hours').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#app-mode-events').getAttribute('aria-disabled'), 'false', 'Événements : le module sait les cartes (correctif 0003)');
    assert.equal(await page.locator('#app-mode-events').getAttribute('title'), 'Seulement les événements, en cartes');
    assert.equal(await page.locator('#app-undo').getAttribute('aria-disabled'), 'true');
    assert.equal(await page.locator('#app-undo').getAttribute('title'), 'Rien à annuler');
  });
});

test('de 700 à 1440 px, la semaine au titre le plus long : la période n\'est jamais coupée, la barre ne déborde pas, et ce qui s\'efface a sa place ailleurs', async () => {
  await avecLaBarre(GRAND, async page => {
    await page.keyboard.press('s');
    // La semaine qui chevauche deux années a le titre le plus long (« 28 déc. 2026 – 3 janvier 2027 · S53 »).
    for (let n = 0; n < 60 && !/\d{4} – .*\d{4}/.test(await periode(page)); n += 1) await page.locator('#app-next').click();
    for (const largeur of [1440, 1416, 1415, 1226, 1225, 1096, 1095, 976, 975, 900, 899, 700]) {
      await page.setViewportSize({ width: largeur, height: largeur > 800 ? 800 : 400 });
      // Le volet passe en mode panneau sous 900 px au changement du media, un temps après le redimensionnement : on l'attend.
      await page.waitForFunction(mode => document.getElementById('app').dataset.sideMode === mode, largeur >= 900 ? 'push' : 'over');
      await page.evaluate(() => new Promise(requestAnimationFrame));
      for (const volet of ['tel quel', 'basculé']) {
        const mesure = await page.evaluate(() => {
          const p = document.getElementById('app-period');
          const barre = document.querySelector('.app-bar');
          const shown = selector => document.querySelector(selector)?.getBoundingClientRect().width > 0;
          return { coupee: p.scrollWidth - p.clientWidth, deborde: barre.scrollWidth - barre.clientWidth, mode: shown('.app-bar-mode'), passe: shown('#app-past'), recherche: shown('.app-bar-search'), exporter: shown('#app-export'),
            rechercheVolet: shown('.side-search'), volet: document.getElementById('app').dataset.side, roue: document.getElementById('app-settings').getBoundingClientRect().left,
            largeurs: [...barre.children].map(e => `${e.id || e.className.split(' ')[0]} ${Math.round(e.getBoundingClientRect().width)}`).join(', '),
            fin: Math.max(...[...barre.children].filter(e => !e.matches('.app-bar-end') && e.getBoundingClientRect().width > 0).map(e => e.getBoundingClientRect().right)) };
        });
        const ou = `${largeur} px, volet ${mesure.volet} (${volet})`;
        assert.ok(mesure.coupee <= 0, `${ou} : la période est coupée de ${mesure.coupee} px (${mesure.largeurs})`);
        assert.ok(mesure.deborde <= 0, `${ou} : la barre déborde de ${mesure.deborde} px`);
        assert.ok(mesure.fin <= mesure.roue + 1, `${ou} : rien ne passe sous la roue`);
        assert.equal(mesure.mode, largeur >= 1416, `${ou} : Heures | Événements (le menu des vues le garde ; chaque seuil a pris 36 px avec le bouton « Exporter » de la 0.60.0)`);
        assert.equal(mesure.passe, largeur >= 976, `${ou} : « Masquer ce qui est passé » (le menu des vues le garde)`);
        assert.equal(mesure.recherche, largeur >= 1226, `${ou} : la recherche de la barre`);
        assert.equal(mesure.exporter, largeur >= 976, `${ou} : « Exporter » (la roue le garde)`);
        if (mesure.volet === 'open') assert.equal(mesure.rechercheVolet, largeur < 1226, `${ou} : la recherche du volet prend le relais`);
        await page.locator('#app-side-toggle').click();
        if (largeur < 900 && volet === 'tel quel') await page.keyboard.press('Escape');
      }
    }
    assert.equal(await periode(page), await page.locator('#app-period').getAttribute('title'), 'le titre entier en infobulle');
    assert.match(await periode(page), /janv\. 2027/, 'en panneau, le second mois s\'abrège');
  });
});

test('naviguer : ‹ › et Aujourd\'hui ; les touches T, ← →, J, S, M, A et L ; une touche tapée dans la recherche reste dans la recherche', async () => {
  await avecLaBarre(GRAND, async page => {
    await page.keyboard.press('m');
    assert.equal(await page.locator('#app-views').innerText(), 'Mois');
    const mois = await periode(page);
    await page.locator('#app-next').click();
    assert.notEqual(await periode(page), mois);
    await page.locator('#app-today').click();
    assert.equal(await periode(page), mois);
    await page.keyboard.press('ArrowLeft');
    assert.notEqual(await periode(page), mois);
    await page.keyboard.press('t');
    assert.equal(await periode(page), mois);
    await page.keyboard.press('s');
    assert.equal(await page.locator('#app-views').innerText(), 'Semaine');
    assert.equal(await page.locator('.cal-colonne').count(), 7);
    await page.keyboard.press('j');
    assert.equal(await page.locator('#app-views').innerText(), 'Jour');
    assert.equal(await page.locator('.cal-colonne').count(), 1);
    await page.keyboard.press('a');
    assert.equal(await page.locator('#app-views').innerText(), 'Année');
    assert.equal(await page.locator('.cal-an-mois').count(), 12);
    assert.match(await periode(page), /^20\d\d$/);
    await page.keyboard.press('l');
    assert.equal(await page.locator('#app-views').innerText(), 'Liste');
    assert.match(await periode(page), /^À partir du \d+ \S+$/, 'l\'année d\'aujourd\'hui ne s\'écrit pas (maquette)');
    await page.locator('#app-search').click();
    await page.keyboard.type('sm');
    assert.equal(await page.locator('#app-search').inputValue(), 'sm');
    assert.equal(await page.locator('#app-views').innerText(), 'Liste');
  });
});

test('le menu des vues : la vue courante en tête du clavier, les sept vues ouvertes ; « Options d\'affichage » : Week-ends donne 5 jours, gardé à la visite suivante ; Journée se règle', async () => {
  const contexte = await banc.nouveauContexte({ viewport: { width: 1440, height: 850 }, locale: 'fr' });
  await avecLaBarre({ contexte }, async page => {
    await page.keyboard.press('s');
    await page.locator('#app-views').click();
    const menu = page.locator('#app-views-menu');
    assert.equal(await page.locator('#app-views').getAttribute('aria-expanded'), 'true');
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-current')), 'true');
    assert.match(await page.evaluate(() => document.activeElement.textContent), /Semaine/);
    assert.deepEqual(await menu.locator('.app-menu-key').allInnerTexts(), ['J', 'S', 'M', 'A', 'L', 'G']);
    const annee = menu.locator('[role="menuitem"]', { hasText: 'Année' });
    assert.notEqual(await annee.getAttribute('aria-disabled'), 'true');
    assert.deepEqual(await menu.locator('[role="menuitem"][aria-disabled="true"]').allInnerTexts(), [], 'avec le kit 0.39.0 (correctif 0006), le Gantt aussi s\'ouvre : aucune vue grisée');
    await menu.locator('[data-id="display"]').click();
    const options = page.locator('#app-display-window');
    await options.locator('.app-win-q').click();
    assert.match(await options.locator('.app-win-help').innerText(), /Vos choix « Pour moi » restent dans ce navigateur/);
    await options.getByLabel('Week-ends dans la Semaine').click();
    assert.equal(await page.locator('.cal-colonne').count(), 5);
    assert.equal(await options.isVisible(), true, 'un choix laisse la fenêtre ouverte');
    const valeurs = () => options.locator('.display-hour').allInnerTexts();
    assert.deepEqual(await valeurs(), ['8 h', '20 h']);
    await options.getByRole('button', { name: 'Commencer plus tard' }).click();
    assert.deepEqual(await valeurs(), ['9 h', '20 h']);
    assert.equal(await page.locator('.cal-etiquette').count(), 11, 'la grille va de 9 h à 20 h');
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'app-views');
    const garde = await page.evaluate(() => Object.entries(localStorage).find(([key]) => key.endsWith('cal_display'))?.[1]);
    assert.deepEqual(JSON.parse(garde), { hours: true, weekEnds: false, weekNumbers: true, hourInMonth: true, dayStart: 9, dayEnd: 20, firstDay: 1, customDays: [1, 2, 3, 4, 5, 6, 7] });
    await page.close();
    const encore = await banc.ouvrir({ contexte });
    await encore.keyboard.press('s');
    assert.equal(await encore.locator('.cal-colonne').count(), 5, 'gardé dans le navigateur');
    assert.equal(await encore.locator('.cal-etiquette').count(), 11);
  });
  await contexte.close().catch(() => {});
});

test('la fiche en bulle : un clic sur un événement l\'ouvre à côté de lui ; plus de « Modifier » mort (retour du 04/12) ; Échap la ferme et rend le clavier à l\'événement', async () => {
  await avecLaBarre(GRAND, async page => {
    await page.keyboard.press('s');
    const bloc = blocs(page).filter({ hasText: 'Point d\'équipe' });
    await bloc.click();
    const bulle = page.locator('.app-bubble[role="dialog"]');
    assert.equal(await bulle.isVisible(), true);
    assert.equal(await bulle.locator('.app-bubble-title').innerText(), 'Point d\'équipe');
    assert.match(await bulle.locator('.app-bubble-when-text').innerText(), /^\S+ \d+ \S+ 20\d\d ·\s*$/);
    assert.deepEqual([await bulle.locator('.app-time-start').inputValue(), await bulle.locator('.app-time-end').inputValue()], ['09:30', '10:30'], 'les heures dans leurs champs (heures-fiche.test.mjs)');
    assert.equal(await bulle.locator('.app-bubble-band-text').textContent(), 'Réunion · Démonstration', 'le bandeau : la sorte (la colonne des couleurs) et l\'agenda (fiche D du 03/12)');
    const [b, e, barre] = [await bulle.boundingBox(), await bloc.boundingBox(), await page.locator('.app-bar').boundingBox()];
    assert.ok(b.x >= e.x + e.width || b.x + b.width <= e.x, 'la bulle ne couvre pas l\'événement');
    assert.ok(b.y >= barre.y + barre.height && b.y + b.height <= 850 && b.x >= 0 && b.x + b.width <= 1440, JSON.stringify(b));
    assert.equal(await bulle.locator('[data-tool="table"], .app-foot-edit').count(), 0, 'les valeurs se modifient dans l\'encadré');
    await page.keyboard.press('Escape');
    assert.equal(await bulle.count(), 0);
    assert.equal(await page.evaluate(() => document.activeElement.dataset.id), '3');
  });
});

test('créer dans la grille : une heure libre pose un bloc fantôme et ouvre la bulle ; sans titre rien ne s\'écrit ; Entrée crée ; Annuler, Ctrl+Z et Ctrl+Maj+Z défont et refont', async () => {
  await avecLaBarre(GRAND, async page => {
    await page.keyboard.press('s');
    const dimanche = page.locator('.cal-colonne').nth(6);
    const colonne = await dimanche.boundingBox();
    await dimanche.click({ position: { x: colonne.width / 2, y: (7.6 / 12) * colonne.height } }); // 15 h 36 : le quart d'heure de 15 h 30, la grille allant de 8 h à 20 h
    const bulle = page.locator('.app-create');
    assert.equal(await bulle.isVisible(), true);
    assert.equal(await page.locator('.cal-fantome').count(), 1, 'le bloc fantôme marque la place');
    assert.equal(await page.evaluate(() => document.activeElement.className), 'app-create-title');
    assert.deepEqual([await bulle.locator('.app-time-start').inputValue(), await bulle.locator('.app-time-end').inputValue()], ['15:30', '16:30']);
    await bulle.locator('.app-primary').click();
    assert.equal(await bulle.locator('.app-bubble-reason').innerText(), 'Donnez un titre : rien n\'est écrit sans titre.');
    await bulle.locator('.app-chip', { hasText: /^2 h$/ }).click();
    assert.equal(await bulle.locator('.app-chip', { hasText: /^2 h$/ }).getAttribute('aria-pressed'), 'true');
    assert.equal(await bulle.locator('.app-time-end').inputValue(), '17:30', '« 2 h » : la fin suit');
    await bulle.locator('.app-chip', { hasText: 'Réunion' }).click();
    await page.locator('.app-create-title').fill('Atelier essai');
    await page.keyboard.press('Enter');
    await bulle.waitFor({ state: 'detached' });
    assert.equal(await page.locator('.cal-fantome').count(), 0);
    const neuf = blocs(page).filter({ hasText: 'Atelier essai' });
    assert.equal(await neuf.count(), 1);
    assert.ok(Math.abs((await neuf.boundingBox()).height - colonne.height / 6) < 4, 'deux heures sur les douze de la grille');
    assert.equal(await avis(page), '« Atelier essai » ajouté dans la table Démonstration');
    assert.equal(await page.locator('.app-notice-action').innerText(), 'Annuler');
    assert.equal(await page.locator('#app-undo').getAttribute('title'), 'Annuler : « Atelier essai » ajouté dans la table Démonstration (Ctrl+Z)');
    await page.keyboard.press('Control+z');
    await attendre(() => avis(page), /^Annulé : « Atelier essai » ajouté/);
    assert.equal(await neuf.count(), 0);
    assert.equal(await page.locator('.app-notice-action').innerText(), 'Rétablir');
    assert.match(await page.locator('#app-redo').getAttribute('title'), /^Rétablir : « Atelier essai »/);
    await page.keyboard.press('Control+Shift+z');
    await attendre(() => avis(page), /^Rétabli : « Atelier essai » ajouté/);
    assert.equal(await neuf.count(), 1);
    assert.equal(await page.locator('#app-redo').getAttribute('aria-disabled'), 'true');
    await page.locator('.app-notice-action').click();
    await attendre(() => avis(page), /^Annulé : /);
    assert.equal(await neuf.count(), 0, 'le bouton de l\'avis défait aussi');
  });
});

test('la bulle de création : l\'heure de début et de fin se tapent à la main (« 14h15 », « 1645 », « 5 pm ») ; le début garde la durée, une fin avant le début ou une heure illisible est refusée et dite ; Entrée dans un champ enregistre', async () => {
  await avecLaBarre(GRAND, async page => {
    await page.keyboard.press('s');
    const dimanche = page.locator('.cal-colonne').nth(6);
    const colonne = await dimanche.boundingBox();
    await dimanche.click({ position: { x: colonne.width / 2, y: (2 / 12) * colonne.height } }); // 10 h
    const bulle = page.locator('.app-create');
    await bulle.waitFor();
    const [debut, fin] = [bulle.locator('.app-time-start'), bulle.locator('.app-time-end')];
    const taper = async (champ, texte) => { await champ.fill(texte); await champ.press('Tab'); };
    await taper(debut, '14h15');
    assert.deepEqual([await debut.inputValue(), await fin.inputValue()], ['14:15', '15:15'], 'la durée reste, l\'heure se réécrit « HH:MM »');
    await taper(fin, '1645');
    assert.equal(await fin.inputValue(), '16:45');
    assert.equal(await bulle.locator('.app-chip[aria-pressed="true"]').count(), 0, '2 h 30 : aucune durée toute faite');
    await taper(fin, '13:00');
    assert.match(await bulle.locator('.app-bubble-reason').innerText(), /L'heure de fin doit venir après celle du début/);
    assert.equal(await fin.inputValue(), '16:45', 'l\'heure d\'avant revient');
    await taper(debut, 'midi');
    assert.match(await bulle.locator('.app-bubble-reason').innerText(), /^Heure illisible/);
    assert.equal(await debut.inputValue(), '14:15', 'l\'heure d\'avant revient');
    await page.locator('.app-create-title').fill('Revue tapée');
    await fin.fill('5 pm');
    await fin.press('Enter');
    await bulle.waitFor({ state: 'detached' });
    const neuf = blocs(page).filter({ hasText: 'Revue tapée' });
    assert.match(await neuf.locator('.cal-heure').innerText(), /14\sh\s15\s–\s17\sh/);
  });
});

test('étirer au clavier : Maj+↓ allonge un bloc d\'un quart d\'heure, l\'avis dit jusqu\'où ; Ctrl+Z le rend', async () => {
  await avecLaBarre(GRAND, async page => {
    await page.keyboard.press('s');
    const bloc = () => blocs(page).filter({ hasText: 'Atelier maquettes' });
    await bloc().focus();
    await page.keyboard.press('Shift+ArrowDown');
    await attendre(() => avis(page), /^« Atelier maquettes » finit le .+, 12\sh\s15$/);
    assert.match(await bloc().locator('.cal-heure').innerText(), /10\sh\s–\s12\sh\s15/);
    await page.keyboard.press('Control+z');
    await attendre(() => bloc().locator('.cal-heure').innerText(), /10\sh\s–\s12\sh$/);
  });
});

test('Créer : volet ouvert en grand, « + » laisse sa place à « Créer » en tête du volet ; volet fermé, « + » revient ; les deux ouvrent la bulle, Échap rend le clavier', async () => {
  await avecLaBarre(GRAND, async page => {
    assert.equal(await page.locator('#app-create').isVisible(), false);
    await page.locator('#side-create').click();
    assert.equal(await page.locator('.app-create').isVisible(), true);
    assert.match(await page.locator('.app-create-note').innerText(), /Démonstration : la ligne reste dans cette page/);
    assert.equal(await page.locator('.app-create-foot .app-link-button').getAttribute('aria-disabled'), null, 'Plus d\'options : actif en démonstration aussi (recette du 04/12)');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.app-create').count(), 0);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'side-create');
    await page.locator('#app-side-toggle').click();
    assert.equal(await page.locator('#app-create').isVisible(), true);
    assert.equal(await page.locator('#app-create').getAttribute('title'), 'Créer (ou cliquez sur une case vide du calendrier)');
    await page.locator('#app-create').click();
    assert.equal(await page.locator('.app-create').isVisible(), true);
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'app-create');
  });
});

test('la recherche de la barre et celle du volet sont la même : ce qui est tapé dans l\'une se retrouve dans l\'autre', async () => {
  await avecLaBarre(GRAND, async page => {
    await page.locator('#app-search').fill('SAUVEGARDE');
    assert.equal(await page.locator('#app-undated .app-bar-count').innerText(), '1');
    await page.setViewportSize({ width: 1000, height: 700 });
    assert.equal(await page.locator('.side-search-input').isVisible(), true);
    assert.equal(await page.locator('.side-search-input').inputValue(), 'SAUVEGARDE');
    await page.locator('.side-search-input').fill('hebergeur');
    assert.equal(await page.locator('#app-undated .app-bar-count').innerText(), '0');
    await page.setViewportSize({ width: 1440, height: 850 });
    assert.equal(await page.locator('#app-search').inputValue(), 'hebergeur');
  });
});

test('« Sans date » : le nombre de lignes sans date ; un clic ouvre le plateau, un autre le ferme ; caché quand il n\'y en a aucune (décision du 03/12), de retour dès qu\'il y en a', async () => {
  await avecLaBarre(GRAND, async page => {
    const bouton = page.locator('#app-undated');
    assert.equal(await bouton.locator('.app-bar-count').innerText(), '2');
    assert.equal(await bouton.getAttribute('aria-label'), 'Sans date (2)');
    assert.match(await bouton.getAttribute('title'), /^Sans date \(2\) : /);
    await bouton.click();
    assert.equal(await bouton.getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('.cal-plateau').isVisible(), true);
    await bouton.click();
    assert.equal(await bouton.getAttribute('aria-pressed'), 'false');
    assert.equal(await page.locator('.cal-plateau').count(), 0);
    await page.locator('#app-search').fill('hebergeur');
    assert.equal(await bouton.isVisible(), false, 'à 0, le bouton part');
    await page.locator('#app-search').fill('');
    assert.equal(await bouton.isVisible(), true, 'il revient');
    await bouton.click();
    await page.locator('#app-search').fill('hebergeur');
    assert.equal(await bouton.isVisible(), false, 'plateau ouvert : le module ne montre pas un plateau vide, le bouton part aussi');
    assert.equal(await page.locator('.cal-plateau').count(), 0);
    await page.locator('#app-search').fill('');
    assert.equal(await bouton.isVisible(), true);
  });
});

test('700 × 400 : la barre tient sur une ligne de 36 px ; la bulle de création tient dans le cadre, sous la barre', async () => {
  await avecLaBarre({}, async page => {
    await page.keyboard.press('s');
    const barre = await page.locator('.app-bar').boundingBox();
    assert.equal(Math.round(barre.height), 36);
    await page.locator('#app-create').click();
    const b = await page.locator('.app-create').boundingBox();
    assert.ok(b.x >= 0 && b.x + b.width <= 700 && b.y >= barre.y + barre.height && b.y + b.height <= 400, JSON.stringify(b));
  });
});

test('en anglais : la barre, le menu des vues et la bulle de création parlent anglais, la semaine se numérote en W', async () => {
  await avecLaBarre({ langue: 'en-GB' }, async page => {
    await page.keyboard.press('w');
    assert.equal(await page.locator('#app-today').innerText(), 'Today');
    assert.equal(await page.locator('#app-views').innerText(), 'Week');
    assert.match(await periode(page), / · W\d+$/);
    assert.equal(await page.locator('#app-undo').getAttribute('aria-label'), 'Undo');
    await page.locator('#app-views').click();
    assert.deepEqual(await page.locator('#app-views-menu .app-menu-key').allInnerTexts(), ['D', 'W', 'M', 'Y', 'L', 'G']);
    assert.match(await page.locator('#app-views-menu').innerText(), /Display options…/);
    await page.keyboard.press('Escape');
    await page.locator('#app-create').click();
    const bulle = page.locator('.app-create');
    assert.equal(await bulle.locator('.app-primary').innerText(), 'Save');
    assert.equal(await bulle.locator('.app-create-foot .app-link-button').innerText(), 'More options');
    assert.equal(await bulle.locator('.app-create-title').getAttribute('placeholder'), 'Add a title');
  });
});

// Défaut trouvé par la recette le 04/12/2026 : dans le panneau de 700 × 400, la raison d'une entrée grisée de la roue s'écrivait sous la dernière entrée, hors du panneau : le clic
// semblait ne rien faire. La raison reste collée au bas du menu, visible.
test('700 × 400 : cliquer une entrée grisée de la roue montre sa raison dans le menu visible, sans défiler', async () => {
  await avecLaBarre({ largeur: 700, hauteur: 400 }, async page => {
    await page.locator('#app-settings').click();
    const menu = page.locator('.app-menu[data-menu="app-settings-menu"]');
    await menu.waitFor();
    let vues = 0;
    for (const id of ['export', 'trash', 'keys']) {
      const entree = menu.locator(`[data-id="${id}"]`);
      if ((await entree.getAttribute('aria-disabled')) !== 'true') continue;
      await entree.click({ force: true });
      const [raison, boite] = [await menu.locator('.app-menu-reason').boundingBox(), await menu.boundingBox()];
      assert.ok(raison && raison.height > 0 && raison.y >= boite.y && raison.y + raison.height <= boite.y + boite.height + 1 && raison.y + raison.height <= 400, `${id} : ${JSON.stringify({ raison, boite })}`);
      assert.ok((await menu.locator('.app-menu-reason').innerText()).length > 0);
      vues += 1;
    }
    assert.ok(vues >= 1, 'la démonstration grise au moins la corbeille');
  });
});
