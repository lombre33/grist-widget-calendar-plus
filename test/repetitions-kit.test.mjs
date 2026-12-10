// Les répétitions viennent du kit 0.48.0 (consigne 021 de GFS) : plus aucune copie de la règle ni de la conversion de fuseau dans `app/`, et l'app lit la règle comme GFS (même code).
// Les essais de la règle elle-même sont ceux du kit (test/calendrier-repetitions.test.mjs, sous trois fuseaux) ; ici, ce que Calendrier+ en fait.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parseIcs } from '../app/feeds/ics-read.js';
import { feedLines } from '../app/feeds/feed-lines.js';
import { expandLine, seriesOf } from '../app/repeat/repeat-model.js';
import { fromGrist, toGrist } from '../app/grist/dates.js';
import { utcLabel } from '../app/bar/zone.js';

const sources = dossier => readdirSync(dossier).flatMap(nom => {
  const chemin = join(dossier, nom);
  return statSync(chemin).isDirectory() ? sources(chemin) : chemin.endsWith('.js') ? [chemin] : [];
});

test('plus aucune copie de la règle de répétition ni de la conversion de fuseau dans app/ (consigne 021)', () => {
  const copies = /\b(?:function|const|let|export const|export function)\s+(readRule|occurrences|ruleOf|REPEAT_CHOICES|MAX_OCCURRENCES|partsInZone|wallToUtc|offsetAt|formatterFor|monthDays|periodDays|untilDay)\b/;
  const trouvees = sources('app').flatMap(chemin => readFileSync(chemin, 'utf8').split('\n').map((ligne, i) => (copies.test(ligne) ? `${chemin}:${i + 1} ${ligne.trim().slice(0, 60)}` : null)).filter(Boolean));
  assert.deepEqual(trouvees, []);
});

test('l\'app lit la règle avec le code du kit : une valeur en minuscules est lue, un texte illisible porte `inconnue`', () => {
  const colonne = { id: 'Repetition' };
  const lignes = [{ id: 1, Repetition: 'freq=daily' }, { id: 2, Repetition: 'RRULE:FREQ=WEEKLY;BYDAY=MO' }, { id: 3, Repetition: 'Le mardi' }, { id: 4, Repetition: 'Chaque mois' }];
  const series = seriesOf(lignes, { rule: colonne });
  assert.equal(series.get(1).rrule, 'FREQ=DAILY', 'freq=daily est lu aussi (le kit met les valeurs en majuscules)');
  assert.equal(series.get(1).key, 'daily');
  assert.equal(series.get(2).rrule, 'FREQ=WEEKLY;BYDAY=MO');
  assert.deepEqual([series.get(3).inconnue, series.get(3).unknown], [true, undefined], 'le kit dit `inconnue`, plus `unknown`');
  assert.equal(series.get(4).key, 'monthly');
  assert.deepEqual(expandLine({ id: 1, debut: '2026-12-01', repetition: series.get(1) }, { from: '2026-12-01', to: '2026-12-03' }).map(l => l.debut), ['2026-12-01', '2026-12-02', '2026-12-03']);
});

test('un agenda en lien : RRULE écrite en minuscules lue ; une réunion de 14 h reste à 14 h après le changement d\'heure (25/10/2026), dans le fuseau de l\'agenda', () => {
  const texte = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'X-WR-TIMEZONE:Europe/Paris', 'BEGIN:VEVENT', 'UID:h', 'DTSTART;TZID=Europe/Paris:20261019T140000', 'DTEND;TZID=Europe/Paris:20261019T150000',
    'RRULE:FREQ=weekly;COUNT=3', 'SUMMARY:Hebdo', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const { lines } = feedLines(parseIcs(texte), { feedId: 'ics:1', zone: 'Europe/Paris', from: '2026-10-01', to: '2026-12-31' });
  assert.deepEqual(lines.map(l => l.debut), ['2026-10-19T14:00', '2026-10-26T14:00', '2026-11-02T14:00']);
  assert.deepEqual(lines.map(l => l.fin), ['2026-10-19T15:00', '2026-10-26T15:00', '2026-11-02T15:00']);
});

test('les dates de Grist passent par les fuseaux du kit : aller-retour à travers un changement d\'heure, minuit rendu 0 h, fuseau inconnu = UTC', () => {
  const type = 'DateTime:Europe/Paris';
  for (const jour of ['2026-03-29T01:30', '2026-03-29T03:30', '2026-10-25T01:30', '2026-10-25T03:00', '2026-07-15T00:00']) assert.equal(fromGrist(toGrist(jour, type), type), jour, jour);
  assert.equal(fromGrist(Date.UTC(2026, 6, 15, 22, 0) / 1000, type), '2026-07-16T00:00');
  assert.equal(fromGrist(Date.UTC(2026, 6, 15, 22, 0) / 1000, 'DateTime:Fuseau/Inconnu'), '2026-07-15T22:00', 'un fuseau inconnu : l\'UTC plutôt qu\'une page cassée');
  assert.equal(toGrist('2026-12-05', 'DateTime:Europe/Paris', Date.UTC(2026, 10, 1, 16, 30) / 1000), Date.UTC(2026, 11, 5, 16, 30) / 1000, 'un jour sans heure garde l\'heure d\'avant');
  assert.equal(utcLabel('Europe/Paris', new Date(Date.UTC(2026, 6, 1))), 'UTC+2');
  assert.equal(utcLabel('Europe/Paris', new Date(Date.UTC(2026, 11, 1))), 'UTC+1');
});
