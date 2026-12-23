// Consigne 007 de GFS, mesurée dans la copie de GFS (consignes/TESTER-AVEC-GFS.md) : la vraie app, dans un vrai Grist (grist-static), à 700 × 400, à la vraie souris. À copier dans
// `prototype/labo/` d'une copie de GFS où `apps/calendrier` est un lien vers ce dépôt et où `manifestes/calendrier.json` porte le bloc `fichiers` et `ouverture` de GFS-ETAT.
//   1. « Nouveau › Agenda » : l'app s'ouvre sur « Nouvel agenda », rien n'est écrit avant « Créer l'agenda » ; Annuler ne laisse rien.
//   2. « Créer l'agenda » : Calendrier_Agendas et Calendrier_Events naissent (Agenda en Référence), la ligne de l'agenda porte Kind « agenda » ; l'explorateur la liste.
//   3. Un événement créé dans l'agenda porte sa Référence `Agenda`.
//   4. Un second agenda ; le double-clic sur le premier dans l'explorateur l'ouvre avec ses seuls événements ; l'app déjà ouverte change d'agenda sans se recharger.
import { startLab } from './lab-setup.mjs';
import { say, check } from './lab-common.mjs';
import { installApp } from './lab-gestes.mjs';

const lang = process.env.LAB_LANG || 'fr';
const run = `calendrier-agendas-${lang}`;
const WORDS = lang === 'fr' ? { agenda: /^Agenda/ } : { agenda: /^Calendar/ };
const APP_URL = /(apps\/calendrier|grist-widget-calendar-plus)\//;
const lab = await startLab({ lang });
const { page } = lab;
const warnings = [];
const errors = [];
const KNOWN = /Applying inline style violates|Refused to apply inline style because it violates|no access tokens|getAccessToken/;
page.on('console', message => {
  if (message.type() === 'warning' && message.text().startsWith('GFS')) warnings.push(message.text());
  if (message.type() === 'error' && !KNOWN.test(message.text())) errors.push(`${message.text().slice(0, 200)} (${message.location().url || ''})`);
});
page.on('pageerror', error => errors.push(error.message));
await lab.fitPanel(undefined, 700, 400);
let frame = lab.frame;
const tables = () => frame.evaluate(async () => (await grist.docApi.listTables()).map(String));
const rowsOf = name => frame.evaluate(async table => {
  if (!(await grist.docApi.listTables()).map(String).includes(table)) return null;
  const data = await grist.docApi.fetchTable(table);
  const keys = Object.keys(data).filter(key => key !== 'manualSort');
  return data.id.map((id, i) => Object.fromEntries(keys.map(key => [key, data[key][i]])));
}, name);
const columnsOf = name => frame.evaluate(async table => (await grist.docApi.fetchTable('_grist_Tables_column')), name).then(async () =>
  frame.evaluate(async table => {
    const t = await grist.docApi.fetchTable('_grist_Tables');
    const c = await grist.docApi.fetchTable('_grist_Tables_column');
    const ref = t.id[t.tableId.indexOf(table)];
    return c.id.map((id, i) => ({ parent: c.parentId[i], colId: c.colId[i], type: c.type[i] })).filter(x => x.parent === ref && !/^(manualSort|gristHelper_)/.test(x.colId)).map(x => [x.colId, x.type]);
  }, name));
const showFiles = async () => {
  await frame.locator('#floater-files').click();
  await frame.locator('.ls-row').first().waitFor().catch(() => {});
  if (await frame.locator('.crumbs [data-path=""]').count()) await frame.locator('.crumbs [data-path=""]').click();
};
const newAgenda = async () => {
  await frame.locator('.btn.primary').click();
  await frame.locator('.menu').waitFor();
  const item = frame.locator('.menu-item', { hasText: WORDS.agenda }).first();
  check('« Nouveau » propose « Agenda » (le manifeste ouvre ce type), dégrisé une fois Calendrier+ installée', (await item.count()) === 1 && (await item.getAttribute('aria-disabled')) !== 'true', await item.count());
  await item.click();
};

// Installer Calendrier+ par la fenêtre, comme une personne.
await frame.waitForFunction(() => Boolean(document.body) && document.body.dataset.gfsFirstRun === 'done', null, { timeout: 30000 }).catch(() => {});
await lab.openModules(frame);
await installApp(frame, 'calendrier');
await lab.settle(frame);
await page.keyboard.press('Escape');
await frame.locator('.mod').waitFor({ state: 'hidden' }).catch(() => {});
const before = await tables();

// 1. « Nouveau › Agenda », puis Annuler.
await newAgenda();
let app = await lab.appFrame(APP_URL);
const win = () => app.locator('#app-agenda-window');
await win().locator('#agenda-name').waitFor({ timeout: 20000 });
check('« Nouveau › Agenda » : l\'app s\'ouvre sur « Nouvel agenda », le nom proposé', (await win().locator('#agenda-name').inputValue()) !== '', await win().locator('h2').innerText());
await lab.shot(run, '1-nouvel-agenda');
await win().locator('.pp-modal-actions button:not(.pp-modal-primary)').click();
await page.waitForTimeout(800);
check('Annuler : rien n\'est écrit dans le document', JSON.stringify(await tables()) === JSON.stringify(before), await tables());

// 2. « Créer l'agenda ».
await showFiles();
await newAgenda();
app = await lab.appFrame(APP_URL);
await win().locator('#agenda-name').waitFor({ timeout: 20000 });
await win().locator('#agenda-name').fill('Réunions PUI');
await win().locator('.pp-modal-primary').click();
await win().locator('.pp-modal-box').waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {});
await page.waitForTimeout(1500);
const agendas = await rowsOf('Calendrier_Agendas');
say('agendas :', agendas);
check('« Créer l\'agenda » : la ligne de l\'agenda, Kind « agenda », ModifiedAt en secondes', agendas?.length === 1 && agendas[0].Name === 'Réunions PUI' && agendas[0].Kind === 'agenda' && Number.isInteger(agendas[0].ModifiedAt), agendas);
const eventCols = await columnsOf('Calendrier_Events');
check('Calendrier_Events naît avec la Référence Agenda vers Calendrier_Agendas', eventCols.some(([id, type]) => id === 'Agenda' && type === 'Ref:Calendrier_Agendas'), eventCols);
const agendaName = () => app.evaluate(() => document.querySelector('#side .side-agenda-line[data-open="true"]')?.textContent ?? document.querySelector('#side .side-agenda')?.textContent ?? ''); // depuis la 0.82.0, le volet liste tous les agendas : la ligne de l'agenda ouvert
check('le volet des agendas dit le nom de l\'agenda (pas la table)', (await agendaName()).includes('Réunions PUI') && !(await agendaName()).includes('Calendrier_Events'), await agendaName());
await lab.shot(run, '2-agenda-ouvert');

// 3. Un événement dans l'agenda.
await app.locator('#app-create').click();
await app.locator('.app-create-title').fill('Comité PUI');
await app.locator('.app-create-title').press('Enter');
await page.waitForTimeout(1500);
let events = await rowsOf('Calendrier_Events');
say('événements :', events);
check('l\'événement créé porte la Référence de son agenda', events?.length === 1 && events[0].Title === 'Comité PUI' && events[0].Agenda === agendas[0].id, events);

// 4. Un second agenda, puis le double-clic sur le premier.
await showFiles();
check('l\'explorateur liste l\'agenda', (await frame.locator('.ls-row', { hasText: 'Réunions PUI' }).count()) === 1);
await newAgenda();
app = await lab.appFrame(APP_URL);
await win().locator('#agenda-name').waitFor({ timeout: 20000 });
await win().locator('#agenda-name').fill('Congés');
await win().locator('.pp-modal-primary').click();
await page.waitForTimeout(1500);
await app.evaluate(() => { window.__marque = 'avant'; });
check('le second agenda est ouvert et vide : l\'événement du premier n\'y est pas', (await agendaName()).includes('Congés') && !(await app.evaluate(() => document.querySelector('#calendar').textContent.includes('Comité PUI'))), await agendaName());
await showFiles();
await frame.locator('.ls-row', { hasText: 'Réunions PUI' }).first().dblclick();
await page.waitForTimeout(2000);
const seen = { marque: await app.evaluate(() => window.__marque).catch(() => null), agenda: await agendaName(), comite: await app.evaluate(() => document.querySelector('#calendar').textContent.includes('Comité PUI')) };
check('le double-clic ouvre le premier agenda dans le même cadre (non rechargé), avec son événement', seen.marque === 'avant' && seen.agenda.includes('Réunions PUI') && !seen.agenda.includes('Congés') && seen.comite, seen);
await lab.shot(run, '3-double-clic');
check('aucun avertissement de GFS, aucune erreur de script', warnings.length === 0 && errors.length === 0, { warnings, errors });
await lab.browser.close();
