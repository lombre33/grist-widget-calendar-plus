// Le circuit de validation dans un vrai navigateur (choix du porteur du 04/12, 11 h 42) : « À modérer » dit l'étape de chaque événement et propose « Valider » ou « Publier » ;
// « Circuit de validation » règle une ou deux étapes et l'attribut de l'établissement, chaque choix grisé avec sa raison quand il ne se peut pas ; la fiche dit qui a décidé.
// Les modules de l'app tournent dans la page de démonstration : ce que Grist écrit se mesure dans le labo (test/grist/essai-circuit.cjs).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { demarrer } from './banc.mjs';

let banc;
before(async () => { banc = await demarrer(); });
after(async () => { await banc?.arreter(); });

const DEUX = { steps: 2, establishment: 'Organizer', candidates: [{ id: 'Organizer', label: 'Organisateur' }, { id: 'Lieu', label: 'Lieu' }], busy: true };
const ITEMS = [{ id: 1, titre: 'Atelier', debut: '2026-12-08T09:00', step: 'validate', establishment: 'Lycée A' },
  { id: 2, titre: 'Forum', debut: '2026-12-09T09:00', step: 'publish', establishment: 'Collège B' }, { id: 3, titre: 'Visite', step: 'validate', establishment: '' }];

// La fenêtre avec une page d'essai : `circuit`, `items`, `problem` ; décisions et réglages gardés dans `decisions` et `circuits`.
async function fenetre(page, { circuit, items = ITEMS, problem = null }) {
  await page.evaluate(async ({ circuit, items, problem }) => {
    globalThis.decisions = [];
    globalThis.circuits = [];
    const { createModerationWindow } = await import('/app/moderation/moderation-window.js');
    const { I18n } = await import('/kit/js/i18n.js');
    createModerationWindow({ I18n, info: () => ({ name: 'Semaine de l\'innovation', column: 'Statut', published: 'Publié', validated: 'Validé par l\'établissement', refused: 'Refusé',
      items, circuit }), onDecide: async (id, to) => { globalThis.decisions.push([id, to]); }, onView: () => {}, onCircuit: async wanted => { globalThis.circuits.push(wanted); },
    problem: () => problem }).open();
  }, { circuit, items, problem });
  return page.locator('#app-moderation-window').last();
}

test('deux étapes : chaque événement dit son étape (et son établissement) ; « Valider » à la première, « Publier » à la seconde ; l\'introduction dit le circuit', async () => {
  const page = await banc.ouvrir({});
  try {
    const win = await fenetre(page, { circuit: DEUX });
    assert.match(await win.locator('.app-win-help-text').innerText(), /passent deux étapes : l'établissement les valide, puis l'administration les publie/);
    const [atelier, forum, visite] = [1, 2, 3].map(id => win.locator(`.trash-item[data-id="${id}"]`));
    assert.equal(await atelier.locator('.mod-step').innerText(), 'Étape 1 sur 2 : validation par l\'établissement (Lycée A)');
    assert.equal(await forum.locator('.mod-step').innerText(), 'Étape 2 sur 2 : publication');
    assert.equal(await visite.locator('.mod-step').innerText(), 'Étape 1 sur 2 : validation par l\'établissement', 'sans établissement : l\'étape seule');
    assert.match(await atelier.getAttribute('aria-label'), /· Étape 1 sur 2/, 'l\'étape se lit au clavier');
    assert.deepEqual(await atelier.locator('[data-moderate]').evaluateAll(chips => chips.map(c => c.textContent)), ['Voir', 'Valider', 'Refuser']);
    assert.deepEqual(await forum.locator('[data-moderate]').evaluateAll(chips => chips.map(c => c.textContent)), ['Voir', 'Publier', 'Refuser']);
    assert.equal(await atelier.locator('[data-moderate="validate"]').getAttribute('title'), 'Valider « Atelier » pour son établissement : son statut devient « Validé par l\'établissement »');
    await atelier.locator('[data-moderate="validate"]').click();
    await forum.locator('[data-moderate="publish"]').click();
    await visite.locator('[data-moderate="refuse"]').click();
    assert.deepEqual(await page.evaluate(() => globalThis.decisions), [[1, 'validated'], [2, 'published'], [3, 'refused']]);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('« Circuit de validation » en deux étapes : « Deux étapes » enfoncé, l\'attribut de l\'établissement se choisit ; « Une étape » grisé tant qu\'un événement attend la publication', async () => {
  const page = await banc.ouvrir({});
  try {
    const win = await fenetre(page, { circuit: DEUX });
    const section = win.locator('.mod-circuit');
    assert.equal(await section.locator('h3').textContent(), 'Circuit de validation');
    assert.equal(await section.locator('[data-moderate="two-steps"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await section.locator('[data-moderate="one-step"]').getAttribute('aria-pressed'), 'false');
    const une = section.locator('[data-moderate="one-step"]');
    assert.equal(await une.getAttribute('aria-disabled'), 'true');
    await une.click({ force: true });
    assert.match(await win.locator('.app-ui-why').innerText(), /^Des événements attendent la publication/);
    assert.equal(await section.locator('#mod-unit').inputValue(), 'Organizer');
    assert.deepEqual(await section.locator('#mod-unit option').allInnerTexts(), ['Organisateur', 'Lieu']);
    await section.locator('#mod-unit').selectOption('Lieu');
    assert.match(await section.locator('.attr-note').last().innerText(), /^Deux étapes : l'établissement valide, puis l'administration publie/);
    const calme = await fenetre(page, { circuit: { ...DEUX, busy: false } });
    await calme.locator('[data-moderate="one-step"]').click();
    await calme.locator('[data-moderate="two-steps"]').click(); // déjà choisi : rien
    assert.deepEqual(await page.evaluate(() => globalThis.circuits), [{ steps: 1, establishment: 'Organizer' }]);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('une étape sans attribut d\'établissement : « Deux étapes » grisé avec quoi faire, aucune liste ; avec un attribut, « Deux étapes » le prend', async () => {
  const page = await banc.ouvrir({});
  try {
    const items = [{ id: 1, titre: 'Atelier', debut: '2026-12-08T09:00', step: 'publish' }];
    const win = await fenetre(page, { circuit: { steps: 1, establishment: null, candidates: [], busy: false }, items });
    assert.match(await win.locator('.app-win-help-text').innerText(), /« Publier » et « Refuser » écrivent leur statut dans la colonne « Statut »/);
    assert.equal(await win.locator('.mod-step').count(), 0, 'une étape : pas de ligne d\'étape');
    assert.equal(await win.locator('[data-moderate="publish"]').count(), 1);
    assert.equal(await win.locator('#mod-unit').count(), 0);
    const deux = win.locator('[data-moderate="two-steps"]');
    assert.equal(await deux.getAttribute('aria-disabled'), 'true');
    await deux.click({ force: true });
    assert.match(await win.locator('.app-ui-why').innerText(), /^Il faut un attribut qui dise l'établissement/);
    const avec = await fenetre(page, { circuit: { steps: 1, establishment: null, candidates: [{ id: 'Organizer', label: 'Organisateur' }], busy: false }, items });
    await avec.locator('[data-moderate="two-steps"]').click();
    assert.deepEqual(await page.evaluate(() => globalThis.circuits), [{ steps: 2, establishment: 'Organizer' }]);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('qui n\'administre pas l\'agenda : « Valider », « Une étape » et la liste de l\'établissement grisés avec la raison ; rien n\'est écrit', async () => {
  const page = await banc.ouvrir({});
  try {
    const win = await fenetre(page, { circuit: { ...DEUX, busy: false }, problem: 'rights.adminOnly' });
    for (const key of ['validate', 'publish', 'refuse', 'one-step']) {
      const chip = win.locator(`[data-moderate="${key}"]`).first();
      assert.equal(await chip.getAttribute('aria-disabled'), 'true', key);
      await chip.click({ force: true });
    }
    assert.equal(await win.locator('#mod-unit').getAttribute('aria-disabled'), 'true');
    // Une liste grisée (aria-disabled) se change encore à la souris : son `change` dit la raison et la remet.
    await win.locator('#mod-unit').evaluate(select => { select.value = 'Lieu'; select.dispatchEvent(new Event('change')); });
    assert.equal(await win.locator('#mod-unit').inputValue(), 'Organizer', 'la liste revient à l\'attribut choisi');
    assert.match(await win.locator('.app-ui-why').innerText(), /^Réservé à l'administration de cet agenda/);
    assert.deepEqual(await page.evaluate(() => [globalThis.decisions, globalThis.circuits]), [[], []]);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('la fiche dit qui a décidé chaque étape, une ligne par décision sous « Créé par », l\'adresse en infobulle', async () => {
  const page = await banc.ouvrir({});
  try {
    await page.evaluate(async () => {
      const { eventCardContent } = await import('/app/bubble/event-card.js');
      const { I18n } = await import('/kit/js/i18n.js');
      const boite = Object.assign(document.createElement('div'), { className: 'app-bubble app-event-card essai-circuit' });
      boite.append(...eventCardContent({ t: (k, v) => I18n.t(k, v), language: 'fr', line: { id: 3, titre: 'Atelier', debut: '2026-12-04T10:00', fin: '2026-12-04T11:00' },
        details: { agenda: 'PUI', kind: '', rows: [], notes: null, createdBy: { name: 'Léo Petit', email: 'leo@ex.fr' },
          reviews: [{ status: 'Validé par l\'établissement', name: 'Ana Martin', email: 'ana@ex.fr' }, { status: 'Publié', name: 'com@ex.fr', email: 'com@ex.fr' }] }, close: () => {} }));
      document.body.append(boite);
    });
    const carte = page.locator('.essai-circuit');
    assert.deepEqual(await carte.locator('.app-bubble-origin').allInnerTexts(), ['Créé par Léo Petit', 'Validé par l\'établissement : Ana Martin', 'Publié : com@ex.fr']);
    assert.equal(await carte.locator('[data-review="Publié"]').getAttribute('title'), 'com@ex.fr');
    assert.equal(await carte.locator('[data-review="Publié"] + .app-bubble-foot').count(), 1, 'au-dessus du pied');
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});
