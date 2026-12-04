// Les images et les PDF de la fenêtre « Exporter », fabriqués par Publipostage+ dans GFS (consigne 016 de GFS, contrats 5.4 point 20, kit 0.45.0) : les appels qu'elle prépare
// (fabrication-plan.js : le modèle, les numéros de ligne, la période et son libellé, un appel par mois pour l'image d'un trimestre), leur envoi l'un après l'autre avec un faux
// `GfsLink` (fabrication.js : le téléchargement, la copie du modèle de la personne gardée chez GFS, « Modifier le modèle ») et la phrase d'un échec (pp-section.js).
// La fenêtre se mesure dans le navigateur (test/navigateur/export-pp.test.mjs) ; GFS rejoue la mesure avec les deux vraies apps quand Publipostage+ a fait sa consigne 123.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FILES_MAX, LINES_MAX, MODELS, PP_APP, linkedInModel, monthsOf, planCalls, planProblem, planProgramme, programmeProblem, rowIdsOf } from '../app/export/fabrication-plan.js';
import { MODELS_KEY, createPpExport, plainFileName } from '../app/export/fabrication.js';
import { failureText } from '../app/export/pp-section.js';
import { fabricationArgs } from '../kit/js/fabrication-message.js';
import { createI18n } from '../kit/js/i18n.js';
import { TEXTS } from '../app/texts.js';

const line = (id, debut, fin = debut) => ({ id, titre: `Événement ${id}`, debut, fin });
const LINES = [
  line(1, '2026-10-05T10:00'), line(2, '2026-11-28T09:00', '2026-12-02T18:00'), line(3, '2026-12-02T10:00'), line(4, '2026-12-15'),
  { ...line('5@2026-12-10', '2026-12-10T08:00'), occurrence: '2026-12-10', serie: { id: 5, debut: '2026-12-03T08:00', fin: '2026-12-03T09:00' } },
  { ...line('5@2026-12-17', '2026-12-17T08:00'), occurrence: '2026-12-17', serie: { id: 5, debut: '2026-12-03T08:00', fin: '2026-12-03T09:00' } },
  line('Salles:3', '2026-12-04T10:00'), line('feed-1:1', '2026-12-05T10:00'),
];
const i18n = language => { const one = createI18n({ strings: TEXTS, white: false }); one.setLanguage(language); return (key, vars) => one.t(key, vars); };

test('les numéros de ligne : ceux de la table, une fois chacun ; une occurrence compte pour sa série ; ni les tables superposées ni les agendas en lien', () => {
  assert.deepEqual(rowIdsOf(LINES), [1, 2, 3, 4, 5]);
  assert.deepEqual(rowIdsOf([]), []);
  assert.deepEqual(rowIdsOf([{ id: 0 }, { id: -2 }, { id: 1.5 }, null, { id: '7' }]), [], 'jamais un numéro que GFS refuserait');
});

test('le modèle LinkedIn : la semaine pour une semaine ou sept jours au plus, le mois sinon ; les quatre modèles du catalogue', () => {
  assert.deepEqual(MODELS, { semaine: 'agenda-linkedin-semaine', mois: 'agenda-linkedin-mois', detail: 'agenda-pdf-detaille', programme: 'agenda-programme' });
  assert.equal(PP_APP, 'publipostage');
  assert.equal(linkedInModel('semaine', { from: '2026-11-30', to: '2026-12-06' }), MODELS.semaine);
  assert.equal(linkedInModel('mois', { from: '2026-12-01', to: '2026-12-31' }), MODELS.mois);
  assert.equal(linkedInModel('trimestre', { from: '2026-10-01', to: '2026-12-31' }), MODELS.mois);
  assert.equal(linkedInModel('dates', { from: '2026-12-03', to: '2026-12-09' }), MODELS.semaine, 'sept jours');
  assert.equal(linkedInModel('dates', { from: '2026-12-03', to: '2026-12-10' }), MODELS.mois, 'huit jours');
  assert.equal(linkedInModel('dates', null), MODELS.mois);
});

test('les mois d\'une période, coupés à ses bornes', () => {
  assert.deepEqual(monthsOf({ from: '2026-10-01', to: '2026-12-31' }), [{ from: '2026-10-01', to: '2026-10-31' }, { from: '2026-11-01', to: '2026-11-30' }, { from: '2026-12-01', to: '2026-12-31' }]);
  assert.deepEqual(monthsOf({ from: '2026-12-15', to: '2027-01-10' }), [{ from: '2026-12-15', to: '2026-12-31' }, { from: '2027-01-01', to: '2027-01-10' }]);
  assert.equal(monthsOf({ from: '2026-01-01', to: '2026-12-31' }).length, 12);
});

test('l\'image du mois : un appel, le modèle du mois, en PNG, les lignes du mois, « Décembre 2026 » ; la forme que GFS accepte', () => {
  const calls = planCalls({ format: 'image', kind: 'mois', range: { from: '2026-12-01', to: '2026-12-31' }, lines: LINES, language: 'fr', name: 'Innovation' });
  assert.deepEqual(calls, [{ modele: MODELS.mois, format: 'png', lignes: [2, 3, 4, 5], periode: { du: '2026-12-01', au: '2026-12-31', libelle: 'Décembre 2026' }, nom: 'Innovation Décembre 2026' }]);
  assert.ok(fabricationArgs({ app: PP_APP, table: 'Calendrier_Events', ...calls[0] }), 'le kit la laisse partir');
  assert.equal(planProblem(calls), null);
});

test('l\'image de la semaine : le modèle de la semaine, son libellé ; en anglais aussi', () => {
  const range = { from: '2026-11-30', to: '2026-12-06' };
  const [fr] = planCalls({ format: 'image', kind: 'semaine', range, lines: LINES, language: 'fr' });
  assert.equal(fr.modele, MODELS.semaine);
  assert.deepEqual(fr.periode, { du: '2026-11-30', au: '2026-12-06', libelle: '30 nov. – 6 décembre 2026 · S49' });
  assert.equal(fr.nom, '30 nov. – 6 décembre 2026 · S49', 'sans agenda, le nom est la période');
  assert.deepEqual(fr.lignes, [2, 3]);
  const [en] = planCalls({ format: 'image', kind: 'mois', range: { from: '2026-12-01', to: '2026-12-31' }, lines: LINES, language: 'en' });
  assert.equal(en.periode.libelle, 'December 2026');
});

test('l\'image d\'un trimestre : un appel par mois, dans l\'ordre, chacun avec son mois et ses lignes ; un mois sans événement de la table ne fait pas d\'image', () => {
  const calls = planCalls({ format: 'image', kind: 'trimestre', range: { from: '2026-10-01', to: '2026-12-31' }, lines: LINES, language: 'fr', name: 'Agenda' });
  assert.deepEqual(calls.map(c => [c.modele, c.format, c.periode, c.lignes, c.nom]), [
    [MODELS.mois, 'png', { du: '2026-10-01', au: '2026-10-31', libelle: 'Octobre 2026' }, [1], 'Agenda Octobre 2026'],
    [MODELS.mois, 'png', { du: '2026-11-01', au: '2026-11-30', libelle: 'Novembre 2026' }, [2], 'Agenda Novembre 2026'],
    [MODELS.mois, 'png', { du: '2026-12-01', au: '2026-12-31', libelle: 'Décembre 2026' }, [2, 3, 4, 5], 'Agenda Décembre 2026'],
  ], 'un événement sur deux mois est dans les deux images');
  const withoutOctober = planCalls({ format: 'image', kind: 'trimestre', range: { from: '2026-10-01', to: '2026-12-31' }, lines: LINES.slice(1), language: 'fr' });
  assert.deepEqual(withoutOctober.map(c => c.periode.libelle), ['Novembre 2026', 'Décembre 2026']);
  const year = planCalls({ format: 'image', kind: 'annee', range: { from: '2026-01-01', to: '2026-12-31' }, lines: LINES, language: 'fr' });
  assert.equal(year.length, 3, 'une année : les mois qui ont des événements');
  for (const call of [...calls, ...year]) assert.ok(fabricationArgs({ app: PP_APP, table: 'T', ...call }));
});

test('des dates sur plusieurs mois : un appel par mois, les bouts coupés aux dates et nommés par elles ; dans un seul mois, un appel', () => {
  const calls = planCalls({ format: 'image', kind: 'dates', range: { from: '2026-11-15', to: '2026-12-10' }, lines: LINES, language: 'fr' });
  assert.deepEqual(calls.map(c => c.periode), [
    { du: '2026-11-15', au: '2026-11-30', libelle: '15 – 30 novembre 2026' },
    { du: '2026-12-01', au: '2026-12-10', libelle: '1 – 10 décembre 2026' },
  ]);
  const one = planCalls({ format: 'image', kind: 'dates', range: { from: '2026-12-03', to: '2026-12-18' }, lines: LINES, language: 'fr' });
  assert.equal(one.length, 1);
  assert.equal(one[0].modele, MODELS.mois);
  assert.equal(one[0].periode.libelle, '3 – 18 décembre 2026');
});

test('le PDF : toujours un seul appel (la pagination est celle du modèle) ; le PDF détaillé : son modèle et « détaillé » dans le nom', () => {
  const quarter = { from: '2026-10-01', to: '2026-12-31' };
  assert.deepEqual(planCalls({ format: 'pdf', kind: 'trimestre', range: quarter, lines: LINES, language: 'fr', name: 'Agenda' }),
    [{ modele: MODELS.mois, format: 'pdf', lignes: [1, 2, 3, 4, 5], periode: { du: '2026-10-01', au: '2026-12-31', libelle: '4e trimestre 2026' }, nom: 'Agenda 4e trimestre 2026' }]);
  assert.equal(planCalls({ format: 'pdf', kind: 'semaine', range: { from: '2026-11-30', to: '2026-12-06' }, lines: LINES, language: 'fr' })[0].modele, MODELS.semaine);
  const [detail] = planCalls({ format: 'detail', kind: 'mois', range: { from: '2026-12-01', to: '2026-12-31' }, lines: LINES, language: 'fr', name: 'Agenda', detailTag: 'détaillé' });
  assert.deepEqual([detail.modele, detail.format, detail.nom], [MODELS.detail, 'pdf', 'Agenda Décembre 2026 détaillé']);
  assert.ok(fabricationArgs({ app: PP_APP, table: 'T', ...detail }));
  assert.deepEqual(planCalls({ format: 'ics', kind: 'mois', range: quarter, lines: LINES, language: 'fr' }), [], 'le .ics n\'est pas de Publipostage+');
  assert.deepEqual(planCalls({ format: 'image', kind: 'dates', range: null, lines: LINES, language: 'fr' }), [], 'une date manque');
});

test('ce qui ne peut pas partir : aucune ligne de la table, plus de douze images, plus de 5 000 lignes ; un nom de 120 signes au plus', () => {
  const december = { from: '2026-12-01', to: '2026-12-31' };
  assert.equal(planProblem(planCalls({ format: 'image', kind: 'mois', range: december, lines: LINES.slice(6), language: 'fr' })), 'export.ppNoRows', 'seulement des tables superposées et des agendas en lien');
  assert.equal(planProblem([]), 'export.ppNoRows');
  const monthly = Array.from({ length: FILES_MAX + 1 }, (_, i) => line(i + 1, `${2025 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}-10`));
  assert.equal(planProblem(planCalls({ format: 'image', kind: 'dates', range: { from: '2025-01-01', to: '2026-12-31' }, lines: monthly, language: 'fr' })), 'export.ppTooLong');
  assert.equal(planProblem(planCalls({ format: 'pdf', kind: 'dates', range: { from: '2025-01-01', to: '2026-12-31' }, lines: monthly, language: 'fr' })), null, 'un PDF : un seul fichier');
  const many = Array.from({ length: LINES_MAX + 1 }, (_, i) => line(i + 1, '2026-12-10'));
  assert.equal(planProblem(planCalls({ format: 'pdf', kind: 'mois', range: december, lines: many, language: 'fr' })), 'export.ppTooMany');
  assert.equal(planCalls({ format: 'image', kind: 'mois', range: december, lines: LINES, language: 'fr', name: 'x'.repeat(200) })[0].nom.length, 120);
});

test('le programme d\'un macro-événement : la table des macros et la seule ligne de la macro cochée, en PDF, ses dates ; la période du calendrier n\'y est pour rien', () => {
  const picked = { colId: 'Macro', label: 'Macro-événement', item: { id: 2, name: 'Semaine de l\'innovation', start: '2026-11-23', end: '2026-11-27', place: 'Bordeaux' } };
  const where = { tableId: 'Calendrier_Events', target: 'Calendrier_Macros' };
  assert.equal(programmeProblem(picked, where), null);
  const calls = planProgramme(picked, { language: 'fr', nom: 'Programme Semaine de l\'innovation' });
  assert.deepEqual(calls, [{ modele: 'agenda-programme', format: 'pdf', table: 'Calendrier_Macros', lignes: [2],
    periode: { du: '2026-11-23', au: '2026-11-27', libelle: '23–27 nov. 2026' }, nom: 'Programme Semaine de l\'innovation' }]);
  assert.ok(fabricationArgs({ app: PP_APP, ...calls[0] }), 'le kit la laisse partir');
  assert.equal(planProblem(calls), null);
  assert.match(planProgramme(picked, { language: 'en', nom: 'x' })[0].periode.libelle, /^Nov 23\s*–\s*27, 2026$/, 'dans la langue de l\'app (Intl met des espaces fines)');
  assert.equal(programmeProblem(null, where), 'export.programmeNone', 'aucune macro cochée seule');
  assert.equal(programmeProblem({ colId: 'Macro', item: null }, where), 'export.programmeNone');
  assert.equal(programmeProblem(picked, { tableId: 'Evenements', target: 'Calendrier_Macros' }), 'export.programmeOther', 'le modèle lit les événements d\'un agenda');
  assert.equal(programmeProblem({ ...picked, colId: 'TempsFort' }, where), 'export.programmeOther', 'et leur Référence « Macro »');
  assert.equal(programmeProblem(picked, { tableId: 'Calendrier_Events', target: 'Salons' }), 'export.programmeOther', 'une macro d\'une table à soi');
  assert.deepEqual(planProgramme(null, { language: 'fr' }), []);
});

// Un faux lien avec GFS : `fabriquer` répond par `answers` (une fonction de la demande, ou une erreur à lever), garde chaque demande ; l'espace de la personne est une Map.
function fakeLink({ hosted = true, answers = () => ({}), withCall = true } = {}) {
  const storage = new Map();
  const link = {
    asked: [], opened: [], storage, hosted,
    context: () => (hosted ? { app: 'calendrier' } : null),
    storageGet: key => (storage.has(key) ? storage.get(key) : null),
    storageSet: (key, value) => { if (value === null) storage.delete(key); else storage.set(key, value); return true; },
    async openFile(file) { link.opened.push(file); if (link.openError) throw link.openError; return true; },
  };
  if (withCall) {
    link.fabriquer = async demande => {
      link.asked.push(structuredClone(demande));
      const answer = await answers(demande, link.asked.length);
      if (answer instanceof Error) throw answer;
      return answer;
    };
  }
  return link;
}
const gfsError = (code, message = code) => Object.assign(new Error(message), { code });
const file = name => new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], name, { type: 'image/png' });
const copy = id => ({ app: 'publipostage', id, type: 'modele' });
const CALL = { modele: MODELS.mois, format: 'png', lignes: [2, 3], periode: { du: '2026-12-01', au: '2026-12-31', libelle: 'Décembre 2026' }, nom: 'Agenda Décembre 2026' };

test('hors de GFS, ou d\'un GFS sans l\'appel : rien ne part, la raison « Dans GFS seulement » ; dans GFS, les formats peuvent partir', () => {
  const save = () => assert.fail('rien ne se télécharge');
  assert.equal(createPpExport({ GfsLink: fakeLink({ hosted: false }), table: () => 'T', save }).problem(), 'export.ppGfs');
  assert.equal(createPpExport({ GfsLink: null, table: () => 'T', save }).problem(), 'export.ppGfs');
  assert.equal(createPpExport({ GfsLink: fakeLink({ withCall: false }), table: () => 'T', save }).problem(), 'export.ppGfs', 'un kit sans fabriquer');
  assert.equal(createPpExport({ GfsLink: fakeLink(), table: () => 'T', save }).problem(), null);
});

test('un fichier : l\'appel porte l\'app, le modèle, le format, la table, les numéros, la période et le nom ; le fichier rendu part au téléchargement sous le nom de GFS, en lettres simples', async () => {
  const link = fakeLink({ answers: () => ({ fichier: file('Agenda Décembre 2026.png'), nom: 'Agenda Décembre 2026.png', type: 'png', modele: copy('41') }) });
  const saved = [];
  const pp = createPpExport({ GfsLink: link, table: () => 'Calendrier_Events', save: (fichier, nom) => saved.push([fichier.type, nom]) });
  const steps = [];
  assert.deepEqual(await pp.make([CALL], step => steps.push(step)), ['Agenda-Decembre-2026.png']);
  assert.deepEqual(link.asked, [{ app: 'publipostage', modele: MODELS.mois, format: 'png', table: 'Calendrier_Events', lignes: [2, 3], periode: CALL.periode, nom: 'Agenda Décembre 2026' }]);
  assert.deepEqual(saved, [['image/png', 'Agenda-Decembre-2026.png']], 'Chromium nomme « download » un fichier aux lettres accentuées');
  assert.deepEqual(steps.map(s => [s.index, s.total]), [[0, 1]]);
});

test('un appel qui dit sa table (le programme) l\'envoie à la place de la table lue', async () => {
  const link = fakeLink({ answers: () => ({ fichier: file('p.pdf'), nom: 'Programme.pdf', modele: copy('8') }) });
  const pp = createPpExport({ GfsLink: link, table: () => 'Calendrier_Events', save: () => {} });
  await pp.make([{ ...CALL, modele: MODELS.programme, format: 'pdf', table: 'Calendrier_Macros', lignes: [2] }]);
  assert.deepEqual([link.asked[0].table, link.asked[0].lignes, link.asked[0].modele], ['Calendrier_Macros', [2], 'agenda-programme']);
  assert.deepEqual(pp.model(MODELS.programme), copy('8'));
});

test('la copie du modèle : gardée dans l\'espace de la personne chez GFS, redonnée à l\'appel suivant (le PDF prend la même), ouverte par « Modifier le modèle »', async () => {
  const link = fakeLink({ answers: demande => ({ fichier: file('x.png'), nom: `x.${demande.format}`, type: demande.format, modele: copy('41') }) });
  const pp = createPpExport({ GfsLink: link, table: () => 'T', save: () => {} });
  assert.equal(pp.model(MODELS.mois), null, 'pas encore de copie : « Modifier le modèle » grisé');
  await pp.make([CALL]);
  assert.deepEqual(pp.model(MODELS.mois), copy('41'));
  assert.deepEqual(JSON.parse(link.storage.get(MODELS_KEY)), { [MODELS.mois]: copy('41') }, 'une clé de stockage de GFS (5.3), aucun réglage de la vue');
  await pp.make([{ ...CALL, format: 'pdf' }]);
  assert.equal(link.asked[1].modele, '41', 'l\'appel suivant redonne l\'identifiant de la copie : la personne retrouve son modèle modifié');
  assert.equal(pp.model(MODELS.detail), null, 'chaque modèle du catalogue a sa copie');
  assert.equal(await pp.edit(MODELS.mois), true);
  assert.deepEqual(link.opened, [copy('41')]);
  assert.equal(await pp.edit(MODELS.detail), false, 'sans copie, rien ne s\'ouvre');
  const again = createPpExport({ GfsLink: link, table: () => 'T', save: () => {} });
  assert.deepEqual(again.model(MODELS.mois), copy('41'), 'une page rouverte la retrouve');
});

test('une copie que Publipostage+ ne trouve plus : oubliée, l\'appel repart une fois du modèle du catalogue ; « Modifier le modèle » d\'une copie disparue l\'oublie', async () => {
  const link = fakeLink({ answers: demande => (demande.modele === 'disparu' ? gfsError('GFS_INTROUVABLE', 'Ce modèle n\'existe pas.') : { fichier: file('a.png'), nom: 'a.png', modele: copy('52') }) });
  link.storage.set(MODELS_KEY, JSON.stringify({ [MODELS.mois]: copy('disparu') }));
  const pp = createPpExport({ GfsLink: link, table: () => 'T', save: () => {} });
  assert.deepEqual(await pp.make([CALL]), ['a.png']);
  assert.deepEqual(link.asked.map(a => a.modele), ['disparu', MODELS.mois]);
  assert.deepEqual(pp.model(MODELS.mois), copy('52'));
  link.openError = gfsError('GFS_INTROUVABLE');
  await assert.rejects(pp.edit(MODELS.mois), { code: 'GFS_INTROUVABLE' });
  assert.equal(pp.model(MODELS.mois), null);
  const missing = fakeLink({ answers: () => gfsError('GFS_INTROUVABLE') });
  await assert.rejects(createPpExport({ GfsLink: missing, table: () => 'T', save: () => {} }).make([CALL]), { code: 'GFS_INTROUVABLE' });
  assert.equal(missing.asked.length, 1, 'sans copie, pas de second essai');
});

test('l\'image d\'un trimestre : les appels l\'un après l\'autre, chaque fichier téléchargé dès qu\'il arrive ; un échec arrête la suite et dit ce qui est déjà parti', async () => {
  let inFlight = 0;
  const link = fakeLink({ answers: async (demande, n) => {
    inFlight += 1;
    assert.equal(inFlight, 1, 'jamais deux appels à la fois');
    await new Promise(resolve => setTimeout(resolve, 5));
    inFlight -= 1;
    return n === 3 ? gfsError('GFS_ECHEC', 'Publipostage+ n’a pas répondu à temps.') : { fichier: file('m.png'), nom: `${demande.periode.libelle}.png` };
  } });
  const saved = [];
  const pp = createPpExport({ GfsLink: link, table: () => 'T', save: (fichier, nom) => saved.push(nom) });
  const calls = planCalls({ format: 'image', kind: 'trimestre', range: { from: '2026-10-01', to: '2026-12-31' }, lines: LINES, language: 'fr' });
  const error = await pp.make(calls).catch(e => e);
  assert.equal(error.code, 'GFS_ECHEC');
  assert.deepEqual(error.done, ['Octobre-2026.png', 'Novembre-2026.png']);
  assert.deepEqual(saved, ['Octobre-2026.png', 'Novembre-2026.png']);
  assert.equal(pp.problem(), null, 'un échec ne grise pas : on peut réessayer');
});

test('le nom du fichier : en lettres simples comme celui du .ics, sa terminaison gardée ; sans nom de GFS, celui de l\'appel', async () => {
  assert.equal(plainFileName('Innovation Décembre 2026.png'), 'Innovation-Decembre-2026.png');
  assert.equal(plainFileName('30 nov. – 6 décembre 2026 · S49.pdf'), '30-nov-6-decembre-2026-S49.pdf');
  assert.equal(plainFileName('Août/2026.PDF'), 'Aout-2026.pdf');
  assert.equal(plainFileName('.png'), 'calendrier.png');
  assert.equal(plainFileName(''), 'calendrier');
  const saved = [];
  const pp = createPpExport({ GfsLink: fakeLink({ answers: () => ({ fichier: file('x'), nom: '' }) }), table: () => 'T', save: (fichier, nom) => saved.push(nom) });
  await pp.make([CALL]);
  assert.deepEqual(saved, ['Agenda-Decembre-2026.png']);
});

test('un GFS ou une Publipostage+ qui ne connaît pas l\'appel (GFS_INCONNU) : la raison d\'avant revient, pour la session ; une réponse sans fichier est un échec', async () => {
  const link = fakeLink({ answers: () => gfsError('GFS_INCONNU', 'Appel inconnu : fabriquer') });
  const pp = createPpExport({ GfsLink: link, table: () => 'T', save: () => {} });
  await assert.rejects(pp.make([CALL]), { code: 'GFS_INCONNU' });
  assert.equal(pp.problem(), 'export.ppSoon');
  const empty = createPpExport({ GfsLink: fakeLink({ answers: () => ({ fichier: null, nom: '' }) }), table: () => 'T', save: () => assert.fail() });
  await assert.rejects(empty.make([CALL]), { code: 'GFS_ECHEC' });
});

test('un espace de GFS illisible ou qui refuse d\'écrire ne casse rien : la copie se refera', async () => {
  const link = fakeLink({ answers: () => ({ fichier: file('a.png'), nom: 'a.png', modele: copy('9') }) });
  link.storage.set(MODELS_KEY, '{pas du JSON');
  link.storageSet = () => { throw new Error('refusé'); };
  const pp = createPpExport({ GfsLink: link, table: () => 'T', save: () => {} });
  assert.equal(pp.model(MODELS.mois), null);
  assert.deepEqual(await pp.make([CALL]), ['a.png']);
  link.storageGet = () => { throw new Error('refusé'); };
  assert.equal(pp.model(MODELS.mois), null);
});

test('la phrase d\'un échec : celle de GFS dans la langue de la personne ; la nôtre pour un code seul ou le texte anglais de Grist ; rien pour GFS_ANNULE ; la raison d\'avant pour GFS_INCONNU', () => {
  const fr = i18n('fr');
  const en = i18n('en');
  assert.equal(failureText(fr, 'image', gfsError('GFS_ANNULE', 'La personne a renoncé.')), null, 'la personne le sait');
  assert.equal(failureText(fr, 'image', gfsError('GFS_INCONNU', 'Appel inconnu : fabriquer')), fr('export.ppSoon'));
  assert.equal(failureText(fr, 'image', gfsError('GFS_ECHEC', 'Publipostage+ n’a pas répondu à temps.')), 'L\'image n\'a pas été fabriquée : Publipostage+ n’a pas répondu à temps.');
  assert.equal(failureText(fr, 'pdf', gfsError('GFS_ECHEC')), 'Le PDF n\'a pas été fabriqué : Publipostage+ n\'a pas répondu à temps, ou pas avec le bon fichier. Réessayez.');
  assert.equal(failureText(fr, 'detail', gfsError('GFS_ACCES', 'Access not granted. Current access level: none')),
    'Le PDF détaillé n\'a pas été fabriqué : Calendrier+ n\'a pas le droit de lire cette table, donc Publipostage+ non plus.', 'aucun texte anglais à l\'écran');
  assert.equal(failureText(fr, 'image', gfsError('GFS_REFUSE', 'erreur de GFS')), 'L\'image n\'a pas été fabriquée : GFS a refusé la demande.');
  assert.equal(failureText(fr, 'image', gfsError('GFS_INACTIF')), 'L\'image n\'a pas été fabriquée : vous avez quitté Calendrier+ pendant la fabrication.');
  assert.equal(failureText(fr, 'image', gfsError('GFS_INTROUVABLE')), 'L\'image n\'a pas été fabriquée : Publipostage+ ou son modèle est introuvable.');
  assert.equal(failureText(fr, 'image', new TypeError('x')), 'L\'image n\'a pas été fabriquée : une erreur inattendue. Réessayez.');
  assert.equal(failureText(fr, 'programme', gfsError('GFS_REFUSE', 'Lecture de Calendrier_Macros non déclarée dans le manifeste (permissions.lit).')),
    'Le programme n\'a pas été fabriqué : GFS a refusé la demande.', 'une phrase qui nomme une table ou un réglage : la nôtre (mesuré dans le labo de GFS le 04/12)');
  assert.equal(failureText(fr, 'image', gfsError('GFS_ECHEC', 'Publipostage+ n’a pas fabriqué un fichier png.')), 'L\'image n\'a pas été fabriquée : Publipostage+ n’a pas fabriqué un fichier png.');
  assert.equal(failureText(fr, 'programme', gfsError('GFS_INTROUVABLE')), 'Le programme n\'a pas été fabriqué : Publipostage+ ou son modèle est introuvable.');
  assert.equal(failureText(en, 'image', gfsError('GFS_ECHEC')), 'The image was not made: Publipostage+ did not answer in time, or not with the right file. Try again.');
  const partial = Object.assign(gfsError('GFS_ECHEC'), { done: ['Octobre 2026.png', 'Novembre 2026.png'] });
  assert.match(failureText(fr, 'image', partial), / Déjà dans vos téléchargements : « Octobre 2026\.png », « Novembre 2026\.png »\.$/);
});

test('les textes de la fabrication, en français et en anglais ; aucun nom technique ni code à l\'écran', () => {
  const keys = Object.keys(TEXTS).filter(key => /^export\.(pp|why|edit|detailTag|programme)/.test(key));
  assert.ok(keys.length >= 25, keys.join(', '));
  for (const key of keys) {
    for (const language of ['fr', 'en']) {
      const text = TEXTS[key][language];
      assert.ok(typeof text === 'string' && text.trim(), `${key} (${language})`);
      assert.doesNotMatch(text, /GFS_|\bfabriquer\b|openFile|\bpng\b|agenda-linkedin|agenda-pdf/, `${key} (${language}) : ${text}`);
    }
  }
  const fr = i18n('fr');
  assert.equal(fr('export.ppDone', { n: 1, names: '« a.png »' }), 'Fichier prêt, dans vos téléchargements : « a.png ».');
  assert.equal(fr('export.ppDone', { n: 2, names: '« a.png », « b.png »' }), 'Fichiers prêts, dans vos téléchargements : « a.png », « b.png ».');
  assert.equal(fr('export.ppMakingOf', { name: 'Novembre 2026', i: 2, n: 3 }), 'Fabrication de « Novembre 2026 » par Publipostage+ (2 sur 3)…');
});
