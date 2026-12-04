// Retour d'Antoine du 04/12 (points 4 et 8) : changer le type d'un attribut, choisir s'il est un filtre à gauche et comment ses choix s'affichent. Ce que Grist fait des
// valeurs quand le type change est mesuré dans test/grist/sonde-types.cjs : rien (un texte reste un texte dans un Choix multiple, un Choix multiple devient « ('x', 'y') »).
import test from 'node:test';
import assert from 'node:assert/strict';
import { CHOICES_MAX, CONVERSIONS, convertibleKind, distinctValues, kindChoices, kindPlan, kindProblem } from '../app/setup/attribute-kinds.js';
import { BUTTONS_MAX, cleanPresentation, displayOf, filterColumns, renamedPresentation, withDisplay, withFilter, withLogo } from '../app/grist/presentation.js';
import { addCreated, attributeCards, draftProblem, editAttribute, initialDraft, kindOf } from '../app/setup/setup-model.js';
import { setupPlan } from '../app/grist/setup-source.js';
import { parseSettings } from '../app/grist/agenda-templates.js';
import { templateOf } from '../app/grist/attribute-actions.js';
import { TEXTS } from '../app/texts.js';

const col = (id, type, extra = {}) => ({ id, label: id, type, isFormula: false, options: {}, choices: [], ...extra });
const ROWS = [{ id: 1, Salle: 'B12', Theme: ['L', 'IA'], Statut: 'Publié' }, { id: 2, Salle: '', Theme: ['L', 'IA', 'Climat'], Statut: '' }, { id: 3, Salle: 'A1', Theme: null, Statut: 'Proposé' }];

test('les types où un attribut peut passer, sans rien perdre ; un Choix multiple ne devient pas un Texte', () => {
  assert.deepEqual(CONVERSIONS, { text: ['link', 'one', 'tag'], link: ['text'], one: ['tag', 'text'], tag: ['one'] });
  assert.equal(convertibleKind(col('A', 'Text')), 'text');
  assert.equal(convertibleKind(col('A', 'Text', { widget: 'HyperLink' })), 'link');
  assert.equal(convertibleKind(col('A', 'Choice')), 'one');
  assert.equal(convertibleKind(col('A', 'ChoiceList')), 'tag');
  assert.equal(convertibleKind(col('A', 'Numeric')), null);
  assert.deepEqual(distinctValues(ROWS, 'Theme'), ['IA', 'Climat']);
});

test('pourquoi un type est grisé : formule, colonne du type (couleur), deux valeurs pour un Choix unique, trop de valeurs pour une liste', () => {
  const theme = col('Theme', 'ChoiceList');
  assert.equal(kindProblem(theme, 'tag', 'one', ROWS), 'setup.kindMulti', 'la ligne 2 porte IA et Climat');
  assert.equal(kindProblem(theme, 'tag', 'one', ROWS.filter(r => r.id !== 2)), null);
  assert.equal(kindProblem(theme, 'tag', 'text', ROWS), 'setup.kindNo');
  assert.equal(kindProblem(col('S', 'Choice', { isFormula: true }), 'one', 'tag', ROWS), 'setup.kindFormula');
  assert.equal(kindProblem(col('Statut', 'Choice'), 'one', 'tag', ROWS, { isType: true }), 'setup.kindIsType');
  const many = Array.from({ length: CHOICES_MAX + 1 }, (_, i) => ({ id: i + 1, Note: `n${i}` }));
  assert.equal(kindProblem(col('Note', 'Text'), 'text', 'one', many), 'setup.kindTooMany');
  assert.equal(kindProblem(col('Note', 'Text'), 'text', 'link', many), null, 'un Lien garde le texte tel quel');
  assert.deepEqual(kindChoices(theme, 'tag', ROWS).map(c => [c.kind, c.problem]), [['tag', null], ['one', 'setup.kindMulti']]);
});

test('le plan : la colonne change, puis chaque valeur écrite prend sa nouvelle forme ; Annuler remet le type et les valeurs d\'avant', () => {
  const salle = col('Salle', 'Text');
  const toTag = kindPlan('Rdv', salle, 'text', 'tag', ROWS);
  assert.deepEqual(toTag.forward, [['ModifyColumn', 'Rdv', 'Salle', { type: 'ChoiceList', widgetOptions: JSON.stringify({ choices: ['B12', 'A1'] }) }]]);
  assert.deepEqual(toTag.rewrite, [['BulkUpdateRecord', 'Rdv', [1, 3], { Salle: [['L', 'B12'], ['L', 'A1']] }]], 'un second lot : dans le même, Grist convertit de travers (sonde-types.cjs)');
  assert.deepEqual(toTag.backward, [['ModifyColumn', 'Rdv', 'Salle', { type: 'Text', widgetOptions: '{}' }]]);
  assert.deepEqual(toTag.restore, [['BulkUpdateRecord', 'Rdv', [1, 3], { Salle: ['B12', 'A1'] }]]);
  const theme = col('Theme', 'ChoiceList', { options: { choices: ['IA', 'Climat'], choiceOptions: { IA: { fillColor: '#123456' } } } });
  const rows = ROWS.filter(r => r.id !== 2);
  const toOne = kindPlan('Rdv', theme, 'tag', 'one', rows);
  assert.deepEqual(toOne.forward[0], ['ModifyColumn', 'Rdv', 'Theme', { type: 'Choice', widgetOptions: JSON.stringify({ choices: ['IA', 'Climat'], choiceOptions: { IA: { fillColor: '#123456' } } }) }], 'les choix et leurs couleurs restent');
  assert.deepEqual(toOne.rewrite[0], ['BulkUpdateRecord', 'Rdv', [1], { Theme: ['IA'] }]);
  const link = kindPlan('Rdv', salle, 'text', 'link', ROWS);
  assert.deepEqual([link.forward, link.rewrite], [[['ModifyColumn', 'Rdv', 'Salle', { type: 'Text', widgetOptions: JSON.stringify({ widget: 'HyperLink' }) }]], []], 'un Lien ne touche aucune valeur');
  assert.throws(() => kindPlan('Rdv', theme, 'tag', 'one', ROWS), /setup\.kindMulti/);
  assert.deepEqual(kindPlan('Rdv', salle, 'text', 'one', ROWS, ['B12', 'A1', 'C3']).forward[0][3].widgetOptions, JSON.stringify({ choices: ['B12', 'A1', 'C3'] }), 'les choix revus sur la carte');
});

test('le brouillon : la carte prend le nouveau type et ses valeurs ; Enregistrer change le type dans le même lot ; la colonne du type ne change pas', () => {
  const columns = [col('Titre', 'Text'), col('Debut', 'Date'), col('Salle', 'Text'), col('Statut', 'Choice', { choices: [{ value: 'Publié' }, { value: 'Proposé' }], options: { choices: ['Publié', 'Proposé'] } })];
  let draft = initialDraft({ tableId: 'Rdv', mapping: { title: 'Titre', start: 'Debut' }, attributes: ['Salle', 'Statut'] });
  draft = editAttribute(draft, 'col:Salle', { kind: 'one' });
  const card = attributeCards(draft, columns, ROWS).find(c => c.colId === 'Salle');
  assert.deepEqual([card.kind, card.from, card.values], ['one', 'text', ['B12', 'A1']]);
  assert.equal(draftProblem(draft, columns, ROWS), null);
  const plan = setupPlan(draft, columns, ROWS);
  assert.deepEqual([plan.forward.map(a => a[0]), plan.rewrite.map(a => a[0])], [['ModifyColumn'], ['BulkUpdateRecord']]);
  assert.equal(plan.forward[0][3].type, 'Choice');
  const typed = editAttribute({ ...initialDraft({ tableId: 'Rdv', mapping: { title: 'Titre', start: 'Debut', color: 'Statut' }, attributes: ['Statut'] }) }, 'col:Statut', { kind: 'tag' });
  assert.equal(draftProblem(typed, columns, ROWS), 'setup.kindIsType');
  assert.equal(kindOf(col('S', 'Choice')), 'one');
});

test('la présentation : filtres dans leur ordre, affichage des choix (boutons jusqu\'à 5, liste au-delà), logo ; seules les clés qui ont un sens', () => {
  assert.deepEqual(cleanPresentation({ side: ['A', 'A', 3, 'B'], display: { A: 'list', B: 'radio', C: 'buttons' }, logo: 'Logo', autre: 1 }), { side: ['A', 'B'], display: { A: 'list', C: 'buttons' }, logo: 'Logo' });
  assert.deepEqual(cleanPresentation(null), {});
  const columns = [col('A', 'Choice'), col('B', 'ChoiceList'), col('C', 'Bool')];
  assert.deepEqual(filterColumns(columns, {}).map(c => c.id), ['A', 'B', 'C'], 'sans liste : tous');
  assert.deepEqual(filterColumns(columns, { side: ['C', 'A', 'Z'] }).map(c => c.id), ['C', 'A']);
  assert.equal(displayOf('A', BUTTONS_MAX, {}), 'buttons');
  assert.equal(displayOf('A', BUTTONS_MAX + 1, {}), 'list');
  assert.equal(displayOf('A', 2, { display: { A: 'list' } }), 'list', 'le choix de l\'administration l\'emporte');
  assert.deepEqual(withFilter({}, 'B', false, ['A', 'B', 'C']), { side: ['A', 'C'] }, 'retirer un filtre fixe la liste');
  assert.deepEqual(withFilter({ side: ['A'] }, 'C', true, []), { side: ['A', 'C'] });
  assert.deepEqual(withDisplay({ display: { A: 'list' } }, 'A', null), {}, 'Automatique : la clé part');
  assert.deepEqual(withLogo({}, 'Logo'), { logo: 'Logo' });
  assert.deepEqual(withLogo({ logo: 'Logo' }, null), {});
  assert.deepEqual(renamedPresentation({ side: ['new:1', 'A'], display: { 'new:1': 'list' }, logo: 'new:2' }, new Map([['new:1', 'Salle'], ['new:2', 'Logo']])), { side: ['Salle', 'A'], display: { Salle: 'list' }, logo: 'Logo' });
});

test('un attribut créé qui peut filtrer entre dans la liste des filtres quand elle est enregistrée ; les réglages d\'un agenda gardent l\'affichage et le logo', () => {
  const draft = initialDraft({ tableId: 'Rdv', mapping: {}, attributes: ['A'], presentation: { side: ['A'] } });
  assert.deepEqual(addCreated(draft, templateOf('one'), { name: 'Salle', values: 'B12' }).presentation.side.length, 2);
  assert.deepEqual(addCreated(draft, templateOf('text'), { name: 'Note' }).presentation.side, ['A'], 'un Texte ne filtre pas');
  assert.deepEqual(parseSettings({ fields: ['A'], side: ['A'], display: { A: 'list' }, logo: 'Logo' }), { fields: ['A'], side: ['A'], display: { A: 'list' }, logo: 'Logo' });
});

test('les textes des types, des filtres et de l\'affichage sont en français et en anglais', () => {
  for (const key of ['attr.tpl.one', 'attr.tpl.one.desc', 'attr.tpl.tag', 'attr.tpl.image', 'setup.kind', 'setup.kindNote', 'setup.kindNo', 'setup.kindFormula', 'setup.kindIsType', 'setup.kindMulti', 'setup.kindTooMany',
    'setup.filter', 'setup.filterSub', 'setup.filterKind', 'setup.display', 'setup.display.auto', 'setup.display.buttons', 'setup.display.list', 'setup.displayKind', 'setup.columnAgenda', 'setup.columnNewAgenda']) {
    assert.ok(TEXTS[key]?.fr && TEXTS[key]?.en, key);
  }
  assert.equal(TEXTS['attr.tpl.tag'].fr, 'Choix multiple');
});

// Retour d'Antoine du 04/12 midi : « pourquoi "sert de type" est grisé sur mes attributs ? ». Chips, passé de Choix multiple à Choix unique dans le même brouillon, était jugé sur
// son ancienne sorte : la case restait grisée jusqu'à « Enregistrer ». Le brouillon compte désormais la sorte choisie.
test('« Sert de type » : un Choix multiple passé en Choix unique dans le brouillon peut servir de type dans le même « Enregistrer »', async () => {
  const { draftedColumns, setRole } = await import('../app/setup/setup-model.js');
  const columns = [col('Titre', 'Text'), col('Debut', 'Date'), col('Categorie', 'Choice'), col('Chips', 'ChoiceList', { options: { choices: ['IA', 'Climat'] } })];
  const rows = [{ id: 1, Chips: ['L', 'IA'] }, { id: 2, Chips: ['L', 'Climat'] }];
  let draft = initialDraft({ tableId: 'Rdv', mapping: { title: 'Titre', start: 'Debut', color: 'Categorie' }, attributes: ['Categorie', 'Chips'] });
  draft = editAttribute(draft, 'col:Chips', { kind: 'one' });
  assert.equal(draftedColumns(columns, draft).find(c => c.id === 'Chips').type, 'Choice', 'la colonne vue avec sa sorte du brouillon');
  assert.equal(draftedColumns(columns, draft).find(c => c.id === 'Categorie').type, 'Choice', 'les autres ne changent pas');
  draft = setRole(draft, 'color', 'Chips');
  assert.equal(draftProblem(draft, columns, rows), null, 'avant : col.error.type (« Seul un Choix unique peut servir de type »)');
  const plan = setupPlan(draft, columns, rows);
  assert.equal(plan.forward.find(a => a[0] === 'ModifyColumn')[3].type, 'Choice');
  assert.equal(kindProblem(col('Chips', 'ChoiceList'), 'tag', 'one', rows, { isType: true }), null, 'la colonne du type peut toujours devenir un Choix unique');
  assert.equal(kindProblem(col('Statut', 'Choice'), 'one', 'tag', rows, { isType: true }), 'setup.kindIsType');
  const back = setRole(editAttribute(draft, 'col:Chips', { kind: 'tag' }), 'color', 'Chips');
  assert.notEqual(draftProblem(back, columns, rows), null, 'repassé en Choix multiple, il ne peut plus servir de type');
});

test('la note sous « Sert de type » nomme l\'attribut qui sert de type aujourd\'hui, en français et en anglais', async () => {
  const { SETUP_TEXTS: texts } = await import('../app/setup/setup-texts.js');
  for (const key of ['setup.typeOther', 'setup.typeOtherOnly']) {
    assert.ok(texts[key]?.fr?.includes('{name}') && texts[key]?.en?.includes('{name}'), key);
  }
});

test('Annuler une colonne créée devenue pleine : la raison est celle de Calendrier+, jamais « Grist a refusé »', async () => {
  const { refusalReason } = await import('../app/grist/entries.js');
  assert.equal(refusalReason(new Error('écriture refusée : attribut rempli')), 'refusal.filled');
  assert.ok(TEXTS['refusal.filled'].fr && TEXTS['refusal.filled'].en);
});
