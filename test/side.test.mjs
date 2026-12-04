// La colonne de gauche (lot A, docs/plan.md section 8) : les attributs, leurs cases, les filtres et le mini-mois. Pur, sous Node.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BLANK, attributeColumns, cellKeys, cleanAttributes, isAttributeType, valuesOf } from '../app/side/attributes.js';
import { activeCount, emptyFilters, filterLines, isUpcoming, keepColumns, matchesPicks, matchesQuery, togglePick } from '../app/side/filters.js';
import { miniMonth, shiftMonth, shownDays } from '../app/side/month.js';

const col = (id, type, extra = {}) => ({ id, label: id, type, isFormula: false, choices: [], target: null, visible: null, ...extra });
const COLUMNS = [
  col('Titre', 'Text'), col('Debut', 'Date'), col('Fin', 'Date'),
  col('Categorie', 'Choice', { choices: [{ value: 'Atelier', fill: '#eee', text: '#111' }, { value: 'Conférence', fill: null, text: null }] }),
  col('Public', 'ChoiceList', { choices: [{ value: 'Étudiants' }, { value: 'Recherche' }] }),
  col('Organisateur', 'Ref:Orgs', { target: 'Orgs' }),
  col('Partenaires', 'RefList:Orgs', { target: 'Orgs' }),
  col('Gratuit', 'Bool'),
  col('Places', 'Numeric'), col('Lieu', 'Text'), col('Statut', 'Choice'),
];
const MAPPING = { title: 'Titre', start: 'Debut', end: 'Fin', color: 'Categorie', person: null };

test('attributs : les colonnes à liste de valeurs, dans l\'ordre de la table ; ni texte, ni nombre, ni date', () => {
  assert.deepEqual(attributeColumns(COLUMNS, MAPPING).map(c => c.id), ['Categorie', 'Public', 'Organisateur', 'Partenaires', 'Gratuit', 'Statut']);
  for (const type of ['Choice', 'ChoiceList', 'Ref:T', 'RefList:T', 'Bool']) assert.equal(isAttributeType({ type }), true, type);
  for (const type of ['Text', 'Numeric', 'Int', 'Date', 'DateTime:Europe/Paris', 'Any', 'Attachments', undefined]) assert.equal(isAttributeType({ type }), false, String(type));
  assert.equal(isAttributeType(null), false);
});

test('attributs : la couleur reste une rubrique ; une colonne de titre ou de date reliée n\'en est jamais une, même à choix', () => {
  const columns = [col('Nom', 'Choice'), col('Quand', 'Date'), col('Type', 'Choice')];
  assert.deepEqual(attributeColumns(columns, { title: 'Nom', start: 'Quand', color: 'Type' }).map(c => c.id), ['Type']);
  assert.deepEqual(attributeColumns(columns, {}).map(c => c.id), ['Nom', 'Type']);
  assert.deepEqual(attributeColumns(undefined, MAPPING), []);
});

test('attributs : la Référence d\'un événement vers son agenda (Calendrier_Agendas) n\'est jamais une rubrique, ni reconnue ni enregistrée (retour d\'Antoine du 03/12)', () => {
  const columns = [{ id: 'Agenda', type: 'Ref:Calendrier_Agendas', target: 'Calendrier_Agendas' }, { id: 'Category', type: 'Choice' }, { id: 'Salle', type: 'Ref:Salles', target: 'Salles' }];
  assert.deepEqual(attributeColumns(columns, {}).map(c => c.id), ['Category', 'Salle']);
  assert.deepEqual(attributeColumns(columns, {}, ['Agenda', 'Category']).map(c => c.id), ['Category']);
  assert.deepEqual(attributeColumns([{ id: 'Agenda', type: 'Ref:Calendrier_Agendas' }], {}), [], 'même sans `target` lu');
});

test('attributs : la liste enregistrée remplace la reconnaissance, dans son ordre, sans doublon ni colonne disparue ou devenue texte', () => {
  assert.deepEqual(attributeColumns(COLUMNS, MAPPING, ['Gratuit', 'Categorie']).map(c => c.id), ['Gratuit', 'Categorie']);
  assert.deepEqual(attributeColumns(COLUMNS, MAPPING, ['Gratuit', 'Gratuit', 'Absente', 'Lieu', 3, null]).map(c => c.id), ['Gratuit']);
  assert.deepEqual(attributeColumns(COLUMNS, MAPPING, []).map(c => c.id), [], 'une liste vide enregistrée : aucune rubrique (tout a été retiré)');
  assert.deepEqual(attributeColumns(COLUMNS, MAPPING, ['Titre']).map(c => c.id), [], 'le titre relié ne devient pas rubrique, même enregistré');
});

test('attributs : une liste enregistrée illisible est ignorée, la reconnaissance reprend', () => {
  assert.equal(cleanAttributes(undefined), undefined);
  assert.equal(cleanAttributes('Categorie'), undefined);
  assert.equal(cleanAttributes({ 0: 'Categorie' }), undefined);
  assert.deepEqual(cleanAttributes(['Categorie', '', 4, 'Public']), ['Categorie', 'Public']);
});

test('clés d\'une cellule : choix, liste de choix, référence, liste de références, oui / non, vide', () => {
  const [cat, pub, org, parts, free] = ['Categorie', 'Public', 'Organisateur', 'Partenaires', 'Gratuit'].map(id => COLUMNS.find(c => c.id === id));
  assert.deepEqual(cellKeys('Atelier', cat), ['Atelier']);
  assert.deepEqual(cellKeys(['L', 'Étudiants', 'Recherche'], pub), ['Étudiants', 'Recherche']);
  assert.deepEqual(cellKeys(['L'], pub), [BLANK]);
  assert.deepEqual(cellKeys(7, org), ['7']);
  assert.deepEqual(cellKeys(0, org), [BLANK], 'une référence vide vaut 0 dans Grist');
  assert.deepEqual(cellKeys(['L', 3, 0, 5], parts), ['3', '5']);
  assert.deepEqual(cellKeys(true, free), ['true']);
  assert.deepEqual(cellKeys(false, free), ['false']);
  assert.deepEqual(cellKeys(null, free), ['false'], 'Oui / non vide : non');
  for (const value of [null, undefined, '']) assert.deepEqual(cellKeys(value, cat), [BLANK]);
  assert.deepEqual(cellKeys(12, cat), ['12'], 'une valeur hors type reste lisible');
});

test('cases d\'une rubrique Choix : tous les choix dans leur ordre avec leurs couleurs, puis les valeurs hors liste, puis « Sans valeur »', () => {
  const cat = COLUMNS[3];
  const rows = [{ id: 1, Categorie: 'Conférence' }, { id: 2, Categorie: 'Zeta' }, { id: 3, Categorie: 'Alpha' }, { id: 4, Categorie: null }];
  assert.deepEqual(valuesOf(cat, rows, { words: { blank: '(vide)' } }), [
    { key: 'Atelier', label: 'Atelier', fill: '#eee', text: '#111' }, { key: 'Conférence', label: 'Conférence', fill: null, text: null },
    { key: 'Alpha', label: 'Alpha', fill: null, text: null }, { key: 'Zeta', label: 'Zeta', fill: null, text: null }, { key: BLANK, label: '(vide)', fill: null, text: null },
  ]);
  assert.deepEqual(valuesOf(cat, []).map(v => v.key), ['Atelier', 'Conférence'], 'un choix jamais utilisé reste une case');
});

test('cases d\'une rubrique Référence : les lignes citées par ordre alphabétique de leur texte, « Sans nom (ligne 9) » quand le texte manque', () => {
  const parts = COLUMNS.find(c => c.id === 'Partenaires');
  const labels = new Map([[3, 'Université'], [5, 'Bordeaux INP']]);
  const rows = [{ id: 1, Partenaires: ['L', 3, 5] }, { id: 2, Partenaires: ['L', 9] }, { id: 3, Partenaires: ['L', 3] }];
  assert.deepEqual(valuesOf(parts, rows, { labels }).map(v => [v.key, v.label]), [['5', 'Bordeaux INP'], ['9', 'Sans nom (ligne 9)'], ['3', 'Université']]);
});

test('cases d\'une rubrique Oui / non : toujours les deux, dans la langue donnée', () => {
  assert.deepEqual(valuesOf(COLUMNS.find(c => c.id === 'Gratuit'), [], { words: { yes: 'Yes', no: 'No' } }).map(v => [v.key, v.label]), [['true', 'Yes'], ['false', 'No']]);
});

const LINES = [
  { id: 1, titre: 'Atelier IA générative', debut: '2026-11-23', fin: '2026-11-23', responsables: ['Personne B'] },
  { id: 2, titre: 'Conférence', debut: '2026-11-30T09:00', fin: '2026-11-30T11:00', responsables: [] },
  { id: 3, titre: 'Sans date', debut: null, fin: null },
  { id: 4, titre: 'Long', debut: '2026-11-20', fin: '2026-11-26' },
];
const ROWS = [
  { id: 1, Categorie: 'Atelier', Public: ['L', 'Étudiants'], Gratuit: true },
  { id: 2, Categorie: 'Conférence', Public: ['L', 'Recherche', 'Étudiants'], Gratuit: false },
  { id: 3, Categorie: null, Public: ['L'], Gratuit: false },
  { id: 4, Categorie: 'Atelier', Public: null, Gratuit: true },
];

test('filtres : OU dans une rubrique, ET entre rubriques ; « Sans valeur » se coche aussi', () => {
  const columns = COLUMNS;
  let f = emptyFilters();
  assert.deepEqual(filterLines(LINES, ROWS, f, { columns, today: '2026-11-25' }).map(l => l.id), [1, 2, 3, 4]);
  f = togglePick(f, 'Categorie', 'Atelier');
  assert.deepEqual(filterLines(LINES, ROWS, f, { columns }).map(l => l.id), [1, 4]);
  f = togglePick(f, 'Categorie', 'Conférence');
  assert.deepEqual(filterLines(LINES, ROWS, f, { columns }).map(l => l.id), [1, 2, 4]);
  f = togglePick(f, 'Public', 'Recherche');
  assert.deepEqual(filterLines(LINES, ROWS, f, { columns }).map(l => l.id), [2]);
  assert.deepEqual(filterLines(LINES, ROWS, togglePick(emptyFilters(), 'Public', BLANK), { columns }).map(l => l.id), [3, 4]);
  assert.deepEqual(filterLines(LINES, ROWS, togglePick(emptyFilters(), 'Gratuit', 'true'), { columns }).map(l => l.id), [1, 4]);
});

test('filtres : décocher la dernière case retire la rubrique des filtres ; rien n\'est modifié en place', () => {
  const f0 = emptyFilters();
  const f1 = togglePick(f0, 'Categorie', 'Atelier');
  const f2 = togglePick(f1, 'Categorie', 'Atelier');
  assert.deepEqual(f0.picked, {});
  assert.deepEqual(f1.picked, { Categorie: ['Atelier'] });
  assert.deepEqual(f2.picked, {});
  assert.equal(activeCount(f1), 1);
  assert.equal(activeCount(f2), 0);
});

test('filtres : une colonne disparue ne cache plus rien ; une ligne de Grist introuvable est cachée par un filtre actif', () => {
  const f = togglePick(emptyFilters(), 'Absente', 'x');
  assert.equal(matchesPicks(ROWS[0], f.picked, COLUMNS), true);
  assert.equal(matchesPicks(undefined, togglePick(emptyFilters(), 'Categorie', 'Atelier').picked, COLUMNS), false);
  assert.equal(matchesPicks(undefined, {}, COLUMNS), true);
  assert.deepEqual(keepColumns(togglePick(togglePick(emptyFilters(), 'Categorie', 'Atelier'), 'Public', 'x'), ['Public']).picked, { Public: ['x'] });
});

test('recherche : titre et personnes, sans accents ni casse ni ponctuation ; vide ou blanc = tout', () => {
  assert.equal(matchesQuery(LINES[0], 'generative'), true);
  assert.equal(matchesQuery(LINES[0], 'IA-GÉNÉRATIVE'), true);
  assert.equal(matchesQuery(LINES[0], 'personne b'), true);
  assert.equal(matchesQuery(LINES[0], 'conference'), false);
  assert.equal(matchesQuery(LINES[0], '   '), true);
  assert.equal(matchesQuery({ id: 9, titre: '' }, 'x'), false);
  const f = { ...emptyFilters(), query: 'conf' };
  assert.deepEqual(filterLines(LINES, ROWS, f, { columns: COLUMNS }).map(l => l.id), [2]);
  assert.equal(activeCount(f), 1);
  assert.equal(activeCount({ ...emptyFilters(), query: ' ' }), 0);
});

test('à venir seulement : ce qui finit aujourd\'hui ou après reste, un événement en cours aussi, une ligne sans date aussi', () => {
  assert.equal(isUpcoming(LINES[0], '2026-11-23'), true, 'finit aujourd\'hui');
  assert.equal(isUpcoming(LINES[0], '2026-11-24'), false);
  assert.equal(isUpcoming(LINES[1], '2026-11-30'), true, 'avec une heure');
  assert.equal(isUpcoming(LINES[2], '2030-01-01'), true);
  assert.equal(isUpcoming(LINES[3], '2026-11-25'), true, 'en cours');
  assert.equal(isUpcoming({ debut: '2026-11-20' }, '2026-11-21'), false, 'début seul, passé');
  const f = { ...emptyFilters(), upcoming: true };
  assert.deepEqual(filterLines(LINES, ROWS, f, { columns: COLUMNS, today: '2026-11-25' }).map(l => l.id), [2, 3, 4]);
  assert.equal(activeCount(f), 0, 'la bascule de la barre ne compte pas parmi les filtres du volet');
});

test('mini-mois : lundi d\'abord, semaines ISO, jours hors du mois, aujourd\'hui', () => {
  const m = miniMonth('2026-11-17', { today: '2026-11-24', view: 'mois', current: '2026-11-24' });
  assert.equal(m.title, 'Novembre 2026');
  assert.equal(m.weeks.length, 6, 'novembre 2026 commence un dimanche : six lignes');
  assert.deepEqual(m.weeks[0].days.map(d => d.day), ['2026-10-26', '2026-10-27', '2026-10-28', '2026-10-29', '2026-10-30', '2026-10-31', '2026-11-01']);
  assert.equal(m.weeks[0].number, 44);
  assert.equal(m.weeks[0].days[0].out, true);
  assert.equal(m.weeks[0].days[6].out, false);
  assert.deepEqual(m.weeks.flatMap(w => w.days).filter(d => d.today).map(d => d.day), ['2026-11-24']);
  assert.equal(miniMonth('2026-11-01', { today: '2026-11-24', language: 'en' }).title, 'November 2026');
});

test('mini-mois : semaine 53 et semaine 1 aux bornes de l\'année ; février en quatre lignes', () => {
  const dec = miniMonth('2026-12-01', { today: '2026-12-01' });
  assert.equal(dec.weeks.at(-1).number, 53, '28 décembre 2026 – 3 janvier 2027 : S53');
  assert.equal(miniMonth('2025-12-01', { today: '2025-12-01' }).weeks.at(-1).number, 1, '29 décembre 2025 : S1 de 2026');
  assert.equal(miniMonth('2027-02-01', { today: '2027-02-01' }).weeks.length, 4, 'février 2027 commence un lundi : quatre lignes');
});

test('mini-mois : ce que montre le calendrier est souligné (semaine entière en vue Semaine, le jour sinon)', () => {
  const shown = m => m.weeks.flatMap(w => w.days).filter(d => d.shown).map(d => d.day);
  assert.deepEqual(shown(miniMonth('2026-11-01', { today: '2026-11-24', view: 'semaine', current: '2026-11-26' })), ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29']);
  assert.deepEqual(shown(miniMonth('2026-11-01', { today: '2026-11-24', view: 'jour', current: '2026-11-26' })), ['2026-11-26']);
  assert.deepEqual(shown(miniMonth('2026-11-01', { today: '2026-11-24', view: 'mois', current: '2026-11-26' })), ['2026-11-26']);
  assert.deepEqual(shownDays('semaine', null), []);
});

test('mini-mois : changer de mois ramène au premier du mois, y compris d\'un 31 et à travers l\'année', () => {
  assert.equal(shiftMonth('2026-01-31', 1), '2026-02-01');
  assert.equal(shiftMonth('2026-12-15', 1), '2027-01-01');
  assert.equal(shiftMonth('2026-01-15', -1), '2025-12-01');
  assert.equal(shiftMonth('2026-03-31', -13), '2025-02-01');
});

test('le volet : ouvert au départ à 900 px et plus sauf si la personne l\'a fermé ; jamais ouvert au départ dessous', async () => {
  const { openAtStart, SIDE_KEY, WIDE_PX } = await import('../app/side/frame.js');
  assert.equal(SIDE_KEY, 'cal_side');
  assert.equal(WIDE_PX, 900);
  assert.equal(openAtStart(null, true), true);
  assert.equal(openAtStart('open', true), true);
  assert.equal(openAtStart('closed', true), false);
  assert.equal(openAtStart('n\'importe quoi', true), true);
  assert.equal(openAtStart(null, false), false);
  assert.equal(openAtStart('open', false), false);
});

test('la démonstration : chaque catégorie écrite est un choix de la colonne, et la couleur de l\'événement est celle de son choix', async () => {
  const { DEMO_ATTRIBUTES, demoRows } = await import('../app/demo-rows.js');
  const [categorie] = DEMO_ATTRIBUTES;
  assert.equal(isAttributeType(categorie), true);
  const choix = new Map(categorie.choices.map(c => [c.value, c]));
  const rows = demoRows(new Date(2026, 11, 1, 12));
  for (const row of rows) {
    if (row.Categorie === undefined) { assert.equal(row.couleur, undefined, row.titre); continue; }
    assert.ok(choix.has(row.Categorie), row.Categorie);
    assert.deepEqual(row.couleur, { fond: choix.get(row.Categorie).fill, texte: choix.get(row.Categorie).text });
  }
  assert.deepEqual(valuesOf(categorie, rows).map(v => v.label), ['Projet', 'Réunion', 'Jalon', 'Décision', 'Sans valeur']);
  const projets = filterLines(rows, rows, togglePick(emptyFilters(), 'Categorie', 'Projet'), { columns: DEMO_ATTRIBUTES, today: '2026-12-01' });
  assert.deepEqual(projets.map(r => r.id), [1, 6, 8, 11]);
});
