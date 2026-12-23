// Le démarrage d'un calendrier sur une table (retour d'Antoine du 10/12/2026) : la logique des deux étapes, sans écran. Quelles tables se proposent, lesquelles sont grisées et pourquoi, quelle
// colonne est proposée pour le Titre et le Début, ce que prend un champ requis à un champ facultatif, ce que l'aperçu montre des premières lignes. Pur, sous Node.
import { test } from 'node:test';
import { canAddStart } from '../app/setup/start-model.js';
import { startColumnAction } from '../app/grist/new-table.js';
import { noticeFor } from '../app/grist-host.js';
import assert from 'node:assert/strict';
import { OPTIONAL_ROLES, assign, columnOptions, firstTable, isOwnTable, severalFit, startIssue, startMapping, startPreview, startTables, tableReason, whenText } from '../app/setup/start-model.js';
import { failureIssue } from '../app/setup/setup-model.js';

const col = (id, type, extra = {}) => ({ id, label: id, type, isFormula: false, choices: [], ...extra });
const NOTES = [col('Note', 'Text'), col('Auteur', 'Text'), col('Cree_le', 'DateTime:Europe/Paris'), col('Modifie_le', 'DateTime:Europe/Paris')];
const REUNIONS = [col('Sujet', 'Text'), col('Date', 'Date'), col('Fin', 'Date'), col('Salle', 'Text'), col('Responsable', 'Text')];
const tables = { Contacts: { columns: [col('Nom', 'Text'), col('Courriel', 'Text')] }, Notes_GFS: { columns: NOTES }, Calendrier_Events: { columns: REUNIONS }, Reunions: { columns: REUNIONS }, Vide: { columns: [] } };

test('les tables proposées : celles du document sans les tables de Calendrier+, la table de la vue d\'abord, puis celles qui conviennent, puis les grisées avec leur raison', () => {
  const liste = startTables(tables, 'Notes_GFS');
  assert.deepEqual(liste.map(c => c.id), ['Notes_GFS', 'Reunions', 'Contacts', 'Vide']);
  assert.deepEqual(liste.map(c => c.reason), [null, null, 'start.table.noDate', 'start.table.noDate']);
  assert.equal(liste[0].isView, true);
  assert.ok(!liste.some(c => isOwnTable(c.id)), 'aucun nom Calendrier_ à l\'écran');
  assert.deepEqual(startTables(tables, 'Reunions').map(c => c.id), ['Reunions', 'Notes_GFS', 'Contacts', 'Vide'], 'la table de la vue passe devant, dans l\'ordre du document pour les autres');
  assert.deepEqual(startTables(tables, 'Contacts').map(c => [c.id, c.isView]), [['Notes_GFS', false], ['Reunions', false], ['Contacts', true], ['Vide', false]], 'la vue ne convient pas : elle passe après celles qui conviennent, grisée');
});

// Mesuré dans la copie de GFS le 10/12 : « GFS_Filing » (la table que GFS tient pour ses fichiers) se montrait grisée dans la liste, un nom technique de plus à l'écran.
test('les tables de GFS ne se proposent pas non plus : « GFS_Filing » est à GFS, « Notes_GFS » est à la personne', () => {
  const avecGfs = { ...tables, GFS_Filing: { columns: [col('Nom', 'Text')] }, GFS_Directories: { columns: [col('Nom', 'Text')] } };
  assert.deepEqual(startTables(avecGfs, 'Notes_GFS').map(c => c.id), ['Notes_GFS', 'Reunions', 'Contacts', 'Vide']);
  assert.equal(isOwnTable('GFS_Filing'), true);
  assert.equal(isOwnTable('Calendrier_Agendas'), true);
  assert.equal(isOwnTable('Notes_GFS'), false);
  assert.equal(isOwnTable('GFSnotes'), false);
});

test('une table se lit quand elle a une colonne de date et une colonne de texte ; sinon, la raison dit ce qui manque (la date d\'abord)', () => {
  assert.equal(tableReason(NOTES), null);
  assert.equal(tableReason([col('Nom', 'Text')]), 'start.table.noDate');
  assert.equal(tableReason([col('Quand', 'Date')]), 'start.table.noText');
  assert.equal(tableReason([col('Montant', 'Numeric')]), 'start.table.noDate');
  assert.equal(tableReason([]), 'start.table.noDate');
});

test('la table de départ : celle que le réglage retient, sinon celle de la vue, sinon la première qui se lit, sinon aucune', () => {
  const liste = startTables(tables, 'Notes_GFS');
  assert.equal(firstTable(liste, 'Reunions'), 'Reunions');
  assert.equal(firstTable(liste, 'Contacts'), 'Notes_GFS', 'une table grisée ne se choisit pas : la vue passe');
  assert.equal(firstTable(liste, null), 'Notes_GFS');
  assert.equal(firstTable(startTables(tables, 'Contacts'), null), 'Notes_GFS', 'la vue est grisée : la première qui se lit, dans l\'ordre du document');
  assert.equal(firstTable(startTables({ Contacts: tables.Contacts }, 'Contacts'), 'Contacts'), null, 'rien ne se lit : aucune table choisie, la fenêtre propose d\'en créer une');
});

test('les colonnes au départ : la reconnaissance propose ce qui est sûr, le reste attend un choix ; une colonne enregistrée qui n\'existe plus est mise de côté', () => {
  const reunions = startMapping(REUNIONS);
  assert.deepEqual([reunions.mapping.title, reunions.mapping.start, reunions.mapping.end, reunions.mapping.place, reunions.mapping.person], ['Sujet', 'Date', 'Fin', 'Salle', 'Responsable']);
  assert.deepEqual([reunions.suggested.title, reunions.suggested.end, reunions.suggested.description], [true, true, false]);
  const notes = startMapping(NOTES);
  assert.equal(notes.mapping.start, null, 'deux colonnes de date, aucune ne porte un nom de début : rien n\'est choisi à la place de la personne');
  assert.ok(severalFit('start', NOTES, notes.mapping), 'plusieurs colonnes conviennent : la fenêtre le dit');
  assert.equal(severalFit('start', REUNIONS, reunions.mapping), false, 'une colonne est déjà retenue');
  const gardee = startMapping(REUNIONS, { saved: { title: 'Sujet', start: 'Disparue', end: 'Fin' } });
  assert.deepEqual([gardee.mapping.title, gardee.mapping.start, gardee.lost], ['Sujet', null, { start: 'Disparue' }]);
  assert.equal(gardee.suggested.title, false, 'un réglage enregistré n\'est pas une proposition');
});

test('un champ requis prend la colonne d\'un champ facultatif ; l\'inverse n\'arrive pas', () => {
  const depart = { title: 'Sujet', start: 'Date', end: 'Fin', description: 'Note', color: null, place: null, person: null };
  const pris = assign(depart, 'title', 'Note');
  assert.deepEqual([pris.title, pris.description], ['Note', null], 'la Description lâche la colonne que le Titre prend');
  const debut = assign(depart, 'start', 'Fin');
  assert.deepEqual([debut.start, debut.end], ['Fin', null]);
  assert.equal(assign(depart, 'description', 'Sujet').description, 'Sujet', 'assign ne juge pas : la liste grise la colonne déjà prise');
  assert.equal(assign(depart, 'title', '').title, null, 'vider un champ');
  assert.deepEqual(depart.description, 'Note', 'le réglage de départ ne bouge pas');
  const surTitre = columnOptions('title', [col('Sujet', 'Text'), col('Note', 'Text')], depart);
  assert.deepEqual(surTitre.map(o => [o.value, o.disabled]), [['Sujet', false], ['Note', false]], 'pour le Titre, la colonne de la Description n\'est pas grisée');
  const surDescription = columnOptions('description', [col('Sujet', 'Text'), col('Note', 'Text')], depart);
  assert.deepEqual(surDescription.map(o => [o.value, o.disabled, o.reason]), [['Note', false, null], ['Sujet', true, 'used.title']], 'pour la Description, celle du Titre est grisée avec sa raison');
});

test('les choix d\'une colonne : celles qui conviennent d\'abord, puis celles d\'un autre type, grisées avec leur raison', () => {
  const options = columnOptions('start', NOTES, { title: 'Note' });
  assert.deepEqual(options.map(o => [o.value, o.disabled, o.reason]), [['Cree_le', false, null], ['Modifie_le', false, null], ['Note', true, 'type'], ['Auteur', true, 'type']]);
  assert.deepEqual(OPTIONAL_ROLES, ['end', 'place', 'person', 'description'], 'la Catégorie est un attribut : elle se règle dans « Colonnes et attributs »');
});

test('ce qui empêche de continuer : le premier champ requis qui manque, avec son champ ; Début et Fin ne sont pas la même colonne', () => {
  assert.deepEqual(startIssue({ title: null, start: 'Cree_le' }, NOTES), { key: 'col.error.missing', role: 'title' });
  assert.deepEqual(startIssue({ title: 'Note', start: null }, NOTES), { key: 'col.error.missing', role: 'start' });
  assert.deepEqual(startIssue({ title: 'Note', start: 'Auteur' }, NOTES), { key: 'col.error.type', role: 'start' });
  assert.equal(startIssue({ title: 'Note', start: 'Cree_le' }, NOTES), null);
  assert.equal(startIssue({ title: 'Note', start: 'Cree_le', end: 'Cree_le' }, NOTES).key, 'col.error.same');
});

test('un jour en texte court, dans la langue ; l\'heure quand la colonne en a une ; un texte illisible reste tel quel', () => {
  assert.equal(whenText('2026-12-10', 'fr'), 'jeu. 10 déc. 2026');
  assert.equal(whenText('2026-12-10T14:30', 'fr'), 'jeu. 10 déc. 2026, 14 h 30');
  assert.match(whenText('2026-12-10T09:05', 'en'), /^Thu,? 10 Dec 2026, 09:05$/);
  assert.equal(whenText('pas une date', 'fr'), 'pas une date');
  assert.equal(whenText(null, 'fr'), '');
});

test('l\'aperçu des premières lignes : trois lignes datées au plus, le nombre d\'événements montrés ; une ligne sans date ne se montre pas ; un titre vide reste vide', () => {
  const jour = Date.UTC(2026, 11, 10, 13, 30) / 1000;
  const lignes = [{ id: 1, Note: 'Point budget', Cree_le: jour }, { id: 2, Note: 'Sans date', Cree_le: 0 }, { id: 3, Note: '  ', Cree_le: jour + 86400 }, { id: 4, Note: 'Revue', Cree_le: jour + 2 * 86400 }, { id: 5, Note: 'Bilan', Cree_le: jour + 3 * 86400 }];
  const apercu = startPreview(lignes, { title: 'Note', start: 'Cree_le' }, NOTES, 'fr');
  assert.equal(apercu.total, 5);
  assert.equal(apercu.dated, 4);
  assert.deepEqual(apercu.sample.map(l => l.title), ['Point budget', '', 'Revue']);
  assert.equal(apercu.sample[0].when, 'jeu. 10 déc. 2026, 14 h 30', 'l\'heure du fuseau de la colonne');
  assert.deepEqual(startPreview([], { title: 'Note', start: 'Cree_le' }, NOTES), { total: 0, dated: 0, sample: [] });
  assert.deepEqual(startPreview(lignes, { title: 'Note', start: null }, NOTES), { total: 5, dated: 0, sample: [] }, 'sans Début choisi, rien à montrer');
  assert.deepEqual(startPreview(lignes, { title: 'Note', start: 'Auteur' }, NOTES), { total: 5, dated: 0, sample: [] }, 'une colonne qui n\'est pas une date ne se lit pas');
});

test('un refus de la source garde le champ en cause (« col.error.missing (title) ») et rend la clé du texte', () => {
  assert.deepEqual(failureIssue(new Error('écriture refusée : col.error.missing (title)')), { key: 'col.error.missing', role: 'title' });
  assert.deepEqual(failureIssue(new Error('écriture refusée : col.error.same (end)')), { key: 'col.error.same', role: 'end' });
  assert.deepEqual(failureIssue(new Error('écriture refusée : setup.specialTable')), { key: 'setup.specialTable', role: null });
  assert.deepEqual(failureIssue(new Error('blocked by access rules')), { key: 'refusal.rights', role: null });
});

test('« Ajouter une colonne Début » se propose à une table qui a un titre et pas de date, jamais à une autre', () => {
  const col = (id, type) => ({ id, label: id, type, isFormula: false, choices: [] });
  assert.equal(canAddStart([col('Nom', 'Text')]), true);
  assert.equal(canAddStart([col('Nom', 'Text'), col('Jour', 'Date')]), false, 'elle a déjà une date');
  assert.equal(canAddStart([col('Total', 'Numeric')]), false, 'sans titre, la date ne suffirait pas');
  assert.deepEqual(startColumnAction('Notes', 'en', 'Europe/London'), ['AddColumn', 'Notes', 'Start', { type: 'DateTime:Europe/London', label: 'Start', isFormula: false }]);
});

test('l\'avis du bas ne repose pas la question que le démarrage pose déjà ; fermé, il la reprend ; un refus d\'accès se dit toujours', () => {
  assert.equal(noticeFor({ status: 'setup' }, { asking: true }), null);
  assert.deepEqual(noticeFor({ status: 'setup' }), { key: 'status.columns', action: 'col.open' });
  assert.deepEqual(noticeFor({ status: 'access' }, { asking: true }), { key: 'status.access' });
});

test('la table de la vue vient la première des siennes : parmi celles qui conviennent, sinon parmi les grisées (vu dans un vrai Grist, « Table1 » passait devant)', () => {
  const text = [{ id: 'Nom', label: 'Nom', type: 'Text', isFormula: false }];
  const dated = [...text, { id: 'Jour', label: 'Jour', type: 'Date', isFormula: false }];
  assert.deepEqual(startTables({ Table1: { columns: text }, Contacts: { columns: text } }, 'Contacts').map(c => c.id), ['Contacts', 'Table1']);
  assert.deepEqual(startTables({ Table1: { columns: text }, Contacts: { columns: text }, Reunions: { columns: dated } }, 'Contacts').map(c => c.id), ['Reunions', 'Contacts', 'Table1']);
});
