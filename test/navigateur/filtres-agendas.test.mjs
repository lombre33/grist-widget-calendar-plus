// Lot 3 des agendas multiples dans un vrai navigateur, à 700 × 400 : les filtres du volet quand plusieurs agendas sont affichés (« Commun », puis une rubrique repliable par agenda,
// avec sa pastille, son nom et son badge), « Effacer les filtres », les cases d'un agenda décoché qui reviennent avec lui, et la fenêtre « À modérer » de tous les agendas affichés.
// Les modules tournent dans la page de démonstration, avec des gestes d'essai ; ce que Grist et GFS en font se mesure dans le labo (test/grist/essai-agendas-affiches.cjs).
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

// Le volet de l'essai, posé à côté de celui de la démonstration. Deux agendas affichés : « Formations » (Public, Salle) et « Communication » (Canal, Salle) ; « Salle » est
// commune. `demande` : { agendas: 1 | 2 } ; chaque geste est gardé dans `gestes`, chaque changement de filtres dans `filtres`.
async function volet(page, { problem = null } = {}) {
  await page.evaluate(async ({ problem }) => {
    const { createSidePanel } = await import('/app/side/panel.js');
    const { I18n } = await import('/kit/js/i18n.js');
    globalThis.gestes = [];
    globalThis.filtres = [];
    const note = (...args) => globalThis.gestes.push(args);
    const choix = list => list.map(value => ({ value }));
    const colonne = (id, label, values) => ({ id, label, type: 'Choice', isFormula: false, choices: choix(values) });
    const salle = colonne('Salle', 'Salle', ['Grande', 'Petite']);
    const publicCol = colonne('Public', 'Public', ['Élèves', 'Profs']);
    const canal = colonne('Canal', 'Canal', ['LinkedIn', 'Site']);
    const rowsF = [{ id: 11, Public: 'Élèves', Salle: 'Grande' }, { id: 12, Public: 'Profs', Salle: 'Petite' }];
    const rowsC = [{ id: 21, Canal: 'LinkedIn', Salle: 'Grande' }, { id: 22, Canal: 'Site', Salle: 'Petite' }];
    const agendas = id => ({ 1: { id: 1, name: 'Formations', color: '#2563eb', columns: [publicCol], rows: rowsF, labels: new Map() },
      2: { id: 2, name: 'Communication', color: '#22c55e', columns: [canal], rows: rowsC, labels: new Map() } })[id];
    const plan = ids => ({
      common: ids.length > 1 ? [{ column: salle, agendas: ids, rows: [...rowsF, ...rowsC], labels: new Map() }] : [],
      agendas: ids.map(id => (ids.length > 1 ? agendas(id) : { ...agendas(id), columns: id === 1 ? [publicCol, salle] : [canal, salle] })),
    });
    const donnees = ids => {
      const layout = plan(ids);
      return { table: 'Calendrier_Events', rowCount: 4, attributes: [...new Set([...layout.common.map(e => e.column), ...layout.agendas.flatMap(a => a.columns)])],
        rows: [...rowsF, ...(ids.includes(2) ? rowsC : [])], labels: new Map(), layout: ids.length > 1 ? layout : null,
        agendaSource: { colors: {}, overlays: [], feeds: [], agendas: { groups: [{ key: 'mine', space: null, agendas: [{ id: 1, name: 'Formations' }, { id: 2, name: 'Communication' }] }], shown: ids, open: 1 } } };
    };
    globalThis.donnees = donnees;
    const panneau = createSidePanel({ I18n, storage: { get: () => null, set: () => {} }, onFilters: f => globalThis.filtres.push(structuredClone(f)),
      actions: { removeAttribute: column => note('remove', column.id), removeProblem: () => null, card: { open: () => note('card') } } });
    panneau.element.id = 'essai-volet';
    panneau.element.style.cssText = 'position: fixed; left: 0; top: 0; width: 240px; height: 400px; z-index: 60; background: var(--surface); overflow: auto;';
    document.body.append(panneau.element);
    panneau.setAgendaActions({
      color: () => {}, show: (id, on) => note('show', id, on), lead: async id => { note('lead', id); return true; },
      agendaProblem: () => problem, closeAgenda: () => {}, agendaOpen: () => true, remove: () => {},
      add: { problem: () => null, table: () => {}, feed: () => {}, create: () => {} }, admins: { problem: () => null, open: () => {} },
    });
    globalThis.panneau = panneau;
    panneau.update(donnees([1, 2]));
  }, { problem });
  return page.locator('#essai-volet');
}

const cles = side => side.locator('.side-section').evaluateAll(items => items.map(item => item.dataset.key));
// Le texte tel qu'il est écrit (les titres des rubriques se montrent en capitales : innerText les rendrait ainsi).
const textes = locator => locator.evaluateAll(items => items.map(item => item.textContent.trim()));
const dernierFiltre = page => page.evaluate(() => globalThis.filtres.at(-1));

test('plusieurs agendas affichés : « Commun » d\'abord (l\'attribut que deux agendas filtrent, avec les agendas qui le partagent), puis une rubrique par agenda, sa pastille et son nom', async () => {
  await avecLaPage({}, async page => {
    const side = await volet(page);
    assert.deepEqual(await cles(side), ['agendas', 'filters:common', 'filters:agenda:1', 'filters:agenda:2']);
    assert.deepEqual(await textes(side.locator('.side-head-title')), ['Agendas', 'Commun', 'Formations', 'Communication']);
    const commun = side.locator('.side-section[data-key="filters:common"]');
    assert.deepEqual(await textes(commun.locator('.side-subhead-title')), ['Salle']);
    assert.equal(await commun.locator('.side-subhead-sub').textContent(), 'Formations, Communication', 'la ligne discrète dit quels agendas partagent l\'attribut');
    assert.deepEqual(await commun.locator('[role="checkbox"]').allInnerTexts(), ['Grande', 'Petite']);
    const formations = side.locator('.side-section[data-key="filters:agenda:1"]');
    assert.deepEqual(await textes(formations.locator('.side-subhead-title')), ['Public'], 'son attribut à lui seulement : « Salle » est dans « Commun »');
    assert.equal(await formations.locator('.side-subhead-sub').count(), 0, 'la ligne des agendas n\'est que pour « Commun »');
    const pastilles = await side.locator('.side-agenda-dot').evaluateAll(items => items.map(item => [item.closest('.side-section').dataset.key, getComputedStyle(item).backgroundColor]));
    assert.deepEqual(pastilles.map(p => p[0]), ['filters:agenda:1', 'filters:agenda:2']);
    assert.notEqual(pastilles[0][1], pastilles[1][1], 'une couleur par agenda');
    assert.notEqual(pastilles[0][1], 'rgba(0, 0, 0, 0)', 'la pastille est peinte');
  });
});

test('un seul agenda affiché : les rubriques d\'avant, sans « Commun » ni rubrique par agenda', async () => {
  await avecLaPage({}, async page => {
    const side = await volet(page);
    await page.evaluate(() => globalThis.panneau.update(globalThis.donnees([1])));
    assert.deepEqual(await cles(side), ['agendas', 'attr:Public', 'attr:Salle']);
    assert.equal(await side.locator('.side-subhead-row').count(), 0);
  });
});

test('une case de « Commun » et une case de la rubrique d\'un agenda filtrent chacune par sa colonne ; le badge d\'un agenda compte ses filtres, même replié', async () => {
  await avecLaPage({}, async page => {
    const side = await volet(page);
    await side.locator('.side-section[data-key="filters:common"] [role="checkbox"]', { hasText: 'Grande' }).click();
    assert.deepEqual((await dernierFiltre(page)).picked, { Salle: ['Grande'] });
    assert.equal(await side.locator('.side-section[data-key="filters:common"] .side-badge').innerText(), '1');
    await side.locator('.side-section[data-key="filters:agenda:1"] [role="checkbox"]', { hasText: 'Élèves' }).click();
    assert.deepEqual((await dernierFiltre(page)).picked, { Salle: ['Grande'], Public: ['Élèves'] });
    await side.locator('.side-section[data-key="filters:agenda:2"] [role="checkbox"]', { hasText: 'Site' }).click();
    assert.deepEqual((await dernierFiltre(page)).picked, { Salle: ['Grande'], Public: ['Élèves'], Canal: ['Site'] });
    // Replié, l'agenda dit encore combien de ses filtres sont actifs.
    const tete = side.locator('.side-section[data-key="filters:agenda:1"] .side-head');
    await tete.click();
    assert.equal(await tete.getAttribute('aria-expanded'), 'false');
    assert.equal(await side.locator('.side-section[data-key="filters:agenda:1"] [role="checkbox"]').count(), 0, 'replié : ses cases ne se montrent plus');
    assert.equal(await side.locator('.side-section[data-key="filters:agenda:1"] .side-badge').innerText(), '1');
    await tete.click();
    assert.equal(await side.locator('.side-section[data-key="filters:agenda:1"] [role="checkbox"][aria-checked="true"]').innerText(), 'Élèves');
    // Décocher la case.
    await side.locator('.side-section[data-key="filters:common"] [role="checkbox"]', { hasText: 'Grande' }).click();
    assert.deepEqual((await dernierFiltre(page)).picked, { Public: ['Élèves'], Canal: ['Site'] });
  });
});

test('« Effacer les filtres » efface tout, les cases d\'un agenda décoché mises de côté comprises ; l\'agenda qui revient les retrouve sinon', async () => {
  await avecLaPage({}, async page => {
    const side = await volet(page);
    await side.locator('.side-section[data-key="filters:agenda:2"] [role="checkbox"]', { hasText: 'LinkedIn' }).click();
    await side.locator('.side-section[data-key="filters:common"] [role="checkbox"]', { hasText: 'Petite' }).click();
    assert.deepEqual((await dernierFiltre(page)).picked, { Canal: ['LinkedIn'], Salle: ['Petite'] });
    // Le second agenda est décoché : ses rubriques quittent le volet, sa case se met de côté ; « Salle » n'est plus commune.
    await page.evaluate(() => globalThis.panneau.update(globalThis.donnees([1])));
    assert.deepEqual(await cles(side), ['agendas', 'attr:Public', 'attr:Salle']);
    assert.deepEqual((await dernierFiltre(page)).picked, { Salle: ['Petite'] }, 'le filtre de « Canal » ne pèse plus sur rien');
    // Il revient : sa case revient avec lui.
    await page.evaluate(() => globalThis.panneau.update(globalThis.donnees([1, 2])));
    assert.deepEqual((await dernierFiltre(page)).picked, { Salle: ['Petite'], Canal: ['LinkedIn'] });
    assert.equal(await side.locator('.side-section[data-key="filters:agenda:2"] [role="checkbox"][aria-checked="true"]').innerText(), 'LinkedIn');
    // Décoché de nouveau, puis « Effacer les filtres » : rien ne revient ensuite.
    await page.evaluate(() => globalThis.panneau.update(globalThis.donnees([1])));
    await side.locator('.side-clear').click();
    assert.deepEqual((await dernierFiltre(page)).picked, {});
    assert.equal(await side.locator('.side-clear').count(), 0, 'plus aucun filtre actif : le bouton disparaît');
    await page.evaluate(() => globalThis.panneau.update(globalThis.donnees([1, 2])));
    assert.deepEqual((await dernierFiltre(page)).picked, {}, 'les cases mises de côté sont effacées aussi');
    assert.equal(await side.locator('.side-section[data-key^="filters:"] [role="checkbox"][aria-checked="true"]').count(), 0);
  });
});

test('la recherche et « À venir seulement » restent en haut pour tous les agendas ; « Effacer les filtres » compte « Commun » et les agendas ensemble', async () => {
  await avecLaPage({}, async page => {
    const side = await volet(page);
    await side.locator('.side-section[data-key="filters:common"] [role="checkbox"]', { hasText: 'Grande' }).click();
    await side.locator('.side-section[data-key="filters:agenda:2"] [role="checkbox"]', { hasText: 'Site' }).click();
    await side.locator('.side-search-input').fill('atelier');
    assert.equal(await side.locator('.side-clear').innerText(), 'Effacer les filtres (3)');
    assert.equal((await dernierFiltre(page)).query, 'atelier');
    await side.locator('.side-clear').click();
    assert.deepEqual(await dernierFiltre(page), { picked: {}, query: '', upcoming: false });
    assert.equal(await side.locator('.side-search-input').inputValue(), '');
  });
});

test('« ⋯ » d\'un attribut de « Commun » : « Retirer l\'attribut » grisé, avec la raison (il se retire de chaque agenda) ; « Masquer cette rubrique » marche', async () => {
  await avecLaPage({}, async page => {
    const side = await volet(page);
    await side.locator('.side-subhead-row[data-col="Salle"] .side-more').click();
    const retirer = page.locator('#side-rubric-menu [data-id="remove"]');
    assert.equal(await retirer.getAttribute('aria-disabled'), 'true', 'grisé, jamais masqué');
    await retirer.click({ force: true });
    assert.match(await page.locator('.app-menu:has(#side-rubric-menu) .app-menu-reason').innerText(), /sert à plusieurs agendas affichés/, 'la raison se dit sous le menu');
    assert.deepEqual(await page.evaluate(() => globalThis.gestes), [], 'rien ne se retire');
    await page.locator('#side-rubric-menu [data-id="hide"]').click();
    assert.equal(await side.locator('.side-subhead-row[data-col="Salle"]').count(), 0, '« Salle » est masquée du volet');
    assert.equal(await side.locator('.side-section[data-key="filters:common"]').count(), 0, 'plus d\'attribut commun : la rubrique « Commun » disparaît');
    assert.match(await side.locator('.side-hidden').innerText(), /Salle/);
  });
});

test('« ⋯ » d\'un attribut d\'un agenda : l\'agenda ouvert le retire tel quel ; un autre agenda passe d\'abord en tête ; sans le droit, grisé avec la raison de son agenda', async () => {
  await avecLaPage({}, async page => {
    const side = await volet(page);
    await side.locator('.side-subhead-row[data-col="Public"] .side-more').click();
    await page.locator('#side-rubric-menu [data-id="remove"]').click();
    assert.deepEqual(await page.evaluate(() => globalThis.gestes), [['remove', 'Public']], 'l\'agenda ouvert : pas de mise en tête');
    await side.locator('.side-subhead-row[data-col="Canal"] .side-more').click();
    await page.locator('#side-rubric-menu [data-id="remove"]').click();
    await page.waitForFunction(() => globalThis.gestes.length === 3);
    assert.deepEqual((await page.evaluate(() => globalThis.gestes)).slice(1), [['lead', 2], ['remove', 'Canal']], 'un autre agenda : en tête d\'abord, puis retiré');
  });
  await avecLaPage({}, async page => {
    const side = await volet(page, { problem: 'rights.adminOnly' });
    await side.locator('.side-subhead-row[data-col="Canal"] .side-more').click();
    const retirer = page.locator('#side-rubric-menu [data-id="remove"]');
    assert.equal(await retirer.getAttribute('aria-disabled'), 'true');
    await retirer.click({ force: true });
    assert.deepEqual(await page.evaluate(() => globalThis.gestes), [], 'rien ne se passe');
  });
});

test('en anglais : « Shared » et la raison du retrait grisé sont traduits', async () => {
  await avecLaPage({ langue: 'en' }, async page => {
    const side = await volet(page);
    assert.deepEqual(await textes(side.locator('.side-head-title')), ['Calendars', 'Shared', 'Formations', 'Communication']);
    await side.locator('.side-subhead-row[data-col="Salle"] .side-more').click();
    await page.locator('#side-rubric-menu [data-id="remove"]').click({ force: true });
    assert.match(await page.locator('.app-menu:has(#side-rubric-menu) .app-menu-reason').innerText(), /several calendars shown/);
    await page.keyboard.press('Escape');
  });
});

// « À modérer » de plusieurs agendas : deux agendas modérés, « Formations » (deux étapes, qu'on administre) et « Communication » (une étape, qu'on n'administre pas).
async function moderation(page) {
  await page.evaluate(async () => {
    globalThis.decisions = [];
    globalThis.circuits = [];
    const { createModerationWindow } = await import('/app/moderation/moderation-window.js');
    const { I18n } = await import('/kit/js/i18n.js');
    const valeurs = { 1: { published: 'Publié', validated: 'Validé', refused: 'Refusé' }, 2: { published: 'Publié', validated: '', refused: 'Refusé' } };
    const items = [
      { id: 22, titre: 'Article', debut: '2026-12-09T14:00', step: 'publish', agendaId: 2, agendaName: 'Communication', values: valeurs[2], twoSteps: false, refusal: 'rights.adminOnly' },
      { id: 11, titre: 'Atelier', debut: '2026-12-10T09:00', step: 'validate', establishment: 'Lycée A', agendaId: 1, agendaName: 'Formations', values: valeurs[1], twoSteps: true, refusal: null },
      { id: 21, titre: 'Post', debut: '2026-12-10T14:00', step: 'publish', agendaId: 2, agendaName: 'Communication', values: valeurs[2], twoSteps: false, refusal: 'rights.adminOnly' },
    ];
    const agendas = [{ id: 1, name: 'Formations' }, { id: 2, name: 'Communication' }];
    const circuit = id => ({ steps: id === 1 ? 2 : 1, establishment: id === 1 ? 'Organizer' : null, candidates: [{ id: 'Organizer', label: 'Organisateur' }], busy: false, agendaId: id, agendas });
    const refus = id => (id === 2 ? 'rights.adminOnly' : null);
    globalThis.fenetre = createModerationWindow({ I18n, info: id => ({ several: true, names: ['Formations', 'Communication'], name: 'Formations', column: 'Statut', ...valeurs[id ?? 1], items, circuit: circuit(id ?? 1) }),
      onDecide: async (id, to) => { globalThis.decisions.push([id, to]); }, onView: () => {}, onCircuit: async wanted => { globalThis.circuits.push(wanted); }, problem: id => refus(id ?? 1) });
    globalThis.fenetre.open();
  });
  return page.locator('#app-moderation-window').last();
}

test('« À modérer » de plusieurs agendas : tous les événements en attente, chacun avec le nom de son agenda ; les décisions se grisent agenda par agenda, avec la raison', async () => {
  await avecLaPage({}, async page => {
    const win = await moderation(page);
    assert.match(await win.locator('.app-win-help-text').innerText(), /Formations, Communication/);
    assert.deepEqual(await win.locator('.trash-item').evaluateAll(items => items.map(item => [item.dataset.id, item.dataset.agenda])), [['22', '2'], ['11', '1'], ['21', '2']]);
    assert.deepEqual(await textes(win.locator('.trash-item .mod-agenda')), ['Communication', 'Formations', 'Communication']);
    assert.match(await win.locator('.trash-item[data-id="11"]').getAttribute('aria-label'), /Formations/, 'l\'agenda se lit au clavier');
    const atelier = win.locator('.trash-item[data-id="11"]');
    assert.deepEqual(await textes(atelier.locator('[data-moderate]')), ['Voir', 'Valider', 'Refuser'], 'deux étapes : « Valider »');
    assert.equal(await atelier.locator('.mod-step').innerText(), 'Étape 1 sur 2 : validation par l\'établissement (Lycée A)');
    const article = win.locator('.trash-item[data-id="22"]');
    assert.deepEqual(await textes(article.locator('[data-moderate]')), ['Voir', 'Publier', 'Refuser'], 'une étape : « Publier »');
    assert.equal(await article.locator('.mod-step').count(), 0, 'pas d\'étape à dire dans un circuit d\'une étape');
    // Sans le droit sur « Communication » : grisé, jamais masqué ; « Formations » décide.
    assert.equal(await article.locator('[data-moderate="publish"]').getAttribute('aria-disabled'), 'true');
    assert.equal(await article.locator('[data-moderate="refuse"]').getAttribute('aria-disabled'), 'true');
    assert.equal(await atelier.locator('[data-moderate="validate"]').getAttribute('aria-disabled'), null);
    await article.locator('[data-moderate="publish"]').click({ force: true });
    assert.match(await win.locator('.app-ui-why').innerText(), /administration/i, 'la raison se dit');
    assert.deepEqual(await page.evaluate(() => globalThis.decisions), [], 'rien ne se décide sans le droit');
    await atelier.locator('[data-moderate="validate"]').click();
    assert.deepEqual(await page.evaluate(() => globalThis.decisions), [[11, 'validated']]);
  });
});

test('« À modérer » de plusieurs agendas : le circuit se règle agenda par agenda ; un agenda choisi au-dessus de lui montre son circuit et envoie son numéro', async () => {
  await avecLaPage({}, async page => {
    const win = await moderation(page);
    const pastilles = win.locator('.mod-circuit-agendas [data-moderate]');
    assert.deepEqual(await textes(pastilles), ['Formations', 'Communication']);
    assert.deepEqual(await pastilles.evaluateAll(items => items.map(item => item.getAttribute('aria-pressed'))), ['true', 'false'], 'l\'agenda ouvert d\'abord');
    assert.equal(await win.locator('.mod-circuit [data-moderate="two-steps"]').getAttribute('aria-pressed'), 'true');
    await win.locator('.mod-circuit [data-moderate="one-step"]').click();
    assert.deepEqual(await page.evaluate(() => globalThis.circuits), [{ agendaId: 1, steps: 1, establishment: 'Organizer' }], 'le geste dit de quel agenda');
    await pastilles.nth(1).click();
    assert.deepEqual(await pastilles.evaluateAll(items => items.map(item => item.getAttribute('aria-pressed'))), ['false', 'true']);
    assert.equal(await win.locator('.mod-circuit [data-moderate="one-step"]').getAttribute('aria-pressed'), 'true', 'le circuit de « Communication » : une étape');
    const deux = win.locator('.mod-circuit [data-moderate="two-steps"]');
    assert.equal(await deux.getAttribute('aria-disabled'), 'true', 'sans le droit sur « Communication » : grisé');
    await deux.click({ force: true });
    assert.deepEqual(await page.evaluate(() => globalThis.circuits.length), 1, 'rien n\'est envoyé');
    assert.equal(await win.locator('.mod-circuit-agendas').getAttribute('aria-label'), 'Agenda dont le circuit se règle');
  });
});
