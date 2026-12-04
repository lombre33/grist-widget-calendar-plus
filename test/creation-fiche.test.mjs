// La bulle de création reprend la fiche de l'agenda (retour d'Antoine du 03/12/2026, fiche D) : les attributs dans l'ordre et avec les intitulés de « Colonnes et attributs »,
// et ce qu'ils écrivent dans la ligne neuve, vérifié colonne par colonne.
import test from 'node:test';
import assert from 'node:assert/strict';
import { creationFields, createCells, fieldKind } from '../app/grist/create-cells.js';
import { createAction } from '../app/grist/entries.js';
import { creationInfoOf } from '../app/grist/shell-adapter.js';

const col = (id, type, extra = {}) => ({ id, label: id, type, isFormula: false, choices: [], ...extra });
const TYPE = col('Type', 'Choice', { choices: [{ value: 'Atelier', fill: '#e8efff', text: '#1d4ed8' }, { value: 'Salon' }] });
const STATUT = col('Statut', 'Choice', { choices: [{ value: 'Proposé' }, { value: 'Publié' }, { value: 'Refusé' }] });
const PUBLIC = col('Public', 'ChoiceList', { label: 'Public visé', choices: [{ value: 'Étudiants' }, { value: 'Recherche' }] });
const PLACES = col('Places', 'Int');
const BUDGET = col('Budget', 'Numeric');
const VISIO = col('Visio', 'Bool');
const NOTE = col('Note', 'Text');
const LIMITE = col('Limite', 'Date');
const RAPPEL = col('Rappel', 'DateTime:Europe/Paris');
const ORGA = col('Orga', 'Ref:Annuaire', { label: 'Organisateur' });
const CALCUL = col('Calcul', 'Text', { isFormula: true });
const COLUMNS = [col('Titre', 'Text'), col('Debut', 'DateTime:Europe/Paris'), col('Fin', 'DateTime:Europe/Paris'), TYPE, STATUT, PUBLIC, PLACES, BUDGET, VISIO, NOTE, LIMITE, RAPPEL, ORGA, CALCUL];
const MAPPING = { title: 'Titre', start: 'Debut', end: 'Fin', color: 'Type' };

test('la sorte de saisie : Choix, Choix multiple, Oui/Non, nombre, texte, jour ; le reste (Référence, formule, Date et heure, Choix sans valeurs) grisé', () => {
  assert.deepEqual([TYPE, PUBLIC, VISIO, PLACES, BUDGET, NOTE, LIMITE].map(fieldKind), ['choice', 'choices', 'bool', 'number', 'number', 'text', 'date']);
  assert.deepEqual([RAPPEL, CALCUL, col('Vide', 'Choice'), col('Pj', 'Attachments'), col('Macro', 'Ref:Calendrier_Macros'), col('Agenda', 'Ref:Calendrier_Agendas'), null].map(fieldKind),
    ['locked', 'locked', 'locked', 'locked', 'locked', 'locked', 'locked']);
  // Règle d'interopérabilité du 04/12 : une Référence vers une autre table se choisit dans la liste de ses lignes.
  assert.deepEqual([ORGA, col('Equipe', 'RefList:Annuaire')].map(fieldKind), ['ref', 'refs']);
});

test('les champs : la colonne des couleurs en tête, puis les attributs dans leur ordre, puis les champs de la fiche ; ni doublon, ni colonne laissée de côté', () => {
  const fields = creationFields({ colorColumn: TYPE, attributes: [PUBLIC, TYPE, ORGA, STATUT], fields: [PLACES, NOTE, PUBLIC], skip: ['Statut', null] });
  assert.deepEqual(fields.map(f => [f.colId, f.label, f.kind]), [['Type', 'Type', 'choice'], ['Public', 'Public visé', 'choices'], ['Orga', 'Organisateur', 'locked'], ['Places', 'Places', 'number'], ['Note', 'Note', 'text']]);
  assert.deepEqual(fields[0].choices, [{ value: 'Atelier', fill: '#e8efff', text: '#1d4ed8' }, { value: 'Salon', fill: null, text: null }], 'toutes les valeurs, avec leur couleur');
  assert.deepEqual(creationFields({}), []);
});

test('les cellules : un choix de la liste, une liste ([\'L\', …]), oui, un nombre (virgule ou point), un texte rogné, un jour ; le vide n\'écrit rien', () => {
  const cells = createCells({ Type: 'Salon', Public: ['Recherche', 'Étudiants', 'Recherche'], Visio: true, Budget: '1 250,5', Places: 20, Note: '  Badge  ', Limite: '2026-12-14', Statut: '', Fin: undefined }, COLUMNS);
  assert.deepEqual(cells, { Type: 'Salon', Public: ['L', 'Recherche', 'Étudiants'], Visio: true, Budget: 1250.5, Places: 20, Note: 'Badge', Limite: Date.UTC(2026, 11, 14) / 1000 });
  assert.deepEqual(createCells({ Note: '   ', Public: [] }, COLUMNS), {});
});

test('les cellules refusent : colonne absente, formule, Référence, valeur hors liste, nombre illisible ou non entier, jour illisible, colonne déjà écrite', () => {
  assert.throws(() => createCells({ Absente: 'x' }, COLUMNS), /Absente \(colonne absente\)/);
  assert.throws(() => createCells({ Calcul: 'x' }, COLUMNS), /se remplit dans la fiche/);
  assert.throws(() => createCells({ Orga: 'Dupont' }, COLUMNS), /ligne visée illisible/, 'une Référence attend un numéro de ligne');
  assert.deepEqual(createCells({ Orga: 3 }, COLUMNS), { Orga: 3 });
  assert.throws(() => createCells({ Type: 'Inventé' }, COLUMNS), /hors de la liste/);
  assert.throws(() => createCells({ Public: ['Étudiants', 'Inventé'] }, COLUMNS), /hors de la liste/);
  assert.throws(() => createCells({ Public: 'Étudiants' }, COLUMNS), /hors de la liste/, 'un Choix multiple attend une liste');
  assert.throws(() => createCells({ Budget: 'beaucoup' }, COLUMNS), /nombre illisible/);
  assert.throws(() => createCells({ Places: 2.5 }, COLUMNS), /nombre illisible/);
  assert.throws(() => createCells({ Limite: '14/12/2026' }, COLUMNS), /date illisible/);
  assert.throws(() => createCells({ Visio: 'oui' }, COLUMNS), /oui ou non/);
  assert.throws(() => createCells({ Titre: 'Autre' }, COLUMNS, ['Titre']), /déjà écrite/);
});

test('createAction : les attributs remplis dans la bulle entrent dans la ligne neuve ; jamais à la place du titre ou du début', () => {
  const action = createAction('E', { titre: 'Pitch', debut: '2026-12-04', fin: '2026-12-04', values: { Type: 'Atelier', Places: 20, Public: ['Étudiants'] } }, { mapping: MAPPING, columns: COLUMNS });
  assert.deepEqual(action, ['AddRecord', 'E', null, { Titre: 'Pitch', Debut: action[3].Debut, Type: 'Atelier', Places: 20, Public: ['L', 'Étudiants'] }]);
  assert.throws(() => createAction('E', { titre: 'Pitch', debut: '2026-12-04', values: { Titre: 'Autre' } }, { mapping: MAPPING, columns: COLUMNS }), /déjà écrite/);
});

test('l\'hôte : la bulle reçoit les attributs de la fiche et le nom de l\'agenda ; dans un agenda modéré, jamais le statut (l\'événement naît « Proposé »)', () => {
  const state = { status: 'ready', tableId: 'Calendrier_Events', mapping: { ...MAPPING, description: 'Note' }, abilities: { add: true }, model: { tables: { Calendrier_Events: { columns: COLUMNS } } },
    attributes: [TYPE, STATUT, PUBLIC], fields: [PLACES, NOTE], rows: [], lines: [],
    agenda: { name: 'Agenda PUI', settings: { moderation: { column: 'Statut', proposed: 'Proposé', published: 'Publié', refused: 'Refusé' } } } };
  const info = creationInfoOf(state);
  assert.equal(info.agenda, 'Agenda PUI');
  assert.equal(info.inAgenda, true, 'la bulle dit l\'agenda, pas Calendrier_Events (recette du 04/12)');
  assert.deepEqual(info.fields.map(f => f.colId), ['Type', 'Public', 'Places'], 'ni le statut modéré, ni la Description');
  const libre = creationInfoOf({ ...state, agenda: { name: 'Agenda PUI', settings: {} } });
  assert.deepEqual(libre.fields.map(f => f.colId), ['Type', 'Statut', 'Public', 'Places'], 'sans modération, le statut se choisit');
});

test('modifier dans la fiche (retour du 04/12) : editCell vérifie comme à la création, vide vaut null ; editRaw donne le texte de départ', async () => {
  const { editCell, editRaw } = await import('../app/grist/create-cells.js');
  assert.equal(editCell(NOTE, '  Badge '), 'Badge');
  assert.equal(editCell(NOTE, ''), null, 'vidé, la cellule se vide');
  assert.equal(editCell(BUDGET, '1 250,5'), 1250.5);
  assert.equal(editCell(LIMITE, '2026-12-14'), Date.UTC(2026, 11, 14) / 1000);
  assert.equal(editCell(VISIO, false), false);
  assert.throws(() => editCell(ORGA, 3), /se remplit dans la fiche/);
  assert.throws(() => editCell(PLACES, 2.5), /nombre illisible/);
  assert.deepEqual([editRaw(LIMITE, Date.UTC(2026, 11, 14) / 1000), editRaw(PLACES, 20), editRaw(VISIO, null), editRaw(NOTE, null), editRaw(ORGA, 4)], ['2026-12-14', '20', false, '', '']);
});
