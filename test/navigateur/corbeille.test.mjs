// La corbeille dans un vrai navigateur (demande d'Antoine du 04/12 : « la corbeille doit permettre de filtrer, rechercher et voir par agenda ») : la fenêtre avec une page
// d'essai, deux agendas, une horloge fixée. La source (les lignes de tous les agendas) est dans test/corbeille-filtres.test.mjs ; un vrai Grist, dans
// test/grist/essai-corbeille-agendas.cjs.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { demarrer } from './banc.mjs';

let banc;
before(async () => { banc = await demarrer(); });
after(async () => { await banc?.arreter(); });

const NOW = Date.UTC(2026, 11, 4, 12);
const ago = days => NOW / 1000 - days * 86400;
const PUI = { id: 1, name: 'PUI' };
const EQUIPE = { id: 2, name: 'Équipe' };
const item = (id, titre, agenda, days, more = {}) => ({ id, line: { id, titre, debut: '2026-12-08T09:00', categorie: more.categorie ?? '', lieu: more.lieu ?? '' }, deletedAt: ago(days),
  by: more.by ?? null, agenda, problem: more.problem ?? null });
const ITEMS = [
  item(4, 'Salon', PUI, 0, { categorie: 'Atelier', lieu: 'Amphi B', by: { name: 'Léo Petit', email: 'leo@ex.fr' } }),
  item(5, 'Atelier robotique', PUI, 3, { categorie: 'Atelier' }),
  item(6, 'Réunion', EQUIPE, 12, { categorie: 'Conférence', problem: 'rights.readOnly' }),
];
const INFO = { table: 'Calendrier_Events', column: 'Supprimé le', known: true, items: ITEMS, agenda: 'PUI', current: 1, byAgenda: true, kindLabel: 'Catégorie', byLabel: 'Mis à la corbeille par',
  zone: 'UTC' };

// La fenêtre avec une page d'essai : `info` (ce que l'hôte rend) ; les gestes sont gardés dans `gestes`, la confirmation répond `confirme`.
async function fenetre(page, { info = INFO, confirme = true, langue = 'fr' } = {}) {
  await page.evaluate(async ({ info, confirme, now, langue }) => {
    globalThis.gestes = [];
    globalThis.messages = [];
    globalThis.info = info;
    const { createTrashWindow } = await import('/app/trash/trash-window.js');
    const { I18n } = await import('/kit/js/i18n.js');
    if (I18n.language !== langue) I18n.setLanguage?.(langue);
    globalThis.corbeille = createTrashWindow({ I18n, info: () => globalThis.info, clock: () => ({ now, midnight: Date.UTC(2026, 11, 4) }),
      onRestore: async id => { globalThis.gestes.push(['restaurer', id]); },
      onPurge: async (ids, scope) => { globalThis.gestes.push(['supprimer', ids, scope]); },
      confirm: async options => { globalThis.gestes.push(['confirmer', options.title]); globalThis.messages.push(options.message); return confirme; } });
    globalThis.corbeille.open();
  }, { info, confirme, now: NOW, langue });
  const win = page.locator('#app-trash-window').last();
  await win.locator('.trash-tools').waitFor();
  return win;
}
const titres = win => win.locator('.trash-item .trash-title').allInnerTexts();
const gestes = page => page.evaluate(() => globalThis.gestes);

test('à l\'ouverture : l\'agenda ouvert d\'abord ; « Tous les agendas » montre chaque événement avec son agenda ; Vider suit l\'agenda choisi', async () => {
  const page = await banc.ouvrir({});
  try {
    const win = await fenetre(page);
    assert.deepEqual(await win.locator('.trash-filter .trash-filter-label').allInnerTexts(), ['Agenda', 'Catégorie', 'Supprimé', 'Par']);
    assert.equal(await win.locator('#trash-search').getAttribute('placeholder'), 'Rechercher dans la corbeille');
    assert.equal(await win.locator('.app-win-help-text').innerText(), 'Les événements mis à la corbeille restent dans leur agenda, avec la date dans la colonne « Supprimé le », tant que vous ne les supprimez pas définitivement.');
    assert.deepEqual(await win.locator('#trash-agenda option').allInnerTexts(), ['Tous les agendas (3)', 'Équipe (1)', 'PUI (2)']);
    assert.equal(await win.locator('#trash-agenda').inputValue(), '1');
    assert.deepEqual(await titres(win), ['Salon', 'Atelier robotique']);
    assert.equal(await win.locator('.trash-agenda').count(), 0, 'un seul agenda : son nom ne se répète pas');
    assert.equal(await win.locator('.trash-count').isHidden(), true, 'choisir un agenda ne compte pas comme un filtre');
    const vider = win.locator('.app-trash-empty');
    assert.equal(await vider.innerText(), 'Vider la corbeille de « PUI »…');
    await win.locator('#trash-agenda').selectOption('all');
    assert.deepEqual(await titres(win), ['Salon', 'Atelier robotique', 'Réunion']);
    assert.deepEqual(await win.locator('.trash-agenda').allInnerTexts(), ['Agenda « PUI »', 'Agenda « PUI »', 'Agenda « Équipe »']);
    assert.match(await win.locator('.trash-item[data-id="6"]').getAttribute('aria-label'), /^Réunion · Agenda « Équipe » · /);
    assert.equal(await vider.innerText(), 'Vider la corbeille…');
    await vider.click();
    await page.waitForFunction(() => globalThis.gestes.some(g => g[0] === 'supprimer'));
    assert.deepEqual(await gestes(page), [['confirmer', 'Vider la corbeille ?'], ['supprimer', [4, 5], 'all']], 'l\'événement d\'« Équipe », qu\'on lit seulement, reste');
    assert.match(await page.evaluate(() => globalThis.messages[0]), /^2 événements quittent l'agenda « PUI », pour toutes les personnes/, 'l\'agenda, pas la table');
    await win.locator('#trash-agenda').selectOption('2');
    assert.deepEqual(await titres(win), ['Réunion']);
    assert.equal(await vider.getAttribute('aria-disabled'), 'true');
    await vider.click({ force: true });
    assert.match(await win.locator('.trash-why').innerText(), /lecture seule|lire|droits/i);
    assert.equal((await gestes(page)).length, 2, 'rien de plus');
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('chercher et filtrer : la liste suit pendant qu\'on tape, le nombre montré, « Effacer les filtres » ; Vider ne supprime que ce qui est montré', async () => {
  const page = await banc.ouvrir({});
  try {
    const win = await fenetre(page);
    const recherche = win.locator('#trash-search');
    await recherche.click();
    await page.keyboard.type('amphi');
    assert.deepEqual(await titres(win), ['Salon']);
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'trash-search', 'la saisie garde le clavier');
    assert.match(await win.locator('.trash-count').innerText(), /^1 événement montré sur 2\.\s+Effacer les filtres$/);
    assert.equal(await win.locator('.app-trash-empty').innerText(), 'Supprimer l\'événement montré…');
    await recherche.fill('zzz');
    assert.equal(await win.locator('.trash-none .gf-empty-title').innerText(), 'Aucun événement ne correspond');
    assert.equal(await win.locator('.app-trash-empty').getAttribute('aria-disabled'), 'true');
    await win.locator('.trash-clear').click();
    assert.equal(await recherche.inputValue(), '');
    assert.equal(await win.locator('#trash-agenda').inputValue(), '1', 'l\'agenda choisi reste');
    assert.deepEqual(await titres(win), ['Salon', 'Atelier robotique']);
    await win.locator('#trash-agenda').selectOption('all');
    await win.locator('#trash-kind').selectOption('Atelier');
    await win.locator('#trash-when').selectOption('week');
    assert.deepEqual(await titres(win), ['Salon', 'Atelier robotique']);
    await win.locator('#trash-when').selectOption('today');
    assert.deepEqual(await titres(win), ['Salon']);
    await win.locator('#trash-when').selectOption('all');
    await win.locator('#trash-by').selectOption('leo@ex.fr');
    assert.deepEqual(await titres(win), ['Salon']);
    assert.deepEqual(await win.locator('#trash-by option').allInnerTexts(), ['Tout le monde', 'Léo Petit (1)']);
    await win.locator('#trash-by').selectOption('');
    await win.locator('#trash-kind').selectOption('Atelier');
    await win.locator('.app-trash-empty').click();
    await page.waitForFunction(() => globalThis.gestes.some(g => g[0] === 'supprimer'));
    assert.deepEqual(await gestes(page), [['confirmer', 'Supprimer définitivement les 2 événements montrés ?'], ['supprimer', [4, 5], 'shown']]);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('la confirmation nomme les agendas des événements, jamais la table : un, puis deux agendas ; une table sans agendas garde son nom', async () => {
  const page = await banc.ouvrir({});
  try {
    const libre = ITEMS.map(i => ({ ...i, problem: null }));
    const win = await fenetre(page, { info: { ...INFO, items: libre } });
    await win.locator('.trash-item[data-id="4"] [data-trash="purge"]').click();
    await win.locator('#trash-agenda').selectOption('all');
    await win.locator('.app-trash-empty').click();
    await page.waitForFunction(() => globalThis.messages.length === 2);
    const [un, deux] = await page.evaluate(() => globalThis.messages);
    assert.match(un, /^L'événement quitte l'agenda « PUI », pour toutes les personnes qui y ont accès\./);
    assert.match(deux, /^3 événements quittent les agendas « PUI » et « Équipe », pour toutes/);
    await page.keyboard.press('Escape');
    const table = await fenetre(page, { info: { ...INFO, items: libre.map(i => ({ ...i, agenda: null })), byAgenda: false, table: 'Evenements', current: null, agenda: null } });
    assert.equal(await table.locator('.app-win-help-text').innerText(), 'Les événements mis à la corbeille restent dans la table Evenements, avec leur date dans la colonne « Supprimé le », tant que vous ne les supprimez pas définitivement.');
    await table.locator('.app-trash-empty').click();
    await page.waitForFunction(() => globalThis.messages.length === 1);
    assert.match(await page.evaluate(() => globalThis.messages[0]), /^3 événements quittent la table Evenements/);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('un événement qu\'on lit seulement : Restaurer et Supprimer grisés avec la raison ; la liste suit la source sans perdre le filtre', async () => {
  const page = await banc.ouvrir({});
  try {
    const win = await fenetre(page);
    await win.locator('#trash-agenda').selectOption('all');
    await win.locator('#trash-search').fill('e');
    const reunion = win.locator('.trash-item[data-id="6"]');
    assert.equal(await reunion.locator('[data-trash="restore"]').getAttribute('aria-disabled'), 'true');
    await reunion.locator('[data-trash="restore"]').click({ force: true });
    await reunion.locator('[data-trash="purge"]').click({ force: true });
    assert.notEqual(await win.locator('.trash-why').innerText(), '');
    await win.locator('.trash-item[data-id="5"] [data-trash="restore"]').click();
    await page.waitForFunction(() => globalThis.gestes.length === 1);
    assert.deepEqual(await gestes(page), [['restaurer', 5]], 'rien pour « Réunion »');
    await page.evaluate(() => { globalThis.info = { ...globalThis.info, items: globalThis.info.items.filter(i => i.id !== 5) }; globalThis.corbeille.refresh(); });
    assert.deepEqual(await titres(win), ['Salon', 'Réunion']);
    assert.equal(await win.locator('#trash-search').inputValue(), 'e');
    assert.equal(await win.locator('#trash-agenda').inputValue(), 'all');
    assert.deepEqual(await win.locator('#trash-agenda option').allInnerTexts(), ['Tous les agendas (2)', 'Équipe (1)', 'PUI (1)']);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('une table sans agendas, sans type, sans « Par » ; une corbeille vide : chaque liste reste visible, grisée avec sa raison, et ne change pas', async () => {
  const page = await banc.ouvrir({});
  try {
    const sans = ITEMS.map(i => ({ ...i, agenda: null, by: null, problem: null }));
    const win = await fenetre(page, { info: { ...INFO, items: sans, agenda: null, current: null, byAgenda: false, kindLabel: null, byLabel: null } });
    assert.deepEqual(await titres(win), ['Salon', 'Atelier robotique', 'Réunion']);
    for (const [id, raison] of [['#trash-agenda', /n'a pas d'agendas de Calendrier\+/], ['#trash-kind', /pas de colonne de type/], ['#trash-by', /que dans un agenda/]]) {
      const liste = win.locator(id);
      assert.equal(await liste.isVisible(), true, id);
      assert.equal(await liste.getAttribute('aria-disabled'), 'true', id);
      assert.match(await liste.getAttribute('title'), raison, id);
    }
    assert.equal(await win.locator('.trash-filter[data-filter="kind"] .trash-filter-label').innerText(), 'Type');
    assert.equal(await win.locator('.app-trash-empty').innerText(), 'Vider la corbeille…');
    assert.equal(await win.locator('.trash-agenda').count(), 0);
    await page.evaluate(() => globalThis.corbeille.isOpen() && document.querySelector('#app-trash-window .pp-modal-actions button:last-child')?.click());
    const vide = await fenetre(page, { info: { ...INFO, items: [] } });
    assert.equal(await vide.locator('#trash-search').getAttribute('aria-disabled'), 'true');
    await vide.locator('#trash-search').click({ force: true });
    assert.equal(await vide.locator('.trash-why').innerText(), 'La corbeille est vide : rien à chercher ni à filtrer.', 'la raison au clic');
    await vide.locator('.trash-why').evaluate(why => { why.textContent = ''; });
    await vide.locator('#trash-search').focus();
    await page.keyboard.type('x');
    assert.equal(await vide.locator('#trash-search').inputValue(), '', 'rien ne s\'écrit');
    assert.match(await vide.locator('.trash-why').innerText(), /^La corbeille est vide/, 'et la raison à la touche');
    await vide.locator('#trash-kind').click({ force: true });
    assert.match(await vide.locator('.trash-why').innerText(), /^La corbeille est vide/);
    assert.equal(await vide.locator('.trash-none .gf-empty-title').innerText(), 'La corbeille est vide');
    assert.equal(await vide.locator('#trash-when').getAttribute('aria-disabled'), 'true');
    await vide.locator('#trash-when').evaluate(liste => { liste.value = 'today'; liste.dispatchEvent(new Event('change', { bubbles: true })); });
    assert.equal(await vide.locator('#trash-when').inputValue(), 'all', 'remise');
    assert.equal(await vide.locator('.trash-why').innerText(), 'La corbeille est vide : rien à chercher ni à filtrer.');
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('« Par » réservé à l\'administration de l\'agenda : grisé avec la raison quand aucun événement ne le dit', async () => {
  const page = await banc.ouvrir({});
  try {
    const win = await fenetre(page, { info: { ...INFO, items: ITEMS.map(i => ({ ...i, by: null })) } });
    assert.equal(await win.locator('#trash-by').getAttribute('aria-disabled'), 'true');
    assert.match(await win.locator('#trash-by').getAttribute('title'), /^Réservé à l'administration de l'agenda/);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('en anglais : la barre, les listes, le nombre montré, les boutons et la confirmation', async () => {
  const page = await banc.ouvrir({ langue: 'en' });
  try {
    const win = await fenetre(page, { info: { ...INFO, kindLabel: 'Category', byLabel: 'Moved to trash by', items: ITEMS.map(i => ({ ...i, problem: null })) }, langue: 'en' });
    assert.equal(await win.locator('#trash-search').getAttribute('placeholder'), 'Search the trash');
    assert.deepEqual(await win.locator('.trash-filter .trash-filter-label').allInnerTexts(), ['Calendar', 'Category', 'Deleted', 'By']);
    assert.deepEqual(await win.locator('#trash-agenda option').allInnerTexts(), ['All calendars (3)', 'PUI (2)', 'Équipe (1)'].sort((a, b) => (a.startsWith('All') ? -1 : b.startsWith('All') ? 1 : a.localeCompare(b, 'fr'))));
    assert.deepEqual(await win.locator('#trash-when option').allInnerTexts(), ['Any time', 'Today', 'In the last 7 days', 'In the last 30 days', 'More than 30 days ago']);
    assert.equal(await win.locator('.app-trash-empty').innerText(), 'Empty the trash of "PUI"…');
    await win.locator('#trash-agenda').selectOption('all');
    assert.deepEqual(await win.locator('.trash-agenda').allInnerTexts(), ['"PUI" calendar', '"PUI" calendar', '"Équipe" calendar']);
    await win.locator('#trash-search').fill('atel');
    assert.match(await win.locator('.trash-count').innerText(), /^2 events shown out of 3\.\s+Clear filters$/);
    assert.equal(await win.locator('.app-trash-empty').innerText(), 'Delete the 2 shown…');
    await win.locator('.app-trash-empty').click();
    await page.waitForFunction(() => globalThis.messages.length === 1);
    assert.deepEqual((await gestes(page))[0], ['confirmer', 'Delete the 2 events shown forever?']);
    assert.match(await page.evaluate(() => globalThis.messages[0]), /^2 events leave the "PUI" calendar, for everyone/);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});
