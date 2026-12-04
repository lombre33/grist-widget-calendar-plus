// Administrateurs d'agenda par groupes, hors de GFS (app/rights/groups.js) : les formes viennent de ce que Grist 1.7.19 a rendu à test/grist/sonde-admins.cjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ADMINS, RULES_MEMO, adminGroups, adminsAction, adminsChoicesAction, adminsColumnAction, adminsState, adminsView, calendarRules, groupSources, groupsProblem, isCensored,
  notAdminFormula, poseProblem, removeProblem, removeRulesActions, rulesActions, userAttributesOf } from '../app/rights/groups.js';

const ATTRIBUTE = '{"name":"Equipe","tableId":"Equipes","lookupColId":"Email","charId":"Email"}';
const RULES_OF_A_NEW_DOC = [{ id: 1, resource: 1, aclFormula: '', permissionsText: '', rulePos: null, userAttributes: '', memo: '' }];
const WITH_ATTRIBUTE = [...RULES_OF_A_NEW_DOC, { id: 2, resource: 2, aclFormula: '', permissionsText: '', rulePos: 1, userAttributes: ATTRIBUTE, memo: '' }];
const CONDITION = 'user.Access != OWNER and rec.Admins and user.Equipe.Groupe not in rec.Admins';
const OURS = [
  { id: 3, resource: 3, aclFormula: 'user.Access != OWNER', permissionsText: '-U', rulePos: 2, memo: RULES_MEMO },
  { id: 4, resource: 3, aclFormula: CONDITION, permissionsText: '-R', rulePos: 3, memo: RULES_MEMO },
  { id: 5, resource: 4, aclFormula: CONDITION, permissionsText: '-U', rulePos: 4, memo: RULES_MEMO },
];
const RESOURCES = [{ id: 1, tableId: '', colIds: '' }, { id: 2, tableId: '*', colIds: '*' }, { id: 3, tableId: 'Calendrier_Agendas', colIds: 'Admins' }, { id: 4, tableId: 'Calendrier_Agendas', colIds: 'Settings' }];

test('la cellule Admins : cachée par Grist (["C"]), des groupes montrés, ou rien (pas de colonne, aucun groupe)', () => {
  assert.equal(adminsState({ id: 1, Admins: ['C'] }), 'hidden');
  assert.equal(adminsState({ id: 1, Admins: ['L', 'Com'] }), 'listed');
  assert.equal(adminsState({ id: 1, Admins: null }), null);
  assert.equal(adminsState({ id: 1, Admins: ['L'] }), null);
  assert.equal(adminsState({ id: 1 }), null);
  assert.equal(adminsState(null), null);
  assert.ok(isCensored(['C']));
  assert.deepEqual(adminGroups({ Admins: ['L', 'Com', 'Etab A'] }), ['Com', 'Etab A']);
  assert.deepEqual(adminGroups({ Admins: ['C'] }), []);
});

test('les attributs d\'utilisateur se lisent dans les règles ; une ligne sans attribut ou illisible est laissée', () => {
  assert.deepEqual(userAttributesOf(WITH_ATTRIBUTE), [{ name: 'Equipe', tableId: 'Equipes', lookupColId: 'Email', charId: 'Email' }]);
  assert.deepEqual(userAttributesOf(RULES_OF_A_NEW_DOC), []);
  assert.deepEqual(userAttributesOf([{ userAttributes: '{pas du json' }, { userAttributes: '{"name":"a b","tableId":"T","lookupColId":"E"}' }]), []);
  // Ce qu'une personne non propriétaire lit de _grist_ACLRules : rien.
  assert.deepEqual(userAttributesOf([]), []);
});

test('les groupes possibles : chaque colonne Choix ou Texte de la table d\'appariement, sauf celle de l\'adresse, avec ses choix et ses valeurs', () => {
  const model = { tables: { Equipes: { label: 'Equipes', columns: [
    { id: 'Email', label: 'Email', type: 'Text', choices: [] },
    { id: 'Groupe', label: 'Groupe', type: 'Choice', choices: [{ value: 'Com' }, { value: 'Etab A' }] },
    { id: 'Service', label: 'Service', type: 'Text', choices: [] },
    { id: 'Arrivee', label: 'Arrivée', type: 'Date', choices: [] },
  ] } } };
  const rows = { Equipes: [{ id: 1, Email: 'a@x.fr', Groupe: 'Com', Service: 'Accueil' }, { id: 2, Email: 'b@x.fr', Groupe: 'Etab B', Service: '' }] };
  assert.deepEqual(groupSources(userAttributesOf(WITH_ATTRIBUTE), model, rows), [
    { key: 'Equipe.Groupe', attribute: 'Equipe', column: 'Groupe', label: 'Equipes › Groupe', values: ['Com', 'Etab A', 'Etab B'] },
    { key: 'Equipe.Service', attribute: 'Equipe', column: 'Service', label: 'Equipes › Service', values: ['Accueil'] },
  ]);
  assert.deepEqual(groupSources(userAttributesOf(WITH_ATTRIBUTE), { tables: {} }, {}), []);
});

test('la condition des règles : ni propriétaire, ni d\'un groupe coché, et seulement pour un agenda qui a des groupes (celle mesurée)', () => {
  assert.equal(notAdminFormula({ attribute: 'Equipe', column: 'Groupe' }), CONDITION);
});

test('poser les règles : deux ressources, trois règles marquées, après celles du document', () => {
  assert.deepEqual(rulesActions({ attribute: 'Equipe', column: 'Groupe' }, WITH_ATTRIBUTE), [
    ['AddRecord', '_grist_ACLResources', -1, { tableId: 'Calendrier_Agendas', colIds: 'Admins' }],
    ['AddRecord', '_grist_ACLResources', -2, { tableId: 'Calendrier_Agendas', colIds: 'Settings' }],
    ['AddRecord', '_grist_ACLRules', null, { resource: -1, aclFormula: 'user.Access != OWNER', permissionsText: '-U', rulePos: 2, memo: RULES_MEMO }],
    ['AddRecord', '_grist_ACLRules', null, { resource: -1, aclFormula: CONDITION, permissionsText: '-R', rulePos: 3, memo: RULES_MEMO }],
    ['AddRecord', '_grist_ACLRules', null, { resource: -2, aclFormula: CONDITION, permissionsText: '-U', rulePos: 4, memo: RULES_MEMO }],
  ]);
});

test('les règles de Calendar+ se retrouvent : leur groupe, leurs numéros ; rien avant qu\'elles soient posées', () => {
  assert.deepEqual(calendarRules(RESOURCES, [...WITH_ATTRIBUTE, ...OURS]), { source: { attribute: 'Equipe', column: 'Groupe' }, ruleIds: [3, 4, 5], resourceIds: [3, 4], clash: false });
  assert.deepEqual(calendarRules(RESOURCES.slice(0, 2), WITH_ATTRIBUTE), { source: null, ruleIds: [], resourceIds: [], clash: false });
});

test('une règle du document sur les réglages des agendas : Calendar+ n\'y touche pas (clash), et ne retire pas une ressource qui la porte', () => {
  const theirs = { id: 9, resource: 4, aclFormula: 'user.Access == EDITOR', permissionsText: '-U', rulePos: 5, memo: '' };
  const rules = calendarRules(RESOURCES, [...WITH_ATTRIBUTE, ...OURS, theirs]);
  assert.equal(rules.clash, true);
  assert.deepEqual(rules.resourceIds, [3]);
  // Une règle sur toute la table des agendas n'empêche rien.
  assert.equal(calendarRules([...RESOURCES.slice(0, 2), { id: 7, tableId: 'Calendrier_Agendas', colIds: '*' }], [{ id: 8, resource: 7, memo: '' }]).clash, false);
});

test('retirer les règles : les règles, les ressources qui ne portent qu\'elles, puis la colonne', () => {
  assert.deepEqual(removeRulesActions({ ruleIds: [3, 4, 5], resourceIds: [3, 4] }), [
    ['BulkRemoveRecord', '_grist_ACLRules', [3, 4, 5]], ['BulkRemoveRecord', '_grist_ACLResources', [3, 4]], ['RemoveColumn', 'Calendrier_Agendas', ADMINS]]);
  assert.deepEqual(removeRulesActions({}, false), []);
});

test('la colonne Admins (liste de choix), ses choix quand un groupe manque, et les groupes d\'un agenda', () => {
  assert.deepEqual(adminsColumnAction(['Com'], 'fr'), ['AddColumn', 'Calendrier_Agendas', 'Admins', { type: 'ChoiceList', label: 'Administrateurs', isFormula: false,
    widgetOptions: '{"choices":["Com"]}' }]);
  const column = { id: 'Admins', choices: [{ value: 'Com' }], options: { choices: ['Com'], alignment: 'left' } };
  assert.deepEqual(adminsChoicesAction(column, ['Com', 'Etab A']), ['ModifyColumn', 'Calendrier_Agendas', 'Admins', { widgetOptions: '{"choices":["Com","Etab A"],"alignment":"left"}' }]);
  assert.equal(adminsChoicesAction(column, ['Com']), null);
  assert.deepEqual(adminsAction(1, ['Com']), ['UpdateRecord', 'Calendrier_Agendas', 1, { Admins: ['L', 'Com'] }]);
  assert.deepEqual(adminsAction(1, []), ['UpdateRecord', 'Calendrier_Agendas', 1, { Admins: null }]);
});

// Ce que la fenêtre « Qui administre cet agenda ? » montre (adminsView) et pourquoi chaque geste est grisé.
const MODEL = { tables: { Equipes: { columns: [{ id: 'Email', label: 'Email', type: 'Text', choices: [] }, { id: 'Groupe', label: 'Groupe', type: 'Choice', choices: [{ value: 'Com' }, { value: 'Etab A' }] },
  { id: 'Service', label: 'Service', type: 'Text', choices: [] }] } } };
const TEAMS = { Equipes: [{ id: 1, Email: 'a@x.fr', Groupe: 'Com', Service: 'Accueil' }] };

test('adminsView : une personne non propriétaire lit les règles vides ; rien n\'est possible, chaque geste dit pourquoi', () => {
  const view = adminsView({ ruleRows: [], resourceRows: [], model: MODEL, rowsByTable: {}, row: { id: 1, Admins: ['C'] } });
  assert.equal(view.readable, false);
  assert.equal(poseProblem(view, ['Com']), 'admins.ownerOnly');
  assert.equal(removeProblem(view), 'admins.ownerOnly');
  assert.equal(groupsProblem(view), 'admins.ownerOnly');
  assert.deepEqual(view.groups, [], 'une cellule cachée ne dit aucun groupe');
});

test('adminsView : un document neuf (sans attribut d\'utilisateur), puis un attribut sans colonne de groupe, puis une règle du document sur les réglages', () => {
  const neuf = adminsView({ ruleRows: RULES_OF_A_NEW_DOC, resourceRows: RESOURCES.slice(0, 1), model: MODEL });
  assert.deepEqual([neuf.readable, neuf.posed, neuf.attributes, neuf.sources.length, neuf.source], [true, false, 0, 0, null]);
  assert.equal(poseProblem(neuf, ['Com']), 'admins.noAttribute');
  assert.equal(removeProblem(neuf), 'admins.notPosed');
  assert.equal(groupsProblem(neuf), null);
  const sansGroupe = adminsView({ ruleRows: WITH_ATTRIBUTE, resourceRows: RESOURCES.slice(0, 2), model: { tables: { Equipes: { columns: [MODEL.tables.Equipes.columns[0]] } } } });
  assert.equal(poseProblem(sansGroupe, ['Com']), 'admins.noSource');
  const theirs = { id: 9, resource: 4, aclFormula: 'user.Access == EDITOR', permissionsText: '-U', rulePos: 5, memo: '' };
  const clash = adminsView({ ruleRows: [...WITH_ATTRIBUTE, theirs], resourceRows: RESOURCES, model: MODEL, rowsByTable: TEAMS });
  assert.equal(poseProblem(clash, ['Com']), 'admins.clash');
});

test('adminsView : avant les règles, la première source (ou celle choisie), ses groupes ; « Poser les règles » attend un groupe coché', () => {
  const view = adminsView({ ruleRows: WITH_ATTRIBUTE, resourceRows: RESOURCES.slice(0, 2), model: MODEL, rowsByTable: TEAMS, row: { id: 1 } });
  assert.deepEqual(view.sources.map(s => s.key), ['Equipe.Groupe', 'Equipe.Service']);
  assert.equal(view.source.key, 'Equipe.Groupe');
  assert.deepEqual(view.values, ['Com', 'Etab A']);
  assert.equal(poseProblem(view, []), 'admins.pickGroup');
  assert.equal(poseProblem(view, ['Com']), null);
  const choisie = adminsView({ ruleRows: WITH_ATTRIBUTE, resourceRows: RESOURCES.slice(0, 2), model: MODEL, rowsByTable: TEAMS, chosen: 'Equipe.Service' });
  assert.deepEqual([choisie.source.key, choisie.values], ['Equipe.Service', ['Accueil']]);
  assert.equal(adminsView({ ruleRows: WITH_ATTRIBUTE, model: MODEL, rowsByTable: TEAMS, chosen: 'Autre.X' }).source.key, 'Equipe.Groupe', 'une source inconnue : la première');
});

test('adminsView : les règles posées fixent la source ; les groupes cochés de l\'agenda (même hors des choix) ; « Poser » grisé, « Retirer » permis', () => {
  const view = adminsView({ ruleRows: [...WITH_ATTRIBUTE, ...OURS], resourceRows: RESOURCES, model: MODEL, rowsByTable: TEAMS, row: { id: 1, Admins: ['L', 'Com', 'Ancien'] }, chosen: 'Equipe.Service' });
  assert.equal(view.posed, true);
  assert.equal(view.source.key, 'Equipe.Groupe', 'la source des règles, pas celle choisie');
  assert.deepEqual(view.groups, ['Com', 'Ancien']);
  assert.deepEqual(view.values, ['Com', 'Etab A', 'Ancien']);
  assert.equal(poseProblem(view, ['Com']), 'admins.posed');
  assert.equal(removeProblem(view), null);
  // L'attribut d'utilisateur a disparu des règles du document : la source reste celle des règles, ses groupes sont ceux de l'agenda.
  const orpheline = adminsView({ ruleRows: [...RULES_OF_A_NEW_DOC, ...OURS], resourceRows: RESOURCES, model: MODEL, row: { id: 1, Admins: ['L', 'Com'] } });
  assert.deepEqual([orpheline.source.key, orpheline.source.label, orpheline.values], ['Equipe.Groupe', 'Equipe › Groupe', ['Com']]);
});
