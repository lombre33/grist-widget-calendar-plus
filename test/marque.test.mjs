// La marque blanche (consigne 014 de GFS, décision du porteur du 04/12 : « tout disparaît, sauf la licence, rien n'est mis à la place ») : `?marque=0` dans l'adresse retire le logo,
// le nom de Grist Factory du titre de l'onglet, des Crédits, de la raison du Gantt grisé et de la signature du fichier .ics. Le domaine des UID ne change jamais. La page elle-même
// (logo, roue, Crédits) se mesure dans le navigateur (test/navigateur/marque.test.mjs), dans un vrai Grist et dans GFS.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { applyWhiteLabel } from '../kit/js/marque.js';
import { NOMS } from '../kit/js/noms.js';
import { createI18n } from '../kit/js/i18n.js';
import { toIcs } from '../app/export/ics.js';
import { createIcsExport } from '../app/export/export-host.js';
import { viewMenuItems } from '../app/bar/view-menu.js';
import { DEFAULT_DISPLAY } from '../app/bar/display.js';
import { TEXTS } from '../app/texts.js';

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const LINE = { id: 7, titre: 'Atelier', debut: '2026-12-02T10:00', fin: '2026-12-02T11:00' };

test('le titre de l\'onglet : « Calendrier+ · Grist Factory » devient « Calendrier+ » avec marque=0, sans rien à la place ; sans le paramètre, il ne change pas', async () => {
  const title = (await read('index.html')).match(/<title>([^<]*)<\/title>/)[1];
  assert.equal(title, 'Calendrier+ · Grist Factory');
  const page = search => {
    const marks = {};
    const doc = { title, documentElement: { setAttribute: (k, v) => { marks[k] = v; } }, querySelectorAll: () => [] };
    return { on: applyWhiteLabel({ search, doc }), title: doc.title, marks };
  };
  assert.deepEqual(page('?marque=0'), { on: true, title: 'Calendrier+', marks: { 'data-marque': 'blanche' } });
  assert.deepEqual(page(''), { on: false, title, marks: {} });
  assert.deepEqual(page('?marque=1'), { on: false, title, marks: {} }, 'seule la valeur 0 retire la marque');
});

test('l\'app démarre la marque blanche avant d\'afficher, et la donne au coin (logo) et à la roue (Crédits)', async () => {
  const main = await read('app/main.js');
  assert.ok(main.indexOf('Marque.start()') > 0 && main.indexOf('Marque.start()') < main.indexOf('Theme.init('), 'avant le thème, la langue et le calendrier');
  assert.match(main, /createSettings\(\{[^}]*whiteLabel/);
  assert.match(main, /logo: !whiteLabel/);
});

test('le fichier .ics : signé « -//Calendrier+//FR » avec marque=0, « Grist Factory » nulle part ; le domaine des UID ne change pas', () => {
  const plain = toIcs([LINE], { zone: 'UTC', source: 'Calendrier_Events', name: 'Agenda', now: new Date('2026-12-04T10:00:00Z'), whiteLabel: true }).text;
  assert.ok(plain.includes('\r\nPRODID:-//Calendrier+//FR\r\n'), plain);
  assert.ok(plain.includes('UID:Calendrier_Events-7@calendrier-plus.grist-factory.fr'), 'un identifiant déjà donné à un autre agenda reste le même');
  assert.doesNotMatch(plain.replace(/^UID:.*$/gm, ''), /Grist Factory|grist-factory/i);
  const branded = toIcs([LINE], { zone: 'UTC', source: 'Calendrier_Events', name: 'Agenda', now: new Date('2026-12-04T10:00:00Z') }).text;
  assert.ok(branded.includes('\r\nPRODID:-//Grist Factory//Calendrier+//FR\r\n'), 'sans le paramètre, rien ne change');
  assert.equal(branded.replace('-//Grist Factory//Calendrier+//FR', '-//Calendrier+//FR'), plain, 'seule la signature change');
});

test('l\'export de la fenêtre « Exporter » lit la marque blanche à chaque fichier', async () => {
  const saved = [];
  let white = false;
  const exporter = createIcsExport({ lines: () => [LINE], zone: () => 'UTC', source: () => 'T', name: () => 'Agenda', flash: () => {}, save: text => saved.push(text), whiteLabel: () => white });
  await exporter.run();
  white = true;
  await exporter.run();
  assert.match(saved[0], /PRODID:-\/\/Grist Factory\/\/Calendrier\+\/\/FR/);
  assert.match(saved[1], /PRODID:-\/\/Calendrier\+\/\/FR/);
});

test('le Gantt grisé : sa raison ne nomme pas Grist Factory avec marque=0 (rien à la place) ; sans le paramètre, elle ne change pas', () => {
  const t = key => TEXTS[key].fr;
  const gantt = whiteLabel => viewMenuItems({ t, language: 'fr', view: 'mois', display: DEFAULT_DISPLAY, ready: ['mois'], onView: () => {}, onDisplay: () => {}, whiteLabel }).find(i => i.id === 'view-gantt');
  assert.equal(gantt(true).disabled, true);
  assert.equal(gantt(true).reason, 'Bientôt : le Gantt arrive avec la prochaine version du kit.');
  assert.equal(gantt(false).reason, TEXTS['views.ganttSoon'].fr);
  for (const language of ['fr', 'en']) assert.doesNotMatch(TEXTS['views.ganttSoonPlain'][language], /Grist|Factory/);
  assert.equal(TEXTS['views.ganttSoonPlain'].en, 'Coming soon: the Gantt view comes with the next kit.');
});

// Consigne 015 de GFS : le nom de la suite à un seul endroit (kit/js/noms.js). Aucune phrase de l'app n'écrit « GFS », « Grist Factory Suite » ni « Grist Factory » en dur :
// elle écrit {nom.gfs}, {nom.suite} (ou {nom.marque}, seulement sur ce que la marque blanche retire), et I18n.t met le nom.
const BRAND_ONLY = ['app.logo', 'views.ganttSoon']; // le logo et la raison du Gantt d'avant : jamais montrés en marque blanche (chrome.js, view-menu.js)

test('aucun texte de l\'app n\'écrit « GFS » ni « Grist Factory » en dur, en français et en anglais ; {nom.marque} seulement sur ce que la marque blanche retire', () => {
  const hard = [];
  for (const [key, entry] of Object.entries(TEXTS)) {
    for (const language of ['fr', 'en']) {
      const text = entry[language] ?? '';
      if (/\bGFS\b(?!_)|Grist Factory/.test(text)) hard.push(`${key} (${language}) : ${text}`);
      if (/\{nom\.(marque|site)\}/.test(text) && !BRAND_ONLY.includes(key)) hard.push(`${key} (${language}) : {nom.marque} ou {nom.site} hors d'une ligne que la marque blanche retire`);
      // « le {nom.gfs} » donnerait « le Explorateur+ », « a {nom.gfs} » « a Explorer+ » : le nom est sujet, ou suit « de », « par », « chez », « dans » (« the {nom.gfs} directory » reste juste).
      const article = language === 'fr' ? /(^|[^\p{L}])(le|la|les|un|une|ce|cet|cette|du|au|aux) \{nom\.(gfs|suite)\}|l'\{nom\./iu : /\b(a|an|this) \{nom\.(gfs|suite)\}/i;
      if (article.test(text)) hard.push(`${key} (${language}) : le nom derrière un article`);
    }
  }
  assert.deepEqual(hard, []);
});

test('sans marque=0, les phrases sont mot pour mot celles d\'avant ; avec, « Explorateur+ » (« Explorer+ »), « de » élidé, et ni « GFS » ni « Grist Factory » nulle part', () => {
  const say = (white, language, key) => { const i18n = createI18n({ strings: TEXTS, white }); i18n.setLanguage(language); return i18n.t(key); };
  assert.equal(say(false, 'fr', 'person.notGfs'), 'Dans Grist Factory Suite seulement : l\'annuaire est celui de GFS.');
  assert.equal(say(false, 'en', 'person.notGfs'), 'In Grist Factory Suite only: the directory belongs to GFS.');
  assert.equal(say(false, 'fr', 'app.logo'), 'Grist Factory');
  assert.equal(say(false, 'fr', 'views.ganttSoon'), 'Bientôt : le Gantt arrive avec la prochaine version du kit de Grist Factory.');
  assert.equal(say(false, 'fr', 'rights.adminOnly'), 'Réservé à l\'administration de cet agenda : une personne qui l\'administre peut vous en donner le droit par « Partager… » de GFS.');
  assert.equal(say(true, 'fr', 'person.notGfs'), 'Dans Explorateur+ seulement : l\'annuaire est celui d’Explorateur+.');
  assert.equal(say(true, 'en', 'person.notGfs'), 'In Explorer+ only: the directory belongs to Explorer+.');
  for (const white of [false, true]) {
    for (const language of ['fr', 'en']) {
      const i18n = createI18n({ strings: TEXTS, white });
      i18n.setLanguage(language);
      for (const key of Object.keys(TEXTS)) {
        const text = i18n.t(key);
        assert.doesNotMatch(text, /\{nom\./, `${key} : un nom laissé en accolade`);
        if (white && !BRAND_ONLY.includes(key)) assert.doesNotMatch(text, /\bGFS\b|Grist Factory/, `${key} (${language}, marque blanche) : ${text}`);
      }
    }
  }
});

test('les Crédits et la signature du .ics prennent le nom et le site au seul endroit du kit', async () => {
  const settings = await read('app/settings.js');
  const ics = await read('app/export/ics.js');
  assert.doesNotMatch(settings.replace(/^\s*\/\/.*$/gm, ''), /Grist Factory|grist-factory\.fr/);
  assert.match(settings, /NOMS\.marque/);
  assert.match(settings, /NOMS\.site/);
  assert.match(ics, /PRODID:-\/\/\$\{NOMS\.marque\}\/\/Calendrier\+\/\/FR/);
  assert.equal(NOMS.marque, 'Grist Factory');
});
