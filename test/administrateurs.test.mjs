// « Qui administre cet agenda ? » hors de GFS (app/rights/admins-source.js, admins-host.js) : ce que la source lit et écrit dans Grist, la ligne du menu, les textes. Les formes des
// règles et de la cellule cachée viennent de ce que Grist 1.7.19 a rendu (test/grist/sonde-admins.cjs) ; l'essai à trois personnes est test/grist/essai-admins.cjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AGENDAS_TABLE, EVENTS_TABLE } from '../app/grist/agenda-files.js';
import { refusalReason } from '../app/grist/entries.js';
import { createSource } from '../app/grist/source.js';
import { adminsMenuProblem } from '../app/rights/admins-host.js';
import { ADMINS_TEXTS } from '../app/rights/admins-texts.js';
import { RULES_MEMO } from '../app/rights/groups.js';
import { TEXTS } from '../app/texts.js';

const ATTRIBUTE = JSON.stringify({ name: 'Equipe', tableId: 'Equipes', lookupColId: 'Email', charId: 'Email' });
const CONDITION = 'user.Access != OWNER and rec.Admins and user.Equipe.Groupe not in rec.Admins';

// Un document de Grist en mémoire : tables de la personne (dans le modèle) et règles d'accès (`acl`, hors du modèle, vides pour qui n'est pas propriétaire, comme Grist les rend).
function fakeDoc({ tables, acl, owner = true }) {
  const doc = structuredClone(tables);
  const meta = structuredClone(acl);
  let nextRef = 100;
  for (const t of Object.values(doc)) t.columns = t.columns.map(c => ({ ref: nextRef++, ...c }));
  const columnar = (columns, rows) => Object.fromEntries(['id', ...columns].map(n => [n, rows.map(r => r[n] ?? null)]));
  const port = {
    lots: [], options: null, doc, meta, refuse: null,
    async metadata() {
      const ids = Object.keys(doc);
      const cols = ids.flatMap((tableId, i) => doc[tableId].columns.map((c, j) => ({ ...c, parentId: i + 1, pos: j })));
      return {
        tables: { id: ids.map((_, i) => i + 1), tableId: ids, summarySourceTable: ids.map(() => 0) },
        columns: { id: cols.map(c => c.ref), parentId: cols.map(c => c.parentId), colId: cols.map(c => c.id), label: cols.map(c => c.label ?? c.id), type: cols.map(c => c.type),
          isFormula: cols.map(() => false), formula: cols.map(() => ''), widgetOptions: cols.map(c => c.widgetOptions ?? ''), visibleCol: cols.map(() => 0), parentPos: cols.map(c => c.pos) },
      };
    },
    async sectionTable() { return EVENTS_TABLE; },
    async fetchTable(id) {
      if (meta[id]) return owner ? columnar(Object.keys(meta[id][0] ?? {}).filter(k => k !== 'id'), meta[id]) : {};
      if (!doc[id]) throw new Error(`KeyError ${id}`);
      return columnar(doc[id].columns.map(c => c.id), doc[id].rows);
    },
    async apply(actions) {
      if (port.refuse) throw new Error(port.refuse);
      port.lots.push(actions);
      const made = new Map(); // les numéros négatifs d'un lot (une ressource neuve) et ceux que Grist leur donne
      return actions.map(action => applyOne(action, made));
    },
    onOptions(fn) { queueMicrotask(() => fn(port.options ?? {})); },
    async saveOptions(next) { port.options = next; },
    subscribe() {},
    watchOtherTable() {},
  };
  function applyOne([kind, tableId, a, b], made) {
    const t = doc[tableId] ?? { rows: meta[tableId] };
    switch (kind) {
      case 'AddColumn': { const ref = nextRef++; t.columns.push({ ref, id: a, ...b }); return { colId: a, colRef: ref }; }
      case 'ModifyColumn': Object.assign(t.columns.find(c => c.id === a), b); return null;
      case 'RemoveColumn': t.columns = t.columns.filter(c => c.id !== a); t.rows.forEach(r => delete r[a]); return null;
      case 'AddRecord': {
        const id = Math.max(0, ...t.rows.map(r => r.id)) + 1;
        if (a < 0) made.set(a, id);
        t.rows.push({ id, ...b, ...(b.resource < 0 ? { resource: made.get(b.resource) } : {}) });
        return id;
      }
      case 'UpdateRecord': Object.assign(t.rows.find(r => r.id === a), b); return null;
      case 'BulkRemoveRecord': meta[tableId] = t.rows.filter(r => !a.includes(r.id)); return null;
      default: throw new Error(`action inconnue ${kind}`);
    }
  }
  return port;
}

const choices = list => JSON.stringify({ choices: list });
const TABLES = {
  [AGENDAS_TABLE]: { columns: [{ id: 'Name', type: 'Text' }, { id: 'Settings', type: 'Text' }], rows: [{ id: 1, Name: 'PUI', Settings: '{}' }, { id: 2, Name: 'Libre', Settings: '{}' }] },
  [EVENTS_TABLE]: { columns: [{ id: 'Agenda', type: `Ref:${AGENDAS_TABLE}` }, { id: 'Title', type: 'Text' }, { id: 'Start', type: 'DateTime:UTC' }],
    rows: [{ id: 1, Agenda: 1, Title: 'Atelier', Start: Date.UTC(2026, 11, 10, 9) / 1000 }] },
  Equipes: { columns: [{ id: 'Email', type: 'Text' }, { id: 'Groupe', type: 'Choice', widgetOptions: choices(['Com', 'Etab A']) }],
    rows: [{ id: 1, Email: 'membre@x.fr', Groupe: 'Com' }, { id: 2, Email: 'autre@x.fr', Groupe: 'Etab B' }] },
};
const RULE = { resource: 1, aclFormula: '', permissionsText: '', rulePos: null, userAttributes: '', memo: '' };
const ACL = {
  _grist_ACLRules: [{ id: 1, ...RULE }, { id: 2, ...RULE, resource: 2, rulePos: 1, userAttributes: ATTRIBUTE }],
  _grist_ACLResources: [{ id: 1, tableId: '', colIds: '' }, { id: 2, tableId: '*', colIds: '*' }],
};
async function open({ tables = TABLES, acl = ACL, owner = true } = {}) {
  const port = fakeDoc({ tables, acl, owner });
  let last = null;
  const source = createSource(port, { wait: () => Promise.resolve(), language: () => 'fr', onChange: next => { last = next; } });
  await source.openAgenda(1);
  await source.start();
  return { port, source, agenda: id => port.doc[AGENDAS_TABLE].rows.find(r => r.id === id), state: () => last };
}

test('la source lit la fenêtre : les groupes de la table d\'appariement, aucune règle posée ; une personne non propriétaire lit les règles vides', async () => {
  const { source } = await open();
  const view = await source.adminsInfo();
  assert.deepEqual([view.readable, view.posed, view.agendaId, view.source.key, view.values], [true, false, 1, 'Equipe.Groupe', ['Com', 'Etab A', 'Etab B']]);
  const editor = await open({ owner: false });
  assert.equal((await editor.source.adminsInfo()).readable, false);
  await assert.rejects(editor.source.setAdminRules({ key: 'Equipe.Groupe', groups: ['Com'] }), /admins\.ownerOnly/);
  assert.equal(editor.port.lots.length, 0, 'rien n\'est écrit');
});

test('« Poser les règles » : la colonne Administrateurs, les groupes de l\'agenda ouvert et les trois règles, en un lot ; l\'état dit ensuite « administration » par la cellule', async () => {
  const { port, source, agenda, state } = await open();
  await assert.rejects(source.setAdminRules({ key: 'Equipe.Groupe', groups: [] }), /admins\.pickGroup/);
  await source.setAdminRules({ key: 'Equipe.Groupe', groups: ['Com'] });
  assert.equal(port.lots.length, 1, 'un seul lot (mesuré : Grist recharge la page après)');
  const [column, cell, ...rules] = port.lots[0];
  assert.deepEqual(column, ['AddColumn', AGENDAS_TABLE, 'Admins', { type: 'ChoiceList', label: 'Administrateurs', isFormula: false, widgetOptions: choices(['Com', 'Etab A', 'Etab B']) }]);
  assert.deepEqual(cell, ['UpdateRecord', AGENDAS_TABLE, 1, { Admins: ['L', 'Com'] }]);
  assert.deepEqual(rules.map(r => [r[1], r[3].colIds ?? r[3].aclFormula, r[3].permissionsText ?? null]), [
    ['_grist_ACLResources', 'Admins', null], ['_grist_ACLResources', 'Settings', null],
    ['_grist_ACLRules', 'user.Access != OWNER', '-U'], ['_grist_ACLRules', CONDITION, '-R'], ['_grist_ACLRules', CONDITION, '-U']]);
  assert.ok(rules.filter(r => r[1] === '_grist_ACLRules').every(r => r[3].memo === RULES_MEMO && r[3].rulePos > 1), 'marquées, après celles du document');
  assert.deepEqual(agenda(1).Admins, ['L', 'Com']);
  assert.equal(state().agenda.admins, 'listed');
});

test('les règles posées : cocher un groupe écrit la cellule (et le choix qui manque), Annuler et Rétablir la rejouent ; « Poser » est refusé', async () => {
  const { port, source, agenda, state } = await open();
  await source.setAdminRules({ key: 'Equipe.Groupe', groups: ['Com'] });
  assert.deepEqual(port.meta._grist_ACLRules.filter(r => r.memo === RULES_MEMO).map(r => [r.id, r.resource]), [[3, 3], [4, 3], [5, 4]], 'les règles gardées par Grist');
  await assert.rejects(source.setAdminRules({ key: 'Equipe.Groupe', groups: ['Com'] }), /admins\.posed/);
  const made = await source.setAdmins(['Com', 'Nouveau']);
  assert.deepEqual(port.lots.at(-1), [['ModifyColumn', AGENDAS_TABLE, 'Admins', { widgetOptions: choices(['Com', 'Etab A', 'Etab B', 'Nouveau']) }],
    ['UpdateRecord', AGENDAS_TABLE, 1, { Admins: ['L', 'Com', 'Nouveau'] }]]);
  assert.deepEqual(made, { undo: ['UpdateRecord', AGENDAS_TABLE, 1, { Admins: ['L', 'Com'] }], redo: ['UpdateRecord', AGENDAS_TABLE, 1, { Admins: ['L', 'Com', 'Nouveau'] }] });
  await source.replay(made.undo, made.redo);
  assert.deepEqual(agenda(1).Admins, ['L', 'Com']);
  await source.replay(made.redo, made.undo);
  assert.deepEqual(agenda(1).Admins, ['L', 'Com', 'Nouveau']);
  await source.setAdmins([]);
  assert.equal(agenda(1).Admins, null, 'plus aucun groupe : les propriétaires seuls');
  assert.equal(state().agenda.admins, null);
});

test('« Retirer les règles » : les trois règles, leurs deux ressources et la colonne, en un lot ; rien à retirer avant qu\'elles soient posées', async () => {
  const { port, source } = await open();
  await assert.rejects(source.removeAdminRules(), /admins\.notPosed/);
  await source.setAdminRules({ key: 'Equipe.Groupe', groups: ['Com'] });
  await source.removeAdminRules();
  assert.deepEqual(port.lots.at(-1), [['BulkRemoveRecord', '_grist_ACLRules', [3, 4, 5]], ['BulkRemoveRecord', '_grist_ACLResources', [3, 4]], ['RemoveColumn', AGENDAS_TABLE, 'Admins']]);
  assert.deepEqual(port.meta._grist_ACLRules.map(r => r.id), [1, 2], 'les règles du document restent');
  assert.ok(!port.doc[AGENDAS_TABLE].columns.some(c => c.id === 'Admins'));
  await assert.rejects(source.setAdmins(['Com']), /admins\.notPosed/);
});

test('hors d\'un agenda, rien ne s\'écrit ; un refus de Grist (règles d\'accès) se dit avec sa raison', async () => {
  const port = fakeDoc({ tables: TABLES, acl: ACL });
  const source = createSource(port, { wait: () => Promise.resolve() });
  await source.start();
  await assert.rejects(source.setAdminRules({ key: 'Equipe.Groupe', groups: ['Com'] }), /admins\.noAgenda/);
  assert.equal(refusalReason(new Error('écriture refusée : admins.clash')), 'admins.clash');
  const { port: refused, source: opened } = await open();
  refused.refuse = 'Blocked by column update access rules';
  await assert.rejects(opened.setAdminRules({ key: 'Equipe.Groupe', groups: ['Com'] }), error => refusalReason(error) === 'refusal.rights');
});

test('la ligne du menu : grisée dans GFS, hors d\'un agenda, pour qui n\'est pas propriétaire ; sinon permise (la fenêtre lit les règles)', () => {
  const ready = { status: 'ready', scope: { id: 1 } };
  assert.equal(adminsMenuProblem({ hosted: true, state: ready, owner: true }), 'admins.gfs');
  assert.equal(adminsMenuProblem({ state: { status: 'ready', scope: null } }), 'admins.noAgenda');
  assert.equal(adminsMenuProblem({ state: { status: 'agenda', scope: { id: 1 } } }), 'admins.noAgenda');
  assert.equal(adminsMenuProblem({ state: ready, owner: false }), 'admins.ownerOnly');
  assert.equal(adminsMenuProblem({ state: ready, owner: null }), null);
  assert.equal(adminsMenuProblem({ state: ready, owner: true }), null);
});

test('les textes : français et anglais ensemble, vouvoiement, rien de technique ni la marque écrite en dur', () => {
  for (const [key, text] of Object.entries(ADMINS_TEXTS)) {
    assert.ok(text.fr && text.en, key);
    assert.equal(TEXTS[key], text, `${key} repris par app/texts.js`);
    assert.doesNotMatch(text.fr, /\b(tu|ton|ta|tes)\b|Admins\b|ACL|GFS|Grist Factory|userAttributes/, key);
  }
  assert.match(ADMINS_TEXTS['admins.gfs'].fr, /\{nom\.gfs\}/);
});
