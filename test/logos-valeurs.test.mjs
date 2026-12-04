// Logos des valeurs (point 6 d'Antoine, 04/12/2026 : « définir les attributs qui peuvent être ou avoir un logo rattaché à eux ») : une valeur prise dans une table a son logo dans
// une colonne Image de cette table (règle d'interopérabilité du 04/12). Le réglage (presentation.js), la lecture (ref-labels.js), et ce que la fiche en reçoit (tags.js, details.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanPresentation, renamedPresentation, withValueLogos } from '../app/grist/presentation.js';
import { imageColumns, logoColumnOf, logosOf, refReads } from '../app/grist/ref-labels.js';
import { refTagBlock } from '../app/grist/tags.js';
import { eventDetails } from '../app/bubble/details.js';
import { parseSettings } from '../app/grist/agenda-templates.js';
import { TEXTS } from '../app/texts.js';
import { SETUP_TEXTS } from '../app/setup/setup-texts.js';

const col = (id, type, extra = {}) => ({ id, label: id, type, isFormula: false, ...extra });
const MODELE = { tables: {
  Evenements: { columns: [col('Titre', 'Text'), col('Etab', 'Ref:Etablissements', { target: 'Etablissements' }), col('Salle', 'Ref:Salles', { target: 'Salles' })] },
  Etablissements: { columns: [col('Nom', 'Text'), col('Logo', 'Attachments'), col('Photo', 'Attachments'), col('Calcul', 'Attachments', { isFormula: true })] },
  Salles: { columns: [col('Nom', 'Text')] },
} };
const ETAB = MODELE.tables.Evenements.columns[1];
const SALLE = MODELE.tables.Evenements.columns[2];

test('la colonne des logos : la première colonne Image de la table visée, celle réglée, ou aucune (« Sans logo », ou pas de colonne Image) ; jamais une formule', () => {
  assert.deepEqual(imageColumns(MODELE, 'Etablissements').map(c => c.id), ['Logo', 'Photo']);
  assert.equal(logoColumnOf(MODELE, ETAB, {}), 'Logo');
  assert.equal(logoColumnOf(MODELE, ETAB, { logos: { Etab: 'Photo' } }), 'Photo');
  assert.equal(logoColumnOf(MODELE, ETAB, { logos: { Etab: '' } }), null);
  assert.equal(logoColumnOf(MODELE, ETAB, { logos: { Etab: 'Disparue' } }), 'Logo', 'une colonne disparue : le défaut');
  assert.equal(logoColumnOf(MODELE, SALLE, {}), null);
});

test('la première image de chaque ligne ; une ligne sans image n\'a pas de logo', () => {
  assert.deepEqual([...logosOf([{ id: 1, Logo: ['L', 7, 8] }, { id: 2, Logo: null }, { id: 3, Logo: ['L'] }, { id: 4, Logo: 9 }], 'Logo')], [[1, 7], [4, 9]]);
});

test('lecture : une lecture par table, les noms et les logos des attributs qui en ont ; la Personne et le Lieu n\'en demandent pas ; une table illisible ne donne rien', async () => {
  const lus = [];
  const port = { fetchTable: async id => {
    lus.push(id);
    if (id === 'Salles') throw new Error('accès refusé');
    return { id: [1, 2], Nom: ['Lycée Montaigne', ''], Logo: [['L', 7], null], Photo: [null, ['L', 5]] };
  } };
  const state = { model: MODELE, presentation: {} };
  const { labels, logos } = await refReads(state, port, [ETAB, SALLE, { ...ETAB, id: 'Autre' }], new Set(['Etab', 'Salle']));
  assert.deepEqual(lus, ['Etablissements', 'Salles'], 'une lecture par table');
  assert.deepEqual([...labels.get('Etab')], [[1, 'Lycée Montaigne'], [2, 'Sans nom (ligne 2)']]);
  assert.equal(labels.get('Salle'), null);
  assert.deepEqual([...logos.get('Etab')], [[1, 7]]);
  assert.equal(logos.has('Salle'), false);
  assert.equal(logos.has('Autre'), false, 'seuls les attributs demandés');
  const photo = await refReads({ model: MODELE, presentation: { logos: { Etab: 'Photo' } } }, port, [ETAB], new Set(['Etab']));
  assert.deepEqual([...photo.logos.get('Etab')], [[2, 5]]);
});

test('la fiche : un choix pris dans une table porte son logo ; un choix sans logo n\'a rien', () => {
  const row = { id: 10, Etab: 1 };
  const labels = new Map([[1, 'Lycée Montaigne'], [2, 'Collège Cheverus']]);
  const block = refTagBlock(row, ETAB, labels, new Map([[1, 7]]));
  assert.deepEqual(block.choices.map(c => [c.value, c.logo ?? null]), [[2, null], [1, 7]]);
  assert.equal('logo' in refTagBlock(row, ETAB, labels).choices[0], false);
  const details = eventDetails({ table: 'Evenements', row, attributes: [ETAB], labels: new Map([['Etab', labels]]), logos: new Map([['Etab', new Map([[1, 7]])]]) });
  assert.equal(details.items[0].choices.find(c => c.value === 1).logo, 7);
});

test('réglage : une colonne, « Sans logo » (\'\'), ou le défaut (retiré) ; nettoyé, renommé, relu dans les réglages d\'un agenda', () => {
  let shown = withValueLogos({}, 'Etab', 'Photo');
  assert.deepEqual(shown, { logos: { Etab: 'Photo' } });
  shown = withValueLogos(shown, 'Lieu', '');
  assert.deepEqual(shown.logos, { Etab: 'Photo', Lieu: '' });
  shown = withValueLogos(withValueLogos(shown, 'Etab', null), 'Lieu', null);
  assert.deepEqual(shown, {});
  assert.deepEqual(cleanPresentation({ logos: { Etab: '', Autre: 3, '': 'x' } }), { logos: { Etab: '' } });
  assert.deepEqual(cleanPresentation({ logos: ['x'] }), {});
  assert.deepEqual(renamedPresentation({ logos: { 'nouveau-1': 'Logo' } }, new Map([['nouveau-1', 'Etablissement']])), { logos: { Etablissement: 'Logo' } });
  assert.deepEqual(parseSettings({ fields: ['Etab'], logos: { Etab: 'Photo' } }).logos, { Etab: 'Photo' });
});

test('textes des logos des valeurs et du type « Choix dans une table » en français et en anglais', () => {
  const all = { ...TEXTS, ...SETUP_TEXTS };
  for (const key of ['setup.valueLogos', 'setup.valueLogosNone', 'setup.valueLogosNoneSub', 'setup.valueLogosSub', 'setup.valueLogosNoImage', 'attr.tpl.ref', 'attr.tpl.ref.desc', 'attr.tpl.image.desc']) {
    assert.ok(all[key]?.fr && all[key]?.en, key);
  }
});
