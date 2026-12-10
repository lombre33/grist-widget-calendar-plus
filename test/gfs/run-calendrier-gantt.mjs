// Le Gantt de Calendrier+ DANS GFS (demande d'Antoine du 10/12/2026 : « afficher en entier ou un peu plus les titres », « toujours avoir des poignées pour agrandir l'événement à gauche et à
// droite »), mesuré dans la copie de GFS (consignes/TESTER-AVEC-GFS.md) : la vraie app, dans un vrai Grist (grist-static), à 700 × 400, à la vraie souris. À copier dans `prototype/labo/` d'une
// copie de GFS où `prototype/apps/calendrier` est une copie de ce dépôt dont `kit/` est le kit avec le correctif 0011 (docs/demandes-gfs/) : sans lui, l'essai le dit et s'arrête.
//   1. Un agenda « Projet » créé par « Nouveau › Agenda », trois événements dans Calendrier_Events (un jour au titre long, sept jours, trois jours) ; la vue Gantt (touche 6).
//   2. À 700 × 400 : le titre long est lisible en entier à côté de sa barre d'un jour ; chaque barre a ses deux poignées ; rien ne dépasse le panneau sans défiler.
//   3. Tirer la poignée de droite, puis celle de gauche : Début et Fin s'écrivent dans la table, le courtier ne refuse rien ; Annuler les remet.
//   4. Maj + → et Maj + Alt + ← au clavier.
// LAB_LANG=fr|en ; LAB_SHOTS : dossier des captures.
import { startLab } from './lab-setup.mjs';
import { say, check } from './lab-common.mjs';
import { installApp } from './lab-gestes.mjs';

const lang = process.env.LAB_LANG || 'fr';
const fr = lang === 'fr';
const run = `calendrier-gantt-${lang}`;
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

await restart();
await lab.openModules(frame);
await installApp(frame, 'calendrier');
await lab.settle(frame);
await page.keyboard.press('Escape');
await frame.locator('.mod').waitFor({ state: 'hidden' });
await restart();
await frame.locator('.ex').waitFor({ state: 'visible' });

say('--- 1. un agenda « Projet », trois événements, la vue Gantt ---');
await frame.locator('.btn.primary').click();
await frame.locator('.menu').waitFor();
await frame.locator('.menu-item', { hasText: fr ? /^Agenda/ : /^Calendar/ }).first().click();
let app = await lab.appFrame(APP_URL);
const win = app.locator('#app-agenda-window');
await win.locator('#agenda-name').waitFor({ timeout: 20000 });
await win.locator('#agenda-name').fill('Projet');
if (await win.locator('#agenda-examples').count() && await win.locator('#agenda-examples').isChecked()) await win.locator('#agenda-examples').uncheck();
await win.locator('.pp-modal-primary').click();
await win.locator('.pp-modal-box').waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {});
await page.waitForTimeout(1500);
const agenda = (await rowsOf('Calendrier_Agendas'))[0];
const TITRE = fr ? 'Atelier de restitution des travaux' : 'Findings workshop for the works';
const jour = await frame.evaluate(() => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(1); return Math.floor(d.getTime() / 1000); });
const DAY = 86400;
const at = (numero, heure = 0) => jour + (numero - 1) * DAY + heure * 3600;
await frame.evaluate(async ([agendaId, titre, a, b, c, d, e, f]) => {
  await grist.docApi.applyUserActions([['BulkAddRecord', 'Calendrier_Events', [null, null, null], { Agenda: [agendaId, agendaId, agendaId], Title: [titre, 'Rédaction', 'Cadrage'], Start: [a, c, e], End: [b, d, f] }]]);
}, [agenda.id, TITRE, at(10, 9), at(10, 18), at(14, 9), at(20, 18), at(3, 9), at(5, 18)]);
await restart();
app = await lab.appFrame(APP_URL);
await app.locator('#app-views').waitFor({ timeout: 20000 });
await app.locator('body').press('6');
await app.locator('.cal-gantt-barre').first().waitFor({ timeout: 20000 });
const avecPoignees = (await app.locator('.cal-gantt-poignee').count()) > 0;
check('le kit monté a les poignées du correctif 0011 (sinon cet essai ne mesure rien)', avecPoignees, 'lancer avec une copie de l\'app dont kit/ est le kit corrigé');
if (!avecPoignees) { await lab.browser.close(); process.exit(1); }
await lab.fitPanel(frame, 700, 400);
await page.waitForTimeout(1200);

say('--- 2. à 700 × 400 : le titre long en entier à côté de sa barre, deux poignées par barre ---');
const label = app.locator('.cal-gantt-ligne:has(.cal-gantt-barre[data-id="1"]) .cal-gantt-etiquette');
check('le titre d\'une barre d\'un jour est posé à côté d\'elle', await label.isVisible(), await label.count());
check('le titre est lu en entier', (await label.innerText()) === TITRE && await label.evaluate(e => e.scrollWidth <= e.clientWidth), await label.innerText());
check('chaque barre a ses deux poignées (3 barres, 6 poignées)', (await app.locator('.cal-gantt-barre .cal-gantt-poignee').count()) === 6, await app.locator('.cal-gantt-poignee').count());
await lab.shotPanel(run, '1-titre-a-cote', frame);

say('--- 3. tirer les poignées : Début et Fin s\'écrivent, Annuler les remet ---');
const row = id => rowsOf('Calendrier_Events').then(rows => rows.find(r => r.id === id));
const redactionId = (await rowsOf('Calendrier_Events')).find(r => r.Title === 'Rédaction').id;
const center = async locator => { const b = await locator.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
const drag = async (id, edge, numero) => {
  const handle = await center(app.locator(`.cal-gantt-barre[data-id="${id}"] .cal-gantt-poignee-${edge}`));
  const target = await center(app.locator(`.cal-gantt-ligne:has(.cal-gantt-barre[data-id="${id}"]) .cal-gantt-case[data-jour$="-${String(numero).padStart(2, '0')}"]`));
  await page.mouse.move(handle.x, handle.y);
  await page.mouse.down();
  await page.mouse.move(target.x, target.y, { steps: 6 });
  await page.mouse.up();
};
const refusAvant = refused().length;
await drag(redactionId, 'fin', 22);
const apresFin = await until(async () => { const r = await row(redactionId); return r.End !== at(20, 18) ? r : null; });
check('la poignée de droite : la Fin passe au 22 à la même heure, le Début ne bouge pas', apresFin?.End === at(22, 18) && apresFin?.Start === at(14, 9), apresFin);
await app.locator(`.cal-gantt-barre[data-id="${redactionId}"]`).waitFor();
await page.waitForTimeout(800);
await drag(redactionId, 'debut', 12);
const apresDebut = await until(async () => { const r = await row(redactionId); return r.Start !== at(14, 9) ? r : null; });
check('la poignée de gauche : le Début passe au 12 à la même heure, la Fin ne bouge pas', apresDebut?.Start === at(12, 9) && apresDebut?.End === at(22, 18), apresDebut);
await lab.shotPanel(run, '2-poignees-tirees', frame);
await page.waitForTimeout(800);
await app.locator('#app-undo').click();
await until(async () => (await row(redactionId)).Start === at(14, 9));
await page.waitForTimeout(800);
await app.locator('#app-undo').click();
const remis = await until(async () => { const r = await row(redactionId); return r.End === at(20, 18) && r.Start === at(14, 9) ? r : null; });
check('Annuler deux fois remet le Début et la Fin d\'origine', Boolean(remis), await row(redactionId));
check('aucune fiche ouverte par ces gestes', (await app.locator('.app-bubble[role="dialog"]').count()) === 0);

say('--- 4. au clavier ---');
await app.locator('.cal-gantt-barre[data-id="' + redactionId + '"]').focus();
await page.keyboard.press('Shift+ArrowRight');
const clavierFin = await until(async () => { const r = await row(redactionId); return r.End !== at(20, 18) ? r : null; });
check('Maj + → : la Fin avance d\'un jour', clavierFin?.End === at(21, 18) && clavierFin?.Start === at(14, 9), clavierFin);
await page.waitForTimeout(800);
await app.locator('.cal-gantt-barre[data-id="' + redactionId + '"]').focus();
await page.keyboard.press('Shift+Alt+ArrowLeft');
const clavierDebut = await until(async () => { const r = await row(redactionId); return r.Start !== at(14, 9) ? r : null; });
check('Maj + Alt + ← : le Début recule d\'un jour', clavierDebut?.Start === at(13, 9) && clavierDebut?.End === at(21, 18), clavierDebut);
await lab.shotPanel(run, '3-clavier', frame);
check('aucun refus du courtier, aucune erreur de l\'app', refused().length === refusAvant && errors.length === 0, { refus: refused(), errors });
await lab.browser.close();
