// Les heures modifiables dans la fiche (0.43.0) dans un VRAI Grist (labo.cjs) : l'heure de début tapée déplace l'événement en gardant sa durée, l'heure de fin la change ; la
// fiche reste ouverte, l'avis le dit, Annuler rend l'heure d'avant ; une fin avant le début n'écrit rien ; l'heure changée sur une occurrence change celle de la série ; un
// événement sur plusieurs jours grise les champs avec leur raison.
// Lancer Grist (`sh test/grist/lancer-grist.sh`), puis `node test/grist/essais-heures.cjs` (CAL_ESSAIS= filtre par nom).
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
const iso = s => new Date(s * 1000).toISOString().slice(0, 10);
// Une heure à Paris (l'heure d'hiver, comme le 03/12 ; une date d'été décalerait d'une heure, sans changer l'essai).
const paris = (jour, h, m = 0) => jour + (h - 1) * 3600 + m * 60;
const evenements = {
  id: 'Evenements',
  colonnes: [{ id: 'Titre', type: 'Text' }, { id: 'Debut', type: 'DateTime:Europe/Paris' }, { id: 'Fin', type: 'DateTime:Europe/Paris' }],
  lignes: { Titre: ['Point équipe', 'Séminaire'], Debut: [paris(minuit, 9), paris(minuit, 9)], Fin: [paris(minuit, 10), paris(minuit + 2 * JOUR, 17)] },
};

(async () => {
  const labo = await demarrer({ largeur: 1100, hauteur: 700 });
  const { page } = labo;
  const shot = (nom, cible = page) => cible.screenshot({ path: path.join(sortie, `grist-heures-${nom}.png`) });
  const attendre = async (fn, ms = 8000) => { const fin = Date.now() + ms; let v; while (Date.now() < fin) { v = await fn(); if (v) return v; await page.waitForTimeout(250); } return v; };
  let doc;
  let cadre;
  let id;
  const ligne = async titre => (await doc.api.table(doc.id, 'Evenements')).find(l => l.fields.Titre === titre);
  const fiche = () => cadre.locator('.app-event-card');
  const champ = nom => fiche().locator(`.app-time-${nom}`);
  const taper = async (nom, texte, touche = 'Tab') => { await champ(nom).fill(texte); await champ(nom).press(touche); };
  const fermer = async () => { if (await fiche().count()) await page.keyboard.press('Escape'); };
  // En vue Semaine, un événement à heures est un bloc (.cal-bloc), même sur plusieurs jours ; une occurrence porte l'identifiant « ligne@jour ».
  const bloc = titre => cadre.locator('.cal-bloc:not(.cal-fantome)', { hasText: titre });
  const ouvrirFiche = async titre => { await fermer(); await bloc(titre).first().click(); await fiche().waitFor(); };

  await essai('l\'heure de début tapée dans la fiche : l\'événement part à 14 h avec sa durée (Début et Fin dans Grist) ; la fiche reste ouverte ; l\'avis le dit', async () => {
    doc = await creerDocument(labo, { tables: [evenements], tableWidget: 'Evenements' });
    cadre = await ouvrir(labo, doc);
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'visible' });
    await cadre.click('#app-setup-window .pp-modal-primary');
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'hidden' });
    id = (await ligne('Point équipe')).id;
    await cadre.locator('body').press('s');
    await ouvrirFiche('Point équipe');
    assert.deepEqual([await champ('start').inputValue(), await champ('end').inputValue()], ['09:00', '10:00']);
    await taper('start', '14h');
    await cadre.locator('.app-notice', { hasText: 'déplacé' }).waitFor();
    assert.ok(await attendre(async () => (await ligne('Point équipe')).fields.Debut === paris(minuit, 14)), 'Début écrit');
    assert.equal((await ligne('Point équipe')).fields.Fin, paris(minuit, 15), 'la durée reste');
    assert.equal(await fiche().count(), 1, 'la fiche reste ouverte');
    assert.deepEqual([await champ('start').inputValue(), await champ('end').inputValue()], ['14:00', '15:00']);
  });

  await essai('l\'heure de fin tapée (Entrée) : seule la Fin change, l\'avis dit « finit le » ; une fin avant le début est refusée, dite, et rien ne s\'écrit', async () => {
    await taper('end', '16:30', 'Enter');
    await cadre.locator('.app-notice', { hasText: 'finit le' }).waitFor();
    assert.ok(await attendre(async () => (await ligne('Point équipe')).fields.Fin === paris(minuit, 16, 30)), 'Fin écrite');
    assert.equal((await ligne('Point équipe')).fields.Debut, paris(minuit, 14));
    await bloc('Point équipe').filter({ hasText: '16 h 30' }).first().waitFor();
    const avant = await doc.api.actionsFaites(doc.id);
    await taper('end', '08:00');
    assert.match(await fiche().locator('.app-bubble-reason').innerText(), /L'heure de fin doit venir après celle du début/);
    assert.equal(await champ('end').inputValue(), '16:30', 'l\'heure d\'avant revient');
    await page.waitForTimeout(600);
    assert.deepEqual(await doc.api.actionsFaites(doc.id), avant, 'aucune action dans Grist');
  });

  await essai('Annuler deux fois : la fin puis le début reviennent, dans Grist', async () => {
    await fermer();
    await cadre.click('#app-undo');
    assert.ok(await attendre(async () => (await ligne('Point équipe')).fields.Fin === paris(minuit, 15)), 'la fin revient');
    await bloc('Point équipe').filter({ hasText: '15 h' }).first().waitFor();
    await cadre.click('#app-undo');
    assert.ok(await attendre(async () => (await ligne('Point équipe')).fields.Debut === paris(minuit, 9)), 'le début revient');
    assert.equal((await ligne('Point équipe')).fields.Fin, paris(minuit, 10));
  });

  await essai('sur une occurrence : l\'heure tapée change celle de toute la série (la ligne garde son jour) ; Annuler la rend', async () => {
    await doc.api.actions(doc.id, [['AddColumn', 'Evenements', 'Repetition', { type: 'Choice', label: 'Répétition', isFormula: false }], ['UpdateRecord', 'Evenements', id, { Repetition: 'Chaque semaine' }]]);
    await cadre.locator('body').press('ArrowRight');
    const occurrence = cadre.locator(`.cal-bloc[data-id="${id}@${iso(minuit + 7 * JOUR)}"]`).first();
    await occurrence.waitFor();
    await occurrence.click();
    await fiche().waitFor();
    assert.deepEqual([await champ('start').inputValue(), await champ('end').inputValue()], ['09:00', '10:00']);
    await taper('start', '0815');
    assert.ok(await attendre(async () => (await ligne('Point équipe')).fields.Debut === paris(minuit, 8, 15)), 'la ligne de la série, à son jour');
    assert.equal((await ligne('Point équipe')).fields.Fin, paris(minuit, 9, 15));
    await fermer();
    await occurrence.filter({ hasText: '8 h 15' }).waitFor();
    await cadre.click('#app-undo');
    assert.ok(await attendre(async () => (await ligne('Point équipe')).fields.Debut === paris(minuit, 9)), 'Annuler rend l\'heure');
    await cadre.locator('body').press('ArrowLeft');
  });

  await essai('sur plusieurs jours : les champs restent là, grisés, et un clic dit pourquoi', async () => {
    await ouvrirFiche('Séminaire');
    assert.equal(await champ('start').getAttribute('aria-disabled'), 'true');
    assert.equal(await champ('end').getAttribute('aria-disabled'), 'true');
    await champ('start').click({ force: true }); // aria-disabled : Playwright le croit inactif
    assert.match(await fiche().locator('.app-bubble-reason').innerText(), /Sur plusieurs jours/);
    await fermer();
  });

  await essai('dans le panneau de 700 × 400 : la fiche et ses heures tiennent dans le cadre', async () => {
    await fermer();
    await page.setViewportSize({ width: 700, height: 400 });
    const item = bloc('Point équipe').first();
    await item.waitFor();
    await item.click();
    await fiche().waitFor();
    await page.waitForTimeout(300);
    // Mesuré dans le cadre du widget (boundingBox de Playwright compte depuis la page de Grist).
    const m = await fiche().evaluate(e => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, w: innerWidth, h: innerHeight }; });
    assert.ok(m.top >= 0 && m.left >= 0 && m.right <= m.w + 1 && m.bottom <= m.h + 1, JSON.stringify(m));
    const ligneDate = await fiche().locator('.app-bubble-when').evaluate(e => e.getBoundingClientRect().height);
    assert.ok(ligneDate < 70, `la ligne de la date tient sur deux lignes au plus (${ligneDate} px)`);
    await shot('fiche-700');
    await fermer();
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
