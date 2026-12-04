// La recette de Calendrier+ (docs/recette.md) DANS GFS, mesurée dans la copie de GFS (consignes/TESTER-AVEC-GFS.md) : la vraie app, dans un vrai Grist (grist-static), à 700 × 400, à la vraie
// souris. Le balayage (zones, libellés, clics) est celui du vrai Grist (test/grist/recette-balayage.cjs) ; ici, la préparation propre à GFS et deux choses qu'il ne mesure pas ailleurs :
//   - rien de ce que la main atteint ne passe sous la barre de GFS (contrats 5.2, point 7) : pour chaque zone ouverte, les contrôles que la barre recouvre ;
//   - chaque rechargement passe par GFS (la page, puis l'agenda rouvert par l'explorateur), comme la personne.
// À copier dans `prototype/labo/` d'une copie de GFS où `prototype/apps/calendrier` est un lien vers ce dépôt, puis `REPO_DIR=<racine de la copie> node recette-gfs.mjs`.
// LAB_LANG=fr|en ; CAL_ZONES= filtre les zones par nom ; CAL_CLICS=0 saute les clics ; CAL_PROFIL=tout lève d'abord le profil PUI ; CAL_BILAN= le dossier du bilan ; LAB_BORD=gauche|haut|droite|bas
// pose la barre de GFS à ce bord (à gauche par défaut).
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { startLab } from './lab-setup.mjs';
import { installApp } from './lab-gestes.mjs';
import { dockRect, placeBar } from './barre-lab.mjs';

const require = createRequire(import.meta.url);
const { balayer, aides, cadreSuivi, donneesDesTables } = require(join(process.cwd(), '../apps/calendrier/test/grist/recette-balayage.cjs'));

const lang = process.env.LAB_LANG === 'en' ? 'en' : 'fr';
const sortie = process.env.CAL_BILAN || '/tmp/calendrier-recette-gfs';
const filtre = (process.env.CAL_ZONES || '').split(',').map(x => x.trim()).filter(Boolean);
const bord = process.env.LAB_BORD || null;
const APP_URL = /(apps\/calendrier|grist-widget-calendar-plus)\//;
const KNOWN = /Applying inline style violates|Refused to apply inline style because it violates|no access tokens|getAccessToken|CommStub method failed: fetchTable/;
const MENU = lang === 'fr' ? 'Depuis un modèle…' : 'From a template…';
const APP = lang === 'fr' ? 'Calendrier+' : 'Calendar+';
const FIRST = lang === 'fr' ? 'Agenda d\'événements innovation' : 'Innovation events calendar';
const TABLES = ['Calendrier_Events', 'Calendrier_Agendas', 'Calendrier_Macros'];

const lab = await startLab({ lang, user: { Email: 'ana@exemple.org', Name: 'Ana', IsLoggedIn: true, UserID: 101 } });
const { page } = lab;
const erreurs = [];
page.on('console', message => { if (message.type() === 'error' && !KNOWN.test(message.text())) erreurs.push(`${message.text().slice(0, 200)} (${message.location().url || ''})`); });
page.on('pageerror', error => erreurs.push(error.message));
let effetsHors = 0;
page.context().on('page', p => { effetsHors++; p.close().catch(() => {}); });
page.on('download', () => { effetsHors++; });
page.on('filechooser', () => { effetsHors++; });
await lab.fitPanel(undefined, 700, 400);

let frame = lab.frame;
let courant = null;
const cadre = cadreSuivi(() => courant);
const a = aides(cadre, page);
const redemarrer = async () => { await frame.evaluate(() => location.reload()); await page.waitForTimeout(1000); frame = await lab.gfsFrame(/access=full/); await lab.gfsReady(frame); await page.waitForTimeout(800); };
const lignesDe = table => frame.evaluate(async name => {
  if (!(await grist.docApi.listTables()).map(String).includes(name)) return [];
  const data = await grist.docApi.fetchTable(name);
  const keys = Object.keys(data).filter(key => key !== 'manualSort');
  return data.id.map((id, i) => Object.fromEntries(keys.map(key => [key, data[key][i]])));
}, table);
const colonnesDe = table => frame.evaluate(async name => {
  const tables = await grist.docApi.fetchTable('_grist_Tables');
  const columns = await grist.docApi.fetchTable('_grist_Tables_column');
  const ref = tables.id[tables.tableId.indexOf(name)];
  return columns.id.map((_, i) => i).filter(i => columns.parentId[i] === ref && !/^gristHelper_|^manualSort$/.test(columns.colId[i])).map(i => ({ table: name, id: columns.colId[i], label: columns.label[i], widgetOptions: columns.widgetOptions[i] }));
}, table);

// Installer Calendrier+, puis « Nouveau › Depuis un modèle › Agenda d'événements innovation », avec ses exemples.
await redemarrer();
await lab.openModules(frame);
await installApp(frame, 'calendrier');
await lab.settle(frame);
await page.keyboard.press('Escape');
await frame.locator('.mod').waitFor({ state: 'hidden' });
await redemarrer();
if (bord) await placeBar(lab, frame, bord, lang);
await frame.locator('.ex').waitFor({ state: 'visible' });
const gallery = frame.locator('.mod.tp');
await frame.locator('.btn.primary').click();
await frame.locator('.menu-item', { hasText: MENU }).click();
await gallery.waitFor({ state: 'visible' });
await gallery.locator('.tp-chip', { hasText: APP }).click();
await gallery.locator('.tp-card', { hasText: FIRST }).first().click();
await gallery.locator('[data-act="create"]').click();
courant = await lab.appFrame(APP_URL);
const fenetre = courant.locator('#app-agenda-window');
await fenetre.waitFor({ state: 'visible', timeout: 30000 });
if (!(await fenetre.locator('#agenda-examples').isChecked())) await fenetre.locator('#agenda-examples').check();
await fenetre.locator('.pp-modal-primary').click();
await courant.locator('#calendar .cal-carte:visible, #calendar .cal-evt:visible, #calendar .cal-bloc:visible').first().waitFor({ timeout: 40000 });
process.stdout.write(`agenda PUI créé dans GFS (${lang}), panneau de 700 × 400\n`);

// Rouvrir l'agenda comme la personne : GFS rechargé, l'explorateur, un double clic sur le fichier de l'agenda.
const rouvrir = async () => {
  await redemarrer();
  await frame.locator('#floater-files').click();
  await frame.locator('.ls-row', { hasText: FIRST }).first().dblclick();
  await page.waitForTimeout(500);
  courant = await lab.appFrame(APP_URL);
  await courant.locator('#app-bar').waitFor({ timeout: 30000 });
  await courant.locator('#calendar *').first().waitFor({ timeout: 30000 });
};
await rouvrir();

if (process.env.CAL_PROFIL === 'tout') {
  await cadre.click('#app-settings');
  await cadre.click('#app-settings-menu [data-id="simplify"]');
  await cadre.locator('#app-ui-title').waitFor();
  await cadre.click('#app-ui-window .app-ui-action[data-focus="all"]');
  await cadre.click('#app-ui-window .app-ui-action[data-focus="mine"]', { force: true });
  await page.keyboard.press('Escape');
  await a.agendas();
  await courant.locator('.side-agenda-line .side-more').first().click();
  await courant.locator('#side-agenda-menu [data-id="card"]').click();
  await courant.locator('#app-ui-card-window .pp-modal-box').waitFor();
  await cadre.click('#app-ui-card-window .app-ui-action[data-focus="all"]');
  await cadre.click('#app-ui-card-window .app-ui-action[data-focus="mine"]', { force: true });
  await page.keyboard.press('Escape');
  await a.attendre(async () => (await cadre.evaluate(() => document.querySelector('#app').getAttribute('data-hide'))) === null);
  process.stdout.write('profil PUI levé : tout réaffiché pour tous (page et fiche)\n');
}

const colonnes = [];
const tousLesTextes = async () => {
  const colonnesLues = [];
  const lignes = [];
  for (const t of TABLES) { colonnesLues.push(...await colonnesDe(t)); lignes.push(...await lignesDe(t)); }
  return { colonnesLues, lignes };
};
const lu = await tousLesTextes();
colonnes.push(...lu.colonnesLues.map(({ table, id, label }) => ({ table, id, label })));
const donnees = donneesDesTables({ colonnes: lu.colonnesLues, lignes: lu.lignes });

// La barre de GFS (34 × 154 px, à 4 px du bord) et ce que l'app montre dessous : un texte (mesuré à ses lettres), une icône, un bouton ou un champ dont la barre recouvre un pixel
// ne se lit ni ne se touche à la main. La barre est mesurée dans le repère de l'app (le cadre de l'app remplit la scène de GFS).
const MARGE = 4;
const mesuresZone = async () => {
  const barre = await dockRect(frame);
  const zone = { x: barre.x - MARGE, y: barre.y - MARGE, largeur: barre.largeur + 2 * MARGE, hauteur: barre.hauteur + 2 * MARGE };
  const sous = await courant.evaluate(z => {
    const droite = z.x + z.largeur;
    const bas = z.y + z.hauteur;
    const coupe = r => r.width >= 1 && r.height >= 1 && Math.min(r.right, droite) - Math.max(r.left, z.x) > 1 && Math.min(r.bottom, bas) - Math.max(r.top, z.y) > 1;
    const montre = e => e.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) ?? true;
    const nom = (e, texte) => `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ''} « ${(texte || e.getAttribute('aria-label') || e.title || '').replace(/\s+/g, ' ').trim().slice(0, 28)} »`;
    const trouves = [];
    for (const e of document.body.querySelectorAll('*')) {
      if (['SCRIPT', 'STYLE', 'TEMPLATE'].includes(e.tagName) || !montre(e)) continue;
      for (const n of e.childNodes) {
        if (n.nodeType !== 3 || !n.textContent.trim()) continue;
        const gamme = document.createRange();
        gamme.selectNodeContents(n);
        if (coupe(gamme.getBoundingClientRect())) trouves.push(nom(e, n.textContent));
      }
      if (e.matches('svg, img, input, select, textarea') && coupe(e.getBoundingClientRect())) trouves.push(nom(e));
    }
    return [...new Set(trouves)];
  }, zone);
  if (!sous.length) return [];
  return [{ regle: 'sous la barre de GFS', detail: `${sous.length} élément(s) recouvert(s) : ${sous.slice(0, 8).join(' ; ')}${sous.length > 8 ? ' …' : ''} (barre à ${Math.round(barre.x)}, ${Math.round(barre.y)}, ${Math.round(barre.largeur)} × ${Math.round(barre.hauteur)})` }];
};

const { constats } = await balayer({
  page, cadre, langue: lang, nom: 'gfs', sortie, clics: process.env.CAL_CLICS !== '0', filtre, colonnes, donnees, recharger: rouvrir,
  capturer: () => page.screenshot(), effets: () => effetsHors, violations: () => erreurs, mesuresZone,
  donneesDuSecondAgenda: async () => { const l = await tousLesTextes(); return donneesDesTables({ colonnes: l.colonnesLues, lignes: l.lignes }); },
});
await lab.browser.close();
process.exit(constats.length ? 1 : 0);
