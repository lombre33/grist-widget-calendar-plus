// La recette (docs/recette.md) passée dans un VRAI Grist (labo.cjs), sur un agenda créé depuis le modèle PUI avec ses exemples. Pour chaque zone que la personne
// rencontre (barre, volet, roue, menu des vues, chaque vue, chaque fenêtre, fiche, bulle de création, À modérer, Ajouter un agenda), deux règles générales :
//  1. Libellés : le texte visible (texte, aria-label, title, placeholder) ne montre ni mot anglais d'interface quand l'app est en français, ni identifiant de colonne
//     (Organizer, Status, Registration…) quand la colonne a un libellé, ni nom technique (Participation_Going), ni clé de texte (menu.columns), ni « undefined », « {n} »…
//  2. Clics : chaque bouton (actif ou grisé), cliqué, change quelque chose À L'ÉCRAN (capture de toute la page de Grist avant et après) ; un bouton grisé dit sa raison.
//     C'est ce qui manquait le 04/12 : « Plus d'options » et « Modifier » écrivaient ou sélectionnaient sans que rien ne se voie.
// Lancer Grist (`sh test/grist/lancer-grist.sh`), puis `node test/grist/recette.cjs`. CAL_ZONES= filtre les zones par nom ; CAL_CLICS=0 saute les clics ;
// CAL_LANGUE=en passe la recette des libellés en anglais ; CAL_PROFIL=tout passe d'abord « Tout réafficher pour tous » (le profil PUI masque la rubrique Agendas,
// Heures | Événements, Sans date, les vues Jour, Personnalisée et Gantt : docs/recette.md, partie 1). Le bilan (Markdown, JSON et captures) va dans CAL_BILAN (par défaut le dossier temporaire, calendrier-recette/) : il se reporte à la main dans docs/recette.md.
const path = require('node:path');
const fs = require('node:fs');
const { demarrer, creerDocument, ouvrir } = require('./labo.cjs');
const { analyserTextes } = require('./recette-libelles.cjs');

const sortie = process.env.CAL_BILAN || path.join(require('node:os').tmpdir(), 'calendrier-recette');
fs.mkdirSync(sortie, { recursive: true });
const filtre = (process.env.CAL_ZONES || '').split(',').map(x => x.trim()).filter(Boolean);
const LANGUE = process.env.CAL_LANGUE === 'en' ? 'en' : 'fr';
const CLICS = process.env.CAL_CLICS !== '0';
// Les boutons qu'on ne clique pas à l'aveugle : ils détruisent (chacun a son essai dédié, nommé ici).
const DESTRUCTIFS = [
  [/définitivement|permanently/i, 'essais-corbeille.cjs'],
  [/Vider la corbeille|Empty the trash/i, 'essais-corbeille.cjs'],
  [/Fermer l'agenda|Close the calendar/i, 'essais-modeles.cjs'],
  [/Tout réafficher pour tous|Show everything again for everyone/i, 'essais-ui.cjs'],
  [/^(Licence|License)/i, 'lien externe'],
  // La fiche balayée partirait à la corbeille : les boutons suivants (ses valeurs) ne se retrouveraient plus.
  [/^(Mettre à la corbeille|Move to (the )?trash)/i, 'essais-corbeille.cjs'],
  // Ceux qui vident la zone qu'on balaie (après eux, « À modérer » n'a plus rien à montrer).
  [/^(Publier|Publish|Refuser|Reject|Decline|Valider|Approve)$/i, 'essais-modeles.cjs, essai-circuit.cjs (« À modérer »)'],
  // « Créer l'agenda » ouvre un second agenda, vide : la suite de la recette ne trouverait plus les exemples du modèle PUI.
  [/^(Créer l'agenda|Create the calendar)$/i, 'essais-modeles.cjs (« Nouvel agenda… »)'],
  // Poser ou retirer les règles d'accès recharge la page de chacun (Grist) : à trois personnes, dans essai-admins.cjs.
  [/^(Poser les règles|Set the rules|Retirer les règles|Remove the rules)/i, 'essai-admins.cjs (« Qui administre cet agenda ? »)'],
];

// Les grisés dont la raison reste écrite sous eux : un clic de plus n'a rien à montrer.
const RAISON_ECRITE = [/^Filtre dans la colonne de gauche|^Filter in the left column/i];

const JOUR = 86400;
const auj = new Date();
const minuit = Date.UTC(auj.getFullYear(), auj.getMonth(), auj.getDate()) / 1000;
const evenements = {
  id: 'Evenements',
  colonnes: [{ id: 'Titre', type: 'Text' }, { id: 'Debut', type: 'DateTime:Europe/Paris' }, { id: 'Fin', type: 'DateTime:Europe/Paris' }],
  lignes: { Titre: ['Atelier'], Debut: [minuit + 9 * 3600], Fin: [minuit + 10 * 3600] },
};

const constats = [];
const noter = (zone, regle, detail, extra = {}) => { constats.push({ zone, regle, detail, ...extra }); process.stdout.write(`  ✗ [${zone}] ${regle} : ${detail}\n`); };

(async () => {
  const labo = await demarrer({ largeur: 1100, hauteur: 760 });
  const { page, contexte } = labo;
  let effetsHors = 0;
  contexte.on('page', p => { effetsHors++; p.close().catch(() => {}); });
  page.on('download', () => { effetsHors++; });
  // « Choisir une image… » ouvre le sélecteur de fichiers du système : c'est un effet, même si la page ne bouge pas.
  page.on('filechooser', () => { effetsHors++; });
  const attendre = async (fn, ms = 10000) => { const fin = Date.now() + ms; let v; while (Date.now() < fin) { v = await fn().catch(() => null); if (v) return v; await page.waitForTimeout(200); } return v; };

  // 1. Le document et l'agenda du modèle PUI, comme la personne le crée.
  const doc = await creerDocument(labo, { tables: [evenements], tableWidget: 'Evenements' });
  let cadre = await ouvrir(labo, doc);
  await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'visible' });
  await cadre.click('#app-setup-window .pp-modal-primary');
  await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'hidden' });
  const fermerVolet = async () => { if (await cadre.locator('#side').isVisible()) await cadre.click('#app-side-toggle'); };
  const volet = async () => { if (!(await cadre.locator('#side').isVisible())) await cadre.click('#app-side-toggle'); await cadre.locator('#side').waitFor(); };
  // « Ajouter un agenda » est dans la rubrique « Agendas », repliée au départ dans le profil PUI (0.53.0) : on la déplie d'abord.
  const agendas = async () => {
    await volet();
    const tete = cadre.locator('.side-section[data-key="agendas"] .side-head');
    if (await tete.count() && (await tete.getAttribute('aria-expanded')) === 'false') await tete.click();
    await cadre.locator('.side-add-agenda').waitFor();
  };
  await agendas();
  await cadre.click('.side-add-agenda');
  await cadre.locator('#side-add-agenda-menu [data-id="new"]').click();
  const win = cadre.locator('#app-agenda-window');
  await win.locator('.pp-modal-box').waitFor();
  await win.locator('#agenda-template [data-template="evenements-innovation"]').click();
  await win.locator('#agenda-examples').check();
  await win.locator('.pp-modal-primary').click();
  await win.locator('.pp-modal-box').waitFor({ state: 'hidden', timeout: 30000 });
  await cadre.locator('#calendar .cal-carte:visible, #calendar .cal-evt:visible').first().waitFor({ timeout: 20000 });
  process.stdout.write(`agenda PUI créé (document ${doc.id})\n`);
  if (process.env.CAL_PROFIL === 'tout') {
    await cadre.click('#app-settings');
    await cadre.click('#app-settings-menu [data-id="simplify"]');
    await cadre.locator('#app-ui-title').waitFor();
    await cadre.click('#app-ui-window .app-ui-action[data-focus="all"]');
    await cadre.click('#app-ui-window .app-ui-action[data-focus="mine"]', { force: true });
    await page.keyboard.press('Escape');
    // Les outils de la fiche (Reporter, Personne…) se réaffichent par « Simplifier sa fiche… » du « ⋯ » de l'agenda (0.79.0).
    await agendas();
    await cadre.locator('.side-agenda-line .side-more').first().click();
    await cadre.locator('#side-agenda-menu [data-id="card"]').click();
    await cadre.locator('#app-ui-card-window .pp-modal-box').waitFor();
    await cadre.click('#app-ui-card-window .app-ui-action[data-focus="all"]');
    await cadre.click('#app-ui-card-window .app-ui-action[data-focus="mine"]', { force: true });
    await page.keyboard.press('Escape');
    await attendre(async () => (await cadre.locator('#app').getAttribute('data-hide')) === null);
    process.stdout.write('profil PUI levé : tout réaffiché pour tous (page et fiche)\n');
  }

  // Les colonnes des tables de l'agenda : un identifiant visible là où la colonne a un autre libellé est un défaut.
  const colonnes = [];
  const choixDesColonnes = [];
  for (const t of ['Calendrier_Events', 'Calendrier_Agendas', 'Calendrier_Macros']) for (const c of await doc.api.colonnes(doc.id, t)) {
    colonnes.push({ table: t, id: c.id, label: c.fields.label });
    // Les choix d'une colonne sont des données aussi (« Refusé », « Validé par l'établissement » : des valeurs du statut que les infobulles de « À modérer » citent).
    try { choixDesColonnes.push(...(JSON.parse(c.fields.widgetOptions || '{}').choices ?? []).filter(x => typeof x === 'string')); } catch (e) { /* options illisibles : aucun choix */ }
  }

  // Le texte des données (titres, lieux, réponses…) n'est pas un libellé de l'app : il est retiré avant l'analyse.
  const donnees = [];
  for (const t of ['Calendrier_Events', 'Calendrier_Agendas', 'Calendrier_Macros']) for (const r of await doc.api.table(doc.id, t)) for (const v of Object.values(r.fields)) if (typeof v === 'string') donnees.push(v); else if (Array.isArray(v)) donnees.push(...v.filter(x => typeof x === 'string' && x !== 'L'));
  donnees.push(...choixDesColonnes);
  // « Créé par », « Mis à la corbeille par », « Modéré par » (« Nom <adresse> ») : la fiche montre le nom seul, une donnée aussi (la personne du labo s'appelle « You »).
  for (const v of [...donnees]) for (const l of v.split('\n')) { const m = /^(?:.* · )?(.+?)\s*<[^<>\s]+@[^<>\s]+>$/.exec(l); if (m) donnees.push(m[1]); }
  const PERMIS = ['Français', 'English', 'Grist Factory', 'Grist'];

  const recharger = async () => {
    await page.reload();
    const origine = new URL(labo.widget).origin;
    cadre = null;
    for (let i = 0; i < 100 && !cadre; i++) { cadre = page.frames().find(f => f.url().startsWith(origine)); if (!cadre) await page.waitForTimeout(200); }
    await cadre.locator('#app-bar').waitFor({ timeout: 20000 });
    await cadre.locator('#calendar *').first().waitFor({ timeout: 20000 });
    await langue(LANGUE);
  };
  // La langue de l'app : la roue › Langue (hors GFS).
  const langue = async code => {
    await cadre.click('#app-settings');
    const bouton = cadre.locator('#app-settings-menu [role="menuitemradio"]', { hasText: code === 'en' ? 'English' : 'Français' }).first();
    if (await bouton.count()) await bouton.click(); else noter('roue', 'langue', `pas de choix de langue « ${code} » trouvé dans la roue`);
    await page.keyboard.press('Escape');
  };
  const signature = () => cadre.evaluate(() => JSON.stringify({
    vue: document.querySelector('#app-views .app-bar-view-label')?.textContent, periode: document.querySelector('#app-period')?.textContent,
    ouverts: [...document.querySelectorAll('.pp-modal-box, .app-menu, .app-bubble, .app-create')].filter(e => e.checkVisibility?.()).length,
    volet: document.querySelector('#side')?.checkVisibility?.() ?? false, recherche: document.querySelector('#app-search')?.value ?? '',
  }));
  // L'app suit la langue de Grist (anglais dans le labo) : la recette la fixe d'abord par la roue.
  await langue(LANGUE);
  await page.keyboard.press('Escape');
  const base = await signature();

  // Les zones : comment les ouvrir depuis l'état de départ, et où chercher leurs boutons.
  // force : une ligne grisée entre-temps (« Exporter en .ics » quand la période ne montre rien) se clique aussi, elle doit dire sa raison (Playwright attend sinon qu'elle
  // ne soit plus grisée : constat du 04/12, un vendredi après-midi, la semaine sans événement à venir).
  const menuRoue = async id => { await cadre.click('#app-settings'); await cadre.locator(`#app-settings-menu [data-id="${id}"]`).click({ force: true }); };
  // « Colonnes et attributs… » est dans le « … » de l'agenda principal (0.75.0 : la roue porte les réglages de tous les agendas, le « … » ce qui ne touche qu'un agenda).
  const menuAgenda = async id => { await agendas(); await cadre.locator('.side-agenda-line .side-more').first().click(); await cadre.locator(`#side-agenda-menu [data-id="${id}"]`).click({ force: true }); };
  const fenetre = sel => `${sel} .pp-modal-box`;
  // Le cadre étroit montre un jour à la fois (onglets) : le premier événement peut être un autre jour qu'aujourd'hui. On passe les onglets jusqu'à en voir un (la fiche
  // ne s'ouvrait pas le vendredi 4 décembre, jour sans événement dans l'agenda du modèle PUI).
  const premierEvenement = async () => {
    const carte = () => cadre.locator('#calendar .cal-carte:visible, #calendar .cal-evt:visible').first();
    const onglets = cadre.locator('.cal-onglet[data-jour]');
    for (let i = 0, n = await onglets.count(); i < n && !(await carte().count()); i++) await onglets.nth(i).click();
    await carte().click();
  };
  const zones = [
    { nom: 'barre', ouvrir: async () => {}, portee: '#app-bar' },
    { nom: 'volet', ouvrir: volet, portee: '#side' },
    { nom: 'roue', ouvrir: async () => cadre.click('#app-settings'), portee: '#app-settings-menu' },
    { nom: 'menu des vues', ouvrir: async () => cadre.click('#app-views'), portee: '.app-menu' },
    { nom: 'Ajouter un agenda', ouvrir: async () => { await agendas(); await cadre.click('.side-add-agenda'); }, portee: '#side-add-agenda-menu' },
    { nom: 'fiche d\'un événement', ouvrir: premierEvenement, portee: '.app-bubble[role="dialog"]' },
    { nom: 'bulle de création', ouvrir: async () => cadre.click('#app-create'), portee: '.app-create' },
    { nom: 'À modérer', ouvrir: async () => cadre.click('#app-moderate'), portee: fenetre('#app-moderation-window') },
    { nom: 'Nouvel agenda', ouvrir: async () => { await agendas(); await cadre.click('.side-add-agenda'); await cadre.locator('#side-add-agenda-menu [data-id="new"]').click(); }, portee: fenetre('#app-agenda-window') },
    // Le menu « … » de l'agenda ouvert, et « Qui administre cet agenda ? » (0.75.0 ; le document du labo n'a pas d'attribut d'utilisateur : la fenêtre le dit).
    { nom: 'menu de l\'agenda', ouvrir: async () => { await agendas(); await cadre.locator('.side-agenda-line .side-more').first().click(); }, portee: '#side-agenda-menu' },
    { nom: 'Qui administre cet agenda', ouvrir: async () => { await agendas(); await cadre.locator('.side-agenda-line .side-more').first().click(); await cadre.locator('#side-agenda-menu [data-id="admins"]').click();
      await cadre.locator('#app-admins-window .admins-blocker, #app-admins-window .admins-group').first().waitFor(); }, portee: fenetre('#app-admins-window') },
  ];
  // L'éditeur d'un attribut (0.58.0 : type, filtre à gauche, affichage des choix) ne paraît qu'une carte choisie : une zone par sorte de colonne du modèle PUI.
  for (const [col, nom] of [['Category', 'Catégorie, le type'], ['Themes', 'Thématiques, choix multiple'], ['Organizer', 'Organisateur'], ['Seats', 'Places, un nombre'], ['Macro', 'Macro-événement, une Référence']]) {
    zones.push({ nom: `Colonnes et attributs › ${nom}`, ouvrir: async () => { await menuAgenda('columns'); await cadre.locator(`#app-setup-window .setup-card[data-col="${col}"]`).click(); }, portee: '#app-setup-window .setup-detail' });
  }
  // « Nouvel attribut » dans « Colonnes et attributs » : ses sortes d'abord (0.75.0 : douze, Personne et Lieu grisés sans GFS, chacun dit sa raison au clic), puis un Choix
  // unique, valeurs tapées puis prises dans une table (0.62.0).
  zones.push({ nom: 'Colonnes et attributs › Nouvel attribut, les sortes', ouvrir: async () => { await menuAgenda('columns'); await cadre.locator('#app-setup-window .setup-card[data-card="new"]').click(); }, portee: '#app-setup-window .setup-detail' });
  const nouvelAttribut = async () => { await menuAgenda('columns'); await cadre.locator('#app-setup-window .setup-card[data-card="new"]').click(); await cadre.locator('#app-setup-window [data-kind="one"]').click(); };
  zones.push({ nom: 'Colonnes et attributs › Nouvel attribut, Choix unique', ouvrir: nouvelAttribut, portee: '#app-setup-window .setup-detail' });
  zones.push({ nom: 'Colonnes et attributs › Nouvel attribut, valeurs prises dans une table', ouvrir: async () => { await nouvelAttribut(); await cadre.locator('#app-setup-window .setup-linked button', { hasText: /Prises dans une table|Taken from a table/ }).click(); }, portee: '#app-setup-window .setup-detail' });
  // « Simplifier sa fiche… » (0.79.0) : les outils de la fiche, au « ⋯ » de l'agenda. Ses cases écrivent le profil de la vue (pour tous), comme celles de la roue :
  // ses libellés se lisent ici, ses gestes sont dans essais-ui.cjs.
  zones.push({ nom: 'Simplifier sa fiche', ouvrir: async () => { await menuAgenda('card'); await cadre.locator('#app-ui-card-window .pp-modal-box').waitFor(); }, portee: '#app-ui-card-window .pp-modal-box', sansClics: 'essais-ui.cjs' });
  // « Temps passé… » s'ouvre du volet (bouton `.side-recap`) : mesurer par le type ou par les attributs (0.63.0).
  zones.push({ nom: 'Temps passé', ouvrir: async () => { await volet(); await cadre.click('#side .side-recap'); await cadre.locator('#app-recap-window .pp-modal-box').waitFor(); }, portee: '#app-recap-window .pp-modal-box' });
  // Chaque ligne de la roue qui ouvre une fenêtre est une zone ; chaque vue du menu des vues aussi.
  await cadre.click('#app-settings');
  const lignesRoue = await cadre.locator('#app-settings-menu [role^="menuitem"]').evaluateAll(els => els.map(e => ({ id: e.dataset.id, texte: e.innerText.split('\n')[0], grise: e.getAttribute('aria-disabled') === 'true' })));
  await page.keyboard.press('Escape');
  // « Simplifier l'affichage » : ses cases écrivent le profil de la vue (pour tous) ; cliquées à l'aveugle, elles masquent les vues que la recette ouvre ensuite.
  // Ses libellés se lisent ici, ses gestes sont dans essais-ui.cjs.
  for (const l of lignesRoue.filter(x => x.id && !x.grise && !/^lang-|^theme-/.test(x.id))) {
    zones.push({ nom: `roue › ${l.texte}`, ouvrir: async () => menuRoue(l.id), portee: '.pp-modal-box:visible, .app-menu:visible', ouverte: true, sansClics: l.id === 'simplify' ? 'essais-ui.cjs' : null });
  }
  await cadre.click('#app-views');
  const vues = await cadre.locator('.app-menu [data-id^="view-"]').evaluateAll(els => els.map(e => ({ id: e.dataset.id, texte: e.innerText.split('\n')[0], grise: e.getAttribute('aria-disabled') === 'true' })));
  await page.keyboard.press('Escape');
  for (const v of vues.filter(x => !x.grise)) {
    zones.push({ nom: `vue ${v.texte}`, ouvrir: async () => { await cadre.click('#app-views'); await cadre.locator(`.app-menu [data-id="${v.id}"]`).click(); }, portee: '#calendar', vue: true });
  }

  // Plusieurs agendas affichés (lots 1 et 3) : un second agenda, « Absences » (modèle « Congés et absences », avec ses exemples : il a des attributs à lui, « Approbation »…),
  // créé à la première zone qui en a besoin, puis coché : le volet montre « Commun » et une rubrique par agenda, « À modérer » ajoute le nom de l'agenda à chaque événement.
  let secondAgenda = null;
  const deuxAgendas = async () => {
    await agendas();
    if (secondAgenda === null) {
      await cadre.click('.side-add-agenda');
      await cadre.locator('#side-add-agenda-menu [data-id="new"]').click();
      const fen = cadre.locator('#app-agenda-window');
      await fen.locator('.pp-modal-box').waitFor();
      await fen.locator('#agenda-template [data-template="conges-absences"]').click();
      await fen.locator('#agenda-name').fill('Absences');
      await fen.locator('#agenda-examples').check();
      await fen.locator('.pp-modal-primary').click();
      await fen.locator('.pp-modal-box').waitFor({ state: 'hidden', timeout: 30000 });
      secondAgenda = (await doc.api.table(doc.id, 'Calendrier_Agendas')).find(r => r.fields.Name === 'Absences').id;
      // Les données du second agenda (ses choix et ses événements d'exemple, en français) ne sont pas des libellés de l'app : elles rejoignent celles qu'on retire de l'analyse.
      for (const c of await doc.api.colonnes(doc.id, 'Calendrier_Events')) {
        try { donnees.push(...(JSON.parse(c.fields.widgetOptions || '{}').choices ?? []).filter(x => typeof x === 'string')); } catch (e) { /* options illisibles : aucun choix */ }
      }
      for (const r of await doc.api.table(doc.id, 'Calendrier_Events')) for (const v of Object.values(r.fields)) if (typeof v === 'string') donnees.push(v);
      await agendas();
    }
    // Une case à la fois : cocher recompte la liste (un localisateur par numéro de rang se perdrait).
    for (let i = 0; i < 5 && await cadre.locator('.side-agenda-line[data-agenda] [role="checkbox"][aria-checked="false"]').count(); i++) {
      await cadre.locator('.side-agenda-line[data-agenda] [role="checkbox"][aria-checked="false"]').first().click();
      await page.waitForTimeout(500);
    }
    await attendre(async () => (await cadre.locator('.side-agenda-line[data-agenda] [role="checkbox"][aria-checked="false"]').count()) === 0);
    await cadre.locator('.side-section[data-key="filters:common"]').waitFor({ timeout: 20000 });
  };
  zones.push({ nom: 'volet, plusieurs agendas', ouvrir: async () => { await deuxAgendas(); await volet(); }, portee: '#side' });
  zones.push({ nom: 'À modérer, plusieurs agendas', ouvrir: async () => { await deuxAgendas(); await cadre.click('#app-moderate'); }, portee: fenetre('#app-moderation-window') });

  const retour = async zone => {
    for (let i = 0; i < 3; i++) await page.keyboard.press('Escape');
    await fermerVolet();
    if ((await signature()) !== base) await recharger();
    if (zone.nom === 'barre') await cadre.click('#app-next'); // « Aujourd'hui » a ainsi quelque chose à faire
    await zone.ouvrir();
    await page.waitForTimeout(400);
  };
  // Un champ grisé (« Jusqu'au » d'un événement à heures) se clique aussi : il doit dire sa raison.
  const BOUTONS = 'button, [role^="menuitem"], [role="button"], [role="tab"], a[href], input[type="checkbox"], input[type="radio"], input[aria-disabled="true"]';
  // Un choix déjà fait (la vue en cours, la langue choisie) n'a rien à changer quand on le reclique : il n'est pas compté.
  // La période choisie de « Exporter » (un groupe de boutons, un seul enfoncé) aussi.
  const DEJA_CHOISI = '[aria-current="true"], [role="menuitemradio"][aria-checked="true"], [role="tab"][aria-selected="true"], .export-periods [aria-pressed="true"], .setup-chips .setup-chip[aria-pressed="true"], .mod-circuit [aria-pressed="true"]';
  const bilanZones = [];

  for (const zone of zones) {
    if (filtre.length && !filtre.some(m => zone.nom.includes(m))) continue;
    process.stdout.write(`\n— ${zone.nom}\n`);
    const resume = { zone: zone.nom, boutons: 0, cliques: 0, sansEffet: [], destructifs: [], textes: 0 };
    try {
      // Chaque zone part d'une page neuve, les agendas tous montrés : la case de l'agenda ouvert, cliquée dans le volet, cache ses événements et la personne le garde (hors de
      // GFS, dans le navigateur, comme avant le lot 1) ; la zone suivante n'aurait plus d'événement à ouvrir (la fiche).
      await cadre.evaluate(() => { try { localStorage.removeItem('cal_side_agendas'); } catch (error) { /* sans stockage : rien à rendre */ } });
      await recharger();
      await retour(zone);
    } catch (e) {
      noter(zone.nom, 'ouverture', `la zone ne s'ouvre pas : ${String(e.message).split('\n')[0]}`);
      await page.screenshot({ path: path.join(sortie, `${LANGUE}-ouverture-${zone.nom.replace(/[^\p{L}\p{N}]+/gu, '-')}.png`) }).catch(() => {});
      bilanZones.push(resume);
      continue;
    }
    await page.screenshot({ path: path.join(sortie, `${LANGUE}-${zone.nom.replace(/[^\p{L}\p{N}]+/gu, '-')}.png`) });
    // Libellés : tout le texte visible du cadre (la zone ouverte et ce qui l'entoure).
    const textes = await cadre.evaluate(() => {
      const out = [];
      const visible = e => e.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) ?? true;
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const p = n.parentElement;
        if (!p || !n.textContent.trim() || ['SCRIPT', 'STYLE', 'TEMPLATE'].includes(p.tagName) || !visible(p)) continue;
        out.push({ texte: n.textContent.trim(), ou: p.className || p.tagName, sorte: 'texte', majuscules: getComputedStyle(p).textTransform === 'uppercase' });
      }
      for (const e of document.querySelectorAll('[aria-label], [title], [placeholder], [alt]')) {
        if (!visible(e)) continue;
        for (const a of ['aria-label', 'title', 'placeholder', 'alt']) if (e.getAttribute(a)?.trim()) out.push({ texte: e.getAttribute(a).trim(), ou: `${e.tagName.toLowerCase()}.${e.className}`, sorte: a });
      }
      return out;
    });
    resume.textes = textes.length;
    for (const c of analyserTextes(textes, { langue: LANGUE, colonnes, donnees, permis: PERMIS })) noter(zone.nom, c.regle, c.detail, { texte: c.texte, ou: c.ou });

    if (zone.sansClics) resume.destructifs.push(`toute la zone → ${zone.sansClics}`);
    if (!CLICS || zone.vue || zone.sansClics) { bilanZones.push(resume); continue; }
    // Clics : la liste des boutons de la zone, puis chacun cliqué depuis la zone fraîchement ouverte.
    const liste = await cadre.locator(zone.portee).first().locator(BOUTONS).evaluateAll(els => els.filter(e => e.checkVisibility?.() ?? true).map((e, i) => ({
      i, texte: (e.innerText || e.getAttribute('aria-label') || e.title || e.value || '').trim().split('\n')[0].slice(0, 60), id: e.id, data: e.dataset.id || e.dataset.tool || e.dataset.choice || '', grise: e.getAttribute('aria-disabled') === 'true' || e.disabled,
    }))).catch(() => []);
    resume.boutons = liste.length;
    for (const b of liste) {
      const nomB = `${b.texte || b.id || b.data || `bouton ${b.i}`}${b.grise ? ' (grisé)' : ''}`;
      const destructif = DESTRUCTIFS.find(([re]) => re.test(b.texte));
      if (destructif) { resume.destructifs.push(`${nomB} → ${destructif[1]}`); continue; }
      try {
        await retour(zone);
        const tous = cadre.locator(zone.portee).first().locator(BOUTONS).filter({ visible: true });
        // La zone rouverte peut montrer d'autres boutons qu'au premier relevé (une rubrique repliée par un clic d'avant, un événement restauré) : le bouton se retrouve
        // par son texte et son identifiant, sa place seulement à défaut.
        const relever = () => tous.evaluateAll(els => els.map(e => `${(e.innerText || e.getAttribute('aria-label') || e.title || e.value || '').trim().split('\n')[0].slice(0, 60)}|${e.id}|${e.dataset.id || e.dataset.tool || e.dataset.choice || ''}`));
        const signe = `${b.texte}|${b.id}|${b.data}`;
        let signes = await relever();
        // Une rubrique du volet repliée par un clic d'avant le reste au rechargement : on rouvre les rubriques repliées avant de conclure.
        if (!signes.includes(signe)) {
          for (const tete of await cadre.locator(`${zone.portee} .side-head[aria-expanded="false"]`).all()) await tete.click().catch(() => {});
          signes = await relever();
        }
        const place = signes[b.i] === signe ? b.i : signes.indexOf(signe);
        if (place < 0) { noter(zone.nom, 'bouton introuvable à la réouverture', nomB); continue; }
        const cible = tous.nth(place);
        if (await cible.evaluate((e, sel) => e.matches(sel), DEJA_CHOISI, { timeout: 2000 })) continue;
        await cible.hover({ timeout: 2000 });
        await page.waitForTimeout(350);
        const avant = await page.screenshot();
        const hors = effetsHors;
        await cible.click({ timeout: 2000, force: true }); // force : un bouton grisé (aria-disabled) se clique quand même, il doit dire sa raison
        await page.waitForTimeout(900);
        const apres = await page.screenshot();
        resume.cliques++;
        if (avant.equals(apres) && effetsHors === hors) {
          // Un grisé dont la raison est écrite dessous en permanence (« Seuls les attributs à valeurs… se filtrent ») n'a rien à montrer de plus au clic.
          if (b.grise && RAISON_ECRITE.some(re => re.test(b.texte))) continue;
          resume.sansEffet.push(nomB);
          noter(zone.nom, 'clic sans effet visible', nomB);
          fs.writeFileSync(path.join(sortie, `sans-effet-${zone.nom.replace(/[^\p{L}\p{N}]+/gu, '-')}-${b.i}.png`), apres);
        }
      } catch (e) { noter(zone.nom, 'clic impossible', `${nomB} : ${String(e.message).split('\n')[0]}`); }
    }
    process.stdout.write(`  ${resume.cliques}/${resume.boutons} boutons cliqués, ${resume.sansEffet.length} sans effet visible, ${resume.destructifs.length} laissés aux essais dédiés\n`);
    bilanZones.push(resume);
  }

  if (labo.violations.length) for (const v of labo.violations) noter('page', 'erreur ou violation', v);
  await labo.fermer();

  // Le bilan : un tableau par règle, lisible dans docs/recette.md.
  const lignes = [`# Bilan de la recette (${LANGUE}) du ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`, '', `${constats.length} constat(s), ${bilanZones.length} zone(s).`, '',
    '| Zone | Boutons | Cliqués | Sans effet visible | Laissés aux essais dédiés | Textes lus |', '|---|---|---|---|---|---|',
    ...bilanZones.map(z => `| ${z.zone} | ${z.boutons} | ${z.cliques} | ${z.sansEffet.join(' ; ') || '0'} | ${z.destructifs.join(' ; ') || '0'} | ${z.textes} |`), '',
    '| Zone | Règle | Détail |', '|---|---|---|', ...constats.map(c => `| ${c.zone} | ${c.regle} | ${String(c.detail).replace(/\|/g, '\\|')} |`), ''];
  fs.writeFileSync(path.join(sortie, `bilan-${LANGUE}.md`), lignes.join('\n'));
  fs.writeFileSync(path.join(sortie, `bilan-${LANGUE}.json`), JSON.stringify({ zones: bilanZones, constats }, null, 2));
  process.stdout.write(`\n${constats.length} constat(s) ; bilan dans ${path.join(sortie, `bilan-${LANGUE}.md`)}\n`);
  process.exit(constats.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
