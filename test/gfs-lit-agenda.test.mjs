// Consigne 018 de GFS : l'annuaire des lieux de GFS reconnaît `Calendrier_Events` à sa forme (il ne reçoit rien de l'app). Ces noms et ces types ne se renomment pas sans une consigne de plus :
// `Start` et `End` en date avec heure (un « jour entier » en `Date` ne dit pas l'heure : GFS l'ignore), `Repeat` (texte de la règle) et `RepeatUntil` (le jour où la série prend fin).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eventBaseColumns, newAgendaActions } from '../app/grist/agenda-files.js';
import { addRuleColumnAction, addUntilColumnAction, repeatColumnsPlan } from '../app/repeat/repeat-model.js';

const typeOf = (columns, id) => columns.find(column => column.id === id)?.type;

test('018 : une table `Calendrier_Events` neuve porte `Start` et `End` en date avec heure, dans le fuseau de la personne', () => {
  const { actions } = newAgendaActions({}, { name: 'Salles', zone: 'Europe/Paris', now: 1 });
  const created = actions.find(action => action[0] === 'AddTable' && action[1] === 'Calendrier_Events')[2];
  assert.equal(typeOf(created, 'Start'), 'DateTime:Europe/Paris');
  assert.equal(typeOf(created, 'End'), 'DateTime:Europe/Paris');
  assert.equal(typeOf(created, 'Place'), 'Text', 'le lieu est un texte tant que la personne n\'a pas posé l\'attribut Lieu (Référence vers la table des lieux)');
});

test('018 : la lecture d\'un modèle déjà installé donne les mêmes noms et les mêmes types', () => {
  const columns = eventBaseColumns('Europe/Paris');
  assert.equal(typeOf(columns, 'Start'), 'DateTime:Europe/Paris');
  assert.equal(typeOf(columns, 'End'), 'DateTime:Europe/Paris');
});

test('018 : la répétition d\'un agenda s\'écrit dans `Repeat` (Choix) et `RepeatUntil` (Date : un jour), en français comme en anglais', () => {
  for (const lang of ['fr', 'en']) {
    const plan = repeatColumnsPlan('Calendrier_Events', lang);
    assert.equal(plan.rule.id, 'Repeat');
    assert.equal(plan.until.id, 'RepeatUntil');
    assert.equal(addRuleColumnAction('Calendrier_Events', plan.rule, lang)[3].type, 'Choice');
    assert.equal(addUntilColumnAction('Calendrier_Events', plan.until)[3].type, 'Date');
  }
});
