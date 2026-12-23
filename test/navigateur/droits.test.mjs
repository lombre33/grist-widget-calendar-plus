// Les droits par agenda dans un vrai navigateur (demande du porteur du 04/12/2026) : « Simplifier l'affichage » par rôle (Contributeurs, Visiteurs, Pour moi), grisé avec sa raison
// pour qui n'administre pas ; « Publier » et « Refuser » de « À modérer » grisés, « Voir » toujours permis ; « Retirer l'attribut » grisé dans le « … » d'une rubrique.
// Les modules de l'app tournent dans la page de démonstration, avec des droits d'essai : ce que GFS et Grist disent se mesure dans le labo (test/grist/essai-droits.cjs).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { demarrer } from './banc.mjs';

let banc;
before(async () => { banc = await demarrer(); });
after(async () => { await banc?.arreter(); });

// La fenêtre avec une page d'essai : `essai.roles` (null, ou { role, byRole, lists }), `essai.problem` ; chaque écriture est gardée dans `ecrits`.
async function fenetreUi(page, essai) {
  await page.evaluate(async essai => {
    globalThis.essaiUi = essai;
    globalThis.ecrits = [];
    const { createUiWindow } = await import('/app/ui/window.js');
    const { createUiProfile } = await import('/app/ui/apply.js');
    const { I18n } = await import('/kit/js/i18n.js');
    const racine = document.createElement('div');
    const profil = createUiProfile({ root: racine, storage: { get: () => null, set: () => {} } });
    profil.setPage(essai.roles?.lists?.[essai.cle ?? 'ui'] ?? []);
    globalThis.fenetreUi = createUiWindow({ I18n, profile: profil, page: {
      problem: () => globalThis.essaiUi.problem,
      refusal: () => 'menu.notReady',
      roles: () => globalThis.essaiUi.roles,
      intro: () => globalThis.essaiUi.intro,
      async set(list) { globalThis.ecrits.push(list); },
    } });
    globalThis.fenetreUi.open();
  }, essai);
  // La démonstration a déjà sa fenêtre : celle de l'essai est la dernière posée.
  return page.locator('#app-ui-window').last();
}

const LISTES = { ui: ['recap'], uiVisitors: ['recap', 'search'] };

test('« Simplifier l\'affichage » pour l\'administration d\'un agenda partagé dans GFS : Contributeurs, Visiteurs, Pour moi ; une case de Visiteurs n\'écrit que leur liste', async () => {
  const page = await banc.ouvrir({});
  try {
    const win = await fenetreUi(page, { roles: { role: 'admin', byRole: true, lists: LISTES }, problem: null, intro: 'ui.introRoles' });
    assert.deepEqual(await win.locator('thead th').allInnerTexts(), ['Élément', 'Contributeurs', 'Visiteurs', 'Pour moi']);
    assert.match(await win.locator('.app-win-help-text').innerText(), /« Contributeurs » vaut pour qui peut écrire dans l'agenda.*« Pour moi » restent dans ce navigateur\. Votre rôle dans cet agenda : Administration\./s);
    assert.equal(await win.locator('input[data-focus="contributors:recap"]').isChecked(), false, 'masqué pour les contributeurs');
    assert.equal(await win.locator('input[data-focus="visitors:search"]').isChecked(), false);
    assert.equal(await win.locator('input[data-focus="contributors:search"]').isChecked(), true);
    assert.equal(await win.locator('input[data-focus="visitors:search"]').getAttribute('aria-label'), 'Recherche, pour les visiteurs');
    await win.locator('input[data-focus="visitors:search"]').click();
    assert.deepEqual(await page.evaluate(() => globalThis.ecrits), [{ uiVisitors: ['recap'] }]);
    assert.equal(await win.locator('input[data-focus="me:recap"]').getAttribute('aria-disabled'), 'true', 'masqué pour son rôle : « Pour moi » ne le rend pas');
    assert.equal(await win.locator('input[data-focus="me:recap"]').getAttribute('title'), 'Masqué pour votre rôle par l\'administration de cet agenda.');
    await win.locator('.app-ui-action[data-focus="all"]').click();
    assert.deepEqual((await page.evaluate(() => globalThis.ecrits))[1], { ui: [], uiVisitors: [] }, '« Tout réafficher pour tous » vaut pour les deux colonnes');
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('« Simplifier l\'affichage » pour un contributeur : les deux colonnes grisées avec la raison de GFS, « Pour moi » reste à lui ; un éditeur seul lit la raison des propriétaires', async () => {
  const page = await banc.ouvrir({});
  try {
    const win = await fenetreUi(page, { roles: { role: 'contributor', byRole: true, lists: LISTES }, problem: 'rights.adminOnly', intro: 'ui.introRoles' });
    const visiteurs = win.locator('input[data-focus="visitors:search"]');
    assert.equal(await visiteurs.getAttribute('aria-disabled'), 'true');
    assert.match(await visiteurs.getAttribute('title'), /^Réservé à l'administration de cet agenda/);
    await visiteurs.click({ force: true });
    assert.match(await win.locator('.app-ui-why').innerText(), /^Réservé à l'administration de cet agenda/);
    assert.equal(await visiteurs.isChecked(), false, 'le clic grisé ne coche rien');
    assert.equal(await win.locator('.app-ui-action[data-focus="events"]').getAttribute('aria-disabled'), 'true');
    assert.equal(await win.locator('input[data-focus="me:search"]').getAttribute('aria-disabled'), null, '« Pour moi » reste permis');
    assert.match(await win.locator('.app-win-help-text').innerText(), /Votre rôle dans cet agenda : Contributeur\./);
    assert.deepEqual(await page.evaluate(() => globalThis.ecrits), []);
    const seul = await fenetreUi(page, { roles: { role: 'contributor', byRole: false, lists: { ui: ['recap'] } }, problem: 'rights.ownerOnly', intro: 'ui.introOwners' });
    assert.deepEqual(await seul.locator('thead th').allInnerTexts(), ['Élément', 'Pour tous', 'Pour moi']);
    assert.match(await seul.locator('input[data-focus="all:search"]').getAttribute('title'), /^Réservé aux propriétaires du document/);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('« À modérer » pour qui n\'administre pas : « Publier » et « Refuser » grisés avec leur raison, rien n\'est décidé ; « Voir » reste permis', async () => {
  const page = await banc.ouvrir({});
  try {
    await page.evaluate(async () => {
      globalThis.decisions = [];
      globalThis.vus = [];
      const { createModerationWindow } = await import('/app/moderation/moderation-window.js');
      const { I18n } = await import('/kit/js/i18n.js');
      const win = createModerationWindow({ I18n, info: () => ({ name: 'Événements', column: 'Statut', published: 'Publié', refused: 'Refusé', items: [{ id: 4, titre: 'Salon', debut: '2026-12-08T09:00', step: 'publish' }],
        circuit: { steps: 1, establishment: null, candidates: [], busy: false } }),
        onDecide: async (id, to) => { globalThis.decisions.push([id, to]); }, onView: id => globalThis.vus.push(id), problem: () => 'rights.adminOnly' });
      win.open();
    });
    const win = page.locator('#app-moderation-window').last();
    for (const key of ['publish', 'refuse']) {
      const chip = win.locator(`[data-moderate="${key}"]`);
      assert.equal(await chip.getAttribute('aria-disabled'), 'true', key);
      assert.match(await chip.getAttribute('title'), /^Réservé à l'administration de cet agenda/);
      await chip.click({ force: true });
    }
    assert.match(await win.locator('.app-ui-why').innerText(), /^Réservé à l'administration de cet agenda/);
    assert.deepEqual(await page.evaluate(() => globalThis.decisions), []);
    assert.equal(await win.locator('[data-moderate="view"]').getAttribute('aria-disabled'), null);
    await win.locator('[data-moderate="view"]').click();
    assert.deepEqual(await page.evaluate(() => globalThis.vus), [4]);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('le « … » d\'une rubrique dans un agenda qu\'on n\'administre pas : « Retirer l\'attribut » grisé avec la raison, « Masquer » reste', async () => {
  const page = await banc.ouvrir({});
  try {
    await page.evaluate(async () => {
      globalThis.retires = [];
      const { rubricMore } = await import('/app/side/rubrics.js');
      const { I18n } = await import('/kit/js/i18n.js');
      const bouton = rubricMore({ column: { id: 'Lieu', label: 'Lieu' }, t: (key, vars) => I18n.t(key, vars), onHide: () => {}, onRemove: column => globalThis.retires.push(column.id),
        removeProblem: () => 'rights.ownerOnly' });
      bouton.id = 'essai-plus';
      document.body.append(bouton);
    });
    await page.locator('#essai-plus').click();
    const retirer = page.locator('#side-rubric-menu [data-id="remove"]');
    assert.equal(await retirer.getAttribute('aria-disabled'), 'true');
    await retirer.click({ force: true });
    assert.match(await page.locator('.app-menu:has(#side-rubric-menu) .app-menu-reason').innerText(), /^Réservé aux propriétaires du document/);
    assert.deepEqual(await page.evaluate(() => globalThis.retires), []);
    assert.equal(await page.locator('#side-rubric-menu [data-id="hide"]').getAttribute('aria-disabled'), null);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

// « Créé par » et « Mis à la corbeille par » (app/provenance/, demande du 04/12) : l'hôte ne les donne qu'à l'administration de l'agenda ; ici, ce qui se voit quand il les donne.
test('la fiche dit « Créé par » avec le nom, l\'adresse en infobulle, juste au-dessus du pied ; sans provenance, aucune ligne', async () => {
  const page = await banc.ouvrir({});
  try {
    await page.evaluate(async () => {
      const { eventCardContent } = await import('/app/bubble/event-card.js');
      const { I18n } = await import('/kit/js/i18n.js');
      const carte = createdBy => {
        const boite = Object.assign(document.createElement('div'), { className: 'app-bubble app-event-card essai-provenance' });
        boite.append(...eventCardContent({ t: (k, v) => I18n.t(k, v), language: 'fr', line: { id: 3, titre: 'Atelier', debut: '2026-12-04T10:00', fin: '2026-12-04T11:00' },
          details: { agenda: 'PUI', kind: '', rows: [], notes: null, ...(createdBy ? { createdBy } : {}) }, close: () => {} }));
        document.body.append(boite);
      };
      carte({ name: 'Ana Martin', email: 'ana@ex.fr' });
      carte(null);
    });
    const [avec, sans] = [page.locator('.essai-provenance').first(), page.locator('.essai-provenance').last()];
    assert.equal(await avec.locator('.app-bubble-origin').innerText(), 'Créé par Ana Martin');
    assert.equal(await avec.locator('.app-bubble-origin').getAttribute('title'), 'ana@ex.fr');
    assert.equal(await avec.locator('.app-bubble-origin + .app-bubble-foot').count(), 1, 'au-dessus du pied');
    assert.equal(await sans.locator('.app-bubble-origin').count(), 0);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('la corbeille dit « Mis à la corbeille par » sous la date, l\'adresse en infobulle, et dans le nom lu au clavier ; une ligne sans personne n\'en dit rien', async () => {
  const page = await banc.ouvrir({});
  try {
    await page.evaluate(async () => {
      const { createTrashWindow } = await import('/app/trash/trash-window.js');
      const { I18n } = await import('/kit/js/i18n.js');
      const items = [{ id: 4, line: { id: 4, titre: 'Salon', debut: '2026-12-08T09:00' }, deletedAt: Date.UTC(2026, 11, 4, 9) / 1000, by: { name: 'Léo Petit', email: 'leo@ex.fr' } },
        { id: 5, line: { id: 5, titre: 'Atelier', debut: '2026-12-09T09:00' }, deletedAt: Date.UTC(2026, 11, 3, 9) / 1000, by: null }];
      createTrashWindow({ I18n, info: () => ({ table: 'PUI', column: 'Supprimé le', known: true, items, agenda: 'PUI', zone: 'UTC' }), onRestore: async () => {}, onPurge: async () => {} }).open();
    });
    const win = page.locator('#app-trash-window').last();
    const [salon, atelier] = [win.locator('.trash-item[data-id="4"]'), win.locator('.trash-item[data-id="5"]')];
    assert.equal(await salon.locator('.trash-by').innerText(), 'Mis à la corbeille par Léo Petit');
    assert.equal(await salon.locator('.trash-by').getAttribute('title'), 'leo@ex.fr');
    assert.match(await salon.getAttribute('aria-label'), /· Mis à la corbeille par Léo Petit$/);
    assert.equal(await atelier.locator('.trash-by').count(), 0);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});
