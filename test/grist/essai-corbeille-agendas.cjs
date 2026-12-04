// La corbeille avec deux agendas dans un VRAI Grist (demande d'Antoine du 04/12 : « la corbeille doit permettre de filtrer, rechercher et voir par agenda ») : les agendas
// « Équipe » et « PUI » dans Calendrier_Events ; « PUI » ouvert, la corbeille montre d'abord les siens, « Tous les agendas » les trois avec leur agenda ; chercher, filtrer par type ;
// restaurer un événement d'« Équipe » depuis « PUI » ; « Vider la corbeille de « PUI »… » ne supprime que les siens, Annuler les remet. Lancer Grist
// (`sh test/grist/lancer-grist.sh`), puis `node test/grist/essai-corbeille-agendas.cjs`.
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
const vue = { id: 'Evenements', colonnes: [{ id: 'Titre', type: 'Text' }, { id: 'Debut', type: 'DateTime:Europe/Paris' }], lignes: { Titre: ['Hors agenda'], Debut: [minuit + 9 * 3600] } };

(async () => {
  const labo = await demarrer({ largeur: 1100, hauteur: 700 });
  const { page } = labo;
  const erreurs = [];
  page.on('pageerror', e => erreurs.push(e.message));
  const shot = nom => page.screenshot({ path: path.join(sortie, `grist-corbeille-agendas-${nom}.png`) });
  const attendre = async (fn, ms = 10000) => { const fin = Date.now() + ms; let v; while (Date.now() < fin) { v = await fn().catch(() => null); if (v) return v; await page.waitForTimeout(250); } return v; };
  const volet = async cadre => { if (!(await cadre.locator('#side').isVisible())) await cadre.click('#app-side-toggle'); await cadre.locator('#side').waitFor(); };
  let doc;
  let cadre;
  const evenements = async () => (await doc.api.table(doc.id, 'Calendrier_Events')).map(r => ({ id: r.id, ...r.fields }));
  const ligne = async titre => (await evenements()).find(l => l.Title === titre) ?? null;
  const agendas = async () => (await doc.api.table(doc.id, 'Calendrier_Agendas')).map(r => ({ id: r.id, ...r.fields }));
  const corbeille = async () => (await doc.api.colonnes(doc.id, 'Calendrier_Events')).find(c => c.fields.label === 'Supprimé le')?.id ?? null;
  const evt = titre => cadre.locator('.cal-evt, .cal-bloc, .cal-carte, .cal-agenda-ligne, .cal-agenda-carte', { hasText: titre }).first();
  const visible = async titre => (await cadre.locator('.cal-evt, .cal-bloc, .cal-carte, .cal-agenda-ligne, .cal-agenda-carte', { hasText: titre }).count()) > 0;
  async function nouvelAgenda(nom) {
    await volet(cadre);
    await cadre.click('.side-add-agenda');
    await cadre.locator('#side-add-agenda-menu [data-id="new"]').click();
    const win = cadre.locator('#app-agenda-window');
    await win.locator('.pp-modal-box').waitFor();
    await win.locator('#agenda-template [data-template="agenda-simple"]').click();
    await win.locator('#agenda-name').fill(nom);
    await win.locator('#agenda-examples').uncheck();
    await win.locator('.pp-modal-primary').click();
    await win.locator('.pp-modal-box').waitFor({ state: 'hidden', timeout: 30000 });
    return (await agendas()).find(a => a.Name === nom).id;
  }
  // Ajoute les événements dans Grist (l'API, comme une autre personne), puis les met à la corbeille depuis la fiche de l'agenda ouvert.
  async function aLaCorbeille(agenda, lignes) {
    await doc.api.actions(doc.id, [['BulkAddRecord', 'Calendrier_Events', lignes.map(() => null), { Agenda: lignes.map(() => agenda), Title: lignes.map(l => l.titre),
      Start: lignes.map((l, i) => minuit + (9 + 2 * i) * 3600), End: lignes.map((l, i) => minuit + (10 + 2 * i) * 3600), Category: lignes.map(l => l.type ?? ''), Place: lignes.map(l => l.lieu ?? '') }]]);
    await cadre.locator('body').press('5'); // la vue Liste
    for (const { titre } of lignes) {
      await evt(titre).waitFor({ timeout: 30000 }) // une autre table : relue toutes les 20 s (app/grist/port.js)
        .catch(async error => { await shot('echec'); throw error; });
      await evt(titre).click();
      await cadre.locator('.app-event-card [data-tool="trash"]').click();
      assert.ok(await attendre(async () => { const col = await corbeille(); return col && (await ligne(titre))?.[col]; }), `« ${titre} » à la corbeille`);
      await cadre.locator('.app-notice', { hasText: `« ${titre} » mis à la corbeille` }).waitFor();
      await page.waitForTimeout(1100); // deux gestes de la même seconde se rangent par numéro
    }
  }
  async function fenetre() {
    await cadre.click('#app-settings');
    await cadre.locator('#app-settings-menu [data-id="trash"]').click();
    const win = cadre.locator('#app-trash-window');
    await win.locator('.pp-modal-box').waitFor();
    return win;
  }
  const titres = win => win.locator('.trash-item .trash-title').allInnerTexts();

  await essai('deux agendas, « Équipe » puis « PUI » ; un événement d\'« Équipe » et deux de « PUI » à la corbeille, chacun depuis son agenda', async () => {
    doc = await creerDocument(labo, { nom: 'Corbeille par agenda', tables: [vue], tableWidget: 'Evenements' });
    cadre = await ouvrir(labo, doc);
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'visible' });
    await cadre.click('#app-setup-window .pp-modal-primary');
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'hidden' });
    const equipe = await nouvelAgenda('Équipe');
    await aLaCorbeille(equipe, [{ titre: 'Réunion', type: 'Conférence' }]);
    const pui = await nouvelAgenda('PUI');
    await aLaCorbeille(pui, [{ titre: 'Salon', type: 'Atelier', lieu: 'Amphi B' }, { titre: 'Atelier robotique', type: 'Atelier' }]);
    const col = await corbeille();
    assert.deepEqual((await evenements()).filter(e => e[col]).map(e => [e.Title, e.Agenda]), [['Réunion', equipe], ['Salon', pui], ['Atelier robotique', pui]]);
  });

  await essai('la fenêtre Corbeille dans « PUI » : les siens d\'abord ; la liste des agendas avec leur nombre ; « Tous les agendas » montre les trois avec leur agenda', async () => {
    const win = await fenetre();
    assert.deepEqual(await titres(win), ['Atelier robotique', 'Salon']);
    assert.deepEqual(await win.locator('#trash-agenda option').allInnerTexts(), ['Tous les agendas (3)', 'Équipe (1)', 'PUI (2)']);
    assert.equal(await win.locator('.app-trash-empty').innerText(), 'Vider la corbeille de « PUI »…');
    assert.deepEqual(await win.locator('.trash-filter .trash-filter-label').allInnerTexts(), ['Agenda', 'Catégorie', 'Supprimé', 'Par']);
    await shot('pui');
    await win.locator('#trash-agenda').selectOption({ label: 'Tous les agendas (3)' });
    assert.deepEqual(await titres(win), ['Atelier robotique', 'Salon', 'Réunion']);
    assert.deepEqual(await win.locator('.trash-agenda').allInnerTexts(), ['Agenda « PUI »', 'Agenda « PUI »', 'Agenda « Équipe »']);
    assert.equal(await win.locator('.trash-item [data-trash="restore"][aria-disabled="true"]').count(), 0, 'la propriétaire administre les deux');
    assert.equal(await win.locator('.trash-by').count(), 3, '« Mis à la corbeille par » pour l\'administration');
    assert.equal(await win.locator('.app-trash-empty').innerText(), 'Vider la corbeille…');
    await shot('tous');
  });

  await essai('chercher « amphi » puis filtrer par type et par moment : la liste suit, le nombre montré ; « Effacer les filtres » garde l\'agenda choisi', async () => {
    const win = cadre.locator('#app-trash-window');
    await win.locator('#trash-search').fill('amphi');
    assert.deepEqual(await titres(win), ['Salon']);
    assert.match(await win.locator('.trash-count').innerText(), /^1 événement montré sur 3\./);
    assert.equal(await win.locator('.app-trash-empty').innerText(), 'Supprimer l\'événement montré…');
    await win.locator('.trash-clear').click();
    await win.locator('#trash-kind').selectOption('Conférence');
    assert.deepEqual(await titres(win), ['Réunion']);
    await win.locator('#trash-kind').selectOption('');
    await win.locator('#trash-when').selectOption('older');
    assert.equal(await win.locator('.trash-none').innerText(), 'Aucun événement de la corbeille ne correspond.');
    await win.locator('.trash-clear').click();
    assert.equal(await win.locator('#trash-agenda').inputValue(), 'all');
    assert.deepEqual(await titres(win), ['Atelier robotique', 'Salon', 'Réunion']);
  });

  await essai('restaurer « Réunion » (agenda « Équipe ») depuis « PUI » : Grist vide sa date ; il retourne dans « Équipe », pas dans « PUI »', async () => {
    const win = cadre.locator('#app-trash-window');
    await win.locator('.trash-item', { hasText: 'Réunion' }).locator('[data-trash="restore"]').click();
    const col = await corbeille();
    assert.ok(await attendre(async () => !(await ligne('Réunion'))[col]), 'restauré dans Grist');
    assert.ok(await attendre(async () => (await titres(win)).length === 2));
    assert.deepEqual(await win.locator('#trash-agenda option').allInnerTexts(), ['Tous les agendas (2)', 'PUI (2)']);
    await page.keyboard.press('Escape');
    await cadre.locator('#app-trash-window .pp-modal-box').waitFor({ state: 'hidden' });
    await page.waitForTimeout(800);
    assert.equal(await visible('Réunion'), false, 'pas dans le calendrier de « PUI »');
  });

  await essai('« Vider la corbeille de « PUI »… » : confirmation, puis seuls ses événements quittent Grist ; Annuler les remet avec leur numéro', async () => {
    const avant = await evenements();
    const win = await fenetre();
    assert.equal(await win.locator('#trash-agenda').inputValue(), String((await agendas()).find(a => a.Name === 'PUI').id), 'rouverte : l\'agenda ouvert d\'abord');
    await win.locator('.app-trash-empty').click();
    const confirmer = cadre.locator('#pp-dialog-modal .pp-modal-box');
    await confirmer.waitFor();
    assert.match(await confirmer.innerText(), /Vider la corbeille de « PUI » \?.*2 événements quittent l'agenda « PUI », pour toutes les personnes/s);
    await shot('vider');
    await cadre.locator('#pp-dialog-modal .pp-modal-primary').click();
    assert.ok(await attendre(async () => (await evenements()).length === avant.length - 2), 'deux lignes parties');
    assert.deepEqual((await evenements()).map(e => e.Title).sort(), ['Réunion']);
    await win.locator('.trash-none').waitFor();
    assert.equal(await win.locator('.trash-none').innerText(), 'La corbeille est vide.');
    await page.keyboard.press('Escape');
    await cadre.click('#app-undo');
    assert.ok(await attendre(async () => (await evenements()).length === avant.length), 'Annuler les remet');
    assert.deepEqual((await evenements()).map(e => [e.id, e.Title]), avant.map(e => [e.id, e.Title]));
  });

  await essai('dans le panneau de 700 × 400 : la barre de filtres tient, rien ne déborde', async () => {
    await page.setViewportSize({ width: 700, height: 400 });
    const win = await fenetre();
    await win.locator('#trash-agenda').selectOption('all');
    const debord = await win.locator('.pp-modal-box').evaluate(box => box.scrollWidth - box.clientWidth);
    assert.ok(debord <= 1, `débordement de ${debord} px`);
    await shot('700');
    await page.keyboard.press('Escape');
    await page.setViewportSize({ width: 1100, height: 700 });
    assert.deepEqual(erreurs, []);
  });

  await labo.fermer();
  const ok = resultats.filter(Boolean).length;
  process.stdout.write(`\n${ok}/${resultats.length} essais réussis\n`);
  process.exit(ok === resultats.length ? 0 : 1);
})();
