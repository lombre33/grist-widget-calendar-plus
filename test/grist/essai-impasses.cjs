// Les impasses de l'ouverture levées par l'audit de l'interface du 23/12/2026, dans un VRAI Grist 1.7.19 : sans aucun accès au document, l'app dit pourquoi (avant : un mois vide, sans un
// mot, parce que Grist ne répond jamais à « quelle est la table de la vue ? ») ; une table sans date reçoit sa colonne « Début » au clic, et « Annuler la création » la retire ; l'avis du
// bas ne repose pas la question que le démarrage pose. Lancer Grist (`sh test/grist/lancer-grist.sh`), puis `node test/grist/essai-impasses.cjs`.
const path = require('node:path');
const assert = require('node:assert/strict');
const { demarrer, creerDocument, ouvrir } = require('./labo.cjs');

const sortie = process.env.CAL_CAPTURES || path.join(__dirname, 'captures');
const resultats = [];
async function essai(nom, fn) {
  try { await fn(); resultats.push(true); process.stdout.write(`ok   ${nom}\n`); } catch (e) { resultats.push(false); process.stdout.write(`FAIL ${nom}\n     ${String(e.message || e.stack).split('\n').slice(0, 6).join('\n     ')}\n`); }
}
const auj = new Date();
const minuit = Date.UTC(auj.getFullYear(), auj.getMonth(), auj.getDate()) / 1000;
const evenements = { id: 'Evenements', colonnes: [{ id: 'Titre', type: 'Text' }, { id: 'Debut', type: 'DateTime:Europe/Paris' }], lignes: { Titre: ['Atelier'], Debut: [minuit + 9 * 3600] } };
const contacts = { id: 'Contacts', colonnes: [{ id: 'Nom', type: 'Text' }, { id: 'Courriel', type: 'Text' }], lignes: { Nom: ['Ada', 'Grace'], Courriel: ['ada@exemple.test', ''] } };

(async () => {
  const labo = await demarrer({ largeur: 1100, hauteur: 760 });
  const { page } = labo;
  const shot = nom => page.screenshot({ path: path.join(sortie, `grist-impasses-${nom}.png`) });

  for (const acces of ['none', 'read table']) {
    await essai(`accès du widget « ${acces} » : l'avis dit où donner l'accès complet, « + » grisé dit la même raison`, async () => {
      const doc = await creerDocument(labo, { tables: [evenements], tableWidget: 'Evenements', acces });
      const cadre = await ouvrir(labo, doc);
      const avis = cadre.locator('.app-notice', { hasText: 'accès complet au document' });
      await avis.waitFor({ timeout: 15000 });
      assert.match(await cadre.locator('#app-create').getAttribute('title'), /accès complet au document/);
      assert.equal(await cadre.locator('#app-start-window .pp-modal-box').isVisible(), false, 'le démarrage ne s\'ouvre pas : il ne pourrait rien lire');
      await shot(`acces-${acces.replace(' ', '-')}`);
    });
  }

  await essai('l\'accès donné ensuite dans Grist : le widget se recharge et démarre', async () => {
    const doc = await creerDocument(labo, { tables: [evenements], tableWidget: 'Evenements', acces: 'none' });
    await ouvrir(labo, doc);
    const [vue] = (await doc.api.table(doc.id, '_grist_Views_section')).filter(s => /customView/.test(String(s.fields.options || '')));
    const options = JSON.parse(vue.fields.options);
    const custom = typeof options.customView === 'string' ? JSON.parse(options.customView) : options.customView;
    const next = { ...options, customView: typeof options.customView === 'string' ? JSON.stringify({ ...custom, access: 'full' }) : { ...custom, access: 'full' } };
    await doc.api.actions(doc.id, [['UpdateRecord', '_grist_Views_section', vue.id, { options: JSON.stringify(next) }]]);
    // Sans recharger la page : Grist refait lui-même le cadre du widget quand son accès change.
    let cadre = null;
    for (let i = 0; i < 80 && !cadre; i++) {
      for (const f of page.frames()) if (await f.locator('#app-start-window .pp-modal-box').isVisible().catch(() => false)) cadre = f;
      if (!cadre) await page.waitForTimeout(250);
    }
    assert.ok(cadre, 'le démarrage vient une fois l\'accès donné');
    assert.equal(await cadre.locator('.app-notice').isVisible(), false, 'l\'avis ne repose pas la question de la fenêtre');
    await page.keyboard.press('Escape');
    await cadre.locator('#app-start-window .app-win-x').click().catch(() => {});
    await cadre.locator('.app-notice', { hasText: 'Choisissez' }).waitFor({ timeout: 5000 });
  });

  await essai('une table sans date : « Y ajouter une colonne « Début » » la crée dans Grist, vide ; « Annuler la création » la retire ; recréée, le calendrier s\'affiche, ses lignes dans « Sans date »', async () => {
    const doc = await creerDocument(labo, { tables: [contacts], tableWidget: 'Contacts' });
    const cadre = await ouvrir(labo, doc);
    const win = cadre.locator('#app-start-window');
    await win.locator('.pp-modal-box').waitFor();
    const colonnes = async () => (await doc.api.table(doc.id, '_grist_Tables_column')).filter(c => c.fields.colId === 'Debut').map(c => [c.fields.label, c.fields.type.split(':')[0], c.fields.isFormula]);
    await win.locator('.start-table[data-table="Contacts"]').click({ force: true });
    await shot('table-sans-date');
    await win.locator('#start-add-start').click();
    await win.locator('#start-col-start').waitFor();
    assert.equal(await win.locator('#start-col-start').inputValue(), 'Debut');
    assert.deepEqual(await colonnes(), [['Début', 'DateTime', false]]);
    await shot('colonne-ajoutee');
    await win.locator('#start-new-undo').click();
    await win.locator('.start-note', { hasText: 'retirée de la table' }).waitFor();
    assert.deepEqual(await colonnes(), []);
    await win.locator('.start-table[data-table="Contacts"]').click({ force: true });
    await win.locator('#start-add-start').click();
    await win.locator('#start-col-start').waitFor();
    await win.locator('#start-ok').click();
    await win.locator('.pp-modal-box').waitFor({ state: 'hidden', timeout: 15000 });
    await cadre.locator('#app-undated').waitFor({ timeout: 10000 });
    assert.match(await cadre.locator('#app-undated').innerText(), /2/, 'les deux lignes attendent une date');
    await shot('sans-date');
  });

  await labo.fermer();
  const rates = resultats.filter(ok => !ok).length;
  process.stdout.write(`${resultats.length - rates}/${resultats.length}\n`);
  process.exit(rates ? 1 : 0);
})();
