// La recette (docs/recette.md) passée dans un VRAI Grist (labo.cjs), sur un agenda créé depuis le modèle PUI avec ses exemples. Le balayage (zones, libellés, clics) est celui
// de recette-balayage.cjs, que la recette de GFS rejoue dans le labo de GFS (test/gfs/recette-gfs.mjs) : ici, la préparation propre au vrai Grist.
// Lancer Grist (`sh test/grist/lancer-grist.sh`), puis `node test/grist/recette.cjs`. CAL_ZONES= filtre les zones par nom ; CAL_CLICS=0 saute les clics ;
// CAL_LANGUE=en passe la recette des libellés en anglais ; CAL_PROFIL=tout passe d'abord « Tout réafficher pour tous » (le profil PUI masque la rubrique Agendas,
// Heures | Événements, Sans date, les vues Jour, Personnalisée et Gantt : docs/recette.md, partie 1). CAL_PANNEAU=700x400 donne au cadre du widget la taille du panneau
// de GFS (docs/recette.md, T-06). Le bilan (Markdown, JSON et captures) va dans CAL_BILAN (par défaut le dossier temporaire, calendrier-recette/) : il se reporte à la main dans docs/recette.md.
const path = require('node:path');
const { demarrer, creerDocument, ouvrir } = require('./labo.cjs');
const { balayer, aides, cadreSuivi, donneesDesTables } = require('./recette-balayage.cjs');

const sortie = process.env.CAL_BILAN || path.join(require('node:os').tmpdir(), 'calendrier-recette');
const filtre = (process.env.CAL_ZONES || '').split(',').map(x => x.trim()).filter(Boolean);
const LANGUE = process.env.CAL_LANGUE === 'en' ? 'en' : 'fr';
const PANNEAU = /^(\d+)x(\d+)$/.exec(process.env.CAL_PANNEAU || '')?.slice(1).map(Number) ?? null;
const TABLES = ['Calendrier_Events', 'Calendrier_Agendas', 'Calendrier_Macros'];

const JOUR = 86400;
const auj = new Date();
const minuit = Date.UTC(auj.getFullYear(), auj.getMonth(), auj.getDate()) / 1000;
const evenements = {
  id: 'Evenements',
  colonnes: [{ id: 'Titre', type: 'Text' }, { id: 'Debut', type: 'DateTime:Europe/Paris' }, { id: 'Fin', type: 'DateTime:Europe/Paris' }],
  lignes: { Titre: ['Atelier'], Debut: [minuit + 9 * 3600], Fin: [minuit + 10 * 3600] },
};

(async () => {
  // Le cadre à 700 × 400 doit tenir entre les panneaux de Grist (volet gauche et panneau de création, ouvert à la première visite) : la fenêtre du navigateur est alors plus large.
  const labo = await demarrer(PANNEAU ? { largeur: 1600, hauteur: 900 } : { largeur: 1100, hauteur: 760 });
  const { page, contexte } = labo;
  let effetsHors = 0;
  contexte.on('page', p => { effetsHors++; p.close().catch(() => {}); });
  page.on('download', () => { effetsHors++; });
  // « Choisir une image… » ouvre le sélecteur de fichiers du système : c'est un effet, même si la page ne bouge pas.
  page.on('filechooser', () => { effetsHors++; });

  // 1. Le document et l'agenda du modèle PUI, comme la personne le crée.
  const doc = await creerDocument(labo, { tables: [evenements], tableWidget: 'Evenements' });
  let courant = await ouvrir(labo, doc);
  const cadre = cadreSuivi(() => courant);
  const a = aides(cadre, page);
  // Le cadre à la taille du panneau de GFS : la taille de l'iframe, posée de nouveau à chaque rechargement.
  const panneau = async () => {
    if (!PANNEAU) return;
    await courant.frameElement().then(e => e.evaluate((el, [l, h]) => { for (const [k, v] of [['width', `${l}px`], ['height', `${h}px`], ['min-width', `${l}px`], ['max-width', `${l}px`], ['min-height', `${h}px`], ['max-height', `${h}px`], ['flex', 'none']]) el.style.setProperty(k, v, 'important'); }, PANNEAU));
    await page.waitForTimeout(400);
  };
  await panneau();
  await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'visible' });
  await cadre.click('#app-setup-window .pp-modal-primary');
  await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'hidden' });
  await a.agendas();
  await cadre.click('.side-add-agenda');
  await cadre.locator('#side-add-agenda-menu [data-id="new"]').click();
  const win = cadre.locator('#app-agenda-window');
  await win.locator('.pp-modal-box').waitFor();
  await win.locator('#agenda-template [data-template="evenements-innovation"]').click();
  await win.locator('#agenda-examples').check();
  await win.locator('.pp-modal-primary').click();
  await win.locator('.pp-modal-box').waitFor({ state: 'hidden', timeout: 30000 });
  await cadre.locator('#calendar .cal-carte:visible, #calendar .cal-evt:visible').first().waitFor({ timeout: 20000 });
  process.stdout.write(`agenda PUI créé (document ${doc.id})${PANNEAU ? `, cadre de ${PANNEAU.join(' × ')}` : ''}\n`);
  if (process.env.CAL_PROFIL === 'tout') {
    await cadre.click('#app-settings');
    await cadre.click('#app-settings-menu [data-id="simplify"]');
    await cadre.locator('#app-ui-title').waitFor();
    await cadre.click('#app-ui-window .app-ui-action[data-focus="all"]');
    await cadre.click('#app-ui-window .app-ui-action[data-focus="mine"]', { force: true });
    await page.keyboard.press('Escape');
    // Les outils de la fiche (Reporter, Personne…) se réaffichent par « Simplifier sa fiche… » du « ⋯ » de l'agenda (0.79.0).
    await a.agendas();
    await cadre.locator('.side-agenda-line .side-more').first().click();
    await cadre.locator('#side-agenda-menu [data-id="card"]').click();
    await cadre.locator('#app-ui-card-window .pp-modal-box').waitFor();
    await cadre.click('#app-ui-card-window .app-ui-action[data-focus="all"]');
    await cadre.click('#app-ui-card-window .app-ui-action[data-focus="mine"]', { force: true });
    await page.keyboard.press('Escape');
    await a.attendre(async () => (await cadre.evaluate(() => document.querySelector('#app').getAttribute('data-hide'))) === null);
    process.stdout.write('profil PUI levé : tout réaffiché pour tous (page et fiche)\n');
  }

  // Les colonnes des tables de l'agenda : un identifiant visible là où la colonne a un autre libellé est un défaut.
  const colonnes = [];
  const lignesDesTables = async () => {
    const lignes = [];
    for (const t of TABLES) for (const r of await doc.api.table(doc.id, t)) lignes.push(r.fields);
    return lignes;
  };
  const colonnesDesTables = async () => {
    const out = [];
    for (const t of TABLES) for (const c of await doc.api.colonnes(doc.id, t)) out.push({ table: t, id: c.id, label: c.fields.label, widgetOptions: c.fields.widgetOptions });
    return out;
  };
  const dessus = await colonnesDesTables();
  colonnes.push(...dessus.map(({ table, id, label }) => ({ table, id, label })));
  const donnees = donneesDesTables({ colonnes: dessus, lignes: await lignesDesTables() });

  // La langue de l'app : la roue › Langue (hors GFS).
  const langue = async code => {
    await cadre.click('#app-settings');
    const bouton = courant.locator('#app-settings-menu [role="menuitemradio"]', { hasText: code === 'en' ? 'English' : 'Français' }).first();
    if (!(await bouton.count())) throw new Error(`pas de choix de langue « ${code} » dans la roue`);
    await bouton.click();
    await page.keyboard.press('Escape');
  };
  const recharger = async () => {
    await page.reload();
    const origine = new URL(labo.widget).origin;
    courant = null;
    for (let i = 0; i < 100 && !courant; i++) { courant = page.frames().find(f => f.url().startsWith(origine)); if (!courant) await page.waitForTimeout(200); }
    await panneau();
    await cadre.locator('#app-bar').waitFor({ timeout: 20000 });
    await cadre.locator('#calendar *').first().waitFor({ timeout: 20000 });
    await langue(LANGUE);
  };
  // L'app suit la langue de Grist (anglais dans le labo) : la recette la fixe d'abord par la roue.
  await langue(LANGUE);
  await page.keyboard.press('Escape');

  const { constats } = await balayer({
    page, cadre, langue: LANGUE, nom: 'grist', sortie, clics: process.env.CAL_CLICS !== '0', filtre, colonnes, donnees, recharger,
    capturer: () => page.screenshot(), effets: () => effetsHors, violations: () => labo.violations,
    // Les données du second agenda (ses choix et ses événements d'exemple, en français) ne sont pas des libellés de l'app.
    donneesDuSecondAgenda: async () => donneesDesTables({ colonnes: await colonnesDesTables(), lignes: await lignesDesTables() }),
  });
  await labo.fermer();
  process.exit(constats.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
