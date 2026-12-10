// Les idées d'Antoine du 02/12/2026 dans un VRAI Grist (labo.cjs) : les tâches de la description cochées dans la fiche, « Reporter », et le .ics de « Exporter » depuis le cadre du
// widget. Lancer Grist (`sh test/grist/lancer-grist.sh`), puis `node test/grist/essais-idees.cjs` (CAL_ESSAIS= filtre par nom).
const path = require('node:path');
const assert = require('node:assert/strict');
const { readFile } = require('node:fs/promises');
const { demarrer, creerDocument, ouvrir, passerDemarrage } = require('./labo.cjs');

const sortie = process.env.CAL_CAPTURES || path.join(__dirname, 'captures');
const filtre = (process.env.CAL_ESSAIS || '').split(',').map(x => x.trim()).filter(Boolean);
const resultats = [];
async function essai(nom, fn) {
  if (filtre.length && !filtre.some(m => nom.includes(m))) return;
  try { await fn(); resultats.push(true); process.stdout.write(`ok   ${nom}\n`); } catch (e) { resultats.push(false); process.stdout.write(`     violations : ${JSON.stringify(globalThis.__labo?.violations ?? []).slice(0, 800)}\n`); process.stdout.write(`FAIL ${nom}\n     ${String(e.message).split('\n').slice(0, 14).join(' | ').slice(0, 1500)}\n`); }
}

const JOUR = 86400;
const auj = new Date();
const lundi = Date.UTC(auj.getFullYear(), auj.getMonth(), auj.getDate()) / 1000 - ((auj.getDay() + 6) % 7) * JOUR;
const decalageParis = s => { const d = new Date(s * 1000); return (new Date(d.toLocaleString('en-US', { timeZone: 'Europe/Paris' })) - new Date(d.toLocaleString('en-US', { timeZone: 'UTC' }))) / 1000; };
const paris = (jour, h, m = 0) => jour + h * 3600 + m * 60 - decalageParis(jour + h * 3600);
const utc = s => new Date(s * 1000).toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
const TEXTE = 'Préparer :\n- [ ] Réserver la salle\n- [x] Commander le café';

const rdv = {
  id: 'Rdv',
  colonnes: [
    { id: 'Titre', type: 'Text' }, { id: 'Debut', type: 'DateTime:Europe/Paris' }, { id: 'Fin', type: 'DateTime:Europe/Paris' },
    { id: 'Description', type: 'Text' }, { id: 'Garde', type: 'Text' },
  ],
  lignes: { Titre: ['Point', 'Bilan'], Debut: [paris(lundi + JOUR, 10), paris(lundi + 2 * JOUR, 15)], Fin: [paris(lundi + JOUR, 11), paris(lundi + 2 * JOUR, 16)], Description: [TEXTE, ''], Garde: ['garder', 'garder'] },
};

// Une table de tâches à la Tuesday : une seule Échéance, une Référence vers les personnes, des notes.
const gens = { id: 'Gens', colonnes: [{ id: 'Nom', type: 'Text' }], lignes: { Nom: ['Ada'] } };
const taches = {
  id: 'Taches',
  colonnes: [{ id: 'Tache', type: 'Text' }, { id: 'Echeance', type: 'Date' }, { id: 'Responsable', type: 'Ref:Gens' }, { id: 'Notes', type: 'Text' }],
  lignes: { Tache: ['Relire le plan'], Echeance: [lundi + 3 * JOUR], Responsable: [1], Notes: ['- [ ] Page 2'] },
};

(async () => {
  const labo = await demarrer({ largeur: 1100, hauteur: 700 });
  globalThis.__labo = labo;
  const { page } = labo;
  const shot = nom => page.screenshot({ path: path.join(sortie, `grist-${nom}.png`) });
  const attendreLigne = async (doc, trouver, forme) => {
    let ligne;
    for (let i = 0; i < 40; i++) {
      ligne = (await doc.api.table(doc.id, 'Rdv')).find(trouver);
      if (forme(ligne)) return ligne;
      await page.waitForTimeout(250);
    }
    return ligne;
  };
  // Le document, la correspondance enregistrée (la Description reconnue seule par son nom), la vue Semaine.
  const ouvrirRdv = async () => {
    const doc = await creerDocument(labo, { tables: [rdv], tableWidget: 'Rdv' });
    const cadre = await ouvrir(labo, doc);
    await cadre.waitForSelector('#app-start-window .pp-modal-box', { state: 'visible' });
    // Étape 2 du démarrage : la Description est reconnue seule par son nom (un champ facultatif, replié).
    await cadre.click('#start-ok');
    await cadre.click('#start-more');
    assert.equal(await cadre.locator('#start-col-description').inputValue(), 'Description', 'la colonne Description est reconnue par son nom');
    await cadre.click('#start-ok');
    await cadre.waitForSelector('#app-start-window .pp-modal-box', { state: 'hidden' });
    await cadre.click('#app-views');
    await cadre.locator('#app-views-menu [role="menuitem"]', { hasText: 'Semaine' }).click();
    await cadre.locator('.cal-bloc', { hasText: 'Point' }).waitFor();
    return { doc, cadre };
  };
  const ficheDe = async (cadre, titre) => {
    await cadre.locator('.cal-bloc', { hasText: titre }).click();
    const fiche = cadre.locator('.app-bubble[role="dialog"]');
    await fiche.waitFor();
    return fiche;
  };

  await essai('tâches : la fiche montre la description ; cocher réécrit la seule marque dans Grist ; Annuler la rend, jamais un texte changé depuis', async () => {
    const { doc, cadre } = await ouvrirRdv();
    const fiche = await ficheDe(cadre, 'Point');
    assert.equal(await fiche.locator('.app-bubble-tasks-count').innerText(), '1 sur 2 tâches faites');
    await shot('fiche-taches');
    await fiche.getByText('Réserver la salle').click();
    let ligne = await attendreLigne(doc, r => r.id === 1, r => r.fields.Description !== TEXTE);
    assert.equal(ligne.fields.Description, TEXTE.replace('- [ ] Réserver', '- [x] Réserver'));
    assert.equal(ligne.fields.Garde, 'garder');
    assert.deepEqual([ligne.fields.Debut, ligne.fields.Fin], [paris(lundi + JOUR, 10), paris(lundi + JOUR, 11)], 'rien d\'autre n\'est écrit');
    await cadre.locator('.app-notice', { hasText: 'Tâche cochée dans « Point »' }).waitFor();
    await page.keyboard.press('Escape');
    await cadre.click('#app-undo');
    ligne = await attendreLigne(doc, r => r.id === 1, r => r.fields.Description === TEXTE);
    assert.equal(ligne.fields.Description, TEXTE);
    await cadre.click('#app-redo');
    await attendreLigne(doc, r => r.id === 1, r => r.fields.Description !== TEXTE);
    await doc.api.actions(doc.id, [['UpdateRecord', 'Rdv', 1, { Description: 'Réécrit dans Grist' }]]);
    await page.waitForTimeout(800);
    await cadre.click('#app-undo');
    await cadre.locator('.app-notice', { hasText: 'La ligne a changé depuis dans Grist' }).waitFor();
    await page.waitForTimeout(500);
    assert.equal((await doc.api.table(doc.id, 'Rdv')).find(r => r.id === 1).fields.Description, 'Réécrit dans Grist', 'le texte écrit dans Grist reste');
  });

  await essai('tâches : une description à formule se lit, ses cases sont grisées avec leur raison et rien ne s\'écrit', async () => {
    const { doc, cadre } = await ouvrirRdv();
    await doc.api.actions(doc.id, [['ModifyColumn', 'Rdv', 'Description', { isFormula: true, formula: '"- [ ] Calculée"' }]]);
    await page.waitForTimeout(1200);
    const fiche = await ficheDe(cadre, 'Point');
    const boite = fiche.locator('.app-bubble-notes input');
    assert.equal(await boite.getAttribute('aria-disabled'), 'true');
    await fiche.getByText('Calculée').click({ force: true });
    assert.match(await fiche.locator('.app-bubble-reason').innerText(), /formule/);
    assert.equal(await boite.isChecked(), false);
  });

  await essai('« Reporter » : « +1 semaine » écrit Début et Fin sept jours plus tard, heure gardée au fuseau de la colonne ; Annuler les rend', async () => {
    const { doc, cadre } = await ouvrirRdv();
    const fiche = await ficheDe(cadre, 'Bilan');
    await fiche.locator('[data-postpone="week"]').click();
    let ligne = await attendreLigne(doc, r => r.id === 2, r => r.fields.Debut !== paris(lundi + 2 * JOUR, 15));
    assert.deepEqual([ligne.fields.Debut, ligne.fields.Fin], [paris(lundi + 9 * JOUR, 15), paris(lundi + 9 * JOUR, 16)]);
    assert.equal(ligne.fields.Garde, 'garder');
    await cadre.locator('.app-notice', { hasText: /« Bilan » déplacé au/ }).waitFor();
    await cadre.click('#app-undo');
    ligne = await attendreLigne(doc, r => r.id === 2, r => r.fields.Debut === paris(lundi + 2 * JOUR, 15));
    assert.deepEqual([ligne.fields.Debut, ligne.fields.Fin], [paris(lundi + 2 * JOUR, 15), paris(lundi + 2 * JOUR, 16)]);
  });

  // Depuis la 0.60.0, le .ics part de la fenêtre « Exporter », sur une période (la semaine ici : les deux rendez-vous y sont, quel que soit le jour du mois).
  await essai('« Exporter… › Semaine › Fichier .ics » : le téléchargement part depuis le cadre du widget de Grist ; les heures de Paris en UTC, la description reprise', async () => {
    const { doc, cadre } = await ouvrirRdv();
    await cadre.click('#app-settings');
    await cadre.locator('#app-settings-menu [data-id="export"]').click();
    await cadre.locator('#app-export-window [data-period="semaine"]').click();
    await cadre.locator('#app-export-window .export-count', { hasText: '2 événements sur cette période' }).waitFor();
    const [telechargement] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), cadre.locator('#app-export-window .export-format[data-format="ics"]').click()]);
    assert.match(telechargement.suggestedFilename(), /^Rdv-\d+-.*-S\d+\.ics$/);
    const texte = await readFile(await telechargement.path(), 'utf8');
    assert.equal((texte.match(/BEGIN:VEVENT/g) ?? []).length, 2);
    assert.ok(texte.includes(`DTSTART:${utc(paris(lundi + JOUR, 10))}\r\nDTEND:${utc(paris(lundi + JOUR, 11))}`), texte.slice(0, 600));
    assert.ok(texte.includes('DESCRIPTION:Préparer :\\n- [ ] Réserver la salle\\n- [x] Commander le café'));
    await cadre.locator('.app-notice', { hasText: '2 événement(s) exporté(s)' }).waitFor();
    assert.equal((await doc.api.table(doc.id, 'Rdv')).length, 2, 'rien n\'est écrit dans Grist');
  });

  // Le Gantt est dans le module du kit (correctif 0006) : grisé avec sa raison tant que le kit monté ne le dessine pas ; avec lui, il s'ouvre et Alt + → écrit Début et Fin.
  await essai('Gantt : grisé, jamais masqué, sans le correctif 0006 ; avec lui, la vue s\'ouvre sur le mois et Alt + → décale l\'événement d\'un jour dans Grist', async () => {
    const { doc, cadre } = await ouvrirRdv();
    await cadre.click('#app-views');
    const ligne = cadre.locator('#app-views-menu [data-id="view-gantt"], #app-views-menu [role="menuitem"]', { hasText: 'Gantt' }).first();
    if (await ligne.getAttribute('aria-disabled') === 'true') {
      await ligne.click({ force: true });
      await cadre.locator('.app-menu-reason', { hasText: 'le Gantt arrive avec la prochaine version du kit' }).waitFor();
      return;
    }
    await ligne.click();
    await cadre.locator('.cal-gantt-barre', { hasText: 'Point' }).waitFor();
    await shot('gantt');
    await cadre.locator('.cal-gantt-barre', { hasText: 'Point' }).focus();
    await cadre.locator('.cal-gantt-barre', { hasText: 'Point' }).press('Alt+ArrowRight');
    const ligneGrist = await attendreLigne(doc, r => r.id === 1, r => r.fields.Debut !== paris(lundi + JOUR, 10));
    assert.deepEqual([ligneGrist.fields.Debut, ligneGrist.fields.Fin], [paris(lundi + 2 * JOUR, 10), paris(lundi + 2 * JOUR, 11)]);
    await cadre.click('#app-undo');
    await attendreLigne(doc, r => r.id === 1, r => r.fields.Debut === paris(lundi + JOUR, 10));
  });

  await essai('« Superposer une table » : les tâches (Échéance seule) s\'ajoutent par-dessus, grises et en lecture seule ; rien ne s\'écrit dans les tables ; Annuler les retire', async () => {
    const doc = await creerDocument(labo, { tables: [rdv, gens, taches], tableWidget: 'Rdv' });
    const cadre = await ouvrir(labo, doc);
    await passerDemarrage(cadre);
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'hidden' });
    await cadre.click('#app-views');
    await cadre.locator('#app-views-menu [role="menuitem"]', { hasText: 'Semaine' }).click();
    await cadre.locator('.cal-bloc', { hasText: 'Point' }).waitFor();
    await cadre.click('#app-settings');
    await cadre.locator('#app-settings-menu [data-id="overlay"]').click();
    const menu = cadre.locator('#app-overlay-menu');
    assert.equal(await menu.locator('[data-id="overlay-Rdv"]').getAttribute('aria-disabled'), 'true', 'la table lue est grisée');
    assert.equal(await menu.locator('[data-id="overlay-Gens"]').getAttribute('aria-disabled'), 'true', 'sans Titre ni Début : grisée');
    await menu.locator('[data-id="overlay-Taches"]').click();
    const tache = cadre.locator('.cal-evt, .cal-bloc', { hasText: 'Relire le plan' }).first();
    await tache.waitFor();
    await page.keyboard.press('Escape');
    const fond = await tache.evaluate(el => getComputedStyle(el).backgroundColor);
    const point = await cadre.locator('.cal-bloc', { hasText: 'Point' }).evaluate(el => getComputedStyle(el).backgroundColor);
    assert.notEqual(fond, point, 'une couleur pour la table superposée');
    await shot('superposition');
    await tache.click();
    const fiche = cadre.locator('.app-bubble[role="dialog"]');
    await fiche.waitFor();
    assert.match(await fiche.innerText(), /Taches/);
    assert.equal(await fiche.locator('.app-bubble-notes input').getAttribute('aria-disabled'), 'true', 'ses tâches ne se cochent pas ici');
    await page.keyboard.press('Escape');
    assert.deepEqual((await doc.api.table(doc.id, 'Taches')).map(r => r.fields.Notes), ['- [ ] Page 2'], 'rien n\'est écrit dans la table superposée');
    await cadre.click('#app-undo');
    await tache.waitFor({ state: 'detached' });
    await cadre.click('#app-redo');
    await cadre.locator('.cal-evt, .cal-bloc', { hasText: 'Relire le plan' }).first().waitFor();
    // Une tâche changée dans Grist se relit (la relecture à intervalle prend le relais pour une autre table que celle de la vue).
    await doc.api.actions(doc.id, [['UpdateRecord', 'Taches', 1, { Tache: 'Relire le plan v2' }]]);
    await cadre.locator('.cal-evt, .cal-bloc', { hasText: 'Relire le plan v2' }).first().waitFor({ timeout: 30000 });
  });

  // Les agendas en lien : les vrais hôtes ne sont pas joignables du labo ; Chromium les sert ici par `route`, avec ou sans l'en-tête CORS (le navigateur l'applique quand même).
  await essai('« Agendas en lien » : un lien Google et un lien webcal:// Outlook s\'affichent par-dessus, en lecture seule, relus à l\'ouverture ; rien n\'est écrit dans la table', async () => {
    const jour = new Date((lundi + 3 * JOUR) * 1000).toISOString().slice(0, 10).replace(/-/g, '');
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'X-WR-CALNAME:Perso', 'BEGIN:VEVENT', 'UID:g1', `DTSTART;TZID=Europe/Paris:${jour}T140000`, `DTEND;TZID=Europe/Paris:${jour}T150000`,
      'RRULE:FREQ=DAILY;COUNT=2', 'SUMMARY:Dentiste', 'DESCRIPTION:- [ ] Carte vitale', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    let lectures = 0;
    await page.context().route('https://calendar.google.com/**', route => { lectures += 1; return route.fulfill({ status: 200, contentType: 'text/calendar', headers: { 'Access-Control-Allow-Origin': '*' }, body: ics }); });
    // `route` passe outre le contrôle CORS de Chromium : ce que Google ou Outlook laissent lire se mesure avec un vrai lien, pas ici. Le refus se teste sous Node (feedProblem).
    await page.context().route('https://outlook.office365.com/**', route => route.fulfill({ status: 200, contentType: 'text/calendar', body: ics }));
    const { doc, cadre } = await ouvrirRdv();
    await cadre.click('#app-settings');
    await cadre.locator('#app-settings-menu [data-id="overlay"]').click();
    await cadre.locator('#app-overlay-menu [data-id="feeds"]').click();
    const fenetre = cadre.locator('#app-feeds-window .pp-modal-box');
    await fenetre.waitFor();
    await cadre.fill('#feeds-url', 'https://calendar.google.com/calendar/ical/essai/basic.ics');
    await cadre.fill('#feeds-name', 'Perso');
    await cadre.click('#app-feeds-window .pp-modal-primary');
    await fenetre.locator('.feeds-status', { hasText: '2 événements lus' }).waitFor();
    await cadre.fill('#feeds-url', 'webcal://outlook.office365.com/owa/calendar/essai/calendar.ics');
    await cadre.click('#app-feeds-window .pp-modal-primary');
    await fenetre.locator('.feeds-status', { hasText: '2 événements lus' }).nth(1).waitFor();
    await shot('agendas-fenetre');
    await cadre.click('#app-feeds-window .pp-modal-box button:not(.pp-modal-primary):not(.feeds-remove):not(.feeds-import)');
    const rdv = cadre.locator('.cal-bloc', { hasText: 'Dentiste' });
    await rdv.first().waitFor();
    assert.equal(await rdv.count(), 4, 'deux liens, la répétition dépliée dans chacun');
    await shot('agendas');
    await rdv.first().click();
    const fiche = cadre.locator('.app-bubble[role="dialog"]');
    await fiche.waitFor();
    assert.match(await fiche.innerText(), /Perso/);
    assert.equal(await fiche.locator('.app-bubble-notes input').getAttribute('aria-disabled'), 'true');
    await page.keyboard.press('Escape');
    assert.deepEqual((await doc.api.table(doc.id, 'Rdv')).length, 2, 'rien n\'est écrit dans la table');
    // Rouvrir le widget relit le lien (le réglage est gardé par Grist en attente de son « Enregistrer » : on l'enregistre d'abord).
    const avant = lectures;
    await page.locator('.test-section-menu-small-btn-save').click();
    await page.waitForTimeout(800);
    const cadre2 = await ouvrir(labo, doc);
    await cadre2.locator('.cal-evt, .cal-bloc', { hasText: 'Dentiste' }).first().waitFor({ timeout: 20000 });
    assert.ok(lectures > avant, 'relu à l\'ouverture');
    await page.context().unroute('https://calendar.google.com/**');
    await page.context().unroute('https://outlook.office365.com/**');
  });

  await essai('« Importer un fichier .ics » : une seule action ajoute les lignes (Titre, Début, Fin, Description), les doublons laissés ; Annuler les retire, Rétablir les remet', async () => {
    const { doc, cadre } = await ouvrirRdv();
    const jour = new Date((lundi + 4 * JOUR) * 1000).toISOString().slice(0, 10).replace(/-/g, '');
    const deja = new Date(paris(lundi + JOUR, 10) * 1000).toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', 'UID:i1', `DTSTART:${jour}T130000Z`, `DTEND:${jour}T140000Z`, 'SUMMARY:Importé', 'DESCRIPTION:- [ ] À voir', 'END:VEVENT',
      'BEGIN:VEVENT', 'UID:i2', `DTSTART:${deja}`, 'SUMMARY:Point', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    await cadre.click('#app-settings');
    await cadre.locator('#app-settings-menu [data-id="overlay"]').click();
    await cadre.locator('#app-overlay-menu [data-id="feeds"]').click();
    await cadre.locator('#feeds-file').setInputFiles({ name: 'agenda.ics', mimeType: 'text/calendar', buffer: Buffer.from(ics) });
    await cadre.locator('.feeds-import-result', { hasText: '1 événement importé ; 1 déjà dans la table' }).waitFor();
    let lignes = await doc.api.table(doc.id, 'Rdv');
    assert.equal(lignes.length, 3);
    const neuve = lignes.find(r => r.fields.Titre === 'Importé');
    assert.equal(neuve.fields.Description, '- [ ] À voir');
    assert.equal(new Date(neuve.fields.Debut * 1000).toISOString().slice(11, 16), '13:00');
    await cadre.click('#app-feeds-window .pp-modal-box button:not(.pp-modal-primary):not(.feeds-remove):not(.feeds-import)');
    await cadre.locator('.cal-bloc', { hasText: 'Importé' }).waitFor();
    await cadre.click('#app-undo');
    await cadre.locator('.cal-bloc', { hasText: 'Importé' }).waitFor({ state: 'detached' });
    assert.equal((await doc.api.table(doc.id, 'Rdv')).length, 2);
    await cadre.click('#app-redo');
    await cadre.locator('.cal-bloc', { hasText: 'Importé' }).waitFor();
    lignes = await doc.api.table(doc.id, 'Rdv');
    assert.equal(lignes.find(r => r.fields.Titre === 'Importé').id, neuve.id, 'remise sous le même identifiant');
  });

  await essai('aucune violation de la politique de sécurité, aucune erreur de page', async () => {
    assert.deepEqual(labo.violations, []);
  });

  await labo.fermer();
  const echecs = resultats.filter(r => !r).length;
  process.stdout.write(`\n${resultats.length - echecs}/${resultats.length} essais passés\n`);
  process.exit(echecs ? 1 : 0);
})();
