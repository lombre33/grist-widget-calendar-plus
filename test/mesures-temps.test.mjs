// « Temps passé » : sur quel(s) attribut(s) se fait la mesure (retour d'Antoine du 04/12/2026 : « il faut pouvoir définir sur quel(s) attribut se fait la mesure. On laisse libre
// choix »). Les mesures proposées, les valeurs d'une ligne pour chacune, et le compte : un événement à plusieurs valeurs compte pour chacune, le total compte ses heures une fois.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isMeasurable, measuresOf } from '../app/recap/measures.js';
import { NO_TYPE, timeRecap } from '../app/recap/time.js';

const choix = (...values) => values.map(value => ({ value, fill: value === 'Bordeaux' ? '#eef' : null, text: value === 'Bordeaux' ? '#113' : null }));
const COLONNES = {
  type: { id: 'Type', label: 'Type', type: 'Choice', choices: choix('Réunion', 'Atelier') },
  ville: { id: 'Ville', label: 'Ville', type: 'Choice', choices: choix('Bordeaux', 'Pessac') },
  public: { id: 'Public', label: 'Public', type: 'ChoiceList', choices: choix('Élèves', 'Parents', 'Profs') },
  payant: { id: 'Payant', label: 'Payant', type: 'Bool' },
  lieu: { id: 'Lieu', label: 'Lieu', type: 'Ref:Lieux' },
  equipes: { id: 'Equipes', label: 'Équipes', type: 'RefList:Equipes' },
  note: { id: 'Note', label: 'Note', type: 'Text' },
  calcul: { id: 'Calcul', label: 'Calcul', type: 'Choice', choices: choix('a'), isFormula: true },
  macro: { id: 'Macro', label: 'Macro', type: 'Ref:Calendrier_Macros' },
};
const ROWS = [
  { id: 1, Type: 'Réunion', Ville: 'Bordeaux', Public: ['L', 'Élèves', 'Parents'], Payant: true, Lieu: 7, Equipes: ['L', 3, 4] },
  { id: 2, Type: 'Atelier', Ville: '', Public: ['L', 'Parents'], Payant: false, Lieu: 0, Equipes: null },
  { id: 3, Type: 'Réunion', Ville: 'Pessac', Public: null, Payant: true, Lieu: 9, Equipes: ['L', 3] },
];
const etat = { rows: ROWS, attributes: Object.values(COLONNES), attributeLabels: new Map([['Lieu', new Map([[7, 'Salle A']])], ['Equipes', new Map([[3, 'Bleus'], [4, 'Verts']])]]) };
const ligne = (id, debut, fin, categorie) => ({ id, debut, fin, avecHeure: true, categorie, couleur: null });
const LIGNES = [
  ligne(1, '2026-12-01T09:00', '2026-12-01T11:00', 'Réunion'),
  ligne(2, '2026-12-02T14:00', '2026-12-02T15:00', 'Atelier'),
  ligne('3@2026-12-03', '2026-12-03T10:00', '2026-12-03T10:30', 'Réunion'),
  { ...ligne('Autre:1', '2026-12-04T10:00', '2026-12-04T11:00', 'Réunion'), source: 'Autre' },
];

test('mesures proposées : le type en tête, puis chaque attribut qui range par valeur (Choix, Choix multiple, Oui / non, Référence) ; ni texte, ni formule, ni colonne de l\'app, ni le type deux fois', () => {
  const mesures = measuresOf(etat, COLONNES.type);
  assert.deepEqual(mesures.map(m => [m.id, m.label]), [['type', 'Type'], ['Ville', 'Ville'], ['Public', 'Public'], ['Payant', 'Payant'], ['Lieu', 'Lieu'], ['Equipes', 'Équipes']]);
  assert.equal(isMeasurable(COLONNES.note), false);
  assert.equal(isMeasurable(COLONNES.calcul), false);
  assert.equal(isMeasurable(COLONNES.macro), false);
  assert.equal(isMeasurable(null), false);
  assert.deepEqual(measuresOf(null, null).map(m => [m.id, m.label]), [['type', null]], 'sans table : le type seul');
});

test('les valeurs d\'une ligne pour chaque mesure : couleur du choix, Oui, nom de la ligne visée ou « Sans nom », une occurrence prend sa série, une ligne superposée n\'a que son type', () => {
  const par = id => measuresOf(etat, COLONNES.type, { yes: 'Oui' }).find(m => m.id === id).keysOf;
  assert.deepEqual(par('type')(LIGNES[0]), [{ key: 'Réunion', couleur: null }]);
  assert.deepEqual(par('Ville')(LIGNES[0]), [{ key: 'Bordeaux', couleur: { fond: '#eef', texte: '#113' } }]);
  assert.deepEqual(par('Ville')(LIGNES[1]), []);
  assert.deepEqual(par('Public')(LIGNES[0]).map(v => v.key), ['Élèves', 'Parents']);
  assert.deepEqual(par('Payant')(LIGNES[0]), [{ key: 'Oui', couleur: null }]);
  assert.deepEqual(par('Payant')(LIGNES[1]), []);
  assert.deepEqual(par('Lieu')(LIGNES[0]).map(v => v.key), ['Salle A']);
  assert.deepEqual(par('Lieu')(LIGNES[2]).map(v => v.key), ['Sans nom (ligne 9)'], 'l\'occurrence du 3 décembre prend la ligne 3');
  assert.deepEqual(par('Equipes')(LIGNES[0]).map(v => v.key), ['Bleus', 'Verts']);
  assert.deepEqual(par('Ville')(LIGNES[3]), [], 'une ligne d\'une table superposée');
  assert.deepEqual(par('type')(LIGNES[3]).map(v => v.key), ['Réunion']);
  assert.deepEqual(par('Payant')({ id: 1 }, { yes: 'Yes' }).map(v => v.key), ['Oui']);
  assert.deepEqual(measuresOf(etat, COLONNES.type, { yes: 'Yes' }).find(m => m.id === 'Payant').keysOf(LIGNES[0]).map(v => v.key), ['Yes']);
});

test('compte par Public : un événement à deux valeurs compte pour chacune, le total compte ses heures une fois ; sans valeur à la fin', () => {
  const mesure = measuresOf(etat, COLONNES.type).find(m => m.id === 'Public');
  const recap = timeRecap(LIGNES, { scope: 'semaine', day: '2026-12-03', keysOf: mesure.keysOf });
  assert.deepEqual(recap.groups.map(g => [g.key, g.total]), [['Parents', 180], ['Élèves', 120], [NO_TYPE, 90]]);
  assert.deepEqual(recap.totals, [0, 120, 60, 30, 60, 0, 0], 'la ligne à deux valeurs ne compte qu\'une fois au total');
  assert.equal(recap.total, 270);
});

test('compte par type : rien ne change d\'avant (la mesure par défaut)', () => {
  const mesure = measuresOf(etat, COLONNES.type)[0];
  const avant = timeRecap(LIGNES, { scope: 'semaine', day: '2026-12-03' });
  const apres = timeRecap(LIGNES, { scope: 'semaine', day: '2026-12-03', keysOf: mesure.keysOf });
  assert.deepEqual(apres, avant);
  assert.deepEqual(avant.groups.map(g => [g.key, g.total]), [['Réunion', 210], ['Atelier', 60]]);
});

test('une valeur répétée dans une même cellule ne compte qu\'une fois', () => {
  const recap = timeRecap([ligne(1, '2026-12-01T09:00', '2026-12-01T10:00', 'x')], { scope: 'semaine', day: '2026-12-01', keysOf: () => [{ key: 'A' }, { key: 'A' }, { key: 'B' }] });
  assert.deepEqual(recap.groups.map(g => [g.key, g.total]), [['A', 60], ['B', 60]]);
  assert.equal(recap.total, 60);
});

// Recette du 04/12 (0.63.0) : « Proposé · Atelier » comptait à part d'« Atelier » ; le statut de modération n'entre pas dans le type.
test('par type : une ligne proposée ou refusée compte sous sa catégorie, sans le statut que montre son étiquette', async () => {
  const { markStatus } = await import('../app/moderation/moderation-model.js');
  const lignes = [ligne(1, '2026-12-01T09:00', '2026-12-01T10:00', 'Atelier'), ligne(2, '2026-12-01T11:00', '2026-12-01T12:00', 'Atelier'), ligne(3, '2026-12-02T09:00', '2026-12-02T09:30', '')];
  const marquees = markStatus(lignes, [{ id: 1, Statut: 'Proposé' }, { id: 2, Statut: 'Publié' }, { id: 3, Statut: 'Refusé' }], { column: 'Statut', proposed: 'Proposé', refused: 'Refusé' }, { proposed: 'Proposé', refused: 'Refusé' });
  assert.equal(marquees[0].categorie, 'Proposé · Atelier', 'l\'étiquette dit toujours le statut');
  const recap = timeRecap(marquees, { scope: 'semaine', day: '2026-12-01', keysOf: measuresOf(etat, COLONNES.type)[0].keysOf });
  assert.deepEqual(recap.groups.map(g => [g.key, g.total]), [['Atelier', 120], [NO_TYPE, 30]]);
  assert.deepEqual(timeRecap(marquees, { scope: 'semaine', day: '2026-12-01' }).groups.map(g => g.key), ['Atelier', NO_TYPE], 'la mesure par défaut aussi');
});
