// Passe proposée à GFS (à poser dans prototype/labo/ de GFS) : Calendrier+ à jour dans GFS, les réglages de la vue tiennent-ils sans « Enregistrer » ? cal_table, cal_mapping, cal_overlays, cal_colors. Jouée le 03/12 : sans cal_colors au manifeste, la clé est ignorée ; avec, tout tient.
import { startLab } from './lab-setup.mjs';
import { installApp } from './lab-gestes.mjs';
const OUT = process.env.LAB_SHOTS || '/tmp/';
const tag = process.env.TAG || 'sans';
const lab = await startLab({ lang: 'fr' });
const { page } = lab;
const warnings = [];
page.on('console', m => { if (m.text().startsWith('GFS')) warnings.push(m.text()); });
await lab.fitPanel(undefined, 1000, 600);
const f = lab.frame;
await f.waitForFunction(() => document.body?.dataset.gfsFirstRun === 'done', null, { timeout: 30000 }).catch(() => {});
await f.evaluate(() => document.querySelector('#floater-apps').click());
await f.locator('.mod').waitFor();
await installApp(f, 'calendrier');
await lab.settle(f);
await f.locator('[data-open="calendrier"]').click();
const app = await lab.appFrame(/(apps\/calendrier|grist-widget-calendar-plus)\//);
await page.waitForTimeout(4000);
await f.evaluate(async () => {
  await grist.docApi.applyUserActions([['AddTable', 'Taches', [{ id: 'Tache', type: 'Text' }, { id: 'Echeance', type: 'Date' }]], ['AddRecord', 'Taches', null, { Tache: 'Relire', Echeance: Math.floor(Date.now() / 86400000) * 86400 }]]);
});
await app.getByRole('button', { name: 'Créer la table Événements' }).click();
await page.waitForTimeout(3000);
await app.getByRole('button', { name: 'Enregistrer', exact: true }).click();
await page.waitForTimeout(2500);
const options = () => f.evaluate(async () => {
  const s = await grist.docApi.fetchTable('_grist_Views_section').catch(e => null);
  return s ? s.options.map(o => { try { const c = JSON.parse(JSON.parse(o || '{}').customView || 'null'); return c?.widgetOptions ?? null; } catch (e) { return 'err'; } }).filter(Boolean) : 'illisible';
});
const widgetOptions = () => f.evaluate(async () => grist.widgetApi.getOptions());
console.log('après Enregistrer (colonnes) :', JSON.stringify(await widgetOptions()));
// Agenda superposé, puis sa couleur.
if (!(await app.locator('#side').isVisible())) await app.click('#app-side-toggle');
await app.click('.side-add-agenda');
await app.locator('#side-add-agenda-menu [data-id="table"]').click();
await app.locator('#app-overlay-menu [data-id="overlay-Taches"]').click();
await page.waitForTimeout(800);
await page.keyboard.press('Escape');
if (!(await app.locator('#side').isVisible())) await app.click('#app-side-toggle');
await app.locator('.side-agenda-line', { hasText: 'Taches' }).locator('.side-more').click();
await app.locator('#side-agenda-menu [data-id="color"]').click();
await app.locator('#side-agenda-color .cp-swatch[data-color="#ef4444"]').click();
await page.waitForTimeout(2000);
const opts = await widgetOptions();
console.log('réglages lus par GFS :', JSON.stringify(opts));
const notice = await app.locator('.app-notice').allInnerTexts();
console.log('avis de l\'app :', JSON.stringify(notice));
console.log('avertissements de GFS :', JSON.stringify(warnings));
await page.screenshot({ path: `${OUT}gfs-${tag}.png` });
// Rouvrir GFS (rechargement de la page de Grist) : la couleur est-elle encore là ?
const saveBtn = await page.locator('[class*="test-btn-save"], [class*="small-btn-save"]').count();
console.log('ligne de la vue :', JSON.stringify(await options()));
console.log('bouton Save de Grist visible :', saveBtn);
console.log(JSON.stringify({ tag, table: opts?.cal_table ?? null, overlays: opts?.cal_overlays ?? null, colors: opts?.cal_colors ?? null }));
process.exit(0);
