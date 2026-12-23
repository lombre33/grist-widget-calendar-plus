// Consigne 023 de GFS (« Créer la table des lieux » a son bouton), mesurée dans la copie de GFS (consignes/TESTER-AVEC-GFS.md) : la vraie app, dans un vrai Grist, à 700 × 400, à la
// vraie souris. À copier dans `prototype/labo/` d'une copie de GFS où `apps/calendrier` est un lien vers ce dépôt.
//   1. Un document sans table des lieux : « Colonnes et attributs › Nouvel attribut », la carte « Lieu » grisée, sa phrase, et le bouton « Créer la table des lieux » dessous.
//   2. Le bouton, puis « Annuler » dans la fenêtre de GFS : rien n'est écrit, la carte reste grisée, l'app ne dit rien de plus.
//   3. Le bouton, « Créer la table », l'accord : la table naît, et la personne reprend « Lieu » avec elle.
import { startLab } from './lab-setup.mjs';
import { say, check } from './lab-common.mjs';
import { closeModules, installApp } from './lab-gestes.mjs';

const lang = process.env.LAB_LANG || 'fr';
const run = `calendrier-lieux-${lang}`;
const WORDS = lang === 'fr' ? { agenda: /^Agenda/, create: 'Créer la table des lieux', name: 'Salle' } : { agenda: /^Calendar/, create: 'Create the places table', name: 'Room' };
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
const settle = () => page.waitForTimeout(500);
const tablesOf = () => frame.evaluate(async () => (await grist.docApi.listTables()).map(String));

say('--- Calendrier+ installée ; un agenda créé par la fenêtre « Nouvel agenda » ; aucune table des lieux ---');
await lab.openModules(frame);
await installApp(frame, 'calendrier');
await lab.settle(frame);
await closeModules(page, frame);
await frame.locator('.btn.primary').click();
await frame.locator('.menu').waitFor();
await frame.locator('.menu-item', { hasText: WORDS.agenda }).first().click();
const app = await lab.appFrame(APP_URL);
await app.locator('#agenda-name').waitFor({ timeout: 20000 });
await app.locator('#agenda-name').fill('Réunions');
await app.locator('#app-agenda-window .pp-modal-primary').click();
await app.locator('#app-agenda-window .pp-modal-box').waitFor({ state: 'hidden', timeout: 20000 }).catch(() => {});
await settle();
check('le document n\'a pas de table des lieux', !(await tablesOf()).includes('Directory_Places'), await tablesOf());

say('--- 1. la carte « Lieu » grisée et son bouton ---');
if (!(await app.locator('#side').isVisible())) await app.click('#app-side-toggle');
const tete = app.locator('.side-section[data-key="agendas"] .side-head[aria-expanded="false"]');
if (await tete.count()) await tete.click();
const ouvert = app.locator('.side-agenda-line[data-open="true"] .side-more');
await (await ouvert.count() ? ouvert : app.locator('.side-agenda-line .side-more').first()).click();
await app.locator('#side-agenda-menu [data-id="columns"]').click();
const fenetre = app.locator('#app-setup-window');
await fenetre.locator('.pp-modal-box').waitFor();
await fenetre.locator('[data-card="new"]').click();
const carte = fenetre.locator('.setup-detail .attr-card[data-kind="place"]');
await settle();
await carte.click({ force: true });
const action = fenetre.locator('#setup-detail-action');
await action.waitFor({ state: 'visible', timeout: 10000 }).catch(() => {});
check('la carte « Lieu » est grisée (jamais retirée)', (await carte.getAttribute('aria-disabled')) === 'true', await carte.getAttribute('aria-disabled'));
check(`le bouton « ${WORDS.create} » est là, dégrisé`, (await action.isVisible()) && (await action.innerText()).trim() === WORDS.create && (await action.getAttribute('aria-disabled')) !== 'true', await action.innerText().catch(() => null));
await lab.shotPanel(run, '1-carte-grisee-bouton', app);

say('--- 2. le bouton, puis « Annuler » dans la fenêtre de GFS ---');
const nom = frame.locator('[data-fk="nt-name"]');
await action.click();
await nom.waitFor({ state: 'visible', timeout: 15000 });
check('« Créer la table des lieux » de GFS s\'ouvre par-dessus l\'app', await nom.isVisible());
await lab.shotPanel(run, '2-fenetre-de-gfs', frame);
await frame.locator('[data-fk="nt-cancel"]').click();
await nom.waitFor({ state: 'hidden' });
await settle();
check('« Annuler » : aucune table n\'est écrite', !(await tablesOf()).includes('Directory_Places'));
check('la carte reste grisée, le bouton reste là', (await carte.getAttribute('aria-disabled')) === 'true' && (await action.isVisible()));

say('--- 3. le bouton, la table créée, l\'accord pour GFS_Directories ---');
await action.click();
await nom.waitFor({ state: 'visible', timeout: 15000 });
await frame.locator('[data-fk="nt-ok"]').click();
await frame.locator('.mod.ask').waitFor({ state: 'visible', timeout: 20000 });
await frame.locator('[data-fk="ask-yes"]').click();
await fenetre.locator('#setup-name').waitFor({ timeout: 15000 }).catch(() => {});
check('la table des lieux est née', (await tablesOf()).includes('Directory_Places'), await tablesOf());
check('la personne reprend « Lieu » : son réglage est ouvert, sous un nom libre (« Lieu » est déjà une colonne de l\'agenda)', (await fenetre.locator('#setup-name').inputValue().catch(() => null)) === WORDS.name, await fenetre.locator('.setup-detail').innerText().catch(() => null));
await lab.shotPanel(run, '3-lieu-choisi', app);
await fenetre.locator('.pp-modal-actions .app-primary, .pp-modal-actions .pp-modal-primary').first().click();
await fenetre.locator('.pp-modal-box').waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {});
await settle();
const colonnes = await frame.evaluate(async () => {
  const [tables, c] = await Promise.all([grist.docApi.fetchTable('_grist_Tables'), grist.docApi.fetchTable('_grist_Tables_column')]);
  const ref = tables.id[tables.tableId.indexOf('Calendrier_Events')];
  return c.type.map((type, i) => (type === 'Ref:Directory_Places' && c.parentId[i] === ref ? c.label[i] : null)).filter(Boolean);
});
check('« Enregistrer » crée l\'attribut : une Référence vers la table des lieux, dans les événements', colonnes.join() === WORDS.name, colonnes);
check('aucune erreur dans la console', errors.length === 0, errors.slice(0, 4));
await lab.close?.();
process.exit(0);
