// Le démarrage d'un calendrier (retour d'Antoine du 10/12/2026 : « il faut grandement améliorer l'onboarding », « Choisissez une colonne pour {role} ») dans un VRAI Grist 1.7.19, sur une
// table comme celle de sa capture (« Notes_GFS » : un texte, un auteur et deux colonnes de date, donc un Début à choisir) : la fenêtre s'ouvre seule en deux étapes (la table, puis Titre et
// Début) et plus la grosse fenêtre « Colonnes et attributs » ; « Afficher le calendrier » sans Début nomme le champ dans le pied et y mène, rien n'est écrit ; avec un Début choisi, l'aperçu
// montre les premières lignes, les réglages s'écrivent en un geste et Annuler les défait ; le démarrage tient dans le cadre du widget ; en anglais, rien ne reste en français ni entre accolades.
// Lancer Grist (`sh test/grist/lancer-grist.sh`), puis `node test/grist/essai-demarrage.cjs`.
const path = require('node:path');
const assert = require('node:assert/strict');
const { demarrer, creerDocument, ouvrir } = require('./labo.cjs');
const { analyserTextes } = require('./recette-libelles.cjs');

const sortie = process.env.CAL_CAPTURES || path.join(__dirname, 'captures');
const resultats = [];
async function essai(nom, fn) {
  try { await fn(); resultats.push(true); process.stdout.write(`ok   ${nom}\n`); } catch (e) { resultats.push(false); process.stdout.write(`FAIL ${nom}\n     ${String(e.message || e.stack).split('\n').slice(0, 14).join(' | ').slice(0, 1400)}\n`); }
}

// Les dates suivent la semaine en cours : le calendrier s'ouvre sur aujourd'hui.
const auj = new Date();
const minuit = Date.UTC(auj.getFullYear(), auj.getMonth(), auj.getDate()) / 1000;
const notes = { id: 'Notes_GFS', colonnes: [{ id: 'Note', type: 'Text' }, { id: 'Auteur', type: 'Text' }, { id: 'Cree_le', type: 'DateTime:Europe/Paris' }, { id: 'Modifie_le', type: 'DateTime:Europe/Paris' }],
  lignes: { Note: ['Point budget', 'Revue du plan', 'Idée en vrac'], Auteur: ['Claire', 'Paul', 'Claire'], Cree_le: [minuit + 9 * 3600, minuit + 11 * 3600, 0], Modifie_le: [0, 0, 0] } };
const contacts = { id: 'Contacts', colonnes: [{ id: 'Nom', type: 'Text' }, { id: 'Courriel', type: 'Text' }], lignes: { Nom: ['Ada'], Courriel: ['ada@exemple.test'] } };

// Les règles des libellés de la recette (T-01 à T-04) sur ce que le démarrage montre : le texte, les infobulles et les noms accessibles, à chaque étape (champs facultatifs dépliés).
// Les noms des tables et des colonnes du document (Notes_GFS, Cree_le…) sont les données de la personne : ils sont retirés avant.
const DONNEES = ['Notes_GFS', 'Contacts', 'Table1', 'Note', 'Auteur', 'Cree_le', 'Modifie_le', 'Nom', 'Courriel', 'Point budget', 'Revue du plan', 'Idée en vrac', 'Claire', 'Paul'];
async function textesDuDemarrage(cadre, etapes) {
  const fenetre = cadre.locator('#app-start-window');
  const lus = [];
  const lire = async ou => {
    const textes = await fenetre.evaluate(racine => [racine.innerText, ...[...racine.querySelectorAll('[title],[aria-label],option')].flatMap(e => [e.getAttribute('title'), e.getAttribute('aria-label'), e.tagName === 'OPTION' ? e.textContent : null])].filter(Boolean), null);
    for (const texte of textes) lus.push({ texte, ou });
  };
  if (await fenetre.locator('.start-tables').count()) { await lire('étape 1'); await fenetre.locator('#start-ok').click(); }
  await fenetre.locator('#start-col-title').waitFor();
  await lire('étape 2');
  if ((await fenetre.locator('#start-more').getAttribute('aria-expanded')) !== 'true') await fenetre.locator('#start-more').click();
  await lire('étape 2, autres colonnes');
  await fenetre.locator('#start-ok').click({ force: true });
  await lire('étape 2, après le refus');
  return lus;
}

(async () => {
  const labo = await demarrer({ largeur: 1100, hauteur: 760 });
  const { page } = labo;
  const shot = nom => page.screenshot({ path: path.join(sortie, `grist-demarrage-${nom}.png`) });
  const attendre = async (fn, ms = 10000) => { const fin = Date.now() + ms; let v; while (Date.now() < fin) { v = await fn().catch(() => null); if (v) return v; await page.waitForTimeout(250); } return v; };
  // Grist garde les réglages du widget en attente : son bouton « Enregistrer » de la vue les écrit dans le document (il ne paraît que si un réglage attend).
  const garderDansGrist = async () => {
    const bouton = page.locator('.test-section-menu-small-btn-save');
    if (!(await bouton.count())) return;
    await bouton.click();
    await page.waitForTimeout(800);
  };
  const reglage = async doc => (await doc.api.table(doc.id, '_grist_Views_section')).map(s => String(s.fields.options || '')).find(o => o.includes('cal_mapping')) ?? null;
  let doc;
  let cadre;
  const fenetre = () => cadre.locator('#app-start-window');

  await essai('le démarrage s\'ouvre seul, à l\'étape de la table : la table de la vue est choisie, Contacts (sans date) est grisée avec sa raison ; « Colonnes et attributs » ne s\'ouvre plus d\'elle-même', async () => {
    doc = await creerDocument(labo, { tables: [notes, contacts], tableWidget: 'Notes_GFS' });
    cadre = await ouvrir(labo, doc);
    await fenetre().locator('.pp-modal-box').waitFor({ state: 'visible' });
    assert.equal(await cadre.locator('#app-setup-window .pp-modal-box').isVisible(), false);
    assert.equal(await fenetre().locator('.start-table[data-table="Notes_GFS"]').getAttribute('aria-checked'), 'true');
    const grise = fenetre().locator('.start-table[data-table="Contacts"]');
    assert.equal(await grise.getAttribute('aria-disabled'), 'true');
    assert.match(await grise.innerText(), /Aucune colonne de date/);
    const texte = await fenetre().innerText();
    assert.ok(!/[{}]|undefined|null/.test(texte), `un trou dans le texte : ${texte}`);
    assert.match(texte, /Où sont vos événements/);
    assert.match(texte, /La table[\s\S]*Les colonnes/, 'les deux étapes sont nommées');
    assert.equal(await reglage(doc), null, 'rien n\'est écrit à l\'ouverture');
    await shot('etape-1');
  });

  await essai('étape 2 : Titre proposé, Début à choisir (deux dates) ; « Afficher le calendrier » sans Début nomme le champ, cerne la liste, y met le clavier, et n\'écrit rien', async () => {
    await fenetre().locator('#start-ok').click();
    await fenetre().locator('#start-col-start').waitFor();
    assert.notEqual(await fenetre().locator('#start-col-title').inputValue(), '', 'un Titre est proposé');
    assert.equal(await fenetre().locator('#start-col-start').inputValue(), '', 'deux colonnes de date : le Début est à choisir');
    assert.equal(await fenetre().locator('#start-ok').getAttribute('aria-disabled'), 'true', 'le bouton est grisé, jamais masqué');
    await fenetre().locator('#start-ok').click({ force: true });
    const pied = fenetre().locator('.app-win-note');
    await attendre(async () => /Début/.test(await pied.innerText()));
    const phrase = await pied.innerText();
    assert.equal(phrase, 'Choisissez une colonne pour le champ « Début ».', phrase);
    assert.ok(!phrase.includes('{'), 'la variable est remplacée');
    assert.equal(await fenetre().locator('#start-col-start').getAttribute('aria-invalid'), 'true');
    assert.equal(await cadre.evaluate(() => document.activeElement?.id), 'start-col-start', 'le clavier est sur le champ à remplir');
    assert.equal(await reglage(doc), null, 'rien n\'est écrit');
    await shot('etape-2-refus');
  });

  await essai('un Début choisi : l\'aperçu montre les premières lignes, « Afficher le calendrier » écrit les réglages en un geste, le calendrier lit la table', async () => {
    // Le Titre proposé (« Auteur » : « Note » est prise par la Description, reconnue par son nom) est changé pour « Note » : un champ requis prend la colonne d'un champ facultatif.
    await fenetre().locator('#start-col-title').selectOption('Note');
    await fenetre().locator('#start-col-start').selectOption('Cree_le');
    await attendre(async () => /Point budget|Revue du plan/.test(await fenetre().innerText()));
    const texte = await fenetre().innerText();
    assert.match(texte, /Point budget/, 'l\'aperçu montre la première ligne');
    assert.match(texte, /2 sur 3|Événements montrés/, 'l\'aperçu compte les lignes datées');
    await shot('etape-2-apercu');
    await fenetre().locator('#start-ok').click();
    await fenetre().locator('.pp-modal-box').waitFor({ state: 'hidden' });
    await cadre.waitForSelector('.cal-evt, .cal-bloc');
    assert.ok(await cadre.locator('.cal-evt, .cal-bloc').filter({ hasText: 'Point budget' }).count() >= 1, 'l\'événement du jour est dans le calendrier');
    await garderDansGrist();
    const options = await reglage(doc);
    assert.ok(options, 'le réglage est écrit au clic « Enregistrer » de Grist');
    const gardes = JSON.parse(JSON.parse(options).customView).widgetOptions;
    assert.equal(gardes.cal_table, 'Notes_GFS');
    assert.equal(gardes.cal_mapping.title, 'Note');
    assert.equal(gardes.cal_mapping.start, 'Cree_le');
    assert.equal(gardes.cal_mapping.description, null, 'la Description a cédé « Note » au Titre : une colonne ne sert pas à deux champs');
    await shot('calendrier-pret');
  });

  await essai('Annuler défait le geste (le calendrier ne lit plus la table) ; Rétablir le refait', async () => {
    await cadre.click('#app-undo');
    const parti = await attendre(async () => (await cadre.locator('.cal-evt, .cal-bloc').count()) === 0);
    assert.ok(parti, 'plus d\'événement');
    await cadre.click('#app-redo');
    await cadre.waitForSelector('.cal-evt, .cal-bloc');
  });

  await essai('« ⋯ › Colonnes et attributs… » reste là, une fois le calendrier prêt : la grosse fenêtre s\'ouvre, avec le Titre et le Début choisis', async () => {
    if (!(await cadre.locator('#side').isVisible())) await cadre.click('#app-side-toggle');
    const tete = cadre.locator('.side-section[data-key="agendas"] .side-head[aria-expanded="false"]');
    if (await tete.count()) await tete.click();
    await cadre.locator('.side-agenda-line .side-more').first().click();
    await cadre.locator('#side-agenda-menu [data-id="columns"]').click();
    await cadre.locator('#app-setup-window .pp-modal-box').waitFor({ state: 'visible' });
    assert.equal(await cadre.locator('#app-setup-window [data-card="role:start"]').getAttribute('data-col'), 'Cree_le');
    await shot('colonnes-et-attributs');
    await page.keyboard.press('Escape');
  });

  await essai('libellés (règles T-01 à T-04) : le démarrage en français n\'a ni mot anglais, ni clé de texte, ni nom technique, ni trou, à chaque étape', async () => {
    const doc4 = await creerDocument(labo, { nom: 'Libelles', tables: [notes, contacts], tableWidget: 'Notes_GFS' });
    const cadre4 = await ouvrir(labo, doc4);
    await cadre4.locator('#app-start-window .pp-modal-box').waitFor({ state: 'visible' });
    const constats = analyserTextes(await textesDuDemarrage(cadre4), { langue: 'fr', donnees: DONNEES });
    assert.deepEqual(constats.map(c => `${c.regle} : ${c.detail}`), []);
  });

  await essai('le démarrage tient dans le cadre du widget (aucune partie coupée), aux deux étapes', async () => {
    const doc2 = await creerDocument(labo, { nom: 'Taille', tables: [notes, contacts], tableWidget: 'Notes_GFS' });
    const cadre2 = await ouvrir(labo, doc2);
    const boite = cadre2.locator('#app-start-window .pp-modal-box');
    await boite.waitFor({ state: 'visible' });
    for (const etape of [1, 2]) {
      const mesures = await cadre2.evaluate(() => {
        const r = document.querySelector('#app-start-window .pp-modal-box').getBoundingClientRect();
        const pied = document.querySelector('#app-start-window .pp-modal-actions').getBoundingClientRect();
        return { haut: r.top, bas: r.bottom, gauche: r.left, droite: r.right, hauteur: innerHeight, largeur: innerWidth, piedBas: pied.bottom };
      });
      assert.ok(mesures.haut >= 0 && mesures.gauche >= 0 && mesures.bas <= mesures.hauteur + 1 && mesures.droite <= mesures.largeur + 1, `étape ${etape} : la fenêtre sort du cadre ${JSON.stringify(mesures)}`);
      assert.ok(mesures.piedBas <= mesures.hauteur + 1, `étape ${etape} : le pied (les boutons) sort du cadre ${JSON.stringify(mesures)}`);
      if (etape === 1) await cadre2.locator('#start-ok').click();
    }
  });

  await essai('en anglais, le démarrage et son refus n\'ont ni mot français ni accolade', async () => {
    const doc3 = await creerDocument(labo, { nom: 'Anglais', tables: [notes, contacts], tableWidget: 'Notes_GFS' });
    await page.evaluate(() => {}); // la page du labo ; la langue est gardée par le cadre de l'app
    const cadre3 = await ouvrir(labo, doc3);
    await cadre3.locator('#app-start-window .pp-modal-box').waitFor({ state: 'visible' });
    await cadre3.evaluate(() => { try { localStorage.setItem('cal_lang', 'en'); } catch (e) { /* le stockage est refusé : la langue reste celle de Grist */ } });
    await page.reload();
    const cadre3b = await (async () => { for (let i = 0; i < 50; i++) { const f = page.frames().find(x => x.url().startsWith(new URL(labo.widget).origin)); if (f) return f; await page.waitForTimeout(200); } })();
    const f3 = cadre3b.locator('#app-start-window');
    await f3.locator('.pp-modal-box').waitFor({ state: 'visible' });
    const un = await f3.innerText();
    assert.match(un, /Where are your events/);
    await f3.locator('#start-ok').click();
    await f3.locator('#start-col-start').waitFor();
    await f3.locator('#start-ok').click({ force: true });
    const pied = f3.locator('.app-win-note');
    await attendre(async () => /Start/.test(await pied.innerText()));
    const phrase = await pied.innerText();
    assert.equal(phrase, 'Choose a column for the "Start" field.', phrase);
    const deux = await f3.innerText();
    assert.ok(!/[{}]|undefined/.test(deux), deux);
    assert.ok(!/Afficher|Suivant|Retour|Choisissez|colonne/.test(deux), `du français reste : ${deux}`);
    await shot('anglais');
    // Les règles des libellés, en anglais : aucun mot français, aucune clé, aucun trou, à chaque étape.
    const constatsEn = analyserTextes(await textesDuDemarrage(cadre3b), { langue: 'en', donnees: DONNEES });
    assert.deepEqual(constatsEn.map(c => `${c.regle} : ${c.detail}`), []);
    await cadre3b.evaluate(() => { try { localStorage.removeItem('cal_lang'); } catch (e) { /* idem */ } });
  });

  await essai('aucune violation de la politique de sécurité', async () => {
    assert.deepEqual(labo.violations, []);
  });

  await labo.fermer();
  const echecs = resultats.filter(r => !r).length;
  process.stdout.write(`\n${resultats.length - echecs}/${resultats.length} essais passés\n`);
  process.exit(echecs ? 1 : 0);
})();
