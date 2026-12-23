// Consigne 028 de GFS (recevoir les événements qu'une autre app demande de créer), mesurée dans la copie de GFS (consignes/TESTER-AVEC-GFS.md) : la VRAIE app, dans un vrai Grist (grist-static),
// à 700 × 400. La sonde D (`labo/sondes/zd-demande-ecriture/`, ce que fera Board+) demande à Calendrier+ de créer des événements par le vrai client du kit (`GfsLink.demander`) ; GFS démarre
// Calendrier+ dans un SECOND cadre caché qui ne lit que `contexte` et `stockage`, et la laisse écrire chez elle. À copier dans `prototype/labo/` d'une copie de GFS où `apps/calendrier` est un
// lien vers ce dépôt (et son `kit/` initialisé) ; ce fichier patche, en mémoire, `manifestes/calendrier.json` (`actions.accepte`, ce que `docs/demandes-gfs/manifeste-calendrier.json` propose)
// et la sonde D (elle demande à `calendrier`). LAB_LANG=fr|en.
//   1. Calendrier+ installée, la sonde D ouverte ; aucune table Calendrier_ dans le document ; ce que le kit et GFS refusent avant de démarrer.
//   2. Aucune table : GFS pose sa question une fois (« Créer des tables… ») ; « Refuser » : GFS_ANNULE, rien d'écrit ; « Créer » : l'agenda « Agenda » naît, les événements sont écrits.
//   3. Des événements ordinaires : heures, journée entière (fin = dernier jour compris), sans fin, lieu et note ; un agenda inconnu refusé GFS_INTROUVABLE ; une réponse pour chacun.
//   4. Deux cents événements : la durée de la demande, bien avant les 120 secondes de GFS.
//   5. Le cadre caché est caché, il n'y a qu'un cadre de Calendrier+, aucun avertissement inattendu de GFS.
import { startLab } from './lab-setup.mjs';
import { say, check, probeDeclares } from './lab-common.mjs';
import { collectWarnings, closeModules, installApp } from './lab-gestes.mjs';
import { createI18n } from '../js/i18n/i18n.js';

const lang = process.env.LAB_LANG || 'fr';
const { t } = createI18n(lang);
const run = `calendrier-demande-${lang}`;
const D = /zd-demande-ecriture\//;
const C = /apps\/calendrier\//;
// La sonde D demande à Calendrier+ ; GFS (en mémoire seulement) lit dans son manifeste ce que la proposition de l'app (`docs/demandes-gfs/manifeste-calendrier.json`) lui ajoute.
const asksCalendar = { chemin: '/prototype/labo/sondes/sonde-zd.json', de: '"app": "sonde-zo"', vers: '"app": "calendrier"' };
const accepts = { chemin: '/prototype/manifestes/calendrier.json', de: '"fabriquer": [{ "app": "publipostage", "formats": ["png", "pdf"] }] }', vers: '"fabriquer": [{ "app": "publipostage", "formats": ["png", "pdf"] }], "accepte": [{ "action": "evenement.creer" }] }' };
const lab = await startLab({ lang, user: { Email: 'ana@exemple.org', Name: 'Ana', IsLoggedIn: true, UserID: 101 }, probes: ['zd', 'a'], patches: [probeDeclares('sonde-zd', { permanente: true }), asksCalendar, accepts] });
await lab.fitPanel(undefined, 700, 400);
const { page } = lab;
const frame = lab.frame;
const warnings = collectWarnings(page, text => text.startsWith('GFS') || text.startsWith('[GfsLink]'));
const errors = [];
// `focus-without-user-activation` : dans le cadre caché, l'app dessine sa fenêtre de démarrage (aucune table de calendrier n'est réglée dans ce document) et le navigateur refuse le `focus()`
// du kit sans geste de la personne ; un message de la console, sans effet sur la demande (dit à GFS dans GFS-ETAT.md).
const KNOWN = /Applying inline style violates|Refused to apply inline style because it violates|no access tokens|getAccessToken|focus-without-user-activation/;
page.on('console', message => { if (message.type() === 'error' && !KNOWN.test(message.text())) errors.push(`${message.text().slice(0, 200)} (${message.location().url || ''})`); });
page.on('pageerror', error => errors.push(error.message));

const frameOf = re => page.frames().find(each => re.test(each.url()) && !each.isDetached());
const count = re => page.frames().filter(each => re.test(each.url()) && !each.isDetached()).length;
const sameJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sondeD = () => frameOf(D).evaluate(() => JSON.parse(document.body.dataset.sonde));
const demander = (demande, label) => frameOf(D).evaluate(([request, name]) => window.sondeD.demander(request, name), [demande, label]);
const asked = (events, over = {}) => ({ app: 'calendrier', action: 'evenement.creer', valeurs: { evenements: events }, ...over });
const day = (titre, over = {}) => ({ titre, debut: '2026-12-24', ...over });
// Ce que le document retient d'une table : ses lignes, ou null quand elle n'existe pas.
const table = name => frame.evaluate(async tableId => {
  if (!(await grist.docApi.listTables()).includes(tableId)) return null;
  const data = await grist.docApi.fetchTable(tableId);
  const columns = Object.keys(data).filter(each => each !== 'id' && !each.startsWith('manualSort') && !each.startsWith('gristHelper'));
  return data.id.map((id, i) => ({ id, ...Object.fromEntries(columns.map(each => [each, data[each][i]])) }));
}, name);
const waitFor = async (probe, tries = 120) => {
  for (let i = 0; i < tries; i++) {
    if (await probe().catch(() => false)) return true;
    await page.waitForTimeout(250);
  }
  return false;
};
// Un instant de la personne (le fuseau du navigateur du labo, celui que l'app lit) en secondes, comme Grist range une colonne DateTime.
const secondsOf = (dayText, time = '00:00') => frame.evaluate(([d, h]) => Math.floor(new Date(`${d}T${h}:00`).getTime() / 1000), [dayText, time]);

say('=== 1. Calendrier+ installée, la sonde D ouverte ===');
await frame.waitForFunction(() => document.body.dataset.gfsFirstRun === 'done', null, { timeout: 30000 }).catch(() => {});
await closeModules(page, frame);
await lab.openModules(frame);
await installApp(frame, 'calendrier');
await lab.settle(frame);
await closeModules(page, frame);
await lab.openApp('sonde-zd', D);
await lab.settle();
check('la sonde D est ouverte et a reçu son contexte', await waitFor(async () => (await sondeD()).contexte === true));
check('aucune table Calendrier_ dans le document, aucun cadre de Calendrier+ ouvert', (await table('Calendrier_Agendas')) === null && (await table('Calendrier_Events')) === null && count(C) === 0);
const refused = await demander(asked([day('X', { debut: '2026-13-01' })]), 'forme');
check('une date qui n\'existe pas : refusée par le kit, rien n\'a démarré', refused.ok === false && refused.code === 'GFS_REFUSE' && count(C) === 0, refused);

say('=== 2. aucune table : la question de GFS ===');
const refusing = demander(asked([day('Réunion A')]), 'table-non');
await frame.locator('[data-fk="ask-no"]').waitFor({ timeout: 60000 });
const text = await frame.locator('.ask').innerText();
check('la fenêtre nomme Calendrier+ qui reçoit, la sonde D qui demande et ce qui est demandé', /Calendrier\+|Calendar\+/.test(text) && text.includes(t('dem.what.evenement.creer', { n: 1 })), text);
check('Calendrier+ est dans un cadre caché pendant la question', await (await frameOf(C).frameElement()).evaluate(element => getComputedStyle(element).visibility === 'hidden'));
await lab.shotPanel(run, '2-question', frame);
await frame.locator('[data-fk="ask-no"]').click();
const no = await refusing;
check('« Refuser » : GFS_ANNULE, avec la phrase de GFS', no.ok === false && no.code === 'GFS_ANNULE' && no.message === t('dem.err.declined'), no);
check('aucune table créée, aucune ligne écrite', (await table('Calendrier_Agendas')) === null && (await table('Calendrier_Events')) === null);
const agreeing = demander(asked([day('Réunion A'), day('Réunion B', { debut: '2026-12-25', fin: '2026-12-26' })]), 'table-oui');
await frame.locator('[data-fk="ask-yes"]').waitFor({ timeout: 60000 });
await frame.locator('[data-fk="ask-yes"]').click();
const yes = await agreeing;
check('« Créer » : les deux événements sont rendus créés, aucun refus', yes.ok && yes.crees.length === 2 && yes.refuses.length === 0 && sameJson(yes.crees.map(each => each.index), [0, 1]), yes);
const agendas = (await table('Calendrier_Agendas')) || [];
check('l\'agenda par défaut est né (un seul), nommé dans la langue de l\'app, avec ses deux tables', agendas.length === 1 && agendas[0].Name === (lang === 'en' ? 'Calendar' : 'Agenda'), agendas);
const rows0 = (await table('Calendrier_Events')) || [];
check('les deux événements sont dans Calendrier_Events, dans l\'agenda, dans l\'ordre', sameJson(rows0.map(each => each.Title), ['Réunion A', 'Réunion B']) && rows0.every(each => each.Agenda === agendas[0]?.id), rows0);
check('les numéros rendus sont ceux des lignes écrites', sameJson(yes.crees.map(each => Number(each.id)), rows0.map(each => each.id)), { rendus: yes.crees, lignes: rows0.map(each => each.id) });
await lab.shotPanel(run, '2-apres', frame);

say('=== 3. des événements ordinaires ===');
const before = rows0.length;
const sent = [
  { titre: 'Atelier', debut: '2026-12-02T09:00', fin: '2026-12-02T10:30', lieu: 'Salle 3', note: 'Apporter le plan' },
  { titre: 'Congés', debut: '2026-12-28', fin: '2026-12-31' },
  { titre: 'Point', debut: '2026-12-03T14:00' },
  { titre: 'Ailleurs', debut: '2026-12-04', agenda: 'Inconnu' },
];
const ok = await demander(asked(sent), 'ordinaires');
check('trois créés (0, 1, 2), un refusé (3) : chaque événement a sa réponse', ok.ok && sameJson(ok.crees.map(each => each.index), [0, 1, 2]) && sameJson(ok.refuses.map(each => each.index), [3]), ok);
check('l\'agenda inconnu est refusé GFS_INTROUVABLE avec son nom, sans agenda créé à sa place', ok.refuses[0].code === 'GFS_INTROUVABLE' && /Inconnu/.test(ok.refuses[0].raison) && ((await table('Calendrier_Agendas')) || []).length === 1, ok.refuses);
check('l\'agenda par défaut est rendu pour chaque événement créé', ok.crees.every(each => each.agenda === agendas[0].Name), ok.crees);
const rows = (await table('Calendrier_Events')) || [];
const added = rows.slice(before);
check('trois lignes de plus, dans l\'ordre', added.length === 3 && sameJson(added.map(each => each.Title), ['Atelier', 'Congés', 'Point']), added);
check('les numéros rendus sont ceux des lignes écrites', sameJson(ok.crees.map(each => Number(each.id)), added.map(each => each.id)), { rendus: ok.crees, lignes: added.map(each => each.id) });
check('l\'atelier : début et fin aux heures de la personne, son lieu et sa note', added[0].Start === await secondsOf('2026-12-02', '09:00') && added[0].End === await secondsOf('2026-12-02', '10:30') && added[0].Place === 'Salle 3' && added[0].Description === 'Apporter le plan', added[0]);
check('la journée entière du 28 au 31 : début le 28 à 9 h, fin le 31 à 9 h (le dernier jour compris)', added[1].Start === await secondsOf('2026-12-28', '09:00') && added[1].End === await secondsOf('2026-12-31', '09:00'), added[1]);
check('sans fin, avec heures : une heure', added[2].Start === await secondsOf('2026-12-03', '14:00') && added[2].End === await secondsOf('2026-12-03', '15:00'), added[2]);
// « Créé par » : GFS donne l'identité de la personne dans `contexte`, que le cadre caché lit : la personne devant l'écran (et non l'app qui demande) est inscrite.
check('« Créé par » : la personne que GFS dit, comme pour une saisie', added.every(each => each.CreatedBy === 'Ana <ana@exemple.org>'), added.map(each => each.CreatedBy));
check('toujours un seul cadre de Calendrier+, caché', count(C) === 1 && await (await frameOf(C).frameElement()).evaluate(element => getComputedStyle(element).visibility === 'hidden'));

say('=== 4. deux cents événements ===');
const burst = Array.from({ length: 200 }, (_, i) => ({ titre: `Rafale ${i}`, debut: `2027-01-${String(1 + (i % 28)).padStart(2, '0')}T${String(8 + (i % 9)).padStart(2, '0')}:00` }));
const started = Date.now();
const many = await demander(asked(burst), 'rafale');
const took = Date.now() - started;
say(`    200 événements : ${took} ms`);
check('les deux cents sont créés, chacun avec sa réponse, dans l\'ordre', many.ok && many.crees.length === 200 && many.refuses.length === 0 && sameJson(many.crees.map(each => each.index), burst.map((_, i) => i)), many.ok ? { crees: many.crees.length, refuses: many.refuses.slice(0, 2) } : many);
const all = (await table('Calendrier_Events')) || [];
check('deux cents lignes de plus, les numéros rendus sont ceux des lignes', all.length === before + 3 + 200 && many.ok && all.filter(each => /^Rafale/.test(each.Title)).length === 200, all.length);
check('dans les 120 secondes de GFS, avec de la marge (mesuré)', took < 60000, took);

say('=== 5. les mêmes garanties à la fin ===');
check('un seul cadre de Calendrier+ pour toutes les demandes', count(C) === 1);
const allowed = /écriture demandée par GFS en échec|GristDocAPI\.applyUserActions refusé \(GFS_ANNULE\)/;
check('aucun avertissement inattendu de GFS', warnings.every(each => allowed.test(each)), warnings.filter(each => !allowed.test(each)));
check('aucune erreur de la page ni du cadre', errors.length === 0, errors);
await lab.shotPanel(run, '5-fin', frame);
await lab.browser.close();
