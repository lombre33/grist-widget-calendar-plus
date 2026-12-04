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
    assert.deepEqual(await boite.locator('.recap-section h3').allTextContents(), ['Répartition par Type']);
    // Recette du 04/12 : « nullnull » s'écrivait sous le tableau (replaceChildren écrit null en texte).
    assert.equal(await boite.locator('.pp-modal-body').evaluate(b => [...b.childNodes].some(n => n.nodeType === 3 && /null/.test(n.textContent))), false);
    assert.doesNotMatch(await boite.innerText(), /null/);
    await boite.locator('.recap-measure[data-measure="Public"]').click();
    assert.equal(await boite.locator('.recap-section').count(), 2);
    assert.deepEqual(await boite.locator('.recap-section h3').allTextContents(), ['Répartition par Type', 'Répartition par Public']);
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

test('à la manière de Google Agenda : les totaux d\'abord (comparés à la période d\'avant), la répartition en barres, puis le détail ; « Aujourd\'hui » grisé quand on y est ; la croix ferme', async () => {
  const page = await banc.ouvrir({ largeur: 700, hauteur: 400 });
  try {
    const boite = await fenetre(page);
    const ordre = await boite.locator('.pp-modal-body').evaluate(corps => [...corps.children].map(el => el.className.split(' ')[0]));
    assert.deepEqual(ordre, ['recap-nav', 'recap-measures', 'attr-note', 'recap-cards', 'recap-section'], 'les totaux avant la répartition et le détail');
    assert.deepEqual(await boite.locator('.recap-section').first().evaluate(section => [...section.children].map(el => el.tagName.toLowerCase() + (el.className ? `.${el.className.split(' ')[0]}` : ''))), ['h3.recap-heading', 'ul.recap-bars', 'h4.recap-heading', 'div.recap-scroll']);
    const carte = id => boite.locator(`.recap-card[data-card="${id}"]`);
    assert.equal(await carte('total').locator('.recap-card-label').innerText(), 'Total · Cette semaine');
    assert.equal(await carte('total').locator('.recap-card-value').innerText(), '3 h 30');
    assert.equal(await carte('total').locator('.recap-card-note').innerText(), 'Aucune heure la semaine précédente');
    assert.equal(await carte('average').locator('.recap-card-label').innerText(), 'Moyenne par jour');
    assert.equal(await carte('average').locator('.recap-card-value').innerText(), '30 min');
    assert.equal(await carte('events').locator('.recap-card-value').innerText(), '3');
    const barre = cle => boite.locator(`.recap-section[data-measure="type"] .recap-bar[data-key="${cle}"]`);
    assert.equal(await barre('Réunion').locator('.recap-bar-hours').innerText(), '2 h 30');
    assert.equal(await barre('Réunion').locator('.recap-bar-share').innerText(), '71 %');
    assert.equal(await barre('Atelier').locator('.recap-bar-share').innerText(), '29 %');
    const longueurs = await boite.locator('.recap-bar-fill').evaluateAll(els => els.map(el => Math.round(el.getBoundingClientRect().width / el.parentElement.getBoundingClientRect().width * 100)));
    assert.deepEqual(longueurs, [100, 40], 'la plus grosse valeur a la barre pleine, l\'autre est proportionnelle (1 h sur 2 h 30)');
    assert.equal(await boite.locator('.app-win-note').innerText(), 'Lecture seule : rien n\'est écrit dans Grist.');
    const jour = boite.locator('.recap-today');
    assert.equal(await jour.getAttribute('aria-disabled'), 'true', 'on est sur la période en cours');
    await jour.click({ force: true });
    assert.equal(await boite.locator('.recap-measure-why').innerText(), 'Vous êtes déjà sur la période en cours.');
    await boite.locator('[data-shift="-1"]').click();
    assert.equal(await boite.locator('.recap-empty').count(), 1, 'la semaine d\'avant n\'a rien : la phrase le dit, sans cartes vides');
    assert.equal(await boite.locator('.recap-cards').count(), 0);
    assert.equal(await jour.getAttribute('aria-disabled'), null);
    await jour.click();
    assert.equal(await boite.locator('.recap-range').innerText(), '30 nov. – 6 déc. 2026');
    await boite.locator('[data-scope="annee"]').click();
    assert.equal(await boite.locator('.recap-card[data-card="average"] .recap-card-label').innerText(), 'Moyenne par mois');
    assert.equal(await boite.locator('.recap-heading-detail').first().textContent(), 'Détail par mois');
    await boite.locator('.app-win-x').click();
    await boite.waitFor({ state: 'hidden' });
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});
