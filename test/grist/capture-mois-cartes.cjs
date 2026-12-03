// Capture du mode « Événements » au Mois et à l'Année (correctif 0008 du kit) dans un VRAI Grist (labo.cjs), avec une copie de travail du kit corrigé :
// `CAL_KIT=/chemin/du/kit-corrige node test/grist/capture-mois-cartes.cjs` (CAL_CAPTURES : dossier de sortie ; CAL_LARGEUR, CAL_HAUTEUR : la page).
const path = require('node:path');
const { demarrer, creerDocument, ouvrir } = require('./labo.cjs');

const sortie = process.env.CAL_CAPTURES || path.join(__dirname, 'captures');
const auj = new Date();
const jourDuMois = (j, h) => Date.UTC(auj.getFullYear(), auj.getMonth(), j, h) / 1000;
const autreMois = (m, j, h) => Date.UTC(auj.getFullYear(), m, j, h) / 1000;
const lignes = [
  ['Comité de pilotage', jourDuMois(2, 8), 'Réunion', 'Salle Rivoli'], ['Atelier achats', jourDuMois(4, 13), 'Atelier', 'Visio'], ['Revue qualité', jourDuMois(4, 15), 'Réunion', 'Salle 2'],
  ['Formation Grist', jourDuMois(9, 8), 'Formation', 'Salle Rivoli'], ['Point équipe', jourDuMois(11, 9), 'Réunion', null], ['Visite PUI', jourDuMois(16, 12), 'Visite', 'Hôpital Nord'],
  ['Clôture budget', jourDuMois(22, 14), 'Réunion', null], ['Séminaire innovation', jourDuMois(29, 8), 'Atelier', 'Campus'],
  ['Vœux', autreMois(0, 8, 10), 'Réunion', null], ['Salon santé', autreMois(2, 14, 8), 'Visite', 'Paris'], ['Bilan semestre', autreMois(5, 27, 9), 'Réunion', null],
  ['Rentrée', autreMois(8, 2, 8), 'Formation', null], ['Journée PUI', autreMois(9, 15, 8), 'Atelier', 'Lyon'],
];
const evenements = {
  id: 'Evenements',
  colonnes: [{ id: 'Titre', type: 'Text' }, { id: 'Debut', type: 'DateTime:Europe/Paris' }, { id: 'Fin', type: 'DateTime:Europe/Paris' },
    { id: 'Type', type: 'Choice', widgetOptions: { choices: ['Réunion', 'Atelier', 'Formation', 'Visite'] } }, { id: 'Lieu', type: 'Text' }],
  lignes: { Titre: lignes.map(l => l[0]), Debut: lignes.map(l => l[1]), Fin: lignes.map(l => l[1] + 5400), Type: lignes.map(l => l[2]), Lieu: lignes.map(l => l[3]) },
};

(async () => {
  const labo = await demarrer({ largeur: Number(process.env.CAL_LARGEUR || 1100), hauteur: Number(process.env.CAL_HAUTEUR || 700) });
  try {
    const doc = await creerDocument(labo, { tables: [evenements], tableWidget: 'Evenements' });
    const cadre = await ouvrir(labo, doc);
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'visible' });
    await cadre.click('#app-setup-window .pp-modal-primary');
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'hidden' });
    const iframe = labo.page.locator('iframe').first();
    const shot = async nom => { await labo.page.waitForTimeout(400); await iframe.screenshot({ path: path.join(sortie, `mois-cartes-${nom}.png`) }); };
    const vue = async nom => { await cadre.click('#app-views'); await cadre.locator('#app-views-menu [role="menuitem"]', { hasText: nom }).click(); };
    await vue('Mois');
    await shot('mois-grille');
    await cadre.click('#app-views');
    await cadre.click('#app-views-menu [data-id="hours"]');
    await labo.page.keyboard.press('Escape');
    await cadre.locator('.cal-cartes-grille').waitFor();
    await shot('mois');
    await vue('Année');
    await cadre.locator('.cal-cartes-annee').waitFor();
    await shot('annee');
    process.stdout.write(`captures dans ${sortie}\n`);
  } catch (erreur) {
    process.stdout.write(`ÉCHEC ${String(erreur.message).split('\n').slice(0, 6).join(' | ')}\n`);
  } finally {
    await labo.navigateur?.close?.();
    process.exit(0);
  }
})();
