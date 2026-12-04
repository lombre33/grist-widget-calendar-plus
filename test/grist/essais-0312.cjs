// Les retours d'Antoine du 03/12/2026 dans un VRAI Grist (labo.cjs) : réglages gardés sans le bouton « Enregistrer » de Grist, agendas en couleur, rubriques vides cachées,
// « Temps passé », événements passés estompés, curseur. Lancer Grist (`sh test/grist/lancer-grist.sh`), puis `node test/grist/essais-0312.cjs` (CAL_ESSAIS= filtre par nom).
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
const decalageParis = s => { const d = new Date(s * 1000); return (new Date(d.toLocaleString('en-US', { timeZone: 'Europe/Paris' })) - new Date(d.toLocaleString('en-US', { timeZone: 'UTC' }))) / 1000; };
const paris = (jour, h, m = 0) => jour + h * 3600 + m * 60 - decalageParis(jour + h * 3600);

const CHOIX = { choices: ['Réunion', 'Projet'], choiceOptions: { 'Réunion': { fillColor: '#D0DCFF', textColor: '#1D4ED8' }, Projet: { fillColor: '#C8F7C5', textColor: '#15803D' } } };
const evenements = {
  id: 'Evenements',
  colonnes: [
    { id: 'Titre', type: 'Text' }, { id: 'Debut', type: 'DateTime:Europe/Paris' }, { id: 'Fin', type: 'DateTime:Europe/Paris' },
    { id: 'Type', type: 'Choice', widgetOptions: CHOIX }, { id: 'Etiquette', type: 'Choice' },
    { id: 'Public', type: 'ChoiceList', widgetOptions: { choices: ['Élèves', 'Parents'] } },
  ],
  lignes: {
    Titre: ['Hier passé', 'Atelier', 'Revue', 'Sans type'],
    Debut: [paris(minuit - JOUR, 9), paris(minuit + JOUR, 10), paris(minuit + JOUR, 14), paris(minuit + 2 * JOUR, 9)],
    Fin: [paris(minuit - JOUR, 10), paris(minuit + JOUR, 11, 30), paris(minuit + JOUR, 15), paris(minuit + 2 * JOUR, 9, 45)],
    Type: ['Réunion', 'Projet', 'Réunion', null],
    Etiquette: [null, null, null, null],
    Public: [null, ['L', 'Élèves', 'Parents'], ['L', 'Parents'], null],
  },
};
const taches = { id: 'Taches', colonnes: [{ id: 'Tache', type: 'Text' }, { id: 'Echeance', type: 'Date' }], lignes: { Tache: ['Relire'], Echeance: [minuit + JOUR] } };

(async () => {
  const labo = await demarrer({ largeur: 1100, hauteur: 700 });
  const { page } = labo;
  const shot = nom => page.screenshot({ path: path.join(sortie, `grist-0312-${nom}.png`) });
  const boutonSave = () => page.locator('[class*="small-btn-save"], [class*="test-btn-save"]').count();
  const options = async doc => {
    const r = await doc.api.appeler(`/docs/${doc.id}/tables/_grist_Views_section/records`);
    const custom = r.corps.records.map(x => JSON.parse(x.fields.options || '{}').customView).filter(Boolean).map(c => JSON.parse(c));
    return custom.find(c => c.widgetOptions)?.widgetOptions ?? null;
  };
  let doc;
  let cadre;

  await essai('colonnes enregistrées : gardées dans la vue sans le bouton « Enregistrer » de Grist, et relues au rechargement', async () => {
    doc = await creerDocument(labo, { tables: [evenements, taches], tableWidget: 'Evenements' });
    cadre = await ouvrir(labo, doc);
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'visible' });
    await cadre.click('#app-setup-window .pp-modal-primary');
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'hidden' });
    await cadre.locator('.cal-evt, .cal-bloc', { hasText: 'Atelier' }).first().waitFor();
    assert.equal((await options(doc))?.cal_table, 'Evenements', 'écrit dans la ligne de la vue');
    assert.equal(await boutonSave(), 0, 'pas de bouton « Enregistrer » dans Grist');
    assert.equal(await cadre.locator('.app-notice', { hasText: 'Enregistrer' }).count(), 0, 'pas d\'avis « cliquez sur Enregistrer »');
    cadre = await ouvrir(labo, doc);
    await cadre.locator('.cal-evt, .cal-bloc', { hasText: 'Atelier' }).first().waitFor();
    assert.equal(await cadre.locator('#app-setup-window .pp-modal-box').isVisible(), false, 'rechargé : plus de fenêtre des colonnes');
  });

  // Le cadre du widget fait moins de 900 px dans la page de Grist : le volet commence fermé ; on l'ouvre.
  const ouvrirVolet = async () => { if (!(await cadre.locator('#side').isVisible())) await cadre.click('#app-side-toggle'); await cadre.locator('#side').waitFor(); };

  await essai('rubrique vide : « Etiquette » sans valeur n\'a pas de rubrique, elle est nommée dessous ; « Masquer ce qui est passé » est une bascule de la barre', async () => {
    await ouvrirVolet();
    const titres = await cadre.locator('.side-head-title').allInnerTexts();
    assert.ok(!titres.some(x => /Etiquette/i.test(x)), titres.join(','));
    assert.ok(titres.some(x => /^type$/i.test(x.trim())), titres.join(','));
    assert.ok(!titres.some(x => /période/i.test(x)));
    await cadre.locator('.side-empty-rubrics', { hasText: 'Etiquette' }).waitFor();
    assert.equal(await cadre.locator('.side-past').count(), 0, 'plus de case dans le volet');
    await cadre.locator('#app-past[aria-pressed="false"]').waitFor({ state: 'attached' });
  });

  await essai('curseur : la flèche sur une case vide', async () => {
    const curseur = await cadre.locator('.cal-fond, .cal-colonne').first().evaluate(el => getComputedStyle(el).cursor);
    assert.equal(curseur, 'default');
  });

  await essai('passé estompé : décochée, l\'événement d\'hier est plus pâle que celui de demain du même type ; cochée, il disparaît', async () => {
    await cadre.click('#app-views');
    await cadre.locator('#app-views-menu [role="menuitem"]', { hasText: 'Mois' }).click();
    const fond = titre => cadre.locator('.cal-evt', { hasText: titre }).first().evaluate(el => getComputedStyle(el).backgroundColor);
    const [passe, avenir] = [await fond('Hier passé'), await fond('Revue')];
    assert.ok(passe && avenir && passe !== avenir, `${passe} / ${avenir}`);
    await shot('mois-passe-estompe');
    // La bascule de la barre, ou, quand le cadre de Grist est trop étroit pour elle (sous 940 px), sa case dans le menu des vues.
    const basculer = async () => {
      if (await cadre.locator('#app-past').isVisible()) return cadre.click('#app-past');
      await cadre.click('#app-views');
      await cadre.locator('#app-views-menu [role="menuitemcheckbox"]', { hasText: 'Masquer ce qui est passé' }).click();
      return page.keyboard.press('Escape');
    };
    await basculer();
    await cadre.locator('.cal-evt', { hasText: 'Hier passé' }).waitFor({ state: 'detached' });
    assert.equal(await cadre.locator('#app-past').getAttribute('aria-pressed'), 'true');
    await basculer();
    await cadre.locator('.cal-evt', { hasText: 'Hier passé' }).first().waitFor();
  });

  await essai('agendas : superposer une table depuis « Ajouter un agenda », lui donner une couleur ; gardé sans « Enregistrer », relu au rechargement ; cacher un agenda pour soi', async () => {
    await ouvrirVolet();
    await cadre.click('.side-add-agenda');
    await cadre.locator('#side-add-agenda-menu [data-id="table"]').click();
    await cadre.locator('#app-overlay-menu [data-id="overlay-Taches"]').click();
    await cadre.locator('.side-agenda', { hasText: 'Taches' }).waitFor({ state: 'attached' });
    await page.waitForTimeout(300);
    await cadre.locator('#app-overlay-menu [data-id="overlay-Taches"]').press('Escape');
    await cadre.locator('#app-overlay-menu').waitFor({ state: 'detached' });
    await ouvrirVolet();
    await cadre.locator('.side-agenda', { hasText: 'Taches' }).waitFor();
    await cadre.locator('.side-agenda-line', { hasText: 'Taches' }).locator('.side-more').click();
    await cadre.locator('#side-agenda-menu [data-id="color"]').click();
    await cadre.locator('#side-agenda-color .cp-swatch[data-color="#ef4444"]').click();
    await page.waitForTimeout(500);
    const opts = await options(doc);
    assert.deepEqual(opts.cal_overlays, ['Taches']);
    assert.deepEqual(opts.cal_colors, { 'table:Taches': '#ef4444' });
    assert.equal(await boutonSave(), 0, 'pas de bouton « Enregistrer » dans Grist');
    const tache = () => cadre.locator('.cal-evt', { hasText: 'Relire' }).first();
    const teinte = await tache().evaluate(el => getComputedStyle(el).backgroundColor);
    assert.match(teinte, /^rgb/);
    await shot('agendas-couleur');
    cadre = await ouvrir(labo, doc);
    await tache().waitFor();
    assert.equal(await tache().evaluate(el => getComputedStyle(el).backgroundColor), teinte, 'rechargé : la couleur est restée');
    await ouvrirVolet();
    await cadre.locator('.side-agenda', { hasText: 'Taches' }).click();
    await tache().waitFor({ state: 'detached' });
    assert.deepEqual((await options(doc)).cal_overlays, ['Taches'], 'cacher ne change pas la vue');
    await ouvrirVolet();
    await cadre.locator('.side-agenda', { hasText: 'Taches' }).click();
    await tache().waitFor();
  });

  await essai('Temps passé : les heures par type de la semaine (Projet 1 h 30, Réunion 1 h, Sans type 45 min)', async () => {
    await ouvrirVolet();
    await cadre.click('.side-recap');
    const fenetre = cadre.locator('#app-recap-window .pp-modal-box');
    await fenetre.waitFor();
    await fenetre.locator('.recap-table, .attr-note:not([hidden])').first().waitFor().catch(async e => { await shot('recap-vide'); throw e; });
    // La semaine qui contient demain et après-demain : au bord d'une semaine, on avance.
    const lignes = async () => (await fenetre.locator('tbody tr').allInnerTexts()).map(x => x.replace(/\s+/g, ' '));
    let texte = await lignes();
    if (!texte.some(x => x.startsWith('Projet'))) { await fenetre.locator('[data-shift="1"]').click(); texte = await lignes(); }
    assert.ok(texte.some(x => /^Projet .*1 h 30$/.test(x)), `récap : ${texte.join(' / ')}`);
    assert.ok(texte.some(x => /^Sans type .*45 min$/.test(x)), `récap : ${texte.join(' / ')}`);
    await shot('temps-passe');
    await fenetre.locator('[data-scope="mois"]').click();
    await fenetre.locator('thead th', { hasText: /^S\d+$/ }).first().waitFor();
    await cadre.click('#app-recap-window .pp-modal-actions button');
  });

  // Retour d'Antoine du 04/12 : « Pour "temps passé" il faut pouvoir définir sur quel(s) attribut se fait la mesure. On laisse libre choix. »
  await essai('Temps passé, « Mesurer par » : Public (Choix multiple) ajouté au type ; Parents 2 h 30, Élèves 1 h 30, le reste Sans valeur ; total compté une fois ; le type retiré, Public reste', async () => {
    await ouvrirVolet();
    await cadre.click('.side-recap');
    const fenetre = cadre.locator('#app-recap-window .pp-modal-box');
    await fenetre.waitFor();
    const public_ = fenetre.locator('.recap-measure[data-measure="Public"]');
    await public_.waitFor().catch(async e => { await shot('recap-mesures'); throw e; });
    assert.equal(await fenetre.locator('.recap-measure[data-measure="type"]').getAttribute('aria-pressed'), 'true');
    await public_.click();
    const section = fenetre.locator('.recap-section[data-measure="Public"]');
    const lignes = async () => (await section.locator('tbody tr').allInnerTexts()).map(x => x.replace(/\s+/g, ' '));
    let texte = await lignes();
    if (!texte.some(x => x.startsWith('Parents'))) { await fenetre.locator('[data-shift="1"]').click(); texte = await lignes(); }
    assert.ok(texte.some(x => /^Parents .*2 h 30$/.test(x)), `récap : ${texte.join(' / ')}`);
    assert.ok(texte.some(x => /^Élèves .*1 h 30$/.test(x)), `récap : ${texte.join(' / ')}`);
    assert.ok(texte.some(x => /^Sans valeur /.test(x)), `récap : ${texte.join(' / ')}`);
    assert.equal(await fenetre.locator('.recap-section').count(), 2);
    const total = await section.locator('tfoot .recap-total').innerText();
    assert.equal(total, await fenetre.locator('.recap-section[data-measure="type"] tfoot .recap-total').innerText(), 'le total compte les heures une fois');
    await shot('temps-passe-mesures');
    await fenetre.locator('.recap-measure[data-measure="type"]').click();
    await public_.click();
    assert.equal(await public_.getAttribute('aria-pressed'), 'true', 'le dernier attribut reste');
    assert.match(await fenetre.locator('.recap-measure-why').innerText(), /Gardez au moins un attribut/);
    await cadre.click('#app-recap-window .pp-modal-actions button');
  });

  await essai('champs de la fiche (retour du 03/12) : « Lien » et « Indicateur » se créent (Texte en lien, Nombre), entrent dans la liste de la vue sans « Enregistrer » ; remplis, la fiche les montre, le lien cliquable', async () => {
    const creer = async kind => {
      await cadre.click('#app-settings');
      await cadre.click('#app-settings-menu [data-id="attribute"]');
      await cadre.locator(`#app-attribute-window .attr-card[data-kind="${kind}"]`).click();
      await cadre.locator('#app-attribute-window .pp-modal-primary').click();
      await cadre.locator('#app-attribute-window .pp-modal-box').waitFor({ state: 'hidden' });
      await cadre.locator('.app-notice', { hasText: 'se lit dans la fiche' }).waitFor();
    };
    await creer('link');
    await creer('ind');
    const cols = await doc.api.colonnes(doc.id, 'Evenements');
    const lien = cols.find(c => c.id === 'Inscription');
    assert.equal(lien?.fields.type, 'Text');
    assert.equal(JSON.parse(lien.fields.widgetOptions || '{}').widget, 'HyperLink');
    assert.equal(cols.find(c => c.id === 'Places')?.fields.type, 'Numeric');
    const gardees = (await options(doc))?.cal_attributes ?? [];
    assert.ok(gardees.includes('Inscription') && gardees.includes('Places') && gardees.includes('Type'), JSON.stringify(gardees));
    assert.equal(await boutonSave(), 0, 'pas de bouton « Enregistrer » dans Grist');
    const revue = (await doc.api.table(doc.id, 'Evenements')).find(r => r.fields.Titre === 'Revue').id;
    await doc.api.actions(doc.id, [['UpdateRecord', 'Evenements', revue, { Inscription: 'Formulaire https://exemple.fr/inscrire', Places: 1250 }]]);
    await page.waitForTimeout(800);
    await cadre.locator('.cal-evt', { hasText: 'Revue' }).first().click();
    const fiche = cadre.locator('.app-bubble');
    await fiche.locator('.app-foot-link').waitFor();
    assert.equal(await fiche.locator('.app-foot-link').getAttribute('href'), 'https://exemple.fr/inscrire');
    assert.equal(await fiche.locator('.app-foot-link').innerText(), 'Formulaire', 'le lien en bouton dans le pied de la fiche (fiche D du 03/12)');
    assert.match(await fiche.innerText(), /1\s250/);
    await shot('fiche-champs');
    await page.keyboard.press('Escape');
  });

  await essai('Action (choix du porteur du 03/12, 13 h 38) : « Créer la colonne » ajoute à la table lue une colonne par choix et la colonne d\'aide, sans table ; dans la fiche, « Présent·e » écrit mon adresse que Grist a dite ; changer, retirer ; Annuler rend la réponse', async () => {
    const tablesAvant = (await doc.api.table(doc.id, '_grist_Tables')).length;
    await cadre.click('#app-settings');
    await cadre.click('#app-settings-menu [data-id="attribute"]');
    await cadre.locator('#app-attribute-window .attr-card[data-kind="act"]').click();
    await cadre.locator('#app-attribute-window .pp-modal-primary').click();
    await cadre.locator('#app-attribute-window .pp-modal-box').waitFor({ state: 'hidden' });
    await cadre.locator('.app-notice', { hasText: 'chacun répond' }).waitFor();
    assert.equal((await doc.api.table(doc.id, '_grist_Tables')).length, tablesAvant, 'aucune table créée (plus de Calendrier_Responses)');
    const cols = (await doc.api.colonnes(doc.id, 'Evenements')).filter(c => c.id.startsWith('Reponse_'));
    assert.deepEqual(cols.map(c => [c.id, c.fields.type, c.fields.label]), [['Reponse_Present_e', 'Text', 'Réponse · Présent·e'], ['Reponse_Peut_etre', 'Text', 'Réponse · Peut-être'],
      ['Reponse_Absent_e', 'Text', 'Réponse · Absent·e'], ['Reponse_By', 'Text', 'Réponse · par']]);
    const aide = cols.find(c => c.id === 'Reponse_By').fields;
    assert.deepEqual([aide.formula, aide.isFormula, aide.recalcWhen], ['user.Email', false, 2]);
    assert.deepEqual(JSON.parse(cols[0].fields.widgetOptions), { calAction: 'Réponse', calChoice: 'Présent·e', wrap: true }, 'les options de cellule disent l\'Action et le choix');
    const cellule = async colId => (await doc.api.table(doc.id, 'Evenements')).find(l => l.fields.Titre === 'Revue').fields[colId];
    await page.waitForTimeout(500);
    await cadre.locator('.cal-evt', { hasText: 'Revue' }).first().click();
    const fiche = cadre.locator('.app-bubble');
    await fiche.locator('.app-foot-action[data-action="Réponse"]').click();
    await fiche.locator('.app-answer[data-answer="Présent·e"]').click();
    await fiche.locator('.app-answer[data-answer="Présent·e"][aria-pressed="true"]').waitFor();
    assert.equal(await fiche.locator('.app-answer[data-answer="Présent·e"] .app-answer-count').innerText(), '1');
    assert.equal(await cellule('Reponse_Present_e'), 'labo@example.test', 'mon adresse, apprise par la colonne d\'aide, sans la marque');
    await shot('fiche-reponse');
    await fiche.locator('.app-answer[data-answer="Peut-être"]').click();
    await fiche.locator('.app-answer[data-answer="Peut-être"][aria-pressed="true"]').waitFor();
    assert.deepEqual([await cellule('Reponse_Present_e'), await cellule('Reponse_Peut_etre')], ['', 'labo@example.test'], 'mon adresse change de colonne');
    await fiche.locator('.app-answer[data-answer="Peut-être"]').click();
    await fiche.locator('.app-answer[aria-pressed="true"]').waitFor({ state: 'detached' });
    assert.equal(await cellule('Reponse_Peut_etre'), '', 'le même choix retire ma réponse');
    await page.keyboard.press('Escape');
    await cadre.click('#app-undo');
    for (let i = 0; i < 20 && (await cellule('Reponse_Peut_etre')) !== 'labo@example.test'; i++) await page.waitForTimeout(250);
    assert.equal(await cellule('Reponse_Peut_etre'), 'labo@example.test', 'Annuler rend la réponse');
  });

  await essai('Tag (retours du 03/12) : « Nouvel attribut › Tag » pose ses valeurs en pastilles ; la fiche montre le Tag vide replié, « à remplir » ; deux clics écrivent deux valeurs dans Grist ; Annuler retire la dernière ; « Reporter » est replié', async () => {
    await cadre.click('#app-settings');
    await cadre.click('#app-settings-menu [data-id="attribute"]');
    await cadre.locator('#app-attribute-window .attr-card[data-kind="tag"]').click();
    const win = cadre.locator('#app-attribute-window');
    assert.equal(await win.locator('.attr-value').count(), 3, 'les trois valeurs proposées, une pastille chacune');
    await win.locator('#attr-values').fill('Maître');
    await win.locator('#attr-values').press('Enter');
    assert.equal(await win.locator('.attr-value').count(), 4);
    await win.locator('.pp-modal-primary').click();
    await win.locator('.pp-modal-box').waitFor({ state: 'hidden' });
    const col = (await doc.api.colonnes(doc.id, 'Evenements')).find(c => c.id === 'Niveau');
    assert.equal(col.fields.type, 'ChoiceList');
    assert.deepEqual(JSON.parse(col.fields.widgetOptions).choices, ['Débutant', 'Confirmé', 'Expert', 'Maître']);
    await page.waitForTimeout(500);
    await cadre.locator('.cal-evt', { hasText: 'Atelier' }).first().click();
    const fiche = cadre.locator('.app-bubble');
    const partie = fiche.locator('.app-bubble-tag', { hasText: 'Niveau' });
    assert.equal(await partie.locator('.app-panel-values').innerText(), 'à remplir', 'le Tag vide est dans la fiche (il n\'y était pas)');
    assert.equal(await fiche.locator('.app-bubble-postpone .app-fold-toggle').getAttribute('aria-expanded'), 'false', '« Reporter » replié');
    await partie.locator('.app-panel-value').click();
    await partie.locator('[data-tag="Confirmé"]').click();
    await partie.locator('[data-tag="Confirmé"][aria-pressed="true"]').waitFor();
    await partie.locator('[data-tag="Maître"]').click();
    await partie.locator('[data-tag="Maître"][aria-pressed="true"]').waitFor();
    const ligne = async () => (await doc.api.table(doc.id, 'Evenements')).find(l => l.fields.Titre === 'Atelier').fields.Niveau;
    assert.deepEqual(await ligne(), ['L', 'Confirmé', 'Maître']);
    assert.deepEqual(await partie.locator('.app-panel-chip').allTextContents(), ['Confirmé', 'Maître']);
    await shot('fiche-tag');
    await page.keyboard.press('Escape');
    await cadre.click('#app-undo');
    for (let i = 0; i < 20 && JSON.stringify(await ligne()) !== JSON.stringify(['L', 'Confirmé']); i++) await page.waitForTimeout(250);
    assert.deepEqual(await ligne(), ['L', 'Confirmé'], 'Annuler retire la dernière valeur');
    await cadre.locator('#side .side-section[data-key="attr:Niveau"]').waitFor({ state: 'attached', timeout: 5000 }); // rempli, le Tag a sa rubrique (le volet est replié dans ce cadre étroit)
  });

  await essai('bulle de création (fiche D du 03/12) : l\'encadré reprend les attributs de la fiche, Type puis Niveau ; un Type et deux Niveaux partent dans la ligne neuve ; Annuler la retire', async () => {
    await cadre.click('#app-create');
    const bulle = cadre.locator('.app-create');
    await bulle.waitFor();
    const etiquettes = await bulle.locator('.app-panel-label').allTextContents();
    assert.equal(etiquettes[0], 'Type', 'la colonne des couleurs en tête');
    assert.ok(etiquettes.includes('Niveau'), JSON.stringify(etiquettes));
    // Retour du 04/12 : sans titre, « Plus d'options » dit pourquoi, dans le pied qui reste visible.
    await bulle.locator('.app-create-foot .app-link-button').click();
    const [raison, boite] = [await bulle.locator('.app-bubble-reason').boundingBox(), await bulle.boundingBox()];
    assert.ok(raison && raison.y + raison.height <= boite.y + boite.height + 1, JSON.stringify({ raison, boite }));
    await bulle.locator('.app-create-title').fill('Créé avec ses attributs');
    await bulle.locator('[data-col="Type"] [data-choice="Projet"]').click();
    await bulle.locator('[data-col="Niveau"] [data-choice="Expert"]').click();
    await bulle.locator('[data-col="Niveau"] [data-choice="Maître"]').click();
    await shot('bulle-creation');
    await bulle.locator('.app-primary').click();
    const ligne = async () => (await doc.api.table(doc.id, 'Evenements')).find(l => l.fields.Titre === 'Créé avec ses attributs')?.fields ?? null;
    for (let i = 0; i < 20 && !(await ligne()); i++) await page.waitForTimeout(250);
    const faite = await ligne();
    assert.deepEqual([faite.Type, faite.Niveau], ['Projet', ['L', 'Expert', 'Maître']]);
    await cadre.click('#app-undo');
    for (let i = 0; i < 20 && (await ligne()); i++) await page.waitForTimeout(250);
    assert.equal(await ligne(), null, 'Annuler retire la ligne');
  });

  await essai('changer la date à la création (points 10 et 11 du 04/12) : la bulle fait 480 px ; un créneau d\'une heure posé dans dix jours garde son heure ; une journée étendue sur trois jours ; Annuler les retire', async () => {
    const jourParis = s => new Date(s * 1000).toLocaleDateString('en-CA', { timeZone: 'Europe/Paris' });
    const cible = new Date((minuit + 10 * JOUR) * 1000).toISOString().slice(0, 10);
    const fin3 = new Date((minuit + 12 * JOUR) * 1000).toISOString().slice(0, 10);
    const ligne = async titre => (await doc.api.table(doc.id, 'Evenements')).find(l => l.fields.Titre === titre)?.fields ?? null;
    const attendre = async (titre, la = true) => { for (let i = 0; i < 20 && Boolean(await ligne(titre)) !== la; i++) await page.waitForTimeout(250); return ligne(titre); };
    await cadre.click('#app-create');
    let bulle = cadre.locator('.app-create');
    await bulle.waitFor();
    assert.ok((await bulle.boundingBox()).width >= 470, 'la bulle n\'est plus étroite');
    await bulle.locator('.app-chip', { hasText: /^1 h$/ }).click();
    const heure = await bulle.locator('.app-time-fields input').first().inputValue();
    await bulle.locator('input.app-date-start').fill(cible);
    await bulle.locator('.app-create-title').fill('Créé dans dix jours');
    await shot('creation-date');
    await bulle.locator('.app-primary').click();
    const creneau = await attendre('Créé dans dix jours');
    assert.equal(jourParis(creneau.Debut), cible, 'le jour choisi');
    assert.equal(new Date(creneau.Debut * 1000).toLocaleTimeString('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' }), heure, 'l\'heure gardée');
    assert.equal(creneau.Fin - creneau.Debut, 3600, 'une heure');
    await cadre.click('#app-create');
    bulle = cadre.locator('.app-create');
    await bulle.waitFor();
    await bulle.locator('.app-chip', { hasText: /^(Journée|All day)$/ }).click();
    await bulle.locator('input.app-date-start').fill(cible);
    await bulle.locator('input.app-date-end').fill(fin3);
    await bulle.locator('.app-create-title').fill('Sur trois jours');
    await bulle.locator('.app-primary').click();
    const longue = await attendre('Sur trois jours');
    assert.deepEqual([jourParis(longue.Debut), jourParis(longue.Fin)], [cible, fin3], JSON.stringify(longue));
    await cadre.click('#app-undo');
    assert.equal(await attendre('Sur trois jours', false), null, 'Annuler retire la journée étendue');
    await cadre.click('#app-undo');
    assert.equal(await attendre('Créé dans dix jours', false), null, 'Annuler retire le créneau');
  });

  await essai('« Plus d\'options » (retour du 04/12) : avec un titre, la ligne est créée et sa fiche s\'ouvre, pour remplir le reste ; Annuler la retire', async () => {
    await cadre.click('#app-create');
    const bulle = cadre.locator('.app-create');
    await bulle.waitFor();
    await bulle.locator('.app-create-title').fill('Créé par Plus d\'options');
    await bulle.locator('.app-create-foot .app-link-button').click();
    await bulle.waitFor({ state: 'detached', timeout: 5000 });
    const ligne = async () => (await doc.api.table(doc.id, 'Evenements')).find(l => l.fields.Titre === 'Créé par Plus d\'options') ?? null;
    for (let i = 0; i < 20 && !(await ligne()); i++) await page.waitForTimeout(250);
    assert.ok(await ligne(), 'la ligne existe');
    const fiche = cadre.locator('.app-bubble[role="dialog"]');
    await fiche.waitFor({ timeout: 5000 });
    assert.equal((await fiche.locator('.app-bubble-title').innerText()).trim(), 'Créé par Plus d\'options', 'la fiche de l\'événement neuf');
    await fiche.locator('[data-tool="x"]').click();
    await cadre.click('#app-undo');
    for (let i = 0; i < 20 && (await ligne()); i++) await page.waitForTimeout(250);
    assert.equal(await ligne(), null);
  });

  await essai('raccourcis : dans Grist, les fenêtres de l\'app existent cachées dès l\'ouverture et ne bloquent plus les touches (S donne la Semaine, M le Mois)', async () => {
    await cadre.locator('#app-period').click();
    await page.keyboard.press('s');
    await cadre.locator('.cal-heures, .cal-cartes').first().waitFor();
    await page.keyboard.press('m');
    await cadre.locator('.cal-fond').first().waitFor();
  });

  await essai('aucune violation de la politique de sécurité, aucune erreur de page', async () => {
    assert.deepEqual(labo.violations, []);
  });

  await labo.fermer();
  const echecs = resultats.filter(r => !r).length;
  process.stdout.write(`\n${resultats.length - echecs}/${resultats.length} essais passés\n`);
  process.exit(echecs ? 1 : 0);
})();
