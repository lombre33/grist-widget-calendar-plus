// Les tâches de Tuesday dans Calendrier+ (demande d'Antoine du 10/12/2026) dans un VRAI Grist 1.7.19 (labo.cjs) : une table de tâches de Tuesday (`Tuesday_Projects` + la table des
// tâches, comme Tuesday les écrit) se superpose par son nom de projet, ses tâches se voient dans le Gantt, se glissent (Début et Échéance écrits dans la table de Tuesday), se
// décalent au clavier, se reportent depuis la fiche, Annuler les rend ; une tâche créée dans Tuesday apparaît toute seule ; une table sans projet reste en lecture seule.
// Lancer Grist (`sh test/grist/lancer-grist.sh`), puis `node test/grist/essai-tuesday.cjs` (`CAL_EGAL=1` : le kit de ce dépôt tel quel).
const path = require('node:path');
const assert = require('node:assert/strict');
const { demarrer, creerDocument, ouvrir, menuDesTables } = require('./labo.cjs');

const sortie = process.env.CAL_CAPTURES || path.join(__dirname, 'captures');
const resultats = [];
async function essai(nom, fn) {
  try { await fn(); resultats.push(true); process.stdout.write(`ok   ${nom}\n`); } catch (e) { resultats.push(false); process.stdout.write(`FAIL ${nom}\n     ${String(e.message || e.stack).split('\n').slice(0, 6).join('\n     ')}\n`); }
}

const JOUR = 86400;
const auj = new Date();
// Le 10 du mois courant (le Gantt montre le mois : les tâches y sont, quel que soit le jour d'aujourd'hui).
const dix = Date.UTC(auj.getFullYear(), auj.getMonth(), 10) / 1000;
const iso = s => new Date(s * 1000).toISOString().slice(0, 10);

const rdv = { id: 'Rdv', colonnes: [{ id: 'Titre', type: 'Text' }, { id: 'Debut', type: 'Date' }], lignes: { Titre: ['Atelier'], Debut: [dix + 14 * JOUR] } };
// Les tâches comme Tuesday les range (modele-depart.js) : Titre, Statut (choix colorés), Responsable, Début, Échéance.
const taches = {
  id: 'Taches',
  colonnes: [
    { id: 'Titre', type: 'Text' }, { id: 'Statut', type: 'Choice', widgetOptions: { choices: ['À faire', 'En cours'], choiceOptions: { 'En cours': { fillColor: '#CFE0FD', textColor: '#16367E' } } } },
    { id: 'Responsable', type: 'Text' }, { id: 'Debut', type: 'Date' }, { id: 'Echeance', type: 'Date' },
  ],
  lignes: { Titre: ['Maquette', 'Livraison'], Statut: ['En cours', 'À faire'], Responsable: ['Équipe A', ''], Debut: [dix, null], Echeance: [dix + 2 * JOUR, dix + 5 * JOUR] },
};
// La table de Tuesday qui garde ses projets : la table des tâches et la colonne de chaque rôle.
const projets = {
  id: 'Tuesday_Projects',
  colonnes: ['Name', 'Source', 'ColTitle', 'ColStatus', 'ColAssignee', 'ColStart', 'ColDue', 'ColGroup', 'ColDescription'].map(id => ({ id, type: 'Text' })),
  lignes: { Name: ['Site web'], Source: ['Taches'], ColTitle: ['Titre'], ColStatus: ['Statut'], ColAssignee: ['Responsable'], ColStart: ['Debut'], ColDue: ['Echeance'], ColGroup: [''], ColDescription: [''] },
};
// Une table de tâches sans projet de Tuesday : lue par ses noms, en lecture seule.
const autres = { id: 'Autres', colonnes: [{ id: 'Tache', type: 'Text' }, { id: 'Echeance', type: 'Date' }], lignes: { Tache: ['Sans projet'], Echeance: [dix + 3 * JOUR] } };

(async () => {
  const labo = await demarrer({ largeur: 1100, hauteur: 700 });
  const { page } = labo;
  const shot = nom => page.screenshot({ path: path.join(sortie, `grist-tuesday-${nom}.png`) });
  const attendre = async (fn, ms = 12000) => { const fin = Date.now() + ms; let v; while (Date.now() < fin) { v = await fn().catch(() => null); if (v) return v; await page.waitForTimeout(250); } return v; };
  const tache = (doc, id) => doc.api.table(doc.id, 'Taches').then(rows => rows.find(r => r.id === id)?.fields);

  // Le document, la table lue réglée par « Enregistrer », la vue Gantt ; les tâches de Tuesday cochées dans « Depuis une autre table du document… ».
  async function ouvrirGantt({ superposer = ['Taches'], tables = [rdv, taches, projets, autres] } = {}) {
    const doc = await creerDocument(labo, { tables, tableWidget: 'Rdv' });
    const cadre = await ouvrir(labo, doc);
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'visible' });
    await cadre.click('#app-setup-window .pp-modal-primary');
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'hidden' });
    await cadre.click('#app-views');
    await cadre.locator('#app-views-menu [role="menuitem"]', { hasText: 'Gantt' }).click();
    await cadre.locator('.cal-gantt').waitFor();
    // Le menu reste ouvert après chaque case : toutes les tables se cochent d'une ouverture.
    const menu = await menuDesTables(cadre);
    for (const table of superposer) await menu.locator(`[data-id="overlay-${table}"]`).click();
    // L'avis dit le projet, pas la table.
    if (superposer.includes('Taches')) await cadre.locator('.app-notice', { hasText: 'Tâches de « Site web » ajoutées au calendrier' }).waitFor();
    await page.keyboard.press('Escape');
    return { doc, cadre };
  }

  await essai('le menu « Depuis une autre table » nomme les tâches de Tuesday par leur projet ; Tuesday_Projects n\'y est pas ; une table sans projet est proposée comme avant', async () => {
    const doc = await creerDocument(labo, { tables: [rdv, taches, projets, autres], tableWidget: 'Rdv' });
    const cadre = await ouvrir(labo, doc);
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'visible' });
    await cadre.click('#app-setup-window .pp-modal-primary');
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'hidden' });
    const menu = await menuDesTables(cadre);
    await menu.locator('[data-id="overlay-Taches"]').waitFor();
    assert.match(await menu.locator('[data-id="overlay-Taches"]').innerText(), /Site web/);
    assert.match(await menu.locator('[data-id="overlay-Taches"]').innerText(), /Tâches de Tuesday : leurs dates se changent ici/);
    assert.equal(await menu.locator('[data-id="overlay-Tuesday_Projects"]').count(), 0, 'le registre de Tuesday n\'est pas une table d\'événements');
    assert.equal(await menu.locator('[data-id="overlay-Autres"]').getAttribute('aria-disabled'), null, 'une table sans projet reste proposée');
    await shot('menu');
  });

  await essai('Gantt : les tâches de Tuesday s\'y voient sous le nom du projet, début → échéance, à la couleur de leur statut ; glisser la barre écrit Début et Échéance dans la table de Tuesday ; Annuler les rend', async () => {
    const { doc, cadre } = await ouvrirGantt();
    const barre = cadre.locator('.cal-gantt-barre', { hasText: 'Maquette' });
    await barre.waitFor();
    assert.equal(await barre.evaluate(el => el.classList.contains('cal-grise')), false, 'une tâche de Tuesday se déplace : elle n\'est pas grisée');
    await cadre.locator('.cal-gantt-barre', { hasText: 'Livraison' }).waitFor();
    await shot('gantt');
    const cible = cadre.locator('.cal-gantt-ligne', { hasText: 'Maquette' }).locator(`.cal-gantt-case[data-jour="${iso(dix + 3 * JOUR)}"]`);
    await barre.dragTo(cible, { sourcePosition: { x: 4, y: 6 } });
    const fait = await attendre(async () => { const f = await tache(doc, 1); return f.Debut !== dix ? f : null; });
    assert.deepEqual([fait.Debut, fait.Echeance], [dix + 3 * JOUR, dix + 5 * JOUR], 'Début et Échéance du même écart');
    assert.deepEqual([fait.Titre, fait.Statut, fait.Responsable], ['Maquette', 'En cours', 'Équipe A'], 'rien d\'autre n\'est écrit');
    await cadre.locator('.app-notice', { hasText: /« Maquette » déplacé au/ }).waitFor();
    await cadre.click('#app-undo');
    const avant = await attendre(async () => { const f = await tache(doc, 1); return f.Debut === dix ? f : null; });
    assert.deepEqual([avant.Debut, avant.Echeance], [dix, dix + 2 * JOUR]);
    await cadre.click('#app-redo');
    await attendre(async () => (await tache(doc, 1)).Debut === dix + 3 * JOUR);
  });

  await essai('Gantt : une tâche qui n\'a qu\'une échéance se déplace seule (aucun début inventé) ; Alt + → la décale d\'un jour', async () => {
    const { doc, cadre } = await ouvrirGantt();
    const barre = cadre.locator('.cal-gantt-barre', { hasText: 'Livraison' });
    await barre.waitFor();
    await barre.focus();
    await barre.press('Alt+ArrowRight');
    const fait = await attendre(async () => { const f = await tache(doc, 2); return f.Echeance !== dix + 5 * JOUR ? f : null; });
    assert.deepEqual([fait.Debut, fait.Echeance], [null, dix + 6 * JOUR], 'seule l\'échéance a bougé, le début reste vide');
    await cadre.click('#app-undo');
    await attendre(async () => (await tache(doc, 2)).Echeance === dix + 5 * JOUR);
  });

  await essai('fiche : le projet, ses heures grisées avec leur raison ; « Reporter » (+1 semaine) écrit les dates ; une table sans projet : tout grisé, rien ne s\'écrit', async () => {
    const { doc, cadre } = await ouvrirGantt({ superposer: ['Taches', 'Autres'] });
    await cadre.locator('.cal-gantt-barre', { hasText: 'Maquette' }).click();
    const fiche = cadre.locator('.app-bubble[role="dialog"]');
    await fiche.waitFor();
    assert.match(await fiche.innerText(), /site web/i, 'le nom du projet, pas la table');
    assert.doesNotMatch(await fiche.innerText(), /taches/i);
    // Ses heures sont grisées, la raison s'affiche au clic.
    await fiche.locator('.app-bubble-when input').first().click({ force: true });
    assert.match(await fiche.locator('.app-bubble-reason').innerText(), /n'a que des jours/);
    await fiche.locator('[data-fold="postpone"]').click();
    await fiche.locator('[data-postpone="week"]').click();
    const fait = await attendre(async () => { const f = await tache(doc, 1); return f.Debut !== dix ? f : null; });
    assert.deepEqual([fait.Debut, fait.Echeance], [dix + 7 * JOUR, dix + 9 * JOUR]);
    await cadre.locator('.app-notice', { hasText: /« Maquette » déplacé au/ }).waitFor();
    await cadre.click('#app-undo');
    await attendre(async () => (await tache(doc, 1)).Debut === dix);
    await page.keyboard.press('Escape');
    // Une table sans projet de Tuesday : grisée, la fiche refuse « Reporter ».
    const sans = cadre.locator('.cal-gantt-barre', { hasText: 'Sans projet' });
    await sans.waitFor();
    assert.equal(await sans.evaluate(el => el.classList.contains('cal-grise')), true);
    await sans.click();
    await fiche.waitFor();
    await fiche.locator('[data-fold="postpone"]').click();
    await fiche.locator('[data-postpone="week"]').click({ force: true });
    await page.waitForTimeout(600);
    assert.deepEqual((await doc.api.table(doc.id, 'Autres')).map(r => r.fields.Echeance), [dix + 3 * JOUR], 'rien ne s\'écrit dans une table sans projet');
  });

  await essai('une tâche créée dans Tuesday apparaît dans le Gantt toute seule (relecture à intervalle) ; une tâche supprimée disparaît', async () => {
    const { doc, cadre } = await ouvrirGantt();
    await cadre.locator('.cal-gantt-barre', { hasText: 'Maquette' }).waitFor();
    await doc.api.actions(doc.id, [['AddRecord', 'Taches', null, { Titre: 'Nouvelle tâche', Statut: 'À faire', Debut: dix + 6 * JOUR, Echeance: dix + 8 * JOUR }]]);
    await cadre.locator('.cal-gantt-barre', { hasText: 'Nouvelle tâche' }).waitFor({ timeout: 40000 });
    await doc.api.actions(doc.id, [['RemoveRecord', 'Taches', 3]]);
    await cadre.locator('.cal-gantt-barre', { hasText: 'Nouvelle tâche' }).waitFor({ state: 'detached', timeout: 40000 });
  });

  await essai('une correspondance que les noms ne reconnaissent pas : seule celle de Tuesday lit la table (Quoi, Lancement, Livrable)', async () => {
    const chantier = { id: 'Chantier', colonnes: [{ id: 'Quoi', type: 'Text' }, { id: 'Livrable', type: 'Date' }, { id: 'Lancement', type: 'Date' }], lignes: { Quoi: ['Gros œuvre'], Livrable: [dix + 4 * JOUR], Lancement: [dix + 1 * JOUR] } };
    const registre = { ...projets, lignes: { Name: ['Site web', 'Chantier'], Source: ['Taches', 'Chantier'], ColTitle: ['Titre', 'Quoi'], ColStatus: ['Statut', ''], ColAssignee: ['Responsable', ''], ColStart: ['Debut', 'Lancement'], ColDue: ['Echeance', 'Livrable'], ColGroup: ['', ''], ColDescription: ['', ''] } };
    const { doc, cadre } = await ouvrirGantt({ superposer: ['Chantier'], tables: [rdv, taches, registre, chantier] });
    const barre = cadre.locator('.cal-gantt-barre', { hasText: 'Gros œuvre' });
    await barre.waitFor();
    await barre.focus();
    await barre.press('Alt+ArrowRight');
    const ligne = await attendre(async () => { const r = (await doc.api.table(doc.id, 'Chantier'))[0].fields; return r.Lancement !== dix + 1 * JOUR ? r : null; });
    assert.deepEqual([ligne.Lancement, ligne.Livrable], [dix + 2 * JOUR, dix + 5 * JOUR]);
  });

  await labo.fermer();
  const echecs = resultats.filter(r => !r).length;
  process.stdout.write(`${resultats.length - echecs} sur ${resultats.length}\n`);
  if (labo.violations.length) process.stdout.write(`violations : ${JSON.stringify(labo.violations).slice(0, 600)}\n`);
  process.exit(echecs || labo.violations.length ? 1 : 0);
})();
