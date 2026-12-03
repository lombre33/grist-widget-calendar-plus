// Les événements périodiques (0.35.0) dans un VRAI Grist (labo.cjs) : « Répéter › Chaque semaine » dans la fiche crée la colonne Choix « Répétition » au premier geste et y écrit
// le choix ; les occurrences se montrent ; « Jusqu'au » crée la colonne Date « Fin de la répétition » et coupe la série ; Annuler et Rétablir ; glisser une occurrence déplace
// toute la série ; Suppr sur une occurrence met la série à la corbeille ; les colonnes de Calendrier_Events gardent leur identifiant anglais sous un libellé français
// (Grist ignore `untieColIdFromLabel` dans AddColumn : mesuré le 03/12).
// Lancer Grist (`sh test/grist/lancer-grist.sh`), puis `node test/grist/essais-repetition.cjs` (CAL_ESSAIS= filtre par nom).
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
// 9 h et 10 h à Paris (l'heure d'hiver, comme le 03/12 ; une date d'été décalerait d'une heure, sans changer l'essai).
const paris = (jour, h) => jour + (h - 1) * 3600;
const evenements = {
  id: 'Evenements',
  colonnes: [{ id: 'Titre', type: 'Text' }, { id: 'Debut', type: 'DateTime:Europe/Paris' }, { id: 'Fin', type: 'DateTime:Europe/Paris' }],
  lignes: { Titre: ['Point équipe', 'Salon'], Debut: [paris(minuit, 9), paris(minuit + JOUR, 14)], Fin: [paris(minuit, 10), paris(minuit + JOUR, 15)] },
};

(async () => {
  const labo = await demarrer({ largeur: 1100, hauteur: 700 });
  const { page } = labo;
  const shot = (nom, cible = page) => cible.screenshot({ path: path.join(sortie, `grist-repetition-${nom}.png`) });
  const attendre = async (fn, ms = 8000) => { const fin = Date.now() + ms; let v; while (Date.now() < fin) { v = await fn(); if (v) return v; await page.waitForTimeout(250); } return v; };
  let doc;
  let cadre;
  let id;
  const ligne = async titre => (await doc.api.table(doc.id, 'Evenements')).find(l => l.fields.Titre === titre);
  const colonne = async colId => (await doc.api.colonnes(doc.id, 'Evenements')).find(c => c.id === colId) ?? null;
  const occurrence = jour => cadre.locator(`.cal-evt[data-id="${id}@${iso(jour)}"]`).first();
  const combien = () => cadre.locator('.cal-evt', { hasText: 'Point équipe' }).count();
  const ouvrirRepeter = async () => {
    const plie = cadre.locator('.app-event-card [data-fold="repeat"]');
    await plie.waitFor();
    if ((await plie.getAttribute('aria-expanded')) !== 'true') await plie.click();
  };
  const fermer = async () => { if (await cadre.locator('.app-event-card').count()) await page.keyboard.press('Escape'); };

  await essai('« Répéter › Chaque semaine » la première fois : la colonne Choix « Répétition » naît avec le choix ; les occurrences se montrent ; l\'avis le dit', async () => {
    doc = await creerDocument(labo, { tables: [evenements], tableWidget: 'Evenements' });
    cadre = await ouvrir(labo, doc);
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'visible' });
    await cadre.click('#app-setup-window .pp-modal-primary');
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'hidden' });
    id = (await ligne('Point équipe')).id;
    await cadre.locator('body').press('3');
    await cadre.locator('.cal-evt', { hasText: 'Point équipe' }).first().click();
    await ouvrirRepeter();
    assert.match(await cadre.locator('.app-event-card .app-fold-summary').last().innerText(), /Ne se répète pas/);
    await cadre.locator('.app-event-card [data-repeat="weekly"]').click();
    const avis = cadre.locator('.app-notice', { hasText: 'se répète' });
    await avis.waitFor();
    assert.match(await avis.innerText(), /« Point équipe » se répète : Chaque semaine \(colonne « Répétition » ajoutée à la table Evenements\)/);
    const col = await colonne('Repetition');
    assert.ok(col, 'la colonne existe');
    assert.equal(col.fields.type, 'Choice');
    assert.equal(col.fields.label, 'Répétition');
    assert.deepEqual(JSON.parse(col.fields.widgetOptions).choices, ['Chaque jour', 'Jours ouvrés', 'Chaque semaine', 'Toutes les 2 semaines', 'Chaque mois', 'Chaque année']);
    assert.equal((await ligne('Point équipe')).fields.Repetition, 'Chaque semaine');
    assert.equal((await doc.api.table(doc.id, 'Evenements')).length, 2, 'aucune ligne créée par occurrence');
    await occurrence(minuit + 7 * JOUR).waitFor();
    assert.ok((await combien()) >= 3, `au moins trois dans le mois (${await combien()})`);
    await shot('mois');
  });

  await essai('une occurrence ouvre la fiche de la série à son jour ; « Jusqu\'au » crée la colonne Date « Fin de la répétition » et coupe la série', async () => {
    await fermer();
    await occurrence(minuit + 7 * JOUR).click();
    await ouvrirRepeter();
    const fiche = cadre.locator('.app-event-card');
    assert.match(await fiche.locator('.app-repeat-series').innerText(), /Vaut pour toute la série, qui commence le/);
    assert.equal(await fiche.locator('[data-repeat="weekly"]').getAttribute('aria-pressed'), 'true');
    await fiche.locator('.app-repeat-until input[type="date"]').fill(iso(minuit + 7 * JOUR));
    await fiche.locator('[data-repeat="until"]').click();
    await cadre.locator('.app-notice', { hasText: 'se répète jusqu\'au' }).waitFor();
    const col = await colonne('Fin_de_la_repetition');
    assert.ok(col, 'la colonne existe');
    assert.equal(col.fields.type, 'Date');
    assert.equal(col.fields.label, 'Fin de la répétition');
    assert.equal((await ligne('Point équipe')).fields.Fin_de_la_repetition, minuit + 7 * JOUR);
    assert.ok(await attendre(async () => (await occurrence(minuit + 14 * JOUR).count()) === 0), 'plus rien après la fin');
    assert.equal(await occurrence(minuit + 7 * JOUR).count(), 1, 'le dernier jour compte');
  });

  await essai('Annuler deux fois : la fin puis la répétition partent, et leurs colonnes nées du geste avec elles ; Rétablir remet la répétition', async () => {
    await cadre.click('#app-undo');
    assert.ok(await attendre(async () => !(await colonne('Fin_de_la_repetition'))), 'la colonne de fin est retirée');
    // Le calendrier relu (la série de nouveau sans fin) dit que le premier retour est fini : le second ne tombe pas sur un bouton occupé.
    assert.ok(await attendre(async () => (await occurrence(minuit + 14 * JOUR).count()) === 1), 'de nouveau sans fin');
    await cadre.click('#app-undo');
    assert.ok(await attendre(async () => !(await colonne('Repetition'))), 'la colonne Répétition est retirée');
    assert.ok(await attendre(async () => (await combien()) === 1), 'une seule fois');
    await cadre.click('#app-redo');
    assert.ok(await attendre(async () => (await ligne('Point équipe'))?.fields.Repetition === 'Chaque semaine'));
    assert.ok(await attendre(async () => (await occurrence(minuit + 14 * JOUR).count()) === 1), 'de nouveau sans fin');
  });

  await essai('glisser une occurrence au lendemain : toute la série se décale d\'un jour (Début et Fin de la ligne) ; Annuler la remet', async () => {
    const avant = (await ligne('Point équipe')).fields;
    await occurrence(minuit + 7 * JOUR).dragTo(cadre.locator(`.cal-fond[data-jour="${iso(minuit + 8 * JOUR)}"]`));
    const apres = await attendre(async () => { const l = await ligne('Point équipe'); return l.fields.Debut !== avant.Debut ? l.fields : null; });
    assert.ok(apres, 'écrit dans Grist');
    assert.deepEqual([apres.Debut, apres.Fin], [avant.Debut + JOUR, avant.Fin + JOUR]);
    await occurrence(minuit + 8 * JOUR).waitFor();
    await cadre.click('#app-undo');
    assert.ok(await attendre(async () => (await ligne('Point équipe')).fields.Debut === avant.Debut), 'Annuler remet la série');
  });

  await essai('Suppr sur une occurrence met toute la série à la corbeille ; l\'avis le dit ; Annuler la remet', async () => {
    await page.waitForTimeout(400);
    await occurrence(minuit + 7 * JOUR).focus();
    await page.keyboard.press('Delete');
    await cadre.locator('.app-notice', { hasText: 'mis à la corbeille' }).waitFor();
    assert.ok(await attendre(async () => Boolean((await ligne('Point équipe'))?.fields.Supprime_le)), 'la ligne de la série est à la corbeille');
    assert.ok(await attendre(async () => (await combien()) === 0), 'plus aucune occurrence');
    await cadre.click('#app-undo');
    assert.ok(await attendre(async () => (await combien()) >= 3), 'la série revient');
  });

  await essai('dans une table Calendrier_ : Grist garde l\'identifiant anglais donné sous le libellé français', async () => {
    const modele = await import('../../app/repeat/repeat-model.js');
    await doc.api.actions(doc.id, [['AddTable', 'Calendrier_Events', [{ id: 'Title', type: 'Text' }]]]);
    const plan = modele.repeatColumnsPlan('Calendrier_Events', 'fr');
    await doc.api.actions(doc.id, [modele.addRuleColumnAction('Calendrier_Events', plan.rule, 'fr'), modele.addUntilColumnAction('Calendrier_Events', plan.until)]);
    const cols = await doc.api.colonnes(doc.id, 'Calendrier_Events');
    const de = colId => cols.find(c => c.id === colId)?.fields;
    assert.equal(de('Repeat')?.label, 'Répétition', JSON.stringify(cols.map(c => [c.id, c.fields.label])));
    assert.equal(de('RepeatUntil')?.label, 'Fin de la répétition');
  });

  await essai('dans le panneau de 700 × 400 : la fiche d\'une occurrence et sa partie « Répéter » ouverte tiennent dans le cadre', async () => {
    await fermer();
    await page.setViewportSize({ width: 700, height: 400 });
    const item = cadre.locator('.cal-evt, .cal-bloc, .cal-carte, .cal-agenda-ligne', { hasText: 'Point équipe' }).nth(1);
    await item.waitFor();
    await item.click();
    await ouvrirRepeter();
    await page.waitForTimeout(300);
    // Mesuré dans le cadre du widget (boundingBox de Playwright compte depuis la page de Grist).
    const mesure = () => cadre.locator('.app-event-card').evaluate(e => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, w: innerWidth, h: innerHeight }; });
    const m = await mesure();
    assert.ok(m.top >= 0 && m.left >= 0 && m.right <= m.w + 1 && m.bottom <= m.h + 1, JSON.stringify(m));
    await shot('fiche-700');
    assert.equal(await cadre.locator('.app-event-card [data-fold="tag:Repetition"]').count(), 0, 'pas de Tag « Répétition » en double (vu dans la capture)');
    const corps = cadre.locator('.app-event-card [data-repeat="yearly"]');
    await corps.scrollIntoViewIfNeeded();
    assert.ok(await corps.isVisible(), 'le contenu de la fiche défile jusqu\'aux pastilles');
    assert.deepEqual(await mesure(), m, 'la fiche ne bouge plus');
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
