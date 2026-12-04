// Lot 2 des agendas multiples (04/12/2026) : la fiche d'un événement suit l'agenda de l'événement. Les outils de la fiche (Reporter, Personne, Corbeille, Répéter, Heures) que masque
// l'agenda d'un événement affiché avec d'autres sont ceux de sa liste `Settings.ui` (celle de son rôle) ; l'événement de l'agenda ouvert, ou seul à l'écran, suit le profil de la page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cardHiddenOf } from '../app/grist/shell-adapter.js';

const vue = (settings, rights = null) => ({ agenda: { id: 0, settings }, attributes: [], fields: [], presentation: {}, rights });
function etat() {
  return {
    scope: { id: 1 }, agenda: { id: 1, settings: { ui: ['postpone'] } },
    rows: [{ id: 10, Agenda: 1 }, { id: 11, Agenda: 2 }, { id: 12, Agenda: 3 }, { id: 13, Agenda: 4 }],
    lines: [], attributes: [], fields: [], rights: { role: 'owner', source: 'owner' },
    views: new Map([[1, vue({ ui: ['postpone'] })], [2, vue({ ui: ['search', 'repeat', 'times', 'view-jour'] })], [3, vue({ ui: [], uiVisitors: ['person', 'trash'] }, { role: 'visitor', byRole: true, source: 'gfs' })]]),
  };
}

test('un événement d\'un autre agenda affiché prend les outils de fiche masqués par son agenda, et rien de la page', () => {
  assert.deepEqual([...cardHiddenOf(etat(), { id: 11 })].sort(), ['repeat', 'times'], 'la recherche et la vue Jour sont des éléments de la page : pas ici');
});

test('l\'événement de l\'agenda ouvert, un agenda inconnu, ou hors agenda : le profil de la page (null)', () => {
  assert.equal(cardHiddenOf(etat(), { id: 10 }), null, 'l\'agenda ouvert : la page le règle');
  assert.equal(cardHiddenOf(etat(), { id: 13 }), null, 'un agenda que la personne ne lit pas');
  assert.equal(cardHiddenOf({ ...etat(), scope: null }, { id: 11 }), null, 'hors agenda');
  assert.equal(cardHiddenOf(etat(), { id: 99 }), null, 'un événement inconnu');
});

test('un visiteur de cet agenda lit la liste des visiteurs, sans liste à eux celle des contributeurs', () => {
  const visiteur = etat();
  visiteur.views.set(3, vue({ ui: ['postpone'], uiVisitors: ['person', 'trash'] }, { role: 'visitor', byRole: true, source: 'gfs' }));
  assert.deepEqual([...cardHiddenOf(visiteur, { id: 12 })].sort(), ['person', 'trash']);
  const sans = etat();
  sans.views.set(3, vue({ ui: ['postpone', 'repeat'] }, { role: 'visitor', byRole: true, source: 'gfs' }));
  assert.deepEqual([...cardHiddenOf(sans, { id: 12 })].sort(), ['postpone', 'repeat']);
});

test('la coquille : les outils de la fiche d\'un événement suivent son agenda ; la page, elle, règle l\'agenda ouvert', async () => {
  const { cardTools, cardGestures } = await import('../app/shell.js');
  const t = key => key;
  const adapter = { personRefusal: () => null, trashRefusal: () => null, moveRefusal: () => null, today: () => '2026-12-04', repeatRefusal: () => null, timeRefusal: () => null, creationInfo: () => null,
    detailsOf: () => ({}), cardHidden: line => (line.id === 11 ? new Set(['person', 'repeat']) : null) };
  const ui = { has: key => key === 'trash', mine: () => ['postpone'] };
  const ctx = { adapter, t, ui, I18n: { language: 'fr' } };
  const autre = cardTools(ctx, { id: 11 });
  assert.deepEqual([autre.person, autre.trash === null], [null, false], 'son agenda masque Personne, pas la Corbeille que masque la page');
  const ouvert = cardTools(ctx, { id: 10 });
  assert.deepEqual([ouvert.person === null, ouvert.trash], [false, null], 'l\'agenda ouvert : le profil de la page');
  const gestes = cardGestures(ctx, { id: 11 }, {});
  assert.deepEqual([gestes.repeat, gestes.postpone], [null, null], 'Répéter par son agenda, Reporter par « Pour moi »');
});
