// Emplacements de la fiche (retour d'Antoine du 04/12/2026) : « Dans la fiche » de « Colonnes et attributs » (Encadré, En-tête, Sous-titre, Logo ; grisé avec sa raison), et la
// fiche qui montre le bandeau, le sous-titre sous le titre et le logo en haut à droite, dans le panneau de 700 × 400. L'image vient de Grist : mesurée dans le labo (essais-attributs).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { demarrer } from './banc.mjs';

let banc;
before(async () => { banc = await demarrer(); });
after(async () => { await banc?.arreter(); });

// Un carré de 1 × 1 point, en PNG.
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

async function fiche(page, { logo = PNG } = {}) {
  await page.evaluate(async logo => {
    const { eventCardContent } = await import('/app/bubble/event-card.js');
    const { I18n } = await import('/kit/js/i18n.js');
    globalThis.demandes = [];
    const boite = Object.assign(document.createElement('div'), { id: 'essai', className: 'app-bubble app-event-card' });
    boite.style.cssText = 'position: fixed; left: 8px; top: 8px; z-index: 50; width: 400px; max-height: 380px; background: var(--surface);';
    boite.append(...eventCardContent({ t: (k, v) => I18n.t(k, v), language: 'fr', line: { id: 3, titre: 'Atelier robotique du mercredi', debut: '2026-12-04T10:00', fin: '2026-12-04T11:00', couleur: { fond: '#1d4ed8' } },
      details: { agenda: 'Agenda PUI', kind: 'Atelier · Bordeaux', subtitle: 'Élèves, Parents', logo: { colId: 'Photo', id: 12 }, rows: [], notes: null },
      image: async id => { globalThis.demandes.push(id); return logo; }, close: () => {} }));
    document.body.append(boite);
  }, logo);
  return page.locator('#essai');
}

test('la fiche : le bandeau dit ses attributs, le sous-titre est sous le titre, le logo en haut à droite à côté du titre', async () => {
  const page = await banc.ouvrir({ largeur: 700, hauteur: 400 });
  try {
    const boite = await fiche(page);
    assert.match(await boite.locator('.app-bubble-band-text').innerText(), /Atelier · Bordeaux · Agenda PUI/i);
    const logo = boite.locator('.app-bubble-logo');
    await logo.waitFor();
    assert.deepEqual(await page.evaluate(() => globalThis.demandes), [12]);
    assert.equal(await logo.getAttribute('alt'), 'Logo');
    const [titre, sous, image] = await Promise.all(['.app-bubble-title', '.app-bubble-subtitle', '.app-bubble-logo'].map(s => boite.locator(s).boundingBox()));
    assert.equal(await boite.locator('.app-bubble-subtitle').innerText(), 'Élèves, Parents');
    assert.ok(sous.y >= titre.y + titre.height - 1, 'le sous-titre est sous le titre');
    assert.ok(image.x >= titre.x + titre.width, 'le logo est à droite du titre');
    assert.ok(Math.abs(image.y - titre.y) < 8, 'en haut, à la hauteur du titre');
    assert.ok(image.x + image.width <= 408 + 1, 'dans la fiche');
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('la fiche : une image illisible n\'est pas montrée, le titre garde toute la largeur', async () => {
  const page = await banc.ouvrir({ largeur: 700, hauteur: 400 });
  try {
    const boite = await fiche(page, { logo: null });
    await page.waitForFunction(() => globalThis.demandes.length === 1);
    await page.waitForFunction(() => !document.querySelector('#essai .app-bubble-logo'));
    assert.deepEqual(page.erreurs, []);
    assert.equal(await boite.locator('.app-bubble-subtitle').count(), 1);
  } finally {
    await page.contexte.close();
  }
});

const colonne = (id, type, extra = {}) => ({ id, label: id, type, isFormula: false, choices: [], ...extra });
const TABLE = { Evenements: { columns: [colonne('Titre', 'Text'), colonne('Debut', 'DateTime:Europe/Paris'), colonne('Ville', 'Choice', { choices: [{ value: 'Bordeaux' }] }),
  colonne('Public', 'ChoiceList', { choices: [{ value: 'Élèves' }] }), colonne('Affiche', 'Attachments'),
  colonne('Etab', 'Ref:Etablissements', { target: 'Etablissements' }), colonne('Salle', 'Ref:Salles', { target: 'Salles' })] },
  Etablissements: { columns: [colonne('Nom', 'Text', { ref: 21 }), colonne('Logo', 'Attachments'), colonne('Photo', 'Attachments')] },
  Salles: { columns: [colonne('Nom', 'Text', { ref: 31 })] } };

async function reglages(page) {
  await page.evaluate(async tables => {
    const { createSetupWindow } = await import('/app/setup/setup-window.js');
    const { I18n } = await import('/kit/js/i18n.js');
    const { recognize } = await import('/app/grist/mapping.js');
    const modele = { tables };
    globalThis.appels = [];
    // La Ville sert de type (la colonne des couleurs).
    const propose = id => { const found = recognize(modele.tables[id]?.columns ?? []); return { ...found, mapping: { ...found.mapping, color: 'Ville' } }; };
    const source = {
      state: { status: 'ready', model: modele, sectionTable: 'Evenements', tableId: 'Evenements', mapping: propose('Evenements').mapping, saved: true, rows: [], presentation: {} },
      attributeOrder: () => ({ ids: ['Ville', 'Public', 'Affiche', 'Etab', 'Salle'], saved: true }),
      tableRows: async () => [],
      async saveSetup(brouillon) { globalThis.appels.push(JSON.parse(JSON.stringify(brouillon))); return { undo: async () => {}, redo: async () => {} }; },
      tables: () => Object.keys(modele.tables),
      columnsOf: id => modele.tables[id]?.columns ?? [],
      propose,
      save: async () => ({ ok: true }),
    };
    createSetupWindow({ I18n, source, onSaved: () => {} }).open();
  }, TABLE);
  return page.locator('#app-setup-window');
}

test('« Dans la fiche » : le type est en en-tête ; Public en sous-titre, Affiche en logo ; ce qui ne convient pas est grisé avec sa raison ; Enregistrer garde les emplacements', async () => {
  const page = await banc.ouvrir({ largeur: 700, hauteur: 400 });
  try {
    const win = await reglages(page);
    const presse = () => win.locator('.setup-place .setup-chip[aria-pressed="true"]').getAttribute('data-value');
    const puce = valeur => win.locator(`.setup-place .setup-chip[data-value="${valeur}"]`);
    await win.locator('[data-card="col:Ville"]').click();
    assert.equal(await presse(), 'header', 'le type est au bandeau par défaut');
    assert.deepEqual(await win.locator('.setup-place .setup-chip').allInnerTexts(), ['Encadré', 'En-tête', 'Sous-titre', 'Logo']);
    await win.locator('[data-card="col:Public"]').click();
    assert.equal(await presse(), 'panel');
    assert.equal(await win.locator('.setup-place-note').count(), 0);
    await puce('logo').click({ force: true });
    assert.equal(await win.locator('.setup-detail-reason').innerText(), 'Seule une Image peut servir de logo.');
    await puce('subtitle').click();
    assert.equal(await presse(), 'subtitle');
    assert.match(await win.locator('.setup-place-note').innerText(), /se modifie dans Grist/);
    await win.locator('[data-card="col:Affiche"]').click();
    await puce('header').click({ force: true });
    assert.equal(await win.locator('.setup-detail-reason').innerText(), 'Une image ne se lit pas en texte : elle peut servir de logo.');
    await puce('logo').click();
    assert.equal(await presse(), 'logo');
    await win.locator('.pp-modal-primary').click();
    await page.waitForFunction(() => globalThis.appels.length === 1);
    assert.deepEqual(await page.evaluate(() => globalThis.appels[0].presentation), { subtitle: 'Public', logo: 'Affiche' });
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('« Logos des valeurs » d\'un attribut pris dans une table : la première colonne Image par défaut, une autre, ou « Sans logo » ; sans colonne Image, la ligne le dit', async () => {
  const page = await banc.ouvrir({ largeur: 700, hauteur: 400 });
  try {
    const win = await reglages(page);
    const ligne = win.locator('.setup-value-logos');
    await win.locator('[data-card="col:Public"]').click();
    assert.equal(await ligne.count(), 0, 'des valeurs tapées : pas encore de logo');
    await win.locator('[data-card="col:Etab"]').click();
    assert.deepEqual(await ligne.locator('.setup-chip').allInnerTexts(), ['Logo', 'Photo', 'Sans logo']);
    assert.equal(await ligne.locator('.setup-chip[aria-pressed="true"]').innerText(), 'Logo');
    await ligne.locator('.setup-chip[data-value=""]').click();
    assert.equal(await ligne.locator('.setup-chip[aria-pressed="true"]').innerText(), 'Sans logo');
    await win.locator('[data-card="col:Salle"]').click();
    assert.deepEqual(await ligne.locator('.setup-chip').allInnerTexts(), ['Sans logo']);
    assert.match(await win.locator('.setup-value-logos-note').innerText(), /La table « Salles » n'a pas de colonne Image/);
    await win.locator('.pp-modal-primary').click();
    await page.waitForFunction(() => globalThis.appels.length === 1);
    assert.deepEqual(await page.evaluate(() => globalThis.appels[0].presentation), { logos: { Etab: '' } });
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('la fiche : une valeur qui a un logo le montre dans sa pastille, dans les choix en boutons et dans la liste avec recherche', async () => {
  const page = await banc.ouvrir({ largeur: 700, hauteur: 400 });
  try {
    await page.evaluate(async png => {
      const { eventCardContent } = await import('/app/bubble/event-card.js');
      const { I18n } = await import('/kit/js/i18n.js');
      const choix = [{ value: 1, label: 'Lycée Montaigne', on: true, logo: 7 }, { value: 2, label: 'Collège Cheverus', on: false }];
      const item = display => ({ type: 'tag', colId: display === 'list' ? 'EtabListe' : 'Etab', label: 'Établissement', multi: false, values: [1], choices: choix, display });
      const boite = Object.assign(document.createElement('div'), { id: 'essai', className: 'app-bubble app-event-card' });
      boite.style.cssText = 'position: fixed; left: 8px; top: 8px; z-index: 50; width: 400px; max-height: 380px; overflow: auto; background: var(--surface);';
      const tag = { disabled: false, reason: '', set: async () => {}, latest: () => null };
      boite.append(...eventCardContent({ t: (k, v) => I18n.t(k, v), language: 'fr', line: { id: 3, titre: 'Forum', debut: '2026-12-04T10:00', fin: '2026-12-04T11:00' },
        details: { agenda: 'Agenda', kind: '', rows: [], notes: null, items: [item('buttons'), item('list')] }, image: async id => (id === 7 ? png : null), tag, close: () => {} }));
      document.body.append(boite);
    }, PNG);
    const boutons = page.locator('#essai .app-bubble-tag[data-col="Etab"]');
    await boutons.locator('.app-panel-chip .app-value-logo').waitFor();
    await boutons.locator('.app-panel-value').click();
    // Le bouton qui ouvre se cache : le focus va au premier choix, il ne se perd pas (vu dans le vrai Grist : Échap ne fermait plus la fiche).
    assert.equal(await page.evaluate(() => document.activeElement?.classList.contains('app-tag')), true);
    await boutons.locator('.app-tag[data-tag="1"] .app-value-logo').waitFor();
    assert.equal(await boutons.locator('.app-tag[data-tag="2"] .app-value-logo').count(), 0, 'sans logo, rien devant le texte');
    const liste = page.locator('#essai .app-bubble-tag[data-col="EtabListe"]');
    await liste.locator('.app-panel-value').click();
    await liste.locator('.app-choice-option[data-choice="1"] .app-value-logo').waitFor();
    const [logo, texte] = [await liste.locator('.app-choice-option[data-choice="1"] .app-value-logo').boundingBox(), await liste.locator('.app-choice-option[data-choice="1"] .app-choice-text').boundingBox()];
    assert.ok(logo.width === 16 && logo.x < texte.x, JSON.stringify({ logo, texte }));
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('« Nouvel attribut » : la sorte Image est là ; à 700 × 400, en anglais comme en français, la grille tient sans défilement de côté', async () => {
  for (const langue of ['fr', 'en']) {
    const page = await banc.ouvrir({ largeur: 700, hauteur: 400, langue });
    try {
      const win = await reglages(page);
      await win.locator('[data-card="new"]').click();
      assert.equal(await win.locator('.attr-card[data-kind="image"]').innerText(), 'Image');
      assert.equal(await win.locator('.pp-modal-body').evaluate(b => b.scrollWidth - b.clientWidth) <= 1, true, langue);
      const cartes = await win.locator('.attr-card').evaluateAll(list => list.map(c => c.scrollWidth - c.clientWidth));
      assert.ok(cartes.every(d => d <= 1), `${langue} : ${cartes}`);
      assert.deepEqual(page.erreurs, []);
    } finally {
      await page.contexte.close();
    }
  }
});

// Recette du 04/12 (0.68.0) : sur un attribut à créer, « Sert de type » semblait actif mais ne cochait rien ; en fait il vidait le type d'avant.
test('« Sert de type » sur un attribut à créer : grisé avec sa raison (valeurs tapées ou prises dans une table) ; le type d\'avant reste', async () => {
  const page = await banc.ouvrir({ largeur: 1100, hauteur: 700 });
  try {
    const win = await reglages(page);
    await win.locator('[data-card="new"]').click();
    await win.locator('.attr-card[data-kind="one"]').click();
    const type = win.locator('.setup-type');
    assert.equal(await type.getAttribute('aria-disabled'), 'true');
    await type.click({ force: true });
    assert.equal(await win.locator('.setup-detail-reason').innerText(), 'Enregistrez d\'abord cet attribut : il pourra ensuite servir de type.');
    await win.locator('.setup-linked .setup-chip[data-value="table"]').click();
    await type.click({ force: true });
    assert.match(await win.locator('.setup-detail-reason').innerText(), /Des valeurs prises dans une table n'ont pas de couleur/);
    await win.locator('.pp-modal-primary').click();
    await page.waitForFunction(() => globalThis.appels.length === 1);
    assert.equal(await page.evaluate(() => globalThis.appels[0].mapping.color), 'Ville', 'le type d\'avant n\'est pas vidé');
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});
