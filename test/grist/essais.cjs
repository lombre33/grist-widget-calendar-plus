// Essais de Calendrier+ dans un vrai Grist (voir labo.cjs). Lancer d'abord `./test/grist/lancer-grist.sh`, puis `node test/grist/essais.cjs`.
//   CAL_ESSAIS="glisser,ajout" ne lance que les essais dont le nom contient l'un de ces mots. Au premier passage à froid, un essai peut dépasser son délai : le rejouer avant de conclure.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { demarrer, creerDocument, ouvrir, nouvelAttribut, passerDemarrage } = require('./labo.cjs');

const sortie = process.env.CAL_CAPTURES || path.join(__dirname, 'captures');
fs.mkdirSync(sortie, { recursive: true });
const filtre = (process.env.CAL_ESSAIS || '').split(',').map(x => x.trim()).filter(Boolean);
const resultats = [];
// Ce que le démarrage a choisi (0.88.0) : la table de l'étape 1, ou la colonne d'un rôle de l'étape 2 (les facultatifs se déplient au besoin). Le type (couleur) n'est plus du démarrage :
// c'est l'attribut qui « sert de type », réglé dans « Colonnes et attributs ».
const choisi = async (cadre, role) => {
  const fenetre = cadre.locator('#app-start-window');
  if (role === 'table') return fenetre.locator('.start-table[aria-checked="true"]').getAttribute('data-table');
  if (!(await fenetre.locator('#start-col-title').count())) await fenetre.locator('#start-ok').click();
  if (!(await fenetre.locator(`#start-col-${role}`).count())) await fenetre.locator('#start-more').click();
  return fenetre.locator(`#start-col-${role}`).inputValue();
};
// La teinte (degrés) et la saturation d'une couleur #rrggbb, pour comparer le fond ravivé d'un bloc au pastel de Grist.
const rvb = hex => [1, 3, 5].map(i => parseInt(hex.replace('#', '').padEnd(6, '0').slice(i - 1, i + 1), 16) / 255);
const teinteDe = hex => { const [r, g, b] = rvb(hex); const max = Math.max(r, g, b); const d = max - Math.min(r, g, b); if (!d) return 0; const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4; return (h * 60 + 360) % 360; };
const saturationDe = hex => { const [r, g, b] = rvb(hex); const max = Math.max(r, g, b); return max ? (max - Math.min(r, g, b)) / max : 0; };
const innerWidthOf = largeur => (largeur >= 900 ? 'push' : 'over');
async function essai(nom, fn) {
  if (filtre.length && !filtre.some(m => nom.includes(m))) return;
  try { await fn(); resultats.push(true); process.stdout.write(`ok   ${nom}\n`); } catch (e) { resultats.push(false); process.stdout.write(`FAIL ${nom}\n     ${String(e.message).split('\n').slice(0, 14).join(' | ').slice(0, 1500)}\n`); }
}

// Les dates suivent la semaine en cours : le calendrier s'ouvre sur aujourd'hui.
const JOUR = 86400;
const auj = new Date();
const lundi = Date.UTC(auj.getFullYear(), auj.getMonth(), auj.getDate()) / 1000 - ((auj.getDay() + 6) % 7) * JOUR;
const iso = s => new Date(s * 1000).toISOString().slice(0, 10);
const evenements = {
  id: 'Evenements',
  colonnes: [
    { id: 'Titre', type: 'Text' }, { id: 'Debut', type: 'Date' }, { id: 'Fin', type: 'Date' },
    { id: 'Type', type: 'Choice', widgetOptions: { choices: ['Réunion', 'Congé'], choiceOptions: { 'Réunion': { fillColor: '#C8E6C9', textColor: '#1B5E20' } } } },
    { id: 'Qui', type: 'Ref:Gens' }, { id: 'Heure', type: 'DateTime:Europe/Paris' }, { id: 'Note', type: 'Text' },
  ],
  lignes: {
    Titre: ['Atelier', 'Congés', 'Sans date'],
    Debut: [lundi + JOUR, lundi + 2 * JOUR, null],
    Fin: [lundi + 2 * JOUR, null, null],
    Type: ['Réunion', 'Congé', null],
    Qui: [1, 0, 0],
    Heure: [lundi + JOUR + 8 * 3600 + 1800, null, null],
    Note: ['garder', 'garder', 'garder'],
  },
};
const gens = { id: 'Gens', colonnes: [{ id: 'Nom', type: 'Text' }], lignes: { Nom: ['Ada'] } };
// Le lot D : un programme à heures, sa catégorie (la colonne des couleurs) et son lieu en Référence vers une table de salles.
const salles = { id: 'Salles', colonnes: [{ id: 'Nom', type: 'Text' }], lignes: { Nom: ['Salle Turing', 'Amphi B'] } };
// Le lot C : une table à heures (DateTime au fuseau de Paris, Début et Fin), pour la grille, la bulle de création, étirer et Annuler / Rétablir.
const decalageParis = s => { const d = new Date(s * 1000); return (new Date(d.toLocaleString('en-US', { timeZone: 'Europe/Paris' })) - new Date(d.toLocaleString('en-US', { timeZone: 'UTC' }))) / 1000; };
const paris = (jour, h, m = 0) => jour + h * 3600 + m * 60 - decalageParis(jour + h * 3600);
const rdv = {
  id: 'Rdv',
  colonnes: [
    { id: 'Titre', type: 'Text' }, { id: 'Debut', type: 'DateTime:Europe/Paris' }, { id: 'Fin', type: 'DateTime:Europe/Paris' },
    { id: 'Type', type: 'Choice', widgetOptions: { choices: ['Réunion', 'Congé'], choiceOptions: { 'Réunion': { fillColor: '#C8E6C9', textColor: '#1B5E20' } } } },
    { id: 'Note', type: 'Text' },
  ],
  lignes: { Titre: ['Point', 'Bilan'], Debut: [paris(lundi + JOUR, 10), paris(lundi + 2 * JOUR, 15)], Fin: [paris(lundi + JOUR, 11), paris(lundi + 2 * JOUR, 16)], Type: ['Réunion', null], Note: ['garder', 'garder'] },
};
// Le volet de gauche : une rubrique par colonne à liste de valeurs (Choix, Choix multiple, Référence, Liste de références, Oui / non).
const equipe = { id: 'Equipe', colonnes: [{ id: 'Nom', type: 'Text' }], lignes: { Nom: ['Lin', 'Ada'] } };
const agenda = {
  id: 'Agenda',
  colonnes: [
    { id: 'Titre', type: 'Text' }, { id: 'Debut', type: 'Date' },
    { id: 'Type', type: 'Choice', widgetOptions: { choices: ['Réunion', 'Congé'], choiceOptions: { 'Réunion': { fillColor: '#C8E6C9', textColor: '#1B5E20' } } } },
    { id: 'Public', type: 'ChoiceList', widgetOptions: { choices: ['Étudiants', 'Recherche'] } },
    { id: 'Membres', type: 'RefList:Equipe' }, { id: 'Valide', type: 'Bool' }, { id: 'Note', type: 'Text' },
  ],
  lignes: {
    Titre: ['Atelier', 'Congés', 'À placer'],
    Debut: [lundi + JOUR, lundi + 2 * JOUR, null],
    Type: ['Réunion', 'Congé', null],
    Public: [['L', 'Étudiants', 'Recherche'], ['L', 'Recherche'], null],
    Membres: [['L', 1, 2], ['L', 2], null],
    Valide: [true, false, false],
    Note: ['garder', 'garder', 'garder'],
  },
};

(async () => {
  const labo = await demarrer({ largeur: 1100, hauteur: 700 });
  const { page } = labo;
  const shot = nom => page.screenshot({ path: path.join(sortie, `grist-${nom}.png`) });
  const ouvrirCal = async (options = {}) => {
    const doc = await creerDocument(labo, { tables: [gens, evenements], tableWidget: 'Evenements', ...options });
    const cadre = await ouvrir(labo, doc);
    await cadre.waitForSelector('.app-bar');
    return { doc, cadre };
  };
  // Une ligne lue dans Grist jusqu'à ce qu'elle ait la forme attendue (les écritures passent par l'API des widgets, un temps après le geste).
  const attendreLigne = async (doc, table, trouver, forme = ligne => Boolean(ligne)) => {
    let ligne;
    for (let i = 0; i < 40; i++) {
      ligne = (await doc.api.table(doc.id, table)).find(trouver);
      if (forme(ligne)) return ligne;
      await page.waitForTimeout(250);
    }
    return ligne;
  };
  const vueSemaine = async cadre => {
    await cadre.click('#app-views');
    await cadre.locator('#app-views-menu [role="menuitem"]', { hasText: 'Semaine' }).click();
    await cadre.waitForSelector('.cal-colonne');
  };
  // Depuis la 0.88.0 l'ouverture sans réglage est le démarrage (table, puis Titre et Début), plus « Colonnes et attributs » : `enregistrer` le traverse avec ce que l'app a reconnu.
  const enregistrer = async (cadre, options) => {
    await passerDemarrage(cadre, options);
    // Une pastille (Mois) ou un bloc (Semaine, Jour) : la vue choisie reste d'une ouverture à l'autre (cal_view).
    await cadre.waitForSelector('.cal-evt, .cal-bloc');
  };
  // Grist garde les réglages du widget en attente : son bouton « Enregistrer » de la vue les écrit dans le document.
  // Le bouton « Enregistrer » de Grist ne paraît que si un réglage de la vue attend : Calendrier+ garde les siens lui-même (contrainte d'Antoine du 03/12).
  const garderDansGrist = async () => {
    const bouton = page.locator('.test-section-menu-small-btn-save');
    if (!(await bouton.count())) return;
    await bouton.click();
    await page.waitForTimeout(800);
  };

  await essai('premier lancement : le démarrage s\'ouvre avec la table et les colonnes reconnues, rien n\'est écrit avant « Afficher le calendrier »', async () => {
    const { doc, cadre } = await ouvrirCal();
    await cadre.waitForSelector('#app-start-window .pp-modal-box', { state: 'visible' });
    assert.equal(await cadre.locator('#app-setup-window .pp-modal-box').isVisible(), false, 'la grosse fenêtre ne s\'ouvre plus d\'elle-même');
    assert.deepEqual([await choisi(cadre, 'table'), await choisi(cadre, 'title'), await choisi(cadre, 'start'), await choisi(cadre, 'end'), await choisi(cadre, 'place'), await choisi(cadre, 'person')], ['Evenements', 'Titre', 'Debut', 'Fin', '', 'Qui']);
    assert.equal(await cadre.locator('#start-col-start option[value="Note"]').getAttribute('disabled') !== null, true, 'une colonne de texte est grisée pour Début, pas retirée');
    const sections = await doc.api.table(doc.id, '_grist_Views_section');
    assert.ok(!sections.some(s => String(s.fields.options || '').includes('cal_mapping')), 'aucun réglage écrit à l\'ouverture');
    await shot('colonnes');
    await cadre.click('#start-ok');
    await cadre.waitForSelector('#app-start-window .pp-modal-box', { state: 'hidden' });
    await cadre.waitForSelector('.cal-evt, .cal-bloc');
    // Ce Grist laisse le widget écrire ses réglages lui-même (keptInView) : l'avis le dit en une phrase, sans demander le « Enregistrer » de Grist ; sinon il l'ajoute.
    assert.match(await cadre.locator('.app-notice').innerText(), /Calendrier prêt : il lit la table « Evenements »/);
    await garderDansGrist();
    const apres = await doc.api.table(doc.id, '_grist_Views_section');
    assert.ok(apres.some(s => String(s.fields.options || '').includes('cal_mapping')), 'le réglage est écrit dans la vue');
  });

  await essai('lecture : jours, fin incluse, couleur du choix, personne de la référence, plateau « Sans date » ; rouvert, le réglage tient', async () => {
    const { doc, cadre } = await ouvrirCal();
    await enregistrer(cadre);
    await garderDansGrist();
    const atelier = cadre.locator('.cal-evt', { hasText: 'Atelier' }).first();
    await atelier.waitFor();
    const fond = await atelier.evaluate(e => getComputedStyle(e).getPropertyValue('--cal-fond').trim());
    // Depuis la 0.72.0 (retour d'Antoine du 03/12 : « les couleurs des blocs sont un peu ternes », app/side/vivid.js), le bloc garde la TEINTE du choix de Grist (#C8E6C9, un vert) mais son fond est ravivé.
    assert.ok(Math.abs(teinteDe(fond) - teinteDe('#C8E6C9')) < 8, `la teinte du choix dans Grist, ravivée : ${fond}`);
    assert.ok(saturationDe(fond) > saturationDe('#C8E6C9'), `le fond est plus franc que le pastel de Grist : ${fond}`);
    assert.ok(await cadre.locator('.cal-evt', { hasText: 'Congés' }).count() > 0);
    assert.equal(await cadre.locator('#app-undated .app-bar-count').innerText(), '1', '« Sans date » : une ligne sans date');
    await shot('mois');
    const cadre2 = await ouvrir(labo, doc);
    await cadre2.waitForSelector('.cal-evt');
    assert.equal(await cadre2.locator('#app-setup-window .pp-modal-box').isVisible().catch(() => false), false, 'pas de fenêtre au second lancement');
  });

  await essai('glisser : Début et Fin décalés du même écart, rien d\'autre n\'est écrit', async () => {
    const { doc, cadre } = await ouvrirCal();
    await enregistrer(cadre);
    const cible = cadre.locator(`.cal-fond[data-jour="${iso(lundi + 4 * JOUR)}"]`);
    await cadre.locator('.cal-evt', { hasText: 'Atelier' }).first().dragTo(cible);
    let ligne;
    for (let i = 0; i < 40; i++) {
      ligne = (await doc.api.table(doc.id, 'Evenements')).find(r => r.fields.Titre === 'Atelier');
      if (ligne.fields.Debut !== lundi + JOUR) break;
      await page.waitForTimeout(250);
    }
    assert.equal(ligne.fields.Debut, lundi + 4 * JOUR);
    assert.equal(ligne.fields.Fin, lundi + 5 * JOUR);
    assert.equal(ligne.fields.Note, 'garder');
    assert.equal(ligne.fields.Type, 'Réunion');
    // Annuler rend Début et Fin d'avant ; Rétablir refait le déplacement.
    await cadre.locator('.app-notice', { hasText: /« Atelier » déplacé au/ }).waitFor();
    await cadre.click('#app-undo');
    ligne = await attendreLigne(doc, 'Evenements', r => r.fields.Titre === 'Atelier', r => r.fields.Debut === lundi + JOUR);
    assert.deepEqual([ligne.fields.Debut, ligne.fields.Fin], [lundi + JOUR, lundi + 2 * JOUR]);
    await cadre.click('#app-redo');
    ligne = await attendreLigne(doc, 'Evenements', r => r.fields.Titre === 'Atelier', r => r.fields.Debut === lundi + 4 * JOUR);
    assert.deepEqual([ligne.fields.Debut, ligne.fields.Fin], [lundi + 4 * JOUR, lundi + 5 * JOUR]);
  });

  await essai('créer depuis le Mois : la bulle écrit une ligne neuve avec son titre et son jour, rien d\'autre', async () => {
    const { doc, cadre } = await ouvrirCal();
    await enregistrer(cadre);
    await cadre.locator(`.cal-fond[data-jour="${iso(lundi + 3 * JOUR)}"]`).click({ position: { x: 20, y: 60 } });
    await cadre.locator('.app-create-title').fill('Revue');
    assert.match(await cadre.locator('.app-create-note').innerText(), /table Evenements/);
    await cadre.locator('.app-create-title').press('Enter');
    const ligne = await attendreLigne(doc, 'Evenements', r => r.fields.Titre === 'Revue');
    assert.ok(ligne, 'la ligne est créée');
    assert.equal(ligne.fields.Debut, lundi + 3 * JOUR);
    assert.equal(ligne.fields.Fin, null);
    await cadre.locator('.cal-evt', { hasText: 'Revue' }).first().waitFor();
  });

  await essai('DateTime : l\'heure du fuseau de la colonne (9 h 30 à Paris pour 8 h 30 UTC en hiver, 10 h 30 en été)', async () => {
    const { doc, cadre } = await ouvrirCal();
    // La Fin ôtée, le Début pris sur la colonne « Heure » (DateTime) : posés dans le démarrage, avant « Afficher le calendrier ».
    await passerDemarrage(cadre, { colonnes: { start: 'Heure', end: '' } });
    const atelier = cadre.locator('.cal-evt', { hasText: 'Atelier' }).first();
    await atelier.waitFor();
    const texte = await atelier.innerText();
    // 8 h 30 UTC, lue à Paris : 9 h 30 en hiver, 10 h 30 en été.
    const attendu = new Date((lundi + JOUR + 8 * 3600 + 1800) * 1000).toLocaleString('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' });
    const [hh, mm] = attendu.split(':');
    assert.ok(new RegExp(`0?${Number(hh)}\\s?[:h]\\s?${mm}`).test(texte), `${texte} ne montre pas ${attendu}`);
    assert.ok(doc);
  });

  await essai('accès « Lire la table » seulement : l\'avis demande l\'accès complet, rien n\'est écrit', async () => {
    const { cadre } = await ouvrirCal({ acces: 'read table' });
    await cadre.waitForSelector('.app-notice:not([hidden])');
    assert.match(await cadre.locator('.app-notice').innerText(), /accès complet/i);
    assert.equal(await cadre.locator('#app-create').getAttribute('aria-disabled'), 'true', '« + » grisé, jamais masqué');
    assert.match(await cadre.locator('#app-create').getAttribute('title'), /accès complet/i);
    await shot('acces');
  });

  await essai('volet : une rubrique par colonne à liste de valeurs, avec les choix de Grist ; cocher filtre le calendrier et n\'écrit rien', async () => {
    const doc = await creerDocument(labo, { tables: [equipe, agenda], tableWidget: 'Agenda' });
    const cadre = await ouvrir(labo, doc);
    await enregistrer(cadre);
    // Ce que Grist envoie pour ces colonnes (fetchTable de l'API des widgets) : la forme que lit app/side/attributes.js (cellKeys).
    const brut = await cadre.evaluate(() => grist.docApi.fetchTable('Agenda'));
    assert.deepEqual(brut.Public, [['L', 'Étudiants', 'Recherche'], ['L', 'Recherche'], null]);
    assert.deepEqual(brut.Membres, [['L', 1, 2], ['L', 2], null]);
    assert.deepEqual(brut.Valide, [true, false, false]);
    assert.deepEqual(brut.Type, ['Réunion', 'Congé', null]);
    // Le cadre du widget fait moins de 900 px dans la page de Grist : le volet commence fermé, par-dessus le calendrier.
    assert.equal(await cadre.evaluate(() => document.getElementById('app').dataset.sideMode), innerWidthOf(await cadre.evaluate(() => innerWidth)));
    if (await cadre.locator('#side').isHidden()) await cadre.click('#app-side-toggle');
    await cadre.waitForSelector('#side:not([hidden]) .side-section[data-key="attr:Membres"]');
    const cases = async col => cadre.locator(`.side-section[data-key="attr:${col}"] .side-row .side-label`).allInnerTexts();
    assert.deepEqual(await cases('Type'), ['Réunion', 'Congé', 'Sans valeur']);
    assert.deepEqual(await cases('Public'), ['Étudiants', 'Recherche', 'Sans valeur']);
    assert.deepEqual(await cases('Membres'), ['Ada', 'Lin', 'Sans valeur'], 'le texte des lignes citées, par ordre alphabétique');
    assert.deepEqual(await cases('Valide'), ['Oui', 'Non']);
    assert.equal(await cadre.locator('.side-section[data-key="attr:Note"]').count(), 0, 'une colonne de texte ne fait pas de rubrique');
    const teinte = await cadre.locator('.side-section[data-key="attr:Type"] .side-check').first().evaluate(e => e.style.getPropertyValue('--side-swatch'));
    assert.equal(teinte.toLowerCase(), '#c8e6c9', 'la couleur du choix dans Grist');
    // La ligne de l'agenda dit son nom (le nombre de lignes n'y est plus depuis les lignes d'agendas de la 0.82.0).
    assert.deepEqual(await cadre.locator('.side-section[data-key="agendas"] .side-agenda-line .side-label').allInnerTexts(), ['Agenda']);
    const avant = await doc.api.actionsFaites(doc.id);
    await cadre.locator('.side-section[data-key="attr:Public"] .side-row', { hasText: 'Étudiants' }).click();
    assert.equal(await cadre.locator('.cal-evt', { hasText: 'Congés' }).count(), 0);
    assert.ok(await cadre.locator('.cal-evt', { hasText: 'Atelier' }).count() > 0);
    assert.equal(await cadre.locator('#app-undated .app-bar-count').innerText(), '0');
    await cadre.locator('.side-section[data-key="attr:Membres"] .side-row', { hasText: 'Lin' }).click();
    assert.ok(await cadre.locator('.cal-evt', { hasText: 'Atelier' }).count() > 0, 'ET entre rubriques : Atelier a Lin et Étudiants');
    await cadre.locator('.side-section[data-key="attr:Valide"] .side-row', { hasText: 'Non' }).click();
    assert.equal(await cadre.locator('.cal-evt').count(), 0);
    await shot('volet');
    await cadre.locator('.side-clear').click();
    assert.ok(await cadre.locator('.cal-evt', { hasText: 'Congés' }).count() > 0);
    assert.deepEqual(await doc.api.actionsFaites(doc.id), avant, 'filtrer n\'écrit rien dans le document');
  });

  // 0.78.0 : « Nouvel attribut » n'est plus dans la roue ni au pied du volet ; il est dans « Colonnes et attributs… », au « ⋯ » de l'agenda (règle d'Antoine du 04/12).
  await essai('attribut : « ⋯ › Colonnes et attributs › Nouvel attribut » crée la colonne et sa rubrique ; « Annuler » la retire tant qu\'elle est vide', async () => {
    const doc = await creerDocument(labo, { tables: [equipe, agenda], tableWidget: 'Agenda' });
    const cadre = await ouvrir(labo, doc);
    await enregistrer(cadre);
    await garderDansGrist();
    await cadre.click('#app-settings');
    const roue = await cadre.locator('#app-settings-menu [role^="menuitem"]').evaluateAll(els => els.map(e => e.dataset.id));
    assert.ok(!roue.includes('columns') && !roue.includes('attribute'), `la roue ne porte que le général : ${JSON.stringify(roue)}`);
    await page.keyboard.press('Escape');
    if (await cadre.locator('#side').isHidden()) await cadre.click('#app-side-toggle');
    assert.equal(await cadre.locator('.side-add-line').count(), 0, 'plus de « + Ajouter un attribut » au pied du volet');
    const fenetre = await nouvelAttribut(cadre);
    assert.equal(await fenetre.locator('.setup-detail .attr-card').count(), 12, 'douze sortes');
    for (const sorte of ['person', 'place']) assert.equal(await fenetre.locator(`.setup-detail .attr-card[data-kind="${sorte}"]`).getAttribute('aria-disabled'), 'true', `${sorte} grisé sans GFS, jamais retiré`);
    await nouvelAttribut(cadre, { sorte: 'tag', nom: 'Type' });
    await fenetre.locator('.pp-modal-primary').click({ force: true });
    assert.match(await fenetre.locator('.app-win-note.is-error[role="alert"]').innerText(), /existe déjà/);
    await nouvelAttribut(cadre, { ici: true, nom: 'Public visé', valeurs: ['Étudiants', 'Chercheurs'] });
    await shot('attribut');
    await fenetre.locator('.pp-modal-primary').click();
    await fenetre.locator('.pp-modal-box').waitFor({ state: 'hidden', timeout: 30000 });
    const colonne = (await doc.api.colonnes(doc.id, 'Agenda')).find(c => c.id === 'Public_vise');
    assert.ok(colonne, `la colonne est créée : ${JSON.stringify((await doc.api.colonnes(doc.id, 'Agenda')).map(c => c.id))}`);
    assert.equal(colonne.fields.type, 'ChoiceList');
    assert.equal(colonne.fields.label, 'Public visé');
    assert.equal(colonne.fields.isFormula, false);
    assert.deepEqual(JSON.parse(colonne.fields.widgetOptions).choices, ['Étudiants', 'Chercheurs']);
    if (await cadre.locator('#side').isHidden()) await cadre.click('#app-side-toggle');
    // Encore vide, l'attribut n'a pas de rubrique : il est nommé sous les rubriques (« Sans valeur pour l'instant : Public visé »).
    const vide = cadre.locator('#side', { hasText: /Sans valeur pour l'instant : .*Public visé/ });
    await vide.waitFor();
    await cadre.click('#app-undo');
    for (let i = 0; i < 40 && (await doc.api.colonnes(doc.id, 'Agenda')).some(c => c.id === 'Public_vise'); i++) await page.waitForTimeout(250);
    assert.equal((await doc.api.colonnes(doc.id, 'Agenda')).some(c => c.id === 'Public_vise'), false, '« Annuler » retire la colonne restée vide');
    await vide.waitFor({ state: 'detached' });
  });

  await essai('attribut : une valeur écrite depuis protège la colonne de « Annuler » ; « Retirer l\'attribut » ne touche pas la colonne et passe par « Enregistrer » de Grist', async () => {
    const doc = await creerDocument(labo, { tables: [equipe, agenda], tableWidget: 'Agenda' });
    const cadre = await ouvrir(labo, doc);
    await enregistrer(cadre);
    await garderDansGrist();
    await nouvelAttribut(cadre, { sorte: 'bool', enregistrer: true });
    assert.ok((await doc.api.colonnes(doc.id, 'Agenda')).some(c => c.id === 'Accessible' && c.fields.type === 'Bool'));
    await doc.api.actions(doc.id, [['UpdateRecord', 'Agenda', 1, { Accessible: true }]]);
    await page.waitForTimeout(500);
    await cadre.click('#app-undo');
    await cadre.locator('.app-notice', { hasText: 'déjà des valeurs' }).waitFor();
    assert.ok((await doc.api.colonnes(doc.id, 'Agenda')).some(c => c.id === 'Accessible'), 'la colonne et sa valeur restent');
    if (await cadre.locator('#side').isHidden()) await cadre.click('#app-side-toggle');
    const avant = (await doc.api.colonnes(doc.id, 'Agenda')).map(c => c.id);
    await cadre.click('.side-section[data-key="attr:Membres"] .side-more');
    await cadre.click('#side-rubric-menu [data-id="remove"]');
    await cadre.locator('.side-section[data-key="attr:Membres"]').waitFor({ state: 'detached' });
    assert.match(await cadre.locator('.app-notice').innerText(), /la colonne reste dans Grist/);
    assert.deepEqual((await doc.api.colonnes(doc.id, 'Agenda')).map(c => c.id), avant, 'aucune colonne ne change');
    await garderDansGrist();
    const sections = await doc.api.table(doc.id, '_grist_Views_section');
    const gardees = sections.map(x => String(x.fields.options || '')).find(o => o.includes('cal_attributes'));
    assert.ok(gardees, 'la liste des rubriques est écrite au clic « Enregistrer » de Grist');
    assert.ok(gardees.includes('Accessible') && !gardees.includes('Membres'), gardees.slice(0, 300));
  });

  // Lot C, sur une table à heures (DateTime au fuseau de Paris).
  const ouvrirRdv = async () => {
    const doc = await creerDocument(labo, { tables: [rdv] });
    const cadre = await ouvrir(labo, doc);
    await cadre.waitForSelector('.app-bar');
    await enregistrer(cadre);
    await vueSemaine(cadre);
    return { doc, cadre };
  };

  await essai('créer dans la grille : 14 h jeudi, 30 min, « Réunion » ; Début et Fin au fuseau de la colonne, Type écrit, rien d\'autre ; Annuler retire la ligne, Rétablir la rend sous le même id', async () => {
    const { doc, cadre } = await ouvrirRdv();
    const jeudi = cadre.locator(`.cal-colonne[data-jour="${iso(lundi + 3 * JOUR)}"]`);
    // La grille va de 8 h à 20 h : 14 h est à la moitié ; on la fait défiler jusque-là avant de cliquer.
    await cadre.locator('.cal-heures').evaluate(e => { e.scrollTop = e.scrollHeight / 2 - e.clientHeight / 2; });
    const boite = await jeudi.boundingBox();
    await jeudi.click({ position: { x: boite.width / 2, y: (6.1 / 12) * boite.height } });
    const bulle = cadre.locator('.app-create');
    await bulle.waitFor();
    assert.equal(await cadre.locator('.cal-fantome').count(), 1);
    // Le jour et les heures sont des champs depuis le retour du 04/12 (point 10 : « on ne peut pas changer la date ») : on lit leurs valeurs, pas leur texte.
    assert.equal(await bulle.locator('.app-date-weekday').first().innerText(), 'jeudi');
    assert.deepEqual([await bulle.locator('.app-time-start').inputValue(), await bulle.locator('.app-time-end').inputValue()], ['14:00', '15:00']);
    await bulle.locator('.app-chip', { hasText: /^30 min$/ }).click();
    await bulle.locator('.app-chip', { hasText: 'Réunion' }).click();
    await cadre.locator('.app-create-title').fill('Revue labo');
    await shot('creation');
    await cadre.locator('.app-create-title').press('Enter');
    let ligne = await attendreLigne(doc, 'Rdv', r => r.fields.Titre === 'Revue labo');
    assert.ok(ligne, 'la ligne est créée');
    assert.equal(ligne.fields.Debut, paris(lundi + 3 * JOUR, 14), 'Début : 14 h à Paris');
    assert.equal(ligne.fields.Fin, paris(lundi + 3 * JOUR, 14, 30), 'Fin : 14 h 30 à Paris');
    assert.equal(ligne.fields.Type, 'Réunion');
    assert.ok([null, ''].includes(ligne.fields.Note), 'Note n\'est pas écrite');
    await cadre.locator('.cal-bloc', { hasText: 'Revue labo' }).waitFor();
    await cadre.locator('.app-notice', { hasText: /« Revue labo » ajouté dans la table Rdv/ }).waitFor();
    const id = ligne.id;
    await cadre.click('#app-undo');
    ligne = await attendreLigne(doc, 'Rdv', r => r.fields.Titre === 'Revue labo', r => !r);
    assert.equal(ligne, undefined, 'Annuler retire la ligne créée');
    await cadre.click('#app-redo');
    ligne = await attendreLigne(doc, 'Rdv', r => r.fields.Titre === 'Revue labo');
    assert.equal(ligne?.id, id, 'Rétablir la rend sous le même id');
    assert.equal(ligne.fields.Debut, paris(lundi + 3 * JOUR, 14));
  });

  await essai('étirer au clavier : Maj+↓ écrit la Fin un quart d\'heure plus tard, Début inchangé ; Annuler rend la Fin, mais jamais une Fin changée depuis dans Grist', async () => {
    const { doc, cadre } = await ouvrirRdv();
    await cadre.locator('.cal-bloc', { hasText: 'Point' }).focus();
    await cadre.locator('.cal-bloc', { hasText: 'Point' }).press('Shift+ArrowDown');
    let ligne = await attendreLigne(doc, 'Rdv', r => r.id === 1, r => r.fields.Fin !== paris(lundi + JOUR, 11));
    assert.deepEqual([ligne.fields.Debut, ligne.fields.Fin], [paris(lundi + JOUR, 10), paris(lundi + JOUR, 11, 15)]);
    await cadre.locator('.app-notice', { hasText: /« Point » finit le .*11\sh\s15/ }).waitFor();
    await cadre.click('#app-undo');
    ligne = await attendreLigne(doc, 'Rdv', r => r.id === 1, r => r.fields.Fin === paris(lundi + JOUR, 11));
    assert.equal(ligne.fields.Fin, paris(lundi + JOUR, 11));
    assert.equal(ligne.fields.Note, 'garder');
    // Une Fin changée depuis dans Grist n'est jamais écrasée par Annuler : rien ne s'écrit, l'avis dit pourquoi.
    await cadre.locator('.cal-bloc', { hasText: 'Point' }).press('Shift+ArrowDown');
    await attendreLigne(doc, 'Rdv', r => r.id === 1, r => r.fields.Fin === paris(lundi + JOUR, 11, 15));
    await doc.api.actions(doc.id, [['UpdateRecord', 'Rdv', 1, { Fin: paris(lundi + JOUR, 11, 45) }]]);
    await cadre.locator('.cal-bloc', { hasText: 'Point' }).locator('.cal-heure', { hasText: /11\sh\s45/ }).waitFor();
    await cadre.click('#app-undo');
    await cadre.locator('.app-notice', { hasText: 'La ligne a changé depuis dans Grist' }).waitFor();
    await page.waitForTimeout(500);
    assert.equal((await doc.api.table(doc.id, 'Rdv')).find(r => r.id === 1).fields.Fin, paris(lundi + JOUR, 11, 45), 'la Fin écrite dans Grist reste');
  });

  await essai('la fiche en bulle : titre, heures au fuseau de la colonne, agenda et sorte ; « Afficher dans Grist » sélectionne la ligne et ferme la bulle', async () => {
    const { cadre } = await ouvrirRdv();
    // Les lignes que Grist dit sélectionnées au widget (l'API des widgets envoie `rowId` quand le curseur bouge) : un écouteur de plus, celui de l'app reste.
    await cadre.evaluate(() => { window.labSelection = []; grist.on('message', m => { if (m.rowId) window.labSelection.push(m.rowId); }); });
    await cadre.locator('.cal-bloc', { hasText: 'Bilan' }).click();
    await cadre.locator('.app-bubble[role="dialog"]').waitFor();
    assert.equal(await cadre.locator('.app-bubble-title').innerText(), 'Bilan');
    await cadre.locator('.app-bubble [data-tool="x"]').click();
    await cadre.locator('.cal-bloc', { hasText: 'Point' }).click();
    const bulle = cadre.locator('.app-bubble[role="dialog"]');
    await bulle.waitFor();
    assert.equal(await bulle.locator('.app-bubble-title').innerText(), 'Point');
    assert.match(await bulle.locator('.app-bubble-when-text').innerText(), /^mardi \d+ décembre 2026/);
    assert.deepEqual([await bulle.locator('.app-time-start').inputValue(), await bulle.locator('.app-time-end').inputValue()], ['10:00', '11:00'], 'les heures de la colonne, en champs');
    assert.match(await bulle.innerText(), /Réunion · Rdv/, 'le bandeau de la fiche D : la sorte, puis l\'agenda');
    await shot('fiche');
    // Ouvrir la fiche sélectionne déjà la ligne dans Grist ; « Modifier » (qui ne faisait que cela) a quitté le pied le 04/12.
    await cadre.waitForFunction(() => window.labSelection.includes(2));
    await bulle.locator('[data-tool="x"]').click();
  });

  const choisirVue = async (cadre, nom) => {
    await cadre.click('#app-views');
    await cadre.locator('#app-views-menu [role="menuitem"]', { hasText: nom }).click();
  };

  await essai('lot D : le Lieu en Référence reconnu et lu par sa ligne citée, la Catégorie sur les cartes et la Liste, le fuseau de la colonne dans le coin ; Année et Liste ; rien n\'est écrit', async () => {
    const programme = { ...rdv, id: 'Programme', colonnes: [...rdv.colonnes, { id: 'Lieu', type: 'Ref:Salles' }], lignes: { ...rdv.lignes, Lieu: [1, 0] } };
    const doc = await creerDocument(labo, { tables: [salles, programme], tableWidget: 'Programme' });
    const avant = await doc.api.table(doc.id, 'Programme');
    const cadre = await ouvrir(labo, doc);
    await cadre.waitForSelector('#app-start-window .pp-modal-box', { state: 'visible' });
    assert.equal(await choisi(cadre, 'place'), 'Lieu', 'une colonne « Lieu » est reconnue par son nom, même en Référence');
    await enregistrer(cadre);
    await vueSemaine(cadre);
    assert.equal(await cadre.locator('.cal-coin').innerText(), 'Paris', 'le fuseau de la colonne Début (Europe/Paris)');
    await cadre.click('#app-views');
    await cadre.click('#app-views-menu [data-id="display"]');
    await cadre.click('#app-display-window [data-seg="events"]');
    await page.keyboard.press('Escape');
    // Le cadre est étroit : les cartes montrent un jour à la fois, avec ses onglets ; « Point » est le mardi (l'essai ne passait que ce jour-là, vu le mercredi 02/12).
    const mardi = cadre.locator(`.cal-onglet[data-jour="${iso(lundi + JOUR)}"]`);
    if (await mardi.count()) await mardi.click();
    const point = cadre.locator('.cal-carte', { hasText: 'Point' });
    await point.waitFor();
    assert.equal(await point.locator('.cal-carte-type').textContent(), 'Réunion');
    assert.equal(await point.locator('.cal-carte-lieu').innerText(), 'Salle Turing');
    assert.equal(await cadre.locator('.cal-carte', { hasText: 'Bilan' }).locator('.cal-carte-lieu').count(), 0, 'une référence vide : pas de lieu');
    await shot('cartes');
    await choisirVue(cadre, 'Liste');
    await cadre.locator('.cal-agenda-carte', { hasText: 'Point' }).waitFor();
    assert.equal(await cadre.locator('.cal-agenda-carte', { hasText: 'Point' }).locator('.cal-agenda-lieu').innerText(), 'Salle Turing');
    assert.match(await cadre.locator('#app-period').innerText(), /^À partir du \d+ \S+/);
    await shot('liste');
    await choisirVue(cadre, 'Année');
    // « Événements » (choisi plus haut) montre l'Année en cartes, une case par mois ; « Grille » la montre en douze petits mois (M-12 de la recette).
    assert.equal(await cadre.locator('.cal-cartes-annee > *').count(), 12, 'Année en cartes : une case par mois');
    await cadre.click('#app-views');
    await cadre.click('#app-views-menu [data-id="display"]');
    await cadre.click('#app-display-window [data-seg="hours"]');
    await page.keyboard.press('Escape');
    assert.equal(await cadre.locator('.cal-an-mois').count(), 12, 'Année en grille : douze mois');
    await shot('annee');
    assert.deepEqual(await doc.api.table(doc.id, 'Programme'), avant, 'regarder n\'écrit rien');
  });

  // Choix du porteur du 01/12 : sans table qui convienne, « Table et colonnes » propose de créer la table Événements, au seul clic, avec Annuler.
  const notes = { id: 'Notes', colonnes: [{ id: 'Texte', type: 'Text' }], lignes: { Texte: ['à garder'] } };
  const ouvrirSansTable = async () => {
    const doc = await creerDocument(labo, { tables: [notes], tableWidget: 'Notes' });
    const cadre = await ouvrir(labo, doc);
    await cadre.waitForSelector('#app-start-window .pp-modal-box', { state: 'visible' });
    return { doc, cadre };
  };
  const mappingEcrit = async doc => (await doc.api.table(doc.id, '_grist_Views_section')).some(v => String(v.fields.options || '').includes('cal_mapping'));

  await essai('table manquante : « Créer la table Événements » crée la table, ses sept colonnes et sa page, les relie seule ; rien d\'autre avant « Afficher le calendrier » ; un événement créé y va', async () => {
    const { doc, cadre } = await ouvrirSansTable();
    assert.match(await cadre.locator('#app-start-window .start-none').innerText(), /Aucune table de ce document n'a un titre et une date/);
    assert.equal(await cadre.locator('.start-table[data-table="Notes"]').getAttribute('aria-disabled'), 'true', 'Notes (aucune date) est grisée avec sa raison, pas retirée');
    await shot('table-proposee');
    await cadre.click('#start-create');
    await cadre.waitForSelector('#start-new-undo');
    assert.match(await cadre.locator('.start-created').innerText(), /Table Evenements créée, avec sa page/);
    assert.deepEqual([await choisi(cadre, 'title'), await choisi(cadre, 'start'), await choisi(cadre, 'end'), await choisi(cadre, 'place'), await choisi(cadre, 'person'), await choisi(cadre, 'description')],
      ['Titre', 'Debut', 'Fin', 'Lieu', 'Personne', 'Description']);
    assert.deepEqual(await doc.api.tables(doc.id), ['Table1', 'Notes', 'Evenements'], 'Table1 : celle de tout document neuf');
    const colonnes = await doc.api.colonnes(doc.id, 'Evenements');
    assert.deepEqual(colonnes.map(c => [c.id, c.fields.label, c.fields.type.split(':')[0], c.fields.isFormula]), [['Titre', 'Titre', 'Text', false], ['Debut', 'Début', 'DateTime', false],
      ['Fin', 'Fin', 'DateTime', false], ['Categorie', 'Catégorie', 'Choice', false], ['Lieu', 'Lieu', 'Text', false], ['Personne', 'Personne', 'Text', false],
      ['Description', 'Description', 'Text', false]]);
    const pages = async () => (await doc.api.table(doc.id, '_grist_Views')).map(v => v.fields.name);
    assert.equal((await pages()).filter(n => n === 'Evenements').length, 1, 'sa page, comme « Ajouter une table » de Grist');
    assert.deepEqual(await doc.api.table(doc.id, 'Evenements'), [], 'aucune ligne');
    assert.equal(await mappingEcrit(doc), false, 'aucun réglage de la vue avant « Afficher le calendrier »');
    await shot('table-creee');
    await cadre.click('#start-ok');
    await cadre.waitForSelector('#app-start-window .pp-modal-box', { state: 'hidden' });
    await cadre.click('#app-create');
    await cadre.fill('.app-create-title', 'Premier rendez-vous');
    await cadre.click('.app-create .app-primary');
    const ligne = await attendreLigne(doc, 'Evenements', l => l.fields.Titre === 'Premier rendez-vous');
    assert.ok(ligne && typeof ligne.fields.Debut === 'number', 'la ligne s\'écrit dans la table créée');
    assert.deepEqual((await doc.api.table(doc.id, 'Notes')).map(l => l.fields.Texte), ['à garder']);
  });

  await essai('table manquante : « Annuler la création » ne retire pas une table qui a reçu une ligne ; vide, il la retire avec sa page et le démarrage revient à la première étape', async () => {
    const { doc, cadre } = await ouvrirSansTable();
    await cadre.click('#start-create');
    await cadre.waitForSelector('#start-new-undo');
    await doc.api.actions(doc.id, [['AddRecord', 'Evenements', null, { Titre: 'écrit dans Grist' }]]);
    await cadre.click('#start-new-undo');
    await cadre.locator('.start-note', { hasText: 'a reçu des lignes' }).waitFor();
    assert.deepEqual(await doc.api.tables(doc.id), ['Table1', 'Notes', 'Evenements'], 'la table et sa ligne restent');
    await doc.api.actions(doc.id, [['RemoveRecord', 'Evenements', 1]]);
    await cadre.click('#start-new-undo');
    await cadre.locator('.start-note', { hasText: 'retirée du document' }).waitFor();
    assert.deepEqual(await doc.api.tables(doc.id), ['Table1', 'Notes']);
    assert.ok(!(await doc.api.table(doc.id, '_grist_Views')).some(v => v.fields.name === 'Evenements'), 'sa page part avec elle');
    assert.equal(await cadre.locator('#start-create').getAttribute('aria-disabled'), 'false', 'on peut la recréer');
    assert.equal(await cadre.locator('#start-ok').getAttribute('aria-disabled'), 'true', 'rien à afficher tant qu\'aucune table ne convient');
    assert.equal(await mappingEcrit(doc), false);
  });

  // Consigne 004 de GFS : « Nouvel attribut › Personne » et la fiche, dans GFS. Le labo n'a pas GFS (il la mesure chez lui, avec cette app) : ici, le code de Calendrier+ qui fabrique
  // les lots (attribute-actions.js, people.js, model.js) tourne dans le cadre du widget et les envoie par l'API des widgets de ce Grist, comme le courtier de GFS les relaie.
  const annuaire = { id: 'Directory_People', colonnes: [{ id: 'Prenom', type: 'Text' }, { id: 'Nom', type: 'Text' }, { id: 'Email', type: 'Text' }],
    lignes: { Prenom: ['Ada', 'Camille'], Nom: ['Lovelace', 'Martin'], Email: ['ada@exemple.test', 'camille@exemple.test'] } };
  await essai('annuaire en Référence : la Liste de références et sa colonne d\'aide en deux lots montrent le nom ; la fiche ajoute la ligne ; vidée, la colonne repart avec son aide', async () => {
    const doc = await creerDocument(labo, { tables: [annuaire, equipe, agenda], tableWidget: 'Agenda' });
    const cadre = await ouvrir(labo, doc);
    // « Enregistrer » sans attendre une vue en particulier : celle que les essais d'avant ont laissée (l'Année) n'a ni pastille ni bloc.
    await passerDemarrage(cadre);
    await cadre.waitForSelector('#app-setup-window .pp-modal-box', { state: 'hidden' });
    await garderDansGrist();
    const lots = await cadre.evaluate(async () => {
      const { templateOf, addAttributeAction, displayAction, directoryChoices } = await import('/app/grist/attribute-actions.js');
      const { docModel } = await import('/app/grist/model.js');
      const { personAction } = await import('/app/grist/people.js');
      const meta = async () => docModel(await grist.docApi.fetchTable('_grist_Tables'), await grist.docApi.fetchTable('_grist_Tables_column'));
      const [directory] = directoryChoices([{ nom: 'Équipe', table: 'Directory_People', colonneNom: 'Nom' }], (await meta()).tables);
      const premier = addAttributeAction('Agenda', templateOf('person'), { name: 'Intervenants', directory }, (await meta()).tables.Agenda.columns);
      const [made] = (await grist.docApi.applyUserActions([premier])).retValues;
      const second = displayAction('Agenda', made.colRef, made.colId, directory.column);
      await grist.docApi.applyUserActions([second]);
      const model = await meta();
      const rows = await grist.docApi.fetchTable('Agenda');
      const row = { id: rows.id[0], Intervenants: rows.Intervenants[0] };
      const context = { mapping: { title: 'Titre', start: 'Debut' }, columns: model.tables.Agenda.columns, attributes: model.tables.Agenda.columns.filter(c => c.id === 'Intervenants') };
      const fiche = personAction('Agenda', row, { name: 'Camille Martin', table: 'Directory_People', ligne: 2 }, context);
      await grist.docApi.applyUserActions([fiche]);
      return { directory, premier, second, fiche, made };
    });
    assert.equal(lots.directory.column, 'Nom');
    assert.deepEqual(lots.premier, ['AddColumn', 'Agenda', 'Intervenants', { type: 'RefList:Directory_People', label: 'Intervenants', isFormula: false, visibleCol: lots.directory.ref }]);
    assert.deepEqual(lots.second, ['SetDisplayFormula', 'Agenda', null, lots.made.colRef, '$Intervenants.Nom']);
    const colonnes = await doc.api.colonnes(doc.id, 'Agenda');
    const colonne = colonnes.find(c => c.id === 'Intervenants');
    const nom = (await doc.api.colonnes(doc.id, 'Directory_People')).find(c => c.id === 'Nom');
    assert.equal(colonne.fields.type, 'RefList:Directory_People');
    assert.equal(colonne.fields.visibleCol, nom.fields.colRef, 'visibleCol : le numéro de la colonne Nom, lu par model.js');
    assert.equal(colonne.fields.isFormula, false);
    assert.ok(colonne.fields.displayCol > 0, 'la colonne d\'aide est posée : Grist montre le nom, pas le numéro');
    const sql = async q => (await doc.api.appeler(`/docs/${doc.id}/sql?q=${encodeURIComponent(q)}`)).corps.records.map(r => r.fields);
    const aide = await sql(`select colId, formula from _grist_Tables_column where id = ${colonne.fields.displayCol}`);
    assert.deepEqual(aide, [{ colId: 'gristHelper_Display', formula: '$Intervenants.Nom' }]);
    assert.deepEqual(lots.fiche, ['UpdateRecord', 'Agenda', 1, { Intervenants: ['L', 2] }]);
    const ligne = await attendreLigne(doc, 'Agenda', l => l.id === 1, l => Array.isArray(l?.fields.Intervenants) && l.fields.Intervenants.length === 2);
    assert.deepEqual(ligne.fields.Intervenants, ['L', 2], 'la ligne 2 de l\'annuaire, jamais un nom');
    const cachees = (await doc.api.appeler(`/docs/${doc.id}/tables/Agenda/records?hidden=true`)).corps.records.find(r => r.id === 1).fields;
    assert.deepEqual(cachees.gristHelper_Display, ['L', 'Martin'], 'Grist montre « Martin » dans la cellule');
    if (await cadre.locator('#side').isHidden()) await cadre.click('#app-side-toggle');
    const rubrique = cadre.locator('.side-section[data-key="attr:Intervenants"]');
    await rubrique.waitFor();
    assert.ok((await rubrique.locator('.side-row .side-label').allInnerTexts()).includes('Martin'), 'la rubrique nomme la personne par la colonne du nom');
    await shot('annuaire-reference');
    await doc.api.actions(doc.id, [['UpdateRecord', 'Agenda', 1, { Intervenants: null }]]);
    await cadre.evaluate(() => grist.docApi.applyUserActions([['RemoveColumn', 'Agenda', 'Intervenants']]));
    const restantes = await sql("select colId from _grist_Tables_column where colId = 'Intervenants' or colId like 'gristHelper_Display%'");
    assert.deepEqual(restantes, [], 'la colonne d\'aide part avec la colonne (Annuler)');
  });

  await essai('aucune violation de la politique de sécurité, aucune erreur de page', async () => {
    assert.deepEqual(labo.violations, []);
  });

  await labo.fermer();
  const echecs = resultats.filter(r => !r).length;
  process.stdout.write(`\n${resultats.length - echecs}/${resultats.length} essais passés\n`);
  process.exit(echecs ? 1 : 0);
})();
