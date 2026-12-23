// La barre de l'hôte (lots C et D) : ses parties pures. Les choix d'affichage (app/bar/display.js), le menu des vues (app/bar/view-menu.js), le titre de la période
// (app/bar/period-title.js), le fuseau (app/bar/zone.js), le passage en Liste dans un cadre étroit (app/shell.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_DISPLAY, DISPLAY_KEY, canStep, cleanDisplay, moduleOptions, readDisplay, setHours, stepDay, toggleFlag, writeDisplay } from '../app/bar/display.js';
import { listStart, periodTitle, weekRange } from '../app/bar/period-title.js';
import { weekDays } from '../app/bar/display-window.js';
import { LEGACY_VIEWS, VIEWS, cardsReady, isTimeView, readyViews, viewMenuItems } from '../app/bar/view-menu.js';
import { zoneLabel } from '../app/bar/zone.js';

const memory = (initial = {}) => {
  const data = { ...initial };
  return { data, get: key => data[key] ?? null, set: (key, value) => { data[key] = value; } };
};

test('display : par défaut, la grille des heures, week-ends, numéros de semaine, heure dans le Mois et la journée de 8 h à 20 h (maquette)', () => {
  assert.deepEqual(readDisplay(memory()), { hours: true, weekEnds: true, weekNumbers: true, hourInMonth: true, dayStart: 8, dayEnd: 20, firstDay: 1, customDays: [1, 2, 3, 4, 5, 6, 7] });
  assert.equal(DISPLAY_KEY, 'cal_display');
});

test('display : une valeur abîmée ou d\'un autre format reprend les valeurs par défaut, case par case', () => {
  assert.deepEqual(readDisplay(memory({ cal_display: 'pas du json' })), { ...DEFAULT_DISPLAY });
  assert.deepEqual(readDisplay(memory({ cal_display: '[1,2]' })), { ...DEFAULT_DISPLAY });
  assert.deepEqual(cleanDisplay({ weekEnds: false, weekNumbers: 'oui', dayStart: 9, dayEnd: 10 }), { ...DEFAULT_DISPLAY, weekEnds: false }, 'une journée de moins de deux heures reprend 8 h – 20 h');
  assert.deepEqual(cleanDisplay({ dayStart: -1, dayEnd: 30 }), { ...DEFAULT_DISPLAY });
  assert.deepEqual(cleanDisplay({ dayStart: 6.5, dayEnd: 20 }), { ...DEFAULT_DISPLAY });
  assert.deepEqual(cleanDisplay({ dayStart: 0, dayEnd: 24, hourInMonth: false }), { ...DEFAULT_DISPLAY, dayStart: 0, dayEnd: 24, hourInMonth: false });
});

test('display : un navigateur qui refuse son stockage rend les valeurs par défaut, et l\'écriture ne casse rien', () => {
  const refusing = { get: () => { throw new Error('refusé'); }, set: () => { throw new Error('refusé'); } };
  assert.deepEqual(readDisplay(refusing), { ...DEFAULT_DISPLAY });
  assert.doesNotThrow(() => writeDisplay(refusing, DEFAULT_DISPLAY));
});

test('display : écrire puis relire rend les mêmes choix', () => {
  const storage = memory();
  writeDisplay(storage, { ...DEFAULT_DISPLAY, weekEnds: false, dayStart: 7 });
  assert.deepEqual(readDisplay(storage), { ...DEFAULT_DISPLAY, weekEnds: false, dayStart: 7 });
});

test('display : basculer une case ne touche qu\'elle ; une clé inconnue ne change rien', () => {
  assert.deepEqual(toggleFlag(DEFAULT_DISPLAY, 'weekNumbers'), { ...DEFAULT_DISPLAY, weekNumbers: false });
  assert.deepEqual(toggleFlag(DEFAULT_DISPLAY, 'dayStart'), DEFAULT_DISPLAY);
});

test('display : « Journée » − et + gardent au moins deux heures, de 0 h à 24 h', () => {
  assert.equal(stepDay(DEFAULT_DISPLAY, 'start', -1).dayStart, 7);
  assert.equal(stepDay({ ...DEFAULT_DISPLAY, dayStart: 0 }, 'start', -1).dayStart, 0);
  assert.equal(stepDay({ ...DEFAULT_DISPLAY, dayStart: 18 }, 'start', 1).dayStart, 18, '18 h – 20 h : plus tard, la journée ferait moins de deux heures');
  assert.equal(stepDay(DEFAULT_DISPLAY, 'end', 1).dayEnd, 21);
  assert.equal(stepDay({ ...DEFAULT_DISPLAY, dayEnd: 24 }, 'end', 1).dayEnd, 24);
  assert.equal(stepDay({ ...DEFAULT_DISPLAY, dayEnd: 10 }, 'end', -1).dayEnd, 10);
  assert.equal(canStep({ ...DEFAULT_DISPLAY, dayStart: 0 }, 'start', -1), false);
  assert.equal(canStep(DEFAULT_DISPLAY, 'end', 1), true);
});

test('display : les options du module suivent les choix, et les heures sont écrites « 9 h 30 »', () => {
  assert.deepEqual(moduleOptions({ hours: true, weekEnds: false, weekNumbers: false, hourInMonth: true, dayStart: 7, dayEnd: 19, firstDay: 1 }),
    { modeSemaine: 'heures', modeMoisAnnee: 'grille', weekEnds: false, numerosSemaine: false, heureDansLeMois: true, plageHoraire: { debut: 7, fin: 19 }, formatHeure: 'lisible', debutSemaine: 1, joursVisibles: [1, 2, 3, 4, 5, 6, 7] });
  assert.equal(moduleOptions({ ...DEFAULT_DISPLAY, hours: false }).modeSemaine, 'evenements');
  assert.equal(moduleOptions({ ...DEFAULT_DISPLAY, hours: false }).modeMoisAnnee, 'evenements', 'Événements vaut aussi pour le Mois et l\'Année (correctif 0012)');
});

test('display : Heures | Événements et la fenêtre « Options d\'affichage » règlent un seul choix, retenu comme les autres', () => {
  assert.deepEqual(setHours(DEFAULT_DISPLAY, false), { ...DEFAULT_DISPLAY, hours: false });
  assert.deepEqual(toggleFlag(DEFAULT_DISPLAY, 'hours'), { ...DEFAULT_DISPLAY, hours: false });
  const storage = memory();
  writeDisplay(storage, setHours(DEFAULT_DISPLAY, false));
  assert.equal(readDisplay(storage).hours, false);
  assert.equal(cleanDisplay({ hours: 'non' }).hours, true, 'une valeur qui n\'est pas un booléen reprend la grille');
});

test('menu des vues : un module qui dit ses vues (correctif 0003) les ouvre toutes ; un module d\'avant grise Année et Liste ; puis « Options d\'affichage… », huit lignes en tout', () => {
  const t = key => key;
  const items = (state, onOptions = () => {}) => viewMenuItems({ t, language: 'fr', view: state?.vue, ready: readyViews(state), onView: () => {}, onOptions });
  const neuf = { vue: 'semaine', vues: ['mois', 'semaine', 'jour', 'annee', 'liste', 'gantt', 'personnalisee'] };
  assert.deepEqual(readyViews(neuf), VIEWS);
  assert.deepEqual(readyViews({ vue: 'mois' }), [...LEGACY_VIEWS]);
  assert.deepEqual(readyViews(null), [...LEGACY_VIEWS]);
  assert.deepEqual(readyViews({ vues: ['mois', 'inconnue', 'liste'] }), ['mois', 'liste'], 'dans l\'ordre du menu, rien d\'inconnu');
  assert.deepEqual(items(neuf).filter(i => i.id?.startsWith('view-')).map(i => [i.id, i.disabled]), VIEWS.map(v => [`view-${v}`, false]));
  assert.deepEqual(items(neuf).filter(i => i.id).map(i => i.id), [...VIEWS.map(v => `view-${v}`), 'display'], 'sept vues et une ligne pour le reste');
  const vieux = items({ vue: 'semaine' });
  assert.deepEqual(vieux.filter(i => i.disabled).map(i => [i.id, i.reason]), [['view-personnalisee', 'bar.soon'], ['view-annee', 'bar.soon'], ['view-liste', 'bar.soon'], ['view-gantt', 'views.ganttSoon']]);
  const sansGantt = items({ vue: 'mois', vues: ['mois', 'semaine', 'jour', 'annee', 'liste'] });
  assert.deepEqual(sansGantt.filter(i => i.disabled).map(i => [i.id, i.reason]), [['view-personnalisee', 'bar.soon'], ['view-gantt', 'views.ganttSoon']], 'le kit 0.37.0 (avant le correctif 0006) : le Gantt grisé, jamais masqué');
  let ouvertes = 0;
  items(neuf, () => { ouvertes += 1; }).find(i => i.id === 'display').onPick();
  assert.equal(ouvertes, 1);
});

test('titre : la Liste part du premier jour de la semaine, sans l\'année quand c\'est celle d\'aujourd\'hui (maquette)', () => {
  assert.equal(periodTitle({ vue: 'liste', titre: 'À partir du 23 novembre 2026', debut: '2026-11-23', fin: '2026-11-29' }, { language: 'fr', today: '2026-12-01' }), 'À partir du 23 novembre');
  assert.equal(periodTitle({ vue: 'liste', debut: '2026-11-23' }, { language: 'en', today: '2026-11-25' }), 'From November 23');
  assert.equal(listStart('2026-12-28', 'fr', '2027-01-02'), 'À partir du 28 décembre 2026');
  assert.equal(listStart('2027-01-04', 'en', '2026-12-30'), 'From January 4, 2027');
  assert.equal(listStart('2026-12-01', 'fr'), 'À partir du 1 décembre 2026', 'sans aujourd\'hui, l\'année reste');
  assert.equal(periodTitle({ vue: 'annee', titre: '2026', debut: '2026-01-01', fin: '2026-12-31' }, { language: 'fr' }), '2026', 'l\'Année garde le titre du module');
});

test('fuseau : sa ville en toutes lettres, sans « UTC+1 » (audit du 23/12/2026) ; un fuseau sans ville garde son nom, rien sans fuseau', () => {
  assert.deepEqual(['Europe/Paris', 'America/New_York', 'America/Argentina/Buenos_Aires', 'UTC', '', null].map(zoneLabel), ['Paris', 'New York', 'Buenos Aires', 'UTC', '', '']);
});

test('cadre étroit : le Mois et l\'Année passent en Liste au seul passage de large à étroit, quand le module sait la Liste', async () => {
  const { narrowView } = await import('../app/shell.js');
  const vues = ['mois', 'semaine', 'jour', 'annee', 'liste'];
  assert.equal(narrowView({ vue: 'mois', vues }, { wasWide: true, wide: false }), 'liste');
  assert.equal(narrowView({ vue: 'annee', vues }, { wasWide: true, wide: false }), 'liste');
  assert.equal(narrowView({ vue: 'semaine', vues }, { wasWide: true, wide: false }), null, 'la Semaine montre ses onglets');
  assert.equal(narrowView({ vue: 'mois', vues }, { wasWide: false, wide: false }), null, 'déjà étroit : la vue choisie reste');
  assert.equal(narrowView({ vue: 'mois', vues }, { wasWide: false, wide: true }), null);
  assert.equal(narrowView({ vue: 'mois' }, { wasWide: true, wide: false }), null, 'un module sans Liste garde le Mois');
  assert.equal(narrowView(null, { wasWide: true, wide: false }), null);
});

test('titre : la Semaine de la maquette, mois en entier et numéro ISO (« 23 – 29 novembre 2026 · S48 »)', () => {
  assert.equal(periodTitle({ vue: 'semaine', titre: '23–29 nov. 2026', debut: '2026-11-23', fin: '2026-11-29' }, { language: 'fr' }), '23 – 29 novembre 2026 · S48');
  assert.equal(periodTitle({ vue: 'semaine', debut: '2026-11-23', fin: '2026-11-29' }, { language: 'en' }), 'November 23 – 29, 2026 · W48');
  assert.equal(periodTitle({ vue: 'semaine', debut: '2026-11-23', fin: '2026-11-27' }, { language: 'fr', weekNumbers: false }), '23 – 27 novembre 2026', 'sans les week-ends ni les numéros');
});

test('titre : une semaine à cheval sur deux mois, ou deux années ; la semaine 53', () => {
  assert.equal(weekRange('2026-11-30', '2026-12-06', 'fr'), '30 nov. – 6 décembre 2026');
  assert.equal(weekRange('2026-11-30', '2026-12-06', 'en'), 'Nov 30 – Dec 6, 2026');
  assert.equal(weekRange('2026-12-28', '2027-01-03', 'fr'), '28 déc. 2026 – 3 janvier 2027');
  assert.equal(weekRange('2026-12-28', '2027-01-03', 'en'), 'Dec 28, 2026 – Jan 3, 2027');
  assert.equal(periodTitle({ vue: 'semaine', debut: '2026-12-28', fin: '2027-01-03' }, { language: 'fr' }), '28 déc. 2026 – 3 janvier 2027 · S53');
  // En panneau, le second mois s'abrège aussi quand la semaine en chevauche deux ; une semaine d'un seul mois ne change pas, ni l'anglais (déjà abrégé).
  assert.equal(periodTitle({ vue: 'semaine', debut: '2026-12-28', fin: '2027-01-03' }, { language: 'fr', compact: true }), '28 déc. 2026 – 3 janv. 2027 · S53');
  assert.equal(weekRange('2026-11-30', '2026-12-06', 'fr', { compact: true }), '30 nov. – 6 déc. 2026');
  assert.equal(weekRange('2026-11-23', '2026-11-29', 'fr', { compact: true }), '23 – 29 novembre 2026');
  assert.equal(weekRange('2026-12-28', '2027-01-03', 'en', { compact: true }), 'Dec 28, 2026 – Jan 3, 2027');
});

test('titre : Mois et Jour gardent le titre du module ; sans état, rien', () => {
  assert.equal(periodTitle({ vue: 'mois', titre: 'Novembre 2026', debut: '2026-11-01', fin: '2026-11-30' }, { language: 'fr' }), 'Novembre 2026');
  assert.equal(periodTitle({ vue: 'jour', titre: 'Mardi 24 novembre 2026' }, { language: 'fr' }), 'Mardi 24 novembre 2026');
  assert.equal(periodTitle(null, { language: 'fr' }), '');
});

test('raccourcis : J S M A L en français, D W M Y L en anglais ; T, ← et →', async () => {
  const { keyOfView, shortcutOf } = await import('../app/bar/shortcuts.js');
  const press = (key, more = {}) => ({ key, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...more });
  assert.deepEqual(shortcutOf(press('s'), { language: 'fr' }), { kind: 'view', view: 'semaine' });
  assert.deepEqual(shortcutOf(press('J'), { language: 'fr' }), { kind: 'view', view: 'jour' }, 'Verr. Maj ne change rien');
  assert.deepEqual(shortcutOf(press('a'), { language: 'fr' }), { kind: 'view', view: 'annee' });
  assert.deepEqual(shortcutOf(press('w'), { language: 'en' }), { kind: 'view', view: 'semaine' });
  assert.equal(shortcutOf(press('s'), { language: 'en' }), null);
  assert.deepEqual(shortcutOf(press('t'), { language: 'en' }), { kind: 'today' });
  assert.deepEqual(shortcutOf(press('ArrowLeft'), { language: 'fr' }), { kind: 'prev' });
  assert.deepEqual(shortcutOf(press('ArrowRight'), { language: 'fr' }), { kind: 'next' });
  assert.equal(shortcutOf(press('ArrowRight', { defaultPrevented: true }), { language: 'fr' }), null, 'une flèche déjà prise par les onglets des jours ne change pas aussi la période');
  assert.equal(shortcutOf(press('t', { defaultPrevented: true }), { language: 'fr' }), null);
  assert.equal(keyOfView('semaine', 'fr'), 'S');
  assert.equal(keyOfView('annee', 'en'), 'Y');
  assert.equal(keyOfView('gantt', 'fr'), 'G');
  assert.deepEqual(shortcutOf({ key: 'g' }, { language: 'en' }), { kind: 'view', view: 'gantt' });
  assert.equal(keyOfView('inconnue', 'fr'), '');
});

test('raccourcis : Ctrl+Z annule, Ctrl+Maj+Z et Ctrl+Y rétablissent, ⌘ aussi ; Alt et Maj seuls ne déclenchent rien', async () => {
  const { shortcutOf } = await import('../app/bar/shortcuts.js');
  const press = (key, more = {}) => ({ key, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...more });
  assert.deepEqual(shortcutOf(press('z', { ctrlKey: true }), { language: 'fr' }), { kind: 'undo' });
  assert.deepEqual(shortcutOf(press('Z', { metaKey: true, shiftKey: true }), { language: 'fr' }), { kind: 'redo' });
  assert.deepEqual(shortcutOf(press('y', { ctrlKey: true }), { language: 'en' }), { kind: 'redo' });
  assert.equal(shortcutOf(press('s', { ctrlKey: true }), { language: 'fr' }), null, 'Ctrl+S reste au navigateur');
  assert.equal(shortcutOf(press('z', { ctrlKey: true, altKey: true }), { language: 'fr' }), null);
  assert.equal(shortcutOf(press('s', { altKey: true }), { language: 'fr' }), null);
  assert.equal(shortcutOf(press('S', { shiftKey: true }), { language: 'fr' }), null);
  assert.equal(shortcutOf(press('ArrowDown', { shiftKey: true }), { language: 'fr' }), null, 'Maj + ↓ étire un bloc dans le module');
});

test('raccourcis : rien pendant une saisie, ni quand un menu, une bulle ou une fenêtre est ouvert', async () => {
  const { shortcutOf } = await import('../app/bar/shortcuts.js');
  const press = (key, more = {}) => ({ key, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...more });
  assert.equal(shortcutOf(press('s'), { language: 'fr', typing: true }), null);
  assert.equal(shortcutOf(press('z', { ctrlKey: true }), { language: 'fr', typing: true }), null, 'le champ garde son propre Annuler');
  assert.equal(shortcutOf(press('t'), { language: 'fr', blocked: true }), null);
  assert.equal(shortcutOf(null, { language: 'fr' }), null);
});

test('grille des heures : une heure remplit la hauteur visible, jamais moins de 40 px', async () => {
  const { hourHeight } = await import('../app/bar/fit-hours.js');
  assert.equal(hourHeight(680, 12), 56);
  assert.equal(hourHeight(286, 12), 40, 'le panneau de 700 × 400 garde 40 px et défile');
  assert.equal(hourHeight(700, 24), 40);
  assert.equal(hourHeight(0, 12), 40);
  assert.equal(hourHeight(500, 0), 40);
});

// L'annuaire de GFS dans la fiche (app/shell.js) : la fenêtre de GFS, puis le nom ajouté, l'avis et la pile d'Annuler ; sur un hôte d'essai.
test('« Ajouter une personne de l\'annuaire » : le titre de la fenêtre nomme l\'événement ; le nom ajouté entre dans la pile avec « Annuler » ; déjà là, annulé ou refusé : rien n\'y entre', async () => {
  const { addPerson } = await import('../app/shell.js');
  const { createHistory } = await import('../app/history.js');
  const texts = { 'person.pickTitle': 'Personne de « {title} »', 'person.refused': 'refusé par GFS', 'card.untitled': 'Sans titre' };
  const t = (key, vars = {}) => (texts[key] ?? key).replace(/\{(\w+)\}/g, (_, name) => vars[name]);
  const flashes = [];
  const asked = [];
  const added = [];
  let answer = { nom: 'Camille Martin', table: 'Directory_People', ligne: 12, annuaire: 'Équipe' };
  const adapter = {
    choosePerson: async titre => { asked.push(titre); if (answer instanceof Error) throw answer; return answer; },
    personReason: () => 'person.refused',
    addPerson: async (id, person) => {
      added.push(person);
      if (person.name === 'Sous') throw new Error('écriture refusée : personne (person.noLine)');
      return person.name === 'Ada' ? null : { undo: async () => {}, redo: async () => {} };
    },
    refusal: error => (/person\.noLine/.test(error.message) ? 'person.noLine' : 'refusal.other'),
  };
  const ctx = { t, adapter, history: createHistory(), flash: (key, options = {}) => flashes.push([key, options.vars ?? options.text ?? null]) };
  await addPerson(ctx, { id: 4, titre: 'Atelier' });
  assert.deepEqual(asked, ['Personne de « Atelier »']);
  assert.deepEqual(flashes.at(-1), ['done.person', { name: 'Camille Martin', title: 'Atelier' }]);
  assert.deepEqual(added[0], { name: 'Camille Martin', table: 'Directory_People', ligne: 12, annuaire: 'Équipe' }, 'la table et la ligne de GFS vont à l\'adaptateur');
  assert.equal(ctx.history.canUndo, true);
  answer = { nom: 'Ada' };
  await addPerson(ctx, { id: 4, titre: '' });
  assert.deepEqual(flashes.at(-1), ['person.already', { name: 'Ada', title: 'Sans titre', directory: '' }]);
  assert.deepEqual(added.at(-1), { name: 'Ada', table: null, ligne: null, annuaire: '' }, 'GFS d\'avant : ni table ni ligne');
  answer = { nom: 'Sous', annuaire: 'Copie' };
  await addPerson(ctx, { id: 4, titre: 'Atelier' });
  assert.deepEqual(flashes.at(-1), ['person.noLine', { name: 'Sous', title: 'Atelier', directory: 'Copie' }], 'sans ligne : la raison, avec le nom');
  answer = null;
  const count = flashes.length;
  await addPerson(ctx, { id: 4, titre: 'Atelier' });
  assert.equal(flashes.length, count, 'annulé dans la fenêtre de GFS : rien n\'est dit, rien n\'est écrit');
  answer = Object.assign(new Error('x'), { code: 'GFS_REFUSE' });
  await addPerson(ctx, { id: 4, titre: 'Atelier' });
  assert.deepEqual(flashes.at(-1), [null, 'refusé par GFS']);
  assert.equal(ctx.history.nextUndo().label.key, 'done.person', 'une seule entrée dans la pile');
});

// Consigne 003 de GFS : `personRefusal()` qui rend null veut dire « actif » ; l'ancien `personRefusal?.() ?? 'person.notGfs'` changeait ce null en refus et laissait l'outil grisé dans GFS.
test('la fiche : un adaptateur dont personRefusal() rend null laisse « Ajouter une personne de l\'annuaire » actif ; une raison le grise ; sans personRefusal, hors de GFS', async () => {
  const { cardTools } = await import('../app/shell.js');
  const t = key => `«${key}»`;
  const line = { id: 4, titre: 'Atelier' };
  const enabled = cardTools({ t, adapter: { personRefusal: () => null, showInGrist: () => {} } }, line);
  assert.equal(enabled.person.disabled, undefined);
  assert.equal(typeof enabled.person.run, 'function');
  assert.equal('showInGrist' in enabled, false, '« Afficher dans Grist » a quitté la fiche (04/12)');
  assert.deepEqual(cardTools({ t, adapter: { personRefusal: () => 'person.noColumn' } }, line).person, { disabled: true, reason: '«person.noColumn»' });
  const demo = cardTools({ t, adapter: {} }, line);
  assert.deepEqual(demo.person, { disabled: true, reason: '«person.notGfs»' });
});

test('Heures | Événements : seulement dans les vues que le module dit (vuesEnCartes, correctif 0012), sinon le Jour et la Semaine', async () => {
  const { hasCardMode } = await import('../app/bar/view-menu.js');
  assert.equal(hasCardMode({ vue: 'mois' }), false, 'un module d\'avant le 0012 : pas de cartes au Mois');
  assert.equal(hasCardMode({ vue: 'semaine' }), true);
  assert.equal(hasCardMode({ vue: 'mois', vuesEnCartes: ['semaine', 'jour', 'mois', 'annee'] }), true);
  assert.equal(hasCardMode({ vue: 'liste', vuesEnCartes: ['semaine', 'jour', 'mois', 'annee'] }), false);
});

test('la vue « Personnalisée » (kit 0.40.0, consigne 009 de GFS) : ses jours, gardés propres, jamais vides, passés au module ; leurs noms dans la langue de l\'interface', async () => {
  const { toggleCustomDay } = await import('../app/bar/display.js');
  assert.deepEqual(cleanDisplay({ customDays: [7, 6, 6, 9, 'x', 2] }).customDays, [2, 6, 7]);
  assert.deepEqual(cleanDisplay({ customDays: [] }).customDays, [1, 2, 3, 4, 5, 6, 7], 'vide : tous les jours');
  const sansDimanche = toggleCustomDay(DEFAULT_DISPLAY, 7);
  assert.deepEqual(sansDimanche.customDays, [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(toggleCustomDay(sansDimanche, 7).customDays, [1, 2, 3, 4, 5, 6, 7]);
  const seul = { ...DEFAULT_DISPLAY, customDays: [3] };
  assert.equal(toggleCustomDay(seul, 3), seul, 'le dernier jour reste');
  assert.deepEqual(moduleOptions(sansDimanche).joursVisibles, [1, 2, 3, 4, 5, 6]);
  assert.equal(isTimeView('personnalisee'), true, 'Heures | Événements et la journée s\'y règlent comme en Semaine');
  assert.deepEqual(weekDays('fr').map(d => [d.day, d.short]), [[1, 'lun'], [2, 'mar'], [3, 'mer'], [4, 'jeu'], [5, 'ven'], [6, 'sam'], [7, 'dim']]);
  assert.deepEqual(weekDays('en').slice(5).map(d => d.long), ['Saturday', 'Sunday']);
});
