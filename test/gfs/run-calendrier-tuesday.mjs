// Les tâches de Tuesday dans le Gantt de Calendrier+ DANS GFS (0.87.0), mesurées dans la copie de GFS (consignes/TESTER-AVEC-GFS.md) : la vraie app, dans un vrai Grist (grist-static),
// à 700 × 400, à la vraie souris. À copier dans `prototype/labo/` d'une copie de GFS où `prototype/apps/calendrier` est un lien vers ce dépôt.
//   1. Un agenda « Équipe » ; le document reçoit les tables de Tuesday (`Tuesday_Projects` et une table de tâches, comme Tuesday les écrit).
//   2. « Ajouter un agenda › Depuis une autre table du document… » : la table de tâches porte le nom de son projet ; la cocher (le courtier écrit `cal_overlays`).
//   3. Gantt : les tâches y sont, non grisées ; glisser une barre écrit Début et Échéance dans la table de tâches (le courtier laisse faire), Annuler les rend ; Alt + → décale une
//      échéance seule sans inventer de début.
//   4. Une tâche créée dans le document apparaît seule.
// LAB_LANG=fr|en.
import { startLab } from './lab-setup.mjs';
import { say, check } from './lab-common.mjs';
import { installApp } from './lab-gestes.mjs';

const lang = process.env.LAB_LANG || 'fr';
const fr = lang === 'fr';
const run = `calendrier-tuesday-${lang}`;
const APP_URL = /(apps\/calendrier|grist-widget-calendar-plus)\//;
const KNOWN = /Applying inline style violates|Refused to apply inline style because it violates|no access tokens|getAccessToken|CommStub method failed: fetchTable/;
const lab = await startLab({ lang, user: { Email: 'ana@exemple.org', Name: 'Ana', IsLoggedIn: true, UserID: 101 } });
const { page } = lab;
const warnings = [];
const errors = [];
page.on('console', message => {
  if (message.type() === 'warning' && message.text().startsWith('GFS')) warnings.push(message.text());
  if (message.type() === 'error' && !KNOWN.test(message.text())) errors.push(`${message.text().slice(0, 200)} (${message.location().url || ''})`);
});
page.on('pageerror', error => errors.push(error.message));
await lab.fitPanel(undefined, 700, 400);

let frame = lab.frame;
const restart = async () => {
  await frame.evaluate(() => location.reload());
  await page.waitForTimeout(1000);
  frame = await lab.gfsFrame(/access=full/);
  await lab.gfsReady(frame);
  await page.waitForTimeout(800);
};
const until = async (probe, timeout = 10000) => {
  const end = Date.now() + timeout;
  let value;
  while (Date.now() < end) { value = await probe().catch(() => false); if (value) return value; await page.waitForTimeout(200); }
  return value;
};
const rowsOf = table => frame.evaluate(async name => {
  if (!(await grist.docApi.listTables()).map(String).includes(name)) return null;
  const data = await grist.docApi.fetchTable(name);
  const keys = Object.keys(data).filter(key => key !== 'manualSort');
  return data.id.map((id, i) => Object.fromEntries(keys.map(key => [key, data[key][i]])));
}, table);
const refused = () => warnings.filter(text => /applyUserActions|refus/i.test(text));
const showFiles = async () => {
  if (await frame.locator('#floater-files').isVisible()) await frame.locator('#floater-files').click();
  await frame.locator('.ls-row').first().waitFor().catch(() => {});
  if (await frame.locator('.crumbs [data-path=""]').count()) await frame.locator('.crumbs [data-path=""]').click();
};
const row = name => frame.locator('.ls-row', { hasText: name }).first();
let app;
const side = async () => {
  if (!(await app.locator('#side').isVisible())) await app.locator('#app-side-toggle').click();
  const head = app.locator('.side-section[data-key="agendas"] .side-head[aria-expanded="false"]');
  if (await head.count()) await head.click();
};
async function newAgenda(name) {
  await frame.locator('.btn.primary').click();
  await frame.locator('.menu').waitFor();
  await frame.locator('.menu-item', { hasText: fr ? /^Agenda/ : /^Calendar/ }).first().click();
  app = await lab.appFrame(APP_URL);
  const win = app.locator('#app-agenda-window');
  await win.locator('#agenda-name').waitFor({ timeout: 20000 });
  await win.locator('#agenda-name').fill(name);
  if (await win.locator('#agenda-examples').count() && await win.locator('#agenda-examples').isChecked()) await win.locator('#agenda-examples').uncheck();
  await win.locator('.pp-modal-primary').click();
  await win.locator('.pp-modal-box').waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1500);
}

await restart();
await lab.openModules(frame);
await installApp(frame, 'calendrier');
await lab.settle(frame);
await page.keyboard.press('Escape');
await frame.locator('.mod').waitFor({ state: 'hidden' });
await restart();
await frame.locator('.ex').waitFor({ state: 'visible' });

// 1. L'agenda, puis les tables de Tuesday (le 10 du mois courant : le Gantt montre le mois).
await newAgenda('Équipe');
const JOUR = 86400;
const now = new Date();
const dix = Date.UTC(now.getFullYear(), now.getMonth(), 10) / 1000;
const iso = seconds => new Date(seconds * 1000).toISOString().slice(0, 10);
const roles = ['Name', 'Source', 'ColTitle', 'ColStatus', 'ColAssignee', 'ColStart', 'ColDue', 'ColGroup', 'ColDescription'];
await frame.evaluate(async ({ dix, JOUR, roles }) => grist.docApi.applyUserActions([
  ['AddTable', 'Taches', [{ id: 'Titre', type: 'Text' }, { id: 'Statut', type: 'Choice', widgetOptions: JSON.stringify({ choices: ['À faire', 'En cours'], choiceOptions: { 'En cours': { fillColor: '#CFE0FD', textColor: '#16367E' } } }) },
    { id: 'Responsable', type: 'Text' }, { id: 'Debut', type: 'Date' }, { id: 'Echeance', type: 'Date' }]],
  ['BulkAddRecord', 'Taches', [null, null], { Titre: ['Maquette', 'Livraison'], Statut: ['En cours', 'À faire'], Responsable: ['Équipe A', ''], Debut: [dix, null], Echeance: [dix + 2 * JOUR, dix + 5 * JOUR] }],
  ['AddTable', 'Tuesday_Projects', roles.map(id => ({ id, type: 'Text' }))],
  ['AddRecord', 'Tuesday_Projects', null, { Name: 'Site web', Source: 'Taches', ColTitle: 'Titre', ColStatus: 'Statut', ColAssignee: 'Responsable', ColStart: 'Debut', ColDue: 'Echeance', ColGroup: '', ColDescription: '' }],
]), { dix, JOUR, roles });
await page.waitForTimeout(1500);
await restart();
await showFiles();
await row('Équipe').dblclick();
await page.waitForTimeout(3000);
app = await lab.appFrame(APP_URL);
const tache = async id => (await rowsOf('Taches')).find(r => r.id === id);

// 2. Le menu des tables nomme le projet ; la table se coche.
await side();
await app.locator('.side-add-agenda').click();
await app.locator('#side-add-agenda-menu [data-id="table"]').click();
const menu = app.locator('#app-overlay-menu');
await menu.locator('[data-id="overlay-Taches"]').waitFor();
const label = await menu.locator('[data-id="overlay-Taches"]').innerText();
check(fr ? 'le menu nomme les tâches par leur projet, « Tuesday_Projects » n\'y est pas' : 'the menu names the tasks by their project, "Tuesday_Projects" is not there',
  /Site web/.test(label) && (fr ? /Tuesday : leurs dates/.test(label) : /Tuesday tasks: their dates/.test(label)) && (await menu.locator('[data-id="overlay-Tuesday_Projects"]').count()) === 0, label);
await lab.shotPanel(run, '1-menu', frame);
await menu.locator('[data-id="overlay-Taches"]').click();
await app.locator('.app-notice', { hasText: 'Site web' }).waitFor();
await page.keyboard.press('Escape');
const keepOverlay = await until(async () => (await rowsOf('Taches')) && true);
check('le choix est gardé par le courtier (aucun refus)', Boolean(keepOverlay) && refused().length === 0, refused());

// 3. Le Gantt : glisser, Annuler, Alt + →.
await app.locator('body').press('6');
const barre = app.locator('.cal-gantt-barre', { hasText: 'Maquette' });
await barre.waitFor({ timeout: 20000 });
check(fr ? 'la tâche de Tuesday est dans le Gantt, non grisée' : 'the Tuesday task is in the Gantt, not greyed', !(await barre.evaluate(el => el.classList.contains('cal-grise'))));
await lab.shotPanel(run, '2-gantt', frame);
const before = refused().length;
// À la vraie souris, prise entre les deux poignées (kit 0.51.0 : un bord tiré change le début ou la fin, pas la barre), sur le premier jour.
const [prise, arrivee] = [await barre.boundingBox(), await app.locator('.cal-gantt-ligne', { hasText: 'Maquette' }).locator(`.cal-gantt-case[data-jour="${iso(dix + 3 * JOUR)}"]`).boundingBox()];
await page.mouse.move(prise.x + 14, prise.y + prise.height / 2);
await page.mouse.down();
await page.mouse.move(arrivee.x + arrivee.width / 2, arrivee.y + arrivee.height / 2, { steps: 6 });
await page.mouse.up();
const moved = await until(async () => { const r = await tache(1); return r.Debut !== dix ? r : null; });
check(fr ? 'glisser la barre écrit Début et Échéance du même écart dans la table de Tuesday (le courtier laisse faire)' : 'dragging the bar writes Start and Due by the same offset in Tuesday\'s table (the broker allows it)',
  moved && moved.Debut === dix + 3 * JOUR && moved.Echeance === dix + 5 * JOUR && moved.Titre === 'Maquette' && moved.Statut === 'En cours' && refused().length === before, { moved, refus: refused().slice(before) });
await lab.shotPanel(run, '3-deplacee', frame);
await app.locator('#app-undo').click();
const back = await until(async () => { const r = await tache(1); return r.Debut === dix ? r : null; });
check(fr ? 'Annuler rend les dates' : 'Undo gives the dates back', Boolean(back) && back.Echeance === dix + 2 * JOUR, back);
const livraison = app.locator('.cal-gantt-barre', { hasText: 'Livraison' });
await livraison.focus();
await livraison.press('Alt+ArrowRight');
const shifted = await until(async () => { const r = await tache(2); return r.Echeance !== dix + 5 * JOUR ? r : null; });
check(fr ? 'Alt + → décale l\'échéance seule d\'un jour, aucun début inventé' : 'Alt + → shifts the lone due date by a day, no start invented', shifted && shifted.Echeance === dix + 6 * JOUR && !shifted.Debut, shifted);

// 4. Une tâche créée dans le document apparaît seule.
await frame.evaluate(async ({ dix, JOUR }) => grist.docApi.applyUserActions([['AddRecord', 'Taches', null, { Titre: 'Nouvelle tâche', Statut: 'À faire', Debut: dix + 6 * JOUR, Echeance: dix + 8 * JOUR }]]), { dix, JOUR });
const arrived = await until(async () => (await app.locator('.cal-gantt-barre', { hasText: 'Nouvelle tâche' }).count()) > 0, 45000);
check(fr ? 'une tâche créée dans le document apparaît dans le Gantt sans recharger' : 'a task created in the document shows in the Gantt without reloading', Boolean(arrived));
check('aucun refus du courtier, aucune erreur de l\'app', refused().length === before && errors.length === 0, { refus: refused(), errors });
await lab.browser.close();
say('fin');
