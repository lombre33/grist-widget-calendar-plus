// Les filtres par agenda et « À modérer » de plusieurs agendas dans un VRAI Grist 1.7.19 (lot 3 des agendas multiples, conception du 04/12, section 4) : trois agendas dans un même
// document, « Absences » (modèle « Congés et absences »), « Communication » et « Presse » (deux fois le modèle « Événements innovation », modérés). « Communication » ouvert,
// le volet range les filtres en « Commun » (les attributs que filtrent au moins deux agendas affichés) puis une rubrique par agenda ; une case de « Commun » filtre chaque agenda
// qui a l'attribut ; une case d'un agenda ne filtre que lui ; « À modérer » réunit les événements en attente de « Communication » et de « Presse », le circuit se règle agenda
// par agenda, Annuler défait ; hors de GFS, les cases d'agendas ne s'écrivent ni dans Grist ni dans le navigateur. Lancer Grist (`sh test/grist/lancer-grist.sh`), puis
// `node test/grist/essai-filtres-agendas.cjs`.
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
  page.on('console', m => { if (m.type() === 'error' || /clé inconnue/.test(m.text())) erreurs.push(m.text()); });
  const shot = nom => page.screenshot({ path: path.join(sortie, `grist-filtres-agendas-${nom}.png`) });
  const attendre = async (fn, ms = 15000) => { const fin = Date.now() + ms; let v; while (Date.now() < fin) { v = await fn().catch(() => null); if (v) return v; await page.waitForTimeout(250); } return v; };
  let doc;
  let cadre;
  const evenements = async () => (await doc.api.table(doc.id, 'Calendrier_Events')).map(r => ({ id: r.id, ...r.fields }));
  const agendas = async () => (await doc.api.table(doc.id, 'Calendrier_Agendas')).map(r => ({ id: r.id, ...r.fields }));
  const volet = async () => {
    if (!(await cadre.locator('#side').isVisible())) await cadre.click('#app-side-toggle');
    const tete = cadre.locator('.side-section[data-key="agendas"] .side-head[aria-expanded="false"]');
    if (await tete.count()) await tete.click();
  };
  const SELECTEUR = '.cal-evt, .cal-bloc, .cal-carte, .cal-agenda-ligne, .cal-agenda-carte';
  const visible = async titre => (await cadre.locator(SELECTEUR, { hasText: titre }).count()) > 0;
  const visibles = async titres => Object.fromEntries(await Promise.all(titres.map(async titre => [titre, await visible(titre)])));
  const ligneAgenda = id => cadre.locator(`.side-agenda-line[data-agenda="${id}"]`);
  // La case d'un agenda, dans l'état voulu (« en tête » garde les cases : un agenda mis en tête peut en avoir avec lui).
  const cocher = async (id, voulu) => {
    const caseDe = ligneAgenda(id).locator('[role="checkbox"]');
    if ((await caseDe.getAttribute('aria-checked')) === String(voulu)) return;
    await caseDe.click();
    assert.ok(await attendre(async () => (await caseDe.getAttribute('aria-checked')) === String(voulu)));
  };
  const cles = () => cadre.locator('.side-section').evaluateAll(items => items.map(item => item.dataset.key));
  const titres = locator => locator.evaluateAll(items => items.map(item => item.textContent.trim()));
  async function nouvelAgenda(nom, modele) {
    await volet();
    await cadre.click('.side-add-agenda');
    await cadre.locator('#side-add-agenda-menu [data-id="new"]').click();
    const win = cadre.locator('#app-agenda-window');
    await win.locator('.pp-modal-box').waitFor();
    await win.locator(`#agenda-template [data-template="${modele}"]`).click();
    await win.locator('#agenda-name').fill(nom);
    if (await win.locator('#agenda-examples').count()) await win.locator('#agenda-examples').uncheck();
    await win.locator('.pp-modal-primary').click();
    await win.locator('.pp-modal-box').waitFor({ state: 'hidden', timeout: 30000 });
    return (await agendas()).find(a => a.Name === nom).id;
  }
  let absences;
  let communication;
  let presse;
  let options;
  const reglages = async () => ({ doc: (await doc.api.appeler(`/docs/${doc.id}/sql?q=${encodeURIComponent('select options from _grist_Views_section order by id')}`)).corps,
    attente: await page.locator('.test-section-menu-small-btn-save').count() });
  const statut = async titre => (await evenements()).find(e => e.Title === titre)?.Status;
  const ligneDe = async titre => (await evenements()).find(e => e.Title === titre);

  await essai('trois agendas du document, cinq événements ; « Presse » (le dernier créé) s\'ouvre, puis « Communication » est mis en tête', async () => {
    doc = await creerDocument(labo, { nom: 'Filtres par agenda', tables: [vue], tableWidget: 'Evenements' });
    cadre = await ouvrir(labo, doc);
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'visible' });
    await cadre.click('#app-setup-window .pp-modal-primary');
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'hidden' });
    absences = await nouvelAgenda('Absences', 'conges-absences');
    communication = await nouvelAgenda('Communication', 'evenements-innovation');
    presse = await nouvelAgenda('Presse', 'evenements-innovation');
    const h = n => minuit + n * 3600;
    await doc.api.actions(doc.id, [['BulkAddRecord', 'Calendrier_Events', [null, null, null, null, null], {
      Agenda: [absences, absences, communication, communication, presse],
      Title: ['Congé du matin', 'Télétravail du jeudi', 'Atelier prototype', 'Salon du soir', 'Communiqué de presse'],
      Start: [h(8), h(9), h(10), h(12), h(14)], End: [h(9), h(10), h(11), h(13), h(15)],
      Category: ['Congé', 'Télétravail', 'Atelier', 'Salon', 'Atelier'],
      Organizer: [null, null, 'LaBRI', 'LaBRI', 'Bordeaux INP'],
      Approval: ['Validé', 'Demandé', null, null, null],
      Status: [null, null, 'Proposé', 'Proposé', 'Proposé'] }]]);
    await volet();
    await ligneAgenda(communication).locator('.side-more').click();
    await cadre.locator('#side-agenda-menu [data-id="columns"]').click();
    await cadre.locator('#app-setup-window .pp-modal-box').waitFor();
    await page.keyboard.press('Escape');
    await cadre.locator('#app-setup-window .pp-modal-box').waitFor({ state: 'hidden' });
    assert.equal(await ligneAgenda(communication).getAttribute('data-open'), 'true', '« Communication » en tête');
    options = await reglages();
  });

  await essai('« Communication » seul : les rubriques d\'avant, ni « Commun » ni rubrique par agenda', async () => {
    await cadre.locator('body').press('5');
    await volet();
    await cocher(presse, false);
    await cocher(absences, false);
    await attendre(async () => (await cles()).every(cle => !cle.startsWith('filters:')));
    assert.ok((await cles()).every(cle => !cle.startsWith('filters:')), JSON.stringify(await cles()));
    assert.ok((await cles()).includes('attr:Category'));
    await shot('seul');
  });

  await essai('trois agendas affichés : « Commun » d\'abord, avec les agendas qui partagent chaque attribut, puis une rubrique par agenda ; chacun a sa pastille', async () => {
    await cocher(absences, true);
    await cocher(presse, true);
    await attendre(async () => (await cles()).includes('filters:common'));
    const ordre = await cles();
    assert.equal(ordre[0], 'agendas');
    assert.equal(ordre[1], 'filters:common', JSON.stringify(ordre));
    const commun = cadre.locator('.side-section[data-key="filters:common"]');
    const attributs = await titres(commun.locator('.side-subhead-title'));
    assert.ok(attributs.includes('Catégorie') || attributs.includes('Category'), `« Catégorie » est commune : ${attributs}`);
    const agendasDeCategorie = await commun.locator('.side-subhead-row[data-col="Category"] .side-subhead-sub').textContent();
    assert.match(agendasDeCategorie, /Absences/);
    assert.match(agendasDeCategorie, /Communication/);
    assert.match(agendasDeCategorie, /Presse/);
    // Ce que deux agendas partagent (le modèle « Événements innovation », deux fois) est commun à « Communication » et « Presse » seulement.
    const organisateur = await commun.locator('.side-subhead-row[data-col="Organizer"] .side-subhead-sub').textContent();
    assert.doesNotMatch(organisateur, /Absences/);
    assert.match(organisateur, /Communication, Presse|Presse, Communication/);
    // « Absences » garde ce qu'il est seul à filtrer ; une pastille par rubrique d'agenda.
    const section = cadre.locator(`.side-section[data-key="filters:agenda:${absences}"]`);
    assert.ok(await section.count(), '« Absences » a sa rubrique');
    assert.match(await section.locator('.side-head-title').textContent(), /Absences/);
    assert.ok(await section.locator('.side-agenda-dot').count());
    const attributsAbsences = await titres(section.locator('.side-subhead-title'));
    assert.ok(attributsAbsences.length && !attributsAbsences.some(n => /Catégorie|Category/.test(n)), `ses seuls attributs : ${attributsAbsences}`);
    await shot('trois');
  });

  await essai('une case de « Commun » filtre chaque agenda qui a l\'attribut : « Atelier » ne laisse que « Atelier prototype » et « Communiqué de presse » ; un agenda sans l\'attribut garde tout', async () => {
    const tous = ['Congé du matin', 'Télétravail du jeudi', 'Atelier prototype', 'Salon du soir', 'Communiqué de presse'];
    await attendre(async () => (await visibles(tous))['Salon du soir']);
    assert.deepEqual(Object.values(await visibles(tous)), [true, true, true, true, true]);
    const ligne = cadre.locator('.side-section[data-key="filters:common"] .side-subhead-row[data-col="Category"] ~ [role="checkbox"]', { hasText: 'Atelier' }).first();
    await ligne.click();
    assert.ok(await attendre(async () => !(await visible('Salon du soir'))), '« Salon du soir » (Salon) quitte le calendrier');
    assert.deepEqual(await visibles(tous), { 'Congé du matin': false, 'Télétravail du jeudi': false, 'Atelier prototype': true, 'Salon du soir': false, 'Communiqué de presse': true },
      'la case agit sur « Absences » aussi : elle a l\'attribut, ses événements n\'ont pas cette valeur');
    await shot('commun');
    await cadre.locator('.side-clear').click();
    assert.ok(await attendre(async () => await visible('Salon du soir')), 'Effacer les filtres rend tout');
  });

  const tous = ['Congé du matin', 'Télétravail du jeudi', 'Atelier prototype', 'Salon du soir', 'Communiqué de presse'];
  const effacer = async () => {
    await cadre.locator('.side-clear').click();
    assert.ok(await attendre(async () => (await visibles(tous))['Salon du soir'] && (await visibles(tous))['Télétravail du jeudi']), 'Effacer les filtres rend tout');
  };

  await essai('une case de la rubrique d\'un agenda ne filtre que lui : « Validé » (approbation, propre à « Absences ») retire « Télétravail du jeudi » et laisse les événements des autres agendas', async () => {
    const rubrique = cadre.locator(`.side-section[data-key="filters:agenda:${absences}"]`);
    await rubrique.locator('[role="checkbox"]', { hasText: 'Validé' }).first().click();
    assert.ok(await attendre(async () => !(await visible('Télétravail du jeudi'))));
    assert.deepEqual(await visibles(tous), { 'Congé du matin': true, 'Télétravail du jeudi': false, 'Atelier prototype': true, 'Salon du soir': true, 'Communiqué de presse': true });
    assert.equal((await rubrique.locator('.side-badge').textContent()).trim(), '1', 'le badge de la rubrique de l\'agenda');
    await shot('agenda');
    await effacer();
  });

  await essai('une case de « Commun » partagée par deux agendas : « Bordeaux INP » (organisateur) filtre « Communication » et « Presse », jamais « Absences », qui n\'a pas l\'attribut', async () => {
    await cadre.locator('.side-section[data-key="filters:common"] [role="checkbox"]', { hasText: 'Bordeaux INP' }).click();
    assert.ok(await attendre(async () => !(await visible('Salon du soir'))));
    assert.deepEqual(await visibles(tous), { 'Congé du matin': true, 'Télétravail du jeudi': true, 'Atelier prototype': false, 'Salon du soir': false, 'Communiqué de presse': true },
      '« Absences » n\'a pas l\'attribut : ses événements restent');
    assert.equal((await cadre.locator('.side-section[data-key="filters:common"] .side-badge').first().textContent()).trim(), '1');
    await effacer();
  });

  await essai('décocher « Absences » : sa case « Validé » se met de côté et revient quand il revient ; « Effacer les filtres » l\'efface aussi ; hors de GFS, rien n\'est gardé dans le navigateur ni dans Grist', async () => {
    const rubrique = () => cadre.locator(`.side-section[data-key="filters:agenda:${absences}"]`);
    await rubrique().locator('[role="checkbox"]', { hasText: 'Validé' }).first().click();
    await attendre(async () => !(await visible('Télétravail du jeudi')));
    await ligneAgenda(absences).locator('[role="checkbox"]').click();
    assert.ok(await attendre(async () => !(await visible('Congé du matin'))), 'les événements d\'« Absences » partent');
    assert.equal(await rubrique().count(), 0, 'sa rubrique aussi');
    assert.equal(await cadre.locator('.side-clear').count(), 0, 'son filtre ne pèse plus : plus aucun filtre actif');
    await ligneAgenda(absences).locator('[role="checkbox"]').click();
    assert.ok(await attendre(async () => (await visible('Congé du matin')) && !(await visible('Télétravail du jeudi'))), 'sa case revient avec lui');
    assert.equal(await rubrique().locator('[role="checkbox"][aria-checked="true"]').count(), 1);
    // Décoché de nouveau, puis « Effacer les filtres » (il en reste un : la case mise de côté ne compte pas, la recherche si) : rien ne revient ensuite.
    await ligneAgenda(absences).locator('[role="checkbox"]').click();
    await attendre(async () => !(await visible('Congé du matin')));
    await cadre.locator('.side-search-input').fill('prototype');
    await cadre.locator('.side-clear').click();
    await ligneAgenda(absences).locator('[role="checkbox"]').click();
    assert.ok(await attendre(async () => (await visible('Télétravail du jeudi')) && (await visible('Congé du matin'))), 'effacée, la case ne revient plus');
    assert.deepEqual(await cadre.evaluate(() => Object.keys(localStorage).filter(cle => /shown|agenda/i.test(cle))), [], 'rien sur les agendas affichés dans le navigateur');
    assert.deepEqual(await reglages(), options, 'ni dans les réglages de la vue');
  });

  await essai('« À modérer » avec « Communication » et « Presse » : les trois événements proposés, chacun avec son agenda ; « Valider » écrit le statut de son agenda, Annuler le rend', async () => {
    await cadre.click('#app-moderate');
    const win = cadre.locator('#app-moderation-window');
    await win.locator('.trash-item').first().waitFor();
    assert.equal(await win.locator('.trash-item').count(), 3);
    assert.deepEqual(await titres(win.locator('.trash-item .mod-agenda')).then(list => [...new Set(list)].sort()), ['Communication', 'Presse']);
    const intro = await win.locator('.attr-intro').textContent();
    assert.match(intro, /Communication/);
    assert.match(intro, /Presse/);
    await shot('moderer');
    const communique = win.locator('.trash-item', { hasText: 'Communiqué de presse' });
    assert.equal(await communique.getAttribute('data-agenda'), String(presse));
    await communique.locator('[data-moderate="validate"]').click();
    assert.ok(await attendre(async () => (await statut('Communiqué de presse')) !== 'Proposé'), 'le statut s\'écrit');
    assert.match(await statut('Communiqué de presse'), /Valid/);
    assert.equal(await statut('Atelier prototype'), 'Proposé', 'les autres ne bougent pas');
    await page.keyboard.press('Escape');
    await win.locator('.pp-modal-box').waitFor({ state: 'hidden' });
    await cadre.click('#app-undo');
    assert.ok(await attendre(async () => (await statut('Communiqué de presse')) === 'Proposé'), 'Annuler rend « Proposé »');
  });

  await essai('le nombre du bouton « À modérer » additionne les agendas modérés affichés ; sans « Presse », il retombe à deux', async () => {
    assert.equal((await cadre.locator('#app-moderate .app-bar-count').textContent()).trim(), '3');
    await volet();
    await ligneAgenda(presse).locator('[role="checkbox"]').click();
    assert.ok(await attendre(async () => (await cadre.locator('#app-moderate .app-bar-count').textContent()).trim() === '2'));
    await ligneAgenda(presse).locator('[role="checkbox"]').click();
    assert.ok(await attendre(async () => (await cadre.locator('#app-moderate .app-bar-count').textContent()).trim() === '3'));
  });

  await essai('le circuit se règle agenda par agenda : « Une étape » pour « Presse » met « Presse » en tête et n\'écrit que ses réglages ; « Communication » garde ses deux étapes ; Annuler le rend', async () => {
    const avant = await agendas();
    await cadre.click('#app-moderate');
    const win = cadre.locator('#app-moderation-window');
    await win.locator('.mod-circuit-agendas').waitFor();
    assert.deepEqual(await titres(win.locator('.mod-circuit-agendas [data-moderate]')).then(list => list.sort()), ['Communication', 'Presse']);
    await win.locator(`.mod-circuit-agendas [data-moderate="agenda-${presse}"]`).click();
    assert.equal(await win.locator(`.mod-circuit-agendas [data-moderate="agenda-${presse}"]`).getAttribute('aria-pressed'), 'true');
    await win.locator('.mod-circuit [data-moderate="one-step"]').click();
    const reglagesDe = async id => JSON.parse((await agendas()).find(a => a.id === id).Settings || '{}');
    assert.ok(await attendre(async () => !(await reglagesDe(presse)).moderation?.validated), 'les réglages de « Presse » n\'ont plus d\'étape de validation');
    assert.ok((await reglagesDe(communication)).moderation?.validated, '« Communication » garde ses deux étapes');
    assert.equal(JSON.stringify((await agendas()).find(a => a.id === communication).Settings), JSON.stringify(avant.find(a => a.id === communication).Settings), 'rien d\'écrit chez « Communication »');
    await page.keyboard.press('Escape');
    await win.locator('.pp-modal-box').waitFor({ state: 'hidden' });
    assert.equal(await ligneAgenda(presse).getAttribute('data-open'), 'true', '« Presse » est passé en tête de la page');
    await cadre.click('#app-undo');
    assert.ok(await attendre(async () => (await reglagesDe(presse)).moderation?.validated), 'Annuler rend ses deux étapes');
  });

  await essai('aucune erreur dans la page, ni clé de texte inconnue', async () => {
    assert.deepEqual(erreurs, []);
    assert.deepEqual(labo.violations ?? [], []);
  });

  await labo.fermer();
  const ok = resultats.filter(Boolean).length;
  process.stdout.write(`\n${ok}/${resultats.length} essais réussis\n`);
  process.exit(ok === resultats.length ? 0 : 1);
})();
