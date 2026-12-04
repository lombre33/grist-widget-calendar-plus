// Le circuit de validation (choix du porteur du 04/12, 11 h 42 : « Un groupe par établissement ») dans un VRAI Grist, seul (sans GFS) : l'agenda PUI en deux étapes, « Valider »
// fait naître « Modéré par » (formule déclenchée, marques sur les lignes déjà décidées), « Publier » ajoute la seconde ligne, la fiche les dit, Annuler et Rétablir les rejouent ;
// « Circuit de validation » passe à une étape et revient, change l'attribut de l'établissement, et ajoute la valeur d'étape aux choix du statut d'un agenda qui ne l'a pas.
// Lancer Grist (`sh test/grist/lancer-grist.sh`), puis `node test/grist/essai-circuit.cjs` (CAL_ESSAIS= filtre par nom).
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

const auj = new Date();
const minuit = Date.UTC(auj.getFullYear(), auj.getMonth(), auj.getDate()) / 1000;
const vue = { id: 'Evenements', colonnes: [{ id: 'Titre', type: 'Text' }, { id: 'Debut', type: 'DateTime:Europe/Paris' }, { id: 'Fin', type: 'DateTime:Europe/Paris' }],
  lignes: { Titre: ['Atelier'], Debut: [minuit + 9 * 3600], Fin: [minuit + 10 * 3600] } };
const V = 'Validé par l\'établissement';
const MOI = 'You <labo@example.test>'; // la personne du labo, telle que Grist l'écrit

(async () => {
  const labo = await demarrer({ largeur: 1100, hauteur: 760 });
  const { page } = labo;
  const shot = nom => page.screenshot({ path: path.join(sortie, `grist-circuit-${nom}.png`) });
  const attendre = async (fn, ms = 12000) => { const fin = Date.now() + ms; let v; while (Date.now() < fin) { v = await fn().catch(() => null); if (v) return v; await page.waitForTimeout(250); } return v; };
  const { reviewFormula } = await import('../../app/moderation/review.js');
  let doc;
  let cadre;
  const lignes = async () => (await doc.api.table(doc.id, 'Calendrier_Events')).map(l => ({ id: l.id, ...l.fields }));
  const ligne = async titre => (await lignes()).find(l => l.Title === titre) ?? null;
  const meta = async colId => (await doc.api.table(doc.id, '_grist_Tables_column')).find(r => r.fields.colId === colId && r.fields.parentId > 0)?.fields ?? null;
  const reglages = async () => JSON.parse((await doc.api.table(doc.id, 'Calendrier_Agendas'))[0].fields.Settings).moderation;
  const fenetre = () => cadre.locator('#app-moderation-window');
  async function moderer() {
    if (await fenetre().locator('.pp-modal-box').isVisible()) return fenetre();
    await cadre.locator('#app-moderate').click();
    await fenetre().locator('.pp-modal-box').waitFor();
    return fenetre();
  }
  async function fermer() {
    await page.keyboard.press('Escape');
    await fenetre().locator('.pp-modal-box').waitFor({ state: 'hidden' }).catch(() => {});
  }
  const item = titre => fenetre().locator('.trash-item', { hasText: titre });

  await essai('l\'agenda PUI naît en deux étapes : l\'établissement (Organisateur) valide, puis l\'administration publie ; « À modérer » le dit sur chaque événement', async () => {
    doc = await creerDocument(labo, { nom: 'Circuit', tables: [vue], tableWidget: 'Evenements' });
    cadre = await ouvrir(labo, doc);
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'visible' });
    await cadre.click('#app-setup-window .pp-modal-primary');
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'hidden' });
    if (!(await cadre.locator('#side').isVisible())) await cadre.click('#app-side-toggle');
    await cadre.click('.side-add-agenda');
    await cadre.locator('#side-add-agenda-menu [data-id="new"]').click();
    const win = cadre.locator('#app-agenda-window');
    await win.locator('#agenda-template [data-template="evenements-innovation"]').click();
    await win.locator('#agenda-name').fill('Événements PUI');
    await win.locator('#agenda-examples').check();
    await win.locator('.pp-modal-primary').click();
    await win.locator('.pp-modal-box').waitFor({ state: 'hidden', timeout: 30000 });
    assert.deepEqual(await reglages(), { column: 'Status', proposed: 'Proposé', published: 'Publié', refused: 'Refusé', validated: V, establishment: 'Organizer' });
    assert.ok(JSON.parse((await meta('Status')).widgetOptions).choices.includes(V), 'la valeur d\'étape est un choix du statut');
    const w = await moderer();
    const fresque = await ligne('Fresque du numérique');
    assert.equal(await item('Fresque du numérique').locator('.mod-step').innerText(), `Étape 1 sur 2 : validation par l'établissement (${fresque.Organizer})`);
    assert.deepEqual(await item('Fresque du numérique').locator('[data-moderate]').allInnerTexts(), ['Voir', 'Valider', 'Refuser']);
    assert.match(await w.locator('.attr-intro').innerText(), /passent deux étapes/);
    assert.equal(await w.locator('.mod-circuit [data-moderate="two-steps"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await w.locator('#mod-unit').inputValue(), 'Organizer');
    await shot('fenetre');
    assert.deepEqual(labo.violations, []);
  });

  await essai('« Valider » : Status écrit, « Modéré par » naît (formule déclenchée, marquée) avec la personne ; les lignes déjà décidées sont marquées sans personne ; « Publier » ajoute la seconde ligne', async () => {
    const avant = (await lignes()).filter(l => l.Status && l.Status !== 'Proposé');
    assert.ok(avant.length > 0, 'des exemples déjà publiés');
    await item('Fresque du numérique').locator('[data-moderate="validate"]').click();
    const avis = cadre.locator('.app-notice', { hasText: 'Fresque du numérique' });
    await avis.waitFor();
    assert.equal((await avis.innerText()).split('\n')[0].trim().replace(/\s+Annuler$/, ''), '« Fresque du numérique » validé (colonne « Modéré par » ajoutée)');
    assert.ok(await attendre(async () => (await ligne('Fresque du numérique'))?.ReviewedBy === `${V} · ${MOI}`), JSON.stringify(await ligne('Fresque du numérique')));
    assert.equal((await ligne('Fresque du numérique')).Status, V);
    const col = await meta('ReviewedBy');
    assert.deepEqual([col.label, col.isFormula, col.recalcWhen, col.formula, JSON.parse(col.widgetOptions).calProvenance], ['Modéré par', false, 2, reviewFormula('Status', 'Proposé'), 'reviewed']);
    for (const l of avant) assert.equal((await lignes()).find(x => x.id === l.id).ReviewedBy, `${l.Status} · `, `« ${l.Title} » marqué sans personne`);
    await item('Fresque du numérique').locator('.mod-step', { hasText: 'Étape 2 sur 2 : publication' }).waitFor();
    await item('Fresque du numérique').locator('[data-moderate="publish"]').click();
    assert.ok(await attendre(async () => (await ligne('Fresque du numérique'))?.Status === 'Publié'));
    assert.equal((await ligne('Fresque du numérique')).ReviewedBy, `${V} · ${MOI}\nPublié · ${MOI}`);
    await item('Fresque du numérique').waitFor({ state: 'detached' });
    await fermer();
    assert.deepEqual(labo.violations, []);
  });

  await essai('la fiche (administration de l\'agenda) dit qui a décidé chaque étape, sous « Créé par »', async () => {
    await cadre.locator('body').press('5'); // la vue Liste
    const evt = cadre.locator('.cal-evt, .cal-bloc, .cal-carte, .cal-agenda-ligne, .cal-agenda-carte', { hasText: 'Fresque du numérique' }).first();
    await evt.click();
    const carte = cadre.locator('.app-event-card');
    await carte.waitFor();
    assert.ok(await attendre(async () => (await carte.locator('[data-review]').count()) === 2), 'deux décisions');
    assert.deepEqual(await carte.locator('[data-review]').allInnerTexts(), [`${V} : You`, 'Publié : You']);
    assert.equal(await carte.locator('[data-review="Publié"]').getAttribute('title'), 'labo@example.test');
    await shot('fiche');
    await page.keyboard.press('Escape');
  });

  await essai('Annuler rend « Validé » (une ligne), puis « Proposé » et retire « Modéré par » (seules des marques restent) ; Rétablir recrée la colonne puis publie', async () => {
    await cadre.click('#app-undo');
    assert.ok(await attendre(async () => (await ligne('Fresque du numérique'))?.Status === V));
    assert.equal((await ligne('Fresque du numérique')).ReviewedBy, `${V} · ${MOI}`, 'la formule garde les décisions jusqu\'au statut');
    await cadre.click('#app-undo');
    assert.ok(await attendre(async () => (await ligne('Fresque du numérique'))?.Status === 'Proposé' && !(await meta('ReviewedBy'))), 'la colonne repart');
    await cadre.click('#app-redo');
    assert.ok(await attendre(async () => (await ligne('Fresque du numérique'))?.ReviewedBy === `${V} · ${MOI}`), JSON.stringify(await ligne('Fresque du numérique')));
    await cadre.click('#app-redo');
    assert.ok(await attendre(async () => (await ligne('Fresque du numérique'))?.Status === 'Publié'));
    assert.equal((await ligne('Fresque du numérique')).ReviewedBy, `${V} · ${MOI}\nPublié · ${MOI}`);
    assert.deepEqual(labo.violations, []);
  });

  await essai('« Une étape » grisé tant qu\'un événement attend la publication ; ensuite il retire le circuit des réglages, et « Publier » revient ; Annuler rend les deux étapes', async () => {
    const visite = await ligne('Visite du FabLab Coh@bit');
    await moderer();
    await item('Visite du FabLab').locator('[data-moderate="validate"]').click();
    assert.ok(await attendre(async () => (await ligne('Visite du FabLab Coh@bit'))?.Status === V));
    const une = fenetre().locator('[data-moderate="one-step"]');
    assert.ok(await attendre(async () => (await une.getAttribute('aria-disabled')) === 'true'));
    await une.click({ force: true });
    assert.match(await fenetre().locator('.app-ui-why').innerText(), /^Des événements attendent la publication/);
    await item('Visite du FabLab').locator('[data-moderate="refuse"]').click();
    assert.ok(await attendre(async () => (await ligne('Visite du FabLab Coh@bit'))?.Status === 'Refusé'));
    // La fenêtre est modale : Annuler se fait dans la barre, fenêtre fermée (comme pour la corbeille).
    await fermer();
    await cadre.click('#app-undo'); // revient à « Validé » : il attend de nouveau la publication
    await cadre.click('#app-undo'); // revient à « Proposé »
    assert.ok(await attendre(async () => (await ligne('Visite du FabLab Coh@bit'))?.Status === visite.Status));
    await moderer();
    assert.equal(await une.getAttribute('aria-disabled'), null);
    await une.click();
    assert.ok(await attendre(async () => !('validated' in (await reglages()))));
    assert.deepEqual(await reglages(), { column: 'Status', proposed: 'Proposé', published: 'Publié', refused: 'Refusé', establishment: 'Organizer' }, 'l\'établissement reste pour le retour');
    await item('Visite du FabLab').locator('[data-moderate="publish"]').waitFor();
    assert.equal(await item('Visite du FabLab').locator('.mod-step').count(), 0);
    assert.ok(JSON.parse((await meta('Status')).widgetOptions).choices.includes(V), 'la valeur reste un choix');
    await shot('une-etape');
    await fermer();
    await cadre.click('#app-undo');
    assert.ok(await attendre(async () => (await reglages()).validated === V));
    await moderer();
    await item('Visite du FabLab').locator('[data-moderate="validate"]').waitFor();
    assert.deepEqual(labo.violations, []);
  });

  await essai('l\'attribut de l\'établissement se change dans la liste (réglages seuls) ; Annuler le rend', async () => {
    const options = await fenetre().locator('#mod-unit option').allInnerTexts();
    assert.ok(options.includes('Organisateur') && options.includes('Catégorie'), options.join());
    await fenetre().locator('#mod-unit').selectOption('Category');
    assert.ok(await attendre(async () => (await reglages()).establishment === 'Category'));
    await cadre.locator('.app-notice', { hasText: 'L\'établissement est dit par « Catégorie »' }).waitFor();
    await fermer();
    await cadre.click('#app-undo');
    assert.ok(await attendre(async () => (await reglages()).establishment === 'Organizer'));
  });

  await essai('un agenda modéré d\'avant la 0.72.0 (une étape, la valeur absente des choix) : « Deux étapes » l\'ajoute aux choix puis écrit les réglages ; Annuler retire les deux', async () => {
    const settings = JSON.parse((await doc.api.table(doc.id, 'Calendrier_Agendas'))[0].fields.Settings);
    const { validated, establishment, ...une } = settings.moderation;
    const options = JSON.parse((await meta('Status')).widgetOptions);
    await doc.api.actions(doc.id, [['UpdateRecord', 'Calendrier_Agendas', 1, { Settings: JSON.stringify({ ...settings, moderation: une }) }],
      ['ModifyColumn', 'Calendrier_Events', 'Status', { widgetOptions: JSON.stringify({ ...options, choices: options.choices.filter(c => c !== V) }) }]]);
    await fermer();
    cadre = await ouvrir(labo, doc); // l'agenda tel qu'une version d'avant l'a laissé, rouvert
    await cadre.locator('#app-moderate').waitFor();
    await moderer();
    await item('Visite du FabLab').locator('[data-moderate="publish"]').waitFor();
    await fenetre().locator('[data-moderate="two-steps"]').click();
    assert.ok(await attendre(async () => (await reglages()).validated === V), 'les réglages');
    assert.equal((await reglages()).establishment, 'Category', 'aucun établissement connu : le premier attribut possible, que la liste montre et change');
    assert.equal(await fenetre().locator('#mod-unit').inputValue(), 'Category');
    assert.deepEqual(JSON.parse((await meta('Status')).widgetOptions).choices, [...options.choices.filter(c => c !== V), V], 'la valeur revient aux choix, à la fin');
    await cadre.locator('.app-notice', { hasText: 'Circuit de validation : deux étapes' }).waitFor();
    await item('Visite du FabLab').locator('[data-moderate="validate"]').waitFor();
    await fermer();
    await cadre.click('#app-undo');
    assert.ok(await attendre(async () => !('validated' in (await reglages()))));
    assert.ok(await attendre(async () => !JSON.parse((await meta('Status')).widgetOptions).choices.includes(V)), 'personne ne s\'en sert : la valeur repart');
    await cadre.click('#app-redo');
    assert.ok(await attendre(async () => (await reglages()).validated === V && JSON.parse((await meta('Status')).widgetOptions).choices.includes(V)));
    assert.deepEqual(labo.violations, []);
  });

  await labo.fermer();
  const ok = resultats.filter(Boolean).length;
  process.stdout.write(`\n${ok}/${resultats.length} essais passés\n`);
  process.exit(ok === resultats.length ? 0 : 1);
})().catch(error => { process.stdout.write(`${error.stack}\n`); process.exit(1); });
