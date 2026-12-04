// Emplacements de la fiche (retour d'Antoine du 04/12/2026) dans un VRAI Grist 1.7.19 : dans « Colonnes et attributs », Ville au bandeau à la suite du type, Public en sous-titre,
// l'Image « Affiche » en logo ; gardés dans la vue ; la fiche les montre, le logo lu par l'API de Grist et montré en data: (la politique de la page n'est pas assouplie).
// Lancer Grist (`sh test/grist/lancer-grist.sh`), puis `node test/grist/essai-emplacements.cjs` (la page servie au labo permet ce Grist dans sa politique, CAL_CSP_GRIST,
// comme index.html permet la DINUM et docs.getgrist.com).
process.env.CAL_CSP_GRIST = '1';
const path = require('node:path');
const assert = require('node:assert/strict');
const { demarrer, creerDocument, ouvrir } = require('./labo.cjs');

const sortie = process.env.CAL_CAPTURES || path.join(__dirname, 'captures');
const resultats = [];
async function essai(nom, fn) {
  try { await fn(); resultats.push(true); process.stdout.write(`ok   ${nom}\n`); } catch (e) { resultats.push(false); process.stdout.write(`FAIL ${nom}\n     ${String(e.message || e.stack).split('\n').slice(0, 14).join(' | ').slice(0, 1500)}\n`); }
}

const JOUR = 86400;
const auj = new Date();
const minuit = Date.UTC(auj.getFullYear(), auj.getMonth(), auj.getDate()) / 1000;
const evenements = {
  id: 'Evenements',
  colonnes: [
    { id: 'Titre', type: 'Text' }, { id: 'Debut', type: 'DateTime:Europe/Paris' }, { id: 'Fin', type: 'DateTime:Europe/Paris' },
    { id: 'Type', type: 'Choice', widgetOptions: { choices: ['Réunion', 'Atelier'] } },
    { id: 'Ville', type: 'Choice', widgetOptions: { choices: ['Bordeaux', 'Pessac'] } },
    { id: 'Public', type: 'ChoiceList', widgetOptions: { choices: ['Élèves', 'Parents'] } },
    { id: 'Affiche', type: 'Attachments' },
  ],
  lignes: {
    Titre: ['Forum des métiers', 'Conseil'], Debut: [minuit + 9 * 3600, minuit + JOUR + 14 * 3600], Fin: [minuit + 10 * 3600, minuit + JOUR + 15 * 3600],
    Type: ['Atelier', 'Réunion'], Ville: ['Pessac', null], Public: [['L', 'Élèves', 'Parents'], null], Affiche: [null, null],
  },
};

(async () => {
  const labo = await demarrer({ largeur: 1100, hauteur: 700 });
  const { page } = labo;
  const shot = nom => page.screenshot({ path: path.join(sortie, `grist-emplacements-${nom}.png`) });
  const options = async doc => {
    const r = await doc.api.appeler(`/docs/${doc.id}/tables/_grist_Views_section/records`);
    const custom = r.corps.records.map(x => JSON.parse(x.fields.options || '{}').customView).filter(Boolean).map(c => JSON.parse(c));
    return custom.find(c => c.widgetOptions)?.widgetOptions ?? null;
  };
  let doc;
  let cadre;

  await essai('une affiche en pièce jointe sur « Forum des métiers » (un carré bleu de 24 points, en PNG)', async () => {
    doc = await creerDocument(labo, { tables: [evenements], tableWidget: 'Evenements' });
    // Le PNG est dessiné dans le navigateur de Grist, puis envoyé par l'API des pièces jointes.
    const envoi = await page.evaluate(async id => {
      const toile = Object.assign(document.createElement('canvas'), { width: 24, height: 24 });
      const ctx = toile.getContext('2d');
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(0, 0, 24, 24);
      const blob = await new Promise(r => toile.toBlob(r, 'image/png'));
      const form = new FormData();
      form.append('upload', blob, 'affiche.png');
      const x = await fetch(`/o/docs/api/docs/${id}/attachments`, { method: 'POST', body: form, headers: { 'X-Requested-With': 'XMLHttpRequest' } });
      return { statut: x.status, corps: await x.json() };
    }, doc.id);
    assert.equal(envoi.statut, 200, JSON.stringify(envoi));
    const piece = envoi.corps[0];
    const r = await doc.api.post(`/docs/${doc.id}/apply`, [['UpdateRecord', 'Evenements', 1, { Affiche: ['L', piece] }]]);
    assert.equal(r.statut, 200, JSON.stringify(r));
  });

  await essai('« Dans la fiche » : Ville en en-tête, Public en sous-titre, Affiche en logo ; gardés dans la vue sans « Enregistrer » de Grist', async () => {
    cadre = await ouvrir(labo, doc);
    const fenetre = cadre.locator('#app-setup-window');
    await fenetre.locator('.pp-modal-box').waitFor();
    const placer = async (col, place) => {
      await fenetre.locator(`[data-card="col:${col}"]`).click();
      await fenetre.locator(`.setup-place .setup-chip[data-value="${place}"]`).click();
      assert.equal(await fenetre.locator('.setup-place .setup-chip[aria-pressed="true"]').getAttribute('data-value'), place, col);
    };
    if (!(await fenetre.locator('[data-card="col:Affiche"]').count())) {
      await fenetre.locator('[data-card="new"]').click();
      await fenetre.locator('.setup-tab[data-tab="use"]').click();
      await fenetre.locator('.setup-chip[data-value="Affiche"]').click();
      await fenetre.locator('#setup-use').click();
    }
    await fenetre.locator('[data-card="col:Type"]').click();
    assert.equal(await fenetre.locator('.setup-place .setup-chip[aria-pressed="true"]').getAttribute('data-value'), 'header', 'le type est au bandeau');
    await placer('Ville', 'header');
    await placer('Public', 'subtitle');
    await placer('Affiche', 'logo');
    await shot('reglage');
    await fenetre.locator('.pp-modal-primary').click();
    await fenetre.locator('.pp-modal-box').waitFor({ state: 'hidden' });
    const presentation = (await options(doc))?.cal_presentation;
    assert.deepEqual([presentation?.header, presentation?.subtitle, presentation?.logo], [['Type', 'Ville'], 'Public', 'Affiche'], JSON.stringify(presentation));
  });

  await essai('la fiche : « Atelier · Pessac » au bandeau, « Élèves, Parents » sous le titre, l\'affiche en haut à droite (lue de Grist, en data:) ; ni Ville, ni Public, ni Affiche dans l\'encadré', async () => {
    await cadre.locator('.cal-evt, .cal-bloc', { hasText: 'Forum des métiers' }).first().click();
    const fiche = cadre.locator('.app-bubble[role="dialog"]');
    await fiche.waitFor();
    assert.match(await fiche.locator('.app-bubble-band-text').innerText(), /^Atelier · Pessac · /i);
    assert.equal(await fiche.locator('.app-bubble-subtitle').innerText(), 'Élèves, Parents');
    const logo = fiche.locator('.app-bubble-logo');
    await logo.waitFor({ timeout: 8000 });
    const image = await logo.evaluate(img => ({ src: img.src.slice(0, 22), large: img.naturalWidth, complet: img.complete }));
    assert.deepEqual(image, { src: 'data:image/png;base64,', large: 24, complet: true });
    const [titre, boite] = [await fiche.locator('.app-bubble-title').boundingBox(), await logo.boundingBox()];
    assert.ok(boite.x > titre.x + titre.width - 1 && Math.abs(boite.y - titre.y) < 8, JSON.stringify({ titre, boite }));
    for (const col of ['Ville', 'Public', 'Affiche']) assert.equal(await fiche.locator(`[data-col="${col}"]`).count() - await fiche.locator(`.app-bubble-logo[data-col="${col}"]`).count(), 0, `${col} hors de l'encadré`);
    await shot('fiche');
    await page.keyboard.press('Escape');
  });

  await essai('une ligne sans affiche : pas de logo, et rien ne part vers Grist pour elle', async () => {
    await cadre.locator('.cal-evt, .cal-bloc', { hasText: 'Conseil' }).first().click();
    const fiche = cadre.locator('.app-bubble[role="dialog"]');
    await fiche.waitFor();
    assert.equal(await fiche.locator('.app-bubble-logo').count(), 0);
    assert.equal(await fiche.locator('.app-bubble-subtitle').count(), 0, 'Public vide : pas de sous-titre');
    await page.keyboard.press('Escape');
  });

  await essai('aucune violation de la politique de sécurité, aucune erreur de page', async () => {
    assert.deepEqual(labo.violations, []);
  });

  await labo.fermer();
  const echecs = resultats.filter(r => !r).length;
  process.stdout.write(`\n${resultats.length - echecs}/${resultats.length} essais passés\n`);
  process.exit(echecs ? 1 : 0);
})();
