// Le circuit de validation de Calendrier+ (0.72.0, choix du porteur du 04/12 : « Un groupe par établissement ») DANS GFS, mesuré dans la copie de GFS (consignes/TESTER-AVEC-GFS.md) : la
// vraie app, dans un vrai Grist (grist-static), à 700 × 400, à la vraie souris. À copier dans `prototype/labo/` d'une copie de GFS où `prototype/apps/calendrier` est un lien vers ce dépôt.
//   1. Le modèle PUI naît en deux étapes (réglages, valeur d'étape dans les choix du statut) ; chaque geste passe le courtier.
//   2. Un agenda d'avant la 0.72.0 (une étape, la valeur absente des choix) : « Deux étapes » envoie un ModifyColumn seul dans son lot ; ce que le courtier en fait est dit.
//   3. « Valider » : Status et « Modéré par » dans le même lot ; dans GFS, aucune formule : Calendrier+ écrit la personne que GFS dit. « Publier » ajoute la seconde ligne.
//   4. La fiche dit les deux décisions ; « Une étape » puis « Deux étapes » : les réglages seuls.
// LAB_LANG=fr|en ; LAB_SANS_ADRESSE=1 : la création seule, pour une personne dont GFS ne connaît pas l'adresse (consigne 012).
import { startLab } from './lab-setup.mjs';
import { say, check } from './lab-common.mjs';
import { installApp } from './lab-gestes.mjs';

const lang = process.env.LAB_LANG || 'fr';
const run = `calendrier-circuit-${lang}`;
const V = 'Validé par l\'établissement';
const APP_URL = /(apps\/calendrier|grist-widget-calendar-plus)\//;
const KNOWN = /Applying inline style violates|Refused to apply inline style because it violates|no access tokens|getAccessToken|CommStub method failed: fetchTable/;
const MENU = lang === 'fr' ? 'Depuis un modèle…' : 'From a template…';
const APP = lang === 'fr' ? 'Calendrier+' : 'Calendar+';
const FIRST = lang === 'fr' ? 'Agenda d\'événements innovation' : 'Innovation events calendar';

// LAB_SANS_ADRESSE=1 : une personne dont GFS ne connaît pas l'adresse (consigne 012 de GFS, points 1 et 2) ; l'essai s'arrête après la création de l'agenda.
const anonymous = Boolean(process.env.LAB_SANS_ADRESSE);
const lab = await startLab({ lang, ...(anonymous ? {} : { user: { Email: 'ana@exemple.org', Name: 'Ana', IsLoggedIn: true, UserID: 101 } }) });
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
const columnOf = (table, colId) => frame.evaluate(async ([name, id]) => {
  const tables = await grist.docApi.fetchTable('_grist_Tables');
  const columns = await grist.docApi.fetchTable('_grist_Tables_column');
  const ref = tables.id[tables.tableId.indexOf(name)];
  const at = columns.id.findIndex((_, i) => columns.parentId[i] === ref && columns.colId[i] === id);
  return at < 0 ? null : { id, isFormula: columns.isFormula[at], formula: columns.formula[at], widgetOptions: columns.widgetOptions[at], label: columns.label[at] };
}, [table, colId]);
const choicesOf = async () => JSON.parse((await columnOf('Calendrier_Events', 'Status')).widgetOptions || '{}').choices ?? [];
const moderation = async () => JSON.parse((await rowsOf('Calendrier_Agendas'))[0].Settings).moderation;
const row = async title => (await rowsOf('Calendrier_Events')).find(r => r.Title === title);
const refused = () => warnings.filter(text => /applyUserActions|refus/i.test(text));
const toast = async () => ((await frame.locator('#toast').isVisible()) ? (await frame.locator('#toast').innerText()).replace(/\s+/g, ' ') : '');

// Installer Calendrier+, puis « Nouveau › Depuis un modèle › Agenda d'événements innovation ».
await restart();
await lab.openModules(frame);
await installApp(frame, 'calendrier');
await lab.settle(frame);
await page.keyboard.press('Escape');
await frame.locator('.mod').waitFor({ state: 'hidden' });
await restart();
await frame.locator('.ex').waitFor({ state: 'visible' });
const gallery = frame.locator('.mod.tp');
await frame.locator('.btn.primary').click();
await frame.locator('.menu-item', { hasText: MENU }).click();
await gallery.waitFor({ state: 'visible' });
await gallery.locator('.tp-chip', { hasText: APP }).click();
await gallery.locator('.tp-card', { hasText: FIRST }).first().click();
await gallery.locator('[data-act="create"]').click();
let app = await lab.appFrame(APP_URL);
const agendaWindow = () => app.locator('#app-agenda-window');
await agendaWindow().waitFor({ state: 'visible', timeout: 30000 });
if (!(await agendaWindow().locator('#agenda-examples').isChecked())) await agendaWindow().locator('#agenda-examples').check();
await agendaWindow().locator('.pp-modal-primary').click();
await until(async () => (await rowsOf('Calendrier_Events'))?.length > 10, 30000);

// 1. Le modèle naît en deux étapes.
say('réglages :', await moderation());
check('le modèle PUI naît en deux étapes : `validated` et `establishment` (Organizer) dans les réglages', (await moderation()).validated === V && (await moderation()).establishment === 'Organizer', await moderation());
check('la valeur d\'étape est un choix du statut', (await choicesOf()).includes(V), await choicesOf());
check('le courtier n\'a rien refusé à la création (ni les pages : GFS les range, consigne 011)', refused().length === 0 && (await toast()) === '', { refus: refused(), phrase: await toast() });

if (anonymous) {
  const events = await columnOf('Calendrier_Events', 'Participation_By');
  check('sans adresse connue : l\'agenda à Action naît, sans la colonne d\'aide `user.Email` (consigne 012)', (await rowsOf('Calendrier_Agendas'))?.length === 1 && !events, events);
  check('aucune erreur de l\'app', errors.length === 0, errors);
  await lab.browser.close();
  process.exit(0);
}

// 2. Un agenda d'avant la 0.72.0 : une étape, la valeur absente des choix (posé par GFS, qui a l'accès complet), puis « Deux étapes ».
const settings = JSON.parse((await rowsOf('Calendrier_Agendas'))[0].Settings);
const { validated, establishment, ...one } = settings.moderation;
const status = await columnOf('Calendrier_Events', 'Status');
const options = JSON.parse(status.widgetOptions);
await frame.evaluate(async actions => grist.docApi.applyUserActions(actions), [
  ['UpdateRecord', 'Calendrier_Agendas', 1, { Settings: JSON.stringify({ ...settings, moderation: one }) }],
  ['ModifyColumn', 'Calendrier_Events', 'Status', { widgetOptions: JSON.stringify({ ...options, choices: options.choices.filter(c => c !== V) }) }]]);
await frame.locator('#floater-files').click();
await frame.locator('.ls-row', { hasText: FIRST }).first().dblclick();
await page.waitForTimeout(2500);
app = await lab.appFrame(APP_URL);
const win = app.locator('#app-moderation-window');
const item = title => win.locator('.trash-item', { hasText: title });
await app.locator('#app-moderate').click();
await win.locator('.pp-modal-box').waitFor();
check('rouvert : une étape, « Publier » sur les événements proposés', (await item('Fresque du numérique').locator('[data-moderate="publish"]').count()) === 1 && (await win.locator('.mod-step').count()) === 0);
const beforeTwo = warnings.length;
await win.locator('[data-moderate="two-steps"]').click();
await page.waitForTimeout(2500);
const why = (await win.locator('.app-ui-why').isVisible()) ? await win.locator('.app-ui-why').innerText() : '';
const notice = (await app.locator('.app-notice').isVisible()) ? await app.locator('.app-notice').innerText() : '';
say('« Deux étapes » sur un agenda d\'avant :', { choix: await choicesOf(), reglages: await moderation(), raison: why, avis: notice, avertissements: warnings.slice(beforeTwo) });
const accepted = (await choicesOf()).includes(V);
check('« Deux étapes » : soit le courtier accepte le ModifyColumn seul et les réglages suivent, soit l\'app dit quoi faire et rien ne change',
  accepted ? (await moderation()).validated === V : (await moderation()).validated === undefined && /Grist n'a pas laissé ajouter|did not let the app add/.test(why + notice), { accepted, why, notice });
if (!accepted) {
  // Le chemin de la personne : ajouter le choix dans Grist, puis réessayer.
  await frame.evaluate(async actions => grist.docApi.applyUserActions(actions), [['ModifyColumn', 'Calendrier_Events', 'Status', { widgetOptions: JSON.stringify(options) }]]);
  await page.waitForTimeout(1500);
  await win.locator('[data-moderate="two-steps"]').click();
  await until(async () => (await moderation()).validated === V);
}
check('deux étapes : « Valider » sur les événements proposés', await until(async () => (await item('Fresque du numérique').locator('[data-moderate="validate"]').count()) === 1));
await lab.shotPanel(run, '1-deux-etapes', frame);

// 3. « Valider », puis « Publier ».
const beforeDecide = warnings.length;
await item('Fresque du numérique').locator('[data-moderate="validate"]').click();
const validatedRow = await until(async () => { const r = await row('Fresque du numérique'); return r?.Status === V && r.ReviewedBy ? r : null; });
say('après « Valider » :', { Status: validatedRow?.Status, ReviewedBy: validatedRow?.ReviewedBy, avertissements: warnings.slice(beforeDecide) });
const review = await columnOf('Calendrier_Events', 'ReviewedBy');
say('colonne :', review);
check('« Modéré par » naît sans formule (dans GFS, une app ne pose pas de formule), marquée', Boolean(review) && !review.formula && JSON.parse(review.widgetOptions).calProvenance === 'reviewed', review);
check('Calendrier+ y écrit la personne que GFS dit', /^Validé par l'établissement · .*ana@exemple\.org/.test(validatedRow?.ReviewedBy ?? ''), validatedRow?.ReviewedBy);
check('aucune marque sur les lignes déjà décidées (pas de formule à protéger)', (await rowsOf('Calendrier_Events')).filter(r => r.Status === 'Publié').every(r => !r.ReviewedBy));
await item('Fresque du numérique').locator('[data-moderate="publish"]').click();
const published = await until(async () => { const r = await row('Fresque du numérique'); return r?.Status === 'Publié' ? r : null; });
check('« Publier » ajoute la seconde ligne', (published?.ReviewedBy ?? '').split('\n').length === 2 && published.ReviewedBy.split('\n')[1].startsWith('Publié · '), published?.ReviewedBy);
check('le courtier n\'a refusé aucune décision', warnings.slice(beforeDecide).filter(text => /applyUserActions|refus/i.test(text)).length === 0, warnings.slice(beforeDecide));
await lab.shotPanel(run, '2-decisions', frame);

// 4. « Une étape », puis « Deux étapes » : les réglages seuls ; la fiche dit les décisions.
const unit = (await moderation()).establishment;
await win.locator('[data-moderate="one-step"]').click();
check('« Une étape » : le circuit sort des réglages, l\'établissement reste', await until(async () => !('validated' in (await moderation())) && (await moderation()).establishment === unit), await moderation());
await win.locator('[data-moderate="two-steps"]').click();
check('« Deux étapes » : de retour, sans ModifyColumn (la valeur est déjà un choix)', await until(async () => (await moderation()).validated === V), await moderation());
await page.keyboard.press('Escape');
await app.locator('body').press('5');
await app.locator('.cal-agenda-ligne, .cal-agenda-carte, .cal-carte, .cal-evt', { hasText: 'Fresque du numérique' }).first().click();
const card = app.locator('.app-event-card');
await card.waitFor();
const lines = await until(async () => { const texts = await card.locator('[data-review]').allInnerTexts(); return texts.length === 2 ? texts : null; });
say('fiche :', lines);
check('la fiche dit les deux décisions (rôle donné par GFS : administration, ou inconnu)', Array.isArray(lines) && lines[0].startsWith(`${V} : `) && lines[1].startsWith('Publié : '), lines);
await lab.shotPanel(run, '3-fiche', frame);
check('aucune erreur de l\'app', errors.length === 0, errors);
await lab.browser.close();
