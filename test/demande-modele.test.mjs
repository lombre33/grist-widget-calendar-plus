// Consigne 028 de GFS : les événements qu'une autre app (Board+) demande à Calendrier+ de créer. Ici, les règles seules (app/demande/demande-model.js), sans Grist ni DOM : les dates
// comme la bulle de création les écrirait, l'agenda de chaque événement, les cellules du lieu et de la note, la forme de la réponse. L'écriture de bout en bout est dans
// test/demande-hote.test.mjs, puis mesurée dans un vrai Grist (test/grist/essai-demande.cjs) et dans le labo de GFS (test/gfs/run-calendrier-demande.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTION, CODES, REASON_MAX, agendasNamed, cellsOf, defaultAgenda, failureOf, momentsOf, planAgendas, refusedItem, replyOf } from '../app/demande/demande-model.js';
import { DEMANDE_TEXTS } from '../app/demande/demande-texts.js';
import { TEXTS } from '../app/texts.js';
import { I18n } from '../kit/js/i18n.js';

const col = (id, type, extra = {}) => ({ id, label: id, type, isFormula: false, choices: [], ...extra });
const AGENDAS = [{ id: 1, name: 'Équipe' }, { id: 2, name: 'Congés' }, { id: 3, name: 'Direction' }];

test('les dates : une journée entière finit le dernier jour compris, sans fin elle dure un jour', () => {
  assert.deepEqual(momentsOf({ debut: '2026-12-28', fin: '2026-12-31' }), { debut: '2026-12-28', fin: '2026-12-31' }, 'du 28 au 31 : la fin est le 31, pas le 1er');
  assert.deepEqual(momentsOf({ debut: '2026-12-03' }), { debut: '2026-12-03', fin: '2026-12-03' });
  assert.deepEqual(momentsOf({ debut: '2026-12-03', fin: '2026-12-03' }), { debut: '2026-12-03', fin: '2026-12-03' });
});

test('les dates : avec des heures, la fin donnée est gardée ; sans fin, une heure comme la bulle, même après minuit ; une fin égale au début vaut « sans fin »', () => {
  assert.deepEqual(momentsOf({ debut: '2026-12-02T09:00', fin: '2026-12-02T10:30' }), { debut: '2026-12-02T09:00', fin: '2026-12-02T10:30' });
  assert.deepEqual(momentsOf({ debut: '2026-12-03T14:00' }), { debut: '2026-12-03T14:00', fin: '2026-12-03T15:00' });
  assert.deepEqual(momentsOf({ debut: '2026-12-24T23:30' }), { debut: '2026-12-24T23:30', fin: '2026-12-25T00:30' }, 'la fin tombe le lendemain');
  assert.deepEqual(momentsOf({ debut: '2026-12-31T23:00' }), { debut: '2026-12-31T23:00', fin: '2027-01-01T00:00' }, 'et d\'une année à l\'autre');
  assert.deepEqual(momentsOf({ debut: '2026-12-03T14:00', fin: '2026-12-03T14:00' }), { debut: '2026-12-03T14:00', fin: '2026-12-03T15:00' });
  assert.deepEqual(momentsOf({ debut: '2026-12-03T22:00', fin: '2026-12-04T02:00' }), { debut: '2026-12-03T22:00', fin: '2026-12-04T02:00' }, 'une soirée qui passe minuit garde sa fin');
});

test('l\'agenda par son nom : le nom exact d\'abord, sinon sans tenir compte des majuscules ; deux du même nom se disent', () => {
  assert.deepEqual(agendasNamed('Équipe', AGENDAS).map(a => a.id), [1]);
  assert.deepEqual(agendasNamed('  équipe ', AGENDAS).map(a => a.id), [1], 'espaces et majuscules');
  assert.deepEqual(agendasNamed('Equipe', AGENDAS), [], 'un accent manquant n\'est pas le même agenda');
  assert.deepEqual(agendasNamed('Inconnu', AGENDAS), []);
  const twice = [...AGENDAS, { id: 4, name: 'équipe' }];
  assert.deepEqual(agendasNamed('Équipe', twice).map(a => a.id), [1], 'le nom exact l\'emporte sur l\'autre casse');
  assert.deepEqual(agendasNamed('ÉQUIPE', twice).map(a => a.id), [1, 4], 'sans exact, les deux se disent');
});

test('l\'agenda par défaut : celui qui est ouvert s\'il accepte l\'écriture, sinon le premier où l\'on peut écrire, sinon aucun', () => {
  assert.equal(defaultAgenda(AGENDAS)?.id, 1);
  assert.equal(defaultAgenda(AGENDAS, { openId: 2 })?.id, 2);
  assert.equal(defaultAgenda(AGENDAS, { openId: 2, writable: a => a.id !== 2 })?.id, 1, 'l\'agenda ouvert est en lecture seule : le premier qui s\'écrit');
  assert.equal(defaultAgenda(AGENDAS, { writable: a => a.id === 3 })?.id, 3, 'les deux premiers sont en lecture seule');
  assert.equal(defaultAgenda(AGENDAS, { writable: () => false }), null);
  assert.equal(defaultAgenda([]), null);
});

test('chaque événement va dans son agenda : nommé, sinon celui par défaut ; inconnu, ambigu ou en lecture seule, il est refusé avec son code', () => {
  const events = [{ titre: 'a' }, { titre: 'b', agenda: 'Congés' }, { titre: 'c', agenda: 'Nulle part' }, { titre: 'd', agenda: 'Direction' }, { titre: 'e', agenda: 'équipe' }];
  const plan = planAgendas(events, AGENDAS, { writable: agenda => agenda.id !== 3 });
  assert.deepEqual([...plan.groups].map(([id, items]) => [id, items.map(item => item.index)]), [[1, [0, 4]], [2, [1]]]);
  assert.deepEqual(plan.refused.get(2), { code: CODES.missing, key: 'demande.agendaUnknown', vars: { name: 'Nulle part' } }, 'jamais un agenda créé à sa place');
  assert.deepEqual(plan.refused.get(3), { code: CODES.access, key: 'demande.agendaReadOnly', vars: { name: 'Direction' } });
  assert.equal(CODES.access, 'GFS_ACCES');
  assert.equal(CODES.missing, 'GFS_INTROUVABLE');
  const twice = planAgendas([{ titre: 'x', agenda: 'Équipe' }], [...AGENDAS, { id: 4, name: 'Équipe' }]);
  assert.deepEqual(twice.refused.get(0), { code: CODES.refused, key: 'demande.agendaTwice', vars: { name: 'Équipe' } });
  assert.equal(twice.groups.size, 0, 'rien n\'est deviné entre deux agendas du même nom');
  const none = planAgendas([{ titre: 'x' }], AGENDAS, { writable: () => false });
  assert.deepEqual(none.refused.get(0), { code: CODES.access, key: 'demande.noWritable', vars: {} });
  assert.equal(planAgendas([{ titre: 'x' }], [], {}).refused.size, 1, 'sans aucun agenda (l\'hôte en crée un avant), l\'événement n\'a pas où aller');
});

test('le lieu : une colonne Texte le prend tel quel ; un Choix ou une Référence doit le connaître ; l\'agenda qui limite ses choix ne l\'offre pas toujours', () => {
  const mapping = { place: 'Place', description: 'Description' };
  const base = { name: 'Équipe', mapping };
  const text = cellsOf({ titre: 'x', lieu: '  Salle 3 ' }, { ...base, columns: [col('Place', 'Text')] });
  assert.deepEqual(text, { values: { Place: 'Salle 3' } });
  const choice = col('Place', 'Choice', { choices: [{ value: 'Salle 3' }, { value: 'Salle 4' }] });
  assert.deepEqual(cellsOf({ titre: 'x', lieu: 'salle 4' }, { ...base, columns: [choice] }), { values: { Place: 'Salle 4' } }, 'la casse se rattrape, le choix écrit est celui de la liste');
  assert.deepEqual(cellsOf({ titre: 'x', lieu: 'Salle 9' }, { ...base, columns: [choice] }).refusal, { code: CODES.missing, key: 'demande.placeUnknown', vars: { place: 'Salle 9', name: 'Équipe' } });
  const ref = col('Place', 'Ref:Lieux');
  const labels = new Map([['Place', new Map([[7, 'Vauban'], [8, 'Turgot']])]]);
  assert.deepEqual(cellsOf({ titre: 'x', lieu: 'Vauban' }, { ...base, columns: [ref], labels }), { values: { Place: 7 } }, 'le numéro de la ligne du lieu, jamais son nom');
  assert.deepEqual(cellsOf({ titre: 'x', lieu: 'turgot' }, { ...base, columns: [col('Place', 'RefList:Lieux')], labels }), { values: { Place: [8] } });
  assert.equal(cellsOf({ titre: 'x', lieu: 'Colbert' }, { ...base, columns: [ref], labels }).refusal.code, CODES.missing, 'un lieu absent de la table n\'est pas créé');
  assert.equal(cellsOf({ titre: 'x', lieu: 'Turgot' }, { ...base, columns: [ref], labels, allowed: new Map([['Place', new Set([7])]]) }).refusal.key, 'demande.placeUnknown', 'les salles que l\'agenda offre seulement');
  assert.deepEqual(cellsOf({ titre: 'x', lieu: 'Vauban' }, { ...base, columns: [ref], labels, allowed: new Map([['Place', new Set([7])]]) }), { values: { Place: 7 } });
});

test('le lieu et la note : jamais une colonne absente, à formule ou d\'un autre type ; un événement sans l\'un ni l\'autre n\'écrit rien d\'autre que ses dates', () => {
  const mapping = { place: 'Place', description: 'Description' };
  const base = { name: 'Équipe', mapping };
  assert.deepEqual(cellsOf({ titre: 'x' }, { ...base, columns: [] }), { values: {} });
  assert.deepEqual(cellsOf({ titre: 'x', lieu: 'Salle' }, { ...base, columns: [] }).refusal, { code: CODES.refused, key: 'demande.noPlaceColumn', vars: { name: 'Équipe' } });
  assert.equal(cellsOf({ titre: 'x', lieu: 'Salle' }, { ...base, columns: [col('Place', 'Text', { isFormula: true })] }).refusal.key, 'demande.noPlaceColumn', 'une formule n\'est jamais écrite');
  assert.equal(cellsOf({ titre: 'x', lieu: 'Salle' }, { ...base, columns: [col('Place', 'Numeric')] }).refusal.key, 'demande.noPlaceColumn');
  assert.deepEqual(cellsOf({ titre: 'x', note: 'Apporter le plan' }, { ...base, columns: [col('Description', 'Text')] }), { values: { Description: 'Apporter le plan' } });
  assert.deepEqual(cellsOf({ titre: 'x', note: 'n' }, { ...base, columns: [] }).refusal, { code: CODES.refused, key: 'demande.noNoteColumn', vars: { name: 'Équipe' } });
  assert.equal(cellsOf({ titre: 'x', note: 'n' }, { ...base, columns: [col('Description', 'Text', { isFormula: true })] }).refusal.key, 'demande.noNoteColumn');
  assert.equal(cellsOf({ titre: 'x', note: 'n' }, { ...base, columns: [col('Description', 'Int')] }).refusal.key, 'demande.noNoteColumn');
  const both = cellsOf({ titre: 'x', lieu: 'Salle 3', note: 'n' }, { ...base, columns: [col('Place', 'Text'), col('Description', 'Text')] });
  assert.deepEqual(both, { values: { Place: 'Salle 3', Description: 'n' } });
});

test('un échec d\'écriture : un refus de droits de Grist dit GFS_ACCES, le reste GFS_ECHEC avec le mot de Grist quand l\'app ne sait pas le nommer', () => {
  assert.deepEqual(failureOf(new Error('[Sandbox] access denied'), 'Équipe').refusal, { code: CODES.access, key: 'demande.refusedByGrist', vars: { name: 'Équipe' } });
  const other = failureOf(new Error('quelque chose d\'imprévu'), 'Équipe');
  assert.equal(other.refusal.code, CODES.failed);
  assert.equal(other.detail, 'quelque chose d\'imprévu');
  assert.equal(failureOf(new Error('écriture refusée : agenda.none'), 'Équipe').detail, null, 'une clé de l\'app se dit sans détail');
});

test('la réponse : un élément par événement, dans l\'ordre, le numéro en texte ; une raison tient en 300 signes', () => {
  const reply = replyOf({ created: [{ index: 2, id: 41, agenda: 'Équipe' }, { index: 0, id: 40 }], refused: [{ index: 1, code: 'GFS_ACCES', raison: 'Lecture seule' }] });
  assert.deepEqual(reply, { crees: [{ index: 0, id: '40' }, { index: 2, id: '41', agenda: 'Équipe' }], refuses: [{ index: 1, code: 'GFS_ACCES', raison: 'Lecture seule' }] });
  assert.deepEqual(replyOf(), { crees: [], refuses: [] });
  const t = (key, vars) => `${key}:${vars.name}`;
  assert.deepEqual(refusedItem(t, 3, { code: 'GFS_INTROUVABLE', key: 'k', vars: { name: 'Z' } }), { index: 3, code: 'GFS_INTROUVABLE', raison: 'k:Z' });
  assert.equal(refusedItem(() => 'x'.repeat(500), 0, { code: 'GFS_ECHEC', key: 'k', vars: {} }).raison.length, REASON_MAX);
  assert.equal(refusedItem(() => 'Échec', 0, { code: 'GFS_ECHEC', key: 'k', vars: {} }, 'détail').raison, 'Échec (détail)');
  assert.equal(ACTION, 'evenement.creer');
});

test('les phrases du refus : en français et en anglais, chaque variable est remplie, aucune ne dépasse 300 signes', () => {
  const vars = { name: 'Équipe de direction', place: 'Salle des fêtes' };
  for (const language of ['fr', 'en']) {
    I18n.add(TEXTS);
    I18n.setLanguage(language);
    for (const key of Object.keys(DEMANDE_TEXTS)) {
      const text = I18n.t(key, vars);
      assert.ok(text && !text.includes('{') && !text.includes('undefined') && text.length <= REASON_MAX, `${key} (${language}) : ${text}`);
      assert.ok(DEMANDE_TEXTS[key].fr && DEMANDE_TEXTS[key].en, key);
    }
  }
  I18n.setLanguage('fr');
});
