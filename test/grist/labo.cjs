// Le labo de Calendrier+ (repris de celui de Tuesday, consigne 009 de GFS) : un VRAI Grist (image officielle gristlabs/grist, lancée par `lancer-grist.sh`) et Calendrier+ servi par un petit serveur statique.
// Rien n'est simulé : l'app tourne dans l'iframe du widget personnalisé de Grist, avec l'API des widgets que Grist envoie. Ce qui dépend de ce que Grist envoie se mesure ici.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '../..');
const GRIST = process.env.CAL_GRIST || 'http://localhost:8484';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json' };

// `apiLocale` : la page sert le script d'API des widgets de CE Grist à la place de docs.getgrist.com, dans sa balise et dans sa politique (même politique, à cette adresse près), pour un
// navigateur que le labo ne pilote pas par Playwright (Firefox, console-firefox.cjs) : sans cela, il demanderait docs.getgrist.com, que le labo ne joint pas.
// `s.servis` : les chemins demandés, dans l'ordre.
function serveur({ apiLocale = false } = {}) {
  return new Promise(resolve => {
    const s = http.createServer((req, res) => {
      const url = new URL(req.url, 'http://x');
      s.servis.push(decodeURIComponent(url.pathname));
      if (apiLocale && (url.pathname === '/' || url.pathname === '/index.html')) {
        res.writeHead(200, { 'Content-Type': TYPES['.html'] });
        res.end(fs.readFileSync(path.join(root, 'index.html'), 'utf8').replaceAll('https://docs.getgrist.com/grist-plugin-api.js', `${GRIST}/grist-plugin-api.js`));
        return;
      }
      // La galerie de widgets du labo (Grist lancé avec CAL_GALERIE=1, lancer-grist.sh) : Calendrier+ seul, sous l'identifiant « calendar-plus ».
      if (url.pathname === '/labo-widgets.json') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify([{ name: 'Calendrier+', url: `http://localhost:${s.address().port}/index.html`, widgetId: 'calendar-plus', published: true, accessLevel: 'full' }]));
        return;
      }
      // CAL_KIT : une copie de travail du kit (un correctif à essayer avant que GFS le publie), servie à la place de kit/, qui n'est jamais touché.
      const kit = process.env.CAL_KIT && url.pathname.startsWith('/kit/') ? path.resolve(process.env.CAL_KIT) : null;
      const base = kit ?? root;
      const f = kit ? path.join(kit, decodeURIComponent(url.pathname).slice('/kit'.length)) : path.join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
      if (!f.startsWith(base) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
      // CAL_CSP_GRIST=1 : la politique de la page permet ce Grist (connect-src), comme elle permet la DINUM et docs.getgrist.com en ligne : la preuve du propriétaire
      // (app/rights/owner-proof.js) se mesure ici. Seule la page servie au labo change ; index.html du dépôt reste tel quel.
      if (process.env.CAL_CSP_GRIST && !kit && path.basename(f) === 'index.html') {
        res.end(fs.readFileSync(f, 'utf8').replace("connect-src 'self'", `connect-src 'self' ${new URL(GRIST).origin}`));
        return;
      }
      fs.createReadStream(f).pipe(res);
    }).listen(Number(process.env.CAL_PORT) || 0, () => resolve(s));
    s.servis = [];
  });
}

async function demarrer({ largeur = 1100, hauteur = 700, apiLocale = false } = {}) {
  const s = await serveur({ apiLocale });
  const widget = `http://localhost:${s.address().port}/index.html`;
  const navigateur = await chromium.launch();
  const contexte = await navigateur.newContext({ viewport: { width: largeur, height: hauteur }, locale: 'fr-FR' });
  // Le script de l'API des widgets est celui que sert CE Grist (la page de Calendrier+ le demande à docs.getgrist.com, que le labo ne joint pas).
  const api = await (await fetch(`${GRIST}/grist-plugin-api.js`)).text();
  await contexte.route('https://docs.getgrist.com/grist-plugin-api.js', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: api }));
  const violations = [];
  const page = await contexte.newPage();
  page.on('pageerror', e => violations.push(`erreur de page : ${e.message}`));
  // Violations de la politique de sécurité de Calendrier+, toutes : depuis le `<template id="grist-theme">` de la page (consigne 009 de GFS), l'API des widgets de Grist n'en lève plus aucune ; une violation qui vient d'elle compte (règle T-10 de docs/recette.md).
  await contexte.addInitScript(() => document.addEventListener('securitypolicyviolation', e => console.error(`VIOLATION ${e.violatedDirective} ${e.sourceFile}:${e.lineNumber} ${e.blockedURI}`)));
  page.on('console', m => { if (m.type() === 'error' && m.text().startsWith('VIOLATION')) violations.push(m.text()); });
  await page.goto(`${GRIST}/`);
  await page.waitForFunction(async () => (await (await fetch('/o/docs/api/orgs/docs/workspaces')).json())?.[0]?.id, null, { timeout: 30000 });
  const labo = { widget, navigateur, contexte, page, violations, serveur: s };
  labo.fermer = async () => { await navigateur.close(); s.close(); };
  return labo;
}

// Appels de l'API REST de Grist, avec la session du navigateur (la personne par défaut du labo).
function api(page) {
  const appeler = (url, options) => page.evaluate(async ([u, o]) => {
    const x = await fetch(`/o/docs/api${u}`, o);
    const t = await x.text();
    try { return { statut: x.status, corps: JSON.parse(t) }; } catch (e) { return { statut: x.status, corps: t }; }
  }, [url, options]);
  const post = (url, corps) => appeler(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
  return {
    appeler, post,
    actions: async (doc, liste) => { const r = await post(`/docs/${doc}/apply`, liste); if (r.statut !== 200) throw new Error(`apply ${r.statut} ${JSON.stringify(r.corps)}`); return r.corps.retValues; },
    table: async (doc, nom) => (await appeler(`/docs/${doc}/tables/${nom}/records`)).corps.records ?? [],
    tables: async doc => ((await appeler(`/docs/${doc}/tables`)).corps.tables ?? []).map(t => t.id),
    colonnes: async (doc, nom) => ((await appeler(`/docs/${doc}/tables/${nom}/columns`)).corps.columns ?? []),
    actionsFaites: async doc => (await appeler(`/docs/${doc}/sql?q=${encodeURIComponent('select max(actionNum) as n from _gristsys_ActionHistory')}`)).corps,
  };
}

// Un document neuf avec ses tables, et une page « widget personnalisé » sur la table choisie. `tables` : [{ id, colonnes: [{ id, type, widgetOptions? }], lignes: { Col: [..] } }].
async function creerDocument(labo, { nom = 'Essai', tables, tableWidget, acces = 'full', galerie = false, vues = 1 }) {
  const { page, widget } = labo;
  const a = api(page);
  const wid = (await a.appeler('/orgs/docs/workspaces')).corps[0].id;
  const doc = (await a.post(`/workspaces/${wid}/docs`, { name: `${nom} ${Date.now()}` })).corps;
  const refs = {};
  for (const t of tables) {
    const [r] = await a.actions(doc, [['AddTable', t.id, t.colonnes.map(c => ({ ...c, widgetOptions: c.widgetOptions ? JSON.stringify(c.widgetOptions) : undefined }))]]);
    refs[t.id] = r.id;
    const n = Object.values(t.lignes ?? {})[0]?.length ?? 0;
    if (n) await a.actions(doc, [['BulkAddRecord', t.id, Array(n).fill(null), t.lignes]]);
  }
  const [v] = await a.actions(doc, [['CreateViewSection', refs[tableWidget ?? tables[0].id], 0, 'custom', null, null]]);
  const sections = [v.sectionRef];
  // `vues` : d'autres vues de Calendrier+ sur la même table, dans la même page.
  for (let i = 1; i < vues; i++) sections.push((await a.actions(doc, [['CreateViewSection', refs[tableWidget ?? tables[0].id], v.viewRef, 'custom', null, null]]))[0].sectionRef);
  // `galerie` : la vue vient de la galerie de widgets (un `widgetId`, aucune adresse), comme Grist l'écrit quand on choisit un widget de sa liste.
  for (const sectionRef of sections) {
    const custom = galerie ? { mode: 'url', url: null, access: acces, widgetId: 'calendar-plus', pluginId: '', sectionId: sectionRef } : { mode: 'url', url: widget, access: acces, widgetId: null, pluginId: '', sectionId: sectionRef };
    await a.actions(doc, [['UpdateRecord', '_grist_Views_section', sectionRef, { options: JSON.stringify({ customView: JSON.stringify(custom) }) }]]);
  }
  return { id: doc, vue: v.viewRef, sections, api: a };
}

// Ouvre la page du document et rend le cadre du widget (celui de Calendrier+).
async function ouvrir(labo, doc) {
  const { page, widget } = labo;
  await page.goto(`${GRIST}/o/docs/${doc.id}/x/p/${doc.vue}`);
  const origine = new URL(widget).origin;
  let cadre = null;
  for (let i = 0; i < 100 && !cadre; i++) { cadre = page.frames().find(f => f.url().startsWith(origine)); if (!cadre) await page.waitForTimeout(200); }
  if (!cadre) throw new Error('le cadre du widget ne s\'est pas ouvert');
  page.setDefaultTimeout(8000);
  await fermerVisite(page);
  return cadre;
}

// La visite guidée de Grist recouvre un coin de la page à la première ouverture : on la ferme.
async function fermerVisite(page) {
  for (let i = 0; i < 3; i++) {
    const croix = page.locator('[class*="onboarding"] svg, .test-onboarding-close, [data-test-id="onboarding-close"]').first();
    if (await croix.count() === 0) break;
    await croix.click({ timeout: 1500 }).catch(() => {});
  }
}

// Une ligne du menu « ⋯ » de l'agenda principal (l'agenda ouvert, sinon le premier du volet), menu ouvert : « Colonnes et attributs… » y est depuis la 0.78.0 (règle d'Antoine du 04/12 : la roue
// porte les réglages de tous les agendas, le « ⋯ » ce qui ne touche qu'un agenda). La rubrique « Agendas » est dépliée si elle est repliée.
async function menuAgenda(cadre, id) {
  if (!(await cadre.locator('#side').isVisible())) await cadre.click('#app-side-toggle');
  const tete = cadre.locator('.side-section[data-key="agendas"] .side-head[aria-expanded="false"]');
  if (await tete.count()) await tete.click();
  // Plusieurs agendas dans le document (0.82.0) : celui de l'agenda ouvert, pas le premier de la liste.
  const ouvert = cadre.locator('.side-agenda-line[data-open="true"] .side-more');
  await (await ouvert.count() ? ouvert : cadre.locator('.side-agenda-line .side-more').first()).click();
  return cadre.locator(`#side-agenda-menu [data-id="${id}"]`);
}

// « Colonnes et attributs › Nouvel attribut » (ce qu'était la fenêtre « Nouvel attribut » de la roue jusqu'à la 0.77.0) : la sorte choisie, son nom et ses valeurs proposés,
// changés si `nom` ou `valeurs` (une liste) sont donnés ; rend la fenêtre, pas encore enregistrée (`enregistrer: true` clique « Enregistrer » et attend qu'elle se ferme).
// `ici: true` : le nom et les valeurs de l'attribut déjà montré, sans en ouvrir un autre.
async function nouvelAttribut(cadre, { sorte, nom = null, valeurs = null, enregistrer = false, ici = false } = {}) {
  const fenetre = cadre.locator('#app-setup-window');
  if (!(await fenetre.locator('.pp-modal-box').isVisible())) {
    await (await menuAgenda(cadre, 'columns')).click();
    await fenetre.locator('.pp-modal-box').waitFor();
  }
  // La carte « Nouvel attribut » se replie quand on la reclique : elle n'est cliquée que si ses sortes ne sont pas déjà montrées.
  if (!ici && !(await fenetre.locator('.setup-detail .attr-grid').count())) await fenetre.locator('[data-card="new"]').click();
  if (sorte && !ici) await fenetre.locator(`.setup-detail .attr-card[data-kind="${sorte}"]`).click();
  // Le nom se prend au « change » : Tab le donne avant le geste suivant.
  if (nom !== null) { await fenetre.locator('#setup-name').fill(nom); await fenetre.locator('#setup-name').press('Tab'); }
  // Les valeurs proposées sont retirées (leur croix), puis chacune posée par Entrée.
  if (valeurs !== null) {
    while (await fenetre.locator('.setup-detail .attr-value-remove').count()) await fenetre.locator('.setup-detail .attr-value-remove').first().click();
    for (const v of valeurs) { await fenetre.locator('#attr-values').fill(v); await fenetre.locator('#attr-values').press('Enter'); }
  }
  if (enregistrer) {
    await fenetre.locator('.pp-modal-primary').click();
    await fenetre.locator('.pp-modal-box').waitFor({ state: 'hidden', timeout: 30000 });
  }
  return fenetre;
}

// « Ajouter un agenda › Depuis une autre table du document… » du volet (depuis la 0.78.0 la roue ne porte plus ce menu) ; rend le menu des tables (`#app-overlay-menu`), ouvert.
async function menuDesTables(cadre) {
  if (!(await cadre.locator('#side').isVisible())) await cadre.click('#app-side-toggle');
  const tete = cadre.locator('.side-section[data-key="agendas"] .side-head[aria-expanded="false"]');
  if (await tete.count()) await tete.click();
  await cadre.click('.side-add-agenda');
  await cadre.locator('#side-add-agenda-menu [data-id="table"]').click();
  const menu = cadre.locator('#app-overlay-menu');
  await menu.waitFor();
  return menu;
}

// Le démarrage (0.88.0, retour d'Antoine du 10/12) : tant qu'aucune table n'est retenue, la fenêtre « Table, puis Titre et Début » s'ouvre seule (elle a pris la place de « Colonnes et attributs »
// à l'ouverture). Ce passage la traverse avec ce que l'app a reconnu et attend qu'elle se ferme ; `table` : la table à choisir ; `colonnes` : { rôle: identifiant de colonne } à poser avant
// « Afficher le calendrier » (« » : aucune pour un champ facultatif) ; les champs facultatifs se déplient seuls quand il le faut.
async function passerDemarrage(cadre, { table = null, colonnes = {} } = {}) {
  const fenetre = cadre.locator('#app-start-window');
  await fenetre.locator('.pp-modal-box').waitFor({ state: 'visible' });
  if (table) await fenetre.locator(`.start-table[data-table="${table}"]`).click();
  // À l'étape de la table, « Suivant » ; un essai qui a déjà lu les colonnes est resté à la seconde étape.
  if (!(await fenetre.locator('#start-col-title').count())) await fenetre.locator('#start-ok').click();
  await fenetre.locator('#start-col-title').waitFor();
  const roles = Object.entries(colonnes);
  if (roles.some(([role]) => role !== 'title' && role !== 'start')) await fenetre.locator('#start-more').click();
  for (const [role, colonne] of roles) await fenetre.locator(`#start-col-${role}`).selectOption(colonne);
  await fenetre.locator('#start-ok').click();
  await fenetre.locator('.pp-modal-box').waitFor({ state: 'hidden', timeout: 30000 });
}

module.exports = { passerDemarrage, demarrer, serveur, api, creerDocument, ouvrir, fermerVisite, menuAgenda, menuDesTables, nouvelAttribut, GRIST };
