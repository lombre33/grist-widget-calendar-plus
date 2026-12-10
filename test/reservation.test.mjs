// « Réserver » (consigne 020 de GFS) : l'ouverture `reservation` lue, le créneau dans le fuseau de la colonne Début, la salle posée dans la Référence vers la table des lieux (jamais le
// nom), la revérification à l'écriture (série comprise, règle du kit), et ce que fait l'ouverture de l'hôte. Pur, sous Node ; l'écran est dans test/navigateur/reservation.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reservationOf, reservationProblem, roomConflict, roomPreset, slotOf } from '../app/reservation/reservation-model.js';
import { creationFields } from '../app/grist/create-cells.js';
import { draftFrom, requestOf } from '../app/bubble/draft.js';
import { attachAgendaFiles } from '../app/agenda-open.js';
import { agendaOpening } from '../app/grist/agenda-files.js';
import { TEXTS } from '../app/texts.js';

const utc = (y, mo, d, h = 0, mi = 0) => Date.UTC(y, mo - 1, d, h, mi) / 1000;
const LIEU = { nom: 'Salle Vauban', table: 'GFS_Places', ligne: 12 };
const OUVERTURE = { fichier: null, type: '', dossier: '', raison: 'reservation', reservation: { lieu: LIEU, debut: utc(2026, 12, 11, 13, 0), fin: utc(2026, 12, 11, 14, 0) } };

test('reservationOf : la réservation d\'une ouverture, lue avec méfiance ; rien d\'autre n\'ouvre', () => {
  assert.deepEqual(reservationOf(OUVERTURE), { lieu: LIEU, debut: utc(2026, 12, 11, 13), fin: utc(2026, 12, 11, 14) });
  assert.deepEqual(reservationOf({ reservation: { lieu: { nom: 'Salle', table: null, ligne: null }, debut: 100, fin: 200 } }).lieu, { nom: 'Salle', table: null, ligne: null }, 'GFS ne connaît pas la ligne : le nom seul');
  for (const mauvaise of [null, undefined, {}, { reservation: null }, { reservation: { lieu: LIEU, debut: 200, fin: 100 } }, { reservation: { lieu: LIEU, debut: 'hier', fin: 100 } },
    { reservation: { lieu: { nom: '', table: null, ligne: null }, debut: 100, fin: 200 } }, { reservation: { debut: 100, fin: 200 } }, { fichier: { id: '3', type: 'agenda' } }]) {
    assert.equal(reservationOf(mauvaise), null, JSON.stringify(mauvaise));
  }
  assert.equal(agendaOpening(OUVERTURE), null, 'une réservation n\'est pas l\'ouverture d\'un agenda : l\'app suit alors son ordre habituel');
});

test('slotOf : le créneau en dates du module, dans le fuseau de la colonne Début (heure d\'hiver, heure d\'été) ; pas de fuseau = pas d\'heure', () => {
  assert.deepEqual(slotOf(reservationOf(OUVERTURE), 'Europe/Paris'), { debut: '2026-12-11T14:00', fin: '2026-12-11T15:00' });
  assert.deepEqual(slotOf({ debut: utc(2026, 7, 1, 12), fin: utc(2026, 7, 1, 13, 30) }, 'Europe/Paris'), { debut: '2026-07-01T14:00', fin: '2026-07-01T15:30' });
  assert.deepEqual(slotOf({ debut: utc(2026, 12, 11, 23, 30), fin: utc(2026, 12, 12, 0, 30) }, 'UTC'), { debut: '2026-12-11T23:30', fin: '2026-12-12T00:30' });
  assert.equal(slotOf(reservationOf(OUVERTURE), null), null, 'une colonne Date ne garde pas l\'heure');
  assert.equal(slotOf(null, 'UTC'), null);
});

test('le créneau d\'une réservation dans la bulle : la durée vraie, y compris sur plus d\'un jour', () => {
  assert.deepEqual(requestOf(draftFrom({ debut: '2026-12-11T14:00', fin: '2026-12-11T15:30' }, { timed: true })), { debut: '2026-12-11T14:00', fin: '2026-12-11T15:30' });
  assert.deepEqual(requestOf(draftFrom({ debut: '2026-12-11T22:00', fin: '2026-12-12T01:00' }, { timed: true })), { debut: '2026-12-11T22:00', fin: '2026-12-12T01:00' }, 'à cheval sur minuit');
  assert.deepEqual(requestOf(draftFrom({ debut: '2026-12-11T14:00', fin: '2026-12-14T10:00' }, { timed: true })), { debut: '2026-12-11T14:00', fin: '2026-12-14T10:00' }, 'sur trois jours : la fin n\'est pas ramenée au lendemain');
});

const champ = (extra = {}) => ({ colId: 'Salle', label: 'Salle', kind: 'ref', choices: [{ value: 12, label: 'Salle Vauban' }, { value: 13, label: 'Salle Foch' }], display: 'chips', target: 'GFS_Places', ...extra });

test('roomPreset : la salle va dans la Référence qui vise la table des lieux dite par GFS, par son numéro ; une autre table, une salle non proposée ou sans ligne : rien', () => {
  assert.deepEqual(roomPreset([champ()], LIEU), { colId: 'Salle', label: 'Salle', value: 12 });
  assert.deepEqual(roomPreset([champ({ kind: 'refs' })], LIEU), { colId: 'Salle', label: 'Salle', value: [12] }, 'une Liste de références prend une liste');
  assert.equal(roomPreset([champ({ target: 'Autres_Lieux' })], LIEU), null, 'une autre table : on ignore la salle plutôt que de poser une ligne d\'ailleurs');
  assert.equal(roomPreset([champ({ choices: [{ value: 13, label: 'Salle Foch' }] })], LIEU), null, 'la salle n\'est pas offerte par l\'agenda');
  assert.equal(roomPreset([champ()], { nom: 'Salle Vauban', table: null, ligne: null }), null, 'jamais le nom dans une Référence');
  assert.equal(roomPreset([champ({ kind: 'text' }), champ({ kind: 'choice' })], LIEU), null);
  assert.deepEqual(roomPreset([champ({ colId: 'Ailleurs', target: 'Autres' }), champ({ colId: 'Lieu' })], LIEU)?.colId, 'Lieu', 'la première Référence qui convient');
  assert.equal(roomPreset(undefined, LIEU), null);
});

test('creationFields porte la table visée d\'une Référence (de quoi poser la salle)', () => {
  const colonne = { id: 'Salle', label: 'Salle', type: 'Ref:GFS_Places', isFormula: false, choices: [] };
  const labels = new Map([['Salle', new Map([[12, 'Salle Vauban']])]]);
  const [field] = creationFields({ attributes: [colonne], labels });
  assert.deepEqual([field.kind, field.target, field.choices.map(c => c.value)], ['ref', 'GFS_Places', [12]]);
});

// Une table d'événements : Titre, Début et Fin avec heures (Paris), la salle en Référence, la répétition et sa fin.
const COLONNES = [{ id: 'Title', type: 'Text' }, { id: 'Start', type: 'DateTime:Europe/Paris' }, { id: 'End', type: 'DateTime:Europe/Paris' }, { id: 'Salle', type: 'Ref:GFS_Places' },
  { id: 'Repeat', type: 'Choice' }, { id: 'RepeatUntil', type: 'Date' }].map(c => ({ ...c, label: c.id, isFormula: false, choices: [] }));
const MAPPING = { title: 'Title', start: 'Start', end: 'End' };
const ligne = (id, salle, debut, fin, extra = {}) => ({ id, Title: `Réunion ${id}`, Start: debut, End: fin, Salle: salle, ...extra });
// Le créneau demandé : 14 h à 15 h à Paris le 11/12/2026, soit 13 h à 14 h UTC (CRENEAU, les secondes des lignes).
const CRENEAU = [utc(2026, 12, 11, 13), utc(2026, 12, 11, 14)];
const gene = (rows, extra = {}) => roomConflict({ rows, columns: COLONNES, mapping: MAPPING, colId: 'Salle', value: 12, debut: '2026-12-11T14:00', fin: '2026-12-11T15:00', ...extra });

test('roomConflict : une salle prise sur le créneau est dite, avec le titre et le passage ; une autre salle, un autre créneau, des horaires qui se touchent : libre', () => {
  const prise = gene([ligne(1, 12, utc(2026, 12, 11, 13, 30), utc(2026, 12, 11, 14, 30))]);
  assert.deepEqual([prise.titre, prise.debut, prise.fin, prise.room], ['Réunion 1', utc(2026, 12, 11, 13, 30), utc(2026, 12, 11, 14, 30), 12]);
  assert.equal(gene([ligne(1, 13, utc(2026, 12, 11, 13, 30), utc(2026, 12, 11, 14, 30))]), null, 'une autre salle');
  assert.equal(gene([ligne(1, 12, utc(2026, 12, 11, 15), utc(2026, 12, 11, 16))]), null, 'une salle prise après');
  assert.equal(gene([ligne(1, 12, utc(2026, 12, 11, 12), utc(2026, 12, 11, 13))]), null, 'finit quand l\'autre commence : libre');
  assert.equal(gene([ligne(1, 12, utc(2026, 12, 11, 13), utc(2026, 12, 11, 14))])?.room, 12, 'le même créneau (14 h à 15 h à Paris) : prise');
  assert.equal(gene([ligne(1, 12, utc(2026, 12, 11, 13, 59), utc(2026, 12, 11, 14, 1))])?.room, 12, 'une minute de recouvrement');
});

test('roomConflict : une Liste de références, une salle vide ou nulle, des dates absentes ou une fin avant le début ne gênent pas à tort ; la salle choisie peut être une liste', () => {
  const liste = COLONNES.map(c => (c.id === 'Salle' ? { ...c, type: 'RefList:GFS_Places' } : c));
  assert.equal(gene([ligne(1, ['L', 11, 12], ...CRENEAU)], { columns: liste })?.room, 12, 'une Liste de références');
  assert.equal(gene([ligne(1, 12, ...CRENEAU)], { value: [12] })?.room, 12, 'la bulle donne un numéro, ou [numéro] pour une Liste de références');
  assert.equal(gene([ligne(1, 12, ...CRENEAU)], { value: 13 }), null, 'une autre salle choisie dans la bulle : celle-là est libre');
  for (const sans of [ligne(1, 0, ...CRENEAU), ligne(2, null, ...CRENEAU), ligne(3, 12, null, null), ligne(4, 12, CRENEAU[1], CRENEAU[0]), ligne(5, 12, 0, 0), ligne(6, 12, CRENEAU[0], null)]) {
    assert.equal(gene([sans]), null, JSON.stringify(sans));
  }
  assert.equal(gene([ligne(1, 12, ...CRENEAU)], { value: undefined }), null, 'aucune salle choisie : rien à vérifier');
  assert.equal(gene([ligne(1, 12, ...CRENEAU)], { colId: 'Absente' }), null);
  assert.equal(gene([ligne(1, 12, ...CRENEAU)], { debut: '2026-12-11T15:00', fin: '2026-12-11T14:00' }), null, 'un créneau à l\'envers ne se vérifie pas');
});

test('roomConflict : une série hebdomadaire prend la salle à chacun de ses passages (règle du kit), à travers le changement d\'heure, jusqu\'à sa fin ; une règle illisible compte une fois', () => {
  // Tous les lundis à 14 h (Paris) depuis le 19/10/2026 : l'heure d'hiver arrive le 25/10, la réunion reste à 14 h.
  const serie = ligne(1, 12, utc(2026, 10, 19, 12), utc(2026, 10, 19, 13), { Repeat: 'Chaque semaine' });
  const lundi = (jour, h = 14) => ({ debut: `2026-${jour}T${h}:00`, fin: `2026-${jour}T${h + 1}:00` });
  assert.equal(gene([serie], lundi('11-02')) !== null, true, 'le lundi 2 novembre à 14 h (13 h UTC) : prise par la série');
  assert.equal(gene([serie], lundi('11-02', 15)), null, 'à 15 h : libre');
  assert.equal(gene([serie], { debut: '2026-11-03T14:00', fin: '2026-11-03T15:00' }), null, 'le mardi : libre');
  assert.equal(gene([serie], lundi('12-14')) !== null, true, 'plus tard dans la série');
  const finie = { ...serie, RepeatUntil: Date.UTC(2026, 10, 9) / 1000 };
  assert.equal(gene([finie], lundi('11-09')) !== null, true, 'le dernier jour de la série compte');
  assert.equal(gene([finie], lundi('11-16')), null, 'après la fin de la série : libre');
  assert.equal(gene([{ ...serie, Repeat: 'Le mardi' }], lundi('11-02')), null, 'une règle illisible : l\'événement compte une fois, à sa date');
  assert.equal(gene([{ ...serie, Repeat: 'Le mardi' }], lundi('10-19')) !== null, true, 'à sa date il compte');
});

test('roomConflict : sans colonne Début ou Fin avec heures (colonne Date), rien à vérifier', () => {
  const dates = COLONNES.map(c => (c.id === 'Start' || c.id === 'End' ? { ...c, type: 'Date' } : c));
  assert.equal(roomConflict({ rows: [ligne(1, 12, utc(2026, 12, 11), utc(2026, 12, 12))], columns: dates, mapping: MAPPING, colId: 'Salle', value: 12, debut: '2026-12-11T14:00', fin: '2026-12-11T15:00' }), null);
  assert.equal(roomConflict({ rows: [], columns: COLONNES, mapping: { title: 'Title' }, colId: 'Salle', value: 12, debut: '2026-12-11T14:00', fin: '2026-12-11T15:00' }), null);
});

test('reservationProblem : pas d\'état prêt, écriture refusée, ou colonne Début sans heure : une raison dite ; sinon rien', () => {
  assert.equal(reservationProblem({ info: null }), 'reserve.notReady');
  assert.equal(reservationProblem({ info: { timed: true }, readOnly: 'create.readOnly' }), 'create.readOnly');
  assert.equal(reservationProblem({ info: { timed: false } }), 'reserve.noHour');
  assert.equal(reservationProblem({ info: { timed: true } }), null);
  for (const key of ['reserve.room', 'reserve.notWritten', 'reserve.notReady', 'reserve.noHour', 'reserve.taken', 'reserve.takenUntitled', 'reserve.checkFailed', 'reserve.hidden']) assert.ok(TEXTS[key]?.fr && TEXTS[key]?.en, key);
});

test('le manifeste proposé à GFS déclare « Réserver » : ouverture.reservation et actions.lieux.reserver (sans quoi GFS grise sa ligne « pas encore »), à côté de la Référence des lieux', async () => {
  const { readFileSync } = await import('node:fs');
  const manifeste = JSON.parse(readFileSync('docs/demandes-gfs/manifeste-calendrier.json', 'utf8'));
  assert.equal(manifeste.ouverture.reservation, true);
  assert.deepEqual(manifeste.actions.lieux.reserver, { fr: 'agenda de la salle', en: 'room calendar' });
  assert.equal(manifeste.actions.lieux.reference, true, 'la 017 reste déclarée');
  assert.deepEqual([manifeste.ouverture.fichier, manifeste.ouverture.nouveau, manifeste.ouverture.modele], [true, true, true], 'les autres ouvertures restent');
});

test('firstAgendaId : l\'agenda où poser une réservation quand aucun n\'est ouvert est le premier que la personne lit ; sans table d\'agendas, ou sans agenda, rien', async () => {
  const { agendaGestures } = await import('../app/grist/agenda-source.js');
  const lignes = { id: [4, 7], Name: ['Salles', 'Équipe'], Kind: ['agenda', 'agenda'], Settings: ['', ''] };
  const fabrique = (tables, rows) => agendaGestures({ state: { model: { tables } }, port: { fetchTable: async () => rows }, pending: { track: p => p }, reload: async () => {}, identity: { me: () => null }, current: { get: () => null, set: () => {} } });
  const prets = { Calendrier_Agendas: { columns: [] }, Calendrier_Events: { columns: [] } };
  assert.equal(await fabrique(prets, lignes).firstAgendaId(), 4);
  assert.equal(await fabrique(prets, { id: [], Name: [], Kind: [], Settings: [] }).firstAgendaId(), null, 'aucun agenda');
  assert.equal(await fabrique({ Calendrier_Events: { columns: [] } }, lignes).firstAgendaId(), null, 'pas de table d\'agendas');
  assert.equal(await fabrique({ Calendrier_Agendas: { columns: [] } }, lignes).firstAgendaId(), null, 'pas de table d\'événements');
});
