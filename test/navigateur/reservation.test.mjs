// « Réserver » (consigne 020 de GFS) dans un vrai navigateur : la bulle de création s'ouvre déjà remplie (début, fin, salle ; le titre reste à la personne), rien n'est écrit avant
// « Enregistrer », la salle n'est dite « pas notée » quand l'agenda n'a pas de Référence vers la table des lieux, et la salle prise entre-temps refuse l'écriture avec sa phrase.
// Ce que GFS envoie et ce que Grist écrit se mesure dans le labo (test/gfs/run-calendrier-reserver.mjs).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { demarrer } from './banc.mjs';

let banc;
before(async () => { banc = await demarrer(); });
after(async () => { await banc?.arreter(); });

const SALLES = [{ value: 12, label: 'Salle Vauban', fill: null, text: null }, { value: 13, label: 'Salle Foch', fill: null, text: null }];
const LIEU = { nom: 'Salle Vauban', table: 'GFS_Places', ligne: 12 };

// La bulle de création comme la coquille l'ouvre pour « Réserver » : `target` est la table que vise la Référence « Salle » de l'agenda ; les demandes d'écriture sont gardées.
async function bulle(page, { target = 'GFS_Places', lieu = LIEU, langue = 'fr', ref = true } = {}) {
  await page.evaluate(async ([salles, cible, lieuDemande, lang, avecRef]) => {
    const { createBubbleContent } = await import('/app/bubble/create-bubble.js');
    const { I18n } = await import('/kit/js/i18n.js');
    const boite = Object.assign(document.createElement('div'), { id: 'essai', className: 'app-bubble app-create' });
    boite.style.cssText = 'position: fixed; left: 8px; top: 8px; z-index: 50; width: 340px; background: var(--surface);';
    globalThis.demandes = [];
    const fields = avecRef ? [{ colId: 'Salle', label: 'Salle', kind: 'ref', choices: salles, display: 'chips', target: cible }] : [];
    const { content } = createBubbleContent({ t: (cle, vars) => I18n.t(cle, vars), language: lang, request: { debut: '2026-12-11T14:00', fin: '2026-12-11T15:30' },
      info: { table: 'Calendrier_Events', agenda: 'Salles', inAgenda: true, timed: true, withEnd: true, fields, person: null, demo: false },
      save: async demande => { globalThis.demandes.push(demande); }, more: async () => {}, close: () => {}, reservation: { lieu: lieuDemande } });
    boite.append(...content);
    document.body.append(boite);
  }, [SALLES, target, lieu, langue, ref]);
  return page.locator('#essai');
}

test('la bulle s\'ouvre remplie : créneau, salle posée dans la Référence, titre vide ; rien n\'est écrit avant « Enregistrer », et l\'enregistrement porte la salle et la colonne à revérifier', async () => {
  const page = await banc.ouvrir({ largeur: 1100, hauteur: 700 });
  try {
    const b = await bulle(page);
    assert.equal(await b.locator('.app-create-room-name').innerText(), 'Salle réservée : Salle Vauban');
    assert.equal(await b.locator('.app-create-room-note').isHidden(), true, 'la salle sera notée : pas de réserve');
    assert.equal(await b.locator('.app-create-title').inputValue(), '', 'le titre reste à la personne');
    assert.equal(await b.locator('.app-date-start').inputValue(), '2026-12-11');
    const heures = await b.locator('.app-time-field, .app-create-time').evaluateAll(champs => champs.map(champ => champ.value));
    assert.deepEqual(heures.slice(0, 2), ['14:00', '15:30']);
    assert.equal(await b.locator('.app-create-choice[data-choice="12"]').getAttribute('aria-pressed'), 'true', 'Salle Vauban est cochée');
    assert.equal(await b.locator('.app-create-choice[data-choice="13"]').getAttribute('aria-pressed'), 'false');
    assert.deepEqual(await page.evaluate(() => globalThis.demandes), [], 'rien n\'est écrit sans le geste');
    await b.locator('.app-primary').click();
    assert.match(await b.locator('.app-bubble-reason').innerText(), /titre/i, 'sans titre : refusé et dit');
    assert.deepEqual(await page.evaluate(() => globalThis.demandes), []);
    await b.locator('.app-create-title').fill('Revue de projet');
    await b.locator('.app-primary').click();
    const [demande] = await page.evaluate(() => globalThis.demandes);
    assert.deepEqual([demande.titre, demande.debut, demande.fin, demande.values, demande.room], ['Revue de projet', '2026-12-11T14:00', '2026-12-11T15:30', { Salle: 12 }, { colId: 'Salle' }]);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('la personne peut changer de salle avant d\'enregistrer ; la demande suit son choix', async () => {
  const page = await banc.ouvrir({ largeur: 1100, hauteur: 700 });
  try {
    const b = await bulle(page);
    await b.locator('.app-create-choice[data-choice="13"]').click();
    await b.locator('.app-create-title').fill('Point');
    await b.locator('.app-primary').click();
    const [demande] = await page.evaluate(() => globalThis.demandes);
    assert.deepEqual(demande.values, { Salle: 13 });
    assert.deepEqual(demande.room, { colId: 'Salle' });
  } finally {
    await page.contexte.close();
  }
});

test('un agenda sans Référence vers la table des lieux (ou vers une autre table) : la salle est dite « pas notée », jamais posée d\'ailleurs ; l\'événement s\'écrit sans `room`', async () => {
  const page = await banc.ouvrir({ largeur: 1100, hauteur: 700 });
  try {
    for (const options of [{ ref: false }, { target: 'Autres_Lieux' }, { lieu: { nom: 'Salle Vauban', table: null, ligne: null } }]) {
      await page.evaluate(() => document.getElementById('essai')?.remove());
      const b = await bulle(page, options);
      assert.equal(await b.locator('.app-create-room-name').innerText(), 'Salle réservée : Salle Vauban', JSON.stringify(options));
      assert.match(await b.locator('.app-create-room-note').innerText(), /ne sera pas notée : cet agenda n'a pas d'attribut Lieu relié à la table des lieux de GFS/, JSON.stringify(options));
      assert.equal(await b.locator('.app-create-room-note').isVisible(), true);
      if (options.target) assert.equal(await b.locator('.app-create-choice[aria-pressed="true"]').count(), 0, 'aucune salle d\'une autre table n\'est cochée');
      await b.locator('.app-create-title').fill('Réunion');
      await b.locator('.app-primary').click();
      const [demande] = await page.evaluate(() => globalThis.demandes);
      assert.equal(demande.room, undefined, JSON.stringify(options));
      assert.equal(demande.values?.Salle, undefined, JSON.stringify(options));
    }
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

test('à 700 × 400, en anglais : la salle et sa réserve tiennent dans la bulle, qui tient dans le cadre', async () => {
  const page = await banc.ouvrir({ largeur: 700, hauteur: 400, langue: 'en-GB' });
  try {
    const b = await bulle(page, { langue: 'en', ref: false });
    assert.equal(await b.locator('.app-create-room-name').innerText(), 'Room to book: Salle Vauban');
    assert.match(await b.locator('.app-create-room-note').innerText(), /will not be recorded: this calendar has no Place attribute linked to the GFS places table/);
    const zone = await b.boundingBox();
    assert.ok(zone.x >= 0 && zone.x + zone.width <= 700, JSON.stringify(zone));
    await b.locator('.app-create-title').scrollIntoViewIfNeeded();
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

// La revérification à l'écriture : la coquille interroge l'hôte (roomTaken) avant d'écrire ; une salle prise refuse avec sa phrase, un contrôle impossible aussi, une salle libre laisse passer.
async function verifier(page, reponse) {
  return page.evaluate(async rep => {
    const { checkRoom } = await import('/app/shell.js');
    const { I18n } = await import('/kit/js/i18n.js');
    const ctx = { t: (cle, vars) => I18n.t(cle, vars), I18n, adapter: {
      roomTaken: async () => { if (rep === 'erreur') throw new Error('lecture'); return rep; },
      creationInfo: () => ({ fields: [{ colId: 'Salle', choices: [{ value: 12, label: 'Salle Vauban' }, { value: 13, label: 'Salle Foch' }] }] }) } };
    try {
      await checkRoom(ctx, { room: { colId: 'Salle' } }, { lieu: { nom: 'Salle Vauban' } });
      return { passe: true };
    } catch (error) {
      return { passe: false, texte: error.reasonText };
    }
  }, reponse);
}

test('à l\'écriture, la salle est revérifiée : prise (avec le titre, ou sans), contrôle impossible, libre', async () => {
  const page = await banc.ouvrir({ largeur: 1100, hauteur: 700 });
  try {
    assert.deepEqual(await verifier(page, null), { passe: true });
    const prise = await verifier(page, { titre: 'Atelier budget', debut: '2026-12-11T14:30', fin: '2026-12-11T16:00', room: 13 });
    assert.equal(prise.passe, false);
    assert.match(prise.texte, /^La salle « Salle Foch » est déjà prise \(ven\. 11 déc\., 14\sh\s30 – 16\sh\) par « Atelier budget » : choisissez un autre créneau ou une autre salle\.$/, prise.texte);
    const sansTitre = await verifier(page, { titre: '', debut: '2026-12-11T14:30', fin: '2026-12-11T16:00', room: 99 });
    assert.match(sansTitre.texte, /^La salle « Salle Vauban » est déjà prise \(ven\. 11 déc\., 14\sh\s30 – 16\sh\) : choisissez/, 'une salle inconnue de la liste : le nom de GFS');
    const impossible = await verifier(page, 'erreur');
    assert.deepEqual(impossible, { passe: false, texte: 'Calendrier+ n\'a pas pu vérifier que la salle est libre : réessayez.' });
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});

// L'hôte des agendas : l'ouverture de GFS au démarrage et l'appel `ouvrir` quand l'app est déjà là.
async function hote(page, opening, reponse = true, { ouvert = false, premier = null } = {}) {
  return page.evaluate(async ([ouverture, ok, ouvertAvant, premierId]) => {
    const { attachAgendaFiles } = await import('/app/agenda-open.js');
    const journal = [];
    let onOpen = null;
    const GfsLink = { opening: () => ouverture, onOpen: fn => { onOpen = fn; } };
    const source = { start: async () => { journal.push('source.start'); }, openAgenda: async id => { journal.push(['openAgenda', id]); }, agenda: () => (ouvertAvant ? { id: 9 } : null), firstAgendaId: async () => premierId, docTables: () => ({}) };
    const files = attachAgendaFiles({ I18n: { t: key => key, language: 'fr' }, source, record: () => {}, GfsLink, reserve: booking => { journal.push(['reserve', booking.lieu.ligne]); return ok; } });
    await files.start();
    const avant = [...journal];
    const premiere = await files.reserveFirst();
    const seconde = await files.reserveFirst();
    const appel = onOpen ? await onOpen(ouverture) : null;
    const sans = onOpen ? await onOpen({ fichier: null, type: '', raison: 'rien' }) : null;
    const agenda = onOpen ? await onOpen({ fichier: { id: '3', type: 'agenda' }, raison: 'ouvrir' }) : null;
    return { avant, premiere, seconde, appel, sans, agenda, journal };
  }, [opening, reponse, ouvert, premier]);
}

test('l\'hôte : la réservation du démarrage est préparée une fois, après le dessin ; l\'appel `ouvrir` la prépare aussi ; un agenda s\'ouvre comme avant', async () => {
  const page = await banc.ouvrir({ largeur: 1100, hauteur: 700 });
  try {
    const ouverture = { fichier: null, type: '', dossier: '', raison: 'reservation', reservation: { lieu: LIEU, debut: 1797000000, fin: 1797003600 } };
    const vu = await hote(page, ouverture);
    assert.deepEqual(vu.avant, ['source.start'], 'rien avant le dessin : la bulle a besoin de la barre');
    assert.deepEqual([vu.premiere, vu.seconde], [true, false], 'une seule fois : GFS ne la renvoie pas');
    assert.deepEqual([vu.appel, vu.sans, vu.agenda], [true, false, true]);
    assert.deepEqual(vu.journal, ['source.start', ['reserve', 12], ['reserve', 12], ['openAgenda', 3]]);
    assert.equal((await hote(page, ouverture, false)).appel, false, 'une bulle qui ne s\'ouvre pas : faux');
    // GFS n'ouvre aucun fichier pour « Réserver » : sans agenda ouvert, le premier agenda du document s'ouvre d'abord ; avec un agenda ouvert, il reste ; sans aucun agenda, rien ne s'ouvre.
    assert.deepEqual((await hote(page, ouverture, true, { premier: 5 })).journal.slice(0, 3), ['source.start', ['openAgenda', 5], ['reserve', 12]]);
    assert.deepEqual((await hote(page, ouverture, true, { ouvert: true, premier: 5 })).journal.filter(x => x[0] === 'openAgenda' && x[1] === 5), [], 'un agenda est déjà ouvert : on ne le change pas');
    assert.deepEqual((await hote(page, ouverture, true, { premier: null })).journal.slice(0, 2), ['source.start', ['reserve', 12]], 'aucun agenda : la bulle essaie et la phrase le dit');
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
});
