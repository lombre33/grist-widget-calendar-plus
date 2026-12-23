// Le balayage de la recette (docs/recette.md), partagé par ses deux terrains : le vrai Grist du labo (test/grist/recette.cjs) et GFS (test/gfs/recette-gfs.mjs, dans le labo de GFS).
// Pour chaque zone que la personne rencontre (barre, volet, roue, menu des vues, chaque vue, chaque fenêtre, fiche, bulle de création, À modérer, Ajouter un agenda), deux règles :
//  1. Libellés : le texte visible (texte, aria-label, title, placeholder) ne montre ni mot anglais d'interface quand l'app est en français, ni identifiant de colonne
//     (Organizer, Status, Registration…) quand la colonne a un libellé, ni nom technique (Participation_Going), ni clé de texte (menu.columns), ni « undefined », « {n} »…
//  2. Clics : chaque bouton (actif ou grisé), cliqué, change quelque chose À L'ÉCRAN (capture avant et après) ; un bouton grisé dit sa raison.
// Le terrain prête ce que le balayage ne sait pas faire seul (`env`, ci-dessous) : recharger, capturer, lire les tables, et ses propres mesures par zone.
const path = require('node:path');
const fs = require('node:fs');
const { analyserTextes } = require('./recette-libelles.cjs');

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

// Un champ grisé (« Jusqu'au » d'un événement à heures) se clique aussi : il doit dire sa raison.
const BOUTONS = 'button, [role^="menuitem"], [role="button"], [role="tab"], a[href], input[type="checkbox"], input[type="radio"], input[aria-disabled="true"]';
// Un choix déjà fait (la vue en cours, la langue choisie) n'a rien à changer quand on le reclique : il n'est pas compté.
// La période choisie de « Exporter » (un groupe de boutons, un seul enfoncé) aussi.
const DEJA_CHOISI = '[aria-current="true"], [role="radio"][aria-checked="true"], [role="menuitemradio"][aria-checked="true"], [role="tab"][aria-selected="true"], .export-periods [aria-pressed="true"], .setup-chips .setup-chip[aria-pressed="true"], .mod-circuit [aria-pressed="true"]';
const PERMIS = ['Français', 'English', 'Grist Factory', 'Grist'];
const nomDeFichier = nom => nom.replace(/[^\p{L}\p{N}]+/gu, '-');

// Le cadre de l'app change à chaque rechargement : le balayage le tient par une fonction qui rend le cadre d'à présent.
function cadreSuivi(courant) {
  return { click: (...a) => courant().click(...a), locator: (...a) => courant().locator(...a), evaluate: (...a) => courant().evaluate(...a), waitForSelector: (...a) => courant().waitForSelector(...a) };
}

// Les gestes de l'app que le balayage et la préparation du terrain partagent.
function aides(cadre, page) {
  const volet = async () => { if (!(await cadre.locator('#side').isVisible())) await cadre.click('#app-side-toggle'); await cadre.locator('#side').waitFor(); };
  const fermerVolet = async () => { if (await cadre.locator('#side').isVisible()) await cadre.click('#app-side-toggle'); };
  // « Ajouter un agenda » est dans la rubrique « Agendas », repliée au départ dans le profil PUI (0.53.0) : on la déplie d'abord.
  const agendas = async () => {
    await volet();
    const tete = cadre.locator('.side-section[data-key="agendas"] .side-head');
    if (await tete.count() && (await tete.getAttribute('aria-expanded')) === 'false') await tete.click();
    await cadre.locator('.side-add-agenda').waitFor();
  };
  // force : une ligne grisée entre-temps (« Exporter en .ics » quand la période ne montre rien) se clique aussi, elle doit dire sa raison (Playwright attend sinon qu'elle
  // ne soit plus grisée : constat du 04/12, un vendredi après-midi, la semaine sans événement à venir).
  const menuRoue = async id => { await cadre.click('#app-settings'); await cadre.locator(`#app-settings-menu [data-id="${id}"]`).click({ force: true }); };
  // « Colonnes et attributs… » est dans le « … » de l'agenda principal (0.75.0 : la roue porte les réglages de tous les agendas, le « … » ce qui ne touche qu'un agenda).
  const menuAgenda = async id => { await agendas(); await cadre.locator('.side-agenda-line .side-more').first().click(); await cadre.locator(`#side-agenda-menu [data-id="${id}"]`).click({ force: true }); };
  const attendre = async (fn, ms = 10000) => { const fin = Date.now() + ms; let v; while (Date.now() < fin) { v = await fn().catch(() => null); if (v) return v; await page.waitForTimeout(200); } return v; };
  return { volet, fermerVolet, agendas, menuRoue, menuAgenda, attendre };
}

// Les zones : comment les ouvrir depuis l'état de départ, et où chercher leurs boutons.
function zonesDe(cadre, page, a, env) {
  const fenetre = sel => `${sel} .pp-modal-box`;
  // Le cadre étroit montre un jour à la fois (onglets) : le premier événement peut être un autre jour qu'aujourd'hui. On passe les onglets jusqu'à en voir un (la fiche
  // ne s'ouvrait pas le vendredi 4 décembre, jour sans événement dans l'agenda du modèle PUI).
  const premierEvenement = async () => {
    const carte = () => cadre.locator('#calendar .cal-carte:visible, #calendar .cal-evt:visible').first();
    const onglets = cadre.locator('.cal-onglet[data-jour]');
    for (let i = 0, n = await onglets.count(); i < n && !(await carte().count()); i++) await onglets.nth(i).click();
    await carte().click();
  };
  const plus = () => cadre.locator('.side-agenda-line .side-more').first().click();
  const zones = [
    { nom: 'barre', ouvrir: async () => {}, portee: '#app-bar' },
    { nom: 'volet', ouvrir: a.volet, portee: '#side' },
    { nom: 'roue', ouvrir: async () => cadre.click('#app-settings'), portee: '#app-settings-menu' },
    { nom: 'menu des vues', ouvrir: async () => cadre.click('#app-views'), portee: '.app-menu' },
    { nom: 'Options d\'affichage', ouvrir: async () => { await cadre.click('#app-views'); await cadre.click('#app-views-menu [data-id="display"]'); }, portee: fenetre('#app-display-window') },
    { nom: 'Ajouter un agenda', ouvrir: async () => { await a.agendas(); await cadre.click('.side-add-agenda'); }, portee: '#side-add-agenda-menu' },
    { nom: 'fiche d\'un événement', ouvrir: premierEvenement, portee: '.app-bubble[role="dialog"]' },
    { nom: 'bulle de création', ouvrir: async () => cadre.click('#app-create'), portee: '.app-create' },
    { nom: 'À modérer', ouvrir: async () => cadre.click('#app-moderate'), portee: fenetre('#app-moderation-window') },
    { nom: 'Nouvel agenda', ouvrir: async () => { await a.agendas(); await cadre.click('.side-add-agenda'); await cadre.locator('#side-add-agenda-menu [data-id="new"]').click(); }, portee: fenetre('#app-agenda-window') },
    // Le menu « … » de l'agenda ouvert, et « Qui administre cet agenda ? » (0.75.0 ; le document du labo n'a pas d'attribut d'utilisateur : la fenêtre le dit).
    { nom: 'menu de l\'agenda', ouvrir: async () => { await a.agendas(); await plus(); }, portee: '#side-agenda-menu' },
    // Grisé (dans GFS, la personne n'administre pas l'agenda) : la fenêtre ne s'ouvre pas, la raison s'écrit sous le menu.
    { nom: 'Qui administre cet agenda', ouvrir: async () => { await a.agendas(); await plus(); await cadre.locator('#side-agenda-menu [data-id="admins"]').click({ force: true });
      await cadre.locator('#app-admins-window .admins-blocker, #app-admins-window .admins-group, #side-agenda-menu ~ .app-menu-reason, .app-menu-reason').first().waitFor(); }, portee: fenetre('#app-admins-window') },
  ];
  // L'éditeur d'un attribut (0.58.0 : type, filtre à gauche, affichage des choix) ne paraît qu'une carte choisie : une zone par sorte de colonne du modèle PUI.
  for (const [col, nom] of [['Category', 'Catégorie, le type'], ['Themes', 'Thématiques, choix multiple'], ['Organizer', 'Organisateur'], ['Seats', 'Places, un nombre'], ['Macro', 'Macro-événement, une Référence']]) {
    zones.push({ nom: `Colonnes et attributs › ${nom}`, ouvrir: async () => { await a.menuAgenda('columns'); await cadre.locator(`#app-setup-window .setup-li[data-col="${col}"]`).click(); }, portee: '#app-setup-window .setup-detail' });
  }
  // « Nouvel attribut » dans « Colonnes et attributs » : ses sortes d'abord (0.75.0 : douze, Personne et Lieu grisés sans GFS, chacun dit sa raison au clic), puis un Choix
  // unique, valeurs tapées puis prises dans une table (0.62.0).
  zones.push({ nom: 'Colonnes et attributs › Nouvel attribut, les sortes', ouvrir: async () => { await a.menuAgenda('columns'); await cadre.locator('#app-setup-window .setup-li[data-card="new"]').click(); }, portee: '#app-setup-window .setup-detail' });
  const nouvelAttribut = async () => { await a.menuAgenda('columns'); await cadre.locator('#app-setup-window .setup-li[data-card="new"]').click(); await cadre.locator('#app-setup-window [data-kind="one"]').click(); };
  zones.push({ nom: 'Colonnes et attributs › Nouvel attribut, Choix unique', ouvrir: nouvelAttribut, portee: '#app-setup-window .setup-detail' });
  zones.push({ nom: 'Colonnes et attributs › Nouvel attribut, valeurs prises dans une table', ouvrir: async () => { await nouvelAttribut(); await cadre.locator('#app-setup-window .setup-linked button', { hasText: /Prises dans une table|Taken from a table/ }).click(); }, portee: '#app-setup-window .setup-detail' });
  // « Simplifier sa fiche… » (0.79.0) : les outils de la fiche, au « ⋯ » de l'agenda. Ses cases écrivent le profil de la vue (pour tous), comme celles de la roue :
  // ses libellés se lisent ici, ses gestes sont dans essais-ui.cjs.
  zones.push({ nom: 'Simplifier sa fiche', ouvrir: async () => { await a.menuAgenda('card'); await cadre.locator('#app-ui-card-window .pp-modal-box').waitFor(); }, portee: '#app-ui-card-window .pp-modal-box', sansClics: 'essais-ui.cjs' });
  // « Temps passé… » s'ouvre du volet (bouton `.side-recap`) : mesurer par le type ou par les attributs (0.63.0).
  zones.push({ nom: 'Temps passé', ouvrir: async () => { await a.volet(); await cadre.click('#side .side-recap'); await cadre.locator('#app-recap-window .pp-modal-box').waitFor(); }, portee: '#app-recap-window .pp-modal-box' });
  return zones;
}

// Plusieurs agendas affichés (lots 1 et 3) : un second agenda, « Absences » (modèle « Congés et absences », avec ses exemples : il a des attributs à lui, « Approbation »…),
// créé à la première zone qui en a besoin, puis coché : le volet montre « Commun » et une rubrique par agenda, « À modérer » ajoute le nom de l'agenda à chaque événement.
function zonesDeuxAgendas(cadre, page, a, env, donnees) {
  let cree = false;
  const deuxAgendas = async () => {
    await a.agendas();
    if (!cree) {
      await cadre.click('.side-add-agenda');
      await cadre.locator('#side-add-agenda-menu [data-id="new"]').click();
      const fen = cadre.locator('#app-agenda-window');
      await fen.locator('.pp-modal-box').waitFor();
      await fen.locator('#agenda-template [data-template="conges-absences"]').click();
      await fen.locator('#agenda-name').fill('Absences');
      await fen.locator('#agenda-examples').check();
      await fen.locator('.pp-modal-primary').click();
      await fen.locator('.pp-modal-box').waitFor({ state: 'hidden', timeout: 30000 });
      cree = true;
      // Les données du second agenda (ses choix et ses événements d'exemple, en français) ne sont pas des libellés de l'app : elles rejoignent celles qu'on retire de l'analyse.
      donnees.push(...await env.donneesDuSecondAgenda());
      await a.agendas();
    }
    // Une case à la fois : cocher recompte la liste (un localisateur par numéro de rang se perdrait).
    const decochee = '.side-agenda-line[data-agenda] [role="checkbox"][aria-checked="false"]';
    for (let i = 0; i < 5 && await cadre.locator(decochee).count(); i++) { await cadre.locator(decochee).first().click(); await page.waitForTimeout(500); }
    await a.attendre(async () => (await cadre.locator(decochee).count()) === 0);
    await cadre.locator('.side-section[data-key="filters:common"]').waitFor({ timeout: 20000 });
  };
  return [
    { nom: 'volet, plusieurs agendas', ouvrir: async () => { await deuxAgendas(); await a.volet(); }, portee: '#side' },
    { nom: 'À modérer, plusieurs agendas', ouvrir: async () => { await deuxAgendas(); await cadre.click('#app-moderate'); }, portee: '#app-moderation-window .pp-modal-box' },
  ];
}

// Tout le texte visible du cadre : texte, aria-label, title, placeholder, alt.
const lireTextes = cadre => cadre.evaluate(() => {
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
    for (const attr of ['aria-label', 'title', 'placeholder', 'alt']) if (e.getAttribute(attr)?.trim()) out.push({ texte: e.getAttribute(attr).trim(), ou: `${e.tagName.toLowerCase()}.${e.className}`, sorte: attr });
  }
  return out;
});

// La géométrie d'une zone dans le panneau étroit (700 × 400 : docs/recette.md, T-06) : les boîtes (fenêtre, menu, bulle) tiennent dans le cadre, le cadre ne défile pas de côté, et aucun
// contrôle de la zone n'est rogné par un parent qui ne défile pas (un bouton qu'on voit coupé ou qu'on ne peut atteindre ni à la souris ni en défilant).
const geometrie = (cadre, zone) => cadre.evaluate(({ portee, boutons }) => {
  const largeur = innerWidth;
  const hauteur = innerHeight;
  const montre = e => e.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) ?? true;
  const nom = e => `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ''} « ${(e.innerText || e.getAttribute('aria-label') || e.title || String(e.className)).replace(/\s+/g, ' ').trim().slice(0, 28)} »`;
  const trouves = { 'hors du cadre': [], 'rogné': [], 'défilement de côté': [] };
  for (const e of document.querySelectorAll('.pp-modal-box, .app-menu, .app-bubble, .app-create')) {
    if (!montre(e)) continue;
    const r = e.getBoundingClientRect();
    if (r.left < -1 || r.top < -1 || r.right > largeur + 1 || r.bottom > hauteur + 1) trouves['hors du cadre'].push(`${nom(e)} à ${Math.round(r.left)}, ${Math.round(r.top)}, ${Math.round(r.width)} × ${Math.round(r.height)} dans ${largeur} × ${hauteur}`);
  }
  if (document.documentElement.scrollWidth > largeur + 1) trouves['défilement de côté'].push(`le cadre défile de ${document.documentElement.scrollWidth - largeur} points`);
  const racine = document.querySelector(portee);
  for (const e of racine ? racine.querySelectorAll(boutons) : []) {
    if (!montre(e)) continue;
    const r = e.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    // On remonte les parents avec le cadre du contrôle. Un parent qui défile dans un sens (auto, scroll) laisse amener le contrôle dans son cadre : le cadre du contrôle est alors ramené dans celui du
    // parent, et c'est ce cadre-là que les parents plus haut doivent laisser voir. Un parent qui coupe (hidden, clip) sans défiler rogne ce qui dépasse dans ce sens.
    const cadre = { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
      const s = getComputedStyle(p);
      const pr = p.getBoundingClientRect();
      const sens = [['X', 'left', 'right'], ['Y', 'top', 'bottom']];
      const rogne = sens.some(([axe, debut, fin]) => {
        const coupe = ['hidden', 'clip'].includes(s[`overflow${axe}`]);
        const defile = ['auto', 'scroll'].includes(s[`overflow${axe}`]);
        const dehors = cadre[debut] < pr[debut] - 2 || cadre[fin] > pr[fin] + 2;
        if (defile && dehors) { cadre[debut] = Math.min(Math.max(cadre[debut], pr[debut]), pr[fin]); cadre[fin] = Math.max(Math.min(cadre[fin], pr[fin]), pr[debut]); }
        return coupe && dehors;
      });
      if (rogne) { trouves['rogné'].push(nom(e)); break; }
    }
  }
  return Object.entries(trouves).filter(([, liste]) => liste.length).map(([regle, liste]) => [regle, `${liste.length} : ${[...new Set(liste)].slice(0, 6).join(' ; ')}${liste.length > 6 ? ' …' : ''}`]);
}, { portee: zone.portee, boutons: BOUTONS });

// Ce qu'une zone de l'écran { x, y, largeur, hauteur } recouvre dans l'app (la barre de GFS, recette-gfs.mjs) : un texte (mesuré à ses lettres), une icône, un champ dont la zone recouvre un
// pixel ne se lit ni ne se touche à la main. Ce qu'un parent qui coupe ou qui défile cache déjà (une carte sous le pli d'une liste) n'est pas recouvert par la zone : on ne mesure que ce qui se voit.
const recouvert = (cadre, zone) => cadre.evaluate(z => {
  const droite = z.x + z.largeur;
  const bas = z.y + z.hauteur;
  const montre = e => e.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) ?? true;
  // Le rectangle que l'on voit : celui du contrôle, rogné par chaque parent qui n'est pas en `overflow: visible` dans ce sens.
  // Un élément fixe n'est rogné par aucun parent ; un élément absolu, par son bloc conteneur (le premier parent positionné) et ceux d'au-dessus.
  const vu = (e, r) => {
    const v = { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    let place = getComputedStyle(e).position;
    for (let p = e.parentElement; p; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (place === 'fixed') break;
      if (place === 'absolute' && s.position === 'static') continue;
      place = s.position;
      const pr = p.getBoundingClientRect();
      if (s.overflowX !== 'visible') { v.left = Math.max(v.left, pr.left); v.right = Math.min(v.right, pr.right); }
      if (s.overflowY !== 'visible') { v.top = Math.max(v.top, pr.top); v.bottom = Math.min(v.bottom, pr.bottom); }
    }
    return v;
  };
  const coupe = (e, r) => {
    if (r.width < 1 || r.height < 1) return false;
    const v = vu(e, r);
    return Math.min(v.right, droite) - Math.max(v.left, z.x) > 1 && Math.min(v.bottom, bas) - Math.max(v.top, z.y) > 1;
  };
  const nom = (e, texte) => `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ''} « ${(texte || e.getAttribute('aria-label') || e.title || '').replace(/\s+/g, ' ').trim().slice(0, 28)} »`;
  const trouves = [];
  for (const e of document.body.querySelectorAll('*')) {
    if (['SCRIPT', 'STYLE', 'TEMPLATE'].includes(e.tagName) || !montre(e)) continue;
    for (const n of e.childNodes) {
      if (n.nodeType !== 3 || !n.textContent.trim()) continue;
      const gamme = document.createRange();
      gamme.selectNodeContents(n);
      if (coupe(e, gamme.getBoundingClientRect())) trouves.push(nom(e, n.textContent));
    }
    if (e.matches('svg, img, input, select, textarea') && coupe(e, e.getBoundingClientRect())) trouves.push(nom(e));
  }
  return [...new Set(trouves)];
}, zone);

const signatureDe = cadre => cadre.evaluate(() => JSON.stringify({
  vue: document.querySelector('#app-views .app-bar-view-label')?.textContent, periode: document.querySelector('#app-period')?.textContent,
  ouverts: [...document.querySelectorAll('.pp-modal-box, .app-menu, .app-bubble, .app-create')].filter(e => e.checkVisibility?.()).length,
  volet: document.querySelector('#side')?.checkVisibility?.() ?? false, recherche: document.querySelector('#app-search')?.value ?? '',
}));

// Le bilan : un tableau par règle, lisible dans docs/recette.md.
function ecrireBilan({ sortie, nom, langue, constats, bilanZones }) {
  const lignes = [`# Bilan de la recette (${nom}, ${langue}) du ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`, '', `${constats.length} constat(s), ${bilanZones.length} zone(s).`, '',
    '| Zone | Boutons | Cliqués | Sans effet visible | Laissés aux essais dédiés | Textes lus |', '|---|---|---|---|---|---|',
    ...bilanZones.map(z => `| ${z.zone} | ${z.boutons} | ${z.cliques} | ${z.sansEffet.join(' ; ') || '0'} | ${z.destructifs.join(' ; ') || '0'} | ${z.textes} |`), '',
    '| Zone | Règle | Détail |', '|---|---|---|', ...constats.map(c => `| ${c.zone} | ${c.regle} | ${String(c.detail).replace(/\|/g, '\\|')} |`), ''];
  fs.writeFileSync(path.join(sortie, `bilan-${langue}.md`), lignes.join('\n'));
  fs.writeFileSync(path.join(sortie, `bilan-${langue}.json`), JSON.stringify({ zones: bilanZones, constats }, null, 2));
  process.stdout.write(`\n${constats.length} constat(s) ; bilan dans ${path.join(sortie, `bilan-${langue}.md`)}\n`);
}

// env : { page, cadre (cadreSuivi), langue: 'fr' | 'en', nom (« grist », « gfs »), sortie, clics, filtre: [noms de zones], colonnes, donnees,
//   recharger() : page neuve, cadre à jour, langue posée ; capturer() → Buffer ; effets() → compte de ce qui s'est passé hors de la page (téléchargement, sélecteur de fichiers, lien) ;
//   donneesDuSecondAgenda() → les chaînes que le second agenda a apportées ; violations?() → les erreurs de la page et les violations de la politique de sécurité ; mesuresZone?(zone) → [{ regle, detail }] : les mesures du terrain (la barre de GFS) ; avantBoutons?() }
async function balayer(env) {
  const { page, cadre, langue: LANGUE, sortie, clics: CLICS, filtre = [] } = env;
  const a = aides(cadre, page);
  const constats = [];
  const noter = (zone, regle, detail, extra = {}) => { constats.push({ zone, regle, detail, ...extra }); process.stdout.write(`  ✗ [${zone}] ${regle} : ${detail}\n`); };
  fs.mkdirSync(sortie, { recursive: true });
  const base = await signatureDe(cadre);
  const zones = zonesDe(cadre, page, a, env);

  // Chaque ligne de la roue qui ouvre une fenêtre est une zone ; chaque vue du menu des vues aussi.
  await cadre.click('#app-settings');
  const lignesRoue = await cadre.locator('#app-settings-menu [role^="menuitem"]').evaluateAll(els => els.map(e => ({ id: e.dataset.id, texte: e.innerText.split('\n')[0], grise: e.getAttribute('aria-disabled') === 'true' })));
  await page.keyboard.press('Escape');
  // « Simplifier l'affichage » : ses cases écrivent le profil de la vue (pour tous) ; cliquées à l'aveugle, elles masquent les vues que la recette ouvre ensuite.
  // Ses libellés se lisent ici, ses gestes sont dans essais-ui.cjs.
  for (const l of lignesRoue.filter(x => x.id && !x.grise && !/^lang-|^theme-/.test(x.id))) {
    zones.push({ nom: `roue › ${l.texte}`, ouvrir: async () => a.menuRoue(l.id), portee: '.pp-modal-box:visible, .app-menu:visible', ouverte: true, sansClics: l.id === 'simplify' ? 'essais-ui.cjs' : null });
  }
  await cadre.click('#app-views');
  const vues = await cadre.locator('.app-menu [data-id^="view-"]').evaluateAll(els => els.map(e => ({ id: e.dataset.id, texte: e.innerText.split('\n')[0], grise: e.getAttribute('aria-disabled') === 'true' })));
  await page.keyboard.press('Escape');
  for (const v of vues.filter(x => !x.grise)) {
    zones.push({ nom: `vue ${v.texte}`, ouvrir: async () => { await cadre.click('#app-views'); await cadre.locator(`.app-menu [data-id="${v.id}"]`).click(); }, portee: '#calendar', vue: true });
  }
  zones.push(...zonesDeuxAgendas(cadre, page, a, env, env.donnees));

  const retour = async zone => {
    for (let i = 0; i < 3; i++) await page.keyboard.press('Escape');
    await a.fermerVolet();
    if ((await signatureDe(cadre)) !== base) await env.recharger();
    if (zone.nom === 'barre') await cadre.click('#app-next'); // « Aujourd'hui » a ainsi quelque chose à faire
    await zone.ouvrir();
    await page.waitForTimeout(400);
  };
  const bilanZones = [];

  for (const zone of zones) {
    if (filtre.length && !filtre.some(m => zone.nom.includes(m))) continue;
    process.stdout.write(`\n— ${zone.nom}\n`);
    const resume = { zone: zone.nom, boutons: 0, cliques: 0, sansEffet: [], destructifs: [], textes: 0 };
    try {
      // Chaque zone part d'une page neuve, les agendas tous montrés : la case de l'agenda ouvert, cliquée dans le volet, cache ses événements et la personne le garde (hors de
      // GFS, dans le navigateur, comme avant le lot 1) ; la zone suivante n'aurait plus d'événement à ouvrir (la fiche).
      await cadre.evaluate(() => { try { localStorage.removeItem('cal_side_agendas'); } catch (error) { /* sans stockage : rien à rendre */ } });
      // Les choix de la personne (affichage et vue du menu des vues, rubriques et agendas du volet, cases d'agendas) se gardent d'une visite à l'autre, dans le navigateur ou chez GFS :
      // un clic d'une zone les change pour toutes les zones d'après (week-ends cachés : la fiche ne trouvait plus d'événement ; une rubrique cachée : un bouton introuvable à la réouverture).
      // Chaque zone repart des choix d'origine, par le stockage de l'app (celui de GFS dans GFS, le navigateur ailleurs).
      await cadre.evaluate(async cles => { try { const { GfsLink } = await import(new URL('kit/js/gfs-link.js', document.baseURI).href); for (const cle of cles) await GfsLink.storageSet(cle, null); } catch (error) { /* hors de l'app : rien à rendre */ } },
        ['cal_display', 'cal_view', 'cal_side_sections', 'cal_side_hidden', 'cal_side_agendas', 'cal_shown']);
      await env.recharger();
      await retour(zone);
    } catch (e) {
      noter(zone.nom, 'ouverture', `la zone ne s'ouvre pas : ${String(e.message).split('\n')[0]}`);
      await page.screenshot({ path: path.join(sortie, `${LANGUE}-ouverture-${nomDeFichier(zone.nom)}.png`) }).catch(() => {});
      bilanZones.push(resume);
      continue;
    }
    await page.screenshot({ path: path.join(sortie, `${LANGUE}-${nomDeFichier(zone.nom)}.png`) });
    // Libellés : tout le texte visible du cadre (la zone ouverte et ce qui l'entoure).
    const textes = await lireTextes(cadre);
    resume.textes = textes.length;
    for (const c of analyserTextes(textes, { langue: LANGUE, colonnes: env.colonnes, donnees: env.donnees, permis: PERMIS })) noter(zone.nom, c.regle, c.detail, { texte: c.texte, ou: c.ou });
    for (const [regle, detail] of await geometrie(cadre, zone).catch(() => [])) noter(zone.nom, regle, detail);
    // Les mesures propres au terrain (dans GFS : rien de l'app ne passe sous la barre).
    if (env.mesuresZone) for (const c of await env.mesuresZone(zone).catch(e => [{ regle: 'mesure', detail: String(e.message).split('\n')[0] }])) noter(zone.nom, c.regle, c.detail);

    if (zone.sansClics) resume.destructifs.push(`toute la zone → ${zone.sansClics}`);
    if (!CLICS || zone.vue || zone.sansClics) { bilanZones.push(resume); continue; }
    // Clics : la liste des boutons de la zone, puis chacun cliqué depuis la zone fraîchement ouverte.
    const liste = await cadre.locator(zone.portee).first().locator(BOUTONS).evaluateAll(els => els.filter(e => e.checkVisibility?.() ?? true).map((e, i) => ({
      i, texte: (e.innerText || e.getAttribute('aria-label') || e.title || e.value || '').trim().split('\n')[0].slice(0, 60), id: e.id, data: e.dataset.id || e.dataset.tool || e.dataset.choice || '', grise: e.getAttribute('aria-disabled') === 'true' || e.disabled,
    }))).catch(() => []);
    resume.boutons = liste.length;
    // `donnee` : le bouton porte une donnée de l'agenda (un choix, un établissement, un événement), pas un libellé de l'app : la recette ne le liste pas bouton par bouton (recette-couverture.cjs).
    const cellules = new Set(env.donnees.map(x => String(x).trim()));
    const estDonnee = texte => cellules.has(texte) || cellules.has(texte.replace(/\s*\[.*\]$/, '')) || cellules.has(texte.replace(/\s*:\s*options$/, ''));
    resume.noms = liste.map(({ texte, id, data, grise }) => ({ texte, id, data, grise, donnee: !id && estDonnee(texte) }));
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
        // (Une rubrique repliée en cache d'autres, repliées aussi : on recommence tant qu'il en reste.)
        for (let tour = 0; tour < 4 && !signes.includes(signe); tour++) {
          const repliees = await cadre.locator(`${zone.portee} .side-head[aria-expanded="false"]`).all();
          if (!repliees.length) break;
          for (const tete of repliees) await tete.click().catch(() => {});
          signes = await relever();
        }
        const place = signes[b.i] === signe ? b.i : signes.indexOf(signe);
        if (place < 0) { noter(zone.nom, 'bouton introuvable à la réouverture', nomB); continue; }
        const cible = tous.nth(place);
        if (await cible.evaluate((e, sel) => e.matches(sel), DEJA_CHOISI, { timeout: 2000 })) continue;
        await cible.hover({ timeout: 2000 });
        await page.waitForTimeout(350);
        const avant = await env.capturer();
        const hors = env.effets();
        await cible.click({ timeout: 2000, force: true }); // force : un bouton grisé (aria-disabled) se clique quand même, il doit dire sa raison
        await page.waitForTimeout(900);
        const apres = await env.capturer();
        resume.cliques++;
        if (avant.equals(apres) && env.effets() === hors) {
          // Un grisé dont la raison est écrite dessous en permanence (« Seuls les attributs à valeurs… se filtrent ») n'a rien à montrer de plus au clic.
          if (b.grise && RAISON_ECRITE.some(re => re.test(b.texte))) continue;
          resume.sansEffet.push(nomB);
          noter(zone.nom, 'clic sans effet visible', nomB);
          fs.writeFileSync(path.join(sortie, `sans-effet-${nomDeFichier(zone.nom)}-${b.i}.png`), apres);
        }
      } catch (e) { noter(zone.nom, 'clic impossible', `${nomB} : ${String(e.message).split('\n')[0]}`); }
    }
    process.stdout.write(`  ${resume.cliques}/${resume.boutons} boutons cliqués, ${resume.sansEffet.length} sans effet visible, ${resume.destructifs.length} laissés aux essais dédiés\n`);
    bilanZones.push(resume);
  }
  for (const v of env.violations?.() ?? []) noter('page', 'erreur ou violation', v);
  ecrireBilan({ sortie, nom: env.nom, langue: LANGUE, constats, bilanZones });
  return { constats, bilanZones };
}

// Les données de l'agenda lues par un terrain : les chaînes des cellules (et les choix des colonnes) ne sont pas des libellés de l'app, elles sont retirées avant l'analyse.
// « Créé par », « Mis à la corbeille par », « Modéré par » (« Nom <adresse> ») : la fiche montre le nom seul, une donnée aussi.
function donneesDesTables({ colonnes, lignes }) {
  const donnees = [];
  for (const c of colonnes) {
    // Les choix d'une colonne sont des données aussi (« Refusé », « Validé par l'établissement » : des valeurs du statut que les infobulles de « À modérer » citent).
    try { donnees.push(...(JSON.parse(c.widgetOptions || '{}').choices ?? []).filter(x => typeof x === 'string')); } catch (e) { /* options illisibles : aucun choix */ }
  }
  for (const r of lignes) for (const v of Object.values(r)) if (typeof v === 'string') donnees.push(v); else if (Array.isArray(v)) donnees.push(...v.filter(x => typeof x === 'string' && x !== 'L'));
  for (const v of [...donnees]) for (const l of v.split('\n')) { const m = /^(?:.* · )?(.+?)\s*<[^<>\s]+@[^<>\s]+>$/.exec(l); if (m) donnees.push(m[1]); }
  return donnees;
}

module.exports = { balayer, aides, cadreSuivi, donneesDesTables, geometrie, recouvert, PERMIS };
