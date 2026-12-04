// Les lieux du document (consigne 017 de GFS, 04/12/2026) : « Nouvel attribut › Lieu » en Référence vers la table des lieux que dit `GfsLink.places()`, grisé avec la phrase commune
// sans lieux ; le modèle « Réservation de salles » qui pioche dans les salles (`Use` = `Meeting`) au lieu de sa liste figée ; ses choix limités aux salles. Pur, sous Node.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addAttributeAction, attributeProblem, badgeOf, displayAction, placeChoices, placesRefusal, templateOf } from '../app/grist/attribute-actions.js';
import { ROOM_COLUMN, meetingRooms, roomExamples, withPlaces } from '../app/templates/rooms.js';
import { templateById } from '../app/templates/catalog.js';
import { choiceFilters, exampleEventsAction, parseSettings, templateColumnActions, templateDisplayActions, templateProblem, templateSettings } from '../app/grist/agenda-templates.js';
import { allowedRows } from '../app/grist/ref-labels.js';
import { refTagBlock } from '../app/grist/tags.js';
import { creationFields } from '../app/grist/create-cells.js';

// La table des lieux de GFS (contrats 11.22) : Name, Use, Capacity ; une autre table de lieux sans usage.
const TABLES = {
  GFS_Places: { columns: [{ id: 'Name', ref: 70, type: 'Text' }, { id: 'Use', ref: 71, type: 'Choice' }, { id: 'Capacity', ref: 72, type: 'Int' }] },
  Sites: { columns: [{ id: 'Code', ref: 80, type: 'Numeric' }, { id: 'Libelle', ref: 81, type: 'Text' }] },
};
const PLACE = { name: 'Lieux', table: 'GFS_Places', column: 'Name', ref: 70, use: 'Use', capacity: 'Capacity' };

test('les tables de lieux que GFS dit : leur colonne de nom et son numéro, l\'usage et la capacité quand la table les a ; sans colonneNom, la première colonne Texte ; une table absente n\'est pas proposée', () => {
  const list = [{ nom: 'Lieux', table: 'GFS_Places', colonneNom: 'Name', colonneUsage: 'Use', colonneCapacite: 'Capacity' },
    { nom: 'Sites', table: 'Sites', colonneNom: null, colonneUsage: 'Use', colonneCapacite: null }, { nom: 'Ailleurs', table: 'Absente', colonneNom: 'Name', colonneUsage: null, colonneCapacite: null }];
  assert.deepEqual(placeChoices(list, TABLES), [PLACE, { name: 'Sites', table: 'Sites', column: 'Libelle', ref: 81, use: null, capacity: null }]);
  assert.deepEqual(placeChoices(null, TABLES), []);
});

test('« Lieu » : une AddColumn Ref vers la table des lieux avec visibleCol, puis la colonne d\'aide $colonne.Name ; sans table, refusé avec son mot', () => {
  const place = templateOf('place');
  assert.deepEqual(addAttributeAction('Calendrier_Events', place, { name: 'Lieu de réunion', directory: PLACE }, []),
    ['AddColumn', 'Calendrier_Events', 'Lieu_de_reunion', { type: 'Ref:GFS_Places', label: 'Lieu de réunion', isFormula: false, visibleCol: 70 }]);
  assert.deepEqual(displayAction('Calendrier_Events', 91, 'Lieu_de_reunion', 'Name'), ['SetDisplayFormula', 'Calendrier_Events', null, 91, '$Lieu_de_reunion.Name']);
  assert.equal(attributeProblem(place, { name: 'Lieu', directory: null }, []), 'attr.error.places');
  assert.equal(attributeProblem(templateOf('person'), { name: 'Gens', directory: null }, []), 'attr.error.directory', 'Personne garde son mot');
  // Personne reste une Liste de références.
  assert.equal(addAttributeAction('E', templateOf('person'), { name: 'Gens', directory: { table: 'Annuaire', column: 'Nom', ref: 4 } }, [])[3].type, 'RefList:Annuaire');
});

test('« Lieu » grisé : la phrase commune pour l\'app seule, un GFS d\'avant ou sans table (consigne 017, point 6) ; l\'accès refusé a le sien ; le mot de la carte', () => {
  const err = (code, message = 'x') => Object.assign(new Error(message), { code });
  assert.deepEqual([new Error('GFS absent'), err('GFS_INCONNU'), err('GFS_REFUSE'), err('GFS_ACCES'), undefined].map(placesRefusal),
    ['attr.reason.placesNone', 'attr.reason.placesNone', 'attr.reason.placesNone', 'status.access', 'attr.reason.placesNone']);
  assert.equal(badgeOf('attr.reason.placesNone'), 'attr.badge.places');
  assert.equal(badgeOf('attr.reason.placesWait'), 'attr.badge.wait');
  assert.equal(badgeOf('attr.reason.directoryNone'), 'attr.badge.directory');
});

test('« Réservation de salles » sans table de lieux : rien ne change (Resource en Choix, ses exemples)', () => {
  const rooms = templateById('reservation-salles');
  assert.equal(withPlaces(rooms, null), rooms);
  assert.equal(withPlaces(rooms, { table: 'GFS_Places', column: 'Name' }), rooms, 'sans numéro de colonne, pas de Référence');
  assert.equal(withPlaces(templateById('agenda-simple'), PLACE), templateById('agenda-simple'), 'un modèle sans salles ne change pas');
  assert.equal(rooms.columns.find(c => c.id === 'Resource').type, 'Choice');
});

test('« Réservation de salles » avec la table des lieux : Room en Référence qui montre Name, à la place de Resource dans la fiche ; ses choix limités aux salles de réunion', () => {
  const made = withPlaces(templateById('reservation-salles'), PLACE);
  assert.deepEqual(made.columns.map(c => c.id), ['Room', 'Attendees', 'Booking']);
  assert.deepEqual(made.columns[0], { id: ROOM_COLUMN, type: 'Ref:GFS_Places', visibleCol: 70, display: 'Name' });
  assert.deepEqual(made.settings.fields, ['Room', 'Booking', 'Person', 'Attendees']);
  assert.deepEqual(templateSettings(made).choices, { Room: { column: 'Use', value: 'Meeting' } });
  assert.equal(templateSettings(made).template, 'reservation-salles');
  assert.deepEqual(made.rooms, { column: 'Room', from: 'Resource', table: 'GFS_Places', name: 'Name', use: 'Use' });
  // Une table de lieux sans usage : toutes ses lignes sont proposées.
  assert.equal(withPlaces(templateById('reservation-salles'), { ...PLACE, use: null }).settings.choices, undefined);
});

test('le premier lot du modèle : la Référence Room avec visibleCol (comme Personne, consigne 004) ; le second, sa colonne d\'aide $Room.Name ; une colonne Room d\'une autre table refuse le modèle', () => {
  const made = withPlaces(templateById('reservation-salles'), PLACE);
  const plan = templateColumnActions({}, made, { lang: 'fr' });
  assert.deepEqual(plan.actions[0], ['AddColumn', 'Calendrier_Events', 'Room', { type: 'Ref:GFS_Places', label: 'Salle', isFormula: false, visibleCol: 70 }]);
  assert.deepEqual(plan.createdColumns, ['Room', 'Attendees', 'Booking']);
  const after = { Calendrier_Events: { columns: [{ id: 'Room', ref: 99, type: 'Ref:GFS_Places' }, { id: 'Attendees', ref: 100, type: 'Numeric' }, { id: 'Macro', ref: 101, type: 'Ref:Calendrier_Macros' }] } };
  assert.deepEqual(templateDisplayActions(after, ['Room', 'Attendees'], made), [['SetDisplayFormula', 'Calendrier_Events', null, 99, '$Room.Name']]);
  assert.deepEqual(templateDisplayActions(after, ['Macro'], made), [['SetDisplayFormula', 'Calendrier_Events', null, 101, '$Macro.Name']], 'la macro garde la sienne');
  assert.equal(templateProblem({ Calendrier_Events: { columns: [{ id: 'Room', type: 'Ref:Sites' }] } }, made), 'agenda.templateClash');
  assert.equal(templateProblem({ Calendrier_Events: { columns: [{ id: 'Room', type: 'Ref:GFS_Places' }] } }, made), null, 'la même Référence sert à tous les agendas');
});

test('les exemples sur les salles : chaque ressource prend la salle de même rang (salles de réunion rangées par nom) ; sans salle, l\'événement reste sans lieu ; écrits en numéros de ligne', () => {
  const rooms = { column: 'Room', from: 'Resource', table: 'GFS_Places', name: 'Name', use: 'Use' };
  const rows = [{ id: 4, Name: 'Salle Zénith', Use: 'Meeting' }, { id: 5, Name: 'Bureau 12', Use: 'Office' }, { id: 6, Name: 'Salle Atlas', Use: 'Meeting' }, { id: 7, Name: '', Use: 'Meeting' }];
  assert.deepEqual(meetingRooms(rows, rooms).map(r => r.id), [6, 4]);
  assert.deepEqual(meetingRooms(rows, { ...rooms, use: null }).map(r => r.id), [5, 6, 4], 'sans colonne d\'usage, toutes les lignes nommées');
  const examples = { macros: [], events: [{ day: 0, from: '09:00', to: '10:00', Title: 'A', Resource: 'Salle 1' }, { day: 1, from: '09:00', to: '10:00', Title: 'B', Resource: 'Salle 2' },
    { day: 2, from: '09:00', to: '10:00', Title: 'C', Resource: 'Amphithéâtre' }, { day: 3, from: '09:00', to: '10:00', Title: 'D', Resource: 'Salle 1' }] };
  const mapped = roomExamples(examples, rows, rooms);
  assert.deepEqual(mapped.events.map(e => [e.Title, e.Room, 'Resource' in e]), [['A', 6, false], ['B', 4, false], ['C', undefined, false], ['D', 6, false]]);
  const tables = { Calendrier_Events: { columns: [{ id: 'Agenda', type: 'Ref:Calendrier_Agendas' }, { id: 'Title', type: 'Text' }, { id: 'Start', type: 'DateTime:UTC' }, { id: 'End', type: 'DateTime:UTC' },
    { id: 'Room', type: 'Ref:GFS_Places' }] } };
  const action = exampleEventsAction(tables, mapped, { agendaId: 3, now: new Date('2026-12-04T10:00:00Z') });
  assert.deepEqual(action[3].Room, [6, 4, 0, 6], 'une Référence vide vaut 0');
});

test('les choix limités d\'un agenda : gardés dans ses réglages, seulement de la bonne forme ; les lignes proposées ; une colonne absente ne limite rien', () => {
  assert.deepEqual(choiceFilters({ Room: { column: 'Use', value: 'Meeting' }, Bad: { column: '', value: 'x' }, Other: 'x', '': { column: 'a', value: 'b' } }), { Room: { column: 'Use', value: 'Meeting' } });
  assert.deepEqual(choiceFilters(null), {});
  assert.deepEqual(parseSettings({ fields: ['Room'], choices: { Room: { column: 'Use', value: 'Meeting' } } }).choices, { Room: { column: 'Use', value: 'Meeting' } });
  assert.equal(parseSettings({ fields: ['Room'], choices: 'x' }).choices, undefined);
  const rows = [{ id: 1, Name: 'Atlas', Use: 'Meeting' }, { id: 2, Name: 'Bureau', Use: 'Office' }];
  assert.deepEqual([...allowedRows(rows, { column: 'Use', value: 'Meeting' })], [1]);
  assert.equal(allowedRows(rows, { column: 'Usage', value: 'Meeting' }), null);
  assert.equal(allowedRows(rows, undefined), null);
});

test('la fiche et la bulle de création ne proposent que les salles ; une valeur déjà portée qui n\'en est pas une reste montrée', () => {
  const column = { id: 'Room', label: 'Salle', type: 'Ref:GFS_Places', target: 'GFS_Places' };
  const labels = new Map([[1, 'Salle Atlas'], [2, 'Bureau 12'], [3, 'Salle Zénith']]);
  const allowed = new Set([1, 3]);
  assert.deepEqual(refTagBlock({ id: 9, Room: 0 }, column, labels, null, allowed).choices.map(c => c.label), ['Salle Atlas', 'Salle Zénith']);
  assert.deepEqual(refTagBlock({ id: 9, Room: 2 }, column, labels, null, allowed).choices.map(c => [c.label, c.on]), [['Bureau 12', true], ['Salle Atlas', false], ['Salle Zénith', false]]);
  assert.equal(refTagBlock({ id: 9, Room: 0 }, column, labels).choices.length, 3, 'sans limite, toutes les lignes');
  const fields = creationFields({ attributes: [column], labels: new Map([['Room', labels]]), allowed: new Map([['Room', allowed]]) });
  assert.deepEqual(fields[0].choices.map(c => c.label), ['Salle Atlas', 'Salle Zénith']);
});
