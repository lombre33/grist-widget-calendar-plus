// Le Gantt dans un VRAI Grist (labo.cjs) : le titre en entier à côté d'une barre d'un jour et les poignées à gauche et à droite (demande d'Antoine du 10/12/2026 : « afficher en entier ou
// un peu plus les titres », « toujours avoir des poignées pour agrandir l'événement à gauche et à droite »). Le Gantt est dans le module du kit : sans le correctif 0011 (`CAL_KIT=` : une copie
// de travail du kit qui l'a), le kit monté n'a pas de poignées et l'essai le dit sans échouer. Lancer Grist (`sh test/grist/lancer-grist.sh`), puis
// `CAL_KIT=/chemin/du/kit-corrige node test/grist/essai-gantt.cjs` (CAL_CAPTURES : dossier des captures ; CAL_LARGEUR, CAL_HAUTEUR : la page de Grist).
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
const premier = Date.UTC(auj.getFullYear(), auj.getMonth(), 1) / 1000;
const jour = n => premier + (n - 1) * JOUR;   // le n-ième jour du mois en cours, à minuit UTC (une colonne Date)
const TITRE = 'Atelier de restitution des travaux';
const taches = {
  id: 'Taches',
  colonnes: [{ id: 'Titre', type: 'Text' }, { id: 'Debut', type: 'Date' }, { id: 'Fin', type: 'Date' }],
  lignes: { Titre: [TITRE, 'Rédaction', 'Cadrage'], Debut: [jour(10), jour(14), jour(3)], Fin: [jour(10), jour(20), jour(5)] },
};

(async () => {
  const labo = await demarrer({ largeur: Number(process.env.CAL_LARGEUR) || 1100, hauteur: Number(process.env.CAL_HAUTEUR) || 700 });
  const { page } = labo;
  const erreurs = [];
  page.on('pageerror', e => erreurs.push(e.message));
  const shot = nom => page.screenshot({ path: path.join(sortie, `grist-${nom}.png`) });
  const doc = await creerDocument(labo, { tables: [taches], tableWidget: 'Taches' });
  const cadre = await ouvrir(labo, doc);
  await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'visible' });
  await cadre.click('#app-setup-window .pp-modal-primary');
  await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'hidden' });
  await cadre.click('#app-views');
  await cadre.locator('#app-views-menu [role="menuitem"]', { hasText: 'Gantt' }).click();
  await cadre.locator('.cal-gantt-barre', { hasText: 'Rédaction' }).waitFor();

  const ligne = async id => (await doc.api.table(doc.id, 'Taches')).find(r => r.id === id).fields;
  const attendre = async (id, forme) => {
    let champs;
    for (let i = 0; i < 40; i++) { champs = await ligne(id); if (forme(champs)) return champs; await page.waitForTimeout(250); }
    return champs;
  };
  const barre = id => cadre.locator(`.cal-gantt-barre[data-id="${id}"]`);
  // Grist redonne ses lignes au widget après chaque écriture (le Gantt se redessine) : on attend que la barre ait pris ses colonnes avant le geste suivant, sinon il tomberait sur le redessin.
  const attendreBarre = async (id, premierJour, dernierJour) => {
    const col = premierJour, span = dernierJour - premierJour + 1;
    await cadre.locator(`.cal-gantt-barre[data-id="${id}"]`).evaluate((e, [c, n]) => new Promise((ok, ko) => {
      const debut = Date.now();
      const guet = () => (Number(e.isConnected ? e.style.getPropertyValue('--cal-col') : 0) === c && Number(e.style.getPropertyValue('--cal-span')) === n ? ok() : Date.now() - debut > 6000 ? ko(new Error(`la barre ${e.dataset.id} n'a pas pris ses colonnes`)) : setTimeout(guet, 100));
      guet();
    }), [col, span]).catch(() => {});
    // La barre a pu être remplacée par un redessin : on relit celle de la page.
    const colonnes = await barre(id).evaluate(e => ({ col: Number(e.style.getPropertyValue('--cal-col')), span: Number(e.style.getPropertyValue('--cal-span')) }));
    assert.deepEqual(colonnes, { col, span }, `la barre ${id} couvre les jours ${premierJour} à ${dernierJour}`);
  };
  const avecPoignees = await cadre.locator('.cal-gantt-poignee').count() > 0;
  const centre = async (id, numero) => { const c = await cadre.locator(`.cal-gantt-ligne[data-id="${id}"] .cal-gantt-case[data-jour$="-${String(numero).padStart(2, '0')}"]`).boundingBox(); return { x: c.x + c.width / 2, y: c.y + c.height / 2 }; };
  const tirer = async (id, bord, numero) => {
    const p = await barre(id).locator(`.cal-gantt-poignee-${bord}`).boundingBox();
    const cible = await centre(id, numero);
    await page.mouse.move(p.x + p.width / 2, p.y + p.height / 2);
    await page.mouse.down();
    await page.mouse.move(cible.x, cible.y, { steps: 6 });
    await page.mouse.up();
  };

  await essai('Gantt : le titre d\'une barre d\'un jour se pose en entier à côté d\'elle', async () => {
    if (!avecPoignees) { process.stdout.write('     (kit sans le correctif 0011 : rien à mesurer ; lancer avec CAL_KIT)\n'); return; }
    const etiquette = cadre.locator(`.cal-gantt-ligne[data-id="1"] .cal-gantt-etiquette`);
    await etiquette.waitFor({ state: 'visible' });
    assert.equal(await etiquette.innerText(), TITRE);
    assert.equal(await etiquette.evaluate(e => e.scrollWidth <= e.clientWidth), true, 'le titre n\'est pas coupé');
    await shot('gantt-titre-a-cote');
  });

  await essai('Gantt : tirer la poignée de droite écrit la Fin dans Grist, Annuler la remet', async () => {
    if (!avecPoignees) return;
    await tirer(2, 'fin', 23);
    const champs = await attendre(2, c => c.Fin !== jour(20));
    assert.deepEqual([champs.Debut, champs.Fin], [jour(14), jour(23)], 'la Fin avance de trois jours, le Début ne bouge pas');
    await attendreBarre(2, 14, 23);
    await shot('gantt-poignee-droite');
    await cadre.click('#app-undo');
    const remis = await attendre(2, c => c.Fin === jour(20));
    assert.deepEqual([remis.Debut, remis.Fin], [jour(14), jour(20)]);
    await attendreBarre(2, 14, 20);
  });

  await essai('Gantt : tirer la poignée de gauche écrit le Début dans Grist, Annuler le remet', async () => {
    if (!avecPoignees) return;
    await tirer(2, 'debut', 12);
    const champs = await attendre(2, c => c.Debut !== jour(14));
    assert.deepEqual([champs.Debut, champs.Fin], [jour(12), jour(20)], 'le Début recule de deux jours, la Fin ne bouge pas');
    await attendreBarre(2, 12, 20);
    await cadre.click('#app-undo');
    const remis = await attendre(2, c => c.Debut === jour(14));
    assert.deepEqual([remis.Debut, remis.Fin], [jour(14), jour(20)]);
    await attendreBarre(2, 14, 20);
  });

  await essai('Gantt : un événement d\'un jour s\'allonge par sa poignée de droite ; un bord ne passe pas l\'autre', async () => {
    if (!avecPoignees) return;
    await tirer(1, 'fin', 13);
    const champs = await attendre(1, c => c.Fin !== jour(10));
    assert.deepEqual([champs.Debut, champs.Fin], [jour(10), jour(13)]);
    await attendreBarre(1, 10, 13);
    await tirer(1, 'fin', 2);
    const reduit = await attendre(1, c => c.Fin === jour(10));
    assert.deepEqual([reduit.Debut, reduit.Fin], [jour(10), jour(10)], 'la fin s\'arrête au jour du début : un événement dure un jour au moins');
    await attendreBarre(1, 10, 10);
  });

  await essai('Gantt : Maj + → allonge la fin d\'un jour, Maj + Alt + ← recule le début, dans Grist', async () => {
    if (!avecPoignees) return;
    await barre(3).focus();
    await barre(3).press('Shift+ArrowRight');
    const apres = await attendre(3, c => c.Fin !== jour(5));
    assert.deepEqual([apres.Debut, apres.Fin], [jour(3), jour(6)]);
    await attendreBarre(3, 3, 6);
    await barre(3).press('Shift+Alt+ArrowLeft');
    const debut = await attendre(3, c => c.Debut !== jour(3));
    assert.deepEqual([debut.Debut, debut.Fin], [jour(2), jour(6)]);
    await attendreBarre(3, 2, 6);
  });

  await essai('Gantt : un clic sur le titre posé à côté ouvre la fiche, tirer une poignée ne l\'ouvre pas', async () => {
    if (!avecPoignees) return;
    assert.equal(await cadre.locator('.app-bubble[role="dialog"]').count(), 0, 'aucune fiche ouverte après les gestes');
    await cadre.locator('.cal-gantt-ligne[data-id="1"] .cal-gantt-etiquette').click();
    await cadre.locator('.app-bubble[role="dialog"]').waitFor();
    assert.match(await cadre.locator('.app-bubble[role="dialog"]').innerText(), /Atelier de restitution des travaux/);
  });

  await essai('Gantt : aucune erreur de page, aucune violation de la politique de sécurité', async () => {
    assert.deepEqual(erreurs, []);
    assert.deepEqual(labo.violations, []);
  });

  await labo.fermer();
  const echecs = resultats.filter(r => !r).length;
  process.stdout.write(`\n${resultats.length - echecs} sur ${resultats.length}\n`);
  process.exit(echecs ? 1 : 0);
})();
