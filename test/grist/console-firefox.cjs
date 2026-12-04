// La console de Calendrier+ sous Firefox, le navigateur du porteur, dans un vrai Grist (labo.cjs) : ce qu'elle montre quand la personne l'ouvre (règle T-10 de docs/recette.md).
// Ce qu'il fait : un document neuf avec Calendrier+, ouvert dans Firefox sans écran ; puis les outils de développement branchés après coup, par le protocole de Firefox,
// comme quand la personne ouvre la console ; puis tous les messages de la console qui viennent du cadre de Calendrier+. Attendu : aucun. Ceux de la page de Grist sont
// montrés à part, sans compter. Options : CAL_ATTENTE=<ms> (attendre avant d'ouvrir la console), CAL_GC=1 (faire ramasser les miettes d'abord), CAL_RELIRE=1 (voir plus bas).
// Les relectures de la console (04/12/2026, journal du porteur dans GFS) : à son ouverture, Firefox relit les fichiers dont la page ne garde plus rien en mémoire (un module
// qui ne garde aucune fonction, comme app/texts.js : ses lignes sont libérées après son évaluation), et il les relit sous la politique de la page, en requête « autre », que
// seule `default-src` règle (code de Firefox 161 : devtools/server/actors/thread.js, addAllSources puis _resurrectSource ; utils/sources-manager.js, _fetchURLContents ;
// shared/DevToolsUtils.js, newChannelForURL : TYPE_OTHER et le document de la page ; NetUtil.sys.mjs:142). Avec `default-src 'none'`, gardé (le porteur, 04/12 : ne pas
// assouplir les règles pour ça, les calibrer entre les apps : demande dans GFS-ETAT.md), chaque relecture écrit « blocked the loading of a resource (default-src) ».
// Un Firefox neuf ne libère pas ces fichiers en quelques minutes : CAL_RELIRE=1 relit chaque fichier chargé exactement comme la console le ferait (DevToolsUtils.fetch avec
// la fenêtre de l'app, dans son processus) et montre ce qu'elle écrirait ; ces lignes-là sont comptées à part, pas dans la sortie.
// Lancer : Grist du labo (`sh test/grist/lancer-grist.sh`), Firefox installé (CAL_FIREFOX=<exécutable>, sinon les emplacements usuels ; dans le cloud, Firefox de
// conda-forge, voir docs/recette.md), puis `node test/grist/console-firefox.cjs`. Sortie : 0 si aucun message ne vient de Calendrier+, 1 sinon, 2 si l'essai n'a pas pu se faire.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const { spawn } = require('node:child_process');
const { demarrer, creerDocument, GRIST } = require('./labo.cjs');

const attendre = ms => new Promise(r => setTimeout(r, ms));
const EMPLACEMENTS = [process.env.CAL_FIREFOX, path.join(os.homedir(), '.cache', 'gfs-firefox', 'root', 'envs', 'ff', 'bin', 'firefox'), '/usr/bin/firefox', '/usr/local/bin/firefox',
  '/Applications/Firefox.app/Contents/MacOS/firefox'];

// Réglages du profil : les outils de développement joignables par le protocole de Firefox, sans question ; rien qui appelle le réseau ; pas de mandataire (le labo est local).
const PREFS = {
  'devtools.debugger.remote-enabled': true, 'devtools.chrome.enabled': true, 'devtools.debugger.prompt-connection': false, 'network.proxy.type': 0,
  'browser.shell.checkDefaultBrowser': false, 'app.update.enabled': false, 'extensions.update.enabled': false, 'media.gmp-manager.updateEnabled': false,
  'browser.safebrowsing.update.enabled': false, 'network.connectivity-service.enabled': false, 'network.captive-portal-service.enabled': false,
  'datareporting.policy.dataSubmissionEnabled': false, 'browser.aboutwelcome.enabled': false, 'intl.accept_languages': 'fr-FR, fr', 'intl.locale.requested': 'fr',
};

// Le protocole des outils de développement de Firefox : des paquets « longueur:JSON » sur TCP. Une demande à un acteur reçoit sa réponse dans l'ordre ; un paquet qui
// porte un `type` sans demande en attente de ce type est un événement.
async function brancher(port) {
  const socket = net.connect(port, '127.0.0.1');
  await new Promise((resolve, reject) => { socket.once('connect', resolve); socket.once('error', reject); });
  let tampon = Buffer.alloc(0);
  const attente = new Map();
  const evenements = [];
  let accueil;
  const accueilli = new Promise(r => { accueil = r; });
  const recevoir = paquet => {
    if (paquet.from === 'root' && paquet.applicationType) { accueil(paquet); return; }
    const file = attente.get(paquet.from) || [];
    if (!file.length || (paquet.type && file[0].type !== paquet.type)) { evenements.push(paquet); return; }
    const { resolve, reject } = file.shift();
    if (paquet.error) reject(new Error(`${paquet.error} : ${paquet.message}`)); else resolve(paquet);
  };
  socket.on('data', morceau => {
    tampon = Buffer.concat([tampon, morceau]);
    for (let deux = tampon.indexOf(0x3a); deux >= 0; deux = tampon.indexOf(0x3a)) {
      const longueur = Number(tampon.subarray(0, deux).toString());
      if (tampon.length < deux + 1 + longueur) return;
      recevoir(JSON.parse(tampon.subarray(deux + 1, deux + 1 + longueur).toString()));
      tampon = tampon.subarray(deux + 1 + longueur);
    }
  });
  const demander = (to, type, extra = {}, typeReponse) => new Promise((resolve, reject) => {
    if (!attente.has(to)) attente.set(to, []);
    attente.get(to).push({ resolve, reject, type: typeReponse });
    const octets = Buffer.from(JSON.stringify({ to, type, ...extra }));
    socket.write(`${octets.length}:`);
    socket.write(octets);
  });
  await accueilli;
  return { demander, evenements, fermer: () => socket.destroy() };
}

// Évalue `texte` dans la console d'un acteur et rend le résultat (le protocole répond par un événement `evaluationResult`).
async function evaluer(rdp, consoleActor, texte) {
  const { resultID } = await rdp.demander(consoleActor, 'evaluateJSAsync', { text: texte });
  for (let i = 0; i < 200; i++) {
    const ev = rdp.evenements.find(e => e.type === 'evaluationResult' && e.resultID === resultID);
    if (ev?.exceptionMessage) return `exception ${ev.exceptionMessage}`;
    // Une chaîne longue n'arrive que par son début : le reste se demande à son acteur.
    if (ev) return ev.result?.type === 'longString' ? (await rdp.demander(ev.result.actor, 'substring', { start: 0, end: ev.result.length })).substring : ev.result;
    await attendre(50);
  }
  return 'sans réponse';
}

// Relit chaque adresse comme les outils de développement de Firefox relisent un fichier libéré : `DevToolsUtils.fetch(adresse, { window })`, avec la fenêtre de
// Calendrier+, depuis le processus qui la porte (on cherche ce processus par l'identifiant de la fenêtre). Rend [[adresse, 'lu' | 'refusé', détail]].
async function relire(rdp, cible, adresses) {
  const { processes } = await rdp.demander('root', 'listProcesses');
  const code = `(() => {
    const G = Cu.getGlobalForObject(ChromeUtils.importESModule('resource://gre/modules/XPCOMUtils.sys.mjs').XPCOMUtils);
    const fenetre = G.WindowGlobalChild.getByInnerWindowId(${cible.innerWindowId})?.browsingContext?.window;
    if (!fenetre) return 'absente';
    const { require } = ChromeUtils.importESModule('resource://devtools/shared/loader/Loader.sys.mjs');
    const DevToolsUtils = require('devtools/shared/DevToolsUtils');
    globalThis.calRelu = null;
    Promise.all(${JSON.stringify(adresses)}.map(a => DevToolsUtils.fetch(a, { window: fenetre, loadFromCache: false })
      .then(r => [a, 'lu', r.content.length], e => [a, 'refusé', String(e.result || e).slice(0, 80)]))).then(r => { globalThis.calRelu = r; });
    return 'lancée';
  })()`;
  for (const processus of processes.filter(p => !p.isParent)) {
    const cibleProcessus = (await rdp.demander(processus.actor, 'getTarget').catch(() => null))?.process;
    if (!cibleProcessus || await evaluer(rdp, cibleProcessus.consoleActor, code) !== 'lancée') continue;
    for (let i = 0; i < 150; i++) {
      await attendre(200);
      const relu = JSON.parse(await evaluer(rdp, cibleProcessus.consoleActor, 'JSON.stringify(globalThis.calRelu)'));
      if (relu) return relu;
    }
    throw new Error('la relecture n\'a pas fini en 30 s');
  }
  throw new Error('fenêtre de Calendrier+ introuvable dans les processus de Firefox');
}

function lancerFirefox(adresse, port) {
  const executable = EMPLACEMENTS.find(p => p && fs.existsSync(p));
  if (!executable) throw new Error('Firefox introuvable : CAL_FIREFOX=<exécutable> (voir docs/recette.md, règle T-10)');
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'cal-firefox-'));
  fs.writeFileSync(path.join(profil, 'user.js'), Object.entries(PREFS).map(([k, v]) => `user_pref(${JSON.stringify(k)}, ${JSON.stringify(v)});`).join('\n'));
  const processus = spawn(executable, ['-headless', '-no-remote', '-profile', profil, '--start-debugger-server', String(port), adresse], { stdio: 'ignore' });
  return { processus, fermer: () => { processus.kill(); fs.rmSync(profil, { recursive: true, force: true }); } };
}

// Attend que Firefox ait chargé Calendrier+ (app/main.js servi), puis que plus rien ne soit servi pendant 3 s (les modules et les feuilles), 60 s au plus.
async function attendreCalendrier(servis) {
  for (let i = 0; i < 600 && !servis.includes('/app/main.js'); i++) await attendre(100);
  if (!servis.includes('/app/main.js')) throw new Error('Firefox n\'a pas chargé Calendrier+ en 60 s');
  for (let avant = -1; avant !== servis.length;) { avant = servis.length; await attendre(3000); }
}

// Demande aux processus de la page de ramasser leurs miettes (comme « GC » et « Minimiser la mémoire » de about:memory), trois fois : ce qu'une page libère au fil du temps.
async function ramasser(rdp) {
  const parent = await rdp.demander('root', 'getProcess', { id: 0 });
  const { process: cible } = await rdp.demander(parent.processDescriptor.actor, 'getTarget');
  for (let i = 0; i < 3; i++) {
    await evaluer(rdp, cible.consoleActor, 'Services.obs.notifyObservers(null, "child-gc-request"); Services.obs.notifyObservers(null, "child-cc-request"); Services.obs.notifyObservers(null, "child-mmu-request"); 1');
    await attendre(1500);
  }
}

const portLibre = () => new Promise(r => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => r(port)); }); });

// Les messages de la console, rangés : ceux du cadre de Calendrier+ (ou qui citent son adresse) et ceux du reste de la page (Grist).
function messages(evenements, cible, origine) {
  const tous = evenements.filter(e => e.type === 'resources-available-array').flatMap(e => e.array).flatMap(([type, liste]) => liste.map(r => ({ type, ...r })));
  const lignes = tous.filter(r => r.type === 'error-message' || (r.type === 'console-message' && ['error', 'warn'].includes(r.message?.level))).map(r => {
    const m = r.pageError || r.message;
    const texte = r.pageError ? m.errorMessage : (m.arguments || []).map(a => (typeof a === 'object' ? a?.class || a?.type : a)).join(' ');
    return { fenetre: m.innerWindowID, source: m.sourceName || m.filename || '', texte: String(texte) };
  });
  const deCalendrier = l => l.fenetre === cible.innerWindowId || l.source.startsWith(origine) || l.texte.includes(origine);
  return { calendrier: lignes.filter(deCalendrier), grist: lignes.filter(l => !deCalendrier(l)) };
}

const EVENEMENTS = (() => {
  const jour = 86400;
  const lundi = Math.floor(Date.now() / 1000 / jour) * jour;
  return {
    id: 'Evenements',
    colonnes: [{ id: 'Titre', type: 'Text' }, { id: 'Debut', type: 'DateTime:Europe/Paris' }, { id: 'Fin', type: 'DateTime:Europe/Paris' }, { id: 'Lieu', type: 'Text' }],
    lignes: { Titre: ['Atelier', 'Comité', 'Revue'], Debut: [lundi + 9 * 3600, lundi + jour + 14 * 3600, lundi + 2 * jour], Fin: [lundi + 11 * 3600, lundi + jour + 16 * 3600, null], Lieu: ['Salle A', '', 'En ligne'] },
  };
})();

async function principal() {
  const labo = await demarrer({ apiLocale: true });
  let firefox = null;
  let rdp = null;
  try {
    const doc = await creerDocument(labo, { nom: 'Console Firefox', tables: [EVENEMENTS] });
    await labo.navigateur.close();
    const port = await portLibre();
    firefox = lancerFirefox(`${GRIST}/o/docs/${doc.id}/x/p/${doc.vue}`, port);
    await attendreCalendrier(labo.serveur.servis);
    rdp = await brancher(port);
    if (process.env.CAL_ATTENTE) await attendre(Number(process.env.CAL_ATTENTE));
    if (process.env.CAL_GC) await ramasser(rdp);
    const { tabs } = await rdp.demander('root', 'listTabs');
    const onglet = tabs.find(t => t.url.startsWith(GRIST)) || tabs[0];
    const veilleur = await rdp.demander(onglet.actor, 'getWatcher', { isServerTargetSwitchingEnabled: true, isPopupDebuggingEnabled: false });
    await rdp.demander(veilleur.actor, 'watchTargets', { targetType: 'frame' });
    await rdp.demander(veilleur.actor, 'watchResources', { resourceTypes: ['error-message', 'console-message', 'source'] });
    await attendre(3000);
    const origine = new URL(labo.widget).origin;
    const cible = rdp.evenements.filter(e => e.type === 'target-available-form').map(e => e.target).find(t => t.url.startsWith(origine));
    if (!cible) throw new Error('le cadre de Calendrier+ n\'est pas parmi les cadres de la page');
    const adresses = [...new Set(labo.serveur.servis.filter(p => /\.(js|css|html)$/.test(p)))].map(p => `${origine}${p}`);
    const relus = process.env.CAL_RELIRE === '1' ? await relire(rdp, cible, adresses) : [];
    await attendre(1500);
    return { relus, ...messages(rdp.evenements, cible, origine) };
  } finally {
    rdp?.fermer();
    firefox?.fermer();
    await labo.navigateur.close().catch(() => {});
    labo.serveur.close();
  }
}

principal().then(({ relus, calendrier, grist }) => {
  // Une ligne « (default-src) » qui nomme un fichier relu vient de la relecture (CAL_RELIRE=1), pas de l'app.
  // Firefox en résume la suite par « Prevented too many CSP reports » : elle aussi.
  const relu = l => relus.length > 0 && ((/\(default-src\)/.test(l.texte) && relus.some(([adresse]) => l.texte.includes(adresse))) || /too many CSP reports/.test(l.texte));
  const refuses = relus.filter(([, etat]) => etat !== 'lu');
  if (relus.length) process.stdout.write(`Relectures de la console de Firefox (CAL_RELIRE) : ${relus.length - refuses.length} lues, ${refuses.length} refusées par la politique de la page (non comptées)\n`);
  const propres = calendrier.filter(l => !relu(l));
  process.stdout.write(`Messages de la console venus de Calendrier+ : ${propres.length}\n`);
  for (const l of propres) process.stdout.write(`  ${l.texte.slice(0, 240)}\n`);
  process.stdout.write(`Messages de la page de Grist (hors Calendrier+, non comptés) : ${grist.length}\n`);
  for (const l of grist.slice(0, 10)) process.stdout.write(`  ${l.texte.slice(0, 160)}\n`);
  process.exitCode = propres.length ? 1 : 0;
}, erreur => { process.stdout.write(`ÉCHEC ${erreur.message}\n`); process.exitCode = 2; });
