// Filtres par agenda et « À modérer » de plusieurs agendas DANS GFS (lot 3 des agendas multiples, 0.84.0), mesurés dans la copie de GFS (consignes/TESTER-AVEC-GFS.md) : la vraie app,
// dans un vrai Grist (grist-static), à 700 × 400, à la vraie souris. À copier dans `prototype/labo/` d'une copie de GFS où `prototype/apps/calendrier` est un lien vers ce dépôt.
//   1. Deux agendas, « PUI » puis « Équipe », modérés (réglages posés comme le ferait un agenda d'un modèle : GFS a l'accès complet), un événement proposé dans chacun, tous avec
//      une catégorie (« Atelier » ou « Forum ») ; « Équipe » ouvert seul : un seul agenda, les rubriques d'avant (ni « Commun » ni rubrique par agenda).
//   2. Cocher « PUI » : « Commun » apparaît (« Catégorie », avec les deux agendas), une case de « Commun » filtre les deux agendas ; « Effacer les filtres » rend tout.
//   3. « À modérer » réunit les événements proposés des deux agendas, chacun avec son agenda ; « Publier » écrit le statut de son agenda (le courtier laisse faire), Annuler le rend ;
//      le nombre du bouton additionne les deux agendas.
//   4. Le circuit se règle agenda par agenda : « Deux étapes » pour « PUI » met « PUI » en tête et n'écrit que ses réglages.
// LAB_LANG=fr|en.
import { startLab } from './lab-setup.mjs';
import { say, check } from './lab-common.mjs';
import { installApp } from './lab-gestes.mjs';

const lang = process.env.LAB_LANG || 'fr';
const fr = lang === 'fr';
const run = `calendrier-filtres-${lang}`;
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
const EVENTS = '.cal-evt, .cal-bloc, .cal-carte, .cal-agenda-ligne, .cal-agenda-carte';
const evt = title => app.locator(EVENTS, { hasText: title }).first();
const visible = async title => (await app.locator(EVENTS, { hasText: title }).count()) > 0;
const fill = title => evt(title).evaluate(el => [el, ...el.querySelectorAll('*')].map(n => n.style?.getPropertyValue('--cal-fond')).find(Boolean) ?? null);
const side = async () => {
  if (!(await app.locator('#side').isVisible())) await app.locator('#app-side-toggle').click();
  const head = app.locator('.side-section[data-key="agendas"] .side-head[aria-expanded="false"]');
  if (await head.count()) await head.click();
};
const line = id => app.locator(`.side-agenda-line[data-agenda="${id}"]`);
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
async function create(title) {
  await app.locator('#app-create').click();
  await app.locator('.app-create-title').fill(title);
  await app.locator('.app-create-title').press('Enter');
  const made = await until(async () => (await rowsOf('Calendrier_Events'))?.find(r => r.Title === title));
  await page.keyboard.press('Escape');
  return made;
}

await restart();
await lab.openModules(frame);
await installApp(frame, 'calendrier');
await lab.settle(frame);
await page.keyboard.press('Escape');
await frame.locator('.mod').waitFor({ state: 'hidden' });
await restart();
await frame.locator('.ex').waitFor({ state: 'visible' });


const V = 'Validé par l\'établissement';
const settingsOf = async name => JSON.parse((await rowsOf('Calendrier_Agendas')).find(a => a.Name === name).Settings || '{}');
const status = async title => (await rowsOf('Calendrier_Events')).find(r => r.Title === title)?.Status;
const openedFromFiles = async name => {
  await showFiles();
  await row(name).dblclick();
  await page.waitForTimeout(3000);
  app = await lab.appFrame(APP_URL);
  await app.locator('body').press('5');
};

// 1. Deux agendas modérés, un événement proposé dans chacun, une catégorie à chacun.
await newAgenda('PUI');
const salon = await create('Salon');
await page.waitForTimeout(1100);
await showFiles();
await newAgenda('Équipe');
const reunion = await create('Réunion');
const point = await create('Point');
const agendas = await rowsOf('Calendrier_Agendas');
const [pui, equipe] = ['PUI', 'Équipe'].map(name => agendas.find(a => a.Name === name)?.id);
check('deux agendas, trois événements', salon?.Agenda === pui && reunion?.Agenda === equipe && point?.Agenda === equipe, { salon: salon?.Agenda, reunion: reunion?.Agenda, point: point?.Agenda });
const moderation = { column: 'Status', proposed: 'Proposé', published: 'Publié', refused: 'Refusé' };
await frame.evaluate(async ({ actions }) => grist.docApi.applyUserActions(actions), { actions: [
  ['AddColumn', 'Calendrier_Events', 'Status', { type: 'Choice', widgetOptions: JSON.stringify({ choices: ['Proposé', V, 'Publié', 'Refusé'] }) }],
  ['UpdateRecord', 'Calendrier_Agendas', pui, { Settings: JSON.stringify({ fields: ['Category'], moderation }) }],
  ['UpdateRecord', 'Calendrier_Agendas', equipe, { Settings: JSON.stringify({ fields: ['Category'], moderation }) }],
  ['UpdateRecord', 'Calendrier_Events', salon.id, { Category: 'Atelier', Status: 'Proposé' }],
  ['UpdateRecord', 'Calendrier_Events', reunion.id, { Category: 'Forum', Status: 'Proposé' }],
  ['UpdateRecord', 'Calendrier_Events', point.id, { Category: 'Atelier', Status: 'Proposé' }]] });
await page.waitForTimeout(1500);
await restart();
await openedFromFiles('Équipe');
await side();
const alone = await until(async () => (await visible('Réunion')) && !(await visible('Salon')), 15000);
const keys = () => app.locator('.side-section').evaluateAll(items => items.map(item => item.dataset.key));
check('« Équipe » seul : les rubriques d\'avant, ni « Commun » ni rubrique par agenda', Boolean(alone) && (await keys()).every(key => !key.startsWith('filters:')), await keys());
await lab.shotPanel(run, '1-seul', frame);

// 2. Cocher « PUI » : « Commun ».
const before = refused().length;
await line(pui).locator('[role="checkbox"]').click();
await until(async () => (await keys()).includes('filters:common'));
const common = app.locator('.side-section[data-key="filters:common"]');
const subtitle = await common.locator('.side-subhead-row[data-col="Category"] .side-subhead-sub').textContent().catch(() => '');
check('« Commun » : « Catégorie », avec les deux agendas qui la filtrent', /PUI/.test(subtitle) && /Équipe/.test(subtitle), subtitle);
await app.locator('.side-section[data-key="filters:common"] [role="checkbox"]', { hasText: 'Atelier' }).first().click();
const filtered = await until(async () => (await visible('Salon')) && (await visible('Point')) && !(await visible('Réunion')));
check('la case « Atelier » de « Commun » filtre les deux agendas : « Réunion » (Forum) part, « Salon » et « Point » restent', Boolean(filtered));
await lab.shotPanel(run, '2-commun', frame);
await app.locator('.side-clear').click();
check('« Effacer les filtres » rend tout', Boolean(await until(async () => (await visible('Réunion')) && (await visible('Salon')))));

// 3. « À modérer ».
await app.locator('#app-moderate').click();
const win = app.locator('#app-moderation-window');
await win.locator('.pp-modal-box').waitFor();
const names = await win.locator('.trash-item .mod-agenda').allTextContents();
check('« À modérer » : les trois événements proposés, chacun avec son agenda', (await win.locator('.trash-item').count()) === 3 && names.filter(n => n === 'PUI').length === 1 && names.filter(n => n === 'Équipe').length === 2, names);
await lab.shotPanel(run, '3-moderer', frame);
const beforeDecide = warnings.length;
await win.locator('.trash-item', { hasText: 'Salon' }).locator('[data-moderate="publish"]').click();
check('« Publier » « Salon » (« PUI ») écrit « Publié », le courtier laisse faire', Boolean(await until(async () => (await status('Salon')) === 'Publié')) && warnings.slice(beforeDecide).filter(t => /applyUserActions|refus/i.test(t)).length === 0, warnings.slice(beforeDecide));
check('les événements d\'« Équipe » ne bougent pas', (await status('Réunion')) === 'Proposé' && (await status('Point')) === 'Proposé');
await page.keyboard.press('Escape');
await win.locator('.pp-modal-box').waitFor({ state: 'hidden' });
await app.locator('#app-undo').click();
check('Annuler rend « Proposé »', Boolean(await until(async () => (await status('Salon')) === 'Proposé')));
const countOf = async () => (await app.locator('#app-moderate .app-bar-count').textContent()).trim();
check('le nombre du bouton « À modérer » additionne les deux agendas', Boolean(await until(async () => (await countOf()) === '3')), await countOf());

// 4. Le circuit de « PUI » seul.
await app.locator('#app-moderate').click();
await win.locator('.mod-circuit-agendas').waitFor();
await win.locator(`.mod-circuit-agendas [data-moderate="agenda-${pui}"]`).click();
await win.locator('[data-moderate="two-steps"]').click();
const twoSteps = await until(async () => (await settingsOf('PUI')).moderation?.validated);
check('« Deux étapes » pour « PUI » : ses réglages ont une étape de plus, ceux d\'« Équipe » ne changent pas', Boolean(twoSteps) && !(await settingsOf('Équipe')).moderation?.validated, { pui: (await settingsOf('PUI')).moderation, equipe: (await settingsOf('Équipe')).moderation });
await page.keyboard.press('Escape');
await page.waitForTimeout(800);
check('« PUI » est passé en tête de la page', (await line(pui).getAttribute('data-open')) === 'true');
await lab.shotPanel(run, '4-circuit', frame);
check('aucun refus du courtier, aucune erreur de l\'app', refused().length === before && errors.length === 0, { refus: refused(), errors });
await lab.browser.close();
