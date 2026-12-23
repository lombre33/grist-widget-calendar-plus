// La réception des demandes d'autres apps (consigne 028 de GFS) : la vraie source (`createSource`) et la vraie réception (`createDemande`) sur un petit document de Grist en mémoire. Ce
// que Grist envoie vraiment (le retour d'un lot, ses refus de droits, la relecture) se mesure dans un vrai Grist (test/grist/essai-demande.cjs) ; ici, ce que l'app en fait : les
// dates comme la bulle les écrit, l'agenda de chaque événement, un lot qui part d'un coup, un refus qui ne touche que l'événement refusé, la réponse complète que GFS attend.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSource } from '../app/grist/source.js';
import { createDemande, attachDemande } from '../app/demande/demande-host.js';
import { AGENDAS_TABLE, EVENTS_TABLE } from '../app/grist/agenda-files.js';
import { TEXTS } from '../app/texts.js';

const FR = (key, vars = {}) => String(TEXTS[key]?.fr ?? key).replace(/\{(\w+)\}/g, (_, name) => vars[name] ?? `{${name}}`);
const quick = { wait: () => Promise.resolve() };
const MODERATION = { moderation: { column: 'Category', proposed: 'Proposé', published: 'Publié', refused: 'Refusé' } };

// Le document de Grist en mémoire : un lot s'applique en bloc ou pas du tout (comme `applyUserActions`) ; un titre qui contient « [refuse] » est refusé par Grist (règle d'accès).
function fakeDoc(initial) {
  const doc = structuredClone(initial); // { [tableId]: { columns: [[id, type, widgetOptions?]], rows: [{ id, ... }] } }
  const port = {
    applied: [], options: { cal_table: 'Taches', cal_mapping: { title: 'Nom', start: 'Echeance' } }, doc, refuseAll: false,
    async metadata() {
      const ids = Object.keys(doc);
      const tables = { id: ids.map((_, i) => i + 1), tableId: ids, summarySourceTable: ids.map(() => 0) };
      const cols = ids.flatMap((tableId, i) => doc[tableId].columns.map(([colId, type, options], j) => ({ parentId: i + 1, colId, type, pos: j, options })));
      const columns = { id: cols.map((_, i) => 100 + i), parentId: cols.map(c => c.parentId), colId: cols.map(c => c.colId), label: cols.map(c => c.colId), type: cols.map(c => c.type),
        isFormula: cols.map(() => false), formula: cols.map(() => ''), widgetOptions: cols.map(c => (c.options ? JSON.stringify(c.options) : '')), visibleCol: cols.map(() => 0), parentPos: cols.map(c => c.pos) };
      return { tables, columns };
    },
    async sectionTable() { return 'Taches'; },
    async fetchTable(id) {
      if (!doc[id]) throw new Error(`KeyError ${id}`);
      const names = ['id', ...doc[id].columns.map(([c]) => c)];
      return Object.fromEntries(names.map(n => [n, doc[id].rows.map(r => r[n] ?? null)]));
    },
    async apply(actions) {
      port.applied.push(actions);
      if (port.refuseAll) throw new Error('Grist : access denied');
      const before = structuredClone(doc);
      try {
        return actions.map(([kind, tableId, rowId, values]) => {
          const t = doc[tableId];
          const nextId = () => Math.max(0, ...t.rows.map(r => r.id)) + 1;
          if (kind === 'AddTable') { doc[tableId] = { columns: rowId.map(c => [c.id, c.type]), rows: [] }; return { table_id: tableId }; }
          if (kind === 'AddRecord') {
            if (String(values.Title ?? '').includes('[refuse]')) throw new Error('Grist : access denied by a rule');
            const id = rowId ?? nextId(); t.rows.push({ id, ...values }); return id;
          }
          if (kind === 'UpdateRecord') { Object.assign(t.rows.find(r => r.id === rowId), values); return null; }
          if (kind === 'RemoveRecord') { t.rows = t.rows.filter(r => r.id !== rowId); return null; }
          throw new Error(`action inconnue ${kind}`);
        });
      } catch (error) {
        for (const key of Object.keys(doc)) delete doc[key];
        Object.assign(doc, before);
        throw error;
      }
    },
    onOptions(fn) { queueMicrotask(() => fn(port.options)); },
    async saveOptions(next) { port.options = next; },
    subscribe() {},
    watchOtherTable() {},
  };
  return port;
}

const TASKS = { Taches: { columns: [['Nom', 'Text'], ['Echeance', 'Date']], rows: [{ id: 1, Nom: 'Rendre le rapport', Echeance: Date.UTC(2026, 11, 4) / 1000 }] } };
const AGENDAS = { columns: [['Name', 'Text'], ['Kind', 'Text'], ['Settings', 'Text']], rows: [{ id: 1, Name: 'Équipe', Kind: 'agenda' }, { id: 2, Name: 'Congés', Kind: 'agenda' }, { id: 3, Name: 'Lecture', Kind: 'agenda' }] };
const EVENTS = {
  columns: [['Agenda', `Ref:${AGENDAS_TABLE}`], ['Title', 'Text'], ['Start', 'DateTime:Europe/Paris'], ['End', 'DateTime:Europe/Paris'], ['Category', 'Choice'], ['Place', 'Text'], ['Description', 'Text']],
  rows: [{ id: 1, Agenda: 2, Title: 'Vacances', Start: Date.UTC(2026, 11, 20) / 1000 }],
};
const withAgendas = (extra = {}) => ({ ...TASKS, [AGENDAS_TABLE]: structuredClone(AGENDAS), [EVENTS_TABLE]: structuredClone(EVENTS), ...extra });

// Les droits : `readOnly` liste les agendas où la personne ne fait que lire (GFS : droit « lecture »).
const rightsOf = (readOnly = []) => ({ async refresh() {}, forAgenda: id => ({ role: readOnly.includes(id) ? 'visitor' : 'contributor', source: 'gfs' }) });

async function setup(initial = withAgendas(), { readOnly = [], identity, start = true } = {}) {
  const port = fakeDoc(initial);
  const source = createSource(port, { ...quick, ...(identity ? { identity } : {}) });
  if (start) await source.start();
  const demande = createDemande({ source, rights: rightsOf(readOnly), t: FR, language: () => 'fr', zone: () => 'Europe/Paris', wait: () => Promise.resolve() });
  const ask = events => demande.handle({ de: { app: 'board' }, action: 'evenement.creer', valeurs: { evenements: events } });
  return { port, source, demande, ask };
}

const paris = (day, time = '00:00') => Date.parse(`${day}T${time}:00+01:00`) / 1000; // décembre : Paris est à UTC+1
const added = port => port.doc[EVENTS_TABLE].rows.filter(row => row.id > 1);

test('un événement avec heures, son lieu et sa note : créé dans l\'agenda nommé, aux heures de la personne, la réponse donne son numéro et son agenda', async () => {
  const { port, ask } = await setup();
  const reply = await ask([{ titre: 'Atelier', debut: '2026-12-28T10:00', fin: '2026-12-28T11:30', agenda: 'Équipe', lieu: 'Salle 3', note: 'Apporter les notes' }]);
  assert.deepEqual(reply, { crees: [{ index: 0, id: '2', agenda: 'Équipe' }], refuses: [] });
  assert.deepEqual(port.doc[EVENTS_TABLE].rows[1], { id: 2, Agenda: 1, Title: 'Atelier', Start: paris('2026-12-28', '10:00'), End: paris('2026-12-28', '11:30'), Place: 'Salle 3', Description: 'Apporter les notes' });
});

test('une journée entière : `fin` est le dernier jour compris, comme la pastille « Journée » de la bulle (début à 9 h, fin ce dernier jour à 9 h) ; un seul jour : pas de fin', async () => {
  const { port, ask } = await setup();
  const reply = await ask([{ titre: 'Séminaire', debut: '2026-12-28', fin: '2026-12-31', agenda: 'Équipe' }, { titre: 'Fermeture', debut: '2026-12-24', agenda: 'Équipe' }]);
  assert.deepEqual(reply.crees.map(c => c.index), [0, 1]);
  const [seminaire, fermeture] = added(port);
  assert.equal(seminaire.Start, paris('2026-12-28', '09:00'));
  assert.equal(seminaire.End, paris('2026-12-31', '09:00'), 'le 31 est compris : jamais le 1er janvier');
  assert.equal(fermeture.Start, paris('2026-12-24', '09:00'));
  assert.equal(fermeture.End ?? null, null, 'une journée seule : la colonne Fin reste vide');
});

test('avec heures et sans `fin` : la durée de la bulle (une heure, qui peut passer minuit) ; `fin` égale au début n\'est pas un intervalle : la même durée', async () => {
  const { port, ask } = await setup();
  await ask([{ titre: 'Appel', debut: '2026-12-28T10:00', agenda: 'Équipe' }, { titre: 'Veille', debut: '2026-12-28T23:30', agenda: 'Équipe' }, { titre: 'Repère', debut: '2026-12-29T08:00', fin: '2026-12-29T08:00', agenda: 'Équipe' }]);
  const [appel, veille, repere] = added(port);
  assert.deepEqual([appel.Start, appel.End], [paris('2026-12-28', '10:00'), paris('2026-12-28', '11:00')]);
  assert.deepEqual([veille.Start, veille.End], [paris('2026-12-28', '23:30'), paris('2026-12-29', '00:30')]);
  assert.deepEqual([repere.Start, repere.End], [paris('2026-12-29', '08:00'), paris('2026-12-29', '09:00')]);
});

test('sans agenda nommé : l\'agenda ouvert s\'il accepte l\'écriture, sinon le premier où la personne peut écrire ; la réponse dit lequel', async () => {
  const first = await setup(withAgendas(), { readOnly: [1] });
  assert.deepEqual((await first.ask([{ titre: 'A', debut: '2026-12-28' }])).crees, [{ index: 0, id: '2', agenda: 'Congés' }], 'l\'agenda 1 se lit seulement : le suivant');
  const open = await setup();
  await open.source.openAgenda(3);
  const reply = await open.ask([{ titre: 'B', debut: '2026-12-28' }]);
  assert.deepEqual(reply.crees, [{ index: 0, id: '2', agenda: 'Lecture' }], 'l\'agenda ouvert d\'abord');
  assert.equal(open.source.agenda().id, 3, 'et il reste ouvert');
});

test('un agenda inconnu : refusé GFS_INTROUVABLE avec son nom, rien n\'est créé ; la casse ne compte pas, les accents si', async () => {
  const { port, ask } = await setup();
  const reply = await ask([{ titre: 'A', debut: '2026-12-28', agenda: 'Comité' }, { titre: 'B', debut: '2026-12-28', agenda: 'équipe' }, { titre: 'C', debut: '2026-12-28', agenda: 'Equipe' }]);
  assert.deepEqual(reply.crees, [{ index: 1, id: '2', agenda: 'Équipe' }]);
  assert.deepEqual(reply.refuses.map(r => [r.index, r.code]), [[0, 'GFS_INTROUVABLE'], [2, 'GFS_INTROUVABLE']]);
  assert.match(reply.refuses[0].raison, /Comité/);
  assert.equal(port.doc[AGENDAS_TABLE].rows.length, 3, 'aucun agenda créé à sa place');
});

test('un agenda en lecture seule : refusé GFS_ACCES, les autres événements passent ; deux agendas du même nom : refusé, pas de choix au hasard', async () => {
  const doc = withAgendas();
  doc[AGENDAS_TABLE].rows.push({ id: 4, Name: 'Congés', Kind: 'agenda' });
  const { ask } = await setup(doc, { readOnly: [1] });
  const reply = await ask([{ titre: 'A', debut: '2026-12-28', agenda: 'Équipe' }, { titre: 'B', debut: '2026-12-28', agenda: 'Lecture' }, { titre: 'C', debut: '2026-12-28', agenda: 'Congés' }]);
  assert.deepEqual(reply.crees, [{ index: 1, id: '2', agenda: 'Lecture' }]);
  assert.deepEqual(reply.refuses.map(r => [r.index, r.code]), [[0, 'GFS_ACCES'], [2, 'GFS_REFUSE']]);
});

test('un seul lot pour tous les événements d\'un agenda ; une réponse par événement demandé, dans l\'ordre', async () => {
  const { port, ask } = await setup();
  const events = Array.from({ length: 25 }, (_, i) => ({ titre: `E${i}`, debut: '2026-12-28T10:00', agenda: i % 2 ? 'Équipe' : 'Lecture' }));
  const reply = await ask(events);
  assert.equal(reply.crees.length, 25);
  assert.deepEqual(reply.crees.map(c => c.index), events.map((_, i) => i));
  assert.deepEqual(reply.refuses, []);
  const batches = port.applied.filter(batch => batch.some(action => action[0] === 'AddRecord' && action[1] === EVENTS_TABLE));
  assert.equal(batches.length, 2, 'un lot par agenda, pas un par événement');
  assert.deepEqual(batches.map(batch => batch.length).sort(), [12, 13]);
  assert.ok(new Set(reply.crees.map(c => c.id)).size === 25, 'des numéros tous différents');
});

test('un événement que Grist refuse : le lot est rejeté en bloc, chaque événement est réessayé seul, seul le refusé reste dehors (GFS_ECHEC avec le mot de Grist)', async () => {
  const { port, ask } = await setup();
  const reply = await ask([{ titre: 'Bon 1', debut: '2026-12-28', agenda: 'Équipe' }, { titre: 'Mauvais [refuse]', debut: '2026-12-28', agenda: 'Équipe' }, { titre: 'Bon 2', debut: '2026-12-28', agenda: 'Équipe' }]);
  assert.deepEqual(reply.crees.map(c => c.index), [0, 2]);
  assert.equal(reply.refuses.length, 1);
  assert.equal(reply.refuses[0].index, 1);
  assert.match(reply.refuses[0].code, /^GFS_(ACCES|ECHEC)$/);
  assert.ok(reply.refuses[0].raison.length > 0 && reply.refuses[0].raison.length <= 300);
  assert.deepEqual(added(port).map(row => row.Title), ['Bon 1', 'Bon 2']);
});

test('Grist refuse tout : chaque événement est refusé, aucun n\'est oublié, aucune exception ne sort', async () => {
  const { port, ask } = await setup();
  port.refuseAll = true;
  const reply = await ask([{ titre: 'A', debut: '2026-12-28', agenda: 'Équipe' }, { titre: 'B', debut: '2026-12-28', agenda: 'Lecture' }]);
  assert.deepEqual(reply.crees, []);
  assert.deepEqual(reply.refuses.map(r => r.index), [0, 1]);
  assert.ok(reply.refuses.every(r => r.raison.length <= 300 && /^GFS_/.test(r.code)));
});

test('l\'agenda que la personne regardait revient, et aucun n\'est laissé ouvert quand elle n\'en regardait pas', async () => {
  const watching = await setup();
  await watching.source.openAgenda(2);
  await watching.ask([{ titre: 'A', debut: '2026-12-28', agenda: 'Équipe' }]);
  assert.equal(watching.source.agenda().id, 2);
  const alone = await setup();
  assert.equal(alone.source.agenda(), null);
  await alone.ask([{ titre: 'A', debut: '2026-12-28', agenda: 'Équipe' }]);
  assert.equal(alone.source.agenda(), null);
  assert.equal(alone.source.state.tableId, 'Taches', 'la table de la vue, comme avant');
});

test('les réglages de la vue ne sont jamais écrits', async () => {
  const { port, ask } = await setup();
  const before = structuredClone(port.options);
  await ask([{ titre: 'A', debut: '2026-12-28', agenda: 'Équipe' }]);
  assert.deepEqual(port.options, before);
});

test('un lieu ou une note sans colonne pour la porter : l\'événement est refusé GFS_REFUSE, jamais écrit sans (la réponse ne sait pas dire « créé sans son lieu »)', async () => {
  const doc = withAgendas();
  doc[EVENTS_TABLE].columns = doc[EVENTS_TABLE].columns.filter(([id]) => id !== 'Place' && id !== 'Description');
  const { port, ask } = await setup(doc);
  const reply = await ask([{ titre: 'A', debut: '2026-12-28', agenda: 'Équipe', lieu: 'Salle 3' }, { titre: 'B', debut: '2026-12-28', agenda: 'Équipe', note: 'x' }, { titre: 'C', debut: '2026-12-28', agenda: 'Équipe' }]);
  assert.deepEqual(reply.crees.map(c => c.index), [2]);
  assert.deepEqual(reply.refuses.map(r => [r.index, r.code]), [[0, 'GFS_REFUSE'], [1, 'GFS_REFUSE']]);
  assert.deepEqual(added(port).map(row => row.Title), ['C']);
  assert.ok(!port.doc[EVENTS_TABLE].columns.some(([id]) => id === 'Place'), 'aucune colonne créée');
});

test('un lieu choisi dans une liste : connu, il passe ; inconnu, il est refusé GFS_INTROUVABLE (jamais un choix inventé)', async () => {
  const doc = withAgendas();
  doc[EVENTS_TABLE].columns = doc[EVENTS_TABLE].columns.map(c => (c[0] === 'Place' ? ['Place', 'Choice', { choices: ['Salle 3', 'Amphi'] }] : c));
  const { port, ask } = await setup(doc);
  const reply = await ask([{ titre: 'A', debut: '2026-12-28', agenda: 'Équipe', lieu: 'amphi' }, { titre: 'B', debut: '2026-12-28', agenda: 'Équipe', lieu: 'Cave' }]);
  assert.deepEqual(reply.crees.map(c => c.index), [0]);
  assert.deepEqual(reply.refuses.map(r => [r.index, r.code]), [[1, 'GFS_INTROUVABLE']]);
  assert.equal(added(port)[0].Place, 'Amphi');
  assert.match(reply.refuses[0].raison, /Cave/);
});

test('un agenda modéré : l\'événement demandé naît « Proposé », comme une saisie de la personne', async () => {
  const doc = withAgendas();
  doc[AGENDAS_TABLE].rows[0].Settings = JSON.stringify(MODERATION);
  doc[EVENTS_TABLE].columns = doc[EVENTS_TABLE].columns.map(c => (c[0] === 'Category' ? ['Category', 'Choice', { choices: ['Proposé', 'Publié', 'Refusé'] }] : c));
  const { port, ask } = await setup(doc);
  const reply = await ask([{ titre: 'A', debut: '2026-12-28', agenda: 'Équipe' }, { titre: 'B', debut: '2026-12-28', agenda: 'Congés' }]);
  assert.equal(reply.crees.length, 2);
  const [a, b] = added(port);
  assert.equal(a.Category, 'Proposé');
  assert.equal(b.Category ?? null, null, 'un agenda sans modération : rien de plus');
});

test('« Créé par » : la colonne, quand elle existe, porte la personne que GFS dit ; elle n\'est jamais créée par une demande', async () => {
  const doc = withAgendas();
  const identity = { me: () => 'ada@ex.fr', known: () => true, learn: () => {}, hosted: () => true, who: () => 'Ada <ada@ex.fr>' };
  const without = await setup(structuredClone(doc), { identity });
  await without.ask([{ titre: 'A', debut: '2026-12-28', agenda: 'Équipe' }]);
  assert.ok(!without.port.doc[EVENTS_TABLE].columns.some(([id]) => id === 'CreatedBy'), 'aucune colonne créée sans geste de la personne');
  doc[EVENTS_TABLE].columns.push(['CreatedBy', 'Text']);
  const withColumn = await setup(doc, { identity });
  await withColumn.ask([{ titre: 'A', debut: '2026-12-28', agenda: 'Équipe' }]);
  assert.equal(added(withColumn.port)[0].CreatedBy, 'Ada <ada@ex.fr>');
});

test('une demande qui arrive avant la fin de la première lecture : l\'app l\'attend, puis lit le document à neuf', async () => {
  const { port, source, ask } = await setup(withAgendas(), { start: false });
  assert.equal(source.state.status, 'loading');
  const pending = ask([{ titre: 'A', debut: '2026-12-28', agenda: 'Équipe' }]);
  await source.start();
  const reply = await pending;
  assert.deepEqual(reply.crees, [{ index: 0, id: '2', agenda: 'Équipe' }]);
  assert.equal(added(port).length, 1);
});

test('un document sans aucun agenda : une demande sans agenda nommé crée l\'agenda « Agenda » (ses deux tables) et y écrit ; une demande qui nomme un agenda refuse tout, sans rien créer', async () => {
  const named = await setup({ ...TASKS });
  const refused = await named.ask([{ titre: 'A', debut: '2026-12-28', agenda: 'Équipe' }]);
  assert.deepEqual(refused.refuses.map(r => [r.index, r.code]), [[0, 'GFS_INTROUVABLE']]);
  assert.deepEqual(Object.keys(named.port.doc), ['Taches'], 'aucune table créée pour rien');
  const free = await setup({ ...TASKS });
  const reply = await free.ask([{ titre: 'A', debut: '2026-12-28T10:00' }, { titre: 'B', debut: '2026-12-29' }]);
  assert.deepEqual(reply.refuses, []);
  assert.equal(reply.crees.length, 2);
  assert.ok(reply.crees.every(c => c.agenda === TEXTS['agenda.defaultName'].fr));
  assert.deepEqual(free.port.doc[AGENDAS_TABLE].rows.map(r => r.Name), [TEXTS['agenda.defaultName'].fr], 'un seul agenda');
  assert.equal(free.port.doc[EVENTS_TABLE].rows.length, 2);
  assert.equal(free.source.agenda(), null, 'rien n\'est laissé ouvert');
});

test('des tables du même nom qui ne sont pas celles de Calendrier+ : toute la demande est refusée (GFS_REFUSE), rien n\'est écrit', async () => {
  const { port, ask } = await setup({ ...TASKS, [AGENDAS_TABLE]: { columns: [['Titre', 'Text']], rows: [] } });
  await assert.rejects(ask([{ titre: 'A', debut: '2026-12-28' }]), error => error.code === 'GFS_REFUSE' && error.message.length > 0);
  assert.equal(port.applied.length, 0);
});

test('une autre action que « evenement.creer » : toute la demande est refusée GFS_REFUSE ; un document que Grist ne laisse pas lire : GFS_ACCES, une lecture qui échoue : GFS_ECHEC', async () => {
  const { demande, port, ask } = await setup();
  await assert.rejects(demande.handle({ action: 'tache.creer', valeurs: { evenements: [] } }), error => error.code === 'GFS_REFUSE');
  port.metadata = async () => { throw new Error('access denied'); };
  await assert.rejects(ask([{ titre: 'A', debut: '2026-12-28', agenda: 'Équipe' }]), error => error.code === 'GFS_ACCES' && error.message.length > 0);
  port.metadata = async () => { throw new Error('boum'); };
  await assert.rejects(ask([{ titre: 'A', debut: '2026-12-28', agenda: 'Équipe' }]), error => error.code === 'GFS_ECHEC' && error.message.length > 0);
});

test('l\'inscription : `attachDemande` s\'inscrit auprès du kit dès le chargement et passe la demande à la réception ; un kit sans `onDemande` ne casse rien', async () => {
  const { source } = await setup();
  let registered = null;
  const GfsLink = { onDemande: fn => { registered = fn; } };
  const I18n = { t: FR, language: 'fr' };
  const demande = attachDemande({ GfsLink, source, rights: rightsOf(), I18n });
  assert.ok(demande && typeof registered === 'function');
  const reply = await registered({ de: { app: 'board' }, action: 'evenement.creer', valeurs: { evenements: [{ titre: 'A', debut: '2026-12-28', agenda: 'Équipe' }] } });
  assert.deepEqual(reply.crees.map(c => c.index), [0]);
  assert.equal(attachDemande({ GfsLink: {}, source, rights: rightsOf(), I18n }), null);
});
