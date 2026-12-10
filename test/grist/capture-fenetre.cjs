// Capture de la fenêtre « Colonnes et attributs » dans un VRAI Grist (labo.cjs), le cadre du widget seul. `node test/grist/capture-fenetre.cjs` (CAL_CAPTURES : dossier de sortie).
const path = require('node:path');
const { demarrer, creerDocument, ouvrir, passerDemarrage, menuAgenda } = require('./labo.cjs');

const sortie = process.env.CAL_CAPTURES || path.join(__dirname, 'captures');
const JOUR = 86400;
const minuit = Math.floor(Date.now() / 1000 / JOUR) * JOUR;
const evenements = {
  id: 'Evenements',
  colonnes: [
    { id: 'Titre', type: 'Text' }, { id: 'Debut', type: 'DateTime:Europe/Paris' }, { id: 'Fin', type: 'DateTime:Europe/Paris' },
    { id: 'Type', type: 'Choice', widgetOptions: { choices: ['Réunion', 'Formation'] } }, { id: 'Theme', type: 'ChoiceList', widgetOptions: { choices: ['Achats', 'Soins', 'Qualité'] } },
    { id: 'Budget', type: 'Numeric' }, { id: 'Lien', type: 'Text' },
  ],
  lignes: { Titre: ['Comité qualité'], Debut: [minuit + JOUR + 9 * 3600], Fin: [minuit + JOUR + 10 * 3600], Type: ['Réunion'], Theme: [['L', 'Qualité', 'Soins']], Budget: [1200], Lien: [null] },
};

(async () => {
  const labo = await demarrer({ largeur: Number(process.env.CAL_LARGEUR || 1100), hauteur: Number(process.env.CAL_HAUTEUR || 700) });
  try {
    const doc = await creerDocument(labo, { tables: [evenements], tableWidget: 'Evenements' });
    const cadre = await ouvrir(labo, doc);
    await passerDemarrage(cadre);
    await (await menuAgenda(cadre, 'columns')).click();
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'visible' });
    const iframe = labo.page.locator('iframe').first();
    const shot = async nom => { await labo.page.waitForTimeout(300); await iframe.screenshot({ path: path.join(sortie, `fenetre-${nom}.png`) }); };
    await shot('ouverture');
    await cadre.click('[data-card="col:Theme"]');
    await shot('attribut');
    await cadre.locator('.setup-preview').scrollIntoViewIfNeeded();
    await shot('apercu');
    await cadre.click('[data-card="new"]');
    await cadre.locator('.setup-tab[data-tab="use"]').click();
    await shot('nouvel-attribut');
    process.stdout.write(`captures dans ${sortie}\n`);
  } finally {
    await labo.arreter?.();
    await labo.navigateur?.close?.();
    process.exit(0);
  }
})();
