// Les réglages de la vue sans le bouton « Enregistrer » de Grist, dans les trois façons d'ajouter Calendrier+ (vérification du 03/12 demandée par le porteur) : par son adresse,
// depuis la galerie de widgets (un `widgetId`, aucune adresse), et deux calendriers sur la même table. Dans GFS : mesuré dans le labo de GFS (son courtier). Lancer Grist avec la galerie :
// `CAL_GALERIE=1 CAL_PORT=8790 sh test/grist/lancer-grist.sh`, puis `CAL_PORT=8790 node test/grist/essai-modes.cjs`.
const assert = require('node:assert/strict');
const { demarrer, creerDocument, ouvrir, GRIST } = require('./labo.cjs');

const resultats = [];
async function essai(nom, fn) {
  try { await fn(); resultats.push(true); process.stdout.write(`ok   ${nom}\n`); } catch (e) { resultats.push(false); process.stdout.write(`FAIL ${nom}\n     ${String(e.message || e.stack).split('\n').slice(0, 10).join(' | ').slice(0, 1200)}\n`); }
}
const JOUR = 86400;
const minuit = Math.floor(Date.now() / 1000 / JOUR) * JOUR;
const evenements = { id: 'Evenements', colonnes: [{ id: 'Titre', type: 'Text' }, { id: 'Debut', type: 'DateTime:Europe/Paris' }, { id: 'Fin', type: 'DateTime:Europe/Paris' }], lignes: { Titre: ['Atelier'], Debut: [minuit + JOUR + 36000], Fin: [minuit + JOUR + 39600] } };

(async () => {
  const labo = await demarrer({ largeur: 1100, hauteur: 900 });
  const { page } = labo;
  const boutonSave = () => page.locator('[class*="small-btn-save"], [class*="test-btn-save"]').count();
  const reglages = async doc => {
    const r = await doc.api.appeler(`/docs/${doc.id}/tables/_grist_Views_section/records`);
    return Object.fromEntries(r.corps.records.filter(x => doc.sections.includes(x.id)).map(x => [x.id, JSON.parse(JSON.parse(x.fields.options || '{}').customView || '{}').widgetOptions ?? null]));
  };
  const cadres = () => page.frames().filter(f => f.url().startsWith(new URL(labo.widget).origin));
  const enregistrerColonnes = async cadre => {
    await cadre.waitForSelector('#app-columns-window .pp-modal-box', { state: 'visible' });
    await cadre.click('#app-columns-window .pp-modal-primary');
    await cadre.waitForSelector('#app-columns-window .pp-modal-box', { state: 'hidden' });
    await page.waitForTimeout(1500);
  };

  await essai('galerie de widgets : la vue n\'a pas d\'adresse ; les colonnes se gardent quand même sans « Enregistrer », et le rechargement les relit', async () => {
    const doc = await creerDocument(labo, { tables: [evenements], galerie: true });
    const cadre = await ouvrir(labo, doc);
    await enregistrerColonnes(cadre);
    const r = await reglages(doc);
    assert.equal(r[doc.sections[0]]?.cal_table, 'Evenements', JSON.stringify(r));
    assert.equal(await boutonSave(), 0, 'pas de bouton « Enregistrer »');
    assert.equal(await cadre.locator('.app-notice', { hasText: 'Enregistrer' }).count(), 0);
    const recharge = await ouvrir(labo, doc);
    await recharge.locator('.cal-evt, .cal-bloc', { hasText: 'Atelier' }).first().waitFor();
  });

  await essai('deux calendriers sur la même table, par leur adresse : chacun garde ses colonnes dans SA vue, sans « Enregistrer »', async () => {
    const doc = await creerDocument(labo, { tables: [evenements], vues: 2 });
    await ouvrir(labo, doc);
    for (let i = 0; i < 50 && cadres().length < 2; i++) await page.waitForTimeout(200);
    const [a, b] = cadres();
    assert.ok(a && b, 'deux cadres');
    await enregistrerColonnes(a);
    let r = await reglages(doc);
    const remplies = Object.values(r).filter(x => x?.cal_table).length;
    assert.equal(remplies, 1, `une seule vue écrite : ${JSON.stringify(r)}`);
    assert.equal(await boutonSave(), 0, 'pas de bouton « Enregistrer »');
    assert.equal(await a.locator('.app-notice', { hasText: 'Enregistrer' }).count(), 0, 'pas d\'avis « Enregistrer »');
    await enregistrerColonnes(b);
    r = await reglages(doc);
    assert.equal(Object.values(r).filter(x => x?.cal_table).length, 2, JSON.stringify(r));
    assert.ok(Object.values(r).every(x => !('cal_probe' in x)), `aucune marque de sonde laissée : ${JSON.stringify(r)}`);
  });

  await labo.fermer();
  const echecs = resultats.filter(x => !x).length;
  process.stdout.write(`\n${resultats.length - echecs}/${resultats.length} essais passés\n`);
  process.exit(echecs ? 1 : 0);
})();
