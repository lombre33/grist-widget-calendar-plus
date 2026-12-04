// Le banc des essais dans le navigateur : un petit serveur de fichiers sur le dépôt, et Chromium. Pas un essai (le nom ne finit pas par .test.mjs) : les essais l'importent.
import http from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('../../', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg' };

export async function demarrer() {
  const serveur = http.createServer((requete, reponse) => {
    const chemin = normalize(join(root, decodeURIComponent(requete.url.split('?')[0])));
    if (!chemin.startsWith(root) || !existsSync(chemin) || statSync(chemin).isDirectory()) { reponse.writeHead(404).end(); return; }
    reponse.writeHead(200, { 'content-type': TYPES[extname(chemin)] || 'application/octet-stream' });
    createReadStream(chemin).pipe(reponse);
  });
  await new Promise(resolu => serveur.listen(0, '127.0.0.1', resolu));
  const adresse = `http://127.0.0.1:${serveur.address().port}`;
  const navigateur = await chromium.launch();

  // Une page de l'app autonome (la démonstration), prête quand la barre unique de l'app est là.
  // requete : la fin de l'adresse (« ?marque=0 » pour la marque blanche).
  async function ouvrir({ largeur = 700, hauteur = 400, langue = 'fr', contexte = null, requete = '' } = {}) {
    const ctx = contexte ?? await navigateur.newContext({ viewport: { width: largeur, height: hauteur }, locale: langue });
    const page = await ctx.newPage();
    // Le script d'API de Grist vient de docs.getgrist.com, que le navigateur d'essai ne joint pas : un script vide le remplace (hors de Grist, l'app ne s'en sert pas).
    await page.route('https://docs.getgrist.com/grist-plugin-api.js', route => route.fulfill({ status: 200, contentType: 'text/javascript', body: '' }));
    const erreurs = [];
    page.on('pageerror', erreur => erreurs.push(String(erreur)));
    page.on('console', message => { if (['error', 'warning'].includes(message.type())) erreurs.push(message.text()); });
    await page.goto(`${adresse}/index.html${requete}`);
    await page.waitForSelector('.app-bar');
    page.erreurs = erreurs;
    page.contexte = ctx;
    return page;
  }

  return {
    ouvrir,
    nouveauContexte: options => navigateur.newContext(options),
    async arreter() { await navigateur.close(); serveur.close(); },
  };
}
