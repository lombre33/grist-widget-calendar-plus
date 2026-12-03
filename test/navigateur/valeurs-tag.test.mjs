// Les valeurs d'un Tag dans « Nouvel attribut » (retour d'Antoine du 03/12 : « on dirait qu'un seul tag ») : une pastille par valeur, Entrée ou une virgule en pose une, la croix et
// Retour arrière en retirent ; le texte rendu reste la liste que lit la création de la colonne.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { demarrer } from './banc.mjs';

let banc;
before(async () => { banc = await demarrer(); });
after(async () => { await banc?.arreter(); });

test('les valeurs d\'un Tag : une pastille chacune ; Entrée, une virgule, un collage en ajoutent ; la croix et Retour arrière en retirent ; un doublon ne s\'ajoute pas', async () => {
  const page = await banc.ouvrir({ largeur: 1440, hauteur: 850 });
  try {
    await page.evaluate(async () => {
      const { createValuesEditor } = await import('/app/attribute-values.js');
      const { I18n } = await import('/kit/js/i18n.js');
      globalThis.texte = '';
      globalThis.entrees = 0;
      const editeur = createValuesEditor({ t: (k, v) => I18n.t(k, v), onChange: text => { globalThis.texte = text; }, onEnter: () => { globalThis.entrees += 1; } });
      editeur.set('Débutant, Confirmé');
      const boite = Object.assign(document.createElement('div'), { id: 'essai' });
      boite.style.cssText = 'position: fixed; left: 8px; top: 8px; z-index: 50; width: 320px;';
      boite.append(editeur.element);
      document.body.append(boite);
    });
    const champ = page.locator('#attr-values');
    const valeurs = () => page.locator('#essai .attr-value').evaluateAll(els => els.map(e => e.dataset.value));
    assert.deepEqual(await valeurs(), ['Débutant', 'Confirmé']);
    assert.equal(await champ.getAttribute('placeholder'), 'Ajouter une valeur');
    await champ.fill('Expert');
    await champ.press('Enter');
    assert.deepEqual(await valeurs(), ['Débutant', 'Confirmé', 'Expert']);
    await champ.pressSequentially('Maître, Débutant,');
    assert.deepEqual(await valeurs(), ['Débutant', 'Confirmé', 'Expert', 'Maître'], 'un doublon ne s\'ajoute pas');
    await page.locator('#essai .attr-value[data-value="Confirmé"] .attr-value-remove').click();
    await champ.press('Backspace');
    assert.deepEqual(await valeurs(), ['Débutant', 'Expert']);
    assert.equal(await page.evaluate(() => globalThis.texte), 'Débutant, Expert');
    await champ.press('Enter');
    assert.equal(await page.evaluate(() => globalThis.entrees), 1, 'Entrée sur un champ vide : créer la colonne');
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});
