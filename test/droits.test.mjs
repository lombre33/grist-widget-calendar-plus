// Les droits par agenda (demande du porteur du 04/12/2026) : les rôles (app/rights/rights.js), la visibilité d'un attribut (visibility.js), l'hôte des droits (rights-host.js) sur
// un lien GFS d'essai, la preuve du propriétaire (owner-proof.js) sur un fetch d'essai, et ce que l'hôte dans Grist en fait (withRights). Ce que Grist et GFS répondent vraiment
// se mesure dans le labo (test/grist/essai-droits.cjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_RIGHTS, ROLES, adminRefusal, byRoles, rightsOf, sameRights, uiKeyOf, writeRefusal } from '../app/rights/rights.js';
import { VISIBILITY_CHOICES, choiceOf, cleanVisibility, groupOf, hiddenFor, visibilityProblem, visibilityValue, visibleColumns, withVisibility } from '../app/rights/visibility.js';
import { createRightsHost } from '../app/rights/rights-host.js';
import { allowedOrigins, createOwnerProof } from '../app/rights/owner-proof.js';
import { RIGHTS_TEXTS } from '../app/rights/rights-texts.js';
import { withRights } from '../app/grist-host.js';
import { TEXTS } from '../app/texts.js';
import { parseSettings } from '../app/grist/agenda-templates.js';
import { answerRefusal, createRefusal, moveRefusal, personRefusal, repeatRefusal, tagRefusal, taskRefusal, timeRefusal } from '../app/grist/shell-adapter.js';
import { trashRefusal } from '../app/trash/trash-host.js';

const shared = (droit, id = 7) => ({ partage: true, fichiers: [{ type: 'agenda', id, droit }, { type: 'autre', id: 99, droit: 'admin' }] });
const ADMIN = { role: 'admin', source: 'gfs' };
const CONTRIBUTOR = { role: 'contributor', source: 'gfs' };
const VISITOR = { role: 'visitor', source: 'gfs' };
const OWNER = { role: 'admin', source: 'owner' };
const EDITOR = { role: 'contributor', source: 'owner' };

test('rightsOf : les trois droits de « Partager… » de GFS donnent les trois rôles de l\'agenda ouvert ; un autre fichier ou un autre agenda ne compte pas', () => {
  assert.deepEqual(ROLES, ['admin', 'contributor', 'visitor']);
  assert.deepEqual(rightsOf({ origins: shared('admin'), agendaId: 7 }), ADMIN);
  assert.deepEqual(rightsOf({ origins: shared('ecriture'), agendaId: 7 }), CONTRIBUTOR);
  assert.deepEqual(rightsOf({ origins: shared('lecture'), agendaId: 7 }), VISITOR);
  assert.deepEqual(rightsOf({ origins: shared('admin'), agendaId: 8 }), { role: null, source: 'gfs' }, 'un agenda que GFS ne cite pas : rôle inconnu');
  assert.deepEqual(rightsOf({ origins: shared('inconnu'), agendaId: 7 }), { role: null, source: 'gfs' }, 'un droit que cette version ne connaît pas');
  assert.deepEqual(rightsOf({ origins: { partage: true, fichiers: [{ type: 'agenda', id: '7', droit: 'lecture' }] }, agendaId: 7 }), VISITOR, 'le numéro en texte se reconnaît');
});

test('rightsOf : partage éteint, réponse absente ou malformée : GFS ne décide pas ; la preuve du propriétaire prend le relais ; sans agenda ouvert, rien', () => {
  assert.equal(rightsOf({ origins: { partage: false, fichiers: [] }, agendaId: 7 }), NO_RIGHTS);
  assert.equal(rightsOf({ origins: { partage: true, fichiers: 'non' }, agendaId: 7 }), NO_RIGHTS);
  assert.equal(rightsOf({ origins: null, agendaId: 7 }), NO_RIGHTS);
  assert.deepEqual(rightsOf({ origins: { partage: false }, agendaId: 7, owner: true }), OWNER);
  assert.deepEqual(rightsOf({ agendaId: 7, owner: false }), EDITOR, 'un éditeur qui n\'est pas propriétaire contribue');
  assert.equal(rightsOf({ agendaId: 7, owner: null }), NO_RIGHTS);
  assert.deepEqual(rightsOf({ origins: shared('lecture'), agendaId: 7, owner: true }), VISITOR, 'le partage de GFS l\'emporte quand il est actif');
  for (const agendaId of [null, 0, -1, 1.5, '7']) assert.equal(rightsOf({ origins: shared('admin'), agendaId, owner: true }), NO_RIGHTS, String(agendaId));
  assert.equal(rightsOf(), NO_RIGHTS);
});

test('les raisons : l\'administration règle, un contributeur et un visiteur lisent la raison de leur source ; seul le visiteur est en lecture ; rôle inconnu : rien de grisé', () => {
  assert.equal(adminRefusal(ADMIN), null);
  assert.equal(adminRefusal(OWNER), null);
  assert.equal(adminRefusal(CONTRIBUTOR), 'rights.adminOnly');
  assert.equal(adminRefusal(VISITOR), 'rights.adminOnly');
  assert.equal(adminRefusal(EDITOR), 'rights.ownerOnly');
  assert.equal(adminRefusal(NO_RIGHTS), null);
  assert.equal(adminRefusal(undefined), null);
  assert.equal(writeRefusal(VISITOR), 'rights.readOnly');
  for (const rights of [ADMIN, CONTRIBUTOR, OWNER, EDITOR, NO_RIGHTS, undefined]) assert.equal(writeRefusal(rights), null);
});

test('par rôle : deux colonnes seulement quand GFS dit le rôle ; le visiteur lit la liste des visiteurs, tous les autres celle des contributeurs', () => {
  assert.equal(byRoles(ADMIN), true);
  assert.equal(byRoles(VISITOR), true);
  assert.equal(byRoles(OWNER), false, 'seule : une colonne « Pour tous »');
  assert.equal(byRoles({ role: null, source: 'gfs' }), false);
  assert.equal(uiKeyOf(VISITOR), 'uiVisitors');
  for (const rights of [ADMIN, CONTRIBUTOR, OWNER, EDITOR, NO_RIGHTS]) assert.equal(uiKeyOf(rights), 'ui');
  assert.equal(sameRights(ADMIN, { ...ADMIN }), true);
  assert.equal(sameRights(ADMIN, OWNER), false);
  assert.equal(sameRights(undefined, NO_RIGHTS), true);
});

test('les textes des droits : français et anglais, la phrase de lecture seule de la consigne 008 mot pour mot, tous repris par app/texts.js', () => {
  for (const [key, value] of Object.entries(RIGHTS_TEXTS)) {
    assert.ok(value.fr && value.en, key);
    assert.equal(TEXTS[key], value, `${key} dans app/texts.js`);
  }
  assert.equal(RIGHTS_TEXTS['rights.readOnly'].fr, 'Cet agenda est en lecture seule pour vous : la personne qui vous l\'a partagé ne vous donne que la lecture.');
  for (const role of ROLES) assert.ok(RIGHTS_TEXTS[`rights.role.${role}`], role);
  for (const choice of VISIBILITY_CHOICES) assert.ok(RIGHTS_TEXTS[`visibility.${choice}`], choice);
});

test('cleanVisibility : un objet { colonne : admins | group:clé } ; le reste écarté, « tout le monde » ne s\'écrit pas', () => {
  assert.deepEqual(cleanVisibility({ Lieu: 'admins', Budget: 'group:com', Note: 'all', Vide: 'group:', '': 'admins', Num: 3 }), { Lieu: 'admins', Budget: 'group:com' });
  for (const raw of [null, undefined, 'admins', ['admins'], 12]) assert.deepEqual(cleanVisibility(raw), {}, String(raw));
  const many = Object.fromEntries(Array.from({ length: 250 }, (_, i) => [`C${i}`, 'admins']));
  assert.equal(Object.keys(cleanVisibility(many)).length, 200, 'une taille bornée');
  assert.deepEqual(cleanVisibility({ X: `group:${'a'.repeat(121)}` }), {}, 'une clé de groupe trop longue');
});

test('choiceOf, groupOf, visibilityValue, withVisibility : aller et retour entre le choix de la fenêtre et la valeur gardée', () => {
  assert.deepEqual([choiceOf('admins'), choiceOf('group:com'), choiceOf(undefined), choiceOf('group:')], ['admins', 'group', 'all', 'all']);
  assert.deepEqual([groupOf('group:com'), groupOf('admins')], ['com', null]);
  assert.equal(visibilityValue('admins'), 'admins');
  assert.equal(visibilityValue('group', 'com'), 'group:com');
  assert.equal(visibilityValue('group', ''), null, 'un groupe sans clé : tout le monde');
  assert.equal(visibilityValue('all'), null);
  assert.deepEqual(withVisibility({ Lieu: 'admins' }, 'Budget', 'group:com'), { Lieu: 'admins', Budget: 'group:com' });
  assert.deepEqual(withVisibility({ Lieu: 'admins' }, 'Lieu', null), {}, 'null rend l\'attribut à tout le monde');
  const before = { Lieu: 'admins' };
  withVisibility(before, 'Lieu', null);
  assert.deepEqual(before, { Lieu: 'admins' }, 'le réglage d\'avant ne change pas (Annuler le reprend)');
});

test('visibilityProblem : « Administration » demande un rôle connu ; « Un groupe » demande GFS et sa liste de groupes (demandée à GFS) ; « Tout le monde » toujours permis', () => {
  for (const rights of [NO_RIGHTS, ADMIN, OWNER]) assert.equal(visibilityProblem('all', rights), null);
  assert.equal(visibilityProblem('admins', NO_RIGHTS), 'visibility.noAdmins');
  assert.equal(visibilityProblem('admins', OWNER), null);
  assert.equal(visibilityProblem('admins', ADMIN), null);
  assert.equal(visibilityProblem('group', OWNER), 'visibility.groupsGfs');
  assert.equal(visibilityProblem('group', NO_RIGHTS), 'visibility.groupsGfs');
  assert.equal(visibilityProblem('group', ADMIN), 'visibility.groupsSoon', 'GFS ne dit pas encore les groupes');
  assert.equal(visibilityProblem('group', ADMIN, []), 'visibility.noGroups');
  assert.equal(visibilityProblem('group', ADMIN, [{ key: 'com' }]), null);
  assert.equal(visibilityProblem('autre', ADMIN), 'visibility.unknown');
});

test('hiddenFor et visibleColumns : l\'administration et un rôle inconnu voient tout ; « admins » se cache aux autres ; un groupe se voit de ses seuls membres', () => {
  const columns = [{ id: 'Titre' }, { id: 'Lieu' }, { id: 'Budget' }, { id: 'Note' }];
  const visibility = { Lieu: 'admins', Budget: 'group:com', Fantome: 'admins' };
  const ids = (rights, mine) => visibleColumns(columns, visibility, rights, mine).map(c => c.id);
  assert.deepEqual(ids(NO_RIGHTS), ['Titre', 'Lieu', 'Budget', 'Note'], 'rôle inconnu : comme avant');
  assert.deepEqual(ids(ADMIN), ['Titre', 'Lieu', 'Budget', 'Note']);
  assert.deepEqual(ids(OWNER), ['Titre', 'Lieu', 'Budget', 'Note']);
  assert.deepEqual(ids(CONTRIBUTOR), ['Titre', 'Note']);
  assert.deepEqual(ids(EDITOR), ['Titre', 'Note']);
  assert.deepEqual(ids(VISITOR, ['com']), ['Titre', 'Budget', 'Note'], 'membre du groupe');
  assert.deepEqual(ids(VISITOR, ['rh']), ['Titre', 'Note']);
  assert.equal(hiddenFor(undefined, VISITOR), false, 'sans réglage : tout le monde');
  assert.deepEqual(visibleColumns(undefined, visibility, VISITOR), []);
});

test('parseSettings garde la liste des visiteurs (comme `ui`) et la visibilité nettoyée ; une visibilité vide ne s\'écrit pas', () => {
  const settings = parseSettings(JSON.stringify({ ui: ['search'], uiVisitors: ['search', 'inconnu', 'recap'], visibility: { Lieu: 'admins', Note: 'all' } }));
  assert.deepEqual(settings.uiVisitors, ['search', 'inconnu', 'recap'], 'comme `ui` : des textes ; la source les nettoie à la lecture (source.ui)');
  assert.deepEqual(settings.visibility, { Lieu: 'admins' });
  const empty = parseSettings(JSON.stringify({ ui: ['search'], visibility: { Note: 'all' } }));
  assert.equal('visibility' in empty, false);
  assert.equal('uiVisitors' in empty, false);
});

test('withRights : l\'état montré porte le rôle et perd les attributs restreints, dans les rubriques comme dans les champs ; l\'état de la source ne change pas', () => {
  const raw = { status: 'ready', agenda: { id: 7, settings: { visibility: { Lieu: 'admins', Budget: 'admins' } } }, attributes: [{ id: 'Type' }, { id: 'Lieu' }], fields: [{ id: 'Budget' }, { id: 'Note' }] };
  const seen = withRights(raw, VISITOR);
  assert.equal(seen.rights, VISITOR);
  assert.deepEqual(seen.attributes.map(c => c.id), ['Type']);
  assert.deepEqual(seen.fields.map(c => c.id), ['Note']);
  assert.deepEqual(raw.attributes.map(c => c.id), ['Type', 'Lieu'], 'la source garde tout (ses listes d\'attributs enregistrées en dépendent)');
  assert.deepEqual(withRights(raw, ADMIN).attributes.map(c => c.id), ['Type', 'Lieu']);
  assert.deepEqual(withRights(raw, NO_RIGHTS).fields.map(c => c.id), ['Budget', 'Note']);
  assert.deepEqual(withRights({ status: 'loading', agenda: null, attributes: [] }, VISITOR).fields, [], 'pas encore prête : rien à filtrer');
});

test('un visiteur : créer, déplacer, changer l\'heure, répondre, étiqueter, cocher, la personne, la répétition, la corbeille sont grisés avec la phrase de la consigne 008', () => {
  const state = { status: 'ready', tableId: 'Calendrier_Events', mapping: { title: 'Title', start: 'Start', end: 'End', person: 'Person' }, abilities: { add: true, move: true },
    model: { tables: { Calendrier_Events: { columns: [{ id: 'Title', type: 'Text' }, { id: 'Start', type: 'DateTime:UTC' }, { id: 'End', type: 'DateTime:UTC' }, { id: 'Person', type: 'Text' }] } } },
    attributes: [], fields: [], rows: [{ id: 1 }], lines: [{ id: 1, titre: 'Point', debut: '2026-12-04T09:00' }], trash: { problem: null }, rights: VISITOR };
  const line = state.lines[0];
  for (const [name, refusal] of Object.entries({ createRefusal: createRefusal(state), moveRefusal: moveRefusal(state, line), timeRefusal: timeRefusal(state, line),
    answerRefusal: answerRefusal(state, line), tagRefusal: tagRefusal(state, line), taskRefusal: taskRefusal(state, line), personRefusal: personRefusal(state, true, [], { line }),
    repeatRefusal: repeatRefusal(state, line), trashRefusal: trashRefusal(state, line) })) {
    assert.equal(refusal, 'rights.readOnly', name);
  }
  const contributor = { ...state, rights: CONTRIBUTOR };
  assert.equal(createRefusal(contributor), null, 'un contributeur crée');
  assert.equal(moveRefusal(contributor, line), null, 'un contributeur déplace');
  assert.equal(trashRefusal(contributor, line), null);
});

// Un lien GFS d'essai : `origins()` rend ce qu'on lui donne, `context()` le rôle de propriétaire.
function fakeLink({ origins = null, owner = undefined, hosted = true, withOrigins = true } = {}) {
  const link = { hosted, asked: 0, answer: origins, context: () => (hosted ? { role: { proprietaire: owner } } : null) };
  if (withOrigins) link.origins = async () => { link.asked += 1; if (link.answer instanceof Error) throw link.answer; return link.answer; };
  return link;
}
const fakeDoc = () => {
  const listeners = {};
  const win = { listeners: {}, addEventListener(type, fn) { this.listeners[type] = fn; } };
  return { visibilityState: 'visible', defaultView: win, listeners, addEventListener(type, fn) { listeners[type] = fn; } };
};

test('l\'hôte des droits : dans GFS, l\'ouverture d\'un agenda demande ses origines ; un changement est dit une fois ; le retour dans la page redemande', async () => {
  const link = fakeLink({ origins: shared('lecture') });
  const doc = fakeDoc();
  const seen = [];
  const host = createRightsHost({ GfsLink: link, doc, onChange: rights => seen.push(rights) });
  assert.equal(host.current(), NO_RIGHTS);
  assert.equal(host.follow(null), null, 'sans agenda : rien n\'est demandé');
  assert.equal(link.asked, 0);
  await host.follow(7);
  assert.deepEqual(host.current(), VISITOR);
  assert.deepEqual(seen, [VISITOR]);
  assert.equal(host.follow(7), null, 'le même agenda : rien de plus');
  link.answer = shared('admin');
  doc.listeners.visibilitychange();
  await host.refresh();
  assert.deepEqual(host.current(), ADMIN, 'la personne a reçu l\'administration entre-temps');
  assert.deepEqual(seen, [VISITOR, ADMIN]);
  await host.refresh();
  assert.equal(seen.length, 2, 'rien de changé : rien de dit');
  doc.defaultView.listeners.focus();
  await host.refresh();
  assert.ok(link.asked >= 4);
  host.follow(null);
  assert.equal(host.current(), NO_RIGHTS, 'l\'agenda fermé : plus de rôle');
});

test('l\'hôte des droits : un GFS d\'avant (sans origins), un refus ou un partage éteint retombent sur le propriétaire que GFS dit, sinon sur rien', async () => {
  const before = createRightsHost({ GfsLink: fakeLink({ withOrigins: false, owner: true }), doc: fakeDoc() });
  await before.follow(7);
  assert.deepEqual(before.current(), OWNER);
  const refused = createRightsHost({ GfsLink: fakeLink({ origins: new Error('GFS_INCONNU'), owner: false }), doc: fakeDoc() });
  await refused.follow(7);
  assert.deepEqual(refused.current(), EDITOR);
  const off = createRightsHost({ GfsLink: fakeLink({ origins: { partage: false, fichiers: [] } }), doc: fakeDoc() });
  await off.follow(7);
  assert.equal(off.current(), NO_RIGHTS, 'ni partage ni propriétaire dit : comme avant');
});

test('l\'hôte des droits, seul : la preuve du propriétaire décide ; une preuve qui échoue laisse le rôle inconnu ; sans preuve, rien n\'est demandé', async () => {
  let proof = true;
  const alone = createRightsHost({ GfsLink: fakeLink({ hosted: false }), ownerProof: async () => proof, doc: fakeDoc() });
  await alone.follow(3);
  assert.deepEqual(alone.current(), OWNER);
  proof = false;
  await alone.refresh();
  assert.deepEqual(alone.current(), EDITOR);
  const failing = createRightsHost({ GfsLink: fakeLink({ hosted: false }), ownerProof: async () => { throw new Error('réseau'); }, doc: fakeDoc() });
  await failing.follow(3);
  assert.equal(failing.current(), NO_RIGHTS);
  const none = createRightsHost({ GfsLink: fakeLink({ hosted: false }), doc: fakeDoc() });
  await none.follow(3);
  assert.equal(none.current(), NO_RIGHTS);
});

test('l\'hôte des droits : deux demandes de suite passent l\'une après l\'autre, la dernière réponse gagne', async () => {
  const answers = [true, false];
  let calls = 0;
  const host = createRightsHost({ GfsLink: fakeLink({ hosted: false }), ownerProof: async () => answers[calls++], doc: fakeDoc() });
  const first = host.follow(3);
  const second = host.refresh();
  await Promise.all([first, second]);
  assert.equal(calls, 2);
  assert.deepEqual(host.current(), EDITOR);
});

// Une page d'essai : sa politique de sécurité, telle que index.html la pose.
const pageWith = policy => ({ querySelector: selector => (selector.includes('Content-Security-Policy') ? { getAttribute: () => policy } : null) });
const POLICY = "default-src 'none'; connect-src 'self' https://grist.numerique.gouv.fr https://docs.getgrist.com https://*.icloud.com; img-src 'self'";

test('allowedOrigins : les origines exactes de connect-src, sans \'self\' ni motif à étoile ; une page sans politique n\'en permet aucune', () => {
  assert.deepEqual(allowedOrigins(pageWith(POLICY)), ['https://grist.numerique.gouv.fr', 'https://docs.getgrist.com']);
  assert.deepEqual(allowedOrigins(pageWith('')), []);
  assert.deepEqual(allowedOrigins({ querySelector: () => null }), []);
  assert.deepEqual(allowedOrigins(null), []);
});

function fakeGrist(baseUrl, token = 'jeton+/=') {
  const calls = [];
  return { calls, docApi: { getAccessToken: async options => { calls.push(options); return { token, baseUrl, ttlMsecs: 1000 }; } } };
}

test('la preuve du propriétaire : 200 aux webhooks du document = propriétaire, 403 = non, autre chose = on ne sait pas ; le jeton part encodé, sans cookie', async () => {
  const grist = fakeGrist('https://grist.numerique.gouv.fr/o/docs/api/docs/abc/');
  for (const [status, expected] of [[200, true], [403, false], [401, null], [500, null], [404, null]]) {
    const asked = [];
    const proof = createOwnerProof({ grist, doc: pageWith(POLICY), fetcher: async (url, options) => { asked.push({ url, options }); return { status }; } });
    assert.equal(await proof(), expected, String(status));
    assert.equal(asked[0].url, 'https://grist.numerique.gouv.fr/o/docs/api/docs/abc/webhooks?auth=jeton%2B%2F%3D');
    assert.deepEqual(asked[0].options, { credentials: 'omit', cache: 'no-store' });
  }
  assert.deepEqual(grist.calls[0], { readOnly: false }, 'le jeton de l\'accès complet, que le widget a déjà');
});

test('la preuve du propriétaire : rien ne part vers un Grist que la politique ne permet pas, ni sans jeton, ni sans l\'API des widgets', async () => {
  let fetched = 0;
  const fetcher = async () => { fetched += 1; return { status: 200 }; };
  assert.equal(await createOwnerProof({ grist: fakeGrist('https://grist.autre.fr/api/docs/abc'), doc: pageWith(POLICY), fetcher })(), null);
  assert.equal(await createOwnerProof({ grist: fakeGrist('pas une adresse'), doc: pageWith(POLICY), fetcher })(), null);
  assert.equal(await createOwnerProof({ grist: fakeGrist('https://docs.getgrist.com/api/docs/abc', null), doc: pageWith(POLICY), fetcher })(), null);
  assert.equal(await createOwnerProof({ grist: {}, doc: pageWith(POLICY), fetcher })(), null);
  assert.equal(await createOwnerProof({ grist: fakeGrist('https://docs.getgrist.com/api/docs/abc'), doc: pageWith(''), fetcher })(), null);
  assert.equal(fetched, 0);
  assert.equal(await createOwnerProof({ grist: fakeGrist('https://docs.getgrist.com/api/docs/abc'), doc: pageWith(POLICY), fetcher })(), true);
  assert.equal(fetched, 1);
});

// Les groupes que les propriétaires cochent pour un agenda (« Qui administre cet agenda ? », app/rights/groups.js) : la cellule `Admins` que Grist montre ou cache.
const BY_GROUP = { role: 'admin', source: 'groups' };
const NOT_IN_GROUP = { role: 'contributor', source: 'groups' };

test('rightsOf : une cellule Admins montrée dit l\'administration, cachée dit « contributeur » ; le propriétaire prouvé et le partage de GFS passent avant', () => {
  assert.deepEqual(rightsOf({ agendaId: 7, admins: 'listed' }), BY_GROUP, 'sans preuve du propriétaire (un autre hôte que la DINUM) : la cellule suffit');
  assert.deepEqual(rightsOf({ agendaId: 7, admins: 'hidden' }), NOT_IN_GROUP);
  assert.deepEqual(rightsOf({ agendaId: 7, owner: false, admins: 'listed' }), BY_GROUP, 'un éditeur membre d\'un groupe coché');
  assert.deepEqual(rightsOf({ agendaId: 7, owner: false, admins: 'hidden' }), NOT_IN_GROUP);
  assert.deepEqual(rightsOf({ agendaId: 7, owner: true, admins: 'listed' }), OWNER);
  assert.deepEqual(rightsOf({ agendaId: 7, owner: false, admins: null }), EDITOR, 'un agenda sans groupe : les propriétaires, comme avant');
  assert.deepEqual(rightsOf({ origins: shared('lecture'), agendaId: 7, admins: 'listed' }), VISITOR);
  assert.equal(rightsOf({ agendaId: null, admins: 'listed' }), NO_RIGHTS);
  assert.equal(adminRefusal(NOT_IN_GROUP), 'rights.groupsOnly');
  assert.equal(adminRefusal(BY_GROUP), null);
  assert.equal(byRoles(BY_GROUP), false, 'une seule colonne « Pour tous »');
  assert.ok(TEXTS['rights.groupsOnly'].fr.includes('Qui administre cet agenda ?'));
});

test('l\'hôte des droits suit la cellule Admins de l\'agenda ouvert, relue à chaque lecture, sans rien redemander ; un autre agenda l\'oublie', async () => {
  const host = createRightsHost({ GfsLink: fakeLink({ withOrigins: false, hosted: false }), doc: fakeDoc() });
  await host.follow(7, 'hidden');
  assert.deepEqual(host.current(), NOT_IN_GROUP);
  assert.equal(host.owner(), null);
  assert.equal(host.follow(7, 'listed'), null, 'le même agenda : rien n\'est redemandé');
  assert.deepEqual(host.current(), BY_GROUP, 'un propriétaire a coché le groupe de la personne');
  host.follow(7, null);
  assert.equal(host.current(), NO_RIGHTS, 'plus de colonne : rien de sûr');
  await host.follow(8, 'hidden');
  assert.deepEqual(host.current(), NOT_IN_GROUP);
  host.follow(null, 'listed');
  assert.equal(host.current(), NO_RIGHTS, 'hors agenda, la cellule ne compte pas');
  const owner = createRightsHost({ GfsLink: { hosted: false, context: () => null }, ownerProof: async () => true, doc: fakeDoc() });
  await owner.follow(7, 'hidden');
  assert.equal(owner.owner(), true);
  assert.deepEqual(owner.current(), OWNER);
});
