// La marque blanche (consigne 014 de GFS) dans un VRAI Grist (labo.cjs) : l'adresse du widget finit par `?marque=0` (Grist ajoute ses paramètres après) ; ni logo, ni nom ni site
// de Grist Factory dans le cadre, en clair et en sombre, en français et en anglais ; la ligne de licence reste ; le .ics part signé « -//Calendrier+//FR », ses UID gardent
// leur domaine. Sans le paramètre, rien ne change. Dans GFS, la même mesure se fait dans le labo de GFS (`?marque=0` à la fin de l'adresse de GFS, qui le recopie au cadre de l'app).
// Lancer Grist (`sh test/grist/lancer-grist.sh`), puis `node test/grist/essai-marque.cjs`.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { demarrer, creerDocument, ouvrir } = require('./labo.cjs');

const sortie = process.env.CAL_CAPTURES || path.join(__dirname, 'captures');
const resultats = [];
async function essai(nom, fn) {
  try { await fn(); resultats.push(true); process.stdout.write(`ok   ${nom}\n`); } catch (e) { resultats.push(false); process.stdout.write(`FAIL ${nom}\n     ${String(e.message || e.stack).split('\n').slice(0, 14).join(' | ').slice(0, 1500)}\n`); }
}

const auj = new Date();
const minuit = Date.UTC(auj.getFullYear(), auj.getMonth(), auj.getDate()) / 1000;
const evenements = { id: 'Evenements', colonnes: [{ id: 'Titre', type: 'Text' }, { id: 'Debut', type: 'DateTime:Europe/Paris' }, { id: 'Fin', type: 'DateTime:Europe/Paris' }],
  lignes: { Titre: ['Atelier'], Debut: [minuit + 8 * 3600], Fin: [minuit + 9 * 3600] } };

(async () => {
  const labo = await demarrer({ largeur: 1100, hauteur: 700 });
  const { page } = labo;
  const erreurs = [];
  page.on('pageerror', e => erreurs.push(e.message));
  let cadre;
  // Un agenda neuf ; `requete` finit l'adresse du widget que la vue garde.
  const agenda = async requete => {
    const doc = await creerDocument({ ...labo, widget: `${labo.widget}${requete}` }, { tables: [evenements], tableWidget: 'Evenements' });
    cadre = await ouvrir(labo, doc);
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'visible' });
    await cadre.click('#app-setup-window .pp-modal-primary');
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'hidden' });
    await cadre.locator('.app-bar-end #app-settings').waitFor();
  };
  const roue = async () => { await cadre.click('#app-settings'); return cadre.locator('#app-settings-menu .app-menu-credits').innerText(); };
  const choisir = async texte => { await cadre.click('#app-settings'); await cadre.locator('#app-settings-menu [role="menuitemradio"]', { hasText: texte }).click(); await page.keyboard.press('Escape'); };
  const toutLeTexte = () => cadre.evaluate(() => [document.title, document.body.innerText,
    ...[...document.querySelectorAll('[title], [aria-label], [alt]')].flatMap(e => [e.title, e.getAttribute('aria-label'), e.getAttribute('alt')])].filter(Boolean).join('\n'));
  const telecharger = async () => {
    await cadre.click('#app-settings');
    await cadre.locator('#app-settings-menu [data-id="export"]').click();
    await cadre.locator('#app-export-window .export-format[data-format="semaine"], #app-export-window [data-period="semaine"]').first().click();
    const [fichier] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }), cadre.locator('#app-export-window .export-format[data-format="ics"]').click()]);
    return fs.readFileSync(await fichier.path(), 'utf8');
  };

  await essai('?marque=0 : l\'adresse garde le paramètre derrière ceux de Grist ; ni logo ni nom de Grist Factory, en anglais puis en français, en clair puis en sombre ; la licence reste', async () => {
    await agenda('?marque=0');
    assert.equal(new URL(cadre.url()).searchParams.get('marque'), '0', cadre.url());
    assert.equal(await cadre.evaluate(() => document.documentElement.dataset.marque), 'blanche');
    assert.equal(await cadre.evaluate(() => document.title), 'Calendrier+');
    assert.equal(await cadre.locator('#app-logo').count(), 0);
    assert.equal(await cadre.locator('.app-bar-end').evaluate(e => e.lastElementChild?.id), 'app-settings', 'la roue au bout de la barre, rien à la place du logo');
    const vus = {};
    for (const [langue, theme] of [['English', 'Dark'], ['Français', 'Clair'], ['Français', 'Sombre']]) {
      await choisir(langue);
      await choisir(theme);
      vus[`${langue}-${theme}`] = await roue();
      const tout = await toutLeTexte();
      assert.doesNotMatch(tout, /Grist Factory|grist-factory|\bGFS\b/i, `${langue}, ${theme} : ${tout.slice(0, 300)}`);
      await cadre.locator('#app-settings-menu').screenshot({ path: path.join(sortie, `grist-marque-roue-${langue === 'English' ? 'en' : 'fr'}-${theme.toLowerCase()}.png`) });
      await page.keyboard.press('Escape');
    }
    assert.deepEqual(vus, { 'English-Dark': 'License GNU GPL v3.0', 'Français-Clair': 'Licence GNU GPL v3.0', 'Français-Sombre': 'Licence GNU GPL v3.0' });
    await page.screenshot({ path: path.join(sortie, 'grist-marque-blanche.png') });
  });

  await essai('?marque=0 à 700 × 400 : la barre tient, la roue au bout, sans logo', async () => {
    await page.setViewportSize({ width: 700, height: 400 });
    await page.waitForTimeout(800);
    const fin = await cadre.locator('.app-bar-end').evaluate(e => ({ dernier: e.lastElementChild?.id, droite: e.getBoundingClientRect().right, cadre: document.documentElement.clientWidth }));
    assert.equal(fin.dernier, 'app-settings');
    assert.ok(await cadre.locator('#app-bar').evaluate(b => b.scrollWidth <= b.clientWidth), 'la barre ne déborde pas');
    assert.ok(fin.droite <= fin.cadre, JSON.stringify(fin));
    await page.screenshot({ path: path.join(sortie, 'grist-marque-blanche-700.png') });
    await page.setViewportSize({ width: 1100, height: 700 });
  });

  await essai('?marque=0 : le .ics part du cadre du widget signé « -//Calendrier+//FR », ses UID gardent leur domaine', async () => {
    const texte = await telecharger();
    assert.match(texte, /\r\nPRODID:-\/\/Calendrier\+\/\/FR\r\n/);
    assert.match(texte, /UID:[^\r]*@calendrier-plus\.grist-factory\.fr/);
    assert.doesNotMatch(texte.replace(/^UID:.*$/gm, ''), /Grist Factory|grist-factory|\bGFS\b/i);
  });

  await essai('sans le paramètre, rien ne change : le logo, les Crédits avec le nom et le site, la signature du .ics', async () => {
    await agenda('');
    assert.equal(await cadre.evaluate(() => document.documentElement.dataset.marque ?? null), null);
    assert.equal(await cadre.evaluate(() => document.title), 'Calendrier+ · Grist Factory');
    assert.equal(await cadre.locator('.app-bar-end').evaluate(e => e.lastElementChild?.id), 'app-logo');
    await choisir('Français');
    assert.equal(await roue(), 'Grist Factory · grist-factory.fr · Licence GNU GPL v3.0');
    await page.keyboard.press('Escape');
    assert.match(await telecharger(), /\r\nPRODID:-\/\/Grist Factory\/\/Calendrier\+\/\/FR\r\n/);
  });

  await essai('aucune erreur de page', async () => assert.deepEqual(erreurs, []));
  await labo.navigateur.close();
  labo.serveur.close();
  const ok = resultats.filter(Boolean).length;
  process.stdout.write(`\n${ok}/${resultats.length} essais passés\n`);
  process.exit(ok === resultats.length ? 0 : 1);
})();
