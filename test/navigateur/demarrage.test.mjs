// Le démarrage d'un calendrier sur une table (retour d'Antoine du 10/12/2026) : l'étape de la table, l'étape des colonnes, le refus qui nomme le champ et y mène, la table Événements
// créée puis annulée, le modèle d'agenda, l'anglais, 700 × 400. Sur une source d'essai ; ce que Grist en fait est mesuré dans le labo (test/grist/essai-demarrage.cjs).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { demarrer } from './banc.mjs';

let banc;
before(async () => { banc = await demarrer(); });
after(async () => { await banc?.arreter(); });

const JOUR = Date.UTC(2026, 11, 10, 13, 30) / 1000;
const NOTES = [['Note', 'Text'], ['Auteur', 'Text'], ['Cree_le', 'DateTime:Europe/Paris'], ['Modifie_le', 'DateTime:Europe/Paris']];
const LIGNES_NOTES = [{ id: 1, Note: 'Point budget', Auteur: 'Claire', Cree_le: JOUR, Modifie_le: JOUR }, { id: 2, Note: 'Revue du plan', Auteur: 'Paul', Cree_le: JOUR + 86400 * 3, Modifie_le: 0 },
  { id: 3, Note: 'Idée en vrac', Auteur: 'Claire', Cree_le: 0, Modifie_le: 0 }];
const TABLES = { Notes_GFS: NOTES, Contacts: [['Nom', 'Text'], ['Courriel', 'Text']], Reunions: [['Sujet', 'Text'], ['Date', 'Date'], ['Fin', 'Date'], ['Salle', 'Text']], Calendrier_Events: [['Title', 'Text'], ['Start', 'DateTime:UTC']] };

// Ouvre le démarrage sur une source d'essai. options : tables ({ id: [[colonne, type]…] }), vue (la table de la vue), lignes (par table), enregistre ({ table, mapping } : un réglage
// enregistré), refus (le message d'un « Enregistrer » refusé), modele (ce que « Partir d'un modèle d'agenda » rend : true, false, ou absent), undoRefuse (le message d'« Annuler la création » refusée).
async function ouvrir(page, { tables = TABLES, vue = 'Notes_GFS', lignes = { Notes_GFS: LIGNES_NOTES }, enregistre = null, refus = null, modele = false, acces = false, undoRefuse = null } = {}) {
  await page.evaluate(async ([tables, vue, lignes, enregistre, refus, modele, acces, undoRefuse]) => {
    globalThis.bascules = [];
    // Une page peut ouvrir plusieurs essais de suite : la fenêtre d'avant est fermée et retirée.
    globalThis.fenetre?.close();
    document.getElementById('app-start-window')?.remove();
    const { createStartWindow } = await import('/app/setup/start-window.js');
    const { I18n } = await import('/kit/js/i18n.js');
    const { recognize } = await import('/app/grist/mapping.js');
    const colonnes = liste => liste.map(([id, type]) => ({ id, label: id, type, isFormula: false, choices: [] }));
    const model = { tables: Object.fromEntries(Object.entries(tables).map(([id, liste]) => [id, { columns: colonnes(liste) }])) };
    globalThis.appels = [];
    const source = {
      state: { status: acces ? 'access' : 'setup', model, sectionTable: vue, tableId: enregistre?.table ?? vue, saved: Boolean(enregistre), mapping: enregistre?.mapping ?? {}, rows: [] },
      attributeOrder: (table, mapping) => { globalThis.appels.push(['attributeOrder', table, mapping.title, mapping.start]); return { ids: [], saved: false }; },
      tableRows: async id => lignes[id] ?? [],
      async saveSetup(brouillon) {
        globalThis.appels.push(['saveSetup', JSON.parse(JSON.stringify(brouillon))]);
        if (refus) throw new Error(refus);
        return { undo: async () => {}, redo: async () => {} };
      },
      columnsOf: id => model.tables[id]?.columns ?? [],
      propose: id => recognize(model.tables[id]?.columns ?? []),
      async createTable(langue, fuseau) {
        globalThis.appels.push(['createTable', langue, typeof fuseau]);
        model.tables.Evenements = { columns: colonnes([['Titre', 'Text'], ['Debut', 'DateTime:UTC'], ['Fin', 'DateTime:UTC'], ['Lieu', 'Text'], ['Personne', 'Text']]) };
        return { tableId: 'Evenements' };
      },
      async undoTable(id) { globalThis.appels.push(['undoTable', id]); if (undoRefuse) throw new Error(undoRefuse); delete model.tables[id]; },
    };
    source.createStart = async (id, langue, fuseau) => {
      globalThis.appels.push(['createStart', id, langue, typeof fuseau]);
      if (refus) throw new Error(refus);
      model.tables[id].columns.push(...colonnes([['Debut', 'DateTime:UTC']]));
      return { colId: 'Debut' };
    };
    source.undoStart = async (id, colId) => {
      globalThis.appels.push(['undoStart', id, colId]);
      if (undoRefuse) throw new Error(undoRefuse);
      model.tables[id].columns = model.tables[id].columns.filter(c => c.id !== colId);
    };
    const onTemplate = modele === 'absent' ? null : async () => { globalThis.appels.push(['modele']); return modele; };
    globalThis.fenetre = createStartWindow({ I18n, source, onTemplate, onToggle: () => globalThis.bascules.push(globalThis.fenetre.isOpen()), onSaved: (fait, infos) => globalThis.appels.push(['onSaved', typeof fait.undo, infos.table]) });
    globalThis.fenetre.open();
  }, [tables, vue, lignes, enregistre, refus, modele, acces, undoRefuse]);
  const fenetre = page.locator('#app-start-window');
  await fenetre.locator('.start-body').waitFor();
  return fenetre;
}
const appels = page => page.evaluate(() => globalThis.appels);
const sansAccolades = texte => assert.ok(!/[{}]|undefined|\[object/.test(texte), `texte avec un trou : « ${texte} »`);
const pied = fenetre => fenetre.locator('.app-win-note').innerText();

test('étape 1 : la table de la vue est choisie, celles qui ne se lisent pas sont grisées avec leur raison, les tables de Calendrier+ ne se proposent pas, Retour est grisé', async () => {
  const page = await banc.ouvrir({ largeur: 1100, hauteur: 700 });
  try {
    const win = await ouvrir(page);
    assert.equal(await win.locator('.start-step.is-current').innerText(), '1\nLa table');
    assert.equal(await win.locator('.start-table[aria-checked="true"]').getAttribute('data-table'), 'Notes_GFS');
    assert.deepEqual(await win.locator('.start-table').evaluateAll(l => l.map(b => b.dataset.table)), ['Notes_GFS', 'Reunions', 'Contacts'], 'rien de Calendrier_ à l\'écran');
    assert.equal(await win.locator('.start-table[data-table="Contacts"]').getAttribute('aria-disabled'), 'true');
    assert.match(await win.locator('.start-table[data-table="Contacts"]').innerText(), /Aucune colonne de date/);
    await win.locator('.start-table[data-table="Contacts"]').click({ force: true });
    assert.match(await win.locator('.start-reason').innerText(), /La table « Contacts » n'a aucune colonne de date/);
    assert.equal(await win.locator('.start-table[aria-checked="true"]').getAttribute('data-table'), 'Notes_GFS', 'une table grisée ne se choisit pas');
    await win.locator('.start-table[data-table="Reunions"]').click({ force: true });
    assert.equal(await win.locator('.start-table[aria-checked="true"]').getAttribute('data-table'), 'Reunions');
    assert.equal(await win.locator('#start-back').getAttribute('aria-disabled'), 'true', 'Retour est grisé à la première étape');
    await win.locator('#start-back').click({ force: true });
    assert.match(await pied(win), /première étape/);
    assert.equal(await win.locator('#start-ok').innerText(), 'Suivant');
    assert.match(await pied(win), /^Rien n'est écrit dans Grist|première étape/);
    sansAccolades(await win.innerText());
    assert.deepEqual(page.erreurs, []);
  } finally { await page.contexte.close(); }
});

test('Antoine, le 10/12 : une table dont le Titre et le Début ne se devinent pas ; « Afficher le calendrier » refuse en nommant le champ, mène à lui, et rien ne s\'écrit', async () => {
  const page = await banc.ouvrir({ largeur: 1100, hauteur: 700 });
  try {
    const win = await ouvrir(page);
    await win.locator('#start-ok').click({ force: true });
    assert.equal(await win.locator('.start-step.is-current').innerText(), '2\nLes colonnes');
    assert.equal(await win.locator('#start-col-title').inputValue(), 'Auteur', 'le Titre est proposé par la reconnaissance (la seule colonne de texte laissée libre)');
    assert.equal(await win.locator('#start-col-start').inputValue(), '', 'deux colonnes de date : rien n\'est choisi à la place de la personne');
    assert.match(await win.locator('.start-field[data-role="start"] .start-field-help').innerText(), /Plusieurs colonnes conviennent/);
    assert.ok(await win.locator('.start-field[data-role="title"] .start-suggested').count(), 'la colonne proposée est marquée');
    assert.equal(await win.locator('#start-ok').getAttribute('aria-disabled'), 'true');
    await win.locator('#start-ok').click({ force: true });
    const texte = await pied(win);
    assert.equal(texte, 'Choisissez une colonne pour le champ « Début ».');
    sansAccolades(texte);
    assert.equal(await win.locator('.app-win-note').getAttribute('role'), 'alert');
    assert.equal(await win.locator('#start-col-start').getAttribute('aria-invalid'), 'true', 'le champ à régler est cerclé');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'start-col-start', 'le clavier est sur le champ à régler');
    assert.ok(!(await appels(page)).some(([nom]) => nom === 'saveSetup'), 'rien n\'est écrit');
    // Le Titre aussi : vidé, le refus le nomme.
    await win.locator('#start-col-title').selectOption('Note');
    assert.equal(await win.locator('#start-col-start').getAttribute('aria-invalid'), null, 'un choix retire le cercle');
    assert.deepEqual(page.erreurs, []);
  } finally { await page.contexte.close(); }
});

test('choisir le Début montre les premières lignes ; « Afficher le calendrier » écrit la table et les colonnes en un geste, la fenêtre se ferme', async () => {
  const page = await banc.ouvrir({ largeur: 1100, hauteur: 700 });
  try {
    const win = await ouvrir(page);
    await win.locator('#start-ok').click({ force: true });
    assert.match(await win.locator('.start-preview').innerText(), /Choisissez le Titre et le Début pour voir vos événements/);
    await win.locator('#start-col-title').selectOption('Note');
    await win.locator('#start-col-start').selectOption('Cree_le');
    const lignes = await win.locator('.start-pv-row').allInnerTexts();
    assert.deepEqual(lignes, ['Point budget\njeu. 10 déc. 2026, 14 h 30', 'Revue du plan\ndim. 13 déc. 2026, 14 h 30'], 'les lignes datées, au fuseau de la colonne ; celle sans date est écartée');
    assert.match(await win.locator('.start-preview').innerText(), /Événements montrés : 2 sur 3\./);
    assert.match(await win.locator('.start-preview').innerText(), /1 ligne sans date n'apparaîtra pas dans le calendrier\./);
    assert.equal(await pied(win), 'À la fin : le calendrier lira la table « Notes_GFS » (Titre : « Note », Début : « Cree_le »).');
    assert.equal(await win.locator('#start-ok').getAttribute('aria-disabled'), 'false');
    await win.locator('#start-ok').click({ force: true });
    await page.waitForFunction(() => !globalThis.fenetre.isOpen());
    const faits = await appels(page);
    const [, brouillon] = faits.find(([nom]) => nom === 'saveSetup');
    assert.equal(brouillon.tableId, 'Notes_GFS');
    assert.deepEqual([brouillon.mapping.title, brouillon.mapping.start], ['Note', 'Cree_le']);
    assert.deepEqual(faits.find(([nom]) => nom === 'onSaved'), ['onSaved', 'function', 'Notes_GFS'], 'la pile Annuler / Rétablir reçoit le geste');
    assert.equal(faits.filter(([nom]) => nom === 'saveSetup').length, 1, 'un seul enregistrement');
    assert.deepEqual(page.erreurs, []);
  } finally { await page.contexte.close(); }
});

test('un champ requis prend la colonne que la reconnaissance avait donnée à un champ facultatif ; les colonnes facultatives se déplient, grisées si elles sont prises', async () => {
  const page = await banc.ouvrir({ largeur: 1100, hauteur: 700 });
  try {
    const win = await ouvrir(page);
    await win.locator('#start-ok').click({ force: true });
    assert.match(await win.locator('#start-more').innerText(), /Autres colonnes \(facultatif\)\s*1 reconnue/, 'la Description « Note » est reconnue par son nom');
    assert.equal(await win.locator('#start-more').getAttribute('aria-expanded'), 'false');
    assert.equal(await win.locator('#start-col-description').count(), 0);
    await win.locator('#start-more').click({ force: true });
    assert.equal(await win.locator('#start-col-description').inputValue(), 'Note');
    const grisees = await win.locator('#start-col-description option[disabled]').evaluateAll(l => l.map(o => o.textContent));
    assert.ok(grisees.some(texte => /^Auteur · déjà prise pour Titre$/.test(texte)), `la colonne du Titre est grisée pour la Description : ${grisees}`);
    await win.locator('#start-col-title').selectOption('Note');
    assert.equal(await win.locator('#start-col-description').inputValue(), '', 'le Titre a pris « Note » à la Description : rien ne bloque');
    assert.match(await win.locator('#start-more').innerText(), /aucune reconnue/);
    assert.equal(await win.locator('.start-field[data-role="title"] .start-suggested').count(), 0, 'la personne a choisi : plus une proposition');
  } finally { await page.contexte.close(); }
});

test('« Créer la table Événements » crée, passe aux colonnes proposées ; « Annuler la création » revient à la table d\'avant avec sa note', async () => {
  const page = await banc.ouvrir({ largeur: 1100, hauteur: 700 });
  try {
    const win = await ouvrir(page);
    await win.locator('#start-create').click({ force: true });
    await win.locator('.start-step.is-current', { hasText: 'Les colonnes' }).waitFor();
    assert.deepEqual((await appels(page)).filter(([nom]) => nom === 'createTable'), [['createTable', 'fr', 'string']]);
    assert.match(await win.locator('.start-created').innerText(), /Table Evenements créée, avec sa page\./);
    assert.deepEqual(await Promise.all(['title', 'start', 'end', 'place', 'person'].map(role => win.locator(`#start-col-${role}`).inputValue().catch(() => null))).then(v => v.slice(0, 2)), ['Titre', 'Debut']);
    assert.equal(await win.locator('.start-field[data-role="title"] .start-suggested').count(), 1);
    assert.match(await pied(win), /À la fin : le calendrier lira la table « Evenements » \(Titre : « Titre », Début : « Debut »\)/);
    await win.locator('#start-back').click({ force: true });
    assert.equal(await win.locator('.start-table[aria-checked="true"]').getAttribute('data-table'), 'Evenements', 'Retour : la table créée est choisie');
    await win.locator('#start-new-undo').click({ force: true });
    await win.locator('.start-note', { hasText: 'Table Evenements retirée du document.' }).waitFor();
    assert.equal(await win.locator('.start-table[aria-checked="true"]').getAttribute('data-table'), 'Notes_GFS');
    assert.equal(await win.locator('.start-created').count(), 0);
    assert.deepEqual((await appels(page)).filter(([nom]) => nom === 'undoTable'), [['undoTable', 'Evenements']]);
    assert.equal(await win.locator('#start-create').getAttribute('aria-disabled'), 'false', 'on peut la créer de nouveau');
  } finally { await page.contexte.close(); }
});

test('« Annuler la création » refusée (la table a reçu des lignes) : la phrase le dit à l\'étape des colonnes, la table reste choisie, rien n\'est retiré', async () => {
  const page = await banc.ouvrir({ largeur: 1100, hauteur: 700 });
  try {
    const win = await ouvrir(page, { undoRefuse: 'écriture refusée : table remplie' });
    await win.locator('#start-create').click({ force: true });
    await win.locator('.start-step.is-current', { hasText: 'Les colonnes' }).waitFor();
    await win.locator('#start-new-undo').click({ force: true });
    const phrase = win.locator('.start-note');
    await phrase.waitFor();
    assert.match(await phrase.innerText(), /La table Evenements a reçu des lignes : Calendrier\+ ne la retire pas\./);
    sansAccolades(await win.innerText());
    assert.equal(await win.locator('#start-col-title').inputValue(), 'Titre', 'la table créée reste choisie : on peut continuer avec elle');
    assert.equal(await win.locator('.start-created').count(), 1, 'la table existe toujours : « Annuler la création » reste proposée');
  } finally { await page.contexte.close(); }
});

test('« Créer la table Événements » est grisée avec sa raison quand elle existe déjà ou sans l\'accès complet ; « Suivant » dit pourquoi quand aucune table ne se lit', async () => {
  const page = await banc.ouvrir({ largeur: 1100, hauteur: 700 });
  try {
    const win = await ouvrir(page, { tables: { Contacts: TABLES.Contacts, Evenements: [['Nom', 'Text']] }, vue: 'Contacts' });
    assert.equal(await win.locator('.start-table[aria-checked="true"]').count(), 0, 'aucune table ne se lit : aucune n\'est choisie');
    assert.match(await win.locator('.start-none').first().innerText(), /Aucune table de ce document n'a un titre et une date : Calendrier\+ peut en créer une\./);
    assert.equal(await win.locator('#start-create').getAttribute('aria-disabled'), 'true');
    await win.locator('#start-create').click({ force: true });
    assert.match(await win.locator('.start-reason').innerText(), /La table Evenements existe déjà dans ce document : choisissez-la ci-dessus\./);
    assert.equal(await win.locator('#start-ok').getAttribute('aria-disabled'), 'true');
    await win.locator('#start-ok').click({ force: true });
    assert.equal(await pied(win), 'Choisissez une table, ou créez-en une.');
    assert.equal(await win.locator('#start-col-title').count(), 0, 'on ne passe pas aux colonnes sans table');
    const acces = await ouvrir(page, { acces: true });
    assert.equal(await acces.locator('#start-create').getAttribute('aria-disabled'), 'true');
    assert.equal(await acces.locator('#start-template').getAttribute('aria-disabled'), 'true');
    await acces.locator('#start-template').click({ force: true });
    assert.match(await acces.locator('.start-reason').innerText(), /accès complet/);
  } finally { await page.contexte.close(); }
});

test('« Partir d\'un modèle d\'agenda » ferme le démarrage et ouvre « Nouvel agenda » ; annulé, le démarrage revient à la première étape ; créé, il reste fermé', async () => {
  const page = await banc.ouvrir({ largeur: 1100, hauteur: 700 });
  try {
    const win = await ouvrir(page, { modele: false });
    await win.locator('#start-template').click({ force: true });
    await win.locator('.start-body').waitFor();
    assert.deepEqual((await appels(page)).filter(([nom]) => nom === 'modele'), [['modele']]);
    assert.equal(await win.locator('.start-step.is-current').innerText(), '1\nLa table', 'annulé : la fenêtre revient');
    const cree = await ouvrir(page, { modele: true });
    await cree.locator('#start-template').click({ force: true });
    await page.waitForFunction(() => globalThis.appels.some(([nom]) => nom === 'modele'));
    await page.waitForTimeout(150);
    assert.equal(await page.evaluate(() => globalThis.fenetre.isOpen()), false, 'créé : le démarrage reste fermé');
    const seul = await ouvrir(page, { modele: 'absent' });
    assert.equal(await seul.locator('#start-template').getAttribute('aria-disabled'), 'true', 'hors du widget complet, grisé avec sa raison');
  } finally { await page.contexte.close(); }
});

test('un « Enregistrer » refusé par la source nomme le champ, dans le pied, en rouge, et la fenêtre reste ouverte', async () => {
  const page = await banc.ouvrir({ largeur: 1100, hauteur: 700 });
  try {
    const win = await ouvrir(page, { refus: 'écriture refusée : col.error.absent (title)' });
    await win.locator('#start-ok').click({ force: true });
    await win.locator('#start-col-start').selectOption('Cree_le');
    await win.locator('#start-ok').click({ force: true });
    await win.locator('.app-win-note.is-error').waitFor();
    assert.equal(await pied(win), 'La colonne choisie pour « Titre » n\'existe plus : choisissez-en une autre.');
    assert.equal(await page.evaluate(() => globalThis.fenetre.isOpen()), true);
    assert.equal(await win.locator('#start-ok').getAttribute('aria-disabled'), 'false', 'on peut recommencer');
    const droits = await ouvrir(page, { refus: 'blocked by access rules' });
    await droits.locator('#start-ok').click({ force: true });
    await droits.locator('#start-col-start').selectOption('Cree_le');
    await droits.locator('#start-ok').click({ force: true });
    await droits.locator('.app-win-note.is-error').waitFor();
    assert.equal(await pied(droits), 'Non enregistré : vos droits sur ce document ne le permettent pas.');
  } finally { await page.contexte.close(); }
});

test('un réglage enregistré dont la colonne a disparu : la colonne est dite perdue et n\'est pas proposée de nouveau ; les autres champs restent', async () => {
  const page = await banc.ouvrir({ largeur: 1100, hauteur: 700 });
  try {
    const win = await ouvrir(page, { vue: 'Reunions', enregistre: { table: 'Reunions', mapping: { title: 'Sujet', start: 'Disparue', end: 'Fin' } } });
    await win.locator('#start-ok').click({ force: true });
    assert.equal(await win.locator('#start-col-title').inputValue(), 'Sujet');
    assert.equal(await win.locator('#start-col-start').inputValue(), '');
    assert.equal(await win.locator('.start-field[data-role="title"] .start-suggested').count(), 0, 'un réglage enregistré n\'est pas une proposition');
    assert.match(await win.locator('.start-field[data-role="start"] .start-field-help').innerText(), /La colonne « Disparue » n'existe plus : choisissez-en une autre\./);
    await win.locator('#start-col-start').selectOption('Date');
    assert.doesNotMatch(await win.locator('.start-field[data-role="start"] .start-field-help').innerText(), /Disparue/);
  } finally { await page.contexte.close(); }
});

test('au clavier : les flèches changent de table ; une grisée dit sa raison sans être choisie ; Échap ferme sans rien écrire', async () => {
  const page = await banc.ouvrir({ largeur: 1100, hauteur: 700 });
  try {
    const win = await ouvrir(page);
    assert.equal(await page.evaluate(() => document.activeElement.dataset.table), 'Notes_GFS', 'le clavier arrive sur la table choisie');
    await page.keyboard.press('ArrowDown');
    assert.equal(await win.locator('.start-table[aria-checked="true"]').getAttribute('data-table'), 'Reunions');
    await page.keyboard.press('ArrowDown');
    assert.equal(await win.locator('.start-table[aria-checked="true"]').getAttribute('data-table'), 'Reunions', 'Contacts est grisée : elle ne se choisit pas');
    assert.match(await win.locator('.start-reason').innerText(), /« Contacts » n'a aucune colonne de date/);
    await page.keyboard.press('ArrowDown');
    assert.equal(await win.locator('.start-table[aria-checked="true"]').getAttribute('data-table'), 'Notes_GFS', 'puis on revient à la première');
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => globalThis.fenetre.isOpen()), false);
    assert.deepEqual((await appels(page)).filter(([nom]) => ['saveSetup', 'createTable'].includes(nom)), []);
  } finally { await page.contexte.close(); }
});

test('en anglais : tous les textes, sans trou ni mot français', async () => {
  const page = await banc.ouvrir({ largeur: 1100, hauteur: 700, langue: 'en' });
  try {
    await page.evaluate(async () => { (await import('/kit/js/i18n.js')).I18n.setLanguage('en'); });
    const win = await ouvrir(page);
    const un = await win.innerText();
    sansAccolades(un);
    for (const mot of ['Set up your calendar', 'Where are your events?', 'Text and date found', 'No date column', 'Create the Events table', 'Start from a calendar template…', 'Next', 'Back', 'Cancel']) assert.ok(un.includes(mot), `« ${mot} » manque : ${un}`);
    await win.locator('#start-ok').click({ force: true });
    const deux = await win.innerText();
    sansAccolades(deux);
    for (const mot of ['Which columns describe an event?', 'Table: Notes_GFS', 'Title', 'Start', 'suggested', 'Several columns fit: choose one.', 'Other columns (optional)', 'Show the calendar']) assert.ok(deux.includes(mot), `« ${mot} » manque : ${deux}`);
    await win.locator('#start-ok').click({ force: true });
    assert.equal(await pied(win), 'Choose a column for the "Start" field.');
    assert.ok(!/Choisi|Titre|Début|Suivant|Retour/.test(un + deux), 'aucun mot français en anglais');
  } finally { await page.contexte.close(); }
});

test('700 × 400 : tout tient dans le cadre, boutons compris, sans défilement de côté ; les colonnes facultatives dépliées défilent dans la fenêtre', async () => {
  const page = await banc.ouvrir({ largeur: 700, hauteur: 400 });
  try {
    const win = await ouvrir(page);
    const dedans = async selecteur => page.evaluate(sel => {
      const r = document.querySelector(sel).getBoundingClientRect();
      return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
    }, selecteur);
    for (const sel of ['#app-start-window .pp-modal-box', '#start-ok', '#start-back', '#start-create', '#start-template', '.start-table[data-table="Notes_GFS"]']) assert.ok(await dedans(sel), `${sel} déborde de 700 × 400`);
    await win.locator('#start-ok').click({ force: true });
    await win.locator('#start-more').click({ force: true });
    for (const sel of ['#app-start-window .pp-modal-box', '#start-ok', '#start-back', '#start-col-title', '#start-col-start']) assert.ok(await dedans(sel), `${sel} déborde de 700 × 400 à l'étape 2`);
    const corps = await page.evaluate(() => { const b = document.querySelector('#app-start-window .pp-modal-body'); return { defile: b.scrollHeight > b.clientHeight, cote: b.scrollWidth > b.clientWidth }; });
    assert.equal(corps.cote, false, 'jamais de défilement de côté');
    assert.equal(corps.defile, true, 'les colonnes facultatives dépliées défilent dans la fenêtre');
    await win.locator('#start-col-end').scrollIntoViewIfNeeded();
    assert.ok(await dedans('#start-col-end'), 'un champ facultatif se rejoint en défilant');
    assert.deepEqual(page.erreurs, []);
  } finally { await page.contexte.close(); }
});

// Audit de l'interface du 23/12/2026 : « ajoutez-en une dans Grist » laissait la personne sans geste.
test('une table sans date : sa raison et « Y ajouter une colonne « Début » » ; le clic mène à l\'étape 2, Début choisi ; « Annuler la création » la retire', async () => {
  const page = await banc.ouvrir({ largeur: 700, hauteur: 400 });
  try {
    const win = await ouvrir(page, { lignes: { Notes_GFS: LIGNES_NOTES, Contacts: [{ id: 1, Nom: 'Ada', Courriel: '' }] } });
    const geste = win.locator('#start-add-start');
    assert.equal(await geste.isVisible(), false, 'rien avant le clic sur la table grisée');
    await win.locator('.start-table[data-table="Contacts"]').click({ force: true });
    assert.equal(await win.locator('.start-reason').innerText(), 'La table « Contacts » n\'a aucune colonne de date.');
    assert.equal(await geste.innerText(), 'Y ajouter une colonne « Début »');
    await win.locator('.start-table[data-table="Reunions"]').click();
    assert.equal(await geste.isVisible(), false, 'une autre table choisie : la proposition part');
    await win.locator('.start-table[data-table="Contacts"]').click({ force: true });
    await geste.click();
    await win.locator('#start-col-start').waitFor();
    assert.equal(await win.locator('#start-col-start').inputValue(), 'Debut');
    assert.equal(await win.locator('#start-col-title').inputValue(), 'Nom');
    assert.match(await win.locator('.start-created').innerText(), /^Colonne « Début » ajoutée à la table « Contacts »\./);
    assert.match(await win.locator('.start-preview').innerText(), /elles attendront dans « Sans date »/);
    assert.equal(await win.locator('#start-ok').getAttribute('aria-disabled'), 'false', 'le calendrier peut s\'afficher');
    sansAccolades(await win.innerText());
    await win.locator('#start-new-undo').click();
    await win.locator('.start-tables').waitFor();
    assert.match(await win.locator('.start-note').innerText(), /^Colonne « Début » retirée de la table « Contacts »\.$/);
    assert.deepEqual((await appels(page)).filter(([nom]) => /Start$/.test(nom)), [['createStart', 'Contacts', 'fr', 'string'], ['undoStart', 'Contacts', 'Debut']]);
    assert.deepEqual(page.erreurs, []);
  } finally { await page.contexte.close(); }
});

test('une colonne « Début » qui a reçu des dates ne se retire pas ; un refus de Grist se dit ; en anglais aussi ; au clavier, une table grisée s\'atteint et dit sa raison', async () => {
  const page = await banc.ouvrir({ largeur: 700, hauteur: 400 });
  try {
    let win = await ouvrir(page, { undoRefuse: 'écriture refusée : colonne remplie' });
    await win.locator('.start-table[aria-checked="true"]').focus();
    await page.keyboard.press('ArrowUp');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.table), 'Contacts', 'les flèches passent aussi par la table grisée');
    assert.equal(await win.locator('.start-table[aria-checked="true"]').getAttribute('data-table'), 'Notes_GFS', 'sans la choisir');
    await page.keyboard.press('Tab');
    await win.locator('#start-add-start').click();
    await win.locator('#start-new-undo').click();
    await win.locator('.start-note').waitFor();
    assert.equal(await win.locator('.start-note').innerText(), 'Des lignes ont déjà une date dans « Début » : Calendrier+ ne retire pas la colonne.');
    win = await ouvrir(page, { refus: 'Blocked by table update access rules' });
    await win.locator('.start-table[data-table="Contacts"]').click({ force: true });
    await win.locator('#start-add-start').click();
    await win.locator('.start-note').waitFor();
    assert.match(await win.locator('.start-note').innerText(), /droits sur ce document/);
    assert.deepEqual(page.erreurs, []);
  } finally { await page.contexte.close(); }
});

test('un document dont aucune table n\'a de date : la première s\'atteint au clavier et propose sa colonne ; la fenêtre prévient quand elle s\'ouvre et se ferme', async () => {
  const page = await banc.ouvrir({ largeur: 700, hauteur: 400 });
  try {
    const win = await ouvrir(page, { tables: { Contacts: [['Nom', 'Text']] }, vue: 'Contacts', lignes: {} });
    assert.equal(await win.locator('.start-table[data-table="Contacts"]').getAttribute('tabindex'), '0');
    await win.locator('.start-table[data-table="Contacts"]').focus();
    await page.keyboard.press('Enter');
    assert.equal(await win.locator('#start-add-start').isVisible(), true);
    await page.keyboard.press('Escape');
    assert.deepEqual(await page.evaluate(() => globalThis.bascules), [true, false], 'ouverte, puis fermée');
    assert.deepEqual(page.erreurs, []);
  } finally { await page.contexte.close(); }
});
