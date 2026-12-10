// Consigne 020 de GFS (« Réserver »), mesurée dans la copie de GFS (consignes/TESTER-AVEC-GFS.md) : la vraie app, dans un vrai Grist (grist-static), à 700 × 400, à la vraie souris. À copier dans
// `prototype/labo/` d'une copie de GFS où `apps/calendrier` est un lien vers ce dépôt et où `manifestes/calendrier.json` porte `actions.lieux.reserver` et `ouverture.reservation` (GFS-ETAT).
//   1. Le document : l'annuaire des lieux de GFS (Directory_Places), un agenda « Salles » dont la colonne « Salle » est une Référence vers elle ; Calendrier+ installée.
//   2. « Réserver » sur Salle Atlas (annuaire des lieux), un créneau de demain : Calendrier+ s'ouvre sur la bulle de création déjà remplie (salle, jour, début, fin), le titre vide ; rien n'est écrit.
//   3. « Enregistrer » avec un titre : une ligne dans Calendrier_Events, la Référence « Salle » sur la ligne d'Atlas, Début et Fin les secondes du créneau ; l'annuaire dit Atlas « Occupée ».
//   4. Une salle prise entre-temps (une ligne écrite pendant que la bulle est ouverte) : « Enregistrer » refuse, dit pourquoi, n'écrit rien.
import { startLab } from './lab-setup.mjs';
import { say, check } from './lab-common.mjs';
import { closeModules, installApp } from './lab-gestes.mjs';

const lang = process.env.LAB_LANG || 'fr';
const run = `calendrier-reserver-${lang}`;
const lab = await startLab({ lang });
const { page } = lab;
const errors = [];
const KNOWN = /Applying inline style violates|Refused to apply inline style because it violates|no access tokens|getAccessToken/;
page.on('console', message => { if (message.type() === 'error' && !KNOWN.test(message.text())) errors.push(`${message.text().slice(0, 200)} (${message.location().url || ''})`); });
page.on('pageerror', error => errors.push(error.message));
await lab.fitPanel(undefined, 700, 400);
let frame = lab.frame;
await frame.waitForFunction(() => document.body.dataset.gfsFirstRun === 'done', null, { timeout: 30000 }).catch(() => {});
await closeModules(page, frame);
const settle = () => page.waitForTimeout(400);
const textOf = async locator => (await locator.innerText()).replace(/\s+/g, ' ');

say('--- 1. le document : l\'annuaire des lieux, un agenda « Salles » avec sa colonne « Salle », Calendrier+ installée ---');
await lab.openModules(frame);
await installApp(frame, 'calendrier');
await lab.settle(frame);
await closeModules(page, frame);
await frame.evaluate(async () => {
  const api = grist.docApi;
  const choices = list => JSON.stringify({ choices: list });
  await api.applyUserActions([['AddTable', 'Directory_Places', [{ id: 'Name', type: 'Text' }, { id: 'Kind', type: 'Choice', widgetOptions: choices(['Site', 'Building', 'Floor', 'Room']) },
    { id: 'Use', type: 'Choice', widgetOptions: choices(['Office', 'Meeting', 'Circulation', 'Service']) }, { id: 'Address', type: 'Text' }, { id: 'Lat', type: 'Numeric' },
    { id: 'Lng', type: 'Numeric' }, { id: 'Plan', type: 'Attachments' }, { id: 'Shape', type: 'Text' }, { id: 'Capacity', type: 'Int' },
    { id: 'Equipment', type: 'ChoiceList', widgetOptions: choices(['Screen', 'Video', 'Whiteboard', 'Phone', 'Projector']) }, { id: 'Parent', type: 'Ref:Directory_Places' }]]]);
  const rows = [['Bureau 101', 'Room', 'Office', 2], ['Salle Atlas', 'Room', 'Meeting', 12], ['Salle Boréal', 'Room', 'Meeting', 6]];
  await api.applyUserActions([['BulkAddRecord', 'Directory_Places', rows.map(() => null), { Name: rows.map(r => r[0]), Kind: rows.map(r => r[1]), Use: rows.map(r => r[2]), Capacity: rows.map(r => r[3]) }]]);
  const { AnnuaireStore } = await import('/prototype/js/annuaire/annuaire-store.js');
  const store = new AnnuaireStore({ port: { doc: api }, consent: async () => true });
  await store.create({ name: 'Lieux', table: 'Directory_Places', config: { v: 1, email: '', columns: [], levels: [], fields: [], relations: [], name: 'Name' } });
  // L'agenda « Salles » et sa colonne « Lieu », fabriqués par le code de l'app (les mêmes lots que « Nouvel agenda » et « Nouvel attribut › Lieu »).
  const { newAgendaActions } = await import('/prototype/apps/calendrier/app/grist/agenda-files.js');
  const { actions } = newAgendaActions({}, { name: 'Salles', zone: Intl.DateTimeFormat().resolvedOptions().timeZone, now: Math.floor(Date.now() / 1000), lang: 'fr' });
  await api.applyUserActions(actions);
  const meta = async () => { const { docModel } = await import('/prototype/apps/calendrier/app/grist/model.js'); return docModel(await api.fetchTable('_grist_Tables'), await api.fetchTable('_grist_Tables_column')); };
  const { templateOf, addAttributeAction, displayAction, placeChoices } = await import('/prototype/apps/calendrier/app/grist/attribute-actions.js');
  const list = [{ nom: 'Lieux', table: 'Directory_Places', colonneNom: 'Name', colonneUsage: 'Use', colonneCapacite: 'Capacity' }];
  const [place] = placeChoices(list, (await meta()).tables);
  const premier = addAttributeAction('Calendrier_Events', templateOf('place'), { name: 'Salle', directory: place }, (await meta()).tables.Calendrier_Events.columns);
  const [made] = (await api.applyUserActions([premier])).retValues;
  await api.applyUserActions([displayAction('Calendrier_Events', made.colRef, made.colId, place.column)]);
});
await settle();
await frame.evaluate(() => location.reload());
await page.waitForTimeout(1500);
frame = await lab.gfsFrame(/access=full/);
await lab.gfsReady(frame);
await frame.waitForFunction(() => document.body.dataset.gfsFirstRun === 'done', null, { timeout: 30000 }).catch(() => {});
await closeModules(page, frame);
await lab.fitPanel(frame, 700, 400);
await page.waitForTimeout(1500);
const rowsOf = table => frame.evaluate(async name => { const data = await grist.docApi.fetchTable(name); const keys = Object.keys(data).filter(key => key !== 'manualSort'); return data.id.map((id, i) => Object.fromEntries(keys.map(key => [key, data[key][i]]))); }, table);
const placeColumn = (await frame.evaluate(async () => { const t = await grist.docApi.fetchTable('_grist_Tables'); const c = await grist.docApi.fetchTable('_grist_Tables_column'); const ref = t.id[t.tableId.indexOf('Calendrier_Events')];
  return c.colId.filter((id, i) => c.parentId[i] === ref && /^Ref:Directory_Places$/.test(c.type[i])); }))[0];
check('l\'agenda « Salles » a une colonne Référence vers les lieux de GFS', Boolean(placeColumn), placeColumn);
const atlasRow = (await rowsOf('Directory_Places')).find(r => r.Name === 'Salle Atlas').id;

say('--- 2. « Réserver » sur Salle Atlas : Calendrier+ s\'ouvre sur la bulle de création déjà remplie ---');
const win = frame.locator('.mod.an');
const menuItems = frame.locator('.menu-item');
const slot = frame.locator('.mod.an-tslot');
const reserveButton = frame.locator('.an-side [data-fk="reserve"]');
const dayOf = (offset) => frame.evaluate(n => { const d = new Date(); d.setDate(d.getDate() + n); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); }, offset);
const epoch = (day, time) => frame.evaluate(([d, hm]) => new Date(`${d}T${hm}`).getTime() / 1000, [day, time]);
// « Réserver » comme une personne : l'annuaire des lieux, la fiche de la salle, le créneau ; rend { from, to }, les secondes que GFS enverra.
let usable = null;
async function reserveAtlas(day, fromTime, toTime) {
  if (!(await win.count())) {
    if (await frame.locator('#floater-files').count()) await frame.locator('#floater-files').click().catch(() => {});
    await frame.locator('.ex-title-row button', { has: frame.locator('use[href="#i-annuaire"]') }).click();
    await win.waitFor({ state: 'visible' });
    await frame.locator('.an-person').first().waitFor({ timeout: 25000 });
    await settle();
    if (await frame.locator('[data-fk="mp-one"]').count()) { await frame.locator('[data-fk="mp-one"]').click(); await settle(); }
  }
  await frame.locator('.an-person', { hasText: 'Salle Atlas' }).click();
  await settle();
  usable = (await reserveButton.count()) === 1 && (await reserveButton.getAttribute('aria-disabled')) === null;
  await reserveButton.click();
  await Promise.race([slot.waitFor({ state: 'visible' }), menuItems.first().waitFor({ state: 'visible' })]);
  if (await menuItems.count()) { await menuItems.filter({ hasText: /Calend/ }).first().click(); await slot.waitFor({ state: 'visible' }); }
  await frame.locator('[data-fk="slot-day"]').fill(day);
  await frame.locator('[data-fk="slot-from"]').fill(fromTime);
  await frame.locator('[data-fk="slot-to"]').fill(toTime);
  const secondes = { from: await epoch(day, fromTime), to: await epoch(day, toTime) };
  await frame.locator('[data-fk="slot-go"]').click();
  await slot.waitFor({ state: 'hidden' });
  return secondes;
}
const tomorrowDay = await dayOf(1);
const { from, to } = await reserveAtlas(tomorrowDay, '12:00', '13:00');
check('« Réserver » est utilisable sur une salle de réunion (Calendrier+ déclare `actions.lieux.reserver`)', usable === true, usable);
const app = await lab.appFrame(/calendrier\//);
await app.locator('.app-create').waitFor({ state: 'visible', timeout: 20000 }).catch(() => {});
await settle();
const bubble = app.locator('.app-create');
if (!(await bubble.count())) { say('rien à l\'écran côté app :', (await textOf(app.locator('body'))).slice(0, 600)); await lab.shotPanel(run, 'sans-bulle', app); }
check('la bulle de création est ouverte', (await bubble.count()) === 1 && (await bubble.isVisible()), await bubble.count());
check('elle dit la salle réservée', (await bubble.count()) === 1 && (await textOf(bubble.locator('.app-create-room-name'))).includes('Salle Atlas'), (await bubble.count()) ? await textOf(bubble) : 'aucune bulle');
check('le titre est vide : il reste à la personne', (await bubble.locator('.app-create-title').inputValue()) === '', await bubble.locator('.app-create-title').inputValue());
const fields = await bubble.evaluate(box => ({ day: box.querySelector('.app-date-start')?.value, times: [...box.querySelectorAll('.app-time-field, .app-create-time')].map(input => input.value) }));
check('le jour est celui du créneau', fields.day === tomorrowDay, fields);
check('début et fin sont ceux du créneau (12:00 – 13:00)', fields.times.slice(0, 2).join('|').replace(/\s/g, '') === '12:00|13:00' || /^12/.test(fields.times[0]) && /^13/.test(fields.times[1]), fields);
// Constat pour GFS (mesuré le 10/12) : la fenêtre de l'annuaire rend le cadre des apps inerte en s'ouvrant (l'explorateur l'était déjà) et le lui rend « tel qu'il était » en se fermant,
// donc inerte, après que l'ouverture de l'app l'a rendu cliquable : la bulle s'ouvre mais aucun clic n'y passe. Le labo le dit puis le lève pour la suite de la mesure.
if (await frame.evaluate(() => document.getElementById('frames').inert)) {
  say('CONSTAT pour GFS : le cadre de l\'app est resté inerte après « Réserver » (holdBackground de la fenêtre de l\'annuaire restaure `inert = true` après hideExplorer) ; levé ici pour la suite.');
  await frame.evaluate(() => { document.getElementById('frames').inert = false; });
}
check('rien n\'est écrit avant « Enregistrer »', (await rowsOf('Calendrier_Events')).length === 0, (await rowsOf('Calendrier_Events')).length);
await lab.shotPanel(run, 'bulle', app);

say('--- 3. « Enregistrer » avec un titre : la ligne, la salle, le créneau ---');
await bubble.locator('.app-create-title').fill('Revue de projet');
await bubble.locator('.app-primary').click();
await settle();
await settle();
const written = await rowsOf('Calendrier_Events');
check('une ligne est écrite, titrée', written.length === 1 && written[0].Title === 'Revue de projet', written);
check('sa Référence « Salle » est la ligne d\'Atlas (le numéro, jamais le nom)', written[0]?.[placeColumn] === atlasRow, [written[0]?.[placeColumn], atlasRow]);
check('Début et Fin sont les secondes du créneau', written[0]?.Start === from && written[0]?.End === to, [written[0]?.Start, written[0]?.End, from, to]);
await lab.shotPanel(run, 'ecrit', app);

say('--- 4. l\'app déjà ouverte : « Réserver » de nouveau (appel `ouvrir`), la salle prise entre-temps : la bulle refuse et n\'écrit rien ---');
const nextDay = await dayOf(2);
const before = (await rowsOf('Calendrier_Events')).length;
await reserveAtlas(nextDay, '14:00', '15:00');
await settle();
const app2 = await lab.appFrame(/calendrier\//);
if (await frame.evaluate(() => document.getElementById('frames').inert)) await frame.evaluate(() => { document.getElementById('frames').inert = false; });
await app2.locator('.app-create').waitFor({ state: 'visible', timeout: 20000 }).catch(() => {});
// Entre l'ouverture et « Enregistrer », une autre personne prend la salle sur ce créneau.
await frame.evaluate(async ([colId, room, start, end]) => {
  const meta = await grist.docApi.fetchTable('Calendrier_Events');
  await grist.docApi.applyUserActions([['AddRecord', 'Calendrier_Events', null, { Title: 'Pris entre-temps', Start: start, End: end, [colId]: room, Agenda: meta.Agenda[0] }]]);
}, [placeColumn, atlasRow, await epoch(nextDay, '14:00'), await epoch(nextDay, '15:00')]);
await app2.locator('.app-create-title').fill('Trop tard');
await app2.locator('.app-create .app-primary').click();
await settle();
const reason = (await app2.locator('.app-create .app-bubble-reason').count()) ? await textOf(app2.locator('.app-create .app-bubble-reason')) : '';
check('la bulle reste ouverte et dit que la salle est prise, avec le titre de l\'autre événement', /Atlas/.test(reason) && /Pris entre-temps/.test(reason), reason);
check('rien n\'est écrit pour « Trop tard »', !(await rowsOf('Calendrier_Events')).some(r => r.Title === 'Trop tard') && (await rowsOf('Calendrier_Events')).length === before + 1, (await rowsOf('Calendrier_Events')).map(r => r.Title));
await lab.shotPanel(run, 'prise', app2);
check('aucune erreur dans la console', errors.length === 0, errors.slice(0, 4));
await lab.close?.();
process.exit(0);
