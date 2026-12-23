// Image, PDF et PDF détaillé de la fenêtre « Exporter » dans GFS (consigne 016 de GFS) : la fenêtre de l'app, dans un vrai navigateur, avec un faux `GfsLink` dont l'essai règle
// chaque réponse (`repondre()`), comme la consigne le demande tant que Publipostage+ n'a pas fait sa 123. Ce que GFS fait de l'appel (la file, les délais, la fenêtre des apps)
// se mesure dans le labo de GFS, qui rejoue avec les deux vraies apps. Hors de GFS, la démonstration grise ces formats (test/navigateur/export.test.mjs).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { demarrer } from './banc.mjs';

let banc;
before(async () => { banc = await demarrer(); });
after(async () => { await banc?.arreter(); });

const CAPTURES = process.env.CAL_CAPTURES ?? null;

// La fenêtre, montée dans la page de démonstration avec un faux lien avec GFS : chaque `fabriquer` attend `repondre(erreur?)` ; `essai.asked` garde les demandes, `essai.opened`
// les fichiers ouverts. Les lignes : une en novembre, deux en décembre, une d'une table superposée.
async function monter(page, langue = 'fr') {
  await page.evaluate(async langue => {
    const { createExportWindow } = await import('/app/export/export-window.js');
    const { createPpExport } = await import('/app/export/fabrication.js');
    const { saveFile } = await import('/app/export/export-host.js');
    const { I18n } = await import('/kit/js/i18n.js');
    I18n.setLanguage(langue);
    document.getElementById('app-export-window')?.remove(); // celle de la démonstration : une seule fenêtre de ce nom
    const essai = { asked: [], opened: [], storage: new Map(), pending: [], programme: null };
    globalThis.essai = essai;
    const link = {
      hosted: true,
      context: () => ({ app: 'calendrier' }),
      storageGet: key => essai.storage.get(key) ?? null,
      storageSet: (key, value) => { if (value === null) essai.storage.delete(key); else essai.storage.set(key, value); return true; },
      fabriquer: demande => new Promise((resolve, reject) => { essai.asked.push(structuredClone(demande)); essai.pending.push({ demande, resolve, reject }); }),
      openFile: async fichier => { essai.opened.push(fichier); return true; },
    };
    globalThis.repondre = erreur => {
      const { demande, resolve, reject } = essai.pending.shift();
      if (erreur) { reject(Object.assign(new Error(erreur.message ?? erreur.code), { code: erreur.code })); return; }
      const octets = demande.format === 'png' ? [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] : [0x25, 0x50, 0x44, 0x46, 0x2d];
      resolve({ fichier: new File([new Uint8Array(octets)], 'rendu', { type: demande.format === 'png' ? 'image/png' : 'application/pdf' }), nom: `${demande.nom}.${demande.format}`,
        type: demande.format, modele: { app: 'publipostage', id: `copie-${demande.modele}`, type: 'modele' } });
    };
    const lines = [
      { id: 1, titre: 'Atelier', debut: '2026-11-20T10:00', fin: '2026-11-20T11:00' },
      { id: 2, titre: 'Conférence', debut: '2026-12-02T10:00', fin: '2026-12-02T12:00' },
      { id: 3, titre: 'Visite', debut: '2026-12-15', fin: '2026-12-15' },
      { id: 'Salles:4', titre: 'Salle réservée', debut: '2026-12-03T09:00', fin: '2026-12-03T10:00' },
    ];
    globalThis.fenetreExport = createExportWindow({ I18n, lines: () => lines, shown: () => ({ jourCourant: '2026-12-02', firstDay: 1 }), today: () => '2026-12-02',
      ics: { problem: () => null, run: async () => ({ count: 0 }) }, pp: createPpExport({ GfsLink: link, table: () => 'Calendrier_Events', save: saveFile }), name: () => 'Innovation',
      programme: () => essai.programme });
    globalThis.fenetreExport.open();
  }, langue);
}

async function essai({ largeur = 1440, hauteur = 850, langue = 'fr' } = {}, corps) {
  const contexte = await banc.nouveauContexte({ viewport: { width: largeur, height: hauteur }, locale: langue, timezoneId: 'Europe/Paris', acceptDownloads: true });
  await contexte.clock.setFixedTime(new Date('2026-12-02T10:00:00+01:00'));
  const page = await banc.ouvrir({ contexte });
  try {
    await monter(page, langue === 'fr' ? 'fr' : 'en');
    await corps(page);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await contexte.close();
  }
}

const fenetre = page => page.locator('#app-export-window');
const format = (page, nom) => fenetre(page).locator(`.export-format[data-format="${nom}"]`);
const note = page => fenetre(page).locator('.export-pp-note');
const modele = (page, id) => fenetre(page).locator(`.export-model[data-model="${id}"]`);
const demandes = page => page.evaluate(() => globalThis.essai.asked);
// Répond à la demande en cours ; rend le fichier téléchargé : son nom et ses premiers octets.
async function repondre(page) {
  const [fichier] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => globalThis.repondre())]);
  return { nom: fichier.suggestedFilename(), debut: [...(await readFile(await fichier.path())).subarray(0, 4)] };
}

test('dans GFS : Image, PDF et PDF détaillé actifs ; la ligne d\'état dit qui les fabrique ; « Modifier le modèle » grisé tant que Publipostage+ n\'a pas fait de copie', async () => {
  await essai({}, async page => {
    for (const nom of ['image', 'pdf', 'detail']) assert.equal(await format(page, nom).getAttribute('aria-disabled'), 'false', nom);
    assert.equal(await note(page).innerText(), 'Publipostage+ les fabrique d\'après des modèles. La première fois, elle vous en fait une copie, que « Modifier le modèle » ouvre.');
    assert.equal(await note(page).getAttribute('data-said'), null);
    assert.equal(await modele(page, 'agenda-linkedin-mois').innerText(), 'Modifier le modèle du mois');
    assert.equal(await modele(page, 'agenda-pdf-detaille').innerText(), 'Modifier le modèle du PDF détaillé');
    const grise = modele(page, 'agenda-linkedin-mois');
    assert.equal(await grise.getAttribute('aria-disabled'), 'true');
    await grise.click({ force: true }); // un grisé se clique quand même : il dit sa raison
    await page.evaluate(() => new Promise(requestAnimationFrame));
    assert.equal(await note(page).innerText(), 'Exportez d\'abord une fois avec ce modèle : Publipostage+ vous en fait alors une copie, que vous pourrez modifier.', 'le clic grisé dit sa raison');
    assert.equal(await note(page).getAttribute('data-said'), 'true');
    assert.deepEqual(await page.evaluate(() => globalThis.essai.opened), [], 'rien ne s\'ouvre');
    await page.keyboard.press('Escape');
    await page.evaluate(() => globalThis.fenetreExport.open());
    assert.equal(await note(page).getAttribute('data-said'), null, 'rouverte, la ligne reprend son texte : le clic grisé suivant se voit (recette du vrai Grist du 04/12)');
    assert.match(await note(page).innerText(), /^Publipostage\+ les fabrique/);
    await fenetre(page).locator('[data-period="semaine"]').click();
    assert.equal(await modele(page, 'agenda-linkedin-semaine').innerText(), 'Modifier le modèle de la semaine', 'le modèle suit la période');
    assert.equal(await note(page).getAttribute('data-said'), null, 'une autre période : la ligne revient à son texte');
  });
});

test('Image du mois : le clic part tout de suite ; le bouton occupé, les autres grisés, la fenêtre reste ouverte ; le fichier arrive ; « Modifier le modèle du mois » ouvre la copie', async () => {
  await essai({}, async page => {
    await format(page, 'image').click();
    assert.deepEqual(await demandes(page), [{ app: 'publipostage', modele: 'agenda-linkedin-mois', format: 'png', table: 'Calendrier_Events', lignes: [2, 3],
      periode: { du: '2026-12-01', au: '2026-12-31', libelle: 'Décembre 2026' }, nom: 'Innovation Décembre 2026' }], 'des numéros de ligne, jamais leurs données ; pas la ligne de la table superposée');
    assert.equal(await format(page, 'image').getAttribute('aria-busy'), 'true');
    assert.match(await format(page, 'image').innerText(), /Fabrication en cours…/);
    assert.equal(await page.evaluate(() => document.activeElement.dataset.format), 'image', 'le focus reste sur le bouton');
    for (const nom of ['pdf', 'detail']) {
      assert.equal(await format(page, nom).getAttribute('aria-disabled'), 'true');
      assert.equal(await format(page, nom).getAttribute('title'), 'Un fichier est en cours de fabrication : attendez qu\'il soit prêt.');
    }
    await format(page, 'pdf').click({ force: true });
    await page.evaluate(() => new Promise(requestAnimationFrame));
    assert.equal((await demandes(page)).length, 1, 'un clic pendant la fabrication ne lance rien');
    assert.equal(await note(page).innerText(), 'Un fichier est en cours de fabrication : attendez qu\'il soit prêt.');
    await format(page, 'image').click({ force: true });
    await page.evaluate(() => new Promise(requestAnimationFrame));
    assert.equal(await note(page).innerText(), 'Fabrication de « Innovation Décembre 2026 » par Publipostage+…');
    if (CAPTURES) await page.screenshot({ path: `${CAPTURES}/export-pp-occupe.png` });
    assert.deepEqual(await repondre(page), { nom: 'Innovation-Decembre-2026.png', debut: [0x89, 0x50, 0x4e, 0x47] });
    await page.waitForFunction(() => document.querySelector('.export-format[data-format="image"]').getAttribute('aria-busy') === null);
    assert.equal(await note(page).innerText(), 'Fichier prêt, dans vos téléchargements : « Innovation-Decembre-2026.png ».');
    assert.ok(await fenetre(page).locator('#app-export-title').isVisible(), 'la fenêtre ne se ferme pas toute seule');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.format), 'image');
    if (CAPTURES) await page.screenshot({ path: `${CAPTURES}/export-pp-pret.png` });
    const lien = modele(page, 'agenda-linkedin-mois');
    assert.equal(await lien.getAttribute('aria-disabled'), 'false');
    assert.equal(await lien.getAttribute('title'), 'Ouvrir dans Publipostage+ votre copie de ce modèle');
    assert.equal(await modele(page, 'agenda-pdf-detaille').getAttribute('aria-disabled'), 'true', 'le PDF détaillé n\'a pas encore de copie');
    await lien.click();
    assert.deepEqual(await page.evaluate(() => globalThis.essai.opened), [{ app: 'publipostage', id: 'copie-agenda-linkedin-mois', type: 'modele' }]);
    await format(page, 'pdf').click();
    assert.equal((await demandes(page))[1].modele, 'copie-agenda-linkedin-mois', 'le PDF reprend la copie : la personne retrouve son modèle modifié');
    assert.deepEqual(await repondre(page), { nom: 'Innovation-Decembre-2026.pdf', debut: [0x25, 0x50, 0x44, 0x46] });
  });
});

test('l\'image d\'un trimestre : un appel par mois, l\'un après l\'autre (« 1 sur 2 », « 2 sur 2 ») ; le PDF du trimestre en un seul appel ; le PDF détaillé, son modèle', async () => {
  await essai({}, async page => {
    await fenetre(page).locator('[data-period="trimestre"]').click();
    await format(page, 'image').click();
    assert.equal((await demandes(page)).length, 1, 'le second attend le premier');
    assert.equal(await note(page).innerText(), 'Fabrication de « Innovation Novembre 2026 » par Publipostage+ (1 sur 2)…', 'octobre n\'a pas d\'événement : pas d\'image');
    assert.equal((await repondre(page)).nom, 'Innovation-Novembre-2026.png');
    await page.waitForFunction(() => globalThis.essai.asked.length === 2);
    assert.equal(await note(page).innerText(), 'Fabrication de « Innovation Décembre 2026 » par Publipostage+ (2 sur 2)…');
    assert.deepEqual((await demandes(page)).map(d => [d.periode.libelle, d.lignes]), [['Novembre 2026', [1]], ['Décembre 2026', [2, 3]]]);
    assert.equal((await repondre(page)).nom, 'Innovation-Decembre-2026.png');
    await page.waitForFunction(() => !document.querySelector('.export-format[aria-busy]'));
    assert.equal(await note(page).innerText(), 'Fichiers prêts, dans vos téléchargements : « Innovation-Novembre-2026.png », « Innovation-Decembre-2026.png ».');
    await format(page, 'pdf').click();
    const pdf = (await demandes(page))[2];
    assert.deepEqual([pdf.format, pdf.periode, pdf.lignes], ['pdf', { du: '2026-10-01', au: '2026-12-31', libelle: '4e trimestre 2026' }, [1, 2, 3]]);
    assert.equal((await repondre(page)).nom, 'Innovation-4e-trimestre-2026.pdf');
    await page.waitForFunction(() => !document.querySelector('.export-format[aria-busy]'));
    await format(page, 'detail').click();
    const detail = (await demandes(page))[3];
    assert.deepEqual([detail.modele, detail.format, detail.nom], ['agenda-pdf-detaille', 'pdf', 'Innovation 4e trimestre 2026 détaillé']);
    assert.equal((await repondre(page)).nom, 'Innovation-4e-trimestre-2026-detaille.pdf');
  });
});

test('les échecs : « non » de la personne ne dit rien ; un échec dit sa phrase ; un GFS (une Publipostage+) qui ne connaît pas l\'appel grise tout avec la raison d\'avant', async () => {
  await essai({}, async page => {
    await format(page, 'image').click();
    await page.evaluate(() => globalThis.repondre({ code: 'GFS_ANNULE', message: 'La personne n\'a pas débloqué Publipostage+.' }));
    await page.waitForFunction(() => !document.querySelector('.export-format[aria-busy]'));
    assert.equal(await note(page).getAttribute('data-said'), null, 'ni rouge ni message d\'erreur : elle le sait');
    assert.match(await note(page).innerText(), /^Publipostage\+ les fabrique/);
    await format(page, 'pdf').click();
    await page.evaluate(() => globalThis.repondre({ code: 'GFS_ECHEC', message: 'Publipostage+ n’a pas répondu à temps.' }));
    await page.waitForFunction(() => !document.querySelector('.export-format[aria-busy]'));
    assert.equal(await note(page).innerText(), 'Le PDF n\'a pas été fabriqué : Publipostage+ n’a pas répondu à temps.');
    assert.equal(await note(page).getAttribute('data-said'), 'true');
    assert.equal(await format(page, 'pdf').getAttribute('aria-disabled'), 'false', 'on peut réessayer');
    await format(page, 'detail').click();
    await page.evaluate(() => globalThis.repondre({ code: 'GFS_INCONNU', message: 'Appel inconnu : fabriquer' }));
    await page.waitForFunction(() => !document.querySelector('.export-format[aria-busy]'));
    const avant = /^Bientôt : Publipostage\+ fabriquera ces fichiers, d'après des modèles que vous pourrez modifier\. GFS doit d'abord/;
    assert.match(await note(page).innerText(), avant);
    for (const nom of ['image', 'pdf', 'detail']) {
      assert.equal(await format(page, nom).getAttribute('aria-disabled'), 'true', nom);
      assert.match(await format(page, nom).getAttribute('title'), avant);
    }
    assert.equal(await modele(page, 'agenda-pdf-detaille').getAttribute('aria-disabled'), 'true');
  });
});

test('700 × 400, en anglais : la fenêtre tient dans le panneau, on atteint « Modifier le modèle » en faisant défiler ; les phrases en anglais', async () => {
  await essai({ largeur: 700, hauteur: 400, langue: 'en-GB' }, async page => {
    const cadre = await fenetre(page).locator('.pp-modal-box').boundingBox();
    assert.ok(cadre.x >= 0 && cadre.y >= 0 && cadre.x + cadre.width <= 700 && cadre.y + cadre.height <= 400, JSON.stringify(cadre));
    assert.equal(await note(page).innerText(), 'Publipostage+ makes them from templates. The first time, it makes you a copy, which “Edit the template” opens.');
    const lien = modele(page, 'agenda-pdf-detaille');
    await lien.scrollIntoViewIfNeeded();
    assert.ok(await lien.isVisible());
    assert.equal(await lien.innerText(), 'Edit the detailed PDF template');
    await format(page, 'image').click();
    assert.equal(await note(page).innerText(), 'Making “Innovation December 2026” with Publipostage+…');
    assert.equal((await repondre(page)).nom, 'Innovation-December-2026.png');
    await page.waitForFunction(() => !document.querySelector('.export-format[aria-busy]'));
    assert.equal(await note(page).innerText(), 'File ready, in your downloads: “Innovation-December-2026.png”.');
    if (CAPTURES) await page.screenshot({ path: `${CAPTURES}/export-pp-700-en.png` });
  });
});

test('le programme d\'un macro-événement : grisé tant qu\'aucun n\'est coché seul ; coché, un PDF de son programme (la table des macros, sa ligne) ; « Modifier le modèle du programme »', async () => {
  await essai({}, async page => {
    const programme = format(page, 'programme');
    assert.equal(await programme.getAttribute('aria-disabled'), 'true');
    assert.match(await programme.innerText(), /^Programme\s+Le programme d'un macro-événement, en PDF$/);
    await programme.click({ force: true });
    await page.evaluate(() => new Promise(requestAnimationFrame));
    assert.equal(await note(page).innerText(), 'Cochez un seul macro-événement dans le volet : son programme se fait ici, avec ses événements publiés.');
    assert.equal(await modele(page, 'agenda-programme').innerText(), 'Modifier le modèle du programme');
    assert.equal(await modele(page, 'agenda-programme').getAttribute('aria-disabled'), 'true');
    // Une macro d'une table à soi : le modèle ne la lit pas.
    await page.evaluate(() => { globalThis.essai.programme = { picked: { colId: 'TempsFort', label: 'Temps fort', item: { id: 4, name: 'Salon', start: '2026-12-08', end: '2026-12-08' } }, tableId: 'Evenements', target: 'Salons' }; globalThis.fenetreExport.open(); });
    assert.equal(await programme.getAttribute('title'), 'Le programme se fait pour les macro-événements d\'un agenda de Calendrier+ : celui-ci vient d\'une autre table.');
    await page.evaluate(() => {
      globalThis.essai.programme = { picked: { colId: 'Macro', label: 'Macro-événement', item: { id: 2, name: 'Semaine de l\'innovation', start: '2026-11-23', end: '2026-11-27', place: 'Bordeaux' } },
        tableId: 'Calendrier_Events', target: 'Calendrier_Macros' };
      globalThis.fenetreExport.open();
    });
    assert.equal(await programme.getAttribute('aria-disabled'), 'false');
    assert.match(await programme.innerText(), /Le programme de « Semaine de l'innovation », en PDF/);
    await fenetre(page).locator('[data-period="annee"]').click();
    await programme.click();
    assert.deepEqual(await demandes(page), [{ app: 'publipostage', modele: 'agenda-programme', format: 'pdf', table: 'Calendrier_Macros', lignes: [2],
      periode: { du: '2026-11-23', au: '2026-11-27', libelle: '23–27 nov. 2026' }, nom: 'Programme Semaine de l\'innovation' }], 'la période du calendrier n\'y est pour rien');
    assert.equal(await note(page).innerText(), 'Fabrication de « Programme Semaine de l\'innovation » par Publipostage+…');
    for (const nom of ['image', 'pdf', 'detail']) assert.equal(await format(page, nom).getAttribute('title'), 'Un fichier est en cours de fabrication : attendez qu\'il soit prêt.');
    assert.deepEqual(await repondre(page), { nom: 'Programme-Semaine-de-l-innovation.pdf', debut: [0x25, 0x50, 0x44, 0x46] });
    await page.waitForFunction(() => !document.querySelector('.export-format[aria-busy]'));
    assert.equal(await note(page).innerText(), 'Fichier prêt, dans vos téléchargements : « Programme-Semaine-de-l-innovation.pdf ».');
    const lien = modele(page, 'agenda-programme');
    assert.equal(await lien.getAttribute('aria-disabled'), 'false');
    await lien.click();
    assert.deepEqual(await page.evaluate(() => globalThis.essai.opened), [{ app: 'publipostage', id: 'copie-agenda-programme', type: 'modele' }]);
    if (CAPTURES) await page.screenshot({ path: `${CAPTURES}/export-pp-programme.png` });
  });
});
