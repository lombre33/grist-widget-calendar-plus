// Les lieux du document (consigne 017 de GFS, 04/12/2026) dans un VRAI Grist 1.7.19 : la table des lieux de GFS (Name, Use, Capacity), « Nouvel attribut › Lieu » et le modèle
// « Réservation de salles » sur ses salles. Le labo n'a pas GFS (il mesure `GfsLink.places()` chez lui, avec cette app) : ici, ce que GFS rendrait (`lieux`) est donné au code
// de Calendrier+ qui fabrique les lots (attribute-actions.js, rooms.js, agenda-templates.js), qui tourne dans le cadre du widget et les envoie par l'API des widgets de ce Grist,
// comme le courtier de GFS les relaie ; puis le widget rouvre l'agenda et le montre.
// Lancer Grist (`sh test/grist/lancer-grist.sh`), puis `node test/grist/essai-lieux.cjs`.
const path = require('node:path');
const assert = require('node:assert/strict');
const { demarrer, creerDocument, ouvrir } = require('./labo.cjs');

const sortie = process.env.CAL_CAPTURES || path.join(__dirname, 'captures');
const resultats = [];
async function essai(nom, fn) {
  try { await fn(); resultats.push(true); process.stdout.write(`ok   ${nom}\n`); } catch (e) { resultats.push(false); process.stdout.write(`FAIL ${nom}\n     ${String(e.message || e.stack).split('\n').slice(0, 14).join(' | ').slice(0, 1500)}\n`); }
}

const auj = new Date();
const minuit = Date.UTC(auj.getFullYear(), auj.getMonth(), auj.getDate()) / 1000;
// La table des lieux telle que GFS la crée (contrats 11.16 et 11.22) : deux salles de réunion, un bureau.
const lieux = { id: 'GFS_Places', colonnes: [{ id: 'Name', type: 'Text' }, { id: 'Use', type: 'Choice', widgetOptions: { choices: ['Office', 'Meeting', 'Circulation', 'Service'] } }, { id: 'Capacity', type: 'Int' }],
  lignes: { Name: ['Salle Zénith', 'Bureau 12', 'Salle Atlas'], Use: ['Meeting', 'Office', 'Meeting'], Capacity: [12, 2, 6] } };
const evenements = { id: 'Evenements', colonnes: [{ id: 'Titre', type: 'Text' }, { id: 'Debut', type: 'DateTime:Europe/Paris' }, { id: 'Fin', type: 'DateTime:Europe/Paris' }],
  lignes: { Titre: ['Atelier'], Debut: [minuit + 9 * 3600], Fin: [minuit + 10 * 3600] } };
// Ce que `GfsLink.places()` rend pour ce document (faits vérifiés de GFS 256).
const LIEUX = [{ nom: 'Lieux', table: 'GFS_Places', colonneNom: 'Name', colonneUsage: 'Use', colonneCapacite: 'Capacity' }];

(async () => {
  const labo = await demarrer({ largeur: 1100, hauteur: 760 });
  const { page } = labo;
  const shot = nom => page.screenshot({ path: path.join(sortie, `grist-lieux-${nom}.png`) });
  const attendre = async (fn, ms = 10000) => { const fin = Date.now() + ms; let v; while (Date.now() < fin) { v = await fn().catch(() => null); if (v) return v; await page.waitForTimeout(250); } return v; };
  const sql = async (doc, q) => (await doc.api.appeler(`/docs/${doc.id}/sql?q=${encodeURIComponent(q)}`)).corps.records.map(r => r.fields);
  let doc;
  let cadre;

  await essai('« Nouvel attribut › Lieu » : une Référence vers GFS_Places avec visibleCol, puis sa colonne d\'aide $Lieu.Name ; une salle écrite par son numéro, Grist montre son nom', async () => {
    doc = await creerDocument(labo, { tables: [lieux, evenements], tableWidget: 'Evenements' });
    cadre = await ouvrir(labo, doc);
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'visible' });
    await cadre.click('#app-setup-window .pp-modal-primary');
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'hidden' });
    const lots = await cadre.evaluate(async list => {
      const { templateOf, addAttributeAction, displayAction, placeChoices } = await import('/app/grist/attribute-actions.js');
      const { docModel } = await import('/app/grist/model.js');
      const meta = async () => docModel(await grist.docApi.fetchTable('_grist_Tables'), await grist.docApi.fetchTable('_grist_Tables_column'));
      const [place] = placeChoices(list, (await meta()).tables);
      const premier = addAttributeAction('Evenements', templateOf('place'), { name: 'Lieu', directory: place }, (await meta()).tables.Evenements.columns);
      const [made] = (await grist.docApi.applyUserActions([premier])).retValues;
      const second = displayAction('Evenements', made.colRef, made.colId, place.column);
      await grist.docApi.applyUserActions([second, ['UpdateRecord', 'Evenements', 1, { [made.colId]: 3 }]]);
      return { place, premier, second, made };
    }, LIEUX);
    assert.deepEqual(lots.place, { name: 'Lieux', table: 'GFS_Places', column: 'Name', ref: lots.place.ref, use: 'Use', capacity: 'Capacity' });
    assert.deepEqual(lots.premier, ['AddColumn', 'Evenements', 'Lieu', { type: 'Ref:GFS_Places', label: 'Lieu', isFormula: false, visibleCol: lots.place.ref }]);
    assert.deepEqual(lots.second, ['SetDisplayFormula', 'Evenements', null, lots.made.colRef, '$Lieu.Name']);
    const colonne = (await doc.api.colonnes(doc.id, 'Evenements')).find(c => c.id === 'Lieu');
    const nom = (await doc.api.colonnes(doc.id, 'GFS_Places')).find(c => c.id === 'Name');
    assert.equal(colonne.fields.type, 'Ref:GFS_Places');
    assert.equal(colonne.fields.visibleCol, nom.fields.colRef, 'visibleCol : le numéro de la colonne Name, lu par model.js');
    assert.equal(colonne.fields.isFormula, false);
    assert.deepEqual(await sql(doc, `select formula from _grist_Tables_column where id = ${colonne.fields.displayCol}`), [{ formula: '$Lieu.Name' }]);
    const cachees = await attendre(async () => (await doc.api.appeler(`/docs/${doc.id}/tables/Evenements/records?hidden=true`)).corps.records.find(r => r.id === 1)?.fields);
    assert.deepEqual([cachees.Lieu, cachees.gristHelper_Display], [3, 'Salle Atlas'], 'le numéro de la ligne, et Grist montre « Salle Atlas »');
  });

  await essai('« Réservation de salles » sur la table des lieux : la Référence Room qui montre Name, ses réglages (Salle dans la fiche, choix limités aux salles), ses exemples sur Salle Atlas et Salle Zénith', async () => {
    // Un agenda d'abord, par le volet (la page le retient : `cal_agenda`), puis les lots du modèle sur les salles, dans ce Grist.
    if (!(await cadre.locator('#side').isVisible())) await cadre.click('#app-side-toggle');
    await cadre.click('.side-add-agenda');
    await cadre.locator('#side-add-agenda-menu [data-id="new"]').click();
    const win = cadre.locator('#app-agenda-window');
    await win.locator('.pp-modal-box').waitFor();
    await win.locator('#agenda-template [data-template="vierge"]').click();
    await win.locator('#agenda-name').fill('Salles du siège');
    await win.locator('.pp-modal-primary').click();
    await win.locator('.pp-modal-box').waitFor({ state: 'hidden', timeout: 30000 });
    const agendaId = (await doc.api.table(doc.id, 'Calendrier_Agendas'))[0].id;
    const fait = await cadre.evaluate(async ([list, agendaId]) => {
      const { placeChoices } = await import('/app/grist/attribute-actions.js');
      const { docModel } = await import('/app/grist/model.js');
      const { withPlaces, roomExamples } = await import('/app/templates/rooms.js');
      const { templateById } = await import('/app/templates/catalog.js');
      const T = await import('/app/grist/agenda-templates.js');
      const meta = async () => docModel(await grist.docApi.fetchTable('_grist_Tables'), await grist.docApi.fetchTable('_grist_Tables_column'));
      const [place] = placeChoices(list, (await meta()).tables);
      const modele = withPlaces(templateById('reservation-salles'), place);
      const plan = T.templateColumnActions((await meta()).tables, modele, { lang: 'fr' });
      await grist.docApi.applyUserActions([...plan.actions, ['UpdateRecord', 'Calendrier_Agendas', agendaId, { Settings: T.settingsText(T.templateSettings(modele)) }]]);
      const shows = T.templateDisplayActions((await meta()).tables, plan.createdColumns, modele);
      await grist.docApi.applyUserActions(shows);
      const colonnes = await grist.docApi.fetchTable('GFS_Places');
      const rows = colonnes.id.map((id, i) => ({ id, Name: colonnes.Name[i], Use: colonnes.Use[i] }));
      const exemples = roomExamples(modele.examples(), rows, modele.rooms);
      const action = T.exampleEventsAction((await meta()).tables, exemples, { agendaId, now: new Date() });
      await grist.docApi.applyUserActions([action]);
      return { plan: plan.actions.map(a => [a[2], a[3].type, a[3].visibleCol ?? null]), shows, rooms: [...new Set(action[3].Room)].sort() };
    }, [LIEUX, agendaId]);
    assert.deepEqual(fait.plan.find(a => a[0] === 'Room').slice(0, 2), ['Room', 'Ref:GFS_Places']);
    assert.ok(Number.isInteger(fait.plan.find(a => a[0] === 'Room')[2]), 'visibleCol dans l\'AddColumn');
    assert.equal(fait.shows.length, 1);
    assert.deepEqual(fait.rooms, [0, 1, 3], 'les exemples sont dans Salle Zénith (1) et Salle Atlas (3), jamais dans le bureau (2) ; l\'amphithéâtre et le vidéoprojecteur n\'ont pas de salle (0)');
    const room = (await doc.api.colonnes(doc.id, 'Calendrier_Events')).find(c => c.id === 'Room');
    assert.deepEqual([room.fields.type, room.fields.label], ['Ref:GFS_Places', 'Salle']);
    assert.deepEqual(await sql(doc, `select formula from _grist_Tables_column where id = ${room.fields.displayCol}`), [{ formula: '$Room.Name' }]);
    const settings = JSON.parse((await doc.api.table(doc.id, 'Calendrier_Agendas'))[0].fields.Settings);
    assert.deepEqual([settings.fields, settings.choices, settings.template], [['Room', 'Booking', 'Person', 'Attendees'], { Room: { column: 'Use', value: 'Meeting' } }, 'reservation-salles']);
  });

  await essai('le widget rouvre l\'agenda : la rubrique « Salle » à gauche ; cocher Salle Atlas ne montre que ses créneaux ; la fiche ne propose que les deux salles de réunion, et changer de salle écrit son numéro', async () => {
    cadre = await ouvrir(labo, doc);
    if (!(await cadre.locator('#side').isVisible())) await cadre.click('#app-side-toggle');
    const rubrique = cadre.locator('.side-section[data-key="attr:Room"]');
    await rubrique.waitFor({ timeout: 15000 });
    assert.match(await rubrique.innerText(), /Salle/i);
    const valeurs = await rubrique.locator('.side-row .side-label').allInnerTexts();
    assert.ok(valeurs.some(v => /Salle Atlas/.test(v)) && valeurs.some(v => /Salle Zénith/.test(v)) && !valeurs.some(v => /Bureau 12/.test(v)), JSON.stringify(valeurs));
    const total = await cadre.locator('.cal-bloc:not(.cal-fantome), .cal-evt').count();
    await rubrique.locator('.side-row', { hasText: 'Salle Atlas' }).first().click();
    const atlas = await attendre(async () => { const n = await cadre.locator('.cal-bloc:not(.cal-fantome), .cal-evt').count(); return n > 0 && n < total ? n : null; });
    assert.ok(atlas, `cocher Salle Atlas filtre (${total} avant)`);
    await shot('volet');
    await rubrique.locator('.side-row', { hasText: 'Salle Atlas' }).first().click();
    // Un créneau de Salle Atlas, affiché cette semaine.
    const visibles = await cadre.locator('.cal-bloc:not(.cal-fantome)').evaluateAll(els => els.map(e => Number(e.dataset.id)));
    const cible = (await doc.api.table(doc.id, 'Calendrier_Events')).find(r => r.fields.Room === 3 && visibles.includes(r.id));
    assert.ok(cible, `un créneau de Salle Atlas visible : ${JSON.stringify(visibles)}`);
    await cadre.click('#app-side-toggle');
    await page.waitForTimeout(600);
    await cadre.locator(`.cal-bloc[data-id="${cible.id}"]`).first().click();
    const fiche = cadre.locator('.app-bubble[role="dialog"]');
    await fiche.waitFor();
    const salle = fiche.locator('.app-bubble-tag[data-col="Room"]');
    await salle.locator('.app-panel-value').click();
    const choix = await salle.locator('.app-tag').allInnerTexts();
    assert.deepEqual(choix.map(c => c.trim()).sort(), ['Salle Atlas', 'Salle Zénith'], 'jamais le bureau');
    await shot('fiche');
    const avant = cible;
    const autre = 'Salle Zénith';
    await salle.locator('.app-tag', { hasText: autre }).click();
    const apres = await attendre(async () => { const r = (await doc.api.table(doc.id, 'Calendrier_Events')).find(x => x.id === avant.id); return r.fields.Room !== avant.fields.Room ? r : null; });
    assert.equal(apres?.fields.Room, autre === 'Salle Atlas' ? 3 : 1, 'le numéro de la salle, jamais son nom');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
  });

  await essai('aucune violation de la politique de sécurité', async () => {
    assert.deepEqual(labo.violations, []);
  });

  await labo.fermer();
  const echecs = resultats.filter(r => !r).length;
  process.stdout.write(`\n${resultats.length - echecs}/${resultats.length} essais passés\n`);
  process.exit(echecs ? 1 : 0);
})();
