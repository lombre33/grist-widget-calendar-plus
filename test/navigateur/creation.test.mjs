// La bulle de création reprend la fiche de l'agenda (fiche D, retour d'Antoine du 03/12/2026) : bandeau « Événement · agenda », attributs dans l'ordre et avec les intitulés de
// la fiche, chacun avec sa saisie ; ce qui est rempli part avec la demande. Dans Grist, l'écriture se mesure dans le labo (test/grist/essais-0312.cjs).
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

const FIELDS = [
  { colId: 'Type', label: 'Type', kind: 'choice', choices: [{ value: 'Atelier', fill: '#e8efff', text: '#1d4ed8' }, { value: 'Salon', fill: null, text: null }] },
  { colId: 'Public', label: 'Public', kind: 'choices', choices: [{ value: 'Étudiants', fill: null, text: null }, { value: 'Recherche', fill: null, text: null }] },
  { colId: 'Places', label: 'Places', kind: 'number' },
  { colId: 'Visio', label: 'Visio', kind: 'bool' },
  { colId: 'Note', label: 'Note', kind: 'text' },
  { colId: 'Limite', label: 'Limite', kind: 'date' },
  { colId: 'Orga', label: 'Organisateur', kind: 'locked' },
];

async function bulle(page, fields = FIELDS) {
  await page.evaluate(async fields => {
    const { createBubbleContent } = await import('/app/bubble/create-bubble.js');
    const { I18n } = await import('/kit/js/i18n.js');
    const boite = Object.assign(document.createElement('div'), { id: 'essai', className: 'app-bubble app-create' });
    boite.style.cssText = 'position: fixed; left: 8px; top: 8px; z-index: 50; background: var(--surface);';
    globalThis.demandes = [];
    const { content } = createBubbleContent({ t: (cle, vars) => I18n.t(cle, vars), language: 'fr', request: { debut: '2026-12-04', fin: '2026-12-04' },
      info: { table: 'Calendrier_Events', agenda: 'Agenda PUI', inAgenda: true, timed: true, withEnd: true, fields, person: null, demo: false },
      save: async demande => { globalThis.demandes.push(demande); }, more: async () => {}, close: () => {} });
    boite.append(...content);
    document.body.append(boite);
  }, fields);
  return page.locator('#essai');
}

test('la bulle de création : le bandeau dit l\'agenda ; l\'encadré suit l\'ordre de la fiche avec ses intitulés ; ce qui ne se tape pas est grisé, jamais masqué', async () => {
  await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
    const b = await bulle(page);
    assert.equal(await b.locator('.app-bubble-band-text').textContent(), 'Événement · Agenda PUI');
    assert.deepEqual(await b.locator('.app-panel-label').allTextContents(), ['Type', 'Public', 'Places', 'Visio', 'Note', 'Limite', 'Organisateur']);
    assert.equal(await b.locator('[data-col="Orga"] .app-panel-empty').textContent(), 'Se remplit dans la fiche');
    assert.match(await b.locator('[data-col="Orga"] .app-panel-empty').getAttribute('title'), /une fois l'événement créé/);
    assert.equal(await b.locator('[data-col="Limite"] input').getAttribute('type'), 'date');
    assert.equal(await b.locator('.app-create-note').innerText(), 'S\'écrit dans l\'agenda « Agenda PUI » de ce document Grist.', 'jamais Calendrier_Events (recette du 04/12)');
  });
});

test('remplir et enregistrer : un Choix (un second clic le retire), un Choix multiple, un nombre à virgule, Oui, un texte, un jour ; le vide ne part pas', async () => {
  await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
    const b = await bulle(page);
    await b.locator('.app-create-title').fill('Pitcher son projet');
    await b.locator('[data-col="Type"] [data-choice="Salon"]').click();
    await b.locator('[data-col="Type"] [data-choice="Atelier"]').click();
    assert.deepEqual(await b.locator('[data-col="Type"] [aria-pressed="true"]').allTextContents(), ['Atelier'], 'un Choix n\'en garde qu\'un');
    await b.locator('[data-col="Public"] [data-choice="Étudiants"]').click();
    await b.locator('[data-col="Public"] [data-choice="Recherche"]').click();
    await b.locator('[data-col="Places"] input').fill('1 250,5');
    await b.locator('[data-col="Visio"] [data-choice="yes"]').click();
    await b.locator('[data-col="Limite"] input').fill('2026-12-14');
    await b.locator('.app-primary').click();
    await page.waitForFunction(() => globalThis.demandes.length === 1);
    assert.deepEqual(await page.evaluate(() => globalThis.demandes[0].values), { Type: 'Atelier', Public: ['Étudiants', 'Recherche'], Places: 1250.5, Visio: true, Limite: '2026-12-14' });
  });
});

test('un nombre illisible : rien ne part, la raison nomme le champ et le curseur y revient ; Entrée dans un champ enregistre', async () => {
  await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
    const b = await bulle(page);
    await b.locator('.app-create-title').fill('Atelier');
    await b.locator('[data-col="Places"] input').fill('vingt');
    await b.locator('.app-primary').click();
    assert.equal(await b.locator('.app-bubble-reason').innerText(), '« Places » attend un nombre.');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.col), 'Places');
    assert.equal(await page.evaluate(() => globalThis.demandes.length), 0);
    await b.locator('[data-col="Places"] input').fill('20');
    await b.locator('[data-col="Note"] input').fill('Badge');
    await b.locator('[data-col="Note"] input').press('Enter');
    await page.waitForFunction(() => globalThis.demandes.length === 1);
    assert.deepEqual(await page.evaluate(() => globalThis.demandes[0].values), { Places: 20, Note: 'Badge' });
  });
});

test('sans attribut, pas d\'encadré ; la démonstration crée avec la Catégorie choisie, et la bulle tient dans le panneau de 700 × 400', async () => {
  await avecLaPage({ largeur: 700, hauteur: 400 }, async page => {
    await page.keyboard.press('s');
    await page.locator('#app-create').click();
    const b = page.locator('.app-create');
    assert.deepEqual(await b.locator('.app-panel-label').allTextContents(), ['Catégorie']);
    const [box, barre] = [await b.boundingBox(), await page.locator('.app-bar').boundingBox()];
    assert.ok(box.y >= barre.y + barre.height && box.y + box.height <= 400, JSON.stringify(box));
    // Point 11 d'Antoine (04/12/2026) : la bulle n'est plus étroite dans le panneau de 700 px (elle y faisait 340 px) et n'en sort pas.
    assert.ok(box.width >= 460 && box.x >= 0 && box.x + box.width <= 700, JSON.stringify(box));
    await b.locator('.app-create-title').fill('Revue de sprint');
    await b.locator('[data-choice="Jalon"]').click();
    await b.locator('.app-primary').click();
    await page.locator('#calendar').getByText('Revue de sprint', { exact: true }).first().click();
    assert.match(await page.locator('.app-bubble[role="dialog"] .app-bubble-band-text').textContent(), /^Jalon · /, 'la Catégorie choisie est écrite');
  });
  await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
    const b = await bulle(page, []);
    assert.equal(await b.locator('.app-create-fields').count(), 0);
  });
});

// Retour d'Antoine du 04/12/2026 : « le bouton Plus d'options ne fonctionne pas ». Dans une bulle longue (beaucoup d'attributs), la raison d'un refus (« Donnez un titre ») était
// au bas de l'encadré, hors de la vue : le clic semblait ne rien faire. La raison vit dans le pied, qui reste visible.
test('une bulle longue : sans titre, « Plus d\'options » et « Enregistrer » disent pourquoi, dans le pied visible ; avec un titre, « Plus d\'options » part', async () => {
  await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
    const nombreux = Array.from({ length: 14 }, (_, i) => ({ colId: `C${i}`, label: `Champ ${i}`, kind: 'choices', choices: ['A', 'B', 'C', 'D'].map(value => ({ value, fill: null, text: null })) }));
    await page.evaluate(async fields => {
      const { createBubbleContent } = await import('/app/bubble/create-bubble.js');
      const { I18n } = await import('/kit/js/i18n.js');
      const boite = Object.assign(document.createElement('div'), { id: 'longue', className: 'app-bubble app-create' });
      boite.style.cssText = 'position: fixed; left: 8px; top: 8px; z-index: 50; max-height: 420px; overflow: auto; background: var(--surface);';
      globalThis.plus = [];
      const { content } = createBubbleContent({ t: (cle, vars) => I18n.t(cle, vars), language: 'fr', request: { debut: '2026-12-04', fin: '2026-12-04' },
        info: { table: 'Calendrier_Events', agenda: 'Agenda PUI', timed: true, withEnd: true, fields, person: null, demo: false },
        save: async () => {}, more: async demande => { globalThis.plus.push(demande); }, close: () => {} });
      boite.append(...content);
      document.body.append(boite);
    }, nombreux);
    const b = page.locator('#longue');
    const visible = async () => {
      const [raison, boite] = [await b.locator('.app-bubble-reason').boundingBox(), await b.boundingBox()];
      return Boolean(raison) && raison.y >= boite.y && raison.y + raison.height <= boite.y + boite.height + 1;
    };
    await b.locator('.app-create-foot .app-link-button').click();
    assert.equal(await b.locator('.app-bubble-reason').innerText(), 'Donnez un titre : rien n\'est écrit sans titre.');
    assert.ok(await visible(), 'la raison se voit sans défiler');
    await b.evaluate(el => { el.scrollTop = el.scrollHeight; });
    await b.locator('.app-primary').click();
    assert.ok(await visible(), 'après « Enregistrer » aussi, le titre remonté sous le curseur');
    await b.locator('.app-create-title').fill('Pitch');
    await b.locator('.app-create-foot .app-link-button').click();
    await page.waitForFunction(() => globalThis.plus.length === 1);
    assert.equal(await page.evaluate(() => globalThis.plus[0].titre), 'Pitch');
  });
});

// Recette du 04/12/2026 : dans la démonstration, « Plus d'options » était grisé (« la démonstration n'a pas de fiche ») ; et la fiche de l'événement neuf ne s'ouvrait que s'il se
// voyait. Il crée et ouvre la fiche, même en vue Année où aucun élément ne porte l'événement.
test('« Plus d\'options » crée l\'événement et ouvre sa fiche, dans la démonstration, en Semaine comme en Année', async () => {
  for (const touche of ['s', 'a']) {
    await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
      await page.keyboard.press(touche);
      await page.locator('#app-create:visible, #side-create:visible').first().click(); // volet ouvert à cette largeur : « Créer » y est
      const b = page.locator('.app-create');
      await b.locator('.app-create-title').fill(`Revue ${touche}`);
      await b.locator('.app-create-foot .app-link-button').click();
      const fiche = page.locator('.app-bubble.app-event-card');
      await fiche.waitFor({ timeout: 5000 });
      assert.equal((await fiche.locator('.app-bubble-title').innerText()).trim(), `Revue ${touche}`);
    });
  }
});

// Point 10 d'Antoine (04/12/2026) : « quand on clique sur Créer un événement, on ne peut pas changer la date ». Le champ « Jour » change le jour en gardant l'heure ; « Jusqu'au » étend
// une journée sur plusieurs jours, grisé avec sa raison quand l'événement a une heure ; une fin avant le début est refusée et dite.
test('changer la date dans la bulle de création : Jour, Jusqu\'au, le jour de la semaine écrit, une fin avant le début refusée', async () => {
  await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
    const b = await bulle(page, []);
    await b.locator('.app-create-title').fill('Comité');
    const [jour, fin] = [b.locator('input.app-date-start'), b.locator('input.app-date-end')];
    assert.equal(await jour.inputValue(), '2026-12-04');
    assert.deepEqual(await b.locator('.app-date-weekday').allTextContents(), ['vendredi', 'vendredi']);
    await jour.fill('2026-12-10');
    assert.equal(await b.locator('.app-date-weekday').first().textContent(), 'jeudi');
    assert.equal(await fin.inputValue(), '2026-12-10', 'Jusqu\'au suit le jour');
    await fin.fill('2026-12-12');
    await fin.fill('2026-12-08');
    assert.match(await b.locator('.app-bubble-reason').textContent(), /\S/, 'la fin avant le début est dite');
    assert.equal(await fin.inputValue(), '2026-12-12', 'la fin d\'avant revient');
    await b.locator('.app-primary').click();
    await page.waitForFunction(() => globalThis.demandes.length === 1);
    assert.deepEqual(await page.evaluate(() => ({ debut: globalThis.demandes[0].debut, fin: globalThis.demandes[0].fin })), { debut: '2026-12-10', fin: '2026-12-12' });
  });
});

test('un créneau change de jour et garde son heure ; « Jusqu\'au » y est grisé avec sa raison ; l\'événement tombe le bon jour', async () => {
  await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
    await page.locator('#app-create:visible, #side-create:visible').first().click();
    const b = page.locator('.app-create');
    await b.locator('.app-chip', { hasText: /^1 h$/ }).click();
    const avant = await b.locator('.app-time-fields input').first().inputValue();
    await b.locator('input.app-date-start').fill('2026-12-18');
    assert.equal(await b.locator('.app-time-fields input').first().inputValue(), avant, 'l\'heure reste');
    const fin = b.locator('input.app-date-end');
    assert.equal(await fin.getAttribute('aria-disabled'), 'true');
    await fin.click({ force: true });
    assert.match(await b.locator('.app-bubble-reason').textContent(), /\S/, 'la raison est dite');
    await b.locator('.app-create-title').fill('Revue du 18');
    await b.locator('.app-primary').click();
    const [ev, cell] = [await page.locator('#calendar').getByText('Revue du 18').first().boundingBox(), await page.locator('.cal-fond[data-jour="2026-12-18"]').boundingBox()];
    assert.ok(ev.x >= cell.x - 1 && ev.x < cell.x + cell.width && ev.y >= cell.y && ev.y < cell.y + cell.height, JSON.stringify({ ev, cell }));
  });
});
