// Les modèles de calendrier (0.30.0) dans un VRAI Grist (labo.cjs) : « Ajouter un agenda › Nouvel agenda… » du volet, le modèle de la maquette avec ses exemples (les tables,
// les colonnes partagées, la Référence Macro qui montre le nom, les 47 événements, la colonne Settings), le palier 2 (son profil, sa vue, ses rubriques), la page qui retient
// l'agenda sans le bouton « Enregistrer » de Grist, Annuler qui retire tout, un second modèle qui complète les choix de Category, « Fermer l'agenda » avec Annuler ; puis les
// vignettes du catalogue de GFS (modeles/*.webp, 240 × 320, 12 Ko au plus), prises dans ce Grist.
// Lancer Grist (`sh test/grist/lancer-grist.sh`), puis `node test/grist/essais-modeles.cjs` (CAL_ESSAIS= filtre par nom ; CAL_VIGNETTES=0 saute les vignettes).
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const { demarrer, creerDocument, ouvrir, menuAgenda } = require('./labo.cjs');

const root = path.resolve(__dirname, '../..');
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
const evenements = {
  id: 'Evenements',
  colonnes: [{ id: 'Titre', type: 'Text' }, { id: 'Debut', type: 'DateTime:Europe/Paris' }, { id: 'Fin', type: 'DateTime:Europe/Paris' }],
  lignes: { Titre: ['Atelier'], Debut: [minuit + 9 * 3600], Fin: [minuit + 10 * 3600] },
};
const CATALOGUE = JSON.parse(fs.readFileSync(path.join(root, 'modeles/modeles.json'), 'utf8'));

(async () => {
  const labo = await demarrer({ largeur: 1100, hauteur: 760 });
  const { page } = labo;
  const shot = nom => page.screenshot({ path: path.join(sortie, `grist-modeles-${nom}.png`) });
  const attendre = async (fn, ms = 10000) => { const fin = Date.now() + ms; let v; while (Date.now() < fin) { v = await fn().catch(() => null); if (v) return v; await page.waitForTimeout(250); } return v; };
  const pret = async cadre => {
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'visible' });
    await cadre.click('#app-setup-window .pp-modal-primary');
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'hidden' });
    await cadre.locator('#calendar', { hasText: 'Atelier' }).waitFor({ state: 'attached' }).catch(async error => { await shot('pret'); throw error; });
  };
  const volet = async cadre => { if (!(await cadre.locator('#side').isVisible())) await cadre.click('#app-side-toggle'); await cadre.locator('#side').waitFor(); };
  const nouvelAgenda = async (cadre, { modele, nom = null, exemples = true }) => {
    await volet(cadre);
    await cadre.click('.side-add-agenda');
    await cadre.locator('#side-add-agenda-menu [data-id="new"]').click();
    const win = cadre.locator('#app-agenda-window');
    await win.locator('.pp-modal-box').waitFor();
    await win.locator(`#agenda-template [data-template="${modele}"]`).click();
    if (nom) await win.locator('#agenda-name').fill(nom);
    if (exemples) await win.locator('#agenda-examples').check(); else await win.locator('#agenda-examples').uncheck();
    await win.locator('.pp-modal-primary').click();
    await win.locator('.pp-modal-box').waitFor({ state: 'hidden', timeout: 30000 });
  };
  const colonne = (cols, id) => cols.find(c => c.id === id);
  let doc;
  let cadre;
  let agendaId;

  await essai('« Ajouter › Nouvel agenda… », modèle de la maquette avec exemples : Calendrier_Agendas (Settings), Calendrier_Events et ses colonnes partagées, Calendrier_Macros, 47 événements', async () => {
    doc = await creerDocument(labo, { tables: [evenements], tableWidget: 'Evenements' });
    cadre = await ouvrir(labo, doc);
    await pret(cadre);
    await nouvelAgenda(cadre, { modele: 'evenements-innovation', nom: 'Événements PUI' });
    const tables = await doc.api.tables(doc.id);
    for (const t of ['Calendrier_Agendas', 'Calendrier_Events', 'Calendrier_Macros']) assert.ok(tables.includes(t), `${t} : ${tables}`);
    const agendas = await doc.api.table(doc.id, 'Calendrier_Agendas');
    assert.equal(agendas.length, 1);
    agendaId = agendas[0].id;
    const settings = JSON.parse(agendas[0].fields.Settings);
    assert.equal(settings.template, 'evenements-innovation');
    assert.deepEqual([settings.view, settings.mode, settings.side], ['semaine', 'evenements', ['Macro', 'Category', 'Organizer', 'Audience']]);
    assert.ok(settings.ui.includes('mode') && settings.fields.includes('Themes'), JSON.stringify(settings));
    const cols = await doc.api.colonnes(doc.id, 'Calendrier_Events');
    assert.equal(colonne(cols, 'Themes').fields.type, 'ChoiceList');
    assert.equal(colonne(cols, 'Seats').fields.type, 'Numeric');
    assert.match(colonne(cols, 'Registration').fields.widgetOptions, /HyperLink/);
    assert.deepEqual(JSON.parse(colonne(cols, 'Category').fields.widgetOptions).choices.slice(0, 2), ['Atelier', 'Conférence']);
    const macro = colonne(cols, 'Macro');
    assert.equal(macro.fields.type, 'Ref:Calendrier_Macros');
    assert.ok(macro.fields.visibleCol > 0 && macro.fields.displayCol > 0, 'la Référence montre le nom');
    const lignes = await doc.api.table(doc.id, 'Calendrier_Events');
    assert.equal(lignes.length, 47);
    assert.ok(lignes.every(l => l.fields.Agenda === agendaId));
    assert.ok(lignes.filter(l => l.fields.Macro === 1).length >= 5);
    assert.deepEqual(lignes.find(l => Array.isArray(l.fields.Themes) && l.fields.Themes.length > 1).fields.Themes[0], 'L');
    const macros = await doc.api.table(doc.id, 'Calendrier_Macros');
    assert.equal(macros.length, 2);
    const sdi = macros[0].fields.Start;
    const lundi = minuit - ((auj.getDay() + 6) % 7) * JOUR;
    assert.equal(sdi, lundi, 'la Semaine de l\'innovation commence le lundi de la semaine en cours');
  });

  await essai('palier 2, comme la maquette cible : la Semaine en cartes, le profil « agenda d\'événements » (sans « Mode », sans Jour, récap montré), au volet les macro-événements puis Catégorie, Organisateur, Public, en français', async () => {
    assert.ok(await attendre(async () => (await cadre.locator('#app').getAttribute('data-hide'))?.includes('mode')), 'profil appliqué');
    const masque = await cadre.locator('#app').getAttribute('data-hide');
    assert.ok(masque.includes('view-jour') && !masque.includes('addAttribute') && !masque.includes('recap'), masque);
    assert.ok(await attendre(async () => (await cadre.locator('#app-views .app-bar-view-label').innerText()) === 'Semaine'), 'vue Semaine');
    await cadre.locator('#calendar .cal-cartes .cal-carte:visible').first().waitFor({ timeout: 15000 });
    await cadre.locator('.side-section[data-key="attr:Macro"]').waitFor({ state: 'attached' });
    const rubriques = await cadre.locator('.side-section[data-key^="attr:"]').evaluateAll(els => els.map(e => e.dataset.key.slice(5)));
    assert.deepEqual(rubriques, ['Macro', 'Category', 'Organizer', 'Audience']);
    const titres = await cadre.locator('.side-section[data-key^="attr:"] .side-head-title').allInnerTexts();
    assert.deepEqual(titres.map(x => x.trim()), ['Macro-événement', 'Catégorie', 'Organisateur', 'Public cible']);
    const cols = await doc.api.colonnes(doc.id, 'Calendrier_Events');
    assert.deepEqual(['Title', 'Themes', 'Seats'].map(id => colonne(cols, id).fields.label), ['Titre', 'Thématiques', 'Places'], 'libellés en français, identifiants anglais');
    await shot('pui');
  });

  await essai('intitulés (retour du 04/12, « FR et anglais, aucune harmonisation ») : un agenda né avant la 0.36.0 garde dans Grist « Category », « Organizer », « Registration » ; le volet et la fiche les disent en français, sans rien écrire', async () => {
    const cols = await doc.api.colonnes(doc.id, 'Calendrier_Events');
    const ids = ['Category', 'Organizer', 'Partners', 'Audience', 'Status', 'Themes', 'Seats', 'Registration'];
    await doc.api.actions(doc.id, ids.map(id => ['ModifyColumn', 'Calendrier_Events', id, { label: id, untieColIdFromLabel: true }]));
    assert.ok(await attendre(async () => (await cadre.locator('.side-section[data-key="attr:Organizer"] .side-head-title').innerText()).trim() === 'Organisateur'), 'le volet');
    await cadre.locator('#calendar .cal-carte:visible').first().click();
    const fiche = cadre.locator('.app-bubble[role="dialog"]');
    await fiche.waitFor();
    const etiquettes = (await fiche.locator('.app-panel-label').allInnerTexts()).map(x => x.trim().toLowerCase());
    for (const anglais of ['category', 'organizer', 'partners', 'audience', 'status', 'themes', 'seats']) assert.ok(!etiquettes.includes(anglais), JSON.stringify(etiquettes));
    const liens = await fiche.locator('.app-foot-link').allInnerTexts();
    assert.ok(liens.every(x => !/Registration/.test(x)), JSON.stringify(liens));
    await shot('intitules-fr');
    await fiche.locator('[data-tool="x"]').click();
    const apres = await doc.api.colonnes(doc.id, 'Calendrier_Events');
    assert.equal(apres.find(c => c.id === 'Organizer').fields.label, 'Organizer', 'rien n\'est écrit dans Grist');
    await doc.api.actions(doc.id, ids.map(id => ['ModifyColumn', 'Calendrier_Events', id, { label: cols.find(c => c.id === id).fields.label }]));
  });

  // 0.78.0 (règle d'Antoine du 04/12 midi) : la roue ne porte que le général ; « Colonnes et attributs… » (et son « Nouvel attribut ») est dans le « ⋯ » de l'agenda.
  await essai('retours du 04/12 dans l\'agenda PUI : « Colonnes et attributs » est au « ⋯ » de l\'agenda, plus dans la roue ; « Places » se modifie dans la fiche et s\'écrit dans Grist ; Annuler la rend ; plus de « Modifier » mort', async () => {
    await cadre.click('#app-settings');
    const roue = cadre.locator('#app-settings-menu');
    await roue.waitFor();
    const entrees = (await roue.locator('[role="menuitem"]').allInnerTexts()).join(' | ');
    assert.ok(!/Colonnes et attributs/.test(entrees) && !/Ajouter un attribut/.test(entrees), entrees);
    await page.keyboard.press('Escape');
    // Recette du 04/12 : la pastille de la table, grisée dans un agenda, dit l'agenda et sa raison juste sous elle.
    await (await menuAgenda(cadre, 'columns')).click();
    const fenetre = cadre.locator('#app-setup-window');
    await fenetre.locator('#setup-table').waitFor();
    assert.equal((await fenetre.locator('#setup-table').innerText()).trim(), 'Agenda : Événements PUI');
    await fenetre.locator('#setup-table').click({ force: true });
    assert.match(await fenetre.locator('.setup-table-why').innerText(), /fermez l'agenda dans le volet/);
    assert.ok(await fenetre.locator('.setup-table-why').isVisible());
    await page.keyboard.press('Escape');
    await fenetre.locator('.pp-modal-box').waitFor({ state: 'hidden' });
    await volet(cadre);
    assert.equal(await cadre.locator('.side-add-line').count(), 0, 'plus de « + Ajouter un attribut » au pied du volet');
    const carte = cadre.locator('#calendar .cal-carte:visible').first();
    const titre = (await carte.locator('.cal-carte-titre, .cal-titre').first().innerText().catch(() => '')).trim();
    await carte.click();
    const fiche = cadre.locator('.app-bubble[role="dialog"]');
    await fiche.waitFor();
    assert.equal(await fiche.locator('.app-foot-edit, [data-tool="table"]').count(), 0);
    const nom = (await fiche.locator('.app-bubble-title').innerText()).trim();
    const memes = async () => (await doc.api.table(doc.id, 'Calendrier_Events')).filter(l => l.fields.Title === nom);
    const avant = (await memes()).map(l => l.fields.Seats);
    await fiche.locator('[data-edit="Seats"]').click();
    await fiche.locator('[data-col="Seats"] input').fill('42');
    await fiche.locator('[data-col="Seats"] input').press('Enter');
    assert.ok(await attendre(async () => (await memes()).some(l => l.fields.Seats === 42)), `écrit dans Grist : ${JSON.stringify((await memes()).map(l => l.fields.Seats))}`);
    assert.equal((await fiche.locator('[data-col="Seats"] .app-panel-value').innerText()).trim(), '42');
    await shot('fiche-modifiable');
    await fiche.locator('[data-tool="x"]').click();
    await cadre.click('#app-undo');
    assert.ok(await attendre(async () => JSON.stringify((await memes()).map(l => l.fields.Seats)) === JSON.stringify(avant)), `Annuler rend ${avant}`);
    void titre;
  });

  await essai('retours du 04/12 (suite) : le titre, le lieu et la description se modifient sur place dans la fiche et s\'écrivent dans Grist ; Annuler rend chacun', async () => {
    const carte = cadre.locator('#calendar .cal-carte:visible').nth(1);
    await carte.click();
    const fiche = cadre.locator('.app-bubble[role="dialog"]');
    await fiche.waitFor();
    const nom = (await fiche.locator('.app-bubble-title').innerText()).trim();
    const lignes = await doc.api.table(doc.id, 'Calendrier_Events');
    const id = lignes.find(l => l.fields.Title === nom).id;
    const ligne = async () => (await doc.api.table(doc.id, 'Calendrier_Events')).find(l => l.id === id).fields;
    const avant = await ligne();
    await fiche.locator('.app-bubble-title [data-edit="Title"]').click();
    await fiche.locator('.app-bubble-title input').fill(`${nom} (modifié)`);
    await fiche.locator('.app-bubble-title input').press('Enter');
    assert.ok(await attendre(async () => (await ligne()).Title === `${nom} (modifié)`), 'le titre');
    await fiche.locator('[data-edit="Place"]').click();
    await fiche.locator('input[data-col="Place"]').fill('Amphi B');
    await fiche.locator('input[data-col="Place"]').press('Enter');
    assert.ok(await attendre(async () => (await ligne()).Place === 'Amphi B'), 'le lieu');
    await fiche.locator('.app-inplace-link[data-edit="Description"]').click();
    await fiche.locator('textarea[data-col="Description"]').fill('Nouvelle description');
    await fiche.locator('textarea[data-col="Description"]').press('Control+Enter');
    assert.ok(await attendre(async () => (await ligne()).Description === 'Nouvelle description'), 'la description');
    await fiche.locator('textarea[data-col="Description"]').waitFor({ state: 'detached' });
    assert.equal((await fiche.locator('.app-bubble-notes').innerText()).trim(), 'Nouvelle description', 'relue dans la fiche');
    await shot('fiche-titre-lieu');
    await fiche.locator('[data-tool="x"]').click();
    for (let i = 0; i < 3; i++) await cadre.click('#app-undo');
    assert.ok(await attendre(async () => { const l = await ligne(); return l.Title === avant.Title && l.Place === avant.Place && l.Description === avant.Description; }), 'Annuler rend tout');
  });

  await essai('l\'Action « Participation » du modèle (retour du porteur du 03/12) : ses colonnes dans Calendrier_Events, l\'aide déclenchée ; la fiche compte les réponses d\'exemple ; « Je participe » écrit mon adresse que Grist a dite', async () => {
    const cols = await doc.api.colonnes(doc.id, 'Calendrier_Events');
    assert.deepEqual(['Participation_Going', 'Participation_Maybe', 'Participation_By'].map(id => colonne(cols, id).fields.label), ['Participation · Je participe', 'Participation · Peut-être', 'Participation · par']);
    assert.deepEqual([colonne(cols, 'Participation_By').fields.formula, colonne(cols, 'Participation_By').fields.recalcWhen], ['user.Email', 2]);
    const lignes = await doc.api.table(doc.id, 'Calendrier_Events');
    // Le cadre étroit montre un jour à la fois (onglets) : l'exemple cherché peut être un autre jour que celui du lancement. On passe les onglets jusqu'à le voir
    // (l'essai échouait certains jours de la semaine, recette du 04/12).
    let cible = null;
    const onglets = await cadre.locator('.cal-onglet[data-jour]').count();
    for (let i = -1; i < onglets && !cible; i++) {
      if (i >= 0) await cadre.locator('.cal-onglet[data-jour]').nth(i).click();
      const visibles = (await cadre.locator('.cal-carte:visible').allInnerTexts()).join('\n');
      const seul = l => lignes.filter(m => m.fields.Title === l.fields.Title).length === 1 && visibles.includes(l.fields.Title);
      cible = lignes.find(l => l.fields.Participation_Going && !l.fields.Participation_Maybe && String(l.fields.Participation_Going).split('\n').length === 1 && seul(l)) ?? null;
    }
    assert.ok(cible, 'un exemple avec une seule réponse');
    await cadre.locator('.cal-carte:visible', { hasText: cible.fields.Title }).first().click();
    const fiche = cadre.locator('.app-bubble');
    // La fiche en mise en page D (autre fil, 0.44.0) : l'Action est un bouton du pied, ses choix s'ouvrent au clic.
    await fiche.locator('.app-foot-action[data-action="Participation"]').click();
    await fiche.locator('.app-answer[data-answer="Je participe"]').waitFor();
    assert.equal(await fiche.locator('.app-answer[data-answer="Je participe"] .app-answer-count').innerText(), '1');
    await fiche.locator('.app-answer[data-answer="Je participe"]').click();
    await fiche.locator('.app-answer[data-answer="Je participe"][aria-pressed="true"]').waitFor();
    const apres = (await doc.api.table(doc.id, 'Calendrier_Events')).find(l => l.id === cible.id).fields.Participation_Going;
    assert.deepEqual(apres.split('\n'), [cible.fields.Participation_Going, 'labo@example.test']);
    await shot('pui-participation');
    await cadre.click('#app-undo');
    assert.ok(await attendre(async () => (await doc.api.table(doc.id, 'Calendrier_Events')).find(l => l.id === cible.id).fields.Participation_Going === cible.fields.Participation_Going), 'Annuler rend la cellule');
    await page.keyboard.press('Escape');
  });

  await essai('« À modérer » (maquette cible) : les deux exemples proposés se disent sur leur carte et dans la barre ; « Valider » puis « Publier » écrivent Status (deux étapes, 0.74.0) ; Annuler le rend', async () => {
    const bouton = cadre.locator('#app-moderate');
    await bouton.waitFor();
    assert.equal(await bouton.getAttribute('aria-label'), 'À modérer (2)');
    const carte = cadre.locator('.cal-carte', { hasText: 'Fresque du numérique' }).first();
    assert.match(await carte.locator('.cal-carte-type').textContent(), /^Proposé · /, 'le statut sur l\'étiquette de la carte');
    await bouton.click();
    const fenetre = cadre.locator('#app-moderation-window');
    await fenetre.locator('.trash-item').first().waitFor();
    assert.deepEqual(await fenetre.locator('.trash-title').allInnerTexts(), ['Fresque du numérique', 'Visite du FabLab Coh@bit']);
    await shot('pui-moderer');
    const statut = async titre => (await doc.api.table(doc.id, 'Calendrier_Events')).find(l => l.fields.Title === titre).fields.Status;
    await fenetre.locator('.trash-item').first().locator('[data-moderate="validate"]').click();
    assert.ok(await attendre(async () => (await statut('Fresque du numérique')) === 'Validé par l\'établissement'), 'Valider écrit Status (étape de l\'établissement)');
    await fenetre.locator('.trash-item').first().locator('[data-moderate="publish"]').click();
    assert.ok(await attendre(async () => (await statut('Fresque du numérique')) === 'Publié'), 'Publier écrit Status');
    assert.ok(await attendre(async () => (await fenetre.locator('.trash-item').count()) === 1), 'la liste suit');
    await fenetre.locator('.pp-modal-cancel, [data-role="cancel"]').first().click().catch(async () => page.keyboard.press('Escape'));
    await fenetre.locator('.pp-modal-box').waitFor({ state: 'hidden' }).catch(() => page.keyboard.press('Escape'));
    assert.equal(await bouton.getAttribute('aria-label'), 'À modérer (1)');
    await cadre.click('#app-undo');
    assert.ok(await attendre(async () => (await statut('Fresque du numérique')) === 'Validé par l\'établissement'), 'Annuler rend « Validé par l\'établissement »');
    await cadre.click('#app-undo');
    assert.ok(await attendre(async () => (await statut('Fresque du numérique')) === 'Proposé'), 'Annuler rend « Proposé »');
    await bouton.click();
    await fenetre.locator('.trash-item', { hasText: 'Visite du FabLab' }).locator('[data-moderate="view"]').click();
    await cadre.locator('.app-bubble', { hasText: 'Visite du FabLab' }).waitFor({ timeout: 5000 });
    await page.keyboard.press('Escape');
  });

  await essai('la page retient l\'agenda sans le bouton « Enregistrer » de Grist : au rechargement, il se rouvre avec son profil ; « Tout réafficher pour tous » s\'écrit dans ses réglages', async () => {
    cadre = await ouvrir(labo, doc);
    assert.ok(await attendre(async () => (await cadre.locator('#app').getAttribute('data-hide'))?.includes('mode'), 15000), 'rouvert, avec son profil');
    await cadre.click('#app-settings');
    await cadre.locator('#app-settings-menu [data-id="simplify"]').click();
    await cadre.locator('#app-ui-window [data-focus="all"]').click();
    assert.ok(await attendre(async () => JSON.parse((await doc.api.table(doc.id, 'Calendrier_Agendas'))[0].fields.Settings).ui.length === 0), 'Settings.ui vide');
    await page.keyboard.press('Escape');
    await volet(cadre);
    await cadre.locator('.side-agenda', { hasText: 'Événements PUI' }).waitFor({ timeout: 15000 });
  });

  await essai('« Fermer l\'agenda » : la table de la vue revient ; Annuler rouvre l\'agenda', async () => {
    await volet(cadre);
    await cadre.locator('.side-agenda-line', { hasText: 'Événements PUI' }).locator('.side-more').click();
    await cadre.locator('#side-agenda-menu [data-id="close"]').click();
    await cadre.locator('.cal-evt, .cal-bloc', { hasText: 'Atelier' }).first().waitFor({ state: 'attached', timeout: 15000 });
    await cadre.click('#app-undo');
    await cadre.locator('.app-notice', { hasText: 'fermé' }).waitFor();
    await volet(cadre);
    await cadre.locator('.side-agenda', { hasText: 'Événements PUI' }).waitFor({ timeout: 15000 });
  });

  await essai('un second modèle dans le même document : ses colonnes s\'ajoutent, Category garde ses choix et reçoit les siens ; Annuler les rend et retire ses colonnes vides', async () => {
    const avant = JSON.parse(colonne(await doc.api.colonnes(doc.id, 'Calendrier_Events'), 'Category').fields.widgetOptions).choices;
    await nouvelAgenda(cadre, { modele: 'conges-absences', nom: 'Congés' });
    const cols = await doc.api.colonnes(doc.id, 'Calendrier_Events');
    assert.ok(colonne(cols, 'Approval') && colonne(cols, 'HalfDay'));
    const apres = JSON.parse(colonne(cols, 'Category').fields.widgetOptions).choices;
    assert.deepEqual(apres.slice(0, avant.length), avant);
    assert.ok(apres.includes('RTT'));
    assert.equal((await doc.api.table(doc.id, 'Calendrier_Events')).length, 47 + 29, '47 de la maquette et 29 congés');
    await cadre.click('#app-undo');
    assert.ok(await attendre(async () => !colonne(await doc.api.colonnes(doc.id, 'Calendrier_Events'), 'Approval')), 'Approval repart');
    assert.deepEqual(JSON.parse(colonne(await doc.api.colonnes(doc.id, 'Calendrier_Events'), 'Category').fields.widgetOptions).choices, avant);
    assert.equal((await doc.api.table(doc.id, 'Calendrier_Events')).length, 47);
    assert.equal((await doc.api.table(doc.id, 'Calendrier_Agendas')).length, 1);
    await volet(cadre);
    await cadre.locator('.side-agenda', { hasText: 'Événements PUI' }).waitFor({ timeout: 15000 });
  });

  await essai('Annuler juste après la création du modèle de la maquette : les exemples, l\'agenda et les trois tables repartent', async () => {
    const autre = await creerDocument(labo, { nom: 'Annuler', tables: [evenements], tableWidget: 'Evenements' });
    const c = await ouvrir(labo, autre);
    await pret(c);
    const avant = (await autre.api.tables(autre.id)).join();
    await nouvelAgenda(c, { modele: 'evenements-innovation' });
    await c.locator('.cal-evt:visible, .cal-carte:visible', { hasText: /./ }).first().waitFor();
    await c.click('#app-undo');
    const ok = await attendre(async () => (await autre.api.tables(autre.id)).join() === avant, 20000);
    if (!ok) throw new Error(`reste ${(await autre.api.tables(autre.id)).join()} ; avis : ${await c.locator('.app-notice').innerText().catch(() => '')}`);
    await c.locator('.cal-evt, .cal-bloc', { hasText: 'Atelier' }).first().waitFor({ state: 'attached' });
  });

  if (process.env.CAL_VIGNETTES !== '0') await essai('les vignettes du catalogue : chaque modèle avec ses exemples, dans ce Grist, en WebP 240 × 320 de 12 Ko au plus', async () => {
    await page.setViewportSize({ width: 880, height: 1000 });
    for (const entree of CATALOGUE) {
      if (fs.existsSync(path.join(root, 'modeles', entree.vignette)) && process.env.CAL_VIGNETTES !== 'toutes') continue;
      const d = await creerDocument(labo, { nom: entree.id, tables: [evenements], tableWidget: 'Evenements' });
      await page.goto('about:blank');
      await page.goto(`${require('./labo.cjs').GRIST}/`);
      const c = await ouvrir(labo, d);
      await pret(c);
      await nouvelAgenda(c, { modele: entree.id });
      if (await c.locator('#side').isVisible()) await c.click('#app-side-toggle');
      await c.locator('.cal-evt, .cal-carte, .cal-bloc, .cal-gantt-ligne', { hasText: /./ }).first().waitFor({ state: 'attached' });
      await page.waitForTimeout(600);
      await c.evaluate(() => document.querySelectorAll('.app-notice').forEach(n => { n.hidden = true; }));
      const png = await page.locator(`iframe[src^="${new URL(labo.widget).origin}"]`).first().screenshot();
      const webp = await page.evaluate(async ({ data }) => {
        const img = new Image();
        img.src = `data:image/png;base64,${data}`;
        await img.decode();
        const canvas = Object.assign(document.createElement('canvas'), { width: 240, height: 320 });
        const g = canvas.getContext('2d');
        const scale = Math.max(240 / img.width, 320 / img.height);
        g.drawImage(img, 0, 0, 240 / scale, 320 / scale, 0, 0, 240, 320);
        for (let q = 0.85; q > 0.2; q -= 0.05) {
          const url = canvas.toDataURL('image/webp', q);
          if ((url.length - url.indexOf(',') - 1) * 0.75 <= 12000) return url.slice(url.indexOf(',') + 1);
        }
        return null;
      }, { data: png.toString('base64') });
      assert.ok(webp, `${entree.id} : trop lourde`);
      fs.writeFileSync(path.join(root, 'modeles', entree.vignette), Buffer.from(webp, 'base64'));
    }
  });

  await essai('aucune violation de la politique de sécurité, aucune erreur de page', async () => {
    assert.deepEqual(labo.violations, []);
  });

  await labo.fermer();
  const echecs = resultats.filter(r => !r).length;
  process.stdout.write(`\n${resultats.length - echecs}/${resultats.length} essais passés\n`);
  process.exit(echecs ? 1 : 0);
})();
