// Les idées d'Antoine du 02/12/2026 faites dans Calendrier+ seul : les tâches à cocher dans la description (app/grist/checklist.js, le rôle Description, la source, l'hôte et la
// démonstration) et « Reporter » dans la fiche (app/bubble/postpone.js, app/shell.js). Ce que Grist garde d'une cellule réécrite se mesure dans le labo (test/grist/essais.cjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readChecklist, withTask } from '../app/grist/checklist.js';
import { taskAction } from '../app/grist/entries.js';
import { recognize, verify, WRITTEN } from '../app/grist/mapping.js';
import { createSource } from '../app/grist/source.js';
import { moveRefusal, taskRefusal, detailsOf } from '../app/grist/shell-adapter.js';
import { eventDetails } from '../app/bubble/details.js';
import { postponed, postponeTargets } from '../app/bubble/postpone.js';
import { createDemoRows } from '../app/demo-host.js';
import { createHistory } from '../app/history.js';

const TEXT = 'Étapes :\n- [x] Recueillir les besoins\n- [ ] Rédiger\n\n* [X] Relire\n1. [ ] Envoyer\n[ ] Sans puce\nFin du texte';

test('readChecklist : les tâches à faire et faites, le texte autour, les lignes vides sautées avec leurs numéros gardés', () => {
  const notes = readChecklist(TEXT);
  assert.equal(notes.total, 5);
  assert.equal(notes.done, 2);
  assert.deepEqual(notes.items, [
    { kind: 'text', line: 0, text: 'Étapes :' },
    { kind: 'task', line: 1, done: true, text: 'Recueillir les besoins' },
    { kind: 'task', line: 2, done: false, text: 'Rédiger' },
    { kind: 'task', line: 4, done: true, text: 'Relire' },
    { kind: 'task', line: 5, done: false, text: 'Envoyer' },
    { kind: 'task', line: 6, done: false, text: 'Sans puce' },
    { kind: 'text', line: 7, text: 'Fin du texte' },
  ]);
});

test('readChecklist : un texte vide ou qui n\'en est pas un ; des crochets ailleurs qu\'en tête ne font pas une tâche', () => {
  assert.deepEqual(readChecklist(''), { items: [], total: 0, done: 0 });
  assert.deepEqual(readChecklist(null), { items: [], total: 0, done: 0 });
  assert.deepEqual(readChecklist(42), { items: [], total: 0, done: 0 });
  assert.equal(readChecklist('Voir [ ] plus tard\n- [?] pas une tâche\n-[] non plus').total, 0);
});

test('readChecklist : les fins de ligne Windows sont lues comme les autres', () => {
  const notes = readChecklist('- [ ] Un\r\n- [x] Deux\r\n');
  assert.deepEqual(notes.items.map(i => [i.text, i.done]), [['Un', false], ['Deux', true]]);
});

test('withTask : seule la marque de la ligne change ; le reste du texte, puces et espaces compris, ne bouge pas', () => {
  assert.equal(withTask(TEXT, 2, true), TEXT.replace('- [ ] Rédiger', '- [x] Rédiger'));
  assert.equal(withTask(TEXT, 4, false), TEXT.replace('* [X] Relire', '* [ ] Relire'));
  assert.equal(withTask(TEXT, 6, true), TEXT.replace('[ ] Sans puce', '[x] Sans puce'));
  assert.equal(withTask('  - [ ] Indentée', 0, true), '  - [x] Indentée');
  assert.equal(withTask('- [ ] Un\r\n- [ ] Deux', 1, true), '- [ ] Un\r\n- [x] Deux', 'la fin de ligne Windows reste');
});

test('withTask : déjà dans cet état, rien à écrire ; une ligne qui n\'est plus une tâche est refusée', () => {
  assert.equal(withTask(TEXT, 1, true), undefined);
  assert.equal(withTask(TEXT, 2, false), undefined);
  assert.throws(() => withTask(TEXT, 0, true), /ligne changée/);
  assert.throws(() => withTask(TEXT, 99, true), /ligne changée/);
  assert.throws(() => withTask(TEXT, -1, true), /ligne changée/);
  assert.throws(() => withTask('', 0, true), /ligne changée/);
  assert.throws(() => withTask(TEXT, '2', true), /ligne changée/, 'un numéro de ligne qui n\'est pas un entier');
});

const col = (id, type, extra = {}) => ({ id, label: id, type, isFormula: false, choices: [], ...extra });
const columns = [col('Titre', 'Text'), col('Debut', 'Date'), col('Notes', 'Text'), col('Calcul', 'Text', { isFormula: true }), col('Nombre', 'Numeric')];

test('le rôle Description : une colonne Texte, reconnue par son nom en français et en anglais, écrite (une formule la met en lecture seule)', () => {
  assert.equal(recognize(columns).mapping.description, 'Notes');
  assert.equal(recognize([col('Name', 'Text'), col('Start', 'Date'), col('Details', 'Text')]).mapping.description, 'Details');
  assert.equal(recognize([col('Titre', 'Text'), col('Debut', 'Date')]).mapping.description, null, 'jamais devinée par le type seul');
  assert.ok(WRITTEN.includes('description'));
  assert.deepEqual(verify({ title: 'Titre', start: 'Debut', description: 'Nombre' }, columns).errors, [{ role: 'description', colId: 'Nombre', reason: 'type' }]);
  assert.deepEqual(verify({ title: 'Titre', start: 'Debut', description: 'Calcul' }, columns).readOnly, [{ role: 'description', colId: 'Calcul' }]);
});

test('taskAction : la cellule Description réécrite pour la seule ligne ; rien quand la tâche est déjà ainsi ; jamais une formule ni un rôle non relié', () => {
  const mapping = { title: 'Titre', start: 'Debut', description: 'Notes' };
  const row = { id: 7, Titre: 'Atelier', Debut: 0, Notes: '- [ ] A\n- [ ] B' };
  assert.deepEqual(taskAction('Ev', row, { line: 1, done: true }, { mapping, columns }), ['UpdateRecord', 'Ev', 7, { Notes: '- [ ] A\n- [x] B' }]);
  assert.equal(taskAction('Ev', row, { line: 0, done: false }, { mapping, columns }), null);
  assert.throws(() => taskAction('Ev', row, { line: 0, done: true }, { mapping: { ...mapping, description: 'Calcul' }, columns }), /formule/);
  assert.throws(() => taskAction('Ev', row, { line: 0, done: true }, { mapping: { ...mapping, description: null }, columns }), /colonne absente/);
  assert.throws(() => taskAction('Ev', { ...row, Notes: 'changé' }, { line: 1, done: true }, { mapping, columns }), /ligne changée/);
});

test('details : la description et ses tâches dans `notes`, la colonne Description jamais en double parmi les attributs', () => {
  const notes = col('Notes', 'Text');
  const details = eventDetails({ table: 'Ev', row: { id: 1, Notes: '- [x] Fait\nÀ suivre', Tag: 'a' }, attributes: [notes, col('Tag', 'Text')], descriptionColumn: notes });
  assert.deepEqual(details.rows, [{ id: 'Tag', label: 'Tag', value: 'a', kind: 'tag', href: null }]);
  assert.deepEqual(details.notes, { items: [{ kind: 'task', line: 0, done: true, text: 'Fait' }, { kind: 'text', line: 1, text: 'À suivre' }], total: 1, done: 1 });
  assert.equal(eventDetails({ table: 'Ev', row: { id: 1, Notes: '   ' }, descriptionColumn: notes }).notes, null, 'une description vide ne montre rien');
  assert.equal(eventDetails({ table: 'Ev', row: { id: 1, Notes: 'x' } }).notes, null, 'sans rôle Description, rien');
});

const readyState = (extra = {}) => ({
  status: 'ready', tableId: 'Ev', mapping: { title: 'Titre', start: 'Debut', description: 'Notes' }, abilities: { move: true, add: true },
  model: { tables: { Ev: { columns } } }, rows: [{ id: 1, Notes: '- [ ] A' }], attributes: [], attributeLabels: new Map(), ...extra,
});

test('l\'hôte dans Grist : les tâches grisées avec leur raison (accès, pas prêt, pas de colonne, formule) ; « Reporter » grisé en lecture seule', () => {
  assert.equal(taskRefusal(readyState()), null);
  assert.equal(taskRefusal({ status: 'access' }), 'status.access');
  assert.equal(taskRefusal({ status: 'setup' }), 'create.notReady');
  assert.equal(taskRefusal(readyState({ mapping: { title: 'Titre', start: 'Debut', description: null } })), 'tasks.noColumn');
  assert.equal(taskRefusal(readyState({ mapping: { title: 'Titre', start: 'Debut', description: 'Calcul' } })), 'tasks.formula');
  assert.equal(moveRefusal(readyState(), { modifiable: true }), null);
  assert.equal(moveRefusal(readyState({ abilities: { move: false } }), { modifiable: true }), 'postpone.readOnly');
  assert.equal(moveRefusal(readyState(), { modifiable: false }), 'postpone.readOnly');
  assert.equal(moveRefusal({ status: 'loading' }, {}), 'create.notReady');
  assert.equal(moveRefusal({ status: 'access' }, {}), 'status.access');
  assert.equal(detailsOf(readyState(), 1, {}).notes.total, 1);
  assert.equal(detailsOf({ status: 'setup' }, 1, {}).notes, null);
});

// La source sur un port d'essai (au format mesuré : fetchTable en colonnes).
const META = {
  tables: { id: [1], tableId: ['Ev'], summarySourceTable: [0] },
  columns: { id: [10, 11, 12], parentId: [1, 1, 1], colId: ['Titre', 'Debut', 'Notes'], label: ['Titre', 'Début', 'Notes'], type: ['Text', 'Date', 'Text'],
    isFormula: [false, false, false], formula: ['', '', ''], widgetOptions: ['', '', ''], visibleCol: [0, 0, 0], parentPos: [1, 2, 3] },
};

function fakePort() {
  const port = {
    applied: [],
    data: { Ev: { id: [1], Titre: ['Atelier'], Debut: [Date.UTC(2026, 11, 3) / 1000], Notes: ['- [ ] Salle\n- [ ] Café'] } },
    async metadata() { return META; },
    async sectionTable() { return 'Ev'; },
    async fetchTable(id) { return port.data[id]; },
    async apply(actions) {
      port.applied.push(...actions);
      for (const [kind, , rowId, values] of actions) if (kind === 'UpdateRecord') for (const [colId, value] of Object.entries(values)) port.data.Ev[colId][port.data.Ev.id.indexOf(rowId)] = value;
      return [null];
    },
    onOptions(fn) { queueMicrotask(() => fn({ cal_table: 'Ev', cal_mapping: { title: 'Titre', start: 'Debut', description: 'Notes' } })); },
    async saveOptions() {},
    subscribe() {},
    watchOtherTable() {},
  };
  return port;
}

test('la source : cocher relit la ligne, écrit la seule cellule Description, et rend de quoi Annuler et Rétablir sans écraser un texte changé depuis', async () => {
  const port = fakePort();
  const source = createSource(port, { wait: () => Promise.resolve() });
  await source.start();
  assert.equal(source.state.lines[0].description, '- [ ] Salle\n- [ ] Café', 'la ligne du module porte sa description (l\'export la reprend)');
  const steps = await source.toggleTask(1, { line: 1, done: true });
  assert.deepEqual(port.applied, [['UpdateRecord', 'Ev', 1, { Notes: '- [ ] Salle\n- [x] Café' }]]);
  assert.deepEqual(steps.undo, ['UpdateRecord', 'Ev', 1, { Notes: '- [ ] Salle\n- [ ] Café' }]);
  assert.equal(await source.toggleTask(1, { line: 1, done: true }), null, 'déjà cochée : rien n\'est écrit');
  assert.equal(port.applied.length, 1);
  await source.replay(steps.undo, steps.redo);
  assert.equal(port.data.Ev.Notes[0], '- [ ] Salle\n- [ ] Café', 'Annuler remet le texte');
  port.data.Ev.Notes[0] = 'Réécrit dans Grist';
  await assert.rejects(source.replay(steps.redo, steps.undo), /ligne changée/, 'Rétablir n\'écrase pas un texte changé depuis');
  await assert.rejects(source.toggleTask(1, { line: 1, done: true }), /ligne changée/);
  await assert.rejects(source.toggleTask(9, { line: 0, done: true }), /introuvable/);
});

test('la démonstration : cocher et reporter en mémoire, avec Annuler et Rétablir', async () => {
  const demo = createDemoRows([{ id: 1, titre: 'A', debut: '2026-12-01', description: '- [ ] Un' }]);
  const made = demo.toggleTask(1, { line: 0, done: true });
  assert.equal(demo.find(1).description, '- [x] Un');
  assert.equal(demo.toggleTask(1, { line: 0, done: true }), null);
  await made.undo();
  assert.equal(demo.find(1).description, '- [ ] Un');
  await made.redo();
  assert.equal(demo.find(1).description, '- [x] Un');
  assert.throws(() => demo.toggleTask(5, { line: 0, done: true }), /introuvable/);
});

test('postponed : le jour change, l\'heure et la durée restent ; « Sans date » reçoit le jour ; même jour ou jour illisible : rien', () => {
  assert.deepEqual(postponed({ debut: '2026-12-02', fin: '2026-12-04' }, '2026-12-10'), { debut: '2026-12-10', fin: '2026-12-12' });
  assert.deepEqual(postponed({ debut: '2026-12-02T09:30', fin: '2026-12-02T11:00' }, '2026-12-03'), { debut: '2026-12-03T09:30', fin: '2026-12-03T11:00' });
  assert.deepEqual(postponed({ debut: '2026-12-31T22:00', fin: '2027-01-01T01:00' }, '2026-12-01'), { debut: '2026-12-01T22:00', fin: '2026-12-02T01:00' }, 'en arrière, à cheval sur deux jours');
  assert.deepEqual(postponed({ debut: '2026-12-02', fin: null }, '2027-03-01'), { debut: '2027-03-01', fin: null });
  assert.deepEqual(postponed({ debut: null, fin: null }, '2026-12-05'), { debut: '2026-12-05', fin: null });
  assert.equal(postponed({ debut: '2026-12-02' }, '2026-12-02'), null);
  assert.equal(postponed({ debut: '2026-12-02' }, '2026-02-30'), null);
  assert.equal(postponed({ debut: '2026-12-02' }, ''), null);
});

test('postponeTargets : demain, le lundi de la semaine suivante, une semaine après l\'événement (ou après aujourd\'hui sans date)', () => {
  const targets = line => Object.fromEntries(postponeTargets(line, '2026-12-02').map(t => [t.key, t.day]));
  assert.deepEqual(targets({ debut: '2026-12-20T10:00' }), { tomorrow: '2026-12-03', monday: '2026-12-07', week: '2026-12-27' });
  assert.deepEqual(targets({ debut: null }), { tomorrow: '2026-12-03', monday: '2026-12-07', week: '2026-12-09' });
  assert.equal(Object.fromEntries(postponeTargets({}, '2026-12-07').map(t => [t.key, t.day])).monday, '2026-12-14', 'un lundi : le lundi suivant, pas lui-même');
  assert.equal(Object.fromEntries(postponeTargets({}, '2026-12-06').map(t => [t.key, t.day])).monday, '2026-12-07', 'un dimanche : le lendemain');
});

const shellCtx = adapter => {
  const flashes = [];
  const t = (key, vars = {}) => key.replace(/\{(\w+)\}/g, (_, name) => vars[name]);
  return { flashes, ctx: { t, adapter, I18n: { language: 'fr' }, history: createHistory(), flash: (key, options = {}) => flashes.push([key, options.vars ?? options.text ?? null]) } };
};

test('la coquille : cocher entre dans la pile avec « Annuler » ; un refus le dit et remonte (la case revient) ; déjà cochée, rien', async () => {
  const { toggleTask } = await import('../app/shell.js');
  let answer = { undo: async () => {}, redo: async () => {} };
  const { ctx, flashes } = shellCtx({ toggleTask: async () => { if (answer instanceof Error) throw answer; return answer; }, refusal: () => 'refusal.changed' });
  await toggleTask(ctx, { id: 1, titre: 'Atelier' }, { line: 0, done: true });
  assert.deepEqual(flashes.at(-1), ['done.task', { title: 'Atelier' }]);
  await toggleTask(ctx, { id: 1, titre: '' }, { line: 0, done: false });
  assert.deepEqual(flashes.at(-1), ['done.untask', { title: 'card.untitled' }]);
  assert.equal(ctx.history.nextUndo().label.key, 'done.untask');
  answer = null;
  const count = flashes.length;
  await toggleTask(ctx, { id: 1, titre: 'A' }, { line: 0, done: true });
  assert.equal(flashes.length, count);
  answer = new Error('écriture refusée : ligne changée');
  await assert.rejects(toggleTask(ctx, { id: 1, titre: 'A' }, { line: 0, done: true }));
  assert.deepEqual(flashes.at(-1), ['refusal.changed', null]);
});

test('la coquille : « Reporter » écrit par l\'hôte, entre dans la pile et dit le jour ; même jour : rien n\'est écrit', async () => {
  const { postponeTo } = await import('../app/shell.js');
  const moved = [];
  const { ctx, flashes } = shellCtx({ move: async (id, dates) => { moved.push([id, dates]); return { undo: async () => {}, redo: async () => {} }; }, refusal: () => 'refusal.rights' });
  await postponeTo(ctx, { id: 3, titre: 'Point', debut: '2026-12-02T10:00', fin: '2026-12-02T11:00' }, '2026-12-07');
  assert.deepEqual(moved, [[3, { debut: '2026-12-07T10:00', fin: '2026-12-07T11:00' }]]);
  assert.equal(flashes.at(-1)[0], 'done.move');
  assert.equal(flashes.at(-1)[1].title, 'Point');
  assert.match(flashes.at(-1)[1].when, /7 déc/);
  assert.equal(ctx.history.canUndo, true);
  await postponeTo(ctx, { id: 3, titre: 'Point', debut: '2026-12-07' }, '2026-12-07');
  assert.deepEqual(flashes.at(-1), ['postpone.same', null]);
  assert.equal(moved.length, 1);
  ctx.adapter.move = async () => { throw new Error('denied'); };
  await postponeTo(ctx, { id: 3, titre: 'Point', debut: '2026-12-07' }, '2026-12-08');
  assert.deepEqual(flashes.at(-1), ['refusal.rights', null]);
});

test('la fiche : les tâches cochables quand l\'hôte le permet (raison nulle), grisées avec sa raison sinon ; un hôte sans tâches les grise aussi', async () => {
  const { cardGestures } = await import('../app/shell.js');
  const notes = { items: [], total: 2, done: 0 };
  const line = { id: 1, debut: '2026-12-02' };
  const base = { today: () => '2026-12-02', moveRefusal: () => null };
  const ouvert = cardGestures(shellCtx({ ...base, taskRefusal: () => null }).ctx, line, { notes });
  assert.equal(ouvert.tasks.disabled, false, 'une raison nulle laisse cocher (la démonstration, Grist prêt)');
  assert.equal(ouvert.postpone.disabled, false);
  assert.equal(ouvert.postpone.today, '2026-12-02');
  const formule = cardGestures(shellCtx({ ...base, taskRefusal: () => 'tasks.formula', moveRefusal: () => 'postpone.readOnly' }).ctx, line, { notes });
  assert.deepEqual([formule.tasks.disabled, formule.tasks.reason, formule.postpone.disabled, formule.postpone.reason], [true, 'tasks.formula', true, 'postpone.readOnly']);
  assert.equal(cardGestures(shellCtx(base).ctx, line, { notes }).tasks.reason, 'card.demoGrist');
  assert.equal(cardGestures(shellCtx({ ...base, taskRefusal: () => 'x' }).ctx, line, { notes: null }).tasks.disabled, false, 'sans tâche, rien à griser');
});
