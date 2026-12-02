// Génère la carte d'importation (adresses versionnées `?v=`) et l'empreinte de la politique de sécurité de index.html. Ce qu'un outil génère est commité. À lancer après chaque changement de JS ou de CSS :
//   node outils/versionner.mjs            (la version vient de package.json ; montez-la d'abord)
// GitHub Pages met tout en cache 10 minutes : sans `?v=`, une correction n'arrive pas. Une seule adresse par module, la même partout.
// La carte ne nomme que les modules que la page charge vraiment, en suivant les `import` depuis `app/main.js` : le reste du kit (synchro, partage…) n'est ni servi
// à la page ni dans sa surface d'audit.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, normalize, relative } from 'node:path';

const root = new URL('../', import.meta.url).pathname;
export const ENTREE = 'app/main.js';
// `import … from '…'`, `export … from '…'` et `import '…'` : les chemins relatifs seulement (aucun import calculé).
const IMPORTS = /(?:^|[\s;])(?:import|export)\s+(?:[^'"]*?\sfrom\s*)?['"](\.{1,2}\/[^'"]+)['"]/g;
// `import('…')` : un module chargé au premier usage (l'export .ics) est servi et versionné comme les autres.
const DYNAMIC = /\bimport\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g;

// Les modules atteints depuis `entree` (chemins relatifs au dépôt, triés). `lire(chemin)` rend le texte d'un fichier, ou null s'il n'existe pas.
export function atteints(entree = ENTREE, lire = chemin => (existsSync(join(root, chemin)) ? readFileSync(join(root, chemin), 'utf8') : null)) {
  const vus = new Set();
  const aVoir = [normalize(entree)];
  while (aVoir.length) {
    const fichier = aVoir.pop();
    if (vus.has(fichier)) continue;
    const texte = lire(fichier);
    if (texte === null) continue;
    vus.add(fichier);
    for (const [, chemin] of [...texte.matchAll(IMPORTS), ...texte.matchAll(DYNAMIC)]) aVoir.push(normalize(join(dirname(fichier), chemin)));
  }
  return [...vus].map(f => relative('.', f)).sort();
}

export function carte(version, fichiers) {
  return JSON.stringify({ imports: Object.fromEntries(fichiers.map(f => [`./${f}`, `./${f}?v=${version}`])) }, null, 2);
}

export const empreinte = texte => `'sha256-${createHash('sha256').update(texte).digest('base64')}'`;

export function versionner(html, version, fichiers) {
  const corps = `\n${carte(version, fichiers)}\n`;
  return html
    .replace(/(<script type="importmap">)[\s\S]*?(<\/script>)/, `$1${corps}$2`)
    .replace(/'sha256-[A-Za-z0-9+/=]+'/, empreinte(corps))
    .replace(/\?v=[0-9.]+(?=")/g, `?v=${version}`);
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;
  const fichiers = atteints();
  const chemin = join(root, 'index.html');
  writeFileSync(chemin, versionner(readFileSync(chemin, 'utf8'), version, fichiers));
  process.stdout.write(`index.html : version ${version}, ${fichiers.length} modules\n`);
}
