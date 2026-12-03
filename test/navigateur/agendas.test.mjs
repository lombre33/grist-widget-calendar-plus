// La fenêtre « Nouvel agenda » (consigne 007 de GFS) dans un vrai navigateur, à 700 × 400 : le nom, la phrase de ce qui sera créé, « Créer l'agenda » grisé sans nom, un refus
// dit dans la fenêtre qui reste ouverte, Annuler et Échap qui ne créent rien. Ce que GFS fait de l'ouverture (`fichier`, `nouveau`) se mesure dans sa copie, avec la vraie app.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { demarrer } from './banc.mjs';

let banc;
before(async () => { banc = await demarrer(); });
after(async () => { await banc?.arreter(); });

async function fenetre(page, { tables = {}, problem = null, refus = false, modele = null } = {}) {
  await page.evaluate(async ({ tables, problem, refus, modele }) => {
    globalThis.essai = { tables, problem, refus, modele };
    globalThis.crees ??= [];
    if (!globalThis.fenetre) {
      const { createAgendaWindow } = await import('/app/agenda-window.js');
      const { I18n } = await import('/kit/js/i18n.js');
      const { refusalReason } = await import('/app/grist/entries.js');
      globalThis.fenetre = createAgendaWindow({ I18n, refusal: refusalReason, context: () => ({ tables: globalThis.essai.tables, problem: globalThis.essai.problem }),
        onCreate: async ({ name, template, examples }) => {
          if (globalThis.essai.refus) throw new Error('Blocked by table add access rules');
          globalThis.crees.push(name);
          globalThis.choix = { template: template?.id ?? null, examples };
        } });
    }
    globalThis.reponse = null;
    globalThis.fenetre.open(globalThis.essai.modele).then(value => { globalThis.reponse = value; });
  }, { tables, problem, refus, modele });
  return page.locator('#app-agenda-window');
}

test('« Nouvel agenda » : le nom proposé, la phrase des tables qui manquent ; sans nom, grisé avec sa raison ; « Créer l\'agenda » rend le nom et ferme', async () => {
  const page = await banc.ouvrir({});
  try {
    const win = await fenetre(page);
    assert.equal(await win.locator('h2').innerText(), 'Nouvel agenda');
    const nom = win.locator('#agenda-name');
    assert.equal(await nom.inputValue(), 'Agenda');
    assert.match(await win.locator('.attr-summary').innerText(), /crée Calendrier_Agendas, Calendrier_Events, puis l'agenda « Agenda »/);
    const ok = win.locator('.pp-modal-primary');
    await nom.fill('   ');
    assert.equal(await ok.getAttribute('aria-disabled'), 'true');
    assert.equal(await ok.getAttribute('title'), 'Donnez un nom à l\'agenda.');
    await ok.click({ force: true });
    assert.equal(await win.locator('.attr-error').innerText(), 'Donnez un nom à l\'agenda.');
    await nom.fill('Réunions PUI');
    await nom.press('Enter');
    await page.waitForFunction(() => globalThis.reponse === true);
    assert.deepEqual(await page.evaluate(() => globalThis.crees), ['Réunions PUI']);
    assert.equal(await win.isVisible(), false);
    const box = await win.locator('.pp-modal-box').boundingBox().catch(() => null);
    assert.equal(box, null);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('« Nouvel agenda » : un refus de Grist se dit et la fenêtre reste ; des tables qui ne sont pas celles de Calendrier+ grisent le bouton ; Échap ne crée rien ; tout tient dans 700 × 400', async () => {
  const page = await banc.ouvrir({});
  try {
    let win = await fenetre(page, { refus: true, tables: { Calendrier_Agendas: {}, Calendrier_Events: {} } });
    assert.match(await win.locator('.attr-summary').innerText(), /ajoute l'agenda « Agenda » à la table Calendrier_Agendas/);
    await win.locator('.pp-modal-primary').click();
    assert.equal(await win.locator('.attr-error').innerText(), 'Non enregistré : vos droits sur ce document ne le permettent pas.');
    assert.equal(await win.isVisible(), true);
    const box = await win.locator('.pp-modal-box').boundingBox();
    assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= 700 && box.y + box.height <= 400, JSON.stringify(box));
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => globalThis.reponse === false);
    win = await fenetre(page, { problem: 'agenda.badEvents' });
    const ok = win.locator('.pp-modal-primary');
    assert.equal(await ok.getAttribute('aria-disabled'), 'true');
    assert.match(await ok.getAttribute('title'), /n'a pas les colonnes de Calendrier\+/);
    await win.locator('.pp-modal-actions button:not(.pp-modal-primary)').click();
    await page.waitForFunction(() => globalThis.reponse === false);
    assert.deepEqual(await page.evaluate(() => globalThis.crees), []);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

// Mesuré dans la copie de GFS : sur un document sans table datée, « Table et colonnes » passait par-dessus « Nouvel agenda », puis par-dessus l'agenda ouvert.
test('Ouverture par GFS : « Nouveau » au démarrage tient l\'hôte occupé jusqu\'à la fin de la fenêtre ; un agenda ouvert prévient l\'hôte (onOpened) et le garde occupé', async () => {
  const page = await banc.ouvrir({});
  try {
    const vu = await page.evaluate(async () => {
      const { attachAgendaFiles } = await import('/app/agenda-open.js');
      const { I18n } = await import('/kit/js/i18n.js');
      let ouvert = null;
      let repondre = null;
      const ouverts = [];
      const source = {
        docTables: () => ({}), agenda: () => ouvert, start: async () => {},
        openAgenda: async id => { ouvert = { id }; },
        newAgenda: async ({ name }) => { ouvert = { id: 7, name }; return { id: 7, undo: [], redo: [] }; },
      };
      const GfsLink = { opening: () => ({ type: 'agenda' }), onOpen: fn => { repondre = fn; } };
      const files = attachAgendaFiles({ I18n, source, record: () => {}, GfsLink, onOpened: () => ouverts.push(source.agenda()?.id) });
      const avant = files.busy();
      const fin = files.start();
      await new Promise(resolve => setTimeout(resolve, 50));
      const pendant = { busy: files.busy(), fenetre: files.window.isOpen() };
      document.querySelector('#app-agenda-window .pp-modal-actions button:not(.pp-modal-primary)').click();
      const cree = await fin;
      const apresAnnuler = files.busy();
      const reponse = await repondre({ fichier: { type: 'agenda', id: 3 } });
      return { avant, pendant, cree, apresAnnuler, reponse, ouverts, apresOuvrir: files.busy() };
    });
    assert.deepEqual(vu, { avant: true, pendant: { busy: true, fenetre: true }, cree: false, apresAnnuler: false, reponse: true, ouverts: [3], apresOuvrir: true });
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('« Nouvel agenda » : le modèle se choisit (vierge d\'abord), sa description et la phrase disent ses colonnes et ses exemples ; « Avec des exemples » grisée pour le vierge ; tient dans 700 × 400', async () => {
  const page = await banc.ouvrir({});
  try {
    let win = await fenetre(page);
    const choix = win.locator('#agenda-template');
    assert.equal(await choix.inputValue(), 'vierge');
    assert.equal(await win.locator('#agenda-template option').count(), 10);
    const exemples = win.locator('#agenda-examples');
    assert.equal(await exemples.getAttribute('aria-disabled'), 'true');
    assert.equal(await exemples.getAttribute('title'), 'Ce modèle n\'a pas d\'exemples.');
    await exemples.click({ force: true });
    assert.equal(await exemples.isChecked(), false, 'grisée, jamais cochée');
    await choix.selectOption('conges-absences');
    assert.match(await win.locator('#agenda-template-about').innerText(), /Qui est absent et quand/);
    assert.match(await win.locator('.attr-summary').innerText(), /ajoute à Calendrier_Events, pour tous les agendas : Approval, HalfDay\./);
    await exemples.check();
    assert.match(await win.locator('.attr-summary').innerText(), /Puis 5 événements d'exemple\./);
    await win.locator('.pp-modal-primary').click();
    await page.waitForFunction(() => globalThis.reponse === true);
    assert.deepEqual(await page.evaluate(() => globalThis.choix), { template: 'conges-absences', examples: true });
    // Depuis un modèle de GFS : la fenêtre s'ouvre sur lui, avec ses exemples cochés et son nom.
    win = await fenetre(page, { modele: 'evenements-innovation' });
    assert.equal(await win.locator('#agenda-template').inputValue(), 'evenements-innovation');
    assert.equal(await win.locator('#agenda-name').inputValue(), 'Agenda d\'événements innovation');
    assert.equal(await win.locator('#agenda-examples').isChecked(), true);
    assert.match(await win.locator('.attr-summary').innerText(), /crée Calendrier_Agendas, Calendrier_Events, Calendrier_Macros, puis l'agenda.*Puis 47 événements d'exemple/s);
    const box = await win.locator('.pp-modal-box').boundingBox();
    assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= 700 && box.y + box.height <= 400, JSON.stringify(box));
    if (process.env.CAL_CAPTURES) await page.screenshot({ path: `${process.env.CAL_CAPTURES}/nouvel-agenda-modele.png` });
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => globalThis.reponse === false);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});
