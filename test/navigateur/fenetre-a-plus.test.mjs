// « Colonnes et attributs » sur la maquette A+ (choix d'Antoine du 04/12/2026), dans le navigateur, sur une source d'essai : la vraie fiche en aperçu, qu'on règle en cliquant
// ses parties ; les places (clic ou glisser) ; « Voir comme » et « Autre exemple » ; la colonne de gauche ; « Agrandir » ; la question avant de perdre un brouillon ; la fenêtre
// à 700 × 400 et plus étroite. Ce que Grist en fait est mesuré dans le labo (test/grist/).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { demarrer } from './banc.mjs';

let banc;
before(async () => { banc = await demarrer(); });
after(async () => { await banc?.arreter(); });

const colonne = (id, type, extra = {}) => ({ id, label: id, type, isFormula: false, choices: [], ...extra });
const COLONNES = [colonne('Titre', 'Text'), colonne('Debut', 'DateTime:UTC'), colonne('Theme', 'ChoiceList', { label: 'Thème', choices: [{ value: 'Soins' }, { value: 'Achats' }] }),
  colonne('Type', 'Choice', { choices: [{ value: 'Atelier' }, { value: 'Comité' }] }), colonne('Budget', 'Numeric'), colonne('Affiche', 'Attachments')];
const JOUR = Date.UTC(2026, 11, 4, 9) / 1000;
const LIGNES = [{ id: 1, Titre: 'Comité', Debut: JOUR, Theme: ['L', 'Soins'], Type: 'Comité', Budget: 4 }, { id: 2, Titre: 'Atelier vélo', Debut: JOUR, Type: 'Atelier' }];

// La fenêtre, ouverte sur une source d'essai ; `visibilite` : ce que l'agenda réserve déjà. Les appels à la source sont gardés dans globalThis.appels.
async function fenetre(page, { lignes = LIGNES, visibilite = {} } = {}) {
  await page.evaluate(async ([colonnes, lignes, visibilite]) => {
    const { createSetupWindow } = await import('/app/setup/setup-window.js');
    const { I18n } = await import('/kit/js/i18n.js');
    const { recognize } = await import('/app/grist/mapping.js');
    document.querySelectorAll('#app-setup-window').forEach(el => el.remove());
    globalThis.appels = [];
    const source = {
      state: { status: 'ready', model: { tables: { Notes: { columns: colonnes } } }, sectionTable: 'Notes', tableId: 'Notes', rows: lignes, presentation: {} },
      attributeOrder: () => ({ ids: ['Theme', 'Budget', 'Affiche'], saved: true }),
      visibility: () => visibilite,
      tableRows: async () => lignes,
      async saveSetup(brouillon) { globalThis.appels.push(['saveSetup', JSON.parse(JSON.stringify(brouillon))]); return { undo: async () => {}, redo: async () => {} }; },
      tables: () => ['Notes'],
      columnsOf: () => colonnes,
      propose: () => recognize(colonnes),
    };
    globalThis.fenetre = createSetupWindow({ I18n, source, onSaved: () => globalThis.appels.push(['onSaved']) });
    globalThis.fenetre.open();
  }, [COLONNES, lignes, visibilite]);
  const win = page.locator('#app-setup-window');
  await win.locator('.pp-modal-box').waitFor();
  return win;
}
const presse = (win, cle) => win.locator(`.setup-li[data-card="${cle}"]`).getAttribute('aria-pressed');

test('un clic sur une partie de la fiche ouvre son réglage et la cercle ; les places reçoivent l\'attribut choisi, ou disent pourquoi pas', async () => {
  const page = await banc.ouvrir({ largeur: 1240, hauteur: 760 });
  try {
    const win = await fenetre(page);
    const fiche = win.locator('.setup-preview .setup-fiche');
    await fiche.locator('.app-bubble-title', { hasText: 'Comité' }).waitFor();
    assert.equal(await win.locator('.setup-editor-title').innerText(), 'Choisissez un champ');
    await win.locator('.setup-zone[data-zone="subtitle"]').click();
    assert.equal(await win.locator('.setup-pv-reason').innerText(), 'Choisissez d\'abord un attribut dans la liste, puis cliquez sur sa place.');
    await fiche.locator('.app-panel-row[data-col="Budget"]').click();
    assert.equal(await presse(win, 'col:Budget'), 'true');
    assert.equal(await win.locator('.setup-editor-title').innerText(), 'Budget');
    assert.equal(await fiche.locator('.app-panel-row[data-col="Budget"]').getAttribute('class'), 'app-panel-row is-selected');
    await fiche.locator('.app-bubble-title').click();
    assert.equal(await presse(win, 'role:title'), 'true');
    assert.equal(await win.locator('.setup-editor-title').innerText(), 'Titre');
    await fiche.locator('.app-bubble-band').click();
    assert.equal(await presse(win, 'col:Type'), 'true', 'le bandeau : le type');
    await win.locator('.setup-li[data-card="col:Theme"]').click();
    await win.locator('.setup-zone[data-zone="logo"]').click();
    assert.equal(await win.locator('.setup-pv-reason').innerText(), 'Thème : Seule une Image peut servir de logo.');
    await win.locator('.setup-zone[data-zone="subtitle"]').click();
    assert.equal(await fiche.locator('.app-bubble-subtitle').innerText(), 'Soins');
    assert.equal(await win.locator('.setup-li[data-card="col:Theme"]').getAttribute('data-place'), 'subtitle');
    assert.equal(await win.locator('.setup-pv-reason').innerText(), '« Thème » se placera ici : Sous-titre.');
    assert.equal(await win.locator('.app-win-note').innerText(), 'À l\'enregistrement : « Thème » en sous-titre.');
    assert.equal(await fiche.locator('.app-bubble-tools').isVisible(), false, 'la croix de la fiche ne se montre pas dans l\'aperçu');
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('glisser : une ligne de la liste sur une place de la fiche, une ligne de l\'encadré sur une autre ; Enregistrer porte l\'ordre et la place', async () => {
  const page = await banc.ouvrir({ largeur: 1240, hauteur: 760 });
  try {
    const win = await fenetre(page);
    const fiche = win.locator('.setup-preview .setup-fiche');
    await fiche.locator('.app-panel-row[data-col="Budget"]').waitFor();
    await win.locator('.setup-li[data-card="col:Affiche"]').dragTo(win.locator('.setup-zone[data-zone="logo"]'));
    assert.equal(await win.locator('.setup-li[data-card="col:Affiche"]').getAttribute('data-place'), 'logo');
    await win.locator('.setup-li[data-card="col:Budget"]').dragTo(win.locator('.setup-zone[data-zone="header"]'));
    assert.equal(await win.locator('.setup-li[data-card="col:Budget"]').getAttribute('data-place'), 'header');
    assert.match(await fiche.locator('.app-bubble-band-text').innerText(), /4/, 'le budget va au bandeau');
    await win.locator('.setup-li[data-card="col:Budget"]').dragTo(win.locator('.setup-zone[data-zone="panel"]'));
    await fiche.locator('.app-panel-row[data-col="Budget"]').dragTo(fiche.locator('.app-panel-row[data-col="Theme"]'));
    assert.deepEqual(await fiche.locator('.app-panel-row').evaluateAll(rows => rows.map(row => row.dataset.col)), ['Budget', 'Theme']);
    assert.deepEqual(await win.locator('.setup-grid .setup-card-name').allInnerTexts(), ['Type', 'Budget', 'Thème', 'Affiche']);
    await win.locator('.pp-modal-primary').click();
    await win.locator('.pp-modal-box').waitFor({ state: 'hidden' });
    const [[nom, brouillon]] = await page.evaluate(() => globalThis.appels);
    assert.equal(nom, 'saveSetup');
    assert.deepEqual(brouillon.attributes, ['Type', 'Budget', 'Theme', 'Affiche']);
    assert.equal(brouillon.presentation.logo, 'Affiche');
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('« Voir comme » cache ce qui est réservé ; « Autre exemple » passe à l\'événement suivant, grisé quand il n\'y en a qu\'un ; la colonne de gauche montre les filtres', async () => {
  const page = await banc.ouvrir({ largeur: 1240, hauteur: 760 });
  try {
    let win = await fenetre(page, { visibilite: { Budget: 'admins', Theme: 'admins' } });
    const fiche = () => win.locator('.setup-preview .setup-fiche');
    await fiche().locator('.app-panel-row[data-col="Budget"]').waitFor();
    assert.equal(await win.locator('.setup-li[data-card="col:Budget"] .setup-mark-hidden').count(), 1, 'la liste marque ce qui est réservé');
    await win.locator('.setup-preview .app-seg-item[data-seg="visitor"]').click();
    assert.equal(await fiche().locator('.app-panel-row[data-col="Budget"]').count(), 0);
    assert.match(await win.locator('.setup-pv-note').innerText(), /^Un visiteur ne voit pas .* 2 attributs cachés ici\.$/);
    await win.locator('.setup-next').click();
    assert.equal(await fiche().locator('.app-bubble-title').innerText(), 'Atelier vélo');
    await win.locator('.setup-next').click();
    assert.equal(await fiche().locator('.app-bubble-title').innerText(), 'Comité', 'on revient au premier');
    await win.locator('.setup-preview .app-seg-item[data-seg="filters"]').click();
    assert.equal(await win.locator('.setup-filter-rubric[data-col="Theme"]').count(), 0, 'un visiteur ne voit pas la rubrique réservée à l\'administration');
    assert.equal(await win.locator('.setup-filter-rubric[data-col="Type"]').count(), 1);
    assert.equal(await win.locator('.setup-next').getAttribute('aria-disabled'), 'true', 'grisé : la colonne de gauche ne dépend pas de l\'événement');
    await win.locator('.setup-next').click({ force: true });
    assert.equal(await win.locator('.setup-pv-reason').innerText(), 'La colonne de gauche ne dépend pas de l\'événement montré.');
    await win.locator('.setup-preview .app-seg-item[data-seg="admin"]').click();
    const rubrique = win.locator('.setup-filter-rubric[data-col="Theme"]');
    assert.deepEqual(await rubrique.locator('.side-label').allInnerTexts(), ['Soins', 'Achats', 'Sans valeur'], 'les valeurs de la colonne, comme la colonne de gauche les montre');
    await rubrique.click();
    assert.equal(await presse(win, 'col:Theme'), 'true');
    await win.locator('.pp-modal-actions button:not(.pp-modal-primary)').click();
    win = await fenetre(page, { lignes: LIGNES.slice(0, 1) });
    assert.equal(await win.locator('.setup-next').getAttribute('aria-disabled'), 'true');
    await win.locator('.setup-next').click({ force: true });
    assert.equal(await win.locator('.setup-pv-reason').innerText(), 'La table n\'a pas d\'autre événement à montrer.', 'grisé, jamais masqué : le clic dit pourquoi');
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('« Agrandir » : la fiche à sa vraie taille par-dessus ; Échap la ferme d\'abord ; un clic sur une partie la ferme et ouvre le réglage', async () => {
  const page = await banc.ouvrir({ largeur: 1240, hauteur: 760 });
  try {
    const win = await fenetre(page);
    await win.locator('.setup-grow').click();
    const grand = win.locator('.setup-big');
    await grand.locator('.setup-fiche .app-bubble-title', { hasText: 'Comité' }).waitFor();
    assert.equal(await page.evaluate(() => document.activeElement?.classList.contains('setup-big-close')), true, 'le focus va à « Fermer l\'aperçu »');
    await page.keyboard.press('Escape');
    assert.equal(await grand.count(), 0);
    assert.equal(await win.locator('.pp-modal-box').isVisible(), true, 'la fenêtre reste ouverte');
    await win.locator('.setup-grow').click();
    await grand.locator('.app-panel-row[data-col="Theme"]').click();
    assert.equal(await grand.count(), 0);
    assert.equal(await presse(win, 'col:Theme'), 'true');
    await page.keyboard.press('Escape');
    await win.locator('.pp-modal-box').waitFor({ state: 'hidden' });
    assert.deepEqual(await page.evaluate(() => globalThis.appels), [], 'rien n\'avait changé : elle se ferme sans question, sans rien écrire');
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('fermer avec des changements demande d\'abord : Revenir, Fermer sans enregistrer, ou Enregistrer ; par Échap, la croix ou Annuler', async () => {
  const page = await banc.ouvrir({ largeur: 1240, hauteur: 760 });
  try {
    let win = await fenetre(page);
    const question = win.locator('.app-win-ask');
    await win.locator('.setup-li[data-card="col:Budget"]').click();
    await win.locator('#setup-name').fill('Montant');
    await win.locator('#setup-name').press('Tab');
    await page.keyboard.press('Escape');
    assert.equal(await question.locator('.app-win-ask-text').innerText(), 'Fermer sans enregistrer vos changements ?');
    assert.equal(await win.locator('.pp-modal-primary:visible').count(), 1, 'un seul bouton principal visible à la fois');
    assert.equal(await win.locator('.pp-modal-actions:not(.app-win-ask)').isVisible(), false, 'la question prend la place des boutons');
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.ask), 'back');
    await question.locator('[data-ask="back"]').click();
    assert.equal(await question.count(), 0);
    assert.equal(await win.locator('#setup-name').inputValue(), 'Montant', 'le brouillon est là');
    await win.locator('.app-win-x').click();
    await question.locator('[data-ask="discard"]').click();
    await win.locator('.pp-modal-box').waitFor({ state: 'hidden' });
    assert.deepEqual(await page.evaluate(() => globalThis.appels), []);
    win = await fenetre(page);
    await win.locator('.setup-li[data-card="col:Budget"]').click();
    await win.locator('#setup-name').fill('Montant');
    await win.locator('#setup-name').press('Tab');
    await win.locator('.pp-modal-actions button:not(.pp-modal-primary)').click();
    await question.locator('[data-ask="save"]').click();
    await win.locator('.pp-modal-box').waitFor({ state: 'hidden' });
    const [[nom, brouillon]] = await page.evaluate(() => globalThis.appels);
    assert.deepEqual([nom, brouillon.edits], ['saveSetup', { Budget: { label: 'Montant' } }]);
    assert.equal(await win.locator('.app-win-x').getAttribute('aria-label'), 'Fermer (Échap)');
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('à 700 × 400, « Aperçu » montre la fiche par-dessus ; plus étroit, la liste puis le réglage, et « Tous les champs » pour revenir ; jamais de défilement de côté', async () => {
  for (const [largeur, langue] of [[700, 'fr'], [540, 'fr'], [540, 'en']]) {
    const page = await banc.ouvrir({ largeur, hauteur: 400, langue });
    try {
      if (langue === 'en') await page.evaluate(async () => { const { I18n } = await import('/kit/js/i18n.js'); I18n.setLanguage?.('en'); });
      const win = await fenetre(page);
      assert.equal(await win.locator('.setup-a > .setup-preview').isVisible(), false, `${largeur} : l'aperçu est sous « Aperçu »`);
      assert.equal(await win.locator('.app-win-sub').isVisible(), false, 'à 400 px de haut, la phrase d\'en-tête se tait');
      const listeVue = () => win.locator('.setup-list').isVisible();
      const reglageVu = () => win.locator('.setup-editor').isVisible();
      assert.equal(await listeVue(), true);
      assert.equal(await reglageVu(), largeur >= 560, `${largeur} : le réglage à côté de la liste`);
      await win.locator('.setup-li[data-card="col:Theme"]').click();
      assert.equal(await reglageVu(), true);
      assert.equal(await listeVue(), largeur >= 560);
      if (largeur < 560) {
        await win.locator('.setup-back').click();
        assert.equal(await listeVue(), true);
        assert.equal(await reglageVu(), false);
      }
      for (const zone of ['.pp-modal-box', '.setup-list', '.setup-editor', '.pp-modal-actions']) {
        if (await win.locator(zone).isVisible()) assert.equal(await win.locator(zone).evaluate(el => el.scrollWidth <= el.clientWidth + 1), true, `${largeur} ${langue} ${zone}`);
      }
      await win.locator('.setup-pv-open').click();
      await win.locator('.setup-big .setup-fiche .app-bubble-title').waitFor();
      await win.locator('.app-win-x').click();
      assert.equal(await win.locator('.setup-big').count(), 0, 'la croix ferme d\'abord l\'aperçu');
      assert.equal(await win.locator('.pp-modal-box').isVisible(), true);
      assert.deepEqual(page.erreurs, []);
    } finally {
      await page.contexte.close();
    }
  }
});

test('la barre de GFS recouvre un bord : la grande fenêtre ne passe pas dessous et garde ses trois zones lisibles', async () => {
  const page = await banc.ouvrir({ largeur: 700, hauteur: 400 });
  try {
    const win = await fenetre(page);
    const garde = bar => page.evaluate(async bar => { const { keepClear } = await import('/app/chrome.js'); keepClear(document.getElementById('app'), bar); }, bar);
    for (const [bord, ok] of [['gauche', b => b.x >= 40], ['haut', b => b.y >= 40], ['droite', b => b.x + b.width <= 700 - 48], ['bas', b => b.y + b.height <= 400 - 40]]) {
      await garde({ bord, epaisseur: bord === 'droite' ? 48 : 40, zone: { x: 0, y: 0, largeur: 40, hauteur: 40 } });
      const boite = await win.locator('.pp-modal-box').boundingBox();
      assert.ok(ok(boite), `la fenêtre passe sous la barre du bord « ${bord} » (${JSON.stringify(boite)})`);
      assert.ok(boite.x >= 0 && boite.y >= 0 && boite.x + boite.width <= 700 && boite.y + boite.height <= 400, `reste dans le cadre au bord « ${bord} »`);
    }
    await garde(null);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});
