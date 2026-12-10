// Les agendas en lien (idée d'Antoine du 02/12/2026, choix « liens directs seulement ») : lecture d'un .ics (Google, Outlook, iCloud, Nextcloud, Proton), répétitions dépliées,
// fuseaux, liste enregistrée, lecture à l'ouverture, fiche en lecture seule. Ce qu'un agenda réel laisse lire depuis une page (CORS) ne se mesure pas ici : voir docs/etudes-idees.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { knownZone, parseIcs, readDuration, readProperty, readTime, unescapeText, unfold } from '../app/feeds/ics-read.js';
import { feedLines, instantOf } from '../app/feeds/feed-lines.js';
import { OCCURRENCES_MAX as MAX_OCCURRENCES, lireRegle as readRule, occurrences } from '../kit/js/calendrier/noyau/repetitions.js';
import { cleanFeeds, feedName, feedProblem, feedUrl, feedWindow, withFeed, withoutFeed, MAX_FEEDS } from '../app/feeds/feeds.js';
import { createFeeds, fetchFeed } from '../app/feeds/feed-host.js';
import { feedNotice } from '../app/feeds/feeds-attach.js';
import { feedStatus } from '../app/feeds/feeds-window.js';
import { gristShellAdapter, moveRefusal, taskRefusal } from '../app/grist/shell-adapter.js';
import { toIcs } from '../app/export/ics.js';

const cal = (...events) => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'X-WR-CALNAME:Équipe', 'X-WR-TIMEZONE:Europe/Paris', ...events.flatMap(e => ['BEGIN:VEVENT', ...e, 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n');
const lines = (text, options = {}) => feedLines(parseIcs(text), { feedId: 'ics:1', zone: 'Europe/Paris', from: '2026-01-01', to: '2027-12-31', ...options }).lines;
const brief = list => list.map(l => [l.titre, l.debut, l.fin]);

test('unfold, readProperty, unescapeText : lignes pliées, paramètres entre guillemets, texte échappé', () => {
  assert.deepEqual(unfold('SUMMARY:Long\r\n  titre\r\nX:y'), ['SUMMARY:Long titre', 'X:y']);
  assert.deepEqual(readProperty('DTSTART;TZID="Europe/Paris";VALUE=DATE-TIME:20261202T093000'), { name: 'DTSTART', params: { TZID: 'Europe/Paris', VALUE: 'DATE-TIME' }, value: '20261202T093000' });
  assert.deepEqual(readProperty('ATTENDEE;CN="Dupont: Ada":mailto:a@b.c').value, 'mailto:a@b.c');
  assert.equal(readProperty('pas de deux-points'), null);
  assert.equal(unescapeText('a\\, b\\; c\\nd\\Ne\\\\f'), 'a, b; c\nd\ne\\f');
});

test('readTime, knownZone, readDuration : date, UTC, TZID IANA, Windows (Outlook) ou Mozilla ; dates impossibles refusées', () => {
  assert.deepEqual(readTime({ params: {}, value: '20261202' }), { y: 2026, m: 12, d: 2, h: 0, mi: 0, s: 0, allDay: true, utc: false, zone: null });
  assert.equal(readTime({ params: {}, value: '20261202T083000Z' }).utc, true);
  assert.equal(readTime({ params: { TZID: 'Romance Standard Time' }, value: '20261202T093000' }).zone, 'Europe/Paris');
  assert.equal(readTime({ params: { TZID: '/mozilla.org/20050126_1/Europe/Berlin' }, value: '20261202T093000' }).zone, 'Europe/Berlin');
  assert.equal(readTime({ params: { TZID: 'Fuseau inventé' }, value: '20261202T093000' }).zone, null);
  for (const value of ['20260230', '2026-12-02', '', 'demain']) assert.equal(readTime({ params: {}, value }), null, value);
  assert.equal(knownZone('Pacific Standard Time'), 'America/Los_Angeles');
  assert.equal(readDuration('PT1H30M'), 5400);
  assert.equal(readDuration('P1W'), 604800);
  assert.equal(readDuration('P1DT2H'), 93600);
  assert.equal(readDuration('P'), null);
  assert.equal(readDuration('n\'importe'), null);
});

test('parseIcs : nom, fuseau, événements ; les VALARM et VTIMEZONE ne s\'y mêlent pas ; sans DTSTART : compté ; pas un agenda : erreur', () => {
  const text = cal(['UID:1', 'DTSTART:20261202T080000Z', 'SUMMARY:Point', 'BEGIN:VALARM', 'TRIGGER:-PT15M', 'DESCRIPTION:Rappel', 'END:VALARM', 'DESCRIPTION:- [ ] Ordre du jour'], ['UID:2', 'SUMMARY:Sans date'])
    .replace('VERSION:2.0', 'VERSION:2.0\r\nBEGIN:VTIMEZONE\r\nTZID:Europe/Paris\r\nBEGIN:STANDARD\r\nDTSTART:19701025T030000\r\nEND:STANDARD\r\nEND:VTIMEZONE');
  const parsed = parseIcs(text);
  assert.equal(parsed.name, 'Équipe');
  assert.equal(parsed.zone, 'Europe/Paris');
  assert.equal(parsed.events.length, 1);
  assert.equal(parsed.skipped, 1);
  assert.equal(parsed.events[0].description, '- [ ] Ordre du jour', 'la description de l\'alarme ne remplace pas celle de l\'événement');
  assert.throws(() => parseIcs('<html>Connexion</html>'), /agenda illisible/);
});

test('feedLines : une heure UTC, une heure TZID et une heure flottante placées au fuseau du calendrier ; fin par DTEND ou DURATION', () => {
  const text = cal(['UID:a', 'DTSTART:20261202T080000Z', 'DTEND:20261202T090000Z', 'SUMMARY:UTC'],
    ['UID:b', 'DTSTART;TZID=America/New_York:20260701T090000', 'DURATION:PT2H', 'SUMMARY:New York en été'],
    ['UID:c', 'DTSTART:20261203T140000', 'SUMMARY:Flottante'],
    ['UID:d', 'DTSTART;TZID=Romance Standard Time:20261029T090000', 'DTEND;TZID=Romance Standard Time:20261029T100000', 'SUMMARY:Outlook après le changement d\'heure']);
  assert.deepEqual(brief(lines(text)), [['UTC', '2026-12-02T09:00', '2026-12-02T10:00'], ['New York en été', '2026-07-01T15:00', '2026-07-01T17:00'], ['Flottante', '2026-12-03T14:00', null],
    ['Outlook après le changement d\'heure', '2026-10-29T09:00', '2026-10-29T10:00']]);
  assert.deepEqual(brief(lines(text, { zone: 'UTC' }))[2], ['Flottante', '2026-12-03T13:00', null], 'flottante : l\'heure de l\'agenda (X-WR-TIMEZONE), vue en UTC');
});

test('feedLines : journées entières, DTEND exclusif ; lignes en lecture seule, d\'identifiant « ics:1:n », avec lieu, description et nom de l\'agenda', () => {
  const [conge, jour] = lines(cal(['UID:a', 'DTSTART;VALUE=DATE:20261224', 'DTEND;VALUE=DATE:20261227', 'SUMMARY:Congé', 'LOCATION:Maison', 'DESCRIPTION:Repos'],
    ['UID:b', 'DTSTART;VALUE=DATE:20261202', 'DTEND;VALUE=DATE:20261203', 'SUMMARY:Jour']), { name: 'Équipe' });
  assert.deepEqual([conge.id, conge.debut, conge.fin, conge.avecHeure, conge.modifiable, conge.lieu, conge.description, conge.categorie, conge.source], ['ics:1:1', '2026-12-24', '2026-12-26', false, false, 'Maison', 'Repos', 'Équipe', 'ics:1']);
  assert.deepEqual([jour.debut, jour.fin], ['2026-12-02', null]);
});

test('readRule et occurrences : chaque jour, chaque semaine (BYDAY), chaque mois (2e mardi, dernier vendredi, le 31), chaque année ; COUNT, UNTIL, INTERVAL, EXDATE, RDATE', () => {
  const ev = (rrule, extra = {}) => ({ start: readTime({ params: { TZID: 'Europe/Paris' }, value: '20261102T090000' }), rrule, exdates: [], rdates: [], ...extra });
  const days = list => list.map(t => `${t.y}-${String(t.m).padStart(2, '0')}-${String(t.d).padStart(2, '0')}`);
  assert.equal(readRule('FREQ=HOURLY'), null);
  assert.deepEqual(days(occurrences(ev('FREQ=DAILY;COUNT=3'))), ['2026-11-02', '2026-11-03', '2026-11-04']);
  assert.deepEqual(days(occurrences(ev('FREQ=WEEKLY;BYDAY=MO,WE;COUNT=4'))), ['2026-11-02', '2026-11-04', '2026-11-09', '2026-11-11']);
  assert.deepEqual(days(occurrences(ev('FREQ=WEEKLY;INTERVAL=2;UNTIL=20261201T000000Z'))), ['2026-11-02', '2026-11-16', '2026-11-30']);
  assert.deepEqual(days(occurrences(ev('FREQ=MONTHLY;BYDAY=2TU;COUNT=3'))), ['2026-11-02', '2026-11-10', '2026-12-08'], 'le premier début compte même s\'il n\'est pas un 2e mardi (RFC 5545)');
  assert.deepEqual(days(occurrences(ev('FREQ=MONTHLY;BYDAY=-1FR;COUNT=3'))), ['2026-11-02', '2026-11-27', '2026-12-25']);
  assert.deepEqual(days(occurrences({ ...ev('FREQ=MONTHLY;COUNT=4'), start: { ...ev().start, d: 31, m: 10 } })), ['2026-10-31', '2026-12-31', '2027-01-31', '2027-03-31'], 'un mois sans 31 est sauté');
  assert.deepEqual(days(occurrences(ev('FREQ=YEARLY;COUNT=2'))), ['2026-11-02', '2027-11-02']);
  const exdate = readTime({ params: { TZID: 'Europe/Paris' }, value: '20261103T090000' });
  const rdate = readTime({ params: {}, value: '20261225' });
  assert.deepEqual(days(occurrences(ev('FREQ=DAILY;COUNT=3', { exdates: [exdate], rdates: [rdate] }))), ['2026-11-02', '2026-11-04', '2026-12-25']);
  assert.equal(occurrences(ev('FREQ=DAILY')).length, MAX_OCCURRENCES, 'sans fin : coupé');
  assert.equal(occurrences(ev('FREQ=DAILY'), { to: Date.UTC(2026, 10, 9) / 86400000 }).length, 8, 'jusqu\'à la fin de la fenêtre');
});

test('feedLines : l\'heure murale d\'une réunion répétée tient au changement d\'heure ; une occurrence modifiée remplace la sienne, une annulée disparaît ; la fenêtre coupe', () => {
  const text = cal(['UID:r', 'DTSTART;TZID=Europe/Paris:20261019T090000', 'DTEND;TZID=Europe/Paris:20261019T100000', 'RRULE:FREQ=WEEKLY;COUNT=4', 'SUMMARY:Hebdo'],
    ['UID:r', 'RECURRENCE-ID;TZID=Europe/Paris:20261102T090000', 'DTSTART;TZID=Europe/Paris:20261102T140000', 'DTEND;TZID=Europe/Paris:20261102T150000', 'SUMMARY:Hebdo déplacé'],
    ['UID:r', 'RECURRENCE-ID;TZID=Europe/Paris:20261109T090000', 'DTSTART;TZID=Europe/Paris:20261109T090000', 'STATUS:CANCELLED', 'SUMMARY:Hebdo']);
  assert.deepEqual(brief(lines(text)), [['Hebdo', '2026-10-19T09:00', '2026-10-19T10:00'], ['Hebdo', '2026-10-26T09:00', '2026-10-26T10:00'], ['Hebdo déplacé', '2026-11-02T14:00', '2026-11-02T15:00']]);
  assert.deepEqual(brief(lines(text, { from: '2026-10-25', to: '2026-10-31' })), [['Hebdo', '2026-10-26T09:00', '2026-10-26T10:00']]);
  assert.equal(feedLines(parseIcs(cal(['UID:x', 'DTSTART:20260101T080000Z', 'RRULE:FREQ=DAILY', 'SUMMARY:Sans fin'])), { feedId: 'ics:1', zone: 'UTC', from: '2026-01-01', to: '2030-01-01' }).cut, true);
});

test('aller-retour : un agenda exporté par Calendrier+ se relit à l\'identique', () => {
  const source = [{ id: 1, titre: 'Point, équipe', debut: '2026-12-02T09:30', fin: '2026-12-02T10:30', lieu: 'Salle 2' }, { id: 2, titre: 'Congé', debut: '2026-12-24', fin: '2026-12-26' }];
  const back = lines(toIcs(source, { zone: 'Europe/Paris', source: 'Ev' }).text);
  assert.deepEqual(back.map(l => [l.titre, l.debut, l.fin, l.lieu]), [['Point, équipe', '2026-12-02T09:30', '2026-12-02T10:30', 'Salle 2'], ['Congé', '2026-12-24', '2026-12-26', '']]);
  assert.equal(instantOf({ y: 2026, m: 12, d: 2, h: 8, mi: 30, s: 0, utc: true }), Date.UTC(2026, 11, 2, 8, 30) / 1000);
});

test('feedUrl, feedName, cleanFeeds, withFeed, withoutFeed : webcal:// devient https://, http refusé, sans double, cinq au plus', () => {
  assert.equal(feedUrl(' webcal://p01-caldav.icloud.com/published/2/abc '), 'https://p01-caldav.icloud.com/published/2/abc');
  assert.throws(() => feedUrl('http://exemple.fr/a.ics'), /feeds\.notHttps/);
  assert.throws(() => feedUrl('pas un lien'), /feeds\.badUrl/);
  assert.equal(feedName('', 'https://calendar.google.com/x.ics'), 'calendar.google.com');
  assert.equal(feedName('  Perso ', 'https://a.b/'), 'Perso');
  assert.deepEqual(cleanFeeds([{ url: 'https://a.b/1' }, { url: 'https://a.b/1', name: 'double' }, { url: 'ftp://a.b' }, null, 'x']), [{ url: 'https://a.b/1', name: 'a.b' }]);
  assert.deepEqual(cleanFeeds('x'), []);
  const one = withFeed([], { url: 'webcal://a.b/1', name: 'Un' });
  assert.deepEqual(one, [{ url: 'https://a.b/1', name: 'Un' }]);
  assert.throws(() => withFeed(one, { url: 'https://a.b/1' }), /feeds\.already/);
  const full = Array.from({ length: MAX_FEEDS }, (_, i) => ({ url: `https://a.b/${i}` }));
  assert.throws(() => withFeed(full, { url: 'https://a.b/x' }), /feeds\.limit/);
  assert.deepEqual(withoutFeed(one, 'https://a.b/1'), []);
});

test('feedProblem et feedWindow : refus du navigateur, erreur http, pas un agenda ; six mois avant, dix-huit après', () => {
  assert.equal(feedProblem(new TypeError('Failed to fetch')), 'feeds.blocked');
  assert.equal(feedProblem(new Error('http 404')), 'feeds.http');
  assert.equal(feedProblem(new Error('agenda illisible : pas de BEGIN:VCALENDAR')), 'feeds.notIcs');
  assert.deepEqual(feedWindow('2026-12-02'), { from: '2026-06-02', to: '2028-06-02' });
});

test('fetchFeed : sans cookie ni cache ; une réponse non 2xx est « http NNN »', async () => {
  const calls = [];
  const ok = async (url, init) => { calls.push([url, init.credentials, init.cache]); return { ok: true, status: 200, text: async () => 'BEGIN:VCALENDAR' }; };
  assert.equal(await fetchFeed('https://a.b/c.ics', { fetchImpl: ok }), 'BEGIN:VCALENDAR');
  assert.deepEqual(calls, [['https://a.b/c.ics', 'omit', 'no-store']]);
  await assert.rejects(fetchFeed('https://a.b/c.ics', { fetchImpl: async () => ({ ok: false, status: 403 }) }), /http 403/);
});

test('createFeeds : lit chaque lien à la première liste, pas deux fois la même ; un lien bloqué garde sa raison ; la fiche lit la description', async () => {
  const asked = [];
  let changes = 0;
  const texts = { 'https://a.b/1': cal(['UID:1', 'DTSTART:20261202T080000Z', 'SUMMARY:Point', 'DESCRIPTION:- [x] Fait']) };
  const feeds = createFeeds({ fetchText: async url => { asked.push(url); if (!texts[url]) throw new TypeError('Failed to fetch'); return texts[url]; }, zone: () => 'Europe/Paris', today: () => '2026-12-02', onChange: () => { changes += 1; } });
  const list = [{ url: 'https://a.b/1', name: 'Un' }, { url: 'https://a.b/2', name: 'Deux' }];
  feeds.use(list);
  assert.equal(feeds.results()[0].loading, true);
  await new Promise(r => setTimeout(r, 20));
  feeds.use(JSON.parse(JSON.stringify(list)));
  await new Promise(r => setTimeout(r, 20));
  assert.deepEqual(asked, ['https://a.b/1', 'https://a.b/2'], 'la même liste ne se relit pas');
  assert.deepEqual(feeds.results().map(r => [r.feedId, r.name, r.lines.length, r.problem]), [['ics:1', 'Un', 1, null], ['ics:2', 'Deux', 0, 'feeds.blocked']]);
  assert.ok(changes >= 2);
  assert.equal(feeds.lineOf('ics:1:1').titre, 'Point');
  assert.equal(feeds.lineOf('ics:9:1'), null);
  assert.deepEqual(feeds.detailsOf('ics:1:1').agenda, 'Un');
  assert.equal(feeds.detailsOf('ics:1:1').notes.done, 1);
  assert.equal(feeds.isFeed('ics:1:1'), true);
  assert.equal(feeds.isFeed(3), false);
  assert.deepEqual(feedNotice(feeds.results()), { key: 'status.feeds', vars: { name: 'Deux' } });
  assert.equal(feedNotice([]), null);
  const t = (k, v) => `${k}${v ? JSON.stringify(v) : ''}`;
  assert.equal(feedStatus(feeds.results()[0], t), 'feeds.count{"n":1}');
  assert.equal(feedStatus(feeds.results()[1], t), 'feeds.blocked');
  assert.equal(feedStatus({ loading: true }, t), 'feeds.loading');
});

test('createFeeds : wake ne relit qu\'après un quart d\'heure', async () => {
  let clock = 0;
  let reads = 0;
  const feeds = createFeeds({ fetchText: async () => { reads += 1; return cal(); }, zone: () => 'UTC', today: () => '2026-12-02', onChange: () => {}, now: () => clock });
  feeds.use([{ url: 'https://a.b/1', name: 'Un' }]);
  clock = 10 * 60 * 1000;
  feeds.wake();
  clock = 16 * 60 * 1000;
  feeds.wake();
  await new Promise(r => setTimeout(r, 20));
  assert.equal(reads, 2);
});

test('l\'adaptateur : une ligne d\'agenda se trouve par l\'agenda, sa fiche est la sienne ; tâches et report grisés avec la raison des agendas', () => {
  const state = { status: 'ready', lines: [{ id: 1, titre: 'A' }], overlays: [], abilities: { move: true }, mapping: {}, model: { tables: {} }, tableId: 'Ev' };
  const feeds = { isFeed: id => String(id).startsWith('ics:'), lineOf: id => ({ id, titre: 'Agenda' }), detailsOf: () => ({ agenda: 'Perso', kind: '', rows: [], notes: null }) };
  const adapter = gristShellAdapter({ getState: () => state, source: {}, side: {}, select: () => {}, t: k => k, today: () => '2026-12-02', feeds });
  assert.equal(adapter.lineOf('ics:1:1').titre, 'Agenda');
  assert.equal(adapter.lineOf(1).titre, 'A');
  assert.equal(adapter.detailsOf('ics:1:1').agenda, 'Perso');
  assert.equal(taskRefusal(state, { id: 'ics:1:1' }), 'feeds.readOnly');
  assert.equal(moveRefusal(state, { id: 'ics:1:1' }), 'feeds.readOnly');
  assert.equal(moveRefusal(state, { id: 'Taches:1' }), 'overlay.readOnly');
  assert.equal(adapter.showRefusal({ id: 'ics:1:1' }), 'overlay.noShow');
});

import { importAction, importSteps, MAX_IMPORT } from '../app/feeds/import-action.js';
import { replayConflict } from '../app/grist/entries.js';

const COLS = [
  { id: 'Titre', type: 'Text', isFormula: false }, { id: 'Debut', type: 'DateTime:Europe/Paris', isFormula: false }, { id: 'Fin', type: 'DateTime:Europe/Paris', isFormula: false },
  { id: 'Lieu', type: 'Ref:Salles', isFormula: false }, { id: 'Notes', type: 'Text', isFormula: true },
];
const MAP = { title: 'Titre', start: 'Debut', end: 'Fin', place: 'Lieu', description: 'Notes' };

test('importAction : une seule BulkAddRecord, Titre, Début, Fin ; jamais un Lieu en Référence ni une colonne à formule ; les doublons (même titre, même début) laissés', () => {
  const read = [{ titre: 'Point', debut: '2026-12-02T09:30', fin: '2026-12-02T10:30', lieu: 'Salle 2', description: 'x' }, { titre: 'Déjà', debut: '2026-12-03T09:00', fin: null }, { titre: '', debut: '2026-12-04', fin: null }];
  const made = importAction('Ev', read, { mapping: MAP, columns: COLS, existing: [{ titre: 'Déjà', debut: '2026-12-03T09:00' }] });
  assert.equal(made.count, 2);
  assert.equal(made.duplicates, 1);
  assert.deepEqual(made.action, ['BulkAddRecord', 'Ev', [null, null], { Titre: ['Point', '—'], Debut: [Date.UTC(2026, 11, 2, 8, 30) / 1000, Date.UTC(2026, 11, 4, 8, 0) / 1000], Fin: [Date.UTC(2026, 11, 2, 9, 30) / 1000, null] }]);
  assert.deepEqual(importAction('Ev', [{ titre: 'Déjà', debut: '2026-12-03T09:00' }], { mapping: MAP, columns: COLS, existing: [{ titre: 'Déjà', debut: '2026-12-03T09:00' }] }), { action: null, count: 0, duplicates: 1, cut: false });
  const text = importAction('Ev', read.slice(0, 1), { mapping: { ...MAP, place: 'Salle', description: 'Desc' }, columns: [...COLS, { id: 'Salle', type: 'Text', isFormula: false }, { id: 'Desc', type: 'Text', isFormula: false }] });
  assert.deepEqual([text.action[3].Salle, text.action[3].Desc], [['Salle 2'], ['x']]);
  assert.throws(() => importAction('Ev', read, { mapping: { title: 'Titre' }, columns: COLS }), /correspondance incomplète/);
  const many = Array.from({ length: MAX_IMPORT + 5 }, (_, i) => ({ titre: `E${i}`, debut: '2026-12-02', fin: null }));
  assert.deepEqual([importAction('Ev', many, { mapping: MAP, columns: COLS }).count, importAction('Ev', many, { mapping: MAP, columns: COLS }).cut], [MAX_IMPORT, true]);
});

test('importSteps et replayConflict : Annuler retire les lignes importées tant qu\'aucune n\'a changé ; une ligne touchée depuis bloque tout', () => {
  const action = ['BulkAddRecord', 'Ev', [null, null], { Titre: ['A', 'B'], Debut: [10, 20] }];
  const steps = importSteps(action, [7, 8]);
  assert.deepEqual(steps, { undo: ['BulkRemoveRecord', 'Ev', [7, 8]], redo: ['BulkAddRecord', 'Ev', [7, 8], { Titre: ['A', 'B'], Debut: [10, 20] }] });
  const rows = [{ id: 7, Titre: 'A', Debut: 10, Notes: '' }, { id: 8, Titre: 'B', Debut: 20, Notes: '' }];
  const cols = [{ id: 'Titre' }, { id: 'Debut' }, { id: 'Notes' }];
  assert.equal(replayConflict(steps.undo, steps.redo, rows, cols), null);
  assert.equal(replayConflict(steps.undo, steps.redo, [rows[0], { ...rows[1], Notes: 'écrit depuis' }], cols), 'changed');
  assert.equal(replayConflict(steps.undo, steps.redo, [rows[0]], cols), 'changed', 'une ligne disparue');
});
