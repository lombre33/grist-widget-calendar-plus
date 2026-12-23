// « Jamais d'impasse » (consigne 019 de GFS, règle 17 du guide des apps) : sous une carte « Personne » grisée de « Nouvel attribut », la phrase dit pourquoi et un bouton dit quoi faire.
// Sans annuaire : « Créer un annuaire » (`GfsLink.createDirectory()` : la fenêtre « Nouvel annuaire » de GFS s'ouvre par-dessus l'app ; créé, ou déjà là, les annuaires sont relus et la
// carte se dégrise ; fermée, rien de plus ; un refus dit sa phrase et laisse le bouton). GFS n'a pas répondu : « Réessayer » rappelle `directories()` sans fermer la fenêtre. Hors de
// GFS : le bouton est grisé et un clic dit comment faire. Ce que GFS fait de l'appel se mesure dans son labo (run-creer-annuaire.mjs).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { demarrer } from './banc.mjs';

let banc;
before(async () => { banc = await demarrer(); });
after(async () => { await banc?.arreter(); });

const colonne = (id, type, ref) => ({ id, label: id, type, isFormula: false, choices: [], ref });
const TABLES = { Notes: { columns: [colonne('Titre', 'Text', 10), colonne('Debut', 'DateTime:UTC', 11)] } };

// La fenêtre « Colonnes et attributs » sur une source d'essai et un « GFS » d'essai, gardé dans globalThis.gfs : `annuaires` (ce que `directories()` rend), `erreurs` (les rejets de
// `directories()`, un par appel, null pour répondre), `creations` (les réponses de `createDirectory()`, une par appel : un objet, ou une Error qu'il lève), `appels` (le journal).
async function fenetre(page, { annuaires = [], erreurs = [], creations = [], absent = false, lieux = [] } = {}) {
  await page.evaluate(async ([tables, depart]) => {
    const { createSetupWindow } = await import('/app/setup/setup-window.js');
    const { I18n } = await import('/kit/js/i18n.js');
    const { recognize } = await import('/app/grist/mapping.js');
    const modele = { tables };
    globalThis.gfs = { ...depart, appels: [] };
    const source = {
      state: { status: 'ready', model: modele, sectionTable: 'Notes', tableId: 'Notes', rows: [] },
      addSpecial: async () => ({ colId: 'x' }),
      attributeOrder: () => ({ ids: [], saved: true }),
      tableRows: async () => [],
      async saveSetup() { return { undo: async () => {}, redo: async () => {} }; },
      tables: () => Object.keys(modele.tables),
      columnsOf: id => modele.tables[id]?.columns ?? [],
      propose: id => recognize(modele.tables[id]?.columns ?? []),
      save: async () => ({ ok: true }),
      reload: async () => { globalThis.gfs.appels.push('reload'); },
    };
    const directories = async () => {
      globalThis.gfs.appels.push('directories');
      if (globalThis.gfs.absent) throw new Error('GFS absent');
      const erreur = globalThis.gfs.erreurs.shift();
      if (erreur) throw Object.assign(new Error('GFS'), erreur);
      return globalThis.gfs.annuaires;
    };
    const createDirectory = async () => {
      globalThis.gfs.appels.push('createDirectory');
      if (globalThis.gfs.absent) throw new Error('GFS absent');
      const reponse = globalThis.gfs.creations.shift();
      if (reponse?.leve) throw Object.assign(new Error('GFS'), { code: reponse.leve });
      if (reponse?.cree) globalThis.gfs.annuaires = [{ nom: 'Annuaire', table: 'Notes', colonneNom: 'Titre' }];
      return reponse ?? { cree: false, raison: 'inconnue' };
    };
    createSetupWindow({ I18n, source, directories, createDirectory,
      places: async () => { if (globalThis.gfs.absent) throw new Error('GFS absent'); return globalThis.gfs.lieux; },
      createPlaces: async () => {
        globalThis.gfs.appels.push('createPlaces');
        const reponse = globalThis.gfs.creations.shift();
        if (reponse?.leve) throw Object.assign(new Error('GFS'), { code: reponse.leve });
        if (reponse?.cree) globalThis.gfs.lieux = [{ nom: 'Lieux', table: 'Notes', colonneNom: 'Titre' }];
        return reponse ?? { cree: false, raison: 'inconnue' };
      } }).open();
  }, [TABLES, { annuaires, erreurs, creations, absent, lieux }]);
  const win = page.locator('#app-setup-window');
  await win.locator('[data-card="new"]').click();
  await page.waitForFunction(() => globalThis.gfs.appels.includes('directories'));
  await page.waitForFunction(() => document.querySelector('#app-setup-window .attr-card[data-kind="person"] .attr-card-badge')?.textContent !== 'Vérification…');
  return win;
}

const appels = page => page.evaluate(() => globalThis.gfs.appels);
const personne = win => win.locator('.setup-detail .attr-card[data-kind="person"]');
const bouton = win => win.locator('#setup-detail-action');
const phrase = win => win.locator('.setup-detail-reason');

test('hors de GFS : « Créer un annuaire » est grisé, jamais masqué ; un clic dit comment faire, sans rien appeler', async () => {
  const page = await banc.ouvrir({ largeur: 700, hauteur: 400 });
  try {
    const win = await fenetre(page, { absent: true });
    assert.equal(await bouton(win).isHidden(), true, 'rien avant le clic sur la carte');
    await personne(win).click({ force: true });
    assert.equal(await phrase(win).innerText(), 'Dans Grist Factory Suite seulement : l\'annuaire est celui de GFS.');
    assert.equal(await bouton(win).innerText(), 'Créer un annuaire');
    assert.equal(await bouton(win).getAttribute('aria-disabled'), 'true');
    await bouton(win).click({ force: true });
    assert.match(await phrase(win).innerText(), /Créer un annuaire se fait dans Grist Factory Suite : ouvrez cet agenda dans Grist Factory Suite/);
    assert.deepEqual((await appels(page)).filter(appel => appel === 'createDirectory'), [], 'aucun appel : GFS est absent');
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('GFS sans annuaire : « Créer un annuaire » appelle createDirectory, relit les annuaires et dégrise la carte « Personne »', async () => {
  const page = await banc.ouvrir({ largeur: 700, hauteur: 400 });
  try {
    const win = await fenetre(page, { annuaires: [], creations: [{ cree: true }] });
    assert.equal(await personne(win).getAttribute('aria-disabled'), 'true');
    await personne(win).click({ force: true });
    assert.match(await phrase(win).innerText(), /aucun annuaire de GFS que vous lisez/);
    assert.equal(await bouton(win).getAttribute('aria-disabled'), 'false', 'actif');
    await bouton(win).click();
    await win.locator('#setup-name').waitFor();
    assert.deepEqual(await appels(page), ['directories', 'createDirectory', 'reload', 'directories'], 'créer, relire le document, puis les annuaires');
    assert.equal(await win.locator('#setup-name').inputValue(), 'Personnes', 'la personne reprend là où elle en était : la sorte qu\'elle voulait est choisie');
    assert.equal(await bouton(win).isHidden(), true, 'le bouton part avec l\'impasse');
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('« Créer un annuaire » : annulé = rien de plus ; déjà là = relu et dégrisé ; écriture ou accès refusés = leur phrase, le bouton reste pour recommencer', async () => {
  const page = await banc.ouvrir({ largeur: 700, hauteur: 400 });
  try {
    const win = await fenetre(page, { creations: [{ cree: false, raison: 'annule' }, { cree: false, raison: 'ecriture' }, { cree: false, raison: 'acces' }, { cree: false, raison: 'inconnue' }, { cree: false, raison: 'existe' }] });
    await personne(win).click({ force: true });
    const avant = await phrase(win).innerText();
    await bouton(win).click();
    await page.waitForFunction(() => globalThis.gfs.appels.includes('createDirectory'));
    assert.equal(await phrase(win).innerText(), avant, 'annulé : la phrase d\'avant, rien de plus');
    assert.equal(await bouton(win).getAttribute('aria-disabled'), 'false');
    await bouton(win).click();
    await phrase(win).filter({ hasText: 'n\'a pas pu écrire l\'annuaire' }).waitFor();
    assert.equal(await bouton(win).innerText(), 'Créer un annuaire', 'le bouton reste');
    await bouton(win).click();
    await phrase(win).filter({ hasText: 'accès complet au document' }).waitFor();
    await bouton(win).click();
    await phrase(win).filter({ hasText: 'L\'annuaire n\'a pas été créé' }).waitFor();
    // « existe » : la liste est relue ; elle est encore vide ici, la carte reste grisée avec sa phrase, et l'appel de relecture a bien eu lieu.
    const avantRelecture = (await appels(page)).filter(appel => appel === 'directories').length;
    await page.evaluate(() => { globalThis.gfs.annuaires = [{ nom: 'Annuaire', table: 'Notes', colonneNom: 'Titre' }]; });
    await bouton(win).click();
    await win.locator('#setup-name').waitFor();
    assert.equal((await appels(page)).filter(appel => appel === 'directories').length, avantRelecture + 1);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('GFS n\'a pas répondu : « Réessayer » rappelle directories() sans fermer la fenêtre ; un second échec le dit, un succès dégrise', async () => {
  const page = await banc.ouvrir({ largeur: 700, hauteur: 400 });
  try {
    const win = await fenetre(page, { annuaires: [{ nom: 'Annuaire', table: 'Notes', colonneNom: 'Titre' }], erreurs: [{ code: 'GFS_ECHEC' }, { code: 'GFS_ECHEC' }] });
    await personne(win).click({ force: true });
    assert.match(await phrase(win).innerText(), /n'a pas dit ses annuaires : réessayez/);
    assert.equal(await bouton(win).innerText(), 'Réessayer');
    await bouton(win).click();
    await phrase(win).filter({ hasText: 'ne répond toujours pas' }).waitFor();
    assert.equal(await win.locator('.pp-modal-box').count(), 1, 'la fenêtre reste ouverte');
    await bouton(win).click();
    await win.locator('#setup-name').waitFor();
    assert.deepEqual(await appels(page), ['directories', 'directories', 'directories']);
    assert.equal(await bouton(win).isHidden(), true);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('un GFS d\'avant ou sans déclaration : la phrase dit qui prévenir, aucun bouton (rien que l\'app puisse faire)', async () => {
  const page = await banc.ouvrir({ largeur: 700, hauteur: 400 });
  try {
    for (const [code, motif] of [['GFS_INCONNU', /il en faut une plus récente\. Prévenez la personne qui administre GFS/], ['GFS_REFUSE', /par une Référence\. Prévenez la personne qui administre GFS/]]) {
      const win = await fenetre(page, { erreurs: [{ code }] });
      await personne(win).click({ force: true });
      assert.match(await phrase(win).innerText(), motif, code);
      assert.equal(await bouton(win).isHidden(), true, `${code} : pas de bouton`);
      await page.evaluate(() => document.getElementById('app-setup-window')?.remove());
    }
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('en anglais : « Create a directory » et « Try again »', async () => {
  const page = await banc.ouvrir({ largeur: 700, hauteur: 400, langue: 'en-GB' });
  try {
    let win = await fenetre(page, { annuaires: [] });
    await personne(win).click({ force: true });
    assert.equal(await bouton(win).innerText(), 'Create a directory');
    assert.match(await phrase(win).innerText(), /has no GFS directory that you can read: create one to add people/);
    await page.evaluate(() => document.getElementById('app-setup-window')?.remove());
    win = await fenetre(page, { erreurs: [{ code: 'GFS_ECHEC' }] });
    await personne(win).click({ force: true });
    assert.equal(await bouton(win).innerText(), 'Try again');
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

// Consigne 023 de GFS : le même geste pour « Lieu » (`GfsLink.createPlaces()`, kit 0.49.0).
const lieu = win => win.locator('.setup-detail .attr-card[data-kind="place"]');
test('« Lieu » sans table des lieux : « Créer la table des lieux » ouvre celle de GFS, puis « Lieu » est choisi avec la table qui vient de naître ; annulée, rien de plus ; un refus se dit', async () => {
  const page = await banc.ouvrir({ largeur: 700, hauteur: 400 });
  try {
    const win = await fenetre(page, { creations: [{ cree: false, raison: 'annule' }, { cree: false, raison: 'ecriture' }, { leve: 'GFS_INCONNU' }, { cree: true }] });
    await lieu(win).click({ force: true });
    const avant = await phrase(win).innerText();
    assert.equal(avant, 'Le document n\'a pas encore de table des lieux : créez-la pour choisir une salle ou un bureau.');
    assert.equal(await bouton(win).innerText(), 'Créer la table des lieux');
    assert.equal(await bouton(win).getAttribute('aria-disabled'), 'false');
    await bouton(win).click();
    await page.waitForFunction(() => globalThis.gfs.appels.includes('createPlaces'));
    assert.equal(await phrase(win).innerText(), avant, 'annulée : la phrase d\'avant');
    await bouton(win).click();
    await phrase(win).filter({ hasText: 'n\'a pas pu écrire la table des lieux' }).waitFor();
    await bouton(win).click();
    await phrase(win).filter({ hasText: 'il en faut une plus récente' }).waitFor();
    await bouton(win).click();
    await win.locator('#setup-name').waitFor();
    assert.equal(await win.locator('#setup-name').inputValue(), 'Lieu');
    assert.deepEqual((await appels(page)).filter(appel => appel === 'createDirectory'), [], 'jamais l\'annuaire des personnes');
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('hors de GFS : « Créer la table des lieux » est grisé, jamais masqué ; un clic dit comment faire, sans rien appeler', async () => {
  const page = await banc.ouvrir({ largeur: 700, hauteur: 400 });
  try {
    const win = await fenetre(page, { absent: true });
    await lieu(win).click({ force: true });
    assert.equal(await bouton(win).getAttribute('aria-disabled'), 'true');
    await bouton(win).click({ force: true });
    assert.match(await phrase(win).innerText(), /^La table des lieux se crée dans Grist Factory Suite/);
    assert.equal(await bouton(win).innerText(), 'Créer la table des lieux', 'le geste reste celui des lieux');
    assert.ok(!(await appels(page)).includes('createPlaces'));
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});
