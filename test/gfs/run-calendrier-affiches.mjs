// Plusieurs agendas affichés (lot 1 des agendas multiples, 0.82.0 ; consigne 008 de GFS, point 2) DANS GFS, mesurés dans la copie de GFS (consignes/TESTER-AVEC-GFS.md) : la vraie
// app, dans un vrai Grist (grist-static), à 700 × 400, à la vraie souris. À copier dans `prototype/labo/` d'une copie de GFS où `prototype/apps/calendrier` est un lien vers ce dépôt.
//   1. Deux agendas, « PUI » puis « Équipe », un événement dans chacun ; le volet de « Équipe » a une case par agenda, rangées en un seul groupe, sans titre : GFS répond
//      `partage: false` à `GfsLink.origins()` ici (grist-static, une seule personne) ; « Équipe » coché et ouvert, « PUI » non. Les groupes « Partagés avec moi » et
//      « De l'Espace … » demandent un vrai serveur à plusieurs : ils sont essayés dans `test/navigateur/agendas-affiches.test.mjs`.
//   2. Cocher « PUI » : son événement s'ajoute, d'une autre couleur ; le courtier ne refuse rien ; rien n'est écrit.
//   3. La fiche de chaque événement dit son agenda ; la bulle propose les deux, « PUI » choisi : l'événement s'y écrit, le courtier laisse faire.
//   4. Le « ⋯ » de « PUI » › « Colonnes et attributs… » : « PUI » passe en tête, sa fenêtre s'ouvre.
//   5. Le double-clic sur « Équipe » dans l'explorateur le rouvre avec « PUI », coché avec lui (lot 3, 0.84.0, choix du 04/12 : les agendas cochés reviennent avec l'agenda, par
//      personne) : GFS garde la case (clé `cal_shown`, `stockage.ecrire`), le courtier ne refuse rien, rien dans le navigateur ; recharger la page les rend de même ; décocher
//      « PUI » puis rouvrir : « Équipe » seul ; un agenda jamais réglé (« PUI » rouvert) s'ouvre seul.
// LAB_LANG=fr|en.
import { startLab } from './lab-setup.mjs';
import { say, check } from './lab-common.mjs';
import { installApp } from './lab-gestes.mjs';

const lang = process.env.LAB_LANG || 'fr';
const fr = lang === 'fr';
const run = `calendrier-affiches-${lang}`;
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
  await frame.locator('#floater-files').click();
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

// 1. Deux agendas, un événement dans chacun.
await newAgenda('PUI');
const salon = await create('Salon');
await page.waitForTimeout(1100);
await showFiles();
await newAgenda('Équipe');
const reunion = await create('Réunion');
const agendas = await rowsOf('Calendrier_Agendas');
const [pui, equipe] = ['PUI', 'Équipe'].map(name => agendas.find(a => a.Name === name)?.id);
say('agendas :', agendas.map(a => [a.id, a.Name]));
check('deux agendas, un événement dans chacun', salon?.Agenda === pui && reunion?.Agenda === equipe, { salon: salon?.Agenda, reunion: reunion?.Agenda, pui, equipe });
await app.locator('body').press('5');
await side();
const lines = await app.locator('.side-agenda-line[data-agenda]').evaluateAll(items => items.map(item => [Number(item.dataset.agenda), item.querySelector('[role="checkbox"]').getAttribute('aria-checked'), item.dataset.open ?? null]));
check('le volet : une case par agenda ; « Équipe » coché et ouvert, « PUI » non', JSON.stringify(lines) === JSON.stringify([[pui, 'false', null], [equipe, 'true', 'true']]), lines);
const groups = await app.locator('.side-agenda-group').count();
const origines = await app.locator('body').evaluate(async () => { const { GfsLink } = await import(new URL('./kit/js/gfs-link.js', document.baseURI).href); return GfsLink.origins(); }).catch(error => ({ erreur: String(error) }));
check('GFS répond à `GfsLink.origins()` (kit 0.51.0) ; un document sans partage : un seul groupe, sans titre', origines?.partage === false && groups === 0, { origines, groups });
check('« Salon » (« PUI ») ne se voit pas encore', !(await visible('Salon')) && (await visible('Réunion')));
await lab.shotPanel(run, '1-volet', frame);

// 2. Cocher « PUI ».
const before = refused().length;
const options = () => frame.evaluate(async () => JSON.stringify((await grist.docApi.fetchTable('_grist_Views_section')).options));
const optionsBefore = await options().catch(() => null);
await line(pui).locator('[role="checkbox"]').click();
const both = await until(async () => (await visible('Salon')) && (await visible('Réunion')));
check('cocher « PUI » : « Salon » s\'ajoute à « Réunion »', Boolean(both));
const colors = [await fill('Salon'), await fill('Réunion')];
check('chacun à la couleur de son agenda', colors[0] && colors[1] && colors[0] !== colors[1], colors);
check('le courtier ne refuse rien ; rien n\'est écrit dans les réglages de la vue', refused().length === before && (await options().catch(() => null)) === optionsBefore, { refus: refused() });
await lab.shotPanel(run, '2-deux', frame);

// 3. La fiche, puis la bulle.
await evt('Salon').click();
const card = app.locator('.app-event-card');
await card.waitFor();
const bandSalon = await card.locator('.app-bubble-band-text').textContent();
await page.keyboard.press('Escape');
await card.waitFor({ state: 'hidden' });
await evt('Réunion').click();
await card.waitFor();
const bandReunion = await card.locator('.app-bubble-band-text').textContent();
await page.keyboard.press('Escape');
check('la fiche de chaque événement dit son agenda', /PUI/.test(bandSalon) && /Équipe/.test(bandReunion), { bandSalon, bandReunion });
await app.locator('#app-create').click();
const bubble = app.locator('.app-create');
await bubble.waitFor();
const chips = await bubble.locator('.app-create-agenda .app-chip').allTextContents();
check('la bulle propose les deux agendas, « Équipe » (ouvert) d\'abord choisi', JSON.stringify(chips) === JSON.stringify(['Équipe', 'PUI'])
  && (await bubble.locator(`.app-create-agenda [data-agenda="${equipe}"]`).getAttribute('aria-pressed')) === 'true', chips);
await bubble.locator(`.app-create-agenda [data-agenda="${pui}"]`).click();
await bubble.locator('.app-create-title').fill('Atelier');
await lab.shotPanel(run, '3-bulle', frame);
await bubble.locator('.app-create-title').press('Enter');
const atelier = await until(async () => (await rowsOf('Calendrier_Events')).find(r => r.Title === 'Atelier'));
check('« PUI » choisi : « Atelier » s\'écrit dans « PUI », le courtier laisse faire', atelier?.Agenda === pui && refused().length === before, { agenda: atelier?.Agenda, refus: refused() });
await page.keyboard.press('Escape');

// 4. Le « ⋯ » de « PUI ».
await side();
await line(pui).locator('.side-more').click();
await app.locator('#side-agenda-menu [data-id="columns"]').click();
const setup = await until(async () => app.locator('#app-setup-window .pp-modal-box').isVisible());
const lead = await line(pui).getAttribute('data-open');
check('« ⋯ » de « PUI » › « Colonnes et attributs… » : « PUI » passe en tête, sa fenêtre s\'ouvre', Boolean(setup) && lead === 'true', { setup, lead });
await lab.shotPanel(run, '4-colonnes', frame);
await page.keyboard.press('Escape');

// 5. Le double-clic de l'explorateur rouvre « Équipe » avec « PUI » (les cases reviennent avec l'agenda, gardées par GFS).
const openedFromFiles = async name => {
  await showFiles();
  await row(name).dblclick();
  await page.waitForTimeout(3000);
  app = await lab.appFrame(APP_URL);
  await app.locator('body').press('5');
};
const kept = () => app.evaluate(async () => {
  const { GfsLink } = await import(new URL('./kit/js/gfs-link.js', location.href));
  return GfsLink.storageGet('cal_shown');
});
const inBrowser = () => app.evaluate(() => { try { return Object.keys(localStorage).filter(key => /shown|agenda/i.test(key)); } catch (error) { return []; } });
const before5 = refused().length;
await openedFromFiles('Équipe');
const back = await until(async () => (await visible('Réunion')) && (await visible('Salon')), 15000);
check('le double-clic sur « Équipe » le rouvre avec « PUI », coché avec lui (gardé par GFS)', Boolean(back));
const stored = JSON.parse((await kept()) ?? 'null');
check('GFS garde la case : la clé `cal_shown` dit « Équipe » avec « PUI » (et « PUI » avec « Équipe », rangé en tête)', Array.isArray(stored) && stored.some(([id, ids]) => id === equipe && ids.includes(pui)), stored);
check('rien dans le navigateur, le courtier ne refuse pas l\'écriture', (await inBrowser()).length === 0 && refused().length === before5, { navigateur: await inBrowser(), refus: refused() });
await lab.shotPanel(run, '5-rouvert', frame);

// 6. Recharger la page : les cases reviennent ; décocher « PUI », rouvrir : « Équipe » seul ; « PUI » (jamais réglé seul) s'ouvre seul.
await restart();
app = await lab.appFrame(APP_URL);
await app.locator('body').press('5');
const reloaded = await until(async () => (await visible('Réunion')) && (await visible('Salon')), 15000);
check('recharger la page : « PUI » est toujours coché avec l\'agenda ouvert', Boolean(reloaded));
await side();
await line(pui).locator('[role="checkbox"]').click();
check('décocher « PUI » retire « Salon »', Boolean(await until(async () => !(await visible('Salon')))));
await openedFromFiles('PUI');
const alone = await until(async () => (await visible('Salon')) && (await visible('Réunion')), 8000);
check('« PUI » rouvert garde « Équipe » avec lui (la case de « PUI », réglée en dernier, est celle d\'« Équipe »)', Boolean(alone));
await openedFromFiles('Équipe');
const solo = await until(async () => (await visible('Réunion')) && !(await visible('Salon')), 15000);
check('« Équipe » rouvert après avoir décoché « PUI » : seul', Boolean(solo));
await lab.shotPanel(run, '6-seul', frame);
check('aucun refus du courtier, aucune erreur de l\'app', refused().length === 0 && errors.length === 0, { refus: refused(), errors });
await lab.browser.close();
