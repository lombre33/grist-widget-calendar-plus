// « Visible par » dans « Colonnes et attributs » (point 4 d'Antoine du 04/12/2026, droits par agenda : app/rights/visibility.js) : le choix se fait dans le brouillon et s'écrit avec
// le reste de la fenêtre, dans les réglages de l'agenda ; une colonne créée garde son choix sous l'identifiant que Grist lui donne ; Annuler rend la visibilité d'avant.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addCreated, initialDraft, setAttributeVisibility } from '../app/setup/setup-model.js';
import { setupGestures } from '../app/grist/setup-source.js';
import { templateOf } from '../app/grist/attribute-actions.js';
import { TEXTS } from '../app/texts.js';

const col = (id, type, extra = {}) => ({ id, label: id, type, isFormula: false, choices: [], options: null, ...extra });
const columns = [col('Titre', 'Text'), col('Debut', 'DateTime:Europe/Paris'), col('Theme', 'ChoiceList', { choices: [{ value: 'A' }] }), col('Budget', 'Numeric')];
const depart = (visibility = {}) => initialDraft({ tableId: 'Rdv', mapping: { title: 'Titre', start: 'Debut' }, attributes: ['Theme', 'Budget'], saved: true, visibility });

function banc(avant = {}) {
  const ecrits = [];
  let tour = 0;
  const port = {
    apply: async actions => { tour += 1; return actions.map(a => (a[0] === 'AddColumn' ? { colRef: 50, colId: `${a[2]}_${tour}` } : null)); },
    fetchTable: async () => ({ id: [1], Budget: [3] }),
  };
  const state = { scope: { agenda: 1 }, tableId: 'Rdv', agenda: { settings: { visibility: avant } } };
  const gestes = setupGestures({ state, port, pending: { track: p => p }, reload: async () => {}, columnsOf: () => columns, saveOption: async () => {}, currentOptions: () => ({}),
    saveAgenda: async (list, shown, seen) => { ecrits.push({ list, seen }); state.agenda.settings.visibility = seen; }, savedAttributes: () => ['Theme', 'Budget'], keys: {} });
  return { gestes, ecrits };
}

test('le brouillon : réserver, rendre à tout le monde ; une valeur inconnue ne s\'écrit pas', () => {
  let draft = depart({ Theme: 'admins', Faux: 'tous' });
  assert.deepEqual(draft.visibility, { Theme: 'admins' });
  draft = setAttributeVisibility(draft, 'Budget', 'admins');
  assert.deepEqual(draft.visibility, { Theme: 'admins', Budget: 'admins' });
  draft = setAttributeVisibility(draft, 'Theme', null);
  assert.deepEqual(draft.visibility, { Budget: 'admins' });
  assert.deepEqual(setAttributeVisibility(draft, 'Theme', 'n\'importe quoi').visibility, { Budget: 'admins' });
});

test('Enregistrer dans un agenda écrit la visibilité avec la liste ; une colonne créée la garde sous son vrai identifiant ; Annuler rend celle d\'avant', async () => {
  const { gestes, ecrits } = banc({ Theme: 'admins' });
  let draft = addCreated(depart({ Theme: 'admins' }), templateOf('text'), { name: 'Salle' });
  const cle = draft.attributes.at(-1);
  draft = setAttributeVisibility(setAttributeVisibility(draft, cle, 'admins'), 'Theme', null);
  const fait = await gestes.saveSetup(draft);
  assert.deepEqual(ecrits[0].seen, { Salle_1: 'admins' });
  await fait.undo();
  assert.deepEqual(ecrits[1].seen, { Theme: 'admins' });
});

test('les réglages de l\'agenda : la visibilité donnée remplace l\'ancienne, vide elle s\'efface, absente elle reste', async () => {
  const { agendaGestures } = await import('../app/grist/agenda-source.js');
  let settings = { fields: ['Theme'], visibility: { Theme: 'admins' }, template: 'pui' };
  const state = { agenda: { id: 1, settings }, status: 'ready', model: { tables: { Calendrier_Agendas: { columns: [{ id: 'Settings', isFormula: false }] } } } };
  const port = { apply: async actions => { for (const a of actions) if (a[0] === 'UpdateRecord') settings = JSON.parse(a[3].Settings); return []; } };
  const files = agendaGestures({ state, port, pending: { track: p => p }, reload: async () => { state.agenda.settings = settings; }, identity: async () => null, current: { get: () => 1, set: () => {} } });
  await files.setAgendaSetup(['Theme', 'Budget'], { side: ['Theme'] }, { Budget: 'admins' }).catch(e => { throw e; });
  assert.deepEqual([settings.visibility, settings.side, settings.fields], [{ Budget: 'admins' }, ['Theme'], ['Theme', 'Budget']]);
  assert.equal(settings.template, 'pui', 'le reste des réglages est gardé');
  await files.setAgendaSetup(['Theme'], {}, {});
  assert.equal('visibility' in settings, false, 'vide : effacée');
  settings = { ...settings, visibility: { Theme: 'admins' } };
  state.agenda.settings = settings;
  await files.setAgendaSetup(['Theme'], {});
  assert.deepEqual(settings.visibility, { Theme: 'admins' }, 'absente : gardée');
});

test('la raison hors agenda est en français et en anglais', () => {
  assert.ok(TEXTS['setup.visibilityAgenda']?.fr && TEXTS['setup.visibilityAgenda']?.en);
});
