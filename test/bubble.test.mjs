// Les bulles de l'hôte (lot C) : leurs parties pures. La place d'une bulle près de son ancre (app/bubble/popover.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placeBubble } from '../app/bubble/popover.js';

const rect = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height });
const page = rect(0, 0, 1400, 800);

test('placeBubble : à droite de l\'ancre, à sa hauteur', () => {
  assert.deepEqual(placeBubble({ anchor: rect(300, 350, 210, 80), frame: page, width: 400, height: 380, minTop: 56 }), { left: 518, top: 350 });
});

test('placeBubble : à gauche quand la droite déborde', () => {
  assert.deepEqual(placeBubble({ anchor: rect(1100, 350, 210, 80), frame: page, width: 400, height: 380, minTop: 56 }), { left: 692, top: 350 });
});

test('placeBubble : ni à droite ni à gauche, centrée sur l\'ancre, dans le cadre', () => {
  const narrow = rect(0, 0, 700, 400);
  assert.deepEqual(placeBubble({ anchor: rect(180, 200, 180, 40), frame: narrow, width: 380, height: 300, minTop: 52 }), { left: 80, top: 92 });
});

test('placeBubble : jamais sous la barre ni sous le bas du cadre', () => {
  assert.equal(placeBubble({ anchor: rect(300, 10, 100, 30), frame: page, width: 400, height: 380, minTop: 56 }).top, 56);
  assert.equal(placeBubble({ anchor: rect(300, 700, 100, 30), frame: page, width: 400, height: 380, minTop: 56 }).top, 412);
});

test('placeBubble : un cadre trop bas pour la bulle la met en haut', () => {
  assert.equal(placeBubble({ anchor: rect(100, 300, 100, 30), frame: rect(0, 0, 700, 400), width: 380, height: 380, minTop: 52 }).top, 8);
});

test('placeBubble : une ancre très large (une journée entière) se réduit au point touché', () => {
  const at = placeBubble({ anchor: rect(100, 300, 1200, 24), frame: page, width: 400, height: 300, minTop: 56, point: { x: 400, y: 310 } });
  assert.deepEqual(at, { left: 414, top: 310 });
});

test('placeBubble : un cadre décalé (la gouttière de la barre de GFS) compte', () => {
  assert.deepEqual(placeBubble({ anchor: rect(340, 380, 210, 80), frame: rect(40, 30, 1360, 770), width: 400, height: 380, minTop: 56 }), { left: 518, top: 350 });
});

test('when : les heures « 9 h 30 », « 9 h », « 9:30 AM », « 12 PM », minuit', async () => {
  const { readableHour } = await import('../app/bubble/when.js');
  assert.equal(readableHour(570, 'fr'), '9 h 30');
  assert.equal(readableHour(540, 'fr'), '9 h');
  assert.equal(readableHour(570, 'en'), '9:30 AM');
  assert.equal(readableHour(720, 'en'), '12 PM');
  assert.equal(readableHour(0, 'en'), '12 AM');
  assert.equal(readableHour(1440, 'fr'), '0 h');
});

test('when : la ligne de la fiche, comme la maquette (créneau, journée, plusieurs jours, sans date)', async () => {
  const { eventWhen } = await import('../app/bubble/when.js');
  const words = { allDay: 'journée', noDate: 'Sans date' };
  assert.equal(eventWhen({ debut: '2026-11-24T14:00', fin: '2026-11-24T16:00' }, 'fr', words), 'mardi 24 novembre 2026 · 14 h – 16 h');
  assert.equal(eventWhen({ debut: '2026-11-24T14:00', fin: null }, 'fr', words), 'mardi 24 novembre 2026 · 14 h');
  assert.equal(eventWhen({ debut: '2026-11-24', fin: null }, 'fr', words), 'mardi 24 novembre 2026 · journée');
  assert.equal(eventWhen({ debut: '2026-11-24', fin: '2026-11-26' }, 'fr', words), 'mardi 24 novembre 2026 → jeudi 26 novembre 2026 · journée');
  assert.equal(eventWhen({ debut: '2026-11-24T22:00', fin: '2026-11-25T02:00' }, 'fr', words), 'mardi 24 novembre 2026, 22 h → mercredi 25 novembre 2026, 2 h');
  assert.equal(eventWhen({ debut: null, fin: null }, 'fr', words), 'Sans date');
  assert.equal(eventWhen({ debut: '2026-11-24T14:00', fin: '2026-11-24T16:30' }, 'en', { allDay: 'all day', noDate: 'No date' }), 'Tuesday, November 24, 2026 · 2 PM – 4:30 PM');
});

test('draft : un créneau du module garde son heure et sa durée ; une case du Mois est une journée', async () => {
  const { draftFrom } = await import('../app/bubble/draft.js');
  assert.deepEqual(draftFrom({ debut: '2026-11-25T16:00', fin: '2026-11-25T17:00' }, { timed: true }), { day: '2026-11-25', minute: 960, origin: 960, duration: 60 });
  assert.deepEqual(draftFrom({ debut: '2026-11-25T23:30', fin: '2026-11-26T00:30' }, { timed: true }), { day: '2026-11-25', minute: 1410, origin: 1410, duration: 60 });
  assert.deepEqual(draftFrom({ debut: '2026-11-25', fin: '2026-11-25' }, { timed: true }), { day: '2026-11-25', minute: null, origin: null, duration: 60 });
  assert.deepEqual(draftFrom({ debut: '2026-11-25T16:00', fin: '2026-11-25T17:00' }, { timed: false }), { day: '2026-11-25', minute: null, origin: null, duration: 60 }, 'une colonne Date ne garde que le jour');
});

test('draft : les pastilles de durée ; « Journée » puis une durée reprend l\'heure du geste, ou 10 h', async () => {
  const { draftFrom, isPicked, pickDuration } = await import('../app/bubble/draft.js');
  const slot = draftFrom({ debut: '2026-11-25T16:00', fin: '2026-11-25T17:00' }, { timed: true });
  assert.equal(isPicked(slot, 60), true);
  assert.equal(isPicked(slot, 0), false);
  const allDay = pickDuration(slot, 0);
  assert.equal(allDay.minute, null);
  assert.equal(isPicked(allDay, 0), true);
  assert.deepEqual(pickDuration(allDay, 90), { day: '2026-11-25', minute: 960, origin: 960, duration: 90 });
  const fromMonth = draftFrom({ debut: '2026-11-25', fin: '2026-11-25' }, { timed: true });
  assert.equal(pickDuration(fromMonth, 30).minute, 600);
});

test('draft : ce qui part vers Grist, la fin pouvant tomber le lendemain', async () => {
  const { requestOf } = await import('../app/bubble/draft.js');
  assert.deepEqual(requestOf({ day: '2026-11-25', minute: 960, duration: 90 }), { debut: '2026-11-25T16:00', fin: '2026-11-25T17:30' });
  assert.deepEqual(requestOf({ day: '2026-11-30', minute: 1410, duration: 60 }), { debut: '2026-11-30T23:30', fin: '2026-12-01T00:30' });
  assert.deepEqual(requestOf({ day: '2026-11-25', minute: null, duration: 60 }), { debut: '2026-11-25', fin: '2026-11-25' });
});

test('draft : la ligne de la bulle (« mercredi 25 novembre · 16 h – 17 h »)', async () => {
  const { draftWhen } = await import('../app/bubble/draft.js');
  const words = { allDay: 'journée' };
  assert.equal(draftWhen({ day: '2026-11-25', minute: 960, duration: 60 }, 'fr', words), 'mercredi 25 novembre · 16 h – 17 h');
  assert.equal(draftWhen({ day: '2026-11-25', minute: null, duration: 60 }, 'fr', words), 'mercredi 25 novembre · journée');
  assert.equal(draftWhen({ day: '2026-11-25', minute: 1410, duration: 60 }, 'en', { allDay: 'all day' }), 'Wednesday, November 25 · 11:30 PM – 12:30 AM');
});

const colD = (id, type, extra = {}) => ({ id, label: id, type, isFormula: false, choices: [], ...extra });
const typeCol = colD('Type', 'Choice', { label: 'Catégorie', choices: [{ value: 'Réunion', fill: '#e3ecfd', text: '#2a5bd7' }, { value: 'Jalon' }] });

test('details : la fiche montre la table, la valeur de la couleur, puis chaque attribut rempli (références nommées, Oui / non)', async () => {
  const { eventDetails } = await import('../app/bubble/details.js');
  const attributes = [typeCol, colD('Tags', 'ChoiceList', { label: 'Mots-clés' }), colD('Lieu', 'Ref:Salles', { label: 'Salle' }), colD('Visio', 'Bool'), colD('Vide', 'Choice')];
  const row = { id: 3, Type: 'Réunion', Tags: ['L', 'budget', 'arbitrage'], Lieu: 4, Visio: true, Vide: null };
  const details = eventDetails({ table: 'Evenements', row, attributes, labels: new Map([['Lieu', new Map([[4, 'Salle Turing']])]]), colorColumn: typeCol, words: { yes: 'Oui', no: 'Non' } });
  assert.deepEqual(details, { agenda: 'Evenements', kind: 'Réunion', rows: [
    { id: 'Tags', label: 'Mots-clés', value: 'budget, arbitrage', kind: 'tag', href: null }, { id: 'Lieu', label: 'Salle', value: 'Salle Turing', kind: 'tag', href: null },
    { id: 'Visio', label: 'Visio', value: 'Oui', kind: 'tag', href: null }], notes: null, items: [
    { type: 'row', id: 'Tags', label: 'Mots-clés', value: 'budget, arbitrage', kind: 'tag', href: null }, { type: 'row', id: 'Lieu', label: 'Salle', value: 'Salle Turing', kind: 'tag', href: null },
    { type: 'row', id: 'Visio', label: 'Visio', value: 'Oui', kind: 'tag', href: null }] });
});

test('details : une ligne introuvable (relue entre-temps) ne montre que la table', async () => {
  const { eventDetails } = await import('../app/bubble/details.js');
  assert.deepEqual(eventDetails({ table: 'E', row: null, attributes: [typeCol], colorColumn: typeCol }), { agenda: 'E', kind: '', rows: [], notes: null });
});

test('details : une référence sans texte connu s\'écrit « #id »', async () => {
  const { cellText } = await import('../app/bubble/details.js');
  assert.equal(cellText(['L', 2, 5], colD('Qui', 'RefList:Gens'), { labels: new Map([[2, 'Ada']]) }), 'Ada, #5');
  assert.equal(cellText(false, colD('Fait', 'Bool'), { words: { yes: 'Yes', no: 'No' } }), 'No');
});

test('details : les pastilles de création viennent de la colonne des couleurs, sinon du premier attribut Choix ; jamais d\'une formule', async () => {
  const { creationChoices } = await import('../app/bubble/details.js');
  assert.deepEqual(creationChoices({ colorColumn: typeCol, attributes: [] }), { colId: 'Type', label: 'Catégorie', options: [{ value: 'Réunion', fill: '#e3ecfd', text: '#2a5bd7' }, { value: 'Jalon', fill: null, text: null }] });
  const niveau = colD('Niveau', 'Choice', { choices: [{ value: 'A' }] });
  assert.equal(creationChoices({ colorColumn: { ...typeCol, isFormula: true }, attributes: [colD('Tags', 'ChoiceList', { choices: [{ value: 'x' }] }), niveau] }).colId, 'Niveau');
  assert.equal(creationChoices({ colorColumn: null, attributes: [colD('Ref', 'Ref:Gens')] }), null);
  const many = colD('Many', 'Choice', { choices: Array.from({ length: 12 }, (_, i) => ({ value: `v${i}` })) });
  assert.equal(creationChoices({ attributes: [many] }).options.length, 7, 'sept pastilles au plus, comme la maquette');
});

test('draft : sans colonne Fin, la ligne ne montre que l\'heure de début (seule elle s\'écrit)', async () => {
  const { draftWhen } = await import('../app/bubble/draft.js');
  assert.equal(draftWhen({ day: '2026-11-25', minute: 960, duration: 60 }, 'fr', { allDay: 'journée' }, { withEnd: false }), 'mercredi 25 novembre · 16 h');
});

test('when : la date courte des avis (« mer. 25 nov., 10 h »)', async () => {
  const { shortWhen } = await import('../app/bubble/when.js');
  assert.equal(shortWhen('2026-11-25T10:00', 'fr'), 'mer. 25 nov., 10 h');
  assert.equal(shortWhen('2026-11-25', 'fr'), 'mer. 25 nov.');
  assert.equal(shortWhen('2026-11-25T10:30', 'en'), 'Wed, Nov 25, 10:30 AM');
  assert.equal(shortWhen(null, 'fr'), '');
});
