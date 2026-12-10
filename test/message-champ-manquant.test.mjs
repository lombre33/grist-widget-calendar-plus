// Retour d'Antoine du 10/12/2026 : sur une table qu'on vient d'ouvrir, « Enregistrer » dans « Colonnes et attributs » disait « Choisissez une colonne pour {role}. » : le champ en cause
// n'était pas nommé (la variable restait à l'écran). Le refus nomme maintenant le champ (Titre, Début…), dans les deux langues, et la fenêtre mène à ce champ (essai du navigateur :
// test/navigateur/demarrage.test.mjs). Pur, sous Node.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createI18n } from '../kit/js/i18n.js';
import { TEXTS } from '../app/texts.js';
import { draftIssue, draftProblem, initialDraft, issueText, roleCards, setRole } from '../app/setup/setup-model.js';

const col = (id, type) => ({ id, label: id, type, isFormula: false, choices: [] });
const columns = [col('Sujet', 'Text'), col('Quand', 'Date'), col('Fini', 'Date'), col('Chiffre', 'Numeric')];
const depart = (mapping = {}) => initialDraft({ tableId: 'Notes', mapping: { title: null, start: null, ...mapping }, attributes: [] });
const traducteur = langue => { const i18n = createI18n({ strings: TEXTS, white: false }); i18n.setLanguage(langue); return (key, vars) => i18n.t(key, vars); };

test('un Titre ou un Début qui manque : le refus dit quel champ (sa clé et son rôle), et « Enregistrer » garde la même clé qu\'avant', () => {
  assert.deepEqual(draftIssue(depart({ start: 'Quand' }), columns, []), { key: 'col.error.missing', role: 'title' });
  assert.deepEqual(draftIssue(depart({ title: 'Sujet' }), columns, []), { key: 'col.error.missing', role: 'start' });
  assert.equal(draftProblem(depart({ title: 'Sujet' }), columns, []), 'col.error.missing', 'draftProblem rend toujours la clé seule');
  assert.equal(draftIssue(depart({ title: 'Sujet', start: 'Quand' }), columns, []), null, 'rien ne manque : aucun refus');
});

test('une colonne disparue ou d\'un autre type : le champ est nommé aussi ; Début = Fin ne nomme pas de champ', () => {
  assert.deepEqual(draftIssue(depart({ title: 'Sujet', start: 'Disparue' }), columns, []), { key: 'col.error.absent', role: 'start' });
  assert.deepEqual(draftIssue(depart({ title: 'Chiffre', start: 'Quand' }), columns, []), { key: 'col.error.type', role: 'title' });
  const meme = draftIssue(depart({ title: 'Sujet', start: 'Quand', end: 'Quand' }), columns, []);
  assert.equal(meme.key, 'col.error.same');
});

test('le texte du refus nomme le champ par son intitulé, en français et en anglais, sans « {role} » ni accolade', () => {
  for (const [langue, titre, debut] of [['fr', 'Titre', 'Début'], ['en', 'Title', 'Start']]) {
    const t = traducteur(langue);
    for (const role of ['title', 'start']) {
      for (const key of ['col.error.missing', 'col.error.absent', 'col.error.type']) {
        const texte = issueText(t, { key, role });
        assert.ok(!/[{}]/.test(texte), `${langue} ${key} : « ${texte} » garde une accolade`);
        assert.ok(texte.includes(role === 'title' ? titre : debut), `${langue} ${key} : « ${texte} » ne nomme pas le champ`);
      }
    }
  }
  assert.equal(issueText(traducteur('fr'), { key: 'col.error.missing', role: 'title' }), 'Choisissez une colonne pour le champ « Titre ».');
  assert.equal(issueText(traducteur('en'), { key: 'col.error.missing', role: 'start' }), 'Choose a column for the "Start" field.');
  // Un refus sans champ (un nom déjà pris…) garde son texte tel quel.
  assert.equal(issueText(traducteur('fr'), { key: 'col.error.same', role: 'end' }), 'Début et Fin doivent être deux colonnes différentes.');
});

test('la carte d\'un champ de l\'essentiel qui manque porte la clé du refus (la liste la nomme dans son infobulle)', () => {
  const carte = roleCards(depart({ start: 'Quand' }), columns).find(c => c.role === 'title');
  assert.equal(carte.problem, 'col.error.missing');
  assert.equal(carte.required, true);
  const t = traducteur('fr');
  assert.equal(t(carte.problem, { role: t(`col.role.${carte.role}`) }), 'Choisissez une colonne pour le champ « Titre ».');
  assert.equal(roleCards(setRole(depart({ start: 'Quand' }), 'title', 'Sujet'), columns).find(c => c.role === 'title').problem, null);
});
