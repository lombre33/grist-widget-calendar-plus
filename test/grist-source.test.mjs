// La source (app/grist/source.js) sur un port d'essai : sa logique seulement (états, choix de la table, réglages écrits au seul « Enregistrer », gestes écrits). Ce que Grist envoie
// vraiment se mesure dans le labo (test/grist/), jamais ici : le port d'essai rend des valeurs au format déjà mesuré (fetchTable en colonnes, dates en secondes).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSource, labelsOf, OPTION_MAPPING, OPTION_TABLE } from '../app/grist/source.js';

const utc = (y, m, d) => Date.UTC(y, m - 1, d) / 1000;
const META = {
  tables: { id: [1, 2], tableId: ['Evenements', 'Gens'], summarySourceTable: [0, 0] },
  columns: {
    id: [10, 11, 12, 13, 20], parentId: [1, 1, 1, 1, 2], colId: ['Titre', 'Debut', 'Fin', 'Qui', 'Nom'], label: ['Titre', 'Début', 'Fin', 'Qui', 'Nom'],
    type: ['Text', 'Date', 'Date', 'Ref:Gens', 'Text'], isFormula: [false, false, false, false, false], formula: ['', '', '', '', ''],
    widgetOptions: ['', '', '', '', ''], visibleCol: [0, 0, 0, 20, 0], parentPos: [1, 2, 3, 4, 1],
  },
};

function fakePort({ options = undefined, metaError = null } = {}) {
  const port = {
    applied: [], saved: [], optionsFn: null, subscribed: null, watching: false,
    data: {
      Evenements: { id: [1, 2], Titre: ['Atelier', 'Congé'], Debut: [utc(2026, 11, 3), null], Fin: [utc(2026, 11, 4), null], Qui: [1, 0] },
      Gens: { id: [1], Nom: ['Ada'] },
    },
    async metadata() { if (metaError) throw metaError; return META; },
    async sectionTable() { return 'Evenements'; },
    async fetchTable(id) { return port.data[id]; },
    async apply(actions) { port.applied.push(...actions); return [1]; },
    onOptions(fn) { port.optionsFn = fn; if (options !== undefined) queueMicrotask(() => fn(options)); },
    async saveOptions(next) { port.saved.push(next); },
    subscribe(fn) { port.subscribed = fn; },
    watchOtherTable(on) { port.watching = on; },
  };
  return port;
}

const start = async (port, onChange = () => {}) => {
  const source = createSource(port, { onChange, wait: () => Promise.resolve() });
  await source.start();
  return source;
};

test('sans réglage enregistré : « setup », la correspondance reconnue est proposée, rien n\'est écrit', async () => {
  const port = fakePort({ options: null });
  const source = await start(port);
  assert.equal(source.state.status, 'setup');
  assert.equal(source.state.tableId, 'Evenements');
  assert.deepEqual(source.propose('Evenements').mapping, { title: 'Titre', start: 'Debut', end: 'Fin', color: null, place: null, person: 'Qui', description: null });
  assert.deepEqual(port.saved, []);
  assert.deepEqual(port.applied, []);
});

test('« Enregistrer » écrit cal_table et cal_mapping, puis le calendrier lit ses lignes', async () => {
  const port = fakePort({ options: null });
  const states = [];
  const source = await start(port, s => states.push(s));
  const check = await source.save('Evenements', source.propose('Evenements').mapping);
  assert.equal(check.ok, true);
  assert.deepEqual(port.saved, [{ [OPTION_TABLE]: 'Evenements', [OPTION_MAPPING]: { title: 'Titre', start: 'Debut', end: 'Fin', color: null, place: null, person: 'Qui', description: null } }]);
  assert.equal(source.state.status, 'ready');
  assert.deepEqual(source.state.lines.map(l => [l.id, l.debut, l.fin, l.responsables]), [[1, '2026-11-03', '2026-11-04', ['Ada']], [2, null, null, []]]);
  assert.equal(states.at(-1).abilities.move, true);
});

test('un Lieu en Référence se lit par le texte de la ligne citée, comme la Personne', async () => {
  const port = fakePort({ options: { cal_table: 'Evenements', cal_mapping: { title: 'Titre', start: 'Debut', end: 'Fin', place: 'Qui' } } });
  const source = await start(port);
  assert.equal(source.state.status, 'ready');
  assert.deepEqual(source.state.lines.map(l => [l.id, l.lieu, l.responsables]), [[1, 'Ada', []], [2, '', []]]);
});

test('« Enregistrer » refuse une correspondance incomplète sans rien écrire', async () => {
  const port = fakePort({ options: null });
  const source = await start(port);
  const check = await source.save('Evenements', { title: 'Titre' });
  assert.equal(check.ok, false);
  assert.deepEqual(port.saved, []);
});

test('réglage enregistré : prêt tout de suite ; un glisser écrit Début et Fin, une saisie rapide Titre et Début', async () => {
  const port = fakePort({ options: { cal_table: 'Evenements', cal_mapping: { title: 'Titre', start: 'Debut', end: 'Fin' } } });
  const source = await start(port);
  assert.equal(source.state.status, 'ready');
  await source.move(1, { debut: '2026-11-10', fin: '2026-11-11' });
  await source.add({ debut: '2026-11-20', titre: 'Revue' });
  assert.deepEqual(port.applied, [['UpdateRecord', 'Evenements', 1, { Debut: utc(2026, 11, 10), Fin: utc(2026, 11, 11) }], ['AddRecord', 'Evenements', null, { Titre: 'Revue', Debut: utc(2026, 11, 20) }]]);
  assert.deepEqual(port.saved, [], 'un geste sur le calendrier n\'écrit jamais les réglages de la vue');
  await assert.rejects(source.move(99, { debut: '2026-11-10', fin: '2026-11-10' }), /introuvable/);
});

test('lot C : chaque geste rend de quoi se défaire et se refaire, et replay écrit l\'action gardée telle quelle', async () => {
  const port = withAnswer(fakePort({ options: { cal_table: 'Evenements', cal_mapping: { title: 'Titre', start: 'Debut', end: 'Fin' } } }), [41]);
  const source = await start(port);
  const moved = await source.move(1, { debut: '2026-11-10', fin: '2026-11-11' });
  assert.deepEqual(moved.undo, ['UpdateRecord', 'Evenements', 1, { Debut: utc(2026, 11, 3), Fin: utc(2026, 11, 4) }]);
  assert.deepEqual(moved.redo, ['UpdateRecord', 'Evenements', 1, { Debut: utc(2026, 11, 10), Fin: utc(2026, 11, 11) }]);
  const made = await source.create({ titre: 'Point DSI', debut: '2026-11-25', fin: '2026-11-25' });
  assert.deepEqual(made, { id: 41, undo: ['RemoveRecord', 'Evenements', 41], redo: ['AddRecord', 'Evenements', 41, { Titre: 'Point DSI', Debut: utc(2026, 11, 25) }] });
  const quick = await source.add({ debut: '2026-11-20', titre: 'Revue' });
  assert.deepEqual(quick.undo, ['RemoveRecord', 'Evenements', 41]);
  // Grist après les gestes : la ligne 1 déplacée, la ligne 41 créée (le port d'essai n'applique rien de lui-même).
  port.data.Evenements = { id: [1, 2, 41], Titre: ['Atelier', 'Congé', 'Point DSI'], Debut: [utc(2026, 11, 10), null, utc(2026, 11, 25)], Fin: [utc(2026, 11, 11), null, null], Qui: [1, 0, 0] };
  port.applied.length = 0;
  await source.replay(made.undo, made.redo);
  await source.replay(moved.undo, moved.redo);
  assert.deepEqual(port.applied, [made.undo, moved.undo]);
  assert.deepEqual(port.saved, []);
});

test('lot C : Annuler et Rétablir ne touchent jamais une ligne changée depuis dans Grist (relue juste avant) ; rien ne s\'écrit, la raison est « ligne changée »', async () => {
  const port = withAnswer(fakePort({ options: { cal_table: 'Evenements', cal_mapping: { title: 'Titre', start: 'Debut', end: 'Fin' } } }), [41]);
  const source = await start(port);
  const moved = await source.move(1, { debut: '2026-11-10', fin: '2026-11-11' });
  const made = await source.create({ titre: 'Point DSI', debut: '2026-11-25', fin: '2026-11-25' });
  port.applied.length = 0;
  // Quelqu'un a changé le Début de la ligne déplacée, et rempli « Qui » sur la ligne créée.
  port.data.Evenements = { id: [1, 2, 41], Titre: ['Atelier', 'Congé', 'Point DSI'], Debut: [utc(2026, 11, 12), null, utc(2026, 11, 25)], Fin: [utc(2026, 11, 11), null, null], Qui: [1, 0, 1] };
  await assert.rejects(source.replay(moved.undo, moved.redo), /ligne changée/);
  await assert.rejects(source.replay(made.undo, made.redo), /ligne changée/);
  // La ligne créée a été supprimée dans Grist : rien à retirer.
  port.data.Evenements = { id: [1, 2], Titre: ['Atelier', 'Congé'], Debut: [utc(2026, 11, 10), null], Fin: [utc(2026, 11, 11), null], Qui: [1, 0] };
  await assert.rejects(source.replay(made.undo, made.redo), /ligne changée/);
  assert.deepEqual(port.applied, [], 'rien n\'est écrit');
  // Rétablir une création rajoute la ligne : Grist refuse lui-même un identifiant déjà pris.
  await source.replay(made.redo, made.undo);
  assert.deepEqual(port.applied, [made.redo]);
});

test('lot C : sans identifiant rendu par Grist, la création n\'a rien à défaire (jamais un retrait au hasard)', async () => {
  const port = withAnswer(fakePort({ options: { cal_table: 'Evenements', cal_mapping: { title: 'Titre', start: 'Debut' } } }), [null]);
  const source = await start(port);
  assert.deepEqual(await source.create({ titre: 'A', debut: '2026-11-25' }), { id: null });
});

test('une colonne enregistrée qui a disparu : retour à « setup », jamais une écriture dans une colonne absente', async () => {
  const port = fakePort({ options: { cal_table: 'Evenements', cal_mapping: { title: 'Titre', start: 'Supprimee' } } });
  const source = await start(port);
  assert.equal(source.state.status, 'setup');
});

test('une table enregistrée qui n\'existe plus : la table de la vue est reprise', async () => {
  const port = fakePort({ options: { cal_table: 'Disparue', cal_mapping: { title: 'Titre', start: 'Debut' } } });
  const source = await start(port);
  assert.equal(source.state.tableId, 'Evenements');
  assert.equal(source.state.status, 'setup');
});

test('une autre table que celle de la vue : relue à intervalle (elle ne prévient pas)', async () => {
  const port = fakePort({ options: { cal_table: 'Gens', cal_mapping: { title: 'Nom', start: null } } });
  await start(port);
  assert.equal(port.watching, true);
});

test('pas d\'accès complet : « access » ; autre erreur : « error »', async () => {
  assert.equal((await start(fakePort({ options: null, metaError: new Error('Access not granted') }))).state.status, 'access');
  assert.equal((await start(fakePort({ options: null, metaError: new Error('boom') }))).state.status, 'error');
});

test('sans réponse d\'options de Grist : la source démarre quand même', async () => {
  const source = await start(fakePort());
  assert.equal(source.state.status, 'setup');
});

test('labelsOf : le nom affiché, ou « Sans nom (ligne 2) » quand il est vide (recette du 04/12)', () => {
  assert.deepEqual([...labelsOf([{ id: 1, Nom: 'Ada' }, { id: 2, Nom: '' }], 'Nom')], [[1, 'Ada'], [2, 'Sans nom (ligne 2)']]);
});

test('les attributs : la Référence « Qui » devient une rubrique, ses textes viennent de la table visée, lue une seule fois', async () => {
  const mapping = { title: 'Titre', start: 'Debut', end: 'Fin', color: null, person: 'Qui' };
  const port = fakePort({ options: { [OPTION_TABLE]: 'Evenements', [OPTION_MAPPING]: mapping } });
  const reads = [];
  const fetch = port.fetchTable;
  port.fetchTable = async id => { reads.push(id); return fetch(id); };
  const source = await start(port);
  assert.equal(source.state.status, 'ready');
  assert.deepEqual(source.state.attributes.map(c => c.id), ['Qui']);
  assert.deepEqual([...source.state.attributeLabels.get('Qui')], [[1, 'Ada']]);
  assert.deepEqual(reads, ['Evenements', 'Gens'], 'la table Gens sert à la Personne et à la rubrique : une seule lecture');
  assert.deepEqual(source.state.rows.map(r => r.Qui), [1, 0]);
});

test('les attributs : une liste enregistrée vide n\'en garde aucun ; une table visée illisible donne « #id » sans casser la lecture', async () => {
  const mapping = { title: 'Titre', start: 'Debut', end: 'Fin', color: null, person: null };
  const vide = await start(fakePort({ options: { [OPTION_TABLE]: 'Evenements', [OPTION_MAPPING]: mapping, cal_attributes: [] } }));
  assert.deepEqual(vide.state.attributes, []);
  const port = fakePort({ options: { [OPTION_TABLE]: 'Evenements', [OPTION_MAPPING]: mapping } });
  const fetch = port.fetchTable;
  port.fetchTable = async id => { if (id === 'Gens') throw new Error('access denied'); return fetch(id); };
  const source = await start(port);
  assert.equal(source.state.status, 'ready');
  assert.deepEqual(source.state.attributes.map(c => c.id), ['Qui']);
  assert.equal(source.state.attributeLabels.get('Qui'), null);
});

test('le volet de gauche ne montre la table, ses lignes et ses rubriques que quand la source est prête', async () => {
  const { sideDataOf } = await import('../app/grist-host.js');
  const labels = new Map([['Qui', new Map([[1, 'Ada']])]]);
  const ready = { status: 'ready', tableId: 'Agenda', rows: [{ id: 1 }, { id: 2 }], attributes: [{ id: 'Qui' }], attributeLabels: labels };
  assert.deepEqual(sideDataOf(ready, '2026-12-01'), { table: 'Agenda', rowCount: 2, attributes: [{ id: 'Qui' }], rows: ready.rows, labels, today: '2026-12-01', layout: null });
  for (const status of ['loading', 'access', 'setup', 'error']) {
    const data = sideDataOf({ ...ready, status }, '2026-12-01');
    assert.equal(data.table, null, status);
    assert.deepEqual(data.attributes, [], status);
    assert.equal(data.rowCount, 0, status);
  }
  assert.equal(sideDataOf(null, '2026-12-01').table, null);
});

const READY = { [OPTION_TABLE]: 'Evenements', [OPTION_MAPPING]: { title: 'Titre', start: 'Debut', end: 'Fin', person: 'Qui' } };
const withAnswer = (port, answer) => { port.apply = async actions => { port.applied.push(...actions); return answer; }; return port; };

test('« Créer la colonne » : une AddColumn dans la table lue, l\'identifiant que Grist rend ; la liste des rubriques n\'est complétée que si elle est enregistrée', async () => {
  const { templateOf } = await import('../app/grist/attribute-actions.js');
  const port = withAnswer(fakePort({ options: READY }), [{ colRef: 99, colId: 'Niveau2' }]);
  const source = await start(port);
  const made = await source.addAttribute(templateOf('tag'), { name: 'Niveau', values: 'Débutant, Expert' });
  assert.deepEqual(made, { tableId: 'Evenements', colId: 'Niveau2', label: 'Niveau' });
  assert.deepEqual(port.applied, [['AddColumn', 'Evenements', 'Niveau', { type: 'ChoiceList', label: 'Niveau', isFormula: false, widgetOptions: '{"choices":["Débutant","Expert"]}' }]]);
  assert.deepEqual(port.saved, [], 'reconnaissance seule : aucun réglage écrit');
  const listed = withAnswer(fakePort({ options: { ...READY, cal_attributes: ['Qui'] } }), [{ colRef: 99, colId: 'Accessible' }]);
  const other = await start(listed);
  await other.addAttribute(templateOf('bool'), { name: 'Accessible' });
  assert.deepEqual(listed.saved.map(o => o.cal_attributes), [['Qui', 'Accessible']]);
  assert.equal(listed.saved[0][OPTION_TABLE], 'Evenements', 'les autres réglages restent');
});

// Consigne 004 de GFS : « Nouvel attribut › Personne » en deux lots ; le second nomme la colonne par le numéro que Grist a rendu au premier (GFS ne vérifie qu'un numéro qui existe).
test('« Créer la colonne » d\'une Personne : AddColumn RefList avec visibleCol, puis, dans un second lot, SetDisplayFormula par le numéro rendu ; refusée, la colonne repart', async () => {
  const { templateOf } = await import('../app/grist/attribute-actions.js');
  const directory = { name: 'Gens', table: 'Gens', column: 'Nom', ref: 20 };
  const port = fakePort({ options: READY });
  const lots = [];
  port.apply = async actions => { lots.push(actions); port.applied.push(...actions); return actions[0][0] === 'AddColumn' ? [{ colRef: 31, colId: 'Intervenants' }] : [null]; };
  const source = await start(port);
  const made = await source.addAttribute(templateOf('person'), { name: 'Intervenants', directory });
  assert.deepEqual(made, { tableId: 'Evenements', colId: 'Intervenants', label: 'Intervenants' });
  assert.deepEqual(lots, [
    [['AddColumn', 'Evenements', 'Intervenants', { type: 'RefList:Gens', label: 'Intervenants', isFormula: false, visibleCol: 20 }]],
    [['SetDisplayFormula', 'Evenements', null, 31, '$Intervenants.Nom']],
  ], 'deux lots, jamais un');
  const refused = fakePort({ options: READY });
  refused.apply = async actions => {
    refused.applied.push(...actions);
    if (actions[0][0] === 'SetDisplayFormula') throw new Error('Une formule demande la capacité « formules ».');
    return [{ colRef: 31, colId: 'Intervenants' }];
  };
  const other = await start(refused);
  await assert.rejects(other.addAttribute(templateOf('person'), { name: 'Intervenants', directory }), /formules/);
  assert.deepEqual(refused.applied.map(a => a[0]), ['AddColumn', 'SetDisplayFormula', 'RemoveColumn'], 'jamais une colonne qui montre des numéros');
  assert.deepEqual(refused.applied.at(-1), ['RemoveColumn', 'Evenements', 'Intervenants']);
});

test('« Créer la colonne » refusée avant Grist : une colonne du même nom, ou une source pas prête ; rien n\'est écrit', async () => {
  const { templateOf } = await import('../app/grist/attribute-actions.js');
  const port = fakePort({ options: READY });
  const source = await start(port);
  await assert.rejects(source.addAttribute(templateOf('tag'), { name: 'qui', values: 'a' }), /attr\.error\.exists/);
  const setup = fakePort({ options: null });
  const waiting = await start(setup);
  await assert.rejects(waiting.addAttribute(templateOf('bool'), { name: 'Accessible' }), /pas prête/);
  assert.deepEqual([port.applied, setup.applied], [[], []]);
});

test('« Annuler » une création : la colonne est retirée tant qu\'elle est vide ; une valeur écrite depuis la protège', async () => {
  const port = fakePort({ options: { ...READY, cal_attributes: ['Qui', 'Niveau'] } });
  const source = await start(port);
  port.data.Evenements.Niveau = [null, ['L']];
  await source.undoAttribute({ tableId: 'Evenements', colId: 'Niveau' });
  assert.deepEqual(port.applied, [['RemoveColumn', 'Evenements', 'Niveau']]);
  assert.deepEqual(port.saved.map(o => o.cal_attributes), [['Qui']]);
  const filled = fakePort({ options: READY });
  const other = await start(filled);
  filled.data.Evenements.Niveau = [['L', 'Expert'], null];
  await assert.rejects(other.undoAttribute({ tableId: 'Evenements', colId: 'Niveau' }), /attribut rempli/);
  assert.deepEqual(filled.applied, []);
});

test('« Retirer l\'attribut » : la colonne reste, seule la liste des rubriques s\'écrit (au geste), à partir de celles montrées', async () => {
  const port = fakePort({ options: READY });
  const source = await start(port);
  assert.deepEqual(source.state.attributes.map(c => c.id), ['Qui']);
  await source.removeAttribute('Qui');
  assert.deepEqual(port.applied, []);
  assert.deepEqual(port.saved.map(o => o.cal_attributes), [[]]);
  assert.deepEqual(source.state.attributes, []);
});

// L'annuaire de GFS : « Ajouter une personne de l'annuaire » dans la fiche. La colonne Personne est ici du texte (« Noms »).
test('addPerson : la ligne est relue juste avant, le nom s\'ajoute à ce qu\'elle a maintenant ; Annuler rend la cellule d\'avant ; une personne déjà nommée n\'écrit rien', async () => {
  const port = fakePort({ options: { cal_table: 'Evenements', cal_mapping: { title: 'Titre', start: 'Debut', person: 'Noms' } } });
  const textMeta = structuredClone(META);
  textMeta.columns.id.push(14); textMeta.columns.parentId.push(1); textMeta.columns.colId.push('Noms'); textMeta.columns.label.push('Noms');
  textMeta.columns.type.push('Text'); textMeta.columns.isFormula.push(false); textMeta.columns.formula.push(''); textMeta.columns.widgetOptions.push(''); textMeta.columns.visibleCol.push(0); textMeta.columns.parentPos.push(5);
  port.metadata = async () => textMeta;
  port.data.Evenements.Noms = ['', 'Ada'];
  const source = await start(port);
  assert.equal(source.state.status, 'ready');
  // Pendant que la fenêtre de GFS était ouverte, quelqu'un a nommé Ada sur la ligne 1 : le nom s'ajoute après elle, rien ne s'efface.
  port.data.Evenements = { ...port.data.Evenements, Noms: ['Ada', 'Ada'] };
  const made = await source.addPerson(1, 'Camille Martin');
  assert.deepEqual(made.redo, ['UpdateRecord', 'Evenements', 1, { Noms: 'Ada, Camille Martin' }]);
  assert.deepEqual(made.undo, ['UpdateRecord', 'Evenements', 1, { Noms: 'Ada' }]);
  assert.deepEqual(port.applied, [made.redo]);
  port.applied.length = 0;
  assert.equal(await source.addPerson(2, 'ada'), null, 'Ada est déjà sur la ligne 2');
  assert.deepEqual(port.applied, []);
  await assert.rejects(source.addPerson(99, 'Ada'), /introuvable/);
  assert.deepEqual(port.saved, [], 'aucun réglage de la vue n\'est écrit');
});

test('addPerson : une colonne Personne en Référence ne reçoit jamais un nom sans ligne, ni la ligne d\'un autre annuaire ; rien n\'est écrit', async () => {
  const port = fakePort({ options: { cal_table: 'Evenements', cal_mapping: { title: 'Titre', start: 'Debut', person: 'Qui' } } });
  const source = await start(port);
  await assert.rejects(source.addPerson(1, 'Camille'), /person\.noLine/);
  await assert.rejects(source.addPerson(1, { name: 'Camille', table: 'Annuaire', ligne: 4 }), /person\.otherDirectory/);
  assert.deepEqual(port.applied, []);
});

// Consigne 004 de GFS : la personne choisie entre par sa ligne dans la Référence vers son annuaire (ici « Qui », Ref:Gens), relue juste avant ; Annuler rend la valeur d'avant.
test('addPerson : la ligne de l\'annuaire dans la Référence qui vise sa table ; déjà là, rien ; Annuler rend l\'ancienne', async () => {
  const port = fakePort({ options: { cal_table: 'Evenements', cal_mapping: { title: 'Titre', start: 'Debut', person: 'Qui' } } });
  const source = await start(port);
  const made = await source.addPerson(2, { name: 'Ada', table: 'Gens', ligne: 1 });
  assert.deepEqual(port.applied, [['UpdateRecord', 'Evenements', 2, { Qui: 1 }]]);
  assert.deepEqual(made.undo, ['UpdateRecord', 'Evenements', 2, { Qui: 0 }]);
  assert.equal(await source.addPerson(1, { name: 'Ada', table: 'Gens', ligne: 1 }), null, 'la ligne 1 cite déjà Ada');
  assert.equal(port.applied.length, 1);
});

test('« Créer la table Événements » : une AddTable, le nom que Grist rend, aucune écriture des réglages ; « Annuler » la retire tant qu\'elle est vide', async () => {
  const port = withAnswer(fakePort({ options: null }), [{ id: 3, table_id: 'Evenements2', columns: [] }]);
  const source = await start(port);
  assert.equal(source.state.status, 'setup');
  const made = await source.createTable('fr', 'Europe/Paris');
  assert.deepEqual(made, { tableId: 'Evenements2' }, 'le nom que Grist a donné (le premier était pris)');
  assert.equal(port.applied[0][0], 'AddTable');
  assert.equal(port.applied[0][1], 'Evenements');
  assert.deepEqual(port.saved, [], 'les réglages de la vue attendent « Enregistrer »');
  port.data.Evenements2 = { id: [] };
  await source.undoTable('Evenements2');
  assert.deepEqual(port.applied.at(-1), ['RemoveTable', 'Evenements2']);
  port.applied.length = 0;
  port.data.Evenements2 = { id: [1], Titre: ['Déjà écrit'] };
  await assert.rejects(source.undoTable('Evenements2'), /table remplie/);
  assert.deepEqual(port.applied, [], 'une table qui a des lignes ne se retire jamais');
});

test('« Créer la table Événements » refusée avant Grist tant que la source n\'a pas lu le document (accès incomplet)', async () => {
  const port = fakePort({ options: null, metaError: new Error('access denied') });
  const source = await start(port);
  assert.equal(source.state.status, 'access');
  await assert.rejects(source.createTable('fr', 'UTC'), /pas prête/);
  assert.deepEqual(port.applied, []);
});

// Consigne 004 de GFS : l'hôte demande les annuaires au démarrage (dans GFS seulement) et retient leurs tables ; un refus les oublie ; seule, l'app ne demande rien.
test('les annuaires de GFS par l\'hôte : demandés au démarrage dans GFS, leurs tables retenues ; un refus les oublie ; seule, « GFS absent » sans appel', async () => {
  const { directoryOf } = await import('../app/grist-host.js');
  let answer = [{ nom: 'Équipe', table: 'Directory_People', colonneNom: 'Nom' }];
  let calls = 0;
  const GfsLink = { context: () => ({ document: 'x' }), choosePerson: async request => request, directories: async () => { calls += 1; if (answer instanceof Error) throw answer; return answer; } };
  const directory = directoryOf(GfsLink);
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(calls, 1, 'une demande au démarrage');
  assert.deepEqual(directory.tables(), ['Directory_People']);
  assert.deepEqual(await directory.choose('Personne de « Atelier »'), { titre: 'Personne de « Atelier »' });
  answer = Object.assign(new Error('x'), { code: 'GFS_INCONNU' });
  await assert.rejects(directory.list(), /x/);
  assert.deepEqual(directory.tables(), [], 'un GFS d\'avant : le nom en texte seulement');
  const alone = directoryOf({ context: () => null, directories: async () => { calls += 1; return []; } });
  await assert.rejects(alone.list(), /GFS absent/);
  assert.equal(calls, 2, 'seule, l\'app ne demande rien à GFS');
  assert.equal(alone.hosted(), false);
});

// Retour du 04/12 : les valeurs se modifient dans la fiche. Seule une colonne de l'encadré (attribut ou champ) s'écrit, vérifiée ; Annuler rend l'ancienne valeur.
test('setCell : seules les colonnes de la fiche (attributs, champs, titre, lieu, description) s\'écrivent ; un titre vide est refusé', async () => {
  const port = fakePort({ options: { cal_table: 'Evenements', cal_mapping: { title: 'Titre', start: 'Debut', end: 'Fin', color: null, place: null, person: 'Qui', description: null }, cal_attributes: ['Qui'] } });
  const source = await start(port);
  await assert.rejects(source.setCell(1, 'Debut', 'Autre'), /colonne absente/);
  await assert.rejects(source.setCell(1, 'Titre', '  '), /titre vide/);
  const steps = await source.setCell(1, 'Titre', 'Atelier pitch');
  assert.deepEqual([steps.redo, steps.undo], [['UpdateRecord', 'Evenements', 1, { Titre: 'Atelier pitch' }], ['UpdateRecord', 'Evenements', 1, { Titre: 'Atelier' }]]);
  port.applied.length = 0;
  await assert.rejects(source.setCell(1, 'Qui', 2), /se remplit dans la fiche/);
  assert.deepEqual(port.applied, []);
});

// Recette du 04/12 (point 20) : une ligne citée sans nom s'écrivait « #12 ». Un nom lisible, dans la langue de l'app, avec le numéro pour distinguer deux lignes sans nom.
test('une ligne sans nom : « Sans nom (ligne 12) », « Untitled (row 12) » en anglais ; un agenda sans nom aussi', async () => {
  const { unnamed, unnamedAgenda, setUnnamedLanguage } = await import('../app/grist/unnamed.js');
  assert.equal(unnamed(12), 'Sans nom (ligne 12)');
  assert.equal(unnamed(12, 'en'), 'Untitled (row 12)');
  assert.equal(unnamedAgenda(3), 'Agenda sans nom (n° 3)');
  let language = 'en';
  setUnnamedLanguage(() => language);
  try {
    assert.deepEqual([...labelsOf([{ id: 12, Nom: null }], 'Nom')], [[12, 'Untitled (row 12)']], 'la langue de l\'app');
    language = 'fr';
    assert.deepEqual([...labelsOf([{ id: 12, Nom: '' }], 'Nom')], [[12, 'Sans nom (ligne 12)']]);
  } finally { setUnnamedLanguage(() => 'fr'); }
});

// Mesuré dans un vrai Grist 1.7.19 le 23/12/2026 : sans aucun accès, `getSelectedTableId` ne répond jamais et `fetchTable` refuse (« Access not granted. Current access level none »).
test('sans aucun accès au document, Grist ne dit jamais la table de la vue : l\'état devient « access » au lieu de rester « loading »', async () => {
  const port = fakePort({ metaError: new Error('Access not granted. Current access level none') });
  port.sectionTable = () => new Promise(() => {});
  const source = createSource(port, { wait: () => Promise.resolve() });
  await Promise.race([source.start(), new Promise((_, reject) => setTimeout(() => reject(new Error('le démarrage attend sans fin')), 1000))]);
  assert.equal(source.state.status, 'access');
  assert.deepEqual(port.applied, []);
});

test('un Grist seulement lent à dire la table de la vue : l\'app l\'attend, elle ne conclut pas à un refus', async () => {
  const port = fakePort({ options: null });
  port.sectionTable = () => new Promise(resolve => setTimeout(() => resolve('Evenements'), 60));
  const source = await start(port);
  assert.equal(source.state.sectionTable, 'Evenements');
  assert.equal(source.state.status, 'setup');
});

test('« Ajouter une colonne « Début » » à une table sans date : une colonne de date et heure, vide ; « Annuler » la retire tant qu\'aucune ligne n\'a de date', async () => {
  const port = withAnswer(fakePort({ options: null }), [{ colRef: 99, colId: 'Debut2' }]);
  const source = await start(port);
  assert.deepEqual(await source.createStart('Gens', 'fr', 'Europe/Paris'), { colId: 'Debut2' }, 'le nom que Grist a donné');
  assert.deepEqual(port.applied, [['AddColumn', 'Gens', 'Debut', { type: 'DateTime:Europe/Paris', label: 'Début', isFormula: false }]]);
  assert.deepEqual(port.saved, [], 'les réglages de la vue attendent « Afficher le calendrier »');
  port.applied.length = 0;
  port.data.Gens = { id: [1], Nom: ['Ada'], Debut2: [utc(2026, 12, 1)] };
  await assert.rejects(source.undoStart('Gens', 'Debut2'), /colonne remplie/);
  assert.deepEqual(port.applied, [], 'une date écrite ne se perd jamais');
  port.data.Gens = { id: [1], Nom: ['Ada'], Debut2: [null] };
  await source.undoStart('Gens', 'Debut2');
  assert.deepEqual(port.applied, [['RemoveColumn', 'Gens', 'Debut2']]);
  const closed = await start(fakePort({ metaError: new Error('access denied') }));
  await assert.rejects(closed.createStart('Gens', 'fr', 'UTC'), /pas prête/);
});
