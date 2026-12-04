// L'annuaire de GFS dans un vrai navigateur : grisé avec sa raison dans la démonstration (jamais hébergée par GFS), puis la bulle de création et la fiche telles que GFS
// les verra, sur un hôte d'essai qui rend la personne choisie. Ce que GFS fait de `choisirPersonne` se mesure chez lui, dans son labo, avec la vraie app.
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

test('démonstration : « Ajouter une personne de l\'annuaire » (fiche) et « Choisir dans l\'annuaire… » (création) sont grisés, jamais masqués, et disent pourquoi', async () => {
  await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
    await page.keyboard.press('s');
    await page.locator('.cal-bloc:not(.cal-fantome)').filter({ hasText: 'Point d\'équipe' }).click();
    const fiche = page.locator('.app-bubble[role="dialog"]');
    const outil = fiche.locator('[data-tool="person-plus"]');
    assert.equal(await outil.getAttribute('aria-label'), 'Ajouter une personne de l\'annuaire');
    assert.equal(await outil.getAttribute('aria-disabled'), 'true');
    await outil.click({ force: true });
    assert.equal(await fiche.locator('.app-bubble-reason').innerText(), 'Dans Grist Factory Suite seulement : l\'annuaire est celui de GFS.');
    assert.equal(await fiche.count(), 1, 'un outil grisé ne ferme pas la fiche');
    await page.keyboard.press('Escape');
    await page.locator('#side-create').click();
    const bulle = page.locator('.app-create');
    const choisir = bulle.locator('.app-create-person .app-link-button');
    assert.equal(await choisir.innerText(), 'Choisir dans l\'annuaire…');
    assert.equal(await choisir.getAttribute('aria-disabled'), 'true');
    await choisir.click({ force: true });
    assert.equal(await bulle.locator('.app-bubble-reason').innerText(), 'Dans Grist Factory Suite seulement : l\'annuaire est celui de GFS.');
    assert.equal(await bulle.locator('.app-create-person-name').count(), 0);
  });
});

test('700 × 400 en anglais : la ligne de l\'annuaire tient dans la bulle de création, qui tient dans le cadre', async () => {
  await avecLaPage({ langue: 'en-GB' }, async page => {
    await page.locator('#app-create').click();
    const bulle = page.locator('.app-create');
    assert.equal(await bulle.locator('.app-create-person .app-link-button').innerText(), 'Choose from the directory…');
    const [b, barre] = [await bulle.boundingBox(), await page.locator('.app-bar').boundingBox()];
    assert.ok(b.x >= 0 && b.x + b.width <= 700 && b.y >= barre.y + barre.height && b.y + b.height <= 400, JSON.stringify(b));
    const ligne = await bulle.locator('.app-bubble-row:has(.app-create-person)').boundingBox();
    assert.ok(ligne.height <= 24, `la ligne ne grandit pas la bulle : ${ligne.height}`);
  });
});

// La bulle de création comme dans GFS : un hôte d'essai rend « Camille Martin » (avec sa table et sa ligne, kit 0.38.0), puis rien (la personne annule), puis un refus.
async function bulleHebergee(page) {
  await page.evaluate(async () => {
    const { createBubbleContent } = await import('/app/bubble/create-bubble.js');
    const { I18n } = await import('/kit/js/i18n.js');
    const boite = Object.assign(document.createElement('div'), { id: 'essai', className: 'app-bubble app-create' });
    boite.style.cssText = 'position: fixed; left: 8px; top: 8px; z-index: 50; width: 340px; background: var(--surface);';
    globalThis.demandes = [];
    let appels = 0;
    const pickPerson = async () => {
      appels += 1;
      if (appels === 3) throw Object.assign(new Error('refusé'), { reasonText: 'GFS ne laisse pas encore Calendrier+ choisir dans l\'annuaire.' });
      return appels === 2 ? null : { name: 'Camille Martin', table: 'Directory_People', ligne: 12, annuaire: 'Équipe' };
    };
    const { content } = createBubbleContent({ t: (cle, vars) => I18n.t(cle, vars), language: 'fr', request: { debut: '2026-12-02', fin: '2026-12-02' },
      info: { table: 'Evenements', timed: true, withEnd: true, choices: null, person: null, demo: false },
      save: async demande => { globalThis.demandes.push(demande); }, more: async () => {}, close: () => {}, pickPerson });
    boite.append(...content);
    document.body.append(boite);
  });
  return page.locator('#essai');
}

test('dans GFS : « Choisir dans l\'annuaire… » pose le nom, « Changer… » le garde si la personne annule, un refus se dit ; Enregistrer l\'envoie ; × le retire', async () => {
  await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
    const bulle = await bulleHebergee(page);
    const choisir = bulle.locator('.app-create-person .app-link-button');
    assert.equal(await choisir.getAttribute('aria-disabled'), 'false');
    assert.match(await choisir.getAttribute('title'), /seule la personne choisie s'écrit/);
    await choisir.click();
    assert.equal(await bulle.locator('.app-create-person-name').innerText(), 'Camille Martin');
    assert.equal(await choisir.innerText(), 'Changer…');
    await choisir.click();
    assert.equal(await bulle.locator('.app-create-person-name').innerText(), 'Camille Martin', 'annulé dans GFS : le nom reste');
    await choisir.click();
    assert.equal(await bulle.locator('.app-bubble-reason').innerText(), 'GFS ne laisse pas encore Calendrier+ choisir dans l\'annuaire.');
    await bulle.locator('.app-create-title').fill('Revue');
    await bulle.locator('.app-primary').click();
    assert.deepEqual(await page.evaluate(() => globalThis.demandes[0].person), { name: 'Camille Martin', table: 'Directory_People', ligne: 12, annuaire: 'Équipe' },
      'la table et la ligne de GFS partent avec le nom : une colonne Personne en Référence vers l\'annuaire reçoit la ligne');
    const retirer = bulle.locator('.app-create-person-clear');
    assert.equal(await retirer.getAttribute('aria-label'), 'Retirer Camille Martin');
    await retirer.click();
    assert.equal(await bulle.locator('.app-create-person-name').count(), 0);
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Choisir dans l\'annuaire…', 'le clavier revient au bouton');
    await bulle.locator('.app-primary').click();
    assert.equal(await page.evaluate(() => globalThis.demandes[1].person), null);
  });
});

test('dans GFS : l\'outil de la fiche ferme la fiche puis ouvre l\'annuaire (l\'avis dira ensuite ce qui est écrit)', async () => {
  await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
    const ordre = await page.evaluate(async () => {
      const { eventCardContent } = await import('/app/bubble/event-card.js');
      const { I18n } = await import('/kit/js/i18n.js');
      const traces = [];
      const contenu = eventCardContent({ t: (cle, vars) => I18n.t(cle, vars), language: 'fr', line: { id: 4, titre: 'Atelier', debut: '2026-12-02', fin: '2026-12-02', responsables: ['Ada'] },
        details: { agenda: 'Evenements', kind: '', rows: [] }, showInGrist: { run: () => {} }, person: { run: () => traces.push('annuaire') }, close: () => traces.push('fermée') });
      const boite = Object.assign(document.createElement('div'), { id: 'essai' });
      boite.append(...contenu);
      document.body.append(boite);
      const outil = boite.querySelector('[data-tool="person-plus"]');
      outil.click();
      return [outil.getAttribute('aria-disabled'), outil.title, ...traces];
    });
    assert.deepEqual(ordre, ['false', 'Ajouter une personne de l\'annuaire', 'fermée', 'annuaire']);
  });
});

// Consigne 003 de GFS : la fiche ouverte avec un adaptateur dont `personRefusal()` rend null (dans GFS, la colonne Personne prête) a son outil actif.
test('dans GFS : la fiche ouverte avec un adaptateur qui rend null a son outil « Ajouter une personne de l\'annuaire » actif (aria-disabled="false")', async () => {
  await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
    const etat = await page.evaluate(async () => {
      const { eventCardContent } = await import('/app/bubble/event-card.js');
      const { cardTools } = await import('/app/shell.js');
      const { I18n } = await import('/kit/js/i18n.js');
      const t = (cle, vars) => I18n.t(cle, vars);
      const line = { id: 4, titre: 'Atelier', debut: '2026-12-02', fin: '2026-12-02', responsables: [] };
      const outils = cardTools({ t, adapter: { personRefusal: () => null, showInGrist: () => {} } }, line);
      const contenu = eventCardContent({ t, language: 'fr', line, details: { agenda: 'Evenements', kind: '', rows: [] }, ...outils, close: () => {} });
      const boite = Object.assign(document.createElement('div'), { id: 'essai' });
      boite.append(...contenu);
      document.body.append(boite);
      const outil = boite.querySelector('[data-tool="person-plus"]');
      return [outil.getAttribute('aria-disabled'), boite.querySelector('.app-bubble-reason')?.textContent ?? ''];
    });
    assert.deepEqual(etat, ['false', '']);
  });
});

// Consigne 004 de GFS : « Nouvel attribut › Personne », la fenêtre telle que GFS la verra. `directories` est la réponse de GFS, déjà lue par l'hôte ({ name, table, column, ref }) ;
// 'refus' : GFS rejette (la déclaration manque) ; 'attente' : GFS n'a pas encore répondu (globalThis.repondre la donne).
async function fenetreAttribut(page, reponse) {
  await page.evaluate(async reponse => {
    const { createAttributeWindow } = await import('/app/attribute-window.js');
    const { I18n } = await import('/kit/js/i18n.js');
    globalThis.cree = null;
    let repondre;
    const attente = new Promise(resolu => { repondre = resolu; });
    globalThis.repondre = repondre;
    const directories = async () => {
      if (reponse === 'refus') throw Object.assign(new Error('x'), { code: 'GFS_REFUSE' });
      return reponse === 'attente' ? attente : reponse;
    };
    const fenetre = createAttributeWindow({ I18n, context: () => ({ table: 'Evenements', columns: [{ id: 'Titre', label: 'Titre' }] }), directories,
      onCreate: async (template, draft) => { globalThis.cree = { kind: template.id, name: draft.name, directory: draft.directory }; } });
    globalThis.fenetreAttribut = fenetre;
    fenetre.open();
  }, reponse);
  return page.locator('#app-attribute-window');
}

const EQUIPE = { name: 'Équipe', table: 'Directory_People', column: 'Nom', ref: 41 };
const BENEVOLES = { name: 'Bénévoles', table: 'Benevoles', column: 'Appel', ref: 51 };

test('Personne, deux annuaires : grisée le temps que GFS réponde, puis le nom, la liste des annuaires et la phrase ; « Créer la colonne » envoie l\'annuaire choisi ; 700 × 400', async () => {
  await avecLaPage({}, async page => {
    const fenetre = await fenetreAttribut(page, 'attente');
    const carte = fenetre.locator('.attr-card[data-kind="person"]');
    assert.equal(await carte.getAttribute('aria-disabled'), 'true');
    assert.equal(await carte.getAttribute('title'), 'Calendrier+ demande à GFS les annuaires du document…');
    await page.evaluate(liste => globalThis.repondre(liste), [EQUIPE, BENEVOLES]);
    await page.waitForFunction(() => document.querySelector('#app-attribute-window .attr-card[data-kind="person"]').getAttribute('aria-disabled') === null);
    await carte.click();
    assert.equal(await fenetre.locator('#attr-name').inputValue(), 'Personnes');
    const liste = fenetre.locator('#attr-directory');
    assert.deepEqual(await liste.locator('option').allInnerTexts(), ['Équipe', 'Bénévoles']);
    assert.match(await fenetre.locator('.attr-summary').innerText(), /colonne Personnes \(Liste de références vers Directory_People, qui montre Nom\) dans la table Evenements/);
    await liste.selectOption({ label: 'Bénévoles' });
    assert.match(await fenetre.locator('.attr-summary').innerText(), /vers Benevoles, qui montre Appel/);
    const boite = await fenetre.locator('.pp-modal-box').boundingBox();
    assert.ok(boite.x >= 0 && boite.y >= 0 && boite.x + boite.width <= 700 && boite.y + boite.height <= 400, JSON.stringify(boite));
    await fenetre.locator('#attr-name').fill('Intervenants');
    await fenetre.locator('.pp-modal-primary').click();
    assert.deepEqual(await page.evaluate(() => globalThis.cree), { kind: 'person', name: 'Intervenants', directory: BENEVOLES });
  });
});

test('Personne, un annuaire : dit, sans liste ; aucun annuaire ou un refus de GFS : grisée, la raison dite au clic', async () => {
  await avecLaPage({}, async page => {
    let fenetre = await fenetreAttribut(page, [EQUIPE]);
    await page.waitForFunction(() => document.querySelector('#app-attribute-window .attr-card[data-kind="person"]')?.getAttribute('aria-disabled') === null);
    await fenetre.locator('.attr-card[data-kind="person"]').click();
    assert.equal(await fenetre.locator('#attr-directory').count(), 0);
    assert.equal(await fenetre.locator('.attr-directory-name').innerText(), 'Équipe');
    await page.keyboard.press('Escape');
    for (const [reponse, raison] of [[[], /aucun annuaire de GFS que vous lisez/], ['refus', /ne laisse pas encore Calendrier\+ viser l'annuaire par une Référence/]]) {
      await page.evaluate(() => document.querySelector('#app-attribute-window')?.remove());
      fenetre = await fenetreAttribut(page, reponse);
      const carte = fenetre.locator('.attr-card[data-kind="person"]');
      await page.waitForFunction(() => !/demande à GFS/.test(document.querySelector('#app-attribute-window .attr-card[data-kind="person"]').title));
      assert.equal(await carte.getAttribute('aria-disabled'), 'true');
      await carte.click({ force: true });
      assert.match(await fenetre.locator('.attr-reason').innerText(), raison);
      assert.equal(await fenetre.locator('#attr-name').count(), 0, 'grisée : aucun champ');
    }
  });
});

test('700 × 400 en anglais : la Personne et ses deux annuaires tiennent dans la fenêtre', async () => {
  await avecLaPage({ langue: 'en-GB' }, async page => {
    const fenetre = await fenetreAttribut(page, [EQUIPE, BENEVOLES]);
    await page.waitForFunction(() => document.querySelector('#app-attribute-window .attr-card[data-kind="person"]')?.getAttribute('aria-disabled') === null);
    await fenetre.locator('.attr-card[data-kind="person"]').click();
    assert.equal(await fenetre.locator('#attr-name').inputValue(), 'People');
    assert.match(await fenetre.locator('.attr-summary').innerText(), /Reference list to Directory_People, showing Nom/);
    const boite = await fenetre.locator('.pp-modal-box').boundingBox();
    assert.ok(boite.y >= 0 && boite.y + boite.height <= 400 && boite.x + boite.width <= 700, JSON.stringify(boite));
    const corps = fenetre.locator('.pp-modal-body');
    assert.ok(await corps.evaluate(el => el.scrollHeight <= el.clientHeight + 1), 'sans défiler (onze sortes, dont Choix unique, Choix multiple et Image, sur deux rangées de six)');
  });
});

test('carte grisée (retour du 03/12) : Personne sans annuaire a son mot, un bord en tirets et un autre fond qu\'une carte prête', async () => {
  await avecLaPage({}, async page => {
    const fenetre = await fenetreAttribut(page, []);
    await page.waitForFunction(() => document.querySelector('#app-attribute-window .attr-card[data-kind="person"]')?.getAttribute('aria-disabled') === 'true' && !/demande à GFS/.test(document.querySelector('#app-attribute-window .attr-card[data-kind="person"]').title));
    const style = kind => fenetre.locator(`.attr-card[data-kind="${kind}"]`).evaluate(el => { const c = getComputedStyle(el); return { bord: c.borderTopStyle, fond: c.backgroundColor }; });
    assert.equal(await fenetre.locator('.attr-card[data-kind="person"] .attr-card-badge').textContent(), 'Sans annuaire');
    const [pret, grisee] = [await style('tag'), await style('person')];
    assert.deepEqual([pret.bord, grisee.bord], ['solid', 'dashed']);
    assert.notEqual(pret.fond, grisee.fond);
  });
});

test('cartes de sorte (retour du 03/12) : prête et choisie se distinguent ; toutes se créent ; capture', async () => {
  await avecLaPage({}, async page => {
    const fenetre = await fenetreAttribut(page, [EQUIPE]);
    await page.waitForFunction(() => document.querySelector('#app-attribute-window .attr-card[data-kind="person"]')?.getAttribute('aria-disabled') === null);
    const style = kind => fenetre.locator(`.attr-card[data-kind="${kind}"]`).evaluate(el => { const c = getComputedStyle(el); return { bord: c.borderTopStyle, fond: c.backgroundColor, couleur: c.color }; });
    assert.equal(await fenetre.locator('.attr-card[data-kind="tag"] .attr-card-badge').count(), 0);
    // Retours du 03/12 : Indicateur, Lien, Date et Texte se créent (la fiche existe), Action aussi (ses colonnes dans la table lue) ; seul Lieu est grisé ici, sans table de lieux
    // (consigne 017 : test/navigateur/lieux.test.mjs).
    await page.waitForFunction(() => document.querySelector('#app-attribute-window .attr-card[data-kind="place"] .attr-card-badge')?.textContent === 'Sans lieux');
    assert.deepEqual(await fenetre.locator('.attr-card[aria-disabled="true"]').evaluateAll(els => els.map(e => e.dataset.kind)), ['place']);
    await fenetre.locator('.attr-card[data-kind="act"]').click();
    assert.deepEqual(await fenetre.locator('.attr-value').evaluateAll(els => els.map(e => e.dataset.value)), ['Présent·e', 'Peut-être', 'Absent·e'], 'une pastille par valeur');
    assert.match(await fenetre.locator('.attr-summary').textContent(), /une colonne Texte par choix \(Réponse · Présent·e, Réponse · Peut-être, Réponse · Absent·e\)/);
    assert.doesNotMatch(await fenetre.locator('.attr-summary').textContent(), /Calendrier_Responses/, 'plus de table des réponses (choix du porteur du 03/12, 13 h 38)');
    await fenetre.locator('.attr-card[data-kind="link"]').click();
    assert.equal(await fenetre.locator('#attr-name').inputValue(), 'Inscription');
    assert.match(await fenetre.locator('.attr-summary').textContent(), /Texte montré en lien/);
    const pret = await style('tag');
    assert.equal(pret.bord, 'solid');
    await fenetre.locator('.attr-card[data-kind="bool"]').click();
    const choisie = await style('bool');
    assert.notEqual(choisie.fond, pret.fond);
    assert.notEqual(choisie.couleur, pret.couleur);
    const boite = await fenetre.locator('.pp-modal-box').boundingBox();
    assert.ok(boite.y + boite.height <= 400, JSON.stringify(boite));
    if (process.env.CAL_CAPTURES) await fenetre.locator('.pp-modal-box').screenshot({ path: `${process.env.CAL_CAPTURES}/nouvel-attribut-etats.png` });
  });
});

// Recette du 04/12 : dans un agenda, la fenêtre « Nouvel attribut » et ses avis disaient « dans la table Calendrier_Events », et la sorte « Macro » portait l'identifiant
// de la colonne. Aucun nom technique : les événements de tous les agendas (une colonne d'agenda sert à tous), « Macro-événement », « une table des macro-événements ».
test('Nouvel attribut dans un agenda : aucun nom de table technique dans la phrase ni dans l\'avis ; la sorte se dit « Macro-événement »', async () => {
  await avecLaPage({}, async page => {
    const textes = await page.evaluate(async () => {
      const { createAttributeHost } = await import('/app/attribute-host.js');
      const { I18n } = await import('/kit/js/i18n.js');
      const avis = [];
      const source = { columnsOf: () => [{ id: 'Title', label: 'Titre' }], docTables: () => ({}), addAttribute: async (template, draft) => ({ label: draft.name, tableId: 'Calendrier_Events' }) };
      const hote = createAttributeHost({ I18n, source, getState: () => ({ status: 'ready', tableId: 'Calendrier_Events', agenda: { id: 1, name: 'PUI' } }),
        flash: (key, { vars }) => avis.push(I18n.t(key, vars)) });
      hote.addAttribute.open();
      const fenetre = document.querySelector('#app-attribute-window');
      const sortes = [...fenetre.querySelectorAll('.attr-card')].map(carte => carte.textContent);
      fenetre.querySelector('.attr-card[data-kind="text"], .attr-card:not([aria-disabled="true"])').click();
      const phrase = fenetre.querySelector('.attr-summary').textContent;
      fenetre.querySelector('.attr-card[data-kind="macro"]').click();
      const macro = fenetre.querySelector('.attr-summary').textContent;
      fenetre.querySelector('.attr-card:not([data-kind="macro"]):not([aria-disabled="true"])').click();
      fenetre.querySelector('#attr-name').value = 'Salle';
      fenetre.querySelector('#attr-name').dispatchEvent(new Event('input', { bubbles: true }));
      fenetre.querySelector('.pp-modal-primary').click();
      await new Promise(resolu => setTimeout(resolu, 100));
      return { sortes, phrase, macro, avis };
    });
    assert.ok(textes.sortes.some(texte => texte.includes('Macro-événement')), JSON.stringify(textes.sortes));
    assert.ok(!textes.sortes.some(texte => /Macro(?!-événement)/.test(texte)), 'jamais « Macro » seul');
    assert.match(textes.phrase, /dans les événements de tous les agendas/);
    assert.match(textes.macro, /une table des macro-événements .* dans les événements de tous les agendas/);
    assert.match(textes.avis.join(' '), /créée dans les événements de tous les agendas/);
    for (const texte of [textes.phrase, textes.macro, ...textes.avis]) assert.doesNotMatch(texte, /Calendrier_/, texte);
  });
});
