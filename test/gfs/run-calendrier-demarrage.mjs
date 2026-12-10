// Le démarrage d'un calendrier (retour d'Antoine du 10/12/2026), mesuré dans la copie de GFS (consignes/TESTER-AVEC-GFS.md) : la vraie app, dans un vrai Grist (grist-static), à 700 × 400, à la vraie souris,
// avec la barre de GFS aux quatre bords (règle T-13 de docs/recette.md).
// À copier dans `prototype/labo/` d'une copie de GFS où `apps/calendrier` est un lien vers ce dépôt.
//   1. Un document avec une table « Notes_GFS » (un texte, un auteur, deux colonnes de date), sans agenda : « Nouveau › Agenda », la fenêtre « Nouvel agenda » s'ouvre ; « Annuler » : le démarrage vient.
//   2. L'étape de la table, puis celle des colonnes : Début à choisir ; « Afficher le calendrier » sans Début nomme le champ (« Choisissez une colonne pour le champ « Début ». », rien de « {role} ») ;
//      le clavier va au champ ; rien n'est écrit.
//   3. Un Début choisi : l'aperçu montre les lignes, « Afficher le calendrier » écrit les réglages, le calendrier lit la table.
//   4. La fenêtre tient dans le cadre (700 × 400), boutons compris, aux deux étapes.
import { startLab } from './lab-setup.mjs';
import { say, check } from './lab-common.mjs';
import { closeModules, installApp } from './lab-gestes.mjs';

const lang = process.env.LAB_LANG || 'fr';
const run = `calendrier-demarrage-${lang}`;
const WORDS = lang === 'fr'
  ? { agenda: /^Agenda/, cancel: 'Annuler', missing: 'Choisissez une colonne pour le champ « Début ».', heading: 'Où sont vos événements ?', ready: 'Calendrier prêt' }
  : { agenda: /^Calendar/, cancel: 'Cancel', missing: 'Choose a column for the "Start" field.', heading: 'Where are your events?', ready: 'Calendar ready' };
const APP_URL = /(apps\/calendrier|grist-widget-calendar-plus)\//;
const lab = await startLab({ lang });
const { page } = lab;
const errors = [];
const KNOWN = /Applying inline style violates|Refused to apply inline style because it violates|no access tokens|getAccessToken/;
page.on('console', message => { if (message.type() === 'error' && !KNOWN.test(message.text())) errors.push(`${message.text().slice(0, 200)} (${message.location().url || ''})`); });
page.on('pageerror', error => errors.push(error.message));
await lab.fitPanel(undefined, 700, 400);
const frame = lab.frame;
await frame.waitForFunction(() => document.body.dataset.gfsFirstRun === 'done', null, { timeout: 30000 }).catch(() => {});
await closeModules(page, frame);
const settle = () => page.waitForTimeout(400);
// La fenêtre et son pied dans le cadre de l'app (700 × 400), sans rien de coupé.
const fits = () => app.evaluate(() => {
  const box = document.querySelector('#app-start-window .pp-modal-box').getBoundingClientRect();
  const foot = document.querySelector('#app-start-window .pp-modal-actions').getBoundingClientRect();
  return { ok: box.top >= 0 && box.left >= 0 && box.bottom <= innerHeight + 1 && box.right <= innerWidth + 1 && foot.bottom <= innerHeight + 1, box: [box.top, box.left, box.bottom, box.right], inner: [innerWidth, innerHeight], foot: foot.bottom };
});
const tablesOf = () => frame.evaluate(async () => (await grist.docApi.listTables()).map(String));

say('--- le document : une table « Notes_GFS » à deux colonnes de date, aucun agenda ; Calendrier+ installée ---');
const jour = Math.floor(Date.now() / 86400000) * 86400;
await frame.evaluate(async minuit => {
  await grist.docApi.applyUserActions([['AddTable', 'Notes_GFS', [{ id: 'Note', type: 'Text' }, { id: 'Auteur', type: 'Text' }, { id: 'Cree_le', type: 'DateTime:Europe/Paris' }, { id: 'Modifie_le', type: 'DateTime:Europe/Paris' }]]]);
  await grist.docApi.applyUserActions([['BulkAddRecord', 'Notes_GFS', [null, null, null], { Note: ['Point budget', 'Revue du plan', 'Idée en vrac'], Auteur: ['Claire', 'Paul', 'Claire'], Cree_le: [minuit + 9 * 3600, minuit + 11 * 3600, 0], Modifie_le: [0, 0, 0] }]]);
}, jour);
await lab.openModules(frame);
await installApp(frame, 'calendrier');
await lab.settle(frame);
await closeModules(page, frame);
await frame.locator('.btn.primary').click();
await frame.locator('.menu').waitFor();
await frame.locator('.menu-item', { hasText: WORDS.agenda }).first().click();
const app = await lab.appFrame(APP_URL);
await app.locator('#agenda-name').waitFor({ timeout: 20000 });
const nouvel = app.locator('#app-agenda-window');
check('« Nouveau › Agenda » ouvre la fenêtre « Nouvel agenda »', await nouvel.locator('.pp-modal-box').isVisible(), await nouvel.count());

say('--- 1. « Annuler » : le démarrage vient, à l\'étape de la table ---');
await nouvel.locator('.pp-modal-cancel, [data-close], .app-win-cancel, button:has-text("' + WORDS.cancel + '")').first().click();
await settle();
const start = app.locator('#app-start-window');
await start.locator('.pp-modal-box').waitFor({ state: 'visible', timeout: 20000 }).catch(() => {});
check('le démarrage s\'ouvre quand « Nouvel agenda » est annulé', await start.locator('.pp-modal-box').isVisible(), await start.count());
check('« Colonnes et attributs » ne s\'ouvre pas à sa place', !(await app.locator('#app-setup-window .pp-modal-box').isVisible()), await app.locator('#app-setup-window .pp-modal-box').isVisible());
const texte1 = await start.innerText();
check(`l'étape de la table se lit (« ${WORDS.heading} »)`, texte1.includes(WORDS.heading), texte1.slice(0, 120));
check('une table de la personne est proposée, choisie', (await start.locator('.start-table[aria-checked="true"]').count()) === 1, await start.locator('.start-table').allInnerTexts());
const fit1 = await fits();
check('étape 1 : la fenêtre et ses boutons tiennent dans le cadre', fit1.ok, fit1);
await lab.shotPanel(run, '1-etape-table', app);

say('--- 2. l\'étape des colonnes : Début à choisir, le refus nomme le champ ---');
await start.locator('.start-table[data-table="Notes_GFS"]').click();
await start.locator('#start-ok').click();
await start.locator('#start-col-start').waitFor({ timeout: 10000 });
check('Début est à choisir (deux colonnes de date)', (await start.locator('#start-col-start').inputValue()) === '', await start.locator('#start-col-start').inputValue());
await start.locator('#start-ok').click({ force: true });
await settle();
const pied = await start.locator('.app-win-note').innerText();
check(`le pied nomme le champ : « ${WORDS.missing} »`, pied === WORDS.missing, pied);
check('aucun « {role} » à l\'écran', !(await start.innerText()).includes('{'), await start.innerText());
check('le champ Début est cerclé et reçoit le clavier', (await start.locator('#start-col-start').getAttribute('aria-invalid')) === 'true' && (await app.evaluate(() => document.activeElement?.id)) === 'start-col-start', await app.evaluate(() => document.activeElement?.id));
check('rien n\'est écrit : pas de table Calendrier_ dans le document', !(await tablesOf()).some(name => /^Calendrier_/.test(name)), await tablesOf());
const fit2 = await fits();
check('étape 2 : la fenêtre et ses boutons tiennent dans le cadre', fit2.ok, fit2);
await lab.shotPanel(run, '2-refus', app);

say('--- 3. un Début choisi : l\'aperçu, puis « Afficher le calendrier » ---');
await start.locator('#start-col-title').selectOption('Note');
await start.locator('#start-col-start').selectOption('Cree_le');
await settle();
check('l\'aperçu montre la première ligne', (await start.locator('.start-preview').innerText()).includes('Point budget'), await start.locator('.start-preview').innerText());
await lab.shotPanel(run, '3-apercu', app);
await start.locator('#start-ok').click();
await start.locator('.pp-modal-box').waitFor({ state: 'hidden', timeout: 20000 }).catch(() => {});
await settle();
await settle();
check('la fenêtre se ferme', !(await start.locator('.pp-modal-box').isVisible()), await start.locator('.pp-modal-box').isVisible());
check('le calendrier lit la table : l\'événement du jour est là', (await app.locator('.cal-evt, .cal-bloc, .cal-carte').filter({ hasText: 'Point budget' }).count()) >= 1, await app.locator('#calendar').innerText().catch(() => ''));
check(`l'avis dit « ${WORDS.ready} »`, (await app.locator('.app-notice').innerText()).includes(WORDS.ready), await app.locator('.app-notice').innerText());
await lab.shotPanel(run, '4-calendrier-pret', app);

say('--- 4. la console ---');
check('aucune erreur dans la console', errors.length === 0, errors.slice(0, 4));
await lab.close?.();
process.exit(0);
