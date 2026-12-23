// Lot 1 des agendas multiples dans un vrai navigateur, à 700 × 400 : le volet « Agendas » avec une case par agenda du document, rangée par origine (consigne 008 de GFS), et le
// « ⋯ » de chacun ; la ligne « Agenda » de la bulle de création, dont le choix change les champs, le bandeau et la note. Les modules tournent dans la page de démonstration,
// avec des gestes d'essai ; ce que Grist et GFS en font se mesure dans le labo (test/grist/essai-agendas-affiches.cjs).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { demarrer } from './banc.mjs';

let banc;
before(async () => { banc = await demarrer(); });
after(async () => { await banc?.arreter(); });

async function avecLaPage(options, essai) {
  const page = await banc.ouvrir(options);
  try {
    await essai(page);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
}

// Le volet de l'essai, posé à côté de celui de la démonstration : trois agendas du document, deux affichés ; chaque geste est gardé dans `gestes`.
async function volet(page, { problem = null, caches = [] } = {}) {
  await page.evaluate(async ({ problem, caches }) => {
    const { createSidePanel } = await import('/app/side/panel.js');
    const { I18n } = await import('/kit/js/i18n.js');
    globalThis.gestes = [];
    const note = (...args) => globalThis.gestes.push(args);
    const panneau = createSidePanel({ I18n, storage: { get: key => (key === 'cal_side_agendas' ? caches : null), set: () => {} }, onOpenColumns: () => note('columns'), actions: { card: { open: () => note('card') } } });
    panneau.element.id = 'essai-volet';
    panneau.element.style.cssText = 'position: fixed; left: 0; top: 0; width: 240px; height: 400px; z-index: 60; background: var(--surface);';
    document.body.append(panneau.element);
    panneau.setAgendaActions({
      color: agenda => note('color', agenda.id), show: (id, on) => note('show', id, on), lead: async id => { note('lead', id); return true; },
      agendaProblem: () => problem, closeAgenda: () => note('close'), agendaOpen: () => true, remove: () => note('remove'),
      add: { problem: () => null, table: () => {}, feed: () => {}, create: () => {} }, admins: { problem: () => null, open: () => note('admins') },
    });
    const groups = [{ key: 'mine', space: null, agendas: [{ id: 1, name: 'Formations' }] },
      { key: 'shared', space: null, agendas: [{ id: 2, name: 'Communication' }, { id: 3, name: 'Archives' }] }, { key: 'space:Compta', space: 'Compta', agendas: [{ id: 4, name: 'Budget' }] }];
    panneau.update({ table: 'Calendrier_Events', rowCount: 0, attributes: [], rows: [], agendaSource: { colors: {}, overlays: [], feeds: [], agendas: { groups, shown: [1, 2], open: 1 } } });
  }, { problem, caches });
  return page.locator('#essai-volet');
}

const menuIds = page => page.locator('#side-agenda-menu [data-id]').evaluateAll(items => items.map(item => item.dataset.id));

test('le volet : une case par agenda du document, rangée par origine ; cocher affiche, décocher retire ; le badge ne compte pas les agendas qu\'on n\'a pas cochés', async () => {
  await avecLaPage({}, async page => {
    const side = await volet(page);
    assert.deepEqual(await side.locator('.side-agenda-group').allInnerTexts(), ['Mes agendas', 'Partagés avec moi', 'De l\'Espace Compta']);
    const lignes = side.locator('.side-agenda-line[data-agenda]');
    assert.deepEqual(await lignes.evaluateAll(items => items.map(item => [item.dataset.agenda, item.querySelector('[role="checkbox"]').getAttribute('aria-checked')])),
      [['1', 'true'], ['2', 'true'], ['3', 'false'], ['4', 'false']]);
    assert.deepEqual(await side.locator('.side-agenda-line[data-open="true"]').evaluateAll(items => items.map(item => item.dataset.agenda)), ['1'], 'l\'agenda ouvert est marqué');
    const archives = side.locator('.side-agenda-line[data-agenda="3"] [role="checkbox"]');
    assert.equal(await archives.getAttribute('title'), 'Afficher cet agenda avec les autres (pour vous)');
    assert.equal(await side.locator('.side-agenda-line[data-agenda="2"] [role="checkbox"]').getAttribute('title'), 'Retirer cet agenda de l\'affichage (pour vous)');
    await archives.click();
    await side.locator('.side-agenda-line[data-agenda="2"] [role="checkbox"]').click();
    assert.deepEqual(await page.evaluate(() => globalThis.gestes), [['show', 3, true], ['show', 2, false]]);
    assert.equal(await side.locator('.side-badge').count(), 0, 'deux agendas non cochés : aucun badge');
    const couleurs = await lignes.evaluateAll(items => items.map(item => getComputedStyle(item.querySelector('.side-check')).borderColor));
    assert.equal(new Set(couleurs.slice(0, 2)).size, 2, 'deux agendas affichés : deux couleurs');
  });
});

test('la case de l\'agenda ouvert cache ses événements sans le retirer de la page (ses rubriques restent) ; un autre agenda caché quand il était ouvert revient affiché', async () => {
  await avecLaPage({}, async page => {
    const side = await volet(page, { caches: ['agenda:3'] });
    const ouvert = side.locator('.side-agenda-line[data-agenda="1"] [role="checkbox"]');
    await ouvert.click();
    assert.equal(await ouvert.getAttribute('aria-checked'), 'false');
    assert.equal(await side.locator('.side-badge').innerText(), '1', 'le badge compte l\'agenda ouvert caché');
    await ouvert.click();
    assert.equal(await ouvert.getAttribute('aria-checked'), 'true');
    assert.deepEqual(await page.evaluate(() => globalThis.gestes), [], 'l\'agenda ouvert ne quitte jamais l\'affichage');
    const archives = side.locator('.side-agenda-line[data-agenda="3"] [role="checkbox"]');
    assert.equal(await archives.getAttribute('aria-checked'), 'false');
    await archives.click();
    assert.deepEqual(await page.evaluate(() => globalThis.gestes), [['show', 3, true]]);
  });
});

test('le « ⋯ » d\'un autre agenda : ses réglages s\'ouvrent sur lui (en tête d\'abord), sans « Fermer » ; celui de l\'agenda ouvert garde « Fermer l\'agenda » ; aucune clé de texte vide dans la console', async () => {
  await avecLaPage({}, async page => {
    const side = await volet(page);
    await side.locator('.side-agenda-line[data-agenda="2"] .side-more').click();
    assert.deepEqual(await menuIds(page), ['color', 'columns', 'admins', 'card']);
    await page.locator('#side-agenda-menu [data-id="columns"]').click();
    await page.waitForFunction(() => globalThis.gestes.length === 2);
    assert.deepEqual(await page.evaluate(() => globalThis.gestes), [['lead', 2], ['columns']]);
    await side.locator('.side-agenda-line[data-agenda="2"] .side-more').click();
    await page.locator('#side-agenda-menu [data-id="card"]').click();
    await page.waitForFunction(() => globalThis.gestes.length === 4);
    assert.deepEqual((await page.evaluate(() => globalThis.gestes)).slice(2), [['lead', 2], ['card']]);
    await side.locator('.side-agenda-line[data-agenda="1"] .side-more').click();
    assert.deepEqual(await menuIds(page), ['color', 'columns', 'admins', 'card', 'close']);
    await page.keyboard.press('Escape');
  });
});

test('le « ⋯ » d\'un agenda qu\'on n\'administre pas : « Colonnes et attributs » et « Simplifier sa fiche » grisés avec la raison, rien ne s\'ouvre', async () => {
  await avecLaPage({}, async page => {
    const side = await volet(page, { problem: 'rights.adminOnly' });
    await side.locator('.side-agenda-line[data-agenda="3"] .side-more').click();
    for (const id of ['columns', 'card']) {
      const ligne = page.locator(`#side-agenda-menu [data-id="${id}"]`);
      assert.equal(await ligne.getAttribute('aria-disabled'), 'true', id);
      assert.match(await ligne.getAttribute('title'), /administr/i, id);
    }
    await page.locator('#side-agenda-menu [data-id="columns"]').click({ force: true });
    assert.deepEqual(await page.evaluate(() => globalThis.gestes), []);
    await page.keyboard.press('Escape');
  });
});

// La bulle de l'essai : deux agendas où écrire ; « Communication » a « Canal », « Formations » a « Public ».
async function bulle(page, { agendas = 2, lecture = false } = {}) {
  await page.evaluate(async ({ agendas, lecture }) => {
    const { createBubbleContent } = await import('/app/bubble/create-bubble.js');
    const { I18n } = await import('/kit/js/i18n.js');
    const boite = Object.assign(document.createElement('div'), { id: 'essai', className: 'app-bubble app-create' });
    boite.style.cssText = 'position: fixed; left: 8px; top: 8px; width: 360px; max-height: 384px; overflow: auto; z-index: 50; background: var(--surface);';
    globalThis.demandes = [];
    const choix = values => values.map(value => ({ value, fill: null, text: null }));
    const infos = {
      1: { table: 'Calendrier_Events', agenda: 'Formations', inAgenda: true, timed: true, withEnd: true, person: null, demo: false, agendaId: 1, fields: [{ colId: 'Public', label: 'Public', kind: 'choice', choices: choix(['Élèves', 'Profs']) }] },
      2: { table: 'Calendrier_Events', agenda: 'Communication', inAgenda: true, timed: true, withEnd: true, person: null, demo: false, agendaId: 2, fields: [{ colId: 'Canal', label: 'Canal', kind: 'choice', choices: choix(['LinkedIn', 'Site']) }] },
    };
    const liste = [{ id: 1, name: 'Formations', color: null, refused: null }, { id: 2, name: 'Communication', color: '#22c55e', refused: null },
      { id: 3, name: 'Archives', color: null, refused: 'Vous pouvez lire cet agenda, pas le modifier.' }].slice(0, agendas).filter(a => lecture || !a.refused);
    const info = { ...infos[1], agendas: liste, infoFor: id => ({ ...infos[id], agendas: liste }) };
    const { content } = createBubbleContent({ t: (cle, vars) => I18n.t(cle, vars), language: 'fr', request: { debut: '2026-12-15', fin: '2026-12-15' }, info,
      save: async demande => { globalThis.demandes.push(demande); }, more: async () => {}, close: () => {} });
    boite.append(...content);
    document.body.append(boite);
  }, { agendas, lecture });
  return page.locator('#essai');
}

test('la bulle : la ligne « Agenda » propose les agendas où écrire ; le choix change les champs, le bandeau et la note, et part avec la demande', async () => {
  await avecLaPage({}, async page => {
    const box = await bulle(page);
    const ligne = box.locator('.app-create-agenda');
    assert.equal(await ligne.locator('.app-create-agenda-label').innerText(), 'Agenda');
    assert.deepEqual(await ligne.locator('.app-chip').allInnerTexts(), ['Formations', 'Communication']);
    assert.equal(await ligne.locator('[data-agenda="1"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await box.locator('.app-create-kind').textContent(), 'Événement · Formations');
    assert.match(await box.locator('.app-create-note').innerText(), /« Formations »/);
    assert.deepEqual(await box.locator('.app-create-fields .app-panel-row').evaluateAll(rows => rows.map(r => r.dataset.col)), ['Public']);
    await box.locator('.app-create-title').fill('Annonce du forum');
    await ligne.locator('[data-agenda="2"]').click();
    assert.equal(await ligne.locator('[data-agenda="2"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await ligne.locator('[data-agenda="1"]').getAttribute('aria-pressed'), 'false');
    assert.equal(await box.locator('.app-create-kind').textContent(), 'Événement · Communication');
    assert.match(await box.locator('.app-create-note').innerText(), /« Communication »/);
    assert.deepEqual(await box.locator('.app-create-fields .app-panel-row').evaluateAll(rows => rows.map(r => r.dataset.col)), ['Canal'], 'les champs de « Communication »');
    assert.equal(await box.locator('.app-create-title').inputValue(), 'Annonce du forum', 'le titre reste');
    await box.locator('.app-create-fields [data-choice="Site"]').click();
    await box.locator('.app-create-title').press('Enter');
    await page.waitForFunction(() => globalThis.demandes.length === 1);
    const demande = await page.evaluate(() => globalThis.demandes[0]);
    assert.equal(demande.agenda, 2);
    assert.deepEqual(demande.values, { Canal: 'Site' });
    const [ligneBox, bulleBox] = [await ligne.boundingBox(), await box.boundingBox()];
    assert.ok(ligneBox.x + ligneBox.width <= bulleBox.x + bulleBox.width + 1, JSON.stringify({ ligneBox, bulleBox }));
  });
});

test('la bulle : un agenda qu\'on lit seulement reste dans la ligne « Agenda », grisé ; le toucher dit pourquoi et ne le choisit pas', async () => {
  await avecLaPage({}, async page => {
    const box = await bulle(page, { agendas: 3, lecture: true });
    const ligne = box.locator('.app-create-agenda');
    assert.deepEqual(await ligne.locator('.app-chip').allInnerTexts(), ['Formations', 'Communication', 'Archives']);
    const archives = ligne.locator('[data-agenda="3"]');
    assert.equal(await archives.getAttribute('aria-disabled'), 'true');
    assert.equal(await archives.getAttribute('title'), 'Vous pouvez lire cet agenda, pas le modifier.');
    assert.equal(await ligne.locator('[data-agenda="1"]').getAttribute('aria-disabled'), 'false');
    assert.deepEqual(await archives.evaluate(chip => [getComputedStyle(chip).borderTopStyle, getComputedStyle(chip).opacity]), ['dashed', '1'], 'grisé : en tirets, sans transparence');
    await archives.click({ force: true }); // grisé, pas désactivé : le clic arrive et dit la raison
    assert.equal(await archives.getAttribute('aria-pressed'), 'false', 'pas choisi');
    assert.equal(await ligne.locator('[data-agenda="1"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await box.locator('.app-bubble-reason').innerText(), 'Vous pouvez lire cet agenda, pas le modifier.', 'la raison dite');
    await ligne.locator('[data-agenda="2"]').click();
    assert.equal(await box.locator('.app-bubble-reason').innerText(), '', 'la raison s\'efface au choix suivant');
    await box.locator('.app-create-title').fill('Point presse');
    await box.locator('.app-create-title').press('Enter');
    await page.waitForFunction(() => globalThis.demandes.length === 1);
    assert.equal(await page.evaluate(() => globalThis.demandes[0].agenda), 2);
  });
});

test('la bulle : un seul agenda où écrire, ou une table hors agenda (sans liste), pas de ligne « Agenda » ; la demande porte cet agenda', async () => {
  await avecLaPage({}, async page => {
    const box = await bulle(page, { agendas: 1 });
    assert.equal(await box.locator('.app-create-agenda').count(), 0);
    await box.locator('.app-create-title').fill('Atelier');
    await box.locator('.app-create-title').press('Enter');
    await page.waitForFunction(() => globalThis.demandes.length === 1);
    assert.equal(await page.evaluate(() => globalThis.demandes[0].agenda), 1);
    // Hors agenda (la table de la vue) : ni liste, ni `agenda` dans la demande.
    await page.evaluate(async () => {
      const { createBubbleContent } = await import('/app/bubble/create-bubble.js');
      const { I18n } = await import('/kit/js/i18n.js');
      const { content } = createBubbleContent({ t: (cle, vars) => I18n.t(cle, vars), language: 'fr', request: { debut: '2026-12-15', fin: '2026-12-15' },
        info: { table: 'Taches', agenda: 'Taches', timed: true, withEnd: true, fields: [], person: null, demo: false }, save: async demande => { globalThis.demandes.push(demande); }, more: async () => {}, close: () => {} });
      const boite = Object.assign(document.createElement('div'), { id: 'essai-table', className: 'app-bubble app-create' });
      boite.append(...content);
      document.body.append(boite);
    });
    const table = page.locator('#essai-table');
    assert.equal(await table.locator('.app-create-agenda').count(), 0);
    await table.locator('.app-create-title').fill('Rendre le rapport');
    await table.locator('.app-create-title').press('Enter');
    await page.waitForFunction(() => globalThis.demandes.length === 2);
    assert.equal(await page.evaluate(() => 'agenda' in globalThis.demandes[1]), false);
  });
});
