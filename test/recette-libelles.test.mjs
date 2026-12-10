// Les règles des libellés de la recette (test/grist/recette-libelles.cjs) : elles voient ce qu'Antoine a vu le 04/12 (ORGANIZER, STATUS, Registration dans l'app en
// français), et rien de ce qui est permis (les données, les mots communs aux deux langues, les adresses).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { analyserTextes } = createRequire(import.meta.url)('./grist/recette-libelles.cjs');
const COLONNES = [{ id: 'Organizer', label: 'Organisateur' }, { id: 'Status', label: 'Statut' }, { id: 'Registration', label: 'Inscription' }, { id: 'Seats', label: 'Places' },
  { id: 'Description', label: 'Description' }, { id: 'Macro', label: 'Macro-événement' }, { id: 'Participation_Going', label: 'Participation · Je participe' }];
// Les règles qui se déclenchent, une fois chacune, dans l'ordre alphabétique.
const regles = (textes, options = {}) => [...new Set(analyserTextes(textes.map(texte => ({ texte, ou: 'essai' })), { colonnes: COLONNES, ...options }).map(c => c.regle))].sort();

test('les intitulés vus par Antoine le 04/12 sont des défauts : identifiant de colonne et mot anglais', () => {
  assert.deepEqual(regles(['ORGANIZER']), ['identifiant de colonne', 'mot anglais']);
  assert.deepEqual(regles(['Status']), ['identifiant de colonne', 'mot anglais']);
  assert.deepEqual(regles(['Registration']), ['identifiant de colonne', 'mot anglais']);
  assert.deepEqual(regles(['Seats : 30']), ['identifiant de colonne', 'mot anglais']);
});

test('le libellé de la colonne, même s\'il contient l\'identifiant, n\'est pas un défaut', () => {
  assert.deepEqual(regles(['Organisateur', 'Statut', 'Inscription', 'Places', 'Macro-événement', 'Description', 'Participation · Je participe']), []);
});

test('noms techniques, clés de texte et trous se voient', () => {
  assert.deepEqual(regles(['Participation_Going']), ['identifiant de colonne', 'mot anglais', 'nom technique']);
  assert.deepEqual(regles(['Calendrier_Events']), ['mot anglais', 'nom technique']);
  assert.deepEqual(regles(['menu.columns']), ['clé de texte', 'mot anglais']);
  assert.deepEqual(regles(['{n} événements']), ['trou']);
  assert.deepEqual(regles(['Début : undefined']), ['trou']);
  assert.deepEqual(regles(['Invalid Date']), ['trou']);
});

// 0.88.0 : le démarrage a ses clés (start.*), « Colonnes et attributs » les siennes (col.*), les gestes enregistrés les leurs (done.*) : une clé qui s'affiche telle quelle se voit.
test('les clés du démarrage, des colonnes et des gestes se voient aussi', () => {
  assert.ok(regles(['start.table.ok']).includes('clé de texte'));
  assert.ok(regles(['col.error.missing']).includes('clé de texte'));
  assert.ok(regles(['done.keepHint']).includes('clé de texte'));
  assert.deepEqual(regles(['Choisissez une colonne pour le champ « {role} ».']), ['trou'], 'le trou du 10/12 : {role} se voit');
  assert.deepEqual(regles(['Choisissez une colonne pour le champ « Début ».']), []);
});

test('les mots d\'interface anglais dans l\'app en français, et pas ceux que les deux langues partagent', () => {
  assert.deepEqual(regles(['Save']), ['mot anglais']);
  assert.deepEqual(regles(['More options']), ['mot anglais']);
  assert.deepEqual(regles(['Type', 'Date', 'Public cible', 'Total', 'Agenda', 'Description', 'Notes', 'Plus d\'options']), []);
});

test('les données sont retirées avant l\'analyse : un titre « Open data » n\'est pas un défaut de l\'app', () => {
  assert.deepEqual(regles(['Open data et territoires'], { donnees: ['Open data et territoires'] }), []);
  assert.deepEqual(regles(['Proposé · Open data et territoires'], { donnees: ['Open data et territoires'] }), []);
  assert.deepEqual(regles(['Save · Open data'], { donnees: ['Open data'] }), ['mot anglais'], 'le reste du texte est lu');
});

test('une tâche de la description (« - [x] Rédiger la note ») est une donnée, sa case retirée', () => {
  assert.deepEqual(regles(['Rédiger la note'], { langue: 'en', donnees: ['Étapes :\n- [x] Rédiger la note\n- [ ] Relire'] }), []);
});

test('un mot composé français n\'est pas lu en morceaux : « Week-ends » n\'est pas « Week »', () => {
  assert.deepEqual(regles(['Week-ends', 'Macro-événement']), []);
});

test('les adresses (courriel, lien) ne sont pas lues comme des mots', () => {
  assert.deepEqual(regles(['labo@example.test', 'https://example.test/register/the-event']), []);
});

test('les textes permis (noms de langue, crédits) ne comptent pas', () => {
  assert.deepEqual(regles(['English'], { permis: ['English'] }), []);
});

test('en anglais, un mot français ou accentué est un défaut ; un mot commun aux deux ne l\'est pas', () => {
  assert.deepEqual(regles(['Semaine'], { langue: 'en' }), ['mot français']);
  assert.deepEqual(regles(['Créer un événement'], { langue: 'en' }), ['mot français']);
  assert.deepEqual(regles(['Week', 'Create an event', 'Agenda', 'Description'], { langue: 'en' }), []);
});

test('en anglais, un identifiant anglais de colonne est son libellé : « Settings », « Organizer » ne sont pas des défauts ; un nom technique en reste un', () => {
  assert.deepEqual(regles(['Settings', 'Organizer'], { langue: 'en', colonnes: [...COLONNES, { id: 'Settings', label: 'Réglages' }] }), []);
  assert.deepEqual(regles(['Participation_Going'], { langue: 'en' }), ['nom technique']);
});

test('un même défaut n\'est dit qu\'une fois', () => {
  assert.equal(analyserTextes(['Save', 'Save', 'Save'].map(texte => ({ texte })), {}).length, 1);
});
