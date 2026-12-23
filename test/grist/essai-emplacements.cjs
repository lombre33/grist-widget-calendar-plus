// Emplacements de la fiche (retour d'Antoine du 04/12/2026) dans un VRAI Grist 1.7.19 : dans « Colonnes et attributs », Ville au bandeau à la suite du type, Public en sous-titre,
// l'Image « Affiche » en logo ; gardés dans la vue ; la fiche les montre, le logo lu par l'API de Grist et montré en data: (la politique de la page n'est pas assouplie).
// Lancer Grist (`sh test/grist/lancer-grist.sh`), puis `node test/grist/essai-emplacements.cjs` (la page servie au labo permet ce Grist dans sa politique, CAL_CSP_GRIST,
// comme index.html permet la DINUM et docs.getgrist.com).
process.env.CAL_CSP_GRIST = '1';
const path = require('node:path');
const assert = require('node:assert/strict');
const { demarrer, creerDocument, ouvrir, menuAgenda, passerDemarrage } = require('./labo.cjs');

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
    { id: 'Affiche', type: 'Attachments' }, { id: 'Etab', type: 'Ref:Etablissements' },
  ],
  lignes: {
    Titre: ['Forum des métiers', 'Conseil'], Debut: [minuit + 9 * 3600, minuit + JOUR + 14 * 3600], Fin: [minuit + 10 * 3600, minuit + JOUR + 15 * 3600],
    Type: ['Atelier', 'Réunion'], Ville: ['Pessac', null], Public: [['L', 'Élèves', 'Parents'], null], Affiche: [null, null], Etab: [1, 2],
  },
};
// Logos des valeurs (point 6) : les établissements ont leur logo dans leur table (règle d'interopérabilité du 04/12) ; le second n'en a pas.
const etablissements = { id: 'Etablissements', colonnes: [{ id: 'Nom', type: 'Text' }, { id: 'Logo', type: 'Attachments' }], lignes: { Nom: ['Lycée Montaigne', 'Collège Cheverus'], Logo: [null, null] } };

(async () => {
  const labo = await demarrer({ largeur: 1100, hauteur: 700 });
  const { page } = labo;
  const journal = [];
  page.on('console', m => { if (m.type() === 'error') journal.push(m.text().replace(/auth=[^&' ]+/, "auth=…").slice(0, 400)); });
  page.on('pageerror', e => journal.push(String(e).slice(0, 300)));
  const shot = nom => page.screenshot({ path: path.join(sortie, `grist-emplacements-${nom}.png`) });
  const options = async doc => {
    const r = await doc.api.appeler(`/docs/${doc.id}/tables/_grist_Views_section/records`);
    const custom = r.corps.records.map(x => JSON.parse(x.fields.options || '{}').customView).filter(Boolean).map(c => JSON.parse(c));
    return custom.find(c => c.widgetOptions)?.widgetOptions ?? null;
  };
  let doc;
  let cadre;

  // Un PNG de `cote` points dessiné dans le navigateur de Grist, envoyé par l'API des pièces jointes : rend son numéro.
  const envoyer = async (cote, couleur) => {
    const envoi = await page.evaluate(async ([id, cote, couleur]) => {
      const toile = Object.assign(document.createElement('canvas'), { width: cote, height: cote });
      const ctx = toile.getContext('2d');
      ctx.fillStyle = couleur;
      ctx.fillRect(0, 0, cote, cote);
      const blob = await new Promise(r => toile.toBlob(r, 'image/png'));
      const form = new FormData();
      form.append('upload', blob, 'affiche.png');
      const x = await fetch(`/o/docs/api/docs/${id}/attachments`, { method: 'POST', body: form, headers: { 'X-Requested-With': 'XMLHttpRequest' } });
      return { statut: x.status, corps: await x.json() };
    }, [doc.id, cote, couleur]);
    assert.equal(envoi.statut, 200, JSON.stringify(envoi));
    return envoi.corps[0];
  };

  await essai('une affiche en pièce jointe sur « Forum des métiers » (un carré bleu de 24 points, en PNG) ; un logo (16 points, vert) pour le Lycée Montaigne', async () => {
    doc = await creerDocument(labo, { tables: [etablissements, evenements], tableWidget: 'Evenements' });
    const affiche = await envoyer(24, '#1d4ed8');
    const logo = await envoyer(16, '#15803d');
    const r = await doc.api.post(`/docs/${doc.id}/apply`, [['UpdateRecord', 'Evenements', 1, { Affiche: ['L', affiche] }], ['UpdateRecord', 'Etablissements', 1, { Logo: ['L', logo] }]]);
    assert.equal(r.statut, 200, JSON.stringify(r));
  });

  await essai('« Dans la fiche » : Ville en en-tête, Public en sous-titre, Affiche en logo ; gardés dans la vue sans « Enregistrer » de Grist', async () => {
    cadre = await ouvrir(labo, doc);
    await passerDemarrage(cadre);
    await (await menuAgenda(cadre, 'columns')).click();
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
    // Etab : ses valeurs sont les établissements ; leurs logos viennent de la colonne Logo de leur table, par défaut.
    await fenetre.locator('[data-card="col:Etab"]').click();
    assert.equal(await fenetre.locator('.setup-value-logos .setup-chip[aria-pressed="true"]').getAttribute('data-value'), 'Logo');
    const rangee = fenetre.locator('.setup-li[data-card="col:Etab"]');
    assert.match(await rangee.getAttribute('title'), /Choix dans une table/, 'le type de la ligne, dans son infobulle');
    assert.doesNotMatch(await rangee.getAttribute('title'), /Macro-événement/, 'jamais le nom d\'une autre sorte');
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
    // Le logo de la valeur « Lycée Montaigne », lu de Grist, devant son nom dans l'encadré, puis dans ses choix.
    const etab = fiche.locator('.app-bubble-tag[data-col="Etab"]');
    const petit = etab.locator('.app-panel-chip .app-value-logo');
    await petit.waitFor({ timeout: 8000 });
    assert.deepEqual(await petit.evaluate(img => [img.src.slice(0, 22), img.naturalWidth]), ['data:image/png;base64,', 16]);
    await etab.locator('.app-panel-value').click();
    await etab.locator('.app-tag .app-value-logo').first().waitFor();
    assert.equal(await etab.locator('.app-tag .app-value-logo').count(), 1, 'le Collège Cheverus n\'a pas de logo');
    await shot('fiche');
    await page.keyboard.press('Escape'); // les choix
    await page.keyboard.press('Escape'); // la fiche
    await fiche.waitFor({ state: 'detached' });
  });

  await essai('une ligne sans affiche : pas de logo, et rien ne part vers Grist pour elle', async () => {
    await cadre.locator('.cal-evt, .cal-bloc', { hasText: 'Conseil' }).first().click();
    const fiche = cadre.locator('.app-bubble[role="dialog"]');
    await fiche.waitFor();
    assert.equal(await fiche.locator('.app-bubble-logo').count(), 0);
    assert.equal(await fiche.locator('.app-bubble-subtitle').count(), 0, 'Public vide : pas de sous-titre');
    await page.keyboard.press('Escape');
  });

  await essai('« Nouvel attribut › Image » crée une colonne Pièces jointes « Logo de l\'atelier », qui peut aussitôt servir de logo (la précédente revient dans l\'encadré) ; la grille de « Nouvel attribut » ne déborde pas', async () => {
    await (await menuAgenda(cadre, 'columns')).click(); // 0.78.0 : au « ⋯ » de l'agenda, plus dans la roue
    const fenetre = cadre.locator('#app-setup-window');
    await fenetre.locator('.pp-modal-box').waitFor();
    await fenetre.locator('[data-card="new"]').click();
    const image = fenetre.locator('.attr-card[data-kind="image"]');
    assert.equal(await image.innerText(), 'Image');
    await image.click();
    await fenetre.locator('#setup-name').fill('Logo de l\'atelier');
    await fenetre.locator('#setup-name').press('Tab');
    await fenetre.locator('.setup-place .setup-chip[data-value="logo"]').click();
    await fenetre.locator('.pp-modal-primary').click();
    await fenetre.locator('.pp-modal-box').waitFor({ state: 'hidden' });
    const colonne = (await doc.api.colonnes(doc.id, 'Evenements')).find(c => c.fields.label === 'Logo de l\'atelier');
    assert.equal(colonne?.fields.type, 'Attachments', JSON.stringify(colonne?.fields));
    assert.equal((await options(doc))?.cal_presentation?.logo, colonne.id);
    // Les sortes de « Nouvel attribut » tiennent sans défilement de côté (recette du 04/12 : 11 points de trop à dix sortes) ; à 700 × 400 en anglais : test/navigateur/emplacements.test.mjs.
    await page.setViewportSize({ width: 700 + 240, height: 400 + 160 });
    await (await menuAgenda(cadre, 'columns')).click(); // 0.78.0 : au « ⋯ » de l'agenda, plus dans la roue
    await fenetre.locator('.pp-modal-box').waitFor();
    await fenetre.locator('[data-card="new"]').click();
    const deborde = await fenetre.locator('.pp-modal-body').evaluate(b => b.scrollWidth - b.clientWidth);
    assert.ok(deborde <= 1, `déborde de ${deborde} points`);
    await shot('nouvel-attribut');
    await fenetre.locator('.pp-modal-actions button', { hasText: /Annuler|Cancel/ }).click();
    await page.setViewportSize({ width: 1100, height: 700 });
  });

  await essai('logos des valeurs tapées (choix d\'Antoine du 04/12 : une table « Valeurs » pour tous) : un logo pour « Pessac » dans « Colonnes et attributs » ; à l\'enregistrement, l\'image part dans Grist, la table naît avec sa ligne, sa page rangée sous celle du widget ; la fiche montre le logo dans la pastille ; Annuler retire la ligne et la table', async () => {
    const tables = async () => (await doc.api.appeler(`/docs/${doc.id}/tables`)).corps.tables.map(t => t.id);
    assert.equal((await tables()).includes('Calendrier_Valeurs'), false, 'pas de table avant le premier logo');
    await (await menuAgenda(cadre, 'columns')).click(); // 0.78.0 : au « ⋯ » de l'agenda, plus dans la roue
    const fenetre = cadre.locator('#app-setup-window');
    await fenetre.locator('.pp-modal-box').waitFor();
    await fenetre.locator('[data-card="col:Ville"]').click();
    // Ville revient dans l'encadré, pour montrer sa pastille.
    await fenetre.locator('.setup-place .setup-chip[data-value="panel"]').click();
    const ligne = fenetre.locator('.setup-logo-line[data-value="Pessac"]');
    const png = await page.evaluate(async () => {
      const toile = Object.assign(document.createElement('canvas'), { width: 20, height: 20 });
      const ctx = toile.getContext('2d');
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(0, 0, 20, 20);
      return toile.toDataURL('image/png').split(',')[1];
    });
    await ligne.locator('.setup-logo-file').setInputFiles({ name: 'pessac.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
    assert.equal(await ligne.locator('.setup-logo-state').innerText(), 'envoyée à l\'enregistrement');
    await ligne.locator('.setup-logo-thumb:not([hidden])').waitFor();
    await shot('logos-valeurs-reglage');
    await fenetre.locator('.pp-modal-primary').click();
    await fenetre.locator('.pp-modal-box').waitFor({ state: 'hidden', timeout: 15000 }).catch(async e => {
      throw new Error(`${await fenetre.locator('.setup-detail-reason, .pp-modal-error, [role="alert"]').allInnerTexts()} ${journal.join(" / ")} ${e.message.slice(0, 80)}`);
    });
    assert.equal((await tables()).includes('Calendrier_Valeurs'), true, 'la table naît au premier logo');
    const lignes = await doc.api.table(doc.id, 'Calendrier_Valeurs');
    assert.deepEqual(lignes.map(r => [r.fields.Attribute, r.fields.Value, r.fields.Logo?.[0], r.fields.Logo?.length]), [['Ville', 'Pessac', 'L', 2]]);
    const pages = (await doc.api.table(doc.id, '_grist_Pages')).sort((a, b) => a.fields.pagePos - b.fields.pagePos).map(r => r.fields.indentation);
    assert.deepEqual(pages.slice(-1), [1], `la page de la table est rangée sous une autre : ${JSON.stringify(pages)}`);
    await cadre.locator('.cal-evt, .cal-bloc', { hasText: 'Forum des métiers' }).first().click();
    const fiche = cadre.locator('.app-bubble[role="dialog"]');
    await fiche.waitFor();
    const petit = fiche.locator('.app-bubble-tag[data-col="Ville"] .app-panel-chip .app-value-logo');
    await petit.waitFor({ timeout: 8000 });
    assert.deepEqual(await petit.evaluate(img => [img.src.slice(0, 22), img.naturalWidth]), ['data:image/png;base64,', 20]);
    await shot('logos-valeurs-fiche');
    await page.keyboard.press('Escape');
    await fiche.waitFor({ state: 'detached' });
    await cadre.click('#app-undo');
    await page.waitForFunction(async id => !(await (await fetch(`/o/docs/api/docs/${id}/tables`)).json()).tables.some(t => t.id === 'Calendrier_Valeurs'), doc.id, { timeout: 10000 });
  });

  await essai('aucune violation de la politique de sécurité, aucune erreur de page', async () => {
    assert.deepEqual(labo.violations, []);
  });

  await labo.fermer();
  const echecs = resultats.filter(r => !r).length;
  process.stdout.write(`\n${resultats.length - echecs}/${resultats.length} essais passés\n`);
  process.exit(echecs ? 1 : 0);
})();
