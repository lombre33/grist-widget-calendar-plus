// Le cadre commun des fenêtres (app/ui/frame.js, refonte du 04/12/2026) : chaque fenêtre a sa croix (qui ferme comme Échap), une phrase sous le titre (tue à 400 px de haut, où la
// place manque), la règle d'écriture dans le pied ; une fenêtre qui tient une saisie demande avant de la perdre. Les fenêtres sont montées seules, sur des données d'essai.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { demarrer } from './banc.mjs';

let banc;
before(async () => { banc = await demarrer(); });
after(async () => { await banc?.arreter(); });

// Chaque fenêtre : son identifiant, comment la monter (dans la page), la règle écrite dans son pied (ou null : le pied garde ses boutons seuls).
const FENETRES = {
  raccourcis: { id: 'app-keys-window', pied: 'Lecture seule.', monter: async () => { const { createKeysWindow } = await import('/app/bar/keys-window.js'); const { I18n } = await import('/kit/js/i18n.js'); createKeysWindow({ I18n }).open(); } },
  liens: { id: 'app-feeds-window', pied: 'Chaque ajout ou retrait est écrit tout de suite.', monter: async () => { const { createFeedsWindow } = await import('/app/feeds/feeds-window.js'); const { I18n } = await import('/kit/js/i18n.js');
    globalThis.fenetre = createFeedsWindow({ I18n, list: () => [], results: () => [], onAdd: async () => { globalThis.ajoutes = (globalThis.ajoutes ?? 0) + 1; }, onRemove: async () => {} }); globalThis.fenetre.open(); } },
  corbeille: { id: 'app-trash-window', pied: null, monter: async () => { const { createTrashWindow } = await import('/app/trash/trash-window.js'); const { I18n } = await import('/kit/js/i18n.js');
    const ligne = (id, titre) => ({ id, titre, debut: '2026-12-02T09:00', fin: '2026-12-02T10:00', avecHeure: true });
    createTrashWindow({ I18n, info: () => ({ table: 'Notes', column: 'Corbeille', known: true, items: [{ id: 1, line: ligne(1, 'Réunion'), deletedAt: 1796000000, by: null, agenda: null, problem: null }], agenda: null, byAgenda: false, zone: 'Europe/Paris' }), onRestore: async () => {}, onPurge: async () => {} }).open(); } },
  agenda: { id: 'app-agenda-window', pied: 'Rien n\'est écrit avant « Créer l\'agenda ».', monter: async () => { const { createAgendaWindow } = await import('/app/agenda-window.js'); const { I18n } = await import('/kit/js/i18n.js');
    globalThis.reponse = 'attente'; globalThis.creations = 0;
    createAgendaWindow({ I18n, context: () => ({ tables: {}, problem: null }), onCreate: async () => { globalThis.creations += 1; }, refusal: () => 'refusal.other' }).open().then(valeur => { globalThis.reponse = valeur; }); } },
  moderation: { id: 'app-moderation-window', pied: 'Chaque décision est écrite tout de suite, et « Annuler » la défait.', monter: async () => { const { createModerationWindow } = await import('/app/moderation/moderation-window.js'); const { I18n } = await import('/kit/js/i18n.js');
    createModerationWindow({ I18n, info: () => ({ name: 'PUI', column: 'Statut', published: 'Publié', validated: 'Validé', refused: 'Refusé', items: [], circuit: { steps: 1, establishment: null, candidates: [], busy: false } }), onDecide: async () => {}, onView: () => {} }).open(); } },
  export: { id: 'app-export-window', pied: 'Les événements ne sont pas modifiés.', monter: async () => { const { createExportWindow } = await import('/app/export/export-window.js'); const { I18n } = await import('/kit/js/i18n.js');
    const ligne = (id, titre) => ({ id, titre, debut: '2026-12-02T09:00', fin: '2026-12-02T10:00', avecHeure: true });
    createExportWindow({ I18n, lines: () => [ligne(1, 'x')], shown: () => ({ jourCourant: '2026-12-04', debut: '2026-12-01', fin: '2026-12-31', firstDay: 1 }), today: () => '2026-12-04', ics: { problem: () => null, run: async () => ({ count: 1 }) } }).open(); } },
  administrateurs: { id: 'app-admins-window', pied: null, monter: async () => { const { createAdminsWindow } = await import('/app/rights/admins-window.js'); const { I18n } = await import('/kit/js/i18n.js');
    createAdminsWindow({ I18n, load: async () => ({ readable: true, posed: false, clash: false, attributes: true, sources: [], groups: [], source: null }), name: () => 'PUI', onPose: async () => {}, onRemove: async () => {}, onToggle: async () => {} }).open(); } },
  affichage: { id: 'app-ui-window', pied: 'Chaque case s\'applique tout de suite.', monter: async () => { const { createUiWindow } = await import('/app/ui/window.js'); const { I18n } = await import('/kit/js/i18n.js');
    const profile = { page: () => [], mine: () => [], hidden: () => new Set(), setMine: () => {}, onChange: () => {} };
    createUiWindow({ I18n, profile, page: { problem: () => null, set: async () => {}, refusal: () => 'refusal.other' } }).open(); } },
};

async function monter(page, nom) {
  const { id, monter } = FENETRES[nom];
  await page.evaluate(([id]) => document.getElementById(id)?.remove(), [id]);
  await page.evaluate(monter);
  const win = page.locator(`#${id}`);
  await win.locator('.pp-modal-box').waitFor();
  return win;
}

test('chaque fenêtre : une croix qui ferme, un titre, une phrase (à 1100 × 700), la règle d\'écriture dans le pied ; Échap ferme comme la croix', async () => {
  const page = await banc.ouvrir({ largeur: 1100, hauteur: 700 });
  try {
    for (const [nom, { pied }] of Object.entries(FENETRES)) {
      let win = await monter(page, nom);
      assert.equal(await win.locator('.app-win-x').getAttribute('aria-label'), nom === 'agenda' ? 'Annuler' : 'Fermer', `${nom} : la croix a un nom`);
      assert.ok((await win.locator('.pp-modal-header h2').innerText()).length > 2, `${nom} : un titre`);
      assert.equal(await win.locator('.app-win-sub').isVisible(), true, `${nom} : la phrase se lit`);
      if (pied) assert.equal(await win.locator('.app-win-note').innerText(), pied, nom);
      else assert.equal(await win.locator('.app-win-note').isVisible(), false, `${nom} : son bouton à gauche garde la place, pas de règle écrite au pied`);
      assert.equal(await win.locator('.pp-modal-header .app-win-x').count(), 1);
      await win.locator('.app-win-x').click();
      await win.locator('.pp-modal-box').waitFor({ state: 'hidden' });
      win = await monter(page, nom);
      await page.keyboard.press('Escape');
      await win.locator('.pp-modal-box').waitFor({ state: 'hidden' });
    }
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('à 700 × 400, la phrase sous le titre se tait (la place manque) et rien ne déborde de côté', async () => {
  const page = await banc.ouvrir({ largeur: 700, hauteur: 400 });
  try {
    for (const nom of Object.keys(FENETRES)) {
      const win = await monter(page, nom);
      assert.equal(await win.locator('.app-win-sub').isVisible(), false, nom);
      assert.equal(await win.locator('.pp-modal-box').evaluate(box => box.scrollWidth <= box.clientWidth + 1), true, `${nom} : pas de défilement de côté`);
      const [boite, pied] = [await win.locator('.pp-modal-box').boundingBox(), await win.locator('.pp-modal-actions').first().boundingBox()];
      assert.ok(boite.y >= 0 && boite.y + boite.height <= 400, `${nom} : tient dans 400 px`);
      assert.ok(pied.y + pied.height <= boite.y + boite.height + 1, `${nom} : le pied reste dans la fenêtre`);
      await win.locator('.app-win-x').click();
    }
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('« Agendas en lien » : un lien tapé et pas ajouté demande avant de fermer ; Revenir garde la saisie, Fermer sans ajouter la perd, Ajouter l\'écrit', async () => {
  const page = await banc.ouvrir({ largeur: 1100, hauteur: 700 });
  try {
    let win = await monter(page, 'liens');
    await win.locator('.app-win-x').click();
    await win.locator('.pp-modal-box').waitFor({ state: 'hidden' });
    win = await monter(page, 'liens');
    await win.locator('#feeds-url').fill('https://exemple.fr/a.ics');
    await page.keyboard.press('Escape');
    assert.equal(await win.locator('.app-win-ask-text').innerText(), 'Fermer sans ajouter ce lien ?');
    assert.equal(await win.locator('.pp-modal-primary:visible').innerText(), 'Ajouter');
    await win.locator('[data-ask="back"]').click();
    assert.equal(await win.locator('#feeds-url').inputValue(), 'https://exemple.fr/a.ics');
    await win.locator('.pp-modal-actions button:not(.pp-modal-primary)').click();
    await win.locator('[data-ask="discard"]').click();
    await win.locator('.pp-modal-box').waitFor({ state: 'hidden' });
    assert.equal(await page.evaluate(() => globalThis.ajoutes ?? 0), 0);
    win = await monter(page, 'liens');
    await win.locator('#feeds-url').fill('https://exemple.fr/b.ics');
    await win.locator('.app-win-x').click();
    await win.locator('[data-ask="save"]').click();
    await page.waitForFunction(() => globalThis.ajoutes === 1);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('« Nouvel agenda » : fermer rend « faux » à qui attendait ; un nom tapé demande avant de fermer ; « Créer l\'agenda » depuis la question crée', async () => {
  const page = await banc.ouvrir({ largeur: 1100, hauteur: 700 });
  try {
    let win = await monter(page, 'agenda');
    await win.locator('.pp-modal-actions button:not(.pp-modal-primary)').click();
    await win.locator('.pp-modal-box').waitFor({ state: 'hidden' });
    await page.waitForFunction(() => globalThis.reponse === false);
    win = await monter(page, 'agenda');
    await win.locator('#agenda-name').fill('Mon équipe');
    await page.keyboard.press('Escape');
    assert.equal(await win.locator('.app-win-ask-text').innerText(), 'Fermer sans créer l\'agenda ?');
    await win.locator('[data-ask="back"]').click();
    assert.equal(await win.locator('#agenda-name').inputValue(), 'Mon équipe');
    await win.locator('.app-win-x').click();
    await win.locator('[data-ask="discard"]').click();
    await win.locator('.pp-modal-box').waitFor({ state: 'hidden' });
    await page.waitForFunction(() => globalThis.reponse === false);
    assert.equal(await page.evaluate(() => globalThis.creations), 0);
    win = await monter(page, 'agenda');
    await win.locator('#agenda-name').fill('Mon équipe');
    await win.locator('.app-win-x').click();
    await win.locator('[data-ask="save"]').click();
    await page.waitForFunction(() => globalThis.creations === 1 && globalThis.reponse === true);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

// La barre de GFS recouvre un bord du cadre (contrat 5.2, point 7 : rien de l'app ne passe dessous). Les fenêtres sont posées sur <body> par le kit (`.pp-modal`, fixe, plein cadre) :
// la gouttière que `keepClear` règle doit donc aussi leur parvenir, et la fenêtre se centre dans ce qui reste.
const BORDS = [
  { bord: 'gauche', epaisseur: 40, vue: ({ x }, { largeur }) => x >= 40 && x <= largeur },
  { bord: 'haut', epaisseur: 40, vue: ({ y }) => y >= 40 },
  { bord: 'droite', epaisseur: 48, vue: ({ x, width }, { largeur }) => x + width <= largeur - 48 },
  { bord: 'bas', epaisseur: 40, vue: ({ y, height }, { hauteur }) => y + height <= hauteur - 40 },
];
const garde = (page, bar) => page.evaluate(async bar => { const { keepClear } = await import('/app/chrome.js'); keepClear(document.getElementById('app'), bar); }, bar);

test('la barre de GFS : aucune fenêtre ne passe dessous, aux quatre bords, et elle revient pleine sans barre', async () => {
  const page = await banc.ouvrir({ largeur: 700, hauteur: 400 });
  try {
    const cadre = { largeur: 700, hauteur: 400 };
    for (const nom of Object.keys(FENETRES)) {
      const win = await monter(page, nom);
      const libre = await win.locator('.pp-modal-box').boundingBox();
      for (const { bord, epaisseur, vue } of BORDS) {
        await garde(page, { bord, epaisseur, zone: { x: 0, y: 0, largeur: epaisseur, hauteur: epaisseur } });
        const boite = await win.locator('.pp-modal-box').boundingBox();
        assert.ok(vue(boite, cadre), `${nom} : la fenêtre passe sous la barre du bord « ${bord} » (${JSON.stringify(boite)})`);
        assert.ok(boite.x >= 0 && boite.y >= 0 && boite.x + boite.width <= 700 && boite.y + boite.height <= 400, `${nom} : reste dans le cadre au bord « ${bord} »`);
      }
      await garde(page, null);
      const apres = await win.locator('.pp-modal-box').boundingBox();
      assert.deepEqual([Math.round(apres.x), Math.round(apres.y), Math.round(apres.width), Math.round(apres.height)], [Math.round(libre.x), Math.round(libre.y), Math.round(libre.width), Math.round(libre.height)], `${nom} : sans barre, la fenêtre reprend sa place`);
      await win.locator('.app-win-x').click();
    }
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

// Les fenêtres qui ont une explication à elles ; les autres n'ont que leur phrase d'en-tête, redite derrière le « ? » là où elle se tait.
const EXPLIQUEES = ['raccourcis', 'liens', 'corbeille', 'moderation', 'export', 'administrateurs', 'affichage'];

test('à 700 × 400, chaque fenêtre s\'ouvre sans son explication : un « ? » la déplie et la replie, avec la phrase que l\'en-tête tait ; le pied fait 46 px (audit du 23/12)', async () => {
  const page = await banc.ouvrir({ largeur: 700, hauteur: 400 });
  try {
    for (const nom of Object.keys(FENETRES)) {
      const win = await monter(page, nom);
      const [aide, bouton] = [win.locator('.app-win-help'), win.locator('.app-win-q')];
      assert.equal(await aide.isVisible(), false, `${nom} : l'explication attend`);
      assert.equal(await bouton.getAttribute('aria-label'), 'À quoi sert cette fenêtre', nom);
      const taille = await bouton.boundingBox();
      assert.ok(taille.width >= 24 && taille.height >= 24, `${nom} : le « ? » se touche (${JSON.stringify(taille)})`);
      const pied = await win.locator('.pp-modal-actions').first().boundingBox();
      assert.ok(pied.height <= 47, `${nom} : le pied fait ${pied.height} px`);
      await bouton.click();
      assert.equal(await bouton.getAttribute('aria-expanded'), 'true', nom);
      assert.equal(await aide.locator('.app-win-help-sub').innerText(), await win.locator('.app-win-sub').textContent(), `${nom} : la phrase de l'en-tête`);
      assert.equal(await aide.locator('.app-win-help-text').isVisible(), EXPLIQUEES.includes(nom), `${nom} : son explication`);
      const boite = await win.locator('.pp-modal-box').boundingBox();
      assert.ok(boite.y >= 0 && boite.y + boite.height <= 400, `${nom} : tient dans 400 px, explication dépliée`);
      await bouton.click();
      assert.equal(await aide.isVisible(), false, nom);
      await bouton.click();
      await win.locator('.app-win-x').click();
      await win.locator('.pp-modal-box').waitFor({ state: 'hidden' });
      await page.evaluate(id => document.getElementById(id)?.remove(), FENETRES[nom].id);
    }
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('à 1100 × 700, le « ? » n\'est là que pour une fenêtre qui a une explication à elle', async () => {
  const page = await banc.ouvrir({ largeur: 1100, hauteur: 700 });
  try {
    for (const nom of Object.keys(FENETRES)) {
      const win = await monter(page, nom);
      assert.equal(await win.locator('.app-win-q').isVisible(), EXPLIQUEES.includes(nom), nom);
      await win.locator('.app-win-x').click();
    }
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});
