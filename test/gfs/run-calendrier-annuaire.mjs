// Consigne 019 de GFS (« Jamais d'impasse »), mesurée dans la copie de GFS (consignes/TESTER-AVEC-GFS.md) : la vraie app, dans un vrai Grist (grist-static), à 700 × 400, à la vraie souris.
// À copier dans `prototype/labo/` d'une copie de GFS où `apps/calendrier` est un lien vers ce dépôt.
//   1. Un document sans annuaire : « Colonnes et attributs › Nouvel attribut », la carte « Personne » grisée, sa phrase, et le bouton « Créer un annuaire » dessous.
//   2. Le bouton : la fenêtre « Nouvel annuaire » de GFS s'ouvre par-dessus l'app ; « Annuler » : rien n'est écrit, la carte reste grisée, l'app ne dit rien de plus.
//   3. Le bouton, la fenêtre remplie, la table acceptée : l'annuaire naît, l'attribut « Personne » est choisi, son réglage propose l'annuaire neuf.
import { startLab } from './lab-setup.mjs';
import { say, check } from './lab-common.mjs';
import { closeModules, installApp } from './lab-gestes.mjs';

const lang = process.env.LAB_LANG || 'fr';
const run = `calendrier-annuaire-${lang}`;
const WORDS = lang === 'fr' ? { agenda: /^Agenda/, create: 'Créer un annuaire', lieu: 'Personne' } : { agenda: /^Calendar/, create: 'Create a directory', lieu: 'Person' };
const APP_URL = /(apps\/calendrier|grist-widget-calendar-plus)\//;
const NAME = 'Annuaire de l’établissement';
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
const tablesOf = () => frame.evaluate(async () => (await grist.docApi.listTables()).map(String));
const annuaires = async () => ((await tablesOf()).includes('GFS_Directories') ? frame.evaluate(async () => (await grist.docApi.fetchTable('GFS_Directories')).id.length) : 0);

say('--- le document : une table de personnes, aucun annuaire ; Calendrier+ installée ; un agenda créé par la fenêtre « Nouvel agenda » ---');
await frame.evaluate(async () => {
  await grist.docApi.applyUserActions([['AddTable', 'Personnes', [{ id: 'Nom', type: 'Text' }, { id: 'Email', type: 'Text' }]]]);
  await grist.docApi.applyUserActions([['BulkAddRecord', 'Personnes', [null, null, null], { Nom: ['Ariane Voisin', 'Camille Durand', 'Léo Marin'], Email: ['ariane@ex.test', 'camille@ex.test', 'leo@ex.test'] }]]);
});
await lab.openModules(frame);
await installApp(frame, 'calendrier');
await lab.settle(frame);
await closeModules(page, frame);
await frame.locator('.btn.primary').click();
await frame.locator('.menu').waitFor();
await frame.locator('.menu-item', { hasText: WORDS.agenda }).first().click();
let app = await lab.appFrame(APP_URL);
await app.locator('#agenda-name').waitFor({ timeout: 20000 });
await app.locator('#agenda-name').fill('Réunions');
await app.locator('#app-agenda-window .pp-modal-primary').click();
await app.locator('#app-agenda-window .pp-modal-box').waitFor({ state: 'hidden', timeout: 20000 }).catch(() => {});
await settle();
await settle();
check('le document n\'a aucun annuaire', (await annuaires()) === 0, await tablesOf());

say('--- 1. la carte « Personne » grisée et son bouton ---');
if (!(await app.locator('#side').isVisible())) await app.click('#app-side-toggle');
const tete = app.locator('.side-section[data-key="agendas"] .side-head[aria-expanded="false"]');
if (await tete.count()) await tete.click();
const ouvert = app.locator('.side-agenda-line[data-open="true"] .side-more');
await (await ouvert.count() ? ouvert : app.locator('.side-agenda-line .side-more').first()).click();
await app.locator('#side-agenda-menu [data-id="columns"]').click();
const fenetre = app.locator('#app-setup-window');
await fenetre.locator('.pp-modal-box').waitFor();
await fenetre.locator('[data-card="new"]').click();
const carte = fenetre.locator('.setup-detail .attr-card[data-kind="person"]');
await carte.click({ force: true });
const action = fenetre.locator('#setup-detail-action');
await action.waitFor({ state: 'visible', timeout: 10000 }).catch(() => {});
check('la carte « Personne » est grisée (jamais retirée)', (await carte.count()) === 1 && (await carte.getAttribute('aria-disabled')) === 'true', await carte.getAttribute('aria-disabled'));
check(`le bouton « ${WORDS.create} » est là, dégrisé`, (await action.isVisible()) && (await action.innerText()).trim() === WORDS.create && (await action.getAttribute('aria-disabled')) !== 'true', (await action.count()) ? await action.innerText() : 'aucun bouton');
await lab.shotPanel(run, '1-carte-grisee-bouton', app);

say('--- 2. le bouton, puis « Annuler » dans la fenêtre de GFS ---');
const setup = frame.locator('.mod.an-set');
const rowsOf = table => frame.evaluate(async name => { const data = await grist.docApi.fetchTable(name); const keys = Object.keys(data).filter(key => key !== 'manualSort'); return data.id.map((id, i) => Object.fromEntries(keys.map(key => [key, data[key][i]]))); }, table);
await action.click();
await setup.waitFor({ state: 'visible', timeout: 15000 });
check('« Nouvel annuaire » s\'ouvre par-dessus l\'app', await setup.isVisible(), await setup.count());
await lab.shotPanel(run, '2-fenetre-de-gfs', frame);
await setup.locator('[data-fk="set-cancel"]').click();
await setup.waitFor({ state: 'hidden' });
await settle();
check('« Annuler » : aucun annuaire n\'est écrit', (await annuaires()) === 0, await annuaires());
check('la carte reste grisée et le bouton reste là, sans autre phrase d\'erreur', (await carte.getAttribute('aria-disabled')) === 'true' && (await action.isVisible()), await carte.getAttribute('aria-disabled'));

say('--- 3. le bouton, la fenêtre remplie, la table acceptée ---');
const pickRow = async text => {
  const exact = frame.locator(`[data-fk="pick-use:${text}"]`);
  await ((await exact.count()) ? exact : frame.locator('.wk-item', { hasText: text })).first().click();
  await page.waitForTimeout(150);
};
await action.click();
await setup.waitFor({ state: 'visible', timeout: 15000 });
await setup.locator('[data-fk="set-name"]').click();
await page.keyboard.type(NAME);
await setup.locator('[data-fk="pt"]').click();
await pickRow('Personnes');
await setup.locator('[data-fk="pc:name"]').click();
await pickRow('Nom');
await setup.locator('[data-fk="pc:email"]').click();
await pickRow('Email');
await setup.locator('[data-fk="set-save"]').click();
await frame.locator('.mod.ask').waitFor({ state: 'visible' });
await frame.locator('[data-fk="ask-yes"]').click();
await setup.waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {});
await settle();
await settle();
check('l\'annuaire est né : une ligne dans GFS_Directories', (await annuaires()) === 1, await annuaires());
// Depuis la 0.91.0, la personne reprend ce qu'elle voulait : l'attribut « Personne » est choisi, son réglage s'ouvre, sans un second clic sur la carte.
const detail = fenetre.locator('.setup-detail');
await detail.locator('.attr-card').first().waitFor({ state: 'detached', timeout: 10000 }).catch(() => {});
const reglage = (await detail.count()) ? await detail.innerText() : '';
check('l\'attribut voulu est choisi : son réglage est ouvert, sans rouvrir la fenêtre ni recliquer la carte', !(await detail.locator('.attr-card').count()) && reglage.length > 0, reglage.slice(0, 200));
check('le réglage propose l\'annuaire que GFS vient de dire', reglage.includes(NAME) || reglage.includes('Personnes'), reglage.slice(0, 200));
await lab.shotPanel(run, '3-attribut-choisi', app);
check('aucune ligne n\'a été écrite dans `Personnes` par Calendrier+', (await rowsOf('Personnes')).length === 3, (await rowsOf('Personnes')).length);
check('aucune erreur dans la console', errors.length === 0, errors.slice(0, 4));
await lab.close?.();
process.exit(0);
