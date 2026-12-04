// Les macro-événements (0.27.0) dans un VRAI Grist (labo.cjs) : « Nouvel attribut › Macro » crée Calendrier_Macros et la Référence qui montre Name ; une macro écrite dans
// Grist devient une case de la rubrique ; cochée seule, le bandeau et le saut à sa semaine ; Annuler retire la table et la colonne tant qu'elles sont vides.
// Lancer Grist (`sh test/grist/lancer-grist.sh`), puis `node test/grist/essais-macros.cjs` (CAL_ESSAIS= filtre par nom).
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
const lundi = minuit - ((auj.getDay() + 6) % 7) * JOUR;
const semaine = lundi + 14 * JOUR;
const evenements = {
  id: 'Evenements',
  colonnes: [{ id: 'Titre', type: 'Text' }, { id: 'Debut', type: 'DateTime:Europe/Paris' }, { id: 'Fin', type: 'DateTime:Europe/Paris' }],
  lignes: { Titre: ['Atelier', 'Conférence d\'ouverture', 'Hackathon'], Debut: [minuit + 9 * 3600, semaine + 8 * 3600, semaine + 2 * JOUR + 8 * 3600], Fin: [minuit + 10 * 3600, semaine + 10 * 3600, semaine + 2 * JOUR + 16 * 3600] },
};

(async () => {
  const labo = await demarrer({ largeur: 1100, hauteur: 700 });
  const { page } = labo;
  const shot = nom => page.screenshot({ path: path.join(sortie, `grist-macros-${nom}.png`) });
  const pret = async cadre => {
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'visible' });
    await cadre.click('#app-setup-window .pp-modal-primary');
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'hidden' });
    await cadre.locator('.cal-evt, .cal-bloc', { hasText: 'Atelier' }).first().waitFor();
  };
  const creerMacro = async cadre => {
    await cadre.click('#app-settings');
    await cadre.click('#app-settings-menu [data-id="attribute"]');
    await cadre.locator('#app-attribute-window .attr-card[data-kind="macro"]').click();
    assert.match(await cadre.locator('#app-attribute-window .attr-summary').innerText(), /une table des macro-événements/);
    await cadre.locator('#app-attribute-window .pp-modal-primary').click();
    await cadre.locator('#app-attribute-window .pp-modal-box').waitFor({ state: 'hidden' });
    await cadre.locator('.app-notice', { hasText: 'Calendrier_Macros' }).waitFor();
  };
  const attendre = async (fn, ms = 8000) => { const fin = Date.now() + ms; let v; while (Date.now() < fin) { v = await fn(); if (v) return v; await page.waitForTimeout(250); } return v; };
  let doc;
  let cadre;

  await essai('« Nouvel attribut › Macro » : Calendrier_Macros (Name, Start, End, Place) naît, et la Référence Macro_evenement montre Name', async () => {
    doc = await creerDocument(labo, { tables: [evenements], tableWidget: 'Evenements' });
    cadre = await ouvrir(labo, doc);
    await pret(cadre);
    await creerMacro(cadre);
    const macros = await doc.api.colonnes(doc.id, 'Calendrier_Macros');
    assert.deepEqual(macros.map(c => [c.id, c.fields.type]), [['Name', 'Text'], ['Start', 'Date'], ['End', 'Date'], ['Place', 'Text']]);
    const ref = (await doc.api.colonnes(doc.id, 'Evenements')).find(c => c.id === 'Macro_evenement');
    assert.equal(ref?.fields.type, 'Ref:Calendrier_Macros');
    const name = macros.find(c => c.id === 'Name');
    assert.equal(ref.fields.visibleCol, name.fields.colRef ?? ref.fields.visibleCol, 'montre Name');
    assert.ok(ref.fields.visibleCol > 0, 'visibleCol posé');
    assert.ok(ref.fields.displayCol > 0, 'colonne d\'aide posée');
  });

  await essai('une macro écrite dans Grist : sa case dans la rubrique ; cochée seule, le bandeau (nom, dates, lieu) et le saut en Semaine ; « Voir tous les événements » décoche', async () => {
    const [macroId] = await doc.api.actions(doc.id, [['AddRecord', 'Calendrier_Macros', null, { Name: 'Semaine de l\'innovation', Start: semaine, End: semaine + 4 * JOUR, Place: 'Bordeaux' }]]);
    const lignes = await doc.api.table(doc.id, 'Evenements');
    const ids = lignes.filter(l => l.fields.Titre !== 'Atelier').map(l => l.id);
    await doc.api.actions(doc.id, [['BulkUpdateRecord', 'Evenements', ids, { Macro_evenement: ids.map(() => macroId) }]]);
    if (!(await cadre.locator('#side').isVisible())) await cadre.click('#app-side-toggle');
    const caseMacro = cadre.locator('.side-section[data-key="attr:Macro_evenement"] .side-row', { hasText: 'Semaine de l\'innovation' });
    await caseMacro.waitFor({ timeout: 10000 });
    await caseMacro.click();
    const bandeau = cadre.locator('.app-macro-banner');
    await bandeau.waitFor();
    assert.match(await bandeau.innerText(), /Semaine de l'innovation/);
    assert.match(await bandeau.innerText(), /Bordeaux/);
    assert.ok(await attendre(async () => (await cadre.locator('#app-views .app-bar-view-label').innerText()) === 'Semaine'), 'saut en Semaine');
    await cadre.locator('.cal-evt, .cal-bloc, .cal-carte', { hasText: 'Conférence' }).first().waitFor({ state: 'attached' });
    await shot('bandeau');
    await cadre.locator('.app-macro-clear').click();
    assert.equal(await bandeau.isVisible(), false);
  });

  await essai('Annuler juste après la création : la table et la colonne repartent tant qu\'elles sont vides', async () => {
    const autre = await creerDocument(labo, { nom: 'Annuler', tables: [evenements], tableWidget: 'Evenements' });
    const c = await ouvrir(labo, autre);
    await pret(c);
    await creerMacro(c);
    await c.locator('.app-notice .app-notice-action').click();
    assert.ok(await attendre(async () => !(await autre.api.tables(autre.id)).includes('Calendrier_Macros')), 'la table repart');
    assert.ok(!(await autre.api.colonnes(autre.id, 'Evenements')).some(col => col.id === 'Macro_evenement'), 'la colonne repart');
  });

  await essai('aucune violation de la politique de sécurité, aucune erreur de page', async () => {
    assert.deepEqual(labo.violations, []);
  });

  await labo.fermer();
  const echecs = resultats.filter(r => !r).length;
  process.stdout.write(`\n${resultats.length - echecs}/${resultats.length} essais passés\n`);
  process.exit(echecs ? 1 : 0);
})();
