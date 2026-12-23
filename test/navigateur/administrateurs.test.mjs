// « Qui administre cet agenda ? » dans un vrai navigateur (choix du porteur du 04/12, 11 h 42) : la ligne du menu « … » de l'agenda, et la fenêtre avec une page d'essai. Avant
// les règles, cocher prépare « Poser les règles » ; après, chaque case écrit ; chaque geste impossible reste grisé avec sa raison. Ce que Grist fait des règles se mesure dans le
// labo (test/grist/essai-admins.cjs).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { demarrer } from './banc.mjs';

let banc;
before(async () => { banc = await demarrer(); });
after(async () => { await banc?.arreter(); });

const SOURCE = { key: 'Equipe.Groupe', attribute: 'Equipe', column: 'Groupe', label: 'Equipes › Groupe', values: ['Com', 'Etab A'] };
const SERVICE = { key: 'Equipe.Service', attribute: 'Equipe', column: 'Service', label: 'Equipes › Service', values: ['Accueil'] };
const AVANT = { readable: true, posed: false, clash: false, attributes: 1, sources: [SOURCE], source: SOURCE, groups: [], values: ['Com', 'Etab A'] };
const POSEES = { ...AVANT, posed: true, groups: ['Com'], values: ['Com', 'Etab A'] };

// La fenêtre avec une page d'essai : `views` (ce que la source rend, lecture après lecture), `refuse` (un refus à la prochaine case). Les gestes sont gardés dans `gestes`.
async function fenetre(page, { views, refuse = null, confirme = true }) {
  await page.evaluate(async ({ views, refuse, confirme }) => {
    globalThis.gestes = [];
    const queue = [...views];
    let last = queue[0];
    const { createAdminsWindow } = await import('/app/rights/admins-window.js');
    const { I18n } = await import('/kit/js/i18n.js');
    createAdminsWindow({ I18n, name: () => 'Semaine de l\'innovation', refusal: () => 'refusal.rights',
      load: async chosen => { globalThis.gestes.push(['lire', chosen]); last = queue.length ? queue.shift() : last; return last; },
      onPose: async wanted => { globalThis.gestes.push(['poser', wanted]); },
      onRemove: async () => { globalThis.gestes.push(['retirer']); },
      onToggle: async groups => { if (refuse) throw new Error(refuse); globalThis.gestes.push(['cocher', groups]); },
      confirm: async options => { globalThis.gestes.push(['confirmer', options.title, Boolean(options.danger)]); return confirme; } }).open();
  }, { views, refuse, confirme });
  const win = page.locator('#app-admins-window').last();
  await win.locator('.attr-intro').waitFor();
  await page.waitForFunction(() => !document.querySelector('#app-admins-window:last-of-type .admins-reading'));
  return win;
}
const gestes = page => page.evaluate(() => globalThis.gestes.filter(g => g[0] !== 'lire'));

test('avant les règles : les groupes de la table d\'appariement ; « Poser les règles » attend un groupe, confirme, puis pose ; « Retirer les règles… » grisé', async () => {
  const page = await banc.ouvrir({});
  try {
    const win = await fenetre(page, { views: [AVANT] });
    assert.equal(await win.locator('h2').innerText(), 'Qui administre cet agenda ?');
    assert.match(await win.locator('.attr-intro').innerText(), /administrent « Semaine de l'innovation »/);
    assert.equal(await win.locator('.admins-source').innerText(), 'Groupes lus dans Equipes › Groupe.');
    assert.deepEqual(await win.locator('.admins-group').allInnerTexts(), ['Com', 'Etab A']);
    const poser = win.locator('.pp-modal-primary');
    const retirer = win.locator('.pp-modal-danger');
    assert.deepEqual(await Promise.all([poser.innerText(), retirer.innerText()]), ['Poser les règles', 'Retirer les règles…']);
    assert.equal(await poser.getAttribute('aria-disabled'), 'true');
    await poser.click({ force: true });
    assert.equal(await win.locator('.app-ui-why').innerText(), 'Cochez au moins un groupe qui administrera cet agenda.');
    await retirer.click({ force: true });
    assert.match(await win.locator('.app-ui-why').innerText(), /ne sont pas posées dans ce document : rien à retirer/);
    await win.locator('.admins-group input[data-group="Com"]').check();
    assert.equal(await poser.getAttribute('aria-disabled'), 'false');
    assert.equal(await poser.getAttribute('title'), 'Écrit la colonne « Administrateurs » et trois règles dans « Permissions avancées » de Grist ; Grist recharge la page de chacun.');
    await poser.click();
    await page.waitForFunction(() => globalThis.gestes.some(g => g[0] === 'poser'));
    assert.deepEqual(await gestes(page), [['confirmer', 'Poser les règles ?', false], ['poser', { key: 'Equipe.Groupe', groups: ['Com'] }]]);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('plusieurs colonnes de groupes : la liste « Groupes lus dans », changer de colonne décoche tout ; « Annuler » à la confirmation ne pose rien', async () => {
  const page = await banc.ouvrir({});
  try {
    const win = await fenetre(page, { views: [{ ...AVANT, sources: [SOURCE, SERVICE] }], confirme: false });
    assert.deepEqual(await win.locator('#admins-source option').allInnerTexts(), ['Equipes › Groupe', 'Equipes › Service']);
    await win.locator('.admins-group input[data-group="Com"]').check();
    await win.locator('#admins-source').selectOption('Equipe.Service');
    assert.deepEqual(await win.locator('.admins-group').allInnerTexts(), ['Accueil']);
    assert.equal(await win.locator('.admins-group input:checked').count(), 0);
    await win.locator('.admins-group input[data-group="Accueil"]').check();
    await win.locator('.pp-modal-primary').click();
    await page.waitForFunction(() => globalThis.gestes.some(g => g[0] === 'confirmer'));
    assert.deepEqual(await gestes(page), [['confirmer', 'Poser les règles ?', false]]);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('les règles posées : la colonne est fixée, chaque case écrit et suit Grist ; « Poser » grisé ; « Retirer les règles… » confirme (danger) puis retire', async () => {
  const page = await banc.ouvrir({});
  try {
    const win = await fenetre(page, { views: [POSEES, { ...POSEES, groups: ['Com', 'Etab A'] }] });
    assert.match(await win.locator('.admins-source').innerText(), /^Groupes lus dans Equipes › Groupe\. Pour en lire d'autres, retirez d'abord les règles\.$/);
    assert.equal(await win.locator('#admins-source').count(), 0);
    assert.equal(await win.locator('.admins-group input[data-group="Com"]').isChecked(), true);
    await win.locator('.admins-group input[data-group="Etab A"]').click();
    await page.waitForFunction(() => globalThis.gestes.some(g => g[0] === 'cocher'));
    await page.waitForFunction(() => document.querySelector('#app-admins-window input[data-group="Etab A"]')?.checked);
    assert.match(await win.locator('.attr-note').last().innerText(), /s'enregistre aussitôt, et « Annuler » la défait/);
    const poser = win.locator('.pp-modal-primary');
    assert.equal(await poser.getAttribute('aria-disabled'), 'true');
    await poser.click({ force: true });
    assert.match(await win.locator('.app-ui-why').innerText(), /^Les règles sont posées/);
    await win.locator('.pp-modal-danger').click();
    await page.waitForFunction(() => globalThis.gestes.some(g => g[0] === 'retirer'));
    assert.deepEqual(await gestes(page), [['cocher', ['Com', 'Etab A']], ['confirmer', 'Retirer les règles ?', true], ['retirer']]);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('Grist refuse une case : la raison se lit dans la fenêtre, la case reste comme Grist la garde', async () => {
  const page = await banc.ouvrir({});
  try {
    const win = await fenetre(page, { views: [POSEES], refuse: 'Blocked by column update access rules' });
    await win.locator('.admins-group input[data-group="Etab A"]').click();
    await win.locator('.app-ui-why').waitFor();
    assert.match(await win.locator('.app-ui-why').innerText(), /droits|accès/i);
    assert.equal(await win.locator('.admins-group input[data-group="Etab A"]').isChecked(), false);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('qui n\'est pas propriétaire, un document sans attribut d\'utilisateur, une règle du document sur les réglages : une phrase, aucune case, les deux boutons grisés avec la raison', async () => {
  const page = await banc.ouvrir({});
  try {
    for (const [view, phrase] of [[{ ...AVANT, readable: false, sources: [], source: null }, /^Réservé aux propriétaires du document/],
      [{ ...AVANT, attributes: 0, sources: [], source: null, values: [] }, /^Pour y ajouter des groupes, Grist doit d'abord savoir qui est dans quel groupe\.$/],
      [{ ...AVANT, clash: true }, /^Une règle du document porte déjà sur les réglages des agendas/]]) {
      const win = await fenetre(page, { views: [view] });
      assert.match(await win.locator('.admins-blocker').innerText(), phrase);
      assert.equal(await win.locator('.admins-group').count(), 0);
      assert.equal(await win.locator('.pp-modal-primary').getAttribute('aria-disabled'), 'true');
      assert.equal(await win.locator('.pp-modal-danger').getAttribute('aria-disabled'), 'true');
      await win.locator('.pp-modal-actions button').nth(1).click(); // Fermer
    }
    assert.deepEqual(await gestes(page), []);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('Grist ne sait pas qui est dans quel groupe : deux phrases à l\'ouverture (moins de 200 caractères), les trois gestes à faire dans Grist repliés sous « Comment le dire à Grist »', async () => {
  const page = await banc.ouvrir({});
  try {
    const win = await fenetre(page, { views: [{ ...AVANT, attributes: 0, sources: [], source: null, values: [] }] });
    const lu = await win.locator('.pp-modal-body').innerText();
    assert.ok(lu.length < 200, `${lu.length} caractères à l'ouverture : ${lu}`);
    assert.match(lu, /administrent « Semaine de l'innovation ».*Comment le dire à Grist/s);
    const plus = win.locator('details.app-more');
    assert.equal(await plus.locator('li').first().isVisible(), false);
    await plus.locator('summary').click();
    assert.deepEqual(await plus.locator('li').count(), 3);
    assert.match(await plus.locator('li').first().innerText(), /« Permissions avancées » de Grist, cliquez sur « Ajouter des propriétés d'utilisateur »/);
    const autre = await fenetre(page, { views: [{ ...AVANT, clash: true }] });
    assert.equal(await autre.locator('details.app-more').count(), 0, 'les gestes ne se disent que là où ils servent');
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('le menu « … » de l\'agenda principal propose « Qui administre cet agenda ? », grisé hors de Grist avec la raison', async () => {
  const page = await banc.ouvrir({ largeur: 1100, hauteur: 700 });
  try {
    if (!await page.locator('#side').isVisible()) await page.locator('#app-side-toggle').click();
    await page.locator('.side-agenda-line .side-more').first().click();
    const ligne = page.locator('#side-agenda-menu [data-id="admins"]');
    assert.match(await ligne.innerText(), /^Qui administre cet agenda \?/);
    assert.equal(await ligne.getAttribute('aria-disabled'), 'true');
    assert.match(await ligne.getAttribute('title'), /^Dans Grist seulement/);
    const ids = await page.locator('#side-agenda-menu [data-id]').evaluateAll(items => items.map(i => i.dataset.id));
    assert.ok(ids.indexOf('admins') === ids.indexOf('columns') + 1, ids.join(','));
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});
