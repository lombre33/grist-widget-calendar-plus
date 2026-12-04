// « Temps passé » : « Mesurer par » (retour d'Antoine du 04/12/2026 : « il faut pouvoir définir sur quel(s) attribut se fait la mesure. On laisse libre choix »). Les pastilles
// des mesures, un tableau par attribut choisi, la dernière pastille gardée avec sa raison ; tient dans le panneau de 700 × 400, en français et en anglais.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { demarrer } from './banc.mjs';

let banc;
before(async () => { banc = await demarrer(); });
after(async () => { await banc?.arreter(); });

// La fenêtre seule, sur trois événements de la semaine du 30 novembre 2026 : le type, la Ville, le Public (Choix multiple).
async function fenetre(page, langue = 'fr') {
  await page.evaluate(async langue => {
    const { createRecapWindow } = await import('/app/recap/recap-window.js');
    const { I18n } = await import('/kit/js/i18n.js');
    if (langue === 'en') I18n.setLanguage?.('en');
    document.getElementById('app-recap-window')?.remove(); // celle de l'app : la fenêtre de l'essai la remplace
    const valeurs = { 1: { Ville: ['Bordeaux'], Public: ['Élèves', 'Parents'] }, 2: { Ville: ['Pessac'], Public: ['Parents'] }, 3: { Ville: [], Public: [] } };
    const lignes = [
      { id: 1, debut: '2026-12-01T09:00', fin: '2026-12-01T11:00', avecHeure: true, categorie: 'Réunion' },
      { id: 2, debut: '2026-12-02T14:00', fin: '2026-12-02T15:00', avecHeure: true, categorie: 'Atelier' },
      { id: 3, debut: '2026-12-03T10:00', fin: '2026-12-03T10:30', avecHeure: true, categorie: 'Réunion' },
    ];
    const par = id => line => valeurs[line.id][id].map(key => ({ key, couleur: null }));
    const mesures = [{ id: 'type', label: 'Type', keysOf: line => [{ key: line.categorie, couleur: null }] }, { id: 'Ville', label: 'Ville', keysOf: par('Ville') }, { id: 'Public', label: 'Public', keysOf: par('Public') }];
    globalThis.recap = createRecapWindow({ I18n, lines: () => lignes, today: () => '2026-12-03', measures: () => mesures });
    globalThis.recap.open();
  }, langue);
  const boite = page.locator('#app-recap-window .pp-modal-box');
  await boite.waitFor();
  return boite;
}
const lignesDe = (boite, mesure) => boite.locator(`.recap-section[data-measure="${mesure}"] tbody th`).allInnerTexts();
const totalDe = (boite, mesure) => boite.locator(`.recap-section[data-measure="${mesure}"] tfoot .recap-total`).innerText();

test('« Mesurer par » : le type d\'abord ; une pastille ajoute un tableau, un Choix multiple compte pour chaque valeur ; la dernière ne se retire pas, sa raison est dite', async () => {
  const page = await banc.ouvrir({ largeur: 700, hauteur: 400 });
  try {
    const boite = await fenetre(page);
    const pastilles = boite.locator('.recap-measure');
    assert.deepEqual(await pastilles.allInnerTexts(), ['Type', 'Ville', 'Public']);
    assert.deepEqual(await boite.locator('.recap-measure[aria-pressed="true"]').allInnerTexts(), ['Type']);
    assert.deepEqual(await lignesDe(boite, 'type'), ['Réunion', 'Atelier']);
    assert.equal(await boite.locator('.recap-section h3').count(), 0, 'un seul tableau : pas de titre');
    // Recette du 04/12 : « nullnull » s'écrivait sous le tableau (replaceChildren écrit null en texte).
    assert.equal(await boite.locator('.pp-modal-body').evaluate(b => [...b.childNodes].some(n => n.nodeType === 3 && /null/.test(n.textContent))), false);
    assert.doesNotMatch(await boite.innerText(), /null/);
    await boite.locator('.recap-measure[data-measure="Public"]').click();
    assert.equal(await boite.locator('.recap-section').count(), 2);
    assert.deepEqual(await boite.locator('.recap-section h3').allTextContents(), ['Type', 'Public']);
    assert.deepEqual(await lignesDe(boite, 'Public'), ['Parents', 'Élèves', 'Sans valeur']);
    assert.equal(await totalDe(boite, 'Public'), '3 h 30', 'le total compte les heures une seule fois');
    assert.match(await boite.innerText(), /compte pour chacune/);
    await boite.locator('.recap-measure[data-measure="type"]').click();
    assert.deepEqual(await boite.locator('.recap-section').evaluateAll(s => s.map(x => x.dataset.measure)), ['Public']);
    await boite.locator('.recap-measure[data-measure="Public"]').click();
    assert.deepEqual(await boite.locator('.recap-measure[aria-pressed="true"]').allInnerTexts(), ['Public'], 'la dernière reste');
    assert.equal(await boite.locator('.recap-measure-why').innerText(), 'Gardez au moins un attribut à mesurer.');
    // L'ordre des tableaux suit celui des pastilles ; le choix tient quand on change de période.
    await boite.locator('.recap-measure[data-measure="Ville"]').click();
    await boite.locator('.recap-measure[data-measure="type"]').click();
    assert.deepEqual(await boite.locator('.recap-section').evaluateAll(s => s.map(x => x.dataset.measure)), ['type', 'Ville', 'Public']);
    await boite.locator('[data-scope="mois"]').click();
    assert.equal(await boite.locator('.recap-section').count(), 3);
    assert.equal(await boite.locator('.recap-measure-why').isVisible(), false);
    // Dans le panneau de 700 × 400 : rien ne déborde en largeur.
    assert.equal(await boite.evaluate(b => b.scrollWidth <= b.clientWidth + 1), true);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('« Mesurer par » en anglais', async () => {
  const page = await banc.ouvrir({ largeur: 700, hauteur: 400, langue: 'en' });
  try {
    const boite = await fenetre(page, 'en');
    assert.equal(await boite.locator('.recap-measures-label').innerText(), 'Measure by');
    await boite.locator('.recap-measure[data-measure="type"]').click();
    assert.equal(await boite.locator('.recap-measure-why').innerText(), 'Keep at least one attribute to measure.');
    await boite.locator('.recap-measure[data-measure="Ville"]').click();
    assert.deepEqual(await lignesDe(boite, 'Ville'), ['Bordeaux', 'Pessac', 'No value']);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});
