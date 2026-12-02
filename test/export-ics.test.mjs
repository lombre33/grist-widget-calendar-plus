// « Exporter en .ics » (app/export/ics.js et export-host.js) : le texte du fichier (RFC 5545), ses dates, l'échappement, le pliage des longues lignes, et le geste de la roue.
// Qu'un autre agenda le lise (Google Agenda, Outlook) et que Grist laisse télécharger depuis son cadre se mesure à la main et dans le labo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { escapeText, fileName, fold, toIcs, uidOf, whenLines } from '../app/export/ics.js';
import { createIcsExport } from '../app/export/export-host.js';

const NOW = new Date(Date.UTC(2026, 11, 2, 9, 5, 7));

test('whenLines : une journée en date, fin exclusive ; plusieurs jours ; « Sans date » : rien', () => {
  assert.deepEqual(whenLines({ debut: '2026-12-02', fin: null }), ['DTSTART;VALUE=DATE:20261202', 'DTEND;VALUE=DATE:20261203']);
  assert.deepEqual(whenLines({ debut: '2026-12-30', fin: '2027-01-02' }), ['DTSTART;VALUE=DATE:20261230', 'DTEND;VALUE=DATE:20270103']);
  assert.deepEqual(whenLines({ debut: '2026-12-05', fin: '2026-12-01' }), ['DTSTART;VALUE=DATE:20261205', 'DTEND;VALUE=DATE:20261206'], 'une fin avant le début compte pour rien');
  assert.equal(whenLines({ debut: null, fin: null }), null);
  assert.equal(whenLines({ debut: 'pas une date' }), null);
});

test('whenLines : une heure devient un instant UTC, lu dans le fuseau donné (heure d\'hiver et d\'été) ; sans fin, pas de DTEND', () => {
  assert.deepEqual(whenLines({ debut: '2026-12-02T09:30', fin: '2026-12-02T11:00' }, 'Europe/Paris'), ['DTSTART:20261202T083000Z', 'DTEND:20261202T100000Z']);
  assert.deepEqual(whenLines({ debut: '2026-07-01T09:30', fin: null }, 'Europe/Paris'), ['DTSTART:20260701T073000Z']);
  assert.deepEqual(whenLines({ debut: '2026-12-02T09:30', fin: '2026-12-02T11:00' }, 'America/New_York'), ['DTSTART:20261202T143000Z', 'DTEND:20261202T160000Z']);
  assert.deepEqual(whenLines({ debut: '2026-12-02T09:30', fin: '2026-12-02T08:00' }, 'UTC'), ['DTSTART:20261202T093000Z'], 'une fin avant le début est laissée');
  assert.deepEqual(whenLines({ debut: '2026-12-02T09:30', fin: null }, null), ['DTSTART:20261202T093000Z'], 'sans fuseau : l\'UTC');
});

test('escapeText : barre oblique inverse, point-virgule, virgule et retours échappés', () => {
  assert.equal(escapeText('a\\b;c,d\ne\r\nf'), 'a\\\\b\\;c\\,d\\ne\\nf');
  assert.equal(escapeText(null), '');
});

test('fold : 75 octets au plus par ligne, la suite après un retour et une espace, sans couper un caractère accentué', () => {
  assert.equal(fold('court'), 'court');
  const long = `SUMMARY:${'é'.repeat(80)}`;
  const parts = fold(long).split('\r\n');
  assert.ok(parts.length > 1);
  for (const part of parts) assert.ok(new TextEncoder().encode(part).length <= 75, part);
  assert.equal(parts.map((p, i) => (i ? p.slice(1) : p)).join(''), long, 'déplié, le texte revient tel quel');
  assert.ok(parts.slice(1).every(p => p.startsWith(' ')));
});

test('toIcs : un agenda complet, une ligne par événement daté, les « Sans date » comptés ; tout en CRLF', () => {
  const lines = [
    { id: 3, titre: 'Point équipe', debut: '2026-12-02T09:30', fin: '2026-12-02T10:30', lieu: 'Salle 2', categorie: 'Réunion', responsables: ['Ada', 'Linus'], description: '- [ ] Ordre du jour' },
    { id: 4, titre: 'Congé', debut: '2026-12-24', fin: '2026-12-26' },
    { id: 5, titre: 'À planifier', debut: null },
  ];
  const made = toIcs(lines, { zone: 'Europe/Paris', source: 'Evenements', now: NOW });
  assert.equal(made.count, 2);
  assert.equal(made.skipped, 1);
  assert.ok(made.text.endsWith('END:VCALENDAR\r\n'));
  assert.ok(!/[^\r]\n/.test(made.text), 'aucun retour sans CR');
  const rows = made.text.split('\r\n');
  assert.deepEqual(rows.slice(0, 7), ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Grist Factory//Calendrier+//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Evenements', 'X-WR-TIMEZONE:Europe/Paris']);
  assert.deepEqual(rows.slice(7, 18), ['BEGIN:VEVENT', 'UID:Evenements-3@calendrier-plus.grist-factory.fr', 'DTSTAMP:20261202T090507Z', 'DTSTART:20261202T083000Z', 'DTEND:20261202T093000Z',
    'SUMMARY:Point équipe', 'LOCATION:Salle 2', 'CATEGORIES:Réunion', 'DESCRIPTION:- [ ] Ordre du jour\\n\\nAda\\, Linus', 'END:VEVENT', 'BEGIN:VEVENT']);
  assert.ok(made.text.includes('SUMMARY:Congé\r\nEND:VEVENT'), 'sans lieu, catégorie ni description : rien de vide');
});

test('toIcs : sans ligne, un agenda vide mais valide', () => {
  const made = toIcs([], { now: NOW });
  assert.equal(made.count, 0);
  assert.ok(made.text.startsWith('BEGIN:VCALENDAR\r\n') && made.text.includes('X-WR-TIMEZONE:UTC'));
  assert.ok(!made.text.includes('X-WR-CALNAME'));
});

test('uidOf et fileName : stables et sans caractère gênant', () => {
  assert.equal(uidOf('Événements 2026', 7), '_v_nements_2026-7@calendrier-plus.grist-factory.fr');
  assert.equal(uidOf('', 1), 'calendrier-1@calendrier-plus.grist-factory.fr');
  assert.equal(fileName('Evenements'), 'Evenements.ics');
  assert.equal(fileName('Mon agenda/2026'), 'Mon-agenda-2026.ics');
  assert.equal(fileName(''), 'calendrier.ics');
  assert.equal(fileName('***'), 'calendrier.ics');
  assert.equal(fileName('Démonstration'), 'Demonstration.ics', 'sans accent : Chromium nommerait le fichier « download »');
});

test('le geste de la roue : grisé sans rien à exporter ; sinon le fichier part et l\'avis dit combien ; que des « Sans date » : rien ne part', async () => {
  const flashes = [];
  const saved = [];
  let lines = [];
  let refused = 'create.notReady';
  const exporter = createIcsExport({ lines: () => lines, zone: () => 'UTC', source: () => 'Ev', refusal: () => refused, flash: (key, options = {}) => flashes.push([key, options.vars ?? null]),
    save: (text, name) => saved.push([name, text.length > 0]) });
  assert.equal(exporter.problem(), 'create.notReady');
  refused = null;
  assert.equal(exporter.problem(), 'export.empty');
  lines = [{ id: 1, titre: 'A', debut: null }];
  assert.equal(exporter.problem(), null);
  await exporter.run();
  assert.deepEqual(flashes.at(-1), ['export.noDated', null]);
  assert.deepEqual(saved, []);
  lines = [{ id: 1, titre: 'A', debut: '2026-12-02' }, { id: 2, titre: 'B', debut: null }];
  await exporter.run();
  assert.deepEqual(saved, [['Ev.ics', true]]);
  assert.deepEqual(flashes.at(-1), ['export.doneSkipped', { n: 1, skipped: 1 }]);
  lines = [{ id: 1, titre: 'A', debut: '2026-12-02' }];
  await exporter.run();
  assert.deepEqual(flashes.at(-1), ['export.done', { n: 1, skipped: 0 }]);
});
