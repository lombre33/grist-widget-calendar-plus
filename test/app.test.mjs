// L'app autonome (app/, css/, index.html) : les règles du dépôt qui se lisent dans le code, et la carte d'importation à jour (GitHub Pages met tout en cache 10 minutes : `?v=` doit suivre).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { atteints, versionner } from '../outils/versionner.mjs';

const root = new URL('../', import.meta.url);
const lire = chemin => readFileSync(new URL(chemin, root), 'utf8');
function lister(dossier, filtre, relatif = '') {
  return readdirSync(new URL(`${dossier}/${relatif}`, root)).flatMap(nom => {
    const chemin = `${relatif}${nom}`;
    return statSync(new URL(`${dossier}/${chemin}`, root)).isDirectory() ? lister(dossier, filtre, `${chemin}/`) : (filtre.test(nom) ? [`${dossier}/${chemin}`] : []);
  });
}
const code = texte => texte.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1').replace(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"/g, "''").replace(/`(?:[^`\\]|\\.)*`/g, '``');
const scripts = lister('app', /\.js$/);
const feuilles = ['css/app.css', 'css/bar.css'];

test('le module du calendrier est celui du kit : plus de dossier calendrier/ ici, la page lie sa feuille et l\'importe', () => {
  assert.throws(() => readdirSync(new URL('calendrier', root)));
  assert.match(lire('index.html'), /kit\/css\/calendrier\.css\?v=/);
  assert.match(lire('app/main.js'), /kit\/js\/calendrier\/index\.js/);
});

test('la page a un seul repère principal, <main id="main">, qui porte le calendrier (axe-core : landmark-one-main)', () => {
  const html = lire('index.html');
  assert.equal(html.match(/<main\b/g)?.length, 1);
  assert.match(html, /<main id="main">\s*<div id="calendar"><\/div>\s*<\/main>/);
});

test('la raison d\'un geste grisé se fabrique en un seul endroit (app/reason.js) : aucun autre paragraphe role="status" caché à la main', () => {
  for (const file of scripts.filter(f => f !== 'app/reason.js')) {
    assert.doesNotMatch(lire(file), /role: 'status' \}\);\s*\n\s*\w+\.hidden = true;/, file);
  }
  assert.match(lire('app/reason.js'), /export function reasonLine/);
});

test('l\'app : pas de console, pas de window.onmessage, pas de HTML par chaîne, pas d\'attribut style, stockage dans un try/catch', () => {
  assert.ok(scripts.length >= 4);
  for (const chemin of scripts) {
    const corps = code(lire(chemin));
    assert.doesNotMatch(corps, /console\.(log|debug|info|trace|dir)\b/, chemin);
    assert.doesNotMatch(corps, /\bonmessage\s*=/, chemin);
    assert.doesNotMatch(corps, /\.innerHTML\b|\.outerHTML\b|insertAdjacentHTML|document\.write|\beval\s*\(|new Function\s*\(/, chemin);
    assert.doesNotMatch(corps, /\.setAttribute\(\s*'style'|\.style\.cssText|\.style\s*=\s/, chemin);
    assert.doesNotMatch(corps, /\b(localStorage|sessionStorage|indexedDB)\b/, `${chemin} : le stockage passe par le kit`);
  }
});

test('l\'app n\'importe que le kit, le module et elle-même, jamais une autre app', () => {
  for (const chemin of scripts) {
    for (const [, cible] of lire(chemin).matchAll(/^\s*import\s[^;]*?from\s+'([^']+)'/gm)) assert.match(cible, /^\.\.?\/(\.\.\/)?(kit\/js|app)?\/?[A-Za-z0-9_./-]*\.js$/, `${chemin} importe ${cible}`);
  }
});

test('les feuilles : aucune couleur ni z-index en dur, des jetons seulement', () => {
  for (const chemin of feuilles) assert.doesNotMatch(lire(chemin).replace(/\/\*[\s\S]*?\*\//g, ''), /#[0-9a-fA-F]{3,8}\b(?![^"]*")|\brgba?\(|\bhsla?\(|z-index\s*:\s*-?\d/, chemin);
});

test('aucun fichier ou dossier du site ne commence par « _ » ou « . » (hors .nojekyll), et .nojekyll est là', () => {
  const trouves = [];
  const parcourir = (dossier, relatif = '') => {
    for (const nom of readdirSync(new URL(`${dossier}${relatif}`, root))) {
      if (['node_modules', '.git', 'test'].includes(nom)) continue;
      if (/^[_.]/.test(nom) && nom !== '.nojekyll' && !(relatif === '' && ['.gitmodules', '.gitignore', '.github'].includes(nom))) trouves.push(`${relatif}${nom}`);
      if (statSync(new URL(`${dossier}${relatif}${nom}`, root)).isDirectory() && !/^[_.]/.test(nom) && nom !== 'kit') parcourir(dossier, `${relatif}${nom}/`);
    }
  };
  parcourir('');
  assert.deepEqual(trouves, []);
  assert.equal(readdirSync(root).includes('.nojekyll'), true);
});

test('la carte d\'importation suit les import depuis app/main.js : toute l\'app, le module du calendrier et ce qu\'il prend au kit, rien d\'autre', () => {
  const fichiers = atteints();
  const app = lister('app', /\.js$/);
  assert.deepEqual(app.filter(f => !fichiers.includes(f)), [], 'chaque fichier de app/ est chargé par la page');
  for (const f of ['kit/js/calendrier/index.js', 'kit/js/calendrier/lien-kit.js', 'kit/js/dom.js', 'kit/js/gfs-link.js', 'kit/js/violations-start.js']) assert.ok(fichiers.includes(f), f);
  assert.ok(!fichiers.some(f => f.startsWith('kit/js/synchro/')), 'le moteur de synchronisation du kit n\'est pas chargé');
  const faux = { 'a/main.js': "import { x } from './b.js';\nimport './c.js';\nexport { y } from '../d/e.js';", 'a/b.js': "import {\n  z,\n} from './c.js';", 'a/c.js': '', 'd/e.js': "import 'https://ailleurs.example/f.js';" };
  assert.deepEqual(atteints('a/main.js', chemin => faux[chemin] ?? null), ['a/b.js', 'a/c.js', 'a/main.js', 'd/e.js'], 'imports sur plusieurs lignes, sans nom, réexports ; jamais une adresse externe');
  const auPremierUsage = { 'a/main.js': "const m = await import('./g.js');\nimport('https://ailleurs.example/h.js');", 'a/g.js': '' };
  assert.deepEqual(atteints('a/main.js', chemin => auPremierUsage[chemin] ?? null), ['a/g.js', 'a/main.js'], 'un import au premier usage est servi et versionné ; jamais une adresse externe');
});

test('index.html : la carte d\'importation, l\'empreinte et les ?v= sont à jour (node outils/versionner.mjs)', () => {
  const version = JSON.parse(lire('package.json')).version;
  const fichiers = atteints();
  const html = lire('index.html');
  assert.equal(versionner(html, version, fichiers), html, 'relancez node outils/versionner.mjs');
  assert.match(html, new RegExp(`app/main\\.js\\?v=${version.replace(/\./g, '\\.')}`));
});

test('la politique de sécurité de la page : pas de style en ligne, pas d\'autre site que docs.getgrist.com/grist-plugin-api.js, les deux Grist de la preuve du propriétaire et les hôtes des agendas en lien (connect-src)', () => {
  const politique = lire('index.html').match(/Content-Security-Policy" content="([^"]+)"/)[1];
  assert.match(politique, /style-src 'self';/);
  assert.doesNotMatch(politique, /'unsafe-inline'/);
  const sites = [...politique.matchAll(/https?:\/\/[^\s;]+/g)].map(m => m[0]);
  assert.deepEqual(sites, ['https://docs.getgrist.com/grist-plugin-api.js', 'https://grist.numerique.gouv.fr', 'https://docs.getgrist.com', 'https://calendar.google.com', 'https://outlook.office365.com', 'https://outlook.office.com', 'https://outlook.live.com',
    'https://*.icloud.com', 'https://calendar.proton.me']);
  assert.doesNotMatch(lire('index.html'), /<style|style="/);
});

test('consigne 020 : le code de app/ est en anglais (fichiers, noms, clés de textes, id et classes) ; seuls les noms du module du kit restent les siens', () => {
  for (const ancien of ['app/demo.js', 'app/reglages.js', 'app/textes.js']) assert.ok(!scripts.includes(ancien), ancien);
  const anciens = /\b(racine|emplacement|hebergee|creerReglages|monterCoin|laisserLibre|lignesDeDemonstration|TEXTES|retraduire|ouvrirColonnes|ouvrirReglages|surLangue|calendrier|bandeau|fenetre|remplir|demarrer|hote)\b/;
  for (const chemin of scripts) assert.doesNotMatch(code(lire(chemin)), anciens, chemin);
  const tout = [...scripts.map(lire), ...feuilles.map(lire), lire('index.html')].join('\n');
  assert.doesNotMatch(tout, /'(etat|refus)\.|app\.(reglages|langue|fermer|annuler|editeur|licence)|col\.(titre|ouvrir|aucune|obligatoire|raison|erreur|formule|enregistrer|garder)\b/);
  assert.doesNotMatch(tout, /\b(app-(reglages|fenetre|ouvrir|avis|colonnes|g-)|colonnes-|reglages-|demo-bandeau)|id="calendrier"/);
});

test('les textes : chaque clé citée par app/ existe en français et en anglais, y compris celles des sortes d\'attributs', async () => {
  const { TEXTS } = await import('../app/texts.js');
  const { TEMPLATES } = await import('../app/grist/attribute-actions.js');
  const kit = lire('kit/js/calendrier/textes.js') + lire('kit/js/i18n.js');
  const citees = new Set(scripts.flatMap(chemin => [...lire(chemin).matchAll(/\bt\(\s*'([a-z]+\.[A-Za-z.]+)'/g)].map(m => m[1])));
  for (const t of TEMPLATES) {
    citees.add(`attr.tpl.${t.id}`);
    citees.add(`attr.tpl.${t.id}.desc`);
    if (t.ready) citees.add(`attr.tpl.${t.id}.name`);
    if (t.withValues) citees.add(`attr.tpl.${t.id}.values`);
    if (t.type) citees.add(`attr.type.${t.type}`);
    if (t.reason) citees.add(t.reason);
  }
  // « Personne » (consigne 004 de GFS) : les raisons de la griser, selon la réponse de GFS à `directories()`, et celles d'une personne qui n'entre pas dans une Référence.
  const { directoryRefusal } = await import('../app/grist/attribute-actions.js');
  const { personRefusalReason } = await import('../app/grist/people.js');
  for (const erreur of [{ code: 'GFS_INCONNU' }, { code: 'GFS_REFUSE' }, { code: 'GFS_ACCES' }, { message: 'GFS absent' }, {}]) {
    citees.add(directoryRefusal(erreur));
    citees.add(personRefusalReason(erreur));
  }
  for (const cle of ['attr.reason.directoryWait', 'attr.reason.directoryNone', 'attr.error.directory', 'person.noLine', 'person.otherDirectory', 'person.ref', 'person.formula', 'person.noColumn']) citees.add(cle);
  assert.ok(citees.size > 60, String(citees.size));
  for (const cle of citees) {
    if (TEXTS[cle]) { assert.ok(TEXTS[cle].fr && TEXTS[cle].en, cle); continue; }
    assert.ok(kit.includes(`'${cle}'`), `clé sans texte : ${cle}`);
  }
});

test('la démonstration : la catégorie des cartes et de la Liste est la valeur de « Catégorie », et quelques lignes ont un lieu', async () => {
  const { demoLine, demoRows } = await import('../app/demo-rows.js');
  const lines = demoRows(new Date('2026-11-25T10:00:00Z')).map(demoLine);
  assert.equal(lines.find(l => l.id === 3).categorie, 'Réunion');
  assert.equal(lines.find(l => l.id === 3).lieu, 'Salle 2');
  assert.equal(lines.find(l => l.id === 7).categorie, '', 'sans catégorie : du texte vide');
  assert.ok(lines.filter(l => l.lieu).length >= 2);
});
