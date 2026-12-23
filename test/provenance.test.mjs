// « Créé par » et « Mis à la corbeille par » (app/provenance/, demande d'Antoine du 04/12/2026, choix « Oui, partout ») : les colonnes, leur marque, le texte de la personne, ce que la
// source écrit dans un agenda (hors de GFS, les formules déclenchées ; dans GFS, la personne que GFS dit), Annuler et Rétablir, et ce que voit l'administration seule.
// Ce que Grist fait des formules se mesure dans le labo (test/grist/sonde-provenance.cjs, test/grist/essai-provenance.cjs) ; ici, un port d'essai qui n'en calcule aucune.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KINDS, PROVENANCE_KEY, WHO, deletedFormula, isProvenanceColumn, parseWho, provenanceColumnOf, provenanceColumnSpec, provenanceOf, shownColumnOf, stampedAction,
  whoText } from '../app/provenance/provenance.js';
import { PROVENANCE_TEXTS } from '../app/provenance/provenance-texts.js';
import { AGENDAS_TABLE, EVENTS_TABLE, newAgendaActions } from '../app/grist/agenda-files.js';
import { attributeColumns, fieldColumns } from '../app/side/attributes.js';
import { canBeAttribute } from '../app/setup/setup-model.js';
import { createSource } from '../app/grist/source.js';
import { detailsOf } from '../app/grist/shell-adapter.js';
import { trashInfo } from '../app/trash/trash-host.js';
import { TEXTS } from '../app/texts.js';

const marked = kind => ({ [PROVENANCE_KEY]: kind });
const col = (id, type, more = {}) => ({ id, label: id, type, isFormula: false, trigger: false, options: {}, ...more });

test('le texte de la personne : « Nom <adresse> » ou l\'adresse seule ; une adresse invalide ne s\'écrit pas ; la cellule se relit en nom et adresse', () => {
  assert.equal(whoText({ email: 'ana@ex.fr' }), 'ana@ex.fr', 'GFS ne donne aujourd\'hui que l\'adresse');
  assert.equal(whoText({ email: ' ana@ex.fr ', nom: 'Ana Martin' }), 'Ana Martin <ana@ex.fr>');
  assert.equal(whoText({ email: 'ana@ex.fr', nom: 'ana@ex.fr' }), 'ana@ex.fr');
  assert.equal(whoText({ email: 'ana@ex.fr', nom: '<b>Ana</b>' }), 'bAna/b <ana@ex.fr>', 'les chevrons ne cassent jamais le format');
  for (const bad of [null, {}, { email: 'pas une adresse' }, { email: 3 }]) assert.equal(whoText(bad), null);
  assert.deepEqual(parseWho('You <labo@example.test>'), { name: 'You', email: 'labo@example.test' }, 'le format de la formule, mesuré dans Grist 1.7.19');
  assert.deepEqual(parseWho('ana@ex.fr'), { name: 'ana@ex.fr', email: 'ana@ex.fr' });
  assert.deepEqual(parseWho('Quelqu\'un'), { name: 'Quelqu\'un', email: null });
  for (const empty of ['', '  ', null, undefined, 4]) assert.equal(parseWho(empty), null);
});

test('les colonnes à créer : Texte, marquées, libellées dans la langue ; hors de GFS une formule déclenchée (création seule ; corbeille : la date, gardée tant qu\'elle reste) ; dans GFS aucune', () => {
  const created = provenanceColumnSpec('created', { trigger: true, lang: 'fr' });
  assert.deepEqual(created, { id: 'CreatedBy', type: 'Text', label: 'Créé par', isFormula: false, widgetOptions: JSON.stringify(marked('created')), formula: WHO, recalcWhen: 0 });
  const deleted = provenanceColumnSpec('deleted', { trigger: true, lang: 'en', trashColId: 'DeletedAt' });
  assert.deepEqual([deleted.id, deleted.label, deleted.recalcWhen], ['DeletedBy', 'DeletedBy', 2]);
  assert.equal(deleted.formula, `(value or (${WHO})) if $DeletedAt else ""`);
  assert.equal(deletedFormula('DeletedAt2'), `(value or (${WHO})) if $DeletedAt2 else ""`, 'la colonne de la corbeille, même renommée par Grist');
  const plain = provenanceColumnSpec('deleted', { trigger: false, lang: 'fr', trashColId: 'DeletedAt' });
  assert.deepEqual([plain.label, 'formula' in plain, 'recalcWhen' in plain], ['Mis à la corbeille par', false, false], 'dans GFS, une app ne pose pas de formule');
  assert.equal(provenanceColumnSpec('created', { taken: ['createdby', 'CreatedBy2'] }).id, 'CreatedBy3', 'un identifiant pris donne le suivant');
  assert.deepEqual(KINDS, { created: 'CreatedBy', deleted: 'DeletedBy', reviewed: 'ReviewedBy' });
});

test('une colonne de provenance se reconnaît à sa marque (sinon, dans la table, à son identifiant) ; jamais une rubrique, un champ de la fiche ni un candidat de « Colonnes et attributs »', () => {
  const by = col('Auteur', 'Text', { options: marked('created') });
  const trashed = col('DeletedBy', 'Text', { options: marked('deleted') });
  assert.equal(isProvenanceColumn(by), true);
  assert.equal(isProvenanceColumn(col('Auteur', 'Text')), false);
  assert.equal(isProvenanceColumn(col('X', 'Text', { options: { [PROVENANCE_KEY]: 'autre' } })), false);
  assert.equal(provenanceColumnOf([col('Title', 'Text'), by], 'created'), by);
  assert.equal(provenanceColumnOf([col('CreatedBy', 'Text')], 'created').id, 'CreatedBy', 'une marque perdue ne fait jamais naître une deuxième colonne');
  assert.equal(provenanceColumnOf([col('Title', 'Text')], 'deleted'), null);
  assert.equal(canBeAttribute(by), false);
  assert.equal(canBeAttribute(trashed), false);
  assert.equal(canBeAttribute(col('Lieu', 'Text')), true);
  assert.deepEqual(fieldColumns([col('Lieu', 'Text'), by], {}, ['Lieu', 'Auteur']).map(c => c.id), ['Lieu']);
  assert.deepEqual(attributeColumns([col('Etat', 'Choice'), col('Qui', 'Choice', { options: marked('created') })], {}, undefined).map(c => c.id), ['Etat']);
});

test('« Créer » dans GFS : la personne que GFS dit dans « Créé par », ligne seule ou lot ; une colonne remplie par Grist (formule) ou une formule : rien', () => {
  const plain = col('CreatedBy', 'Text');
  assert.deepEqual(stampedAction(['AddRecord', 'T', null, { Title: 'A' }], plain, 'ana@ex.fr'), ['AddRecord', 'T', null, { Title: 'A', CreatedBy: 'ana@ex.fr' }]);
  assert.deepEqual(stampedAction(['BulkAddRecord', 'T', [null, null], { Title: ['A', 'B'] }], plain, 'ana@ex.fr'), ['BulkAddRecord', 'T', [null, null], { Title: ['A', 'B'], CreatedBy: ['ana@ex.fr', 'ana@ex.fr'] }]);
  const action = ['AddRecord', 'T', null, { Title: 'A' }];
  assert.equal(stampedAction(action, col('CreatedBy', 'Text', { trigger: true }), 'ana@ex.fr'), action, 'hors de GFS, Grist la remplit');
  assert.equal(stampedAction(action, col('CreatedBy', 'Text', { isFormula: true }), 'ana@ex.fr'), action);
  assert.equal(stampedAction(action, plain, null), action, 'GFS ne dit pas qui écrit : rien');
  assert.equal(stampedAction(action, null, 'ana@ex.fr'), action);
});

test('« Créer l\'agenda » : Calendrier_Events naît avec « Créé par » (formule hors de GFS, Texte seul dans GFS) ; sans demande, la table reste telle qu\'avant', () => {
  const born = options => newAgendaActions({}, { name: 'A', lang: 'fr', ...options }).actions.find(a => a[0] === 'AddTable' && a[1] === EVENTS_TABLE)[2].at(-1);
  assert.deepEqual(born({ provenance: { trigger: true } }), provenanceColumnSpec('created', { trigger: true, lang: 'fr' }));
  assert.equal('formula' in born({ provenance: { trigger: false } }), false);
  assert.equal(born({}).id, 'Description');
});

// Un document de Grist en mémoire, assez pour la source : tables, colonnes (options et formules gardées telles qu'envoyées), lignes. Aucune formule n'y est calculée.
function fakeDoc(initial = {}) {
  const doc = structuredClone(initial);
  let nextRef = 100;
  for (const t of Object.values(doc)) t.columns = t.columns.map(c => ({ ref: nextRef++, ...c }));
  const port = {
    applied: [], lots: [], options: null, doc, refuse: null,
    async metadata() {
      const ids = Object.keys(doc);
      const cols = ids.flatMap((tableId, i) => doc[tableId].columns.map((c, j) => ({ ...c, parentId: i + 1, pos: j })));
      return {
        tables: { id: ids.map((_, i) => i + 1), tableId: ids, summarySourceTable: ids.map(() => 0) },
        columns: { id: cols.map(c => c.ref), parentId: cols.map(c => c.parentId), colId: cols.map(c => c.id), label: cols.map(c => c.label ?? c.id), type: cols.map(c => c.type),
          isFormula: cols.map(() => false), formula: cols.map(c => c.formula ?? ''), widgetOptions: cols.map(c => c.widgetOptions ?? ''), visibleCol: cols.map(() => 0), parentPos: cols.map(c => c.pos) },
      };
    },
    async sectionTable() { return Object.keys(doc)[0] ?? null; },
    async fetchTable(id) {
      if (!doc[id]) throw new Error(`KeyError ${id}`);
      const names = ['id', ...doc[id].columns.map(c => c.id)];
      return Object.fromEntries(names.map(n => [n, doc[id].rows.map(r => r[n] ?? null)]));
    },
    async apply(actions) {
      if (port.refuse && actions.some(a => a[0] === port.refuse)) throw new Error(`refusé : ${port.refuse}`);
      port.applied.push(...actions);
      port.lots.push(actions);
      return actions.map(action => applyOne(doc, action, () => nextRef++));
    },
    onOptions(fn) { queueMicrotask(() => fn(port.options ?? {})); },
    async saveOptions(next) { port.options = next; },
    subscribe() {},
    watchOtherTable() {},
  };
  return port;
}
function applyOne(doc, [kind, tableId, a, b], newRef) {
  const t = doc[tableId];
  const nextId = () => Math.max(0, ...t.rows.map(r => r.id)) + 1;
  switch (kind) {
    case 'AddTable': doc[tableId] = { columns: a.map(c => ({ ref: newRef(), ...c })), rows: [] }; return { table_id: tableId };
    case 'RemoveTable': delete doc[tableId]; return null;
    case 'AddColumn': { const ref = newRef(); t.columns.push({ ref, id: a, ...b }); return { colId: a, colRef: ref }; }
    case 'RemoveColumn': t.columns = t.columns.filter(c => c.id !== a); t.rows.forEach(r => delete r[a]); return null;
    case 'AddRecord': { const id = a ?? nextId(); t.rows.push({ id, ...b }); return id; }
    case 'BulkAddRecord': return a.map((given, i) => { const id = given ?? nextId(); t.rows.push({ id, ...Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v[i]])) }); return id; });
    case 'UpdateRecord': Object.assign(t.rows.find(r => r.id === a), b); return null;
    case 'RemoveRecord': t.rows = t.rows.filter(r => r.id !== a); return null;
    case 'BulkRemoveRecord': t.rows = t.rows.filter(r => !a.includes(r.id)); return null;
    default: return null;
  }
}

const AGENDAS = { columns: [{ id: 'Name', type: 'Text' }, { id: 'Kind', type: 'Text' }], rows: [{ id: 1, Name: 'Équipe', Kind: 'agenda' }] };
const EVENT_COLUMNS = [{ id: 'Agenda', type: `Ref:${AGENDAS_TABLE}` }, { id: 'Title', type: 'Text' }, { id: 'Start', type: 'DateTime:UTC' }, { id: 'End', type: 'DateTime:UTC' }];
const ROWS = [{ id: 1, Agenda: 1, Title: 'Point', Start: Date.UTC(2026, 11, 4, 9) / 1000 }, { id: 2, Agenda: 1, Title: 'Revue', Start: Date.UTC(2026, 11, 7, 9) / 1000 }];
// Un agenda d'avant la 0.67.0 : Calendrier_Events sans « Créé par » ; `more` : des colonnes de plus (la corbeille…).
const oldAgenda = (more = []) => ({ [AGENDAS_TABLE]: AGENDAS, [EVENTS_TABLE]: { columns: [...EVENT_COLUMNS, ...more], rows: structuredClone(ROWS) } });
const OUTSIDE = { me: () => null, known: () => false, learn: () => {}, hosted: () => false, who: () => null };
const IN_GFS = { me: () => 'ana@ex.fr', known: () => true, learn: () => {}, hosted: () => true, who: () => 'Ana Martin <ana@ex.fr>' };
async function openAgenda(initial, identity) {
  const port = fakeDoc(initial);
  const source = createSource(port, { wait: () => Promise.resolve(), identity, language: () => 'fr' });
  await source.openAgenda(1);
  await source.start();
  return { port, source };
}
const DEMAND = { titre: 'Comité', debut: '2026-12-08T10:00', fin: '2026-12-08T11:00' };

test('« Créer » dans un agenda d\'avant : « Créé par » naît dans le même lot que la ligne ; Annuler retire la ligne et la colonne restée sans valeur ; Rétablir recrée les deux', async () => {
  const { port, source } = await openAgenda(oldAgenda(), OUTSIDE);
  const made = await source.create(DEMAND);
  const [add, record] = port.lots.at(-1);
  assert.deepEqual(add, ['AddColumn', EVENTS_TABLE, 'CreatedBy', { type: 'Text', label: 'Créé par', isFormula: false, widgetOptions: JSON.stringify(marked('created')), formula: WHO, recalcWhen: 0 }]);
  assert.equal(record[0], 'AddRecord');
  assert.equal('CreatedBy' in record[3], false, 'hors de GFS, Grist la remplit (formule déclenchée)');
  assert.equal(made.createdColumn, 'Créé par', 'l\'avis le dit');
  assert.equal(typeof made.steps?.undo, 'function', 'un geste qui se défait lui-même');
  await made.steps.undo();
  assert.deepEqual(port.lots.at(-1), [['RemoveRecord', EVENTS_TABLE, made.id], ['RemoveColumn', EVENTS_TABLE, 'CreatedBy']]);
  assert.ok(!port.doc[EVENTS_TABLE].columns.some(c => c.id === 'CreatedBy'));
  await made.steps.redo();
  assert.deepEqual(port.lots.at(-1).map(a => a[0]), ['AddColumn', 'AddRecord']);
  assert.equal(port.lots.at(-1)[1][2], made.id, 'la même ligne revient');
  const second = await source.create({ ...DEMAND, titre: 'Suite' });
  assert.deepEqual(port.lots.at(-1).map(a => a[0]), ['AddRecord'], 'la colonne est là : la ligne seule');
  assert.equal(second.steps, undefined);
});

test('Annuler la création qui a fait naître « Créé par » : une autre ligne a une valeur entre-temps, la colonne reste', async () => {
  const { port, source } = await openAgenda(oldAgenda(), IN_GFS);
  const made = await source.create(DEMAND);
  assert.equal(port.lots.at(-1)[1][3].CreatedBy, 'Ana Martin <ana@ex.fr>', 'dans GFS, Calendar+ écrit la personne que GFS dit');
  assert.equal('formula' in port.lots.at(-1)[0][3], false, 'dans GFS, aucune formule');
  await source.create({ ...DEMAND, titre: 'Suite' });
  assert.equal(port.lots.at(-1)[0][3].CreatedBy, 'Ana Martin <ana@ex.fr>');
  await made.steps.undo();
  assert.deepEqual(port.lots.at(-1), [['RemoveRecord', EVENTS_TABLE, made.id]]);
  assert.ok(port.doc[EVENTS_TABLE].columns.some(c => c.id === 'CreatedBy'));
});

test('Grist refuse la colonne (règles d\'accès) : l\'événement se crée sans elle, et la visite ne la redemande plus', async () => {
  const { port, source } = await openAgenda(oldAgenda(), OUTSIDE);
  port.refuse = 'AddColumn';
  const made = await source.create(DEMAND);
  assert.deepEqual(port.lots.at(-1).map(a => a[0]), ['AddRecord']);
  assert.equal(typeof made.undo[0], 'string', 'le geste ordinaire');
  port.refuse = null;
  await source.create({ ...DEMAND, titre: 'Suite' });
  assert.deepEqual(port.lots.at(-1).map(a => a[0]), ['AddRecord']);
});

test('hors agenda (la table de la vue) : aucune colonne de provenance, la création reste la ligne seule', async () => {
  const port = fakeDoc({ Taches: { columns: [{ id: 'Nom', type: 'Text' }, { id: 'Echeance', type: 'Date' }], rows: [] } });
  port.options = { cal_table: 'Taches', cal_mapping: { title: 'Nom', start: 'Echeance' } };
  const source = createSource(port, { wait: () => Promise.resolve(), identity: IN_GFS });
  await source.start();
  await source.create({ titre: 'Rendre le rapport', debut: '2026-12-08' });
  assert.deepEqual(port.lots.at(-1), [['AddRecord', 'Taches', null, { Nom: 'Rendre le rapport', Echeance: Date.UTC(2026, 11, 8) / 1000 }]]);
});

test('la première mise à la corbeille d\'un agenda : « Supprimé le » et « Mis à la corbeille par » dans le même lot ; Annuler retire les deux ; Rétablir les recrée', async () => {
  const { port, source } = await openAgenda(oldAgenda(), OUTSIDE);
  const now = Date.UTC(2026, 11, 4, 10);
  const made = await source.trash(1, { language: 'fr', zone: 'UTC', now });
  const lot = port.lots.at(-1);
  assert.deepEqual(lot.map(a => [a[0], a[2]]), [['AddColumn', 'DeletedAt'], ['AddColumn', 'DeletedBy'], ['UpdateRecord', 1]]);
  assert.deepEqual(lot[1][3], { type: 'Text', label: 'Mis à la corbeille par', isFormula: false, widgetOptions: JSON.stringify(marked('deleted')), formula: deletedFormula('DeletedAt'), recalcWhen: 2 });
  assert.deepEqual(lot[2][3], { DeletedAt: now / 1000 }, 'hors de GFS, Grist remplit la personne');
  assert.deepEqual([made.createdColumn, made.createdBy], ['Supprimé le', 'Mis à la corbeille par'], 'l\'avis dit les deux colonnes');
  await made.undo();
  assert.deepEqual(port.lots.at(-1), [['RemoveColumn', EVENTS_TABLE, 'DeletedBy'], ['RemoveColumn', EVENTS_TABLE, 'DeletedAt']], 'la formule part avant la colonne qu\'elle lit');
  await made.redo();
  assert.deepEqual(port.lots.at(-1).map(a => a[0]), ['AddColumn', 'AddColumn', 'UpdateRecord']);
});

test('la corbeille d\'un agenda d\'avant : « Mis à la corbeille par » naît avec la date ; Annuler vide la date et retire la colonne ; dans GFS, la personne est écrite', async () => {
  const { port, source } = await openAgenda(oldAgenda([{ id: 'DeletedAt', type: 'DateTime:UTC' }]), IN_GFS);
  const made = await source.trash(2, { now: Date.UTC(2026, 11, 4, 10) });
  assert.deepEqual(port.lots.at(-1).map(a => a[0]), ['AddColumn', 'UpdateRecord']);
  assert.equal('formula' in port.lots.at(-1)[0][3], false);
  assert.deepEqual(port.lots.at(-1)[1][3], { DeletedAt: Date.UTC(2026, 11, 4, 10) / 1000, DeletedBy: 'Ana Martin <ana@ex.fr>' });
  assert.equal(made.createdColumn, 'Mis à la corbeille par');
  await made.undo();
  assert.deepEqual(port.lots.at(-1), [['UpdateRecord', EVENTS_TABLE, 2, { DeletedAt: null }], ['RemoveColumn', EVENTS_TABLE, 'DeletedBy']]);
  assert.equal(port.doc[EVENTS_TABLE].rows.find(r => r.id === 2).DeletedAt, null, 'l\'événement revient');
});

test('les deux colonnes sont là, dans GFS : la corbeille écrit la date et la personne ; Restaurer vide les deux ; Annuler la restauration remet la personne d\'avant', async () => {
  const deleted = { id: 'DeletedBy', type: 'Text', widgetOptions: JSON.stringify(marked('deleted')) };
  const { port, source } = await openAgenda(oldAgenda([{ id: 'DeletedAt', type: 'DateTime:UTC' }, deleted]), IN_GFS);
  const made = await source.trash(1, { now: Date.UTC(2026, 11, 4, 10) });
  assert.deepEqual(port.lots.at(-1), [['UpdateRecord', EVENTS_TABLE, 1, { DeletedAt: Date.UTC(2026, 11, 4, 10) / 1000, DeletedBy: 'Ana Martin <ana@ex.fr>' }]]);
  await made.undo();
  assert.deepEqual(port.lots.at(-1), [['UpdateRecord', EVENTS_TABLE, 1, { DeletedAt: null, DeletedBy: null }]], 'Annuler remet la cellule d\'avant, vide');
  await made.redo();
  port.doc[EVENTS_TABLE].rows[0].DeletedBy = 'Léo <leo@ex.fr>'; // une autre personne l'y a mis
  await source.start();
  const back = await source.restore(1);
  assert.deepEqual(port.lots.at(-1), [['UpdateRecord', EVENTS_TABLE, 1, { DeletedAt: null, DeletedBy: '' }]]);
  await back.undo();
  assert.equal(port.lots.at(-1)[0][3].DeletedBy, 'Léo <leo@ex.fr>', 'pas la personne qui annule');
});

test('hors de GFS, la colonne de Grist (formule déclenchée) : la corbeille n\'écrit que la date, Restaurer vide aussi la personne (Annuler la remet)', async () => {
  const deleted = { id: 'DeletedBy', type: 'Text', widgetOptions: JSON.stringify(marked('deleted')), formula: deletedFormula('DeletedAt') };
  const { port, source } = await openAgenda(oldAgenda([{ id: 'DeletedAt', type: 'DateTime:UTC' }, deleted]), OUTSIDE);
  await source.trash(1, { now: Date.UTC(2026, 11, 4, 10) });
  assert.deepEqual(port.lots.at(-1), [['UpdateRecord', EVENTS_TABLE, 1, { DeletedAt: Date.UTC(2026, 11, 4, 10) / 1000 }]]);
  port.doc[EVENTS_TABLE].rows[0].DeletedBy = 'You <labo@example.test>'; // ce que Grist écrit (mesuré)
  await source.start();
  await source.restore(1);
  assert.deepEqual(port.lots.at(-1), [['UpdateRecord', EVENTS_TABLE, 1, { DeletedAt: null, DeletedBy: '' }]]);
});

test('ce que voit la personne : « Créé par » dans la fiche et « Mis à la corbeille par » dans la corbeille, pour l\'administration de l\'agenda (ou un rôle inconnu) seulement', () => {
  const columns = [col('Title', 'Text'), col('CreatedBy', 'Text', { options: marked('created') }), col('DeletedAt', 'DateTime:UTC'), col('DeletedBy', 'Text', { options: marked('deleted') })];
  const row = { id: 4, Title: 'Salon', CreatedBy: 'Ana Martin <ana@ex.fr>', DeletedAt: 50, DeletedBy: 'leo@ex.fr' };
  const state = rights => ({ status: 'ready', tableId: EVENTS_TABLE, scope: { id: 1 }, agenda: { id: 1, name: 'PUI' }, rights, model: { tables: { [EVENTS_TABLE]: { columns } } }, mapping: { title: 'Title' },
    rows: [row], attributes: [], fields: [], attributeLabels: new Map(), trash: { column: columns[2], problem: null, rows: [row], lines: [{ id: 4, titre: 'Salon' }] } });
  const admin = state({ role: 'admin', source: 'gfs' });
  assert.deepEqual(provenanceOf(admin, row, 'created'), { name: 'Ana Martin', email: 'ana@ex.fr' });
  assert.deepEqual(detailsOf(admin, 4, {}).createdBy, { name: 'Ana Martin', email: 'ana@ex.fr' });
  assert.deepEqual(trashInfo(admin).items[0].by, { name: 'leo@ex.fr', email: 'leo@ex.fr' });
  assert.equal(shownColumnOf(admin, 'deleted').id, 'DeletedBy');
  const unknown = state({ role: null, source: null });
  assert.deepEqual(detailsOf(unknown, 4, {}).createdBy, { name: 'Ana Martin', email: 'ana@ex.fr' }, 'rôle inconnu : rien n\'est masqué');
  for (const role of ['contributor', 'visitor']) {
    const other = state({ role, source: 'owner' });
    assert.equal(detailsOf(other, 4, {}).createdBy, undefined, role);
    assert.equal(trashInfo(other).items[0].by, null, role);
  }
  assert.equal(provenanceOf({ ...admin, scope: null }, row, 'created'), null, 'hors agenda : jamais');
  assert.equal(provenanceOf(admin, { ...row, CreatedBy: '' }, 'created'), null, 'une ligne d\'avant la colonne : rien');
});

test('les textes : français et anglais pour chaque clé, vouvoiement, et tous repris par app/texts.js', () => {
  for (const [key, value] of Object.entries(PROVENANCE_TEXTS)) {
    assert.ok(value.fr && value.en, key);
    assert.doesNotMatch(value.fr, /\b(tu|ton|ta|tes|t')\b/i, key);
    assert.equal(TEXTS[key], value, key);
  }
});

// Consigne 025 de GFS : GFS donne aussi le nom du compte Grist ; l'adresse reste dans la cellule (elle identifie), le nom est ce qui se lit.
test('dans GFS, le nom que `identity()` rend se lit à la place de l\'adresse, qui reste écrite ; sans nom, l\'adresse ; la raison déclarée nomme les deux', async () => {
  const { normalizeIdentity } = await import('../kit/js/context-message.js');
  const { parseWho } = await import('../app/provenance/provenance.js');
  const { readFile } = await import('node:fs/promises');
  const written = whoText(normalizeIdentity({ email: 'ana@ex.fr', nom: 'Ana Martin' }));
  assert.match(written, /ana@ex\.fr/, 'l\'adresse est dans le document');
  assert.deepEqual(parseWho(written), { name: 'Ana Martin', email: 'ana@ex.fr' });
  assert.deepEqual(parseWho(whoText(normalizeIdentity({ email: 'ana@ex.fr' }))), { name: 'ana@ex.fr', email: 'ana@ex.fr' });
  const { fr, en } = JSON.parse(await readFile(new URL('../docs/demandes-gfs/manifeste-calendrier.json', import.meta.url), 'utf8')).permissions.identite.pourquoi;
  assert.match(fr, /son adresse e-mail et son nom, pour/);
  assert.match(en, /their email address and name, to/);
});
