// La corbeille et les raccourcis (0.32.0) dans un VRAI Grist (labo.cjs) : « Mettre à la corbeille » crée la colonne « Supprimé le » au premier geste et y écrit l'instant ; Annuler
// retire la colonne restée vide ; Rétablir la recrée ; Suppr sur un événement sous le clavier ; la fenêtre Corbeille restaure, supprime définitivement (Annuler remet la ligne avec
// son numéro) et vide. Lancer Grist (`sh test/grist/lancer-grist.sh`), puis `node test/grist/essais-corbeille.cjs` (CAL_ESSAIS= filtre par nom).
const path = require('node:path');
const assert = require('node:assert/strict');
const { demarrer, creerDocument, ouvrir } = require('./labo.cjs');

const sortie = process.env.CAL_CAPTURES || path.join(__dirname, 'captures');
const filtre = (process.env.CAL_ESSAIS || '').split(',').map(x => x.trim()).filter(Boolean);
const resultats = [];
async function essai(nom, fn) {
  if (filtre.length && !filtre.some(m => nom.includes(m))) return;
  try { await fn(); resultats.push(true); process.stdout.write(`ok   ${nom}\n`); } catch (e) { resultats.push(false); process.stdout.write(`FAIL ${nom}\n     ${String(e.message || e.stack).split('\n').slice(0, 14).join(' | ').slice(0, 1500)}\n`); }
}

const JOUR = 86400;
const auj = new Date();
const minuit = Date.UTC(auj.getFullYear(), auj.getMonth(), auj.getDate()) / 1000;
const evenements = {
  id: 'Evenements',
  colonnes: [{ id: 'Titre', type: 'Text' }, { id: 'Debut', type: 'DateTime:Europe/Paris' }, { id: 'Fin', type: 'DateTime:Europe/Paris' }, { id: 'Lieu', type: 'Text' }],
  lignes: { Titre: ['Atelier', 'Conférence', 'Salon', 'Visite'], Debut: [minuit + 9 * 3600, minuit + 14 * 3600, minuit + JOUR + 9 * 3600, minuit + JOUR + 14 * 3600],
    Fin: [minuit + 10 * 3600, minuit + 15 * 3600, minuit + JOUR + 10 * 3600, minuit + JOUR + 15 * 3600], Lieu: ['Salle A', 'Amphi', 'Hall', 'Usine'] },
};

(async () => {
  const labo = await demarrer({ largeur: 1100, hauteur: 700 });
  const { page } = labo;
  const shot = (nom, cible = page) => cible.screenshot({ path: path.join(sortie, `grist-corbeille-${nom}.png`) });
  const attendre = async (fn, ms = 8000) => { const fin = Date.now() + ms; let v; while (Date.now() < fin) { v = await fn(); if (v) return v; await page.waitForTimeout(250); } return v; };
  let doc;
  let cadre;
  const lignes = async () => doc.api.table(doc.id, 'Evenements');
  const ligne = async titre => (await lignes()).find(l => l.fields.Titre === titre);
  const colonne = async () => (await doc.api.colonnes(doc.id, 'Evenements')).find(c => c.id === 'Supprime_le') ?? null;
  const evt = titre => cadre.locator('.cal-evt, .cal-bloc, .cal-carte, .cal-agenda-ligne', { hasText: titre }).first();
  const visible = async titre => (await cadre.locator('.cal-evt, .cal-bloc, .cal-carte, .cal-agenda-ligne', { hasText: titre }).count()) > 0;

  await essai('le premier « Mettre à la corbeille » : la colonne « Supprimé le » (Date et heure) naît avec l\'instant ; l\'événement disparaît ; l\'avis le dit', async () => {
    doc = await creerDocument(labo, { tables: [evenements], tableWidget: 'Evenements' });
    cadre = await ouvrir(labo, doc);
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'visible' });
    await cadre.click('#app-setup-window .pp-modal-primary');
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'hidden' });
    await cadre.locator('body').press('2');
    await evt('Atelier').waitFor();
    await evt('Atelier').click();
    await cadre.locator('.app-event-card [data-tool="trash"]').click();
    const avis = cadre.locator('.app-notice', { hasText: 'mis à la corbeille' });
    await avis.waitFor();
    assert.match(await avis.innerText(), /colonne « Supprimé le » ajoutée à la table Evenements/);
    const col = await colonne();
    assert.ok(col, 'la colonne existe');
    assert.equal(col.fields.type, 'DateTime:Europe/Paris');
    assert.equal(col.fields.label, 'Supprimé le');
    const avant = Date.now() / 1000;
    const quand = (await ligne('Atelier')).fields.Supprime_le;
    assert.ok(Math.abs(quand - avant) < 120, `l'instant du geste (${quand})`);
    assert.ok(await attendre(async () => !(await visible('Atelier'))), 'l\'événement ne se montre plus');
    await shot('avis');
  });

  await essai('Annuler retire la colonne restée vide et l\'événement revient ; Rétablir la recrée', async () => {
    await cadre.click('#app-undo');
    assert.ok(await attendre(async () => !(await colonne())), 'la colonne est retirée');
    assert.ok(await attendre(() => visible('Atelier')), 'l\'événement revient');
    await cadre.click('#app-redo');
    assert.ok(await attendre(async () => Boolean((await ligne('Atelier'))?.fields.Supprime_le)), 'de nouveau à la corbeille');
    assert.ok(await attendre(async () => !(await visible('Atelier'))));
  });

  await essai('Suppr sur l\'événement sous le clavier le met à la corbeille ; la colonne existe déjà : seule la date s\'écrit', async () => {
    await page.waitForTimeout(1100); // la date se garde à la seconde : deux gestes de la même seconde se rangent par numéro
    await evt('Conférence').focus();
    await page.keyboard.press('Delete');
    assert.ok(await attendre(async () => Boolean((await ligne('Conférence'))?.fields.Supprime_le)), 'écrit dans Grist');
    await cadre.locator('.app-notice', { hasText: '« Conférence » mis à la corbeille' }).waitFor();
    assert.equal((await doc.api.colonnes(doc.id, 'Evenements')).filter(c => /Supprime/.test(c.id)).length, 1, 'pas de seconde colonne');
  });

  await essai('Suppr sur la fiche ouverte la ferme et met l\'événement à la corbeille', async () => {
    await page.waitForTimeout(1100);
    await evt('Salon').click();
    await cadre.locator('.app-event-card').waitFor();
    await page.keyboard.press('Delete');
    assert.ok(await attendre(async () => Boolean((await ligne('Salon'))?.fields.Supprime_le)));
    assert.equal(await cadre.locator('.app-event-card').count(), 0);
  });

  await essai('la fenêtre Corbeille (roue) : les trois événements, le dernier d\'abord ; Restaurer vide la colonne et l\'événement revient ; Annuler le remet', async () => {
    await cadre.click('#app-settings');
    await cadre.locator('#app-settings-menu [data-id="trash"]').click();
    const fenetre = cadre.locator('#app-trash-window .pp-modal-box');
    await fenetre.waitFor();
    const quand = Object.fromEntries((await lignes()).map(l => [l.fields.Titre, l.fields.Supprime_le]));
    assert.deepEqual(await fenetre.locator('.trash-title').allInnerTexts(), ['Salon', 'Conférence', 'Atelier'], JSON.stringify(quand));
    assert.match(await fenetre.locator('.attr-intro').innerText(), /colonne « Supprimé le »/);
    assert.doesNotMatch(await fenetre.innerText(), /\bnull\b/, 'aucun « null » écrit (vu dans la première capture)');
    assert.deepEqual(await fenetre.locator('.pp-modal-actions button').allInnerTexts(), ['Vider la corbeille…', 'Fermer'], 'pas de bouton vide');
    await shot('fenetre');
    await fenetre.locator('.trash-item', { hasText: 'Atelier' }).locator('[data-trash="restore"]').click();
    assert.ok(await attendre(async () => !(await ligne('Atelier')).fields.Supprime_le), 'restauré dans Grist');
    assert.ok(await attendre(async () => (await fenetre.locator('.trash-item').count()) === 2));
    await cadre.locator('#app-trash-window .pp-modal-actions button', { hasText: 'Fermer' }).click();
    assert.ok(await attendre(() => visible('Atelier')));
    await cadre.click('#app-undo');
    assert.ok(await attendre(async () => Boolean((await ligne('Atelier')).fields.Supprime_le)), 'Annuler le remet à la corbeille');
  });

  // Un essai qui échoue laisse sa fenêtre ouverte : la suivante la ferme d'abord, pour ne pas échouer en cascade.
  const fermer = async () => { for (const id of ['#pp-dialog-modal', '#app-trash-window']) if (await cadre.locator(`${id} .pp-modal-box`).isVisible()) await page.keyboard.press('Escape'); };
  await essai('Supprimer définitivement (au clavier : Suppr, après confirmation) : la ligne quitte la table ; Annuler la remet avec son numéro et ses valeurs', async () => {
    await fermer();
    const avant = await ligne('Conférence');
    await cadre.click('#app-settings');
    await cadre.locator('#app-settings-menu [data-id="trash"]').click();
    const item = cadre.locator('#app-trash-window .trash-item', { hasText: 'Conférence' });
    await item.focus();
    await page.keyboard.press('Delete');
    const confirmer = cadre.locator('#pp-dialog-modal .pp-modal-box');
    await confirmer.waitFor();
    assert.match(await confirmer.innerText(), /Supprimer définitivement « Conférence » \?/);
    await shot('confirmer');
    await cadre.locator('#pp-dialog-modal .pp-modal-primary').click();
    assert.ok(await attendre(async () => !(await ligne('Conférence'))), 'la ligne est partie');
    await cadre.locator('#app-trash-window .pp-modal-actions button', { hasText: 'Fermer' }).click();
    await cadre.click('#app-undo');
    const remise = await attendre(() => ligne('Conférence'));
    assert.equal(remise?.id, avant.id, 'le même numéro');
    assert.deepEqual(remise.fields.Lieu, 'Amphi');
    assert.equal(remise.fields.Supprime_le, avant.fields.Supprime_le, 'toujours à la corbeille');
  });

  await essai('Vider la corbeille : confirmation, puis toutes ses lignes partent, les autres restent ; dans le panneau de 700 × 400', async () => {
    await fermer();
    await page.setViewportSize({ width: 700, height: 400 });
    await cadre.click('#app-settings');
    await cadre.locator('#app-settings-menu [data-id="trash"]').click();
    const fenetre = cadre.locator('#app-trash-window .pp-modal-box');
    await fenetre.waitFor();
    await shot('fenetre-700');
    await cadre.locator('#app-trash-window .app-trash-empty').click();
    await cadre.locator('#pp-dialog-modal .pp-modal-box').waitFor();
    assert.match(await cadre.locator('#pp-dialog-modal').innerText(), /3 événements quittent la table Evenements/);
    await cadre.locator('#pp-dialog-modal .pp-modal-primary').click();
    assert.ok(await attendre(async () => (await lignes()).length === 1), 'il reste une ligne');
    assert.equal((await lignes())[0].fields.Titre, 'Visite');
    await fenetre.locator('.trash-none').waitFor();
    await page.setViewportSize({ width: 1100, height: 700 });
  });

  await essai('aucune violation de la politique de sécurité ni erreur de page', async () => {
    assert.deepEqual(labo.violations, []);
  });

  await labo.fermer();
  const ok = resultats.filter(Boolean).length;
  process.stdout.write(`\n${ok}/${resultats.length}\n`);
  process.exit(ok === resultats.length ? 0 : 1);
})();
