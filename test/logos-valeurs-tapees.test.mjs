// Logos des valeurs tapées (point 6 d'Antoine, 04/12/2026 ; choix sur carte : « Une table Valeurs pour tous ») : la table `Calendrier_Valeurs`, créée au premier logo ; ses lignes
// (attribut, valeur, image) ; l'envoi des images, Enregistrer et Annuler ; ce que la fiche en reçoit. Pur, ou avec un faux Grist pour l'ordre des écritures (le vrai : essai-emplacements).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VALUES_TABLE, readValueLogos, valueLogoPlan, valuesInfo, valuesTableAction } from '../app/grist/value-logos.js';
import { logoChanges, saveValueLogos } from '../app/grist/value-logos-source.js';
import { IMAGE_MAX_BYTES, createAttachmentImages, imageFileProblem } from '../app/grist/attachment-images.js';
import { setValueLogo } from '../app/setup/setup-model.js';
import { tagBlock } from '../app/grist/tags.js';
import { SETUP_TEXTS } from '../app/setup/setup-texts.js';

const col = (id, type) => ({ id, label: id, type, isFormula: false });
const NOTRE = { columns: [col('Attribute', 'Text'), col('Value', 'Text'), col('Logo', 'Attachments')] };

test('la table : ses trois colonnes, libellées dans la langue ; reconnue seulement avec elles', () => {
  const [verbe, table, colonnes] = valuesTableAction('fr');
  assert.deepEqual([verbe, table], ['AddTable', 'Calendrier_Valeurs']);
  assert.deepEqual(colonnes.map(c => [c.id, c.label, c.type]), [['Attribute', 'Attribut', 'Text'], ['Value', 'Valeur', 'Text'], ['Logo', 'Logo', 'Attachments']]);
  assert.deepEqual(valuesTableAction('en')[2].map(c => c.label), ['Attribute', 'Value', 'Logo']);
  assert.deepEqual(valuesInfo({}), { exists: false, refusal: null });
  assert.deepEqual(valuesInfo({ [VALUES_TABLE]: NOTRE }), { exists: true, refusal: null });
  assert.deepEqual(valuesInfo({ [VALUES_TABLE]: { columns: [col('Attribute', 'Text'), col('Value', 'Text')] } }), { exists: true, refusal: 'valueLogo.notOurs' });
});

test('lecture : Map(attribut → Map(valeur → image)) ; la première image ; une ligne incomplète ou sans image ne compte pas ; la première ligne d\'une valeur l\'emporte', () => {
  const logos = readValueLogos([
    { id: 1, Attribute: 'Ville', Value: 'Pessac', Logo: ['L', 7, 8] },
    { id: 2, Attribute: 'Ville', Value: 'Talence', Logo: null },
    { id: 3, Attribute: 'Public', Value: 'Élèves', Logo: ['L', 9] },
    { id: 4, Attribute: '', Value: 'x', Logo: ['L', 1] },
    { id: 5, Attribute: 'Ville', Value: 'Pessac', Logo: ['L', 2] },
  ]);
  assert.deepEqual([...logos].map(([k, m]) => [k, [...m]]), [['Ville', [['Pessac', 7]]], ['Public', [['Élèves', 9]]]]);
});

test('le plan : ajouter, changer, retirer ; défaire rend l\'image d\'avant ; retirer ce qui n\'existe pas ne fait rien', () => {
  const rows = [{ id: 4, Attribute: 'Ville', Value: 'Pessac', Logo: ['L', 7] }, { id: 5, Attribute: 'Ville', Value: 'Talence', Logo: ['L', 8] }];
  const plan = valueLogoPlan(rows, [{ colId: 'Ville', value: 'Pessac', logo: 11 }, { colId: 'Ville', value: 'Talence', logo: null }, { colId: 'Ville', value: 'Cenon', logo: 12 }, { colId: 'Ville', value: 'Bègles', logo: null }]);
  assert.deepEqual(plan.forward, [
    ['UpdateRecord', VALUES_TABLE, 4, { Logo: ['L', 11] }],
    ['RemoveRecord', VALUES_TABLE, 5],
    ['AddRecord', VALUES_TABLE, null, { Attribute: 'Ville', Value: 'Cenon', Logo: ['L', 12] }],
  ]);
  assert.deepEqual(plan.backward, [['AddRecord', VALUES_TABLE, 5, { Attribute: 'Ville', Value: 'Talence', Logo: ['L', 8] }], ['UpdateRecord', VALUES_TABLE, 4, { Logo: ['L', 7] }]]);
  assert.deepEqual(plan.added, [2]);
});

// Un faux Grist : les lots appliqués, la table des valeurs créée par AddTable, ses lignes ajoutées et retirées.
function faux({ table = false, rows = [] } = {}) {
  const lots = [];
  const lignes = [...rows];
  const state = { model: { tables: table ? { [VALUES_TABLE]: NOTRE } : {} } };
  let suivant = 20;
  const port = {
    apply: async actions => { lots.push(actions); return actions.map(a => {
      if (a[0] === 'AddTable') return { views: [] };
      if (a[0] === 'AddRecord') { const id = a[2] ?? (suivant += 1); lignes.push({ id, ...a[3] }); return id; }
      if (a[0] === 'RemoveRecord') lignes.splice(lignes.findIndex(r => r.id === a[2]), 1);
      if (a[0] === 'UpdateRecord') Object.assign(lignes.find(r => r.id === a[2]), a[3]);
      if (a[0] === 'RemoveTable') delete state.model.tables[VALUES_TABLE];
      return null;
    }); },
    fetchTable: async () => ({ id: lignes.map(r => r.id), Attribute: lignes.map(r => r.Attribute), Value: lignes.map(r => r.Value), Logo: lignes.map(r => r.Logo) }),
  };
  const envois = [];
  const upload = async file => { envois.push(file.name); return 100 + envois.length; };
  const reload = async () => { if (lots.flat().some(a => a[0] === 'AddTable')) state.model.tables[VALUES_TABLE] = NOTRE; };
  return { state, port, lots, lignes, envois, upload, reload, pending: { track: p => p } };
}

test('Enregistrer : la table au premier logo, en français ; l\'image envoyée une fois, même à Rétablir ; Annuler retire la ligne puis la table née ici', async () => {
  const f = faux();
  const fichier = { name: 'pessac.png' };
  const changes = logoChanges({ 'new:1': { Pessac: fichier } }, key => (key === 'new:1' ? 'Ville' : key));
  assert.deepEqual(changes, [{ colId: 'Ville', value: 'Pessac', file: fichier }]);
  const sent = new Map();
  const fait = await saveValueLogos({ ...f, lang: 'fr', changes, sent });
  assert.deepEqual(f.lots[0][0].slice(0, 2), ['AddTable', VALUES_TABLE]);
  assert.equal(f.lots[0][0][2][1].label, 'Valeur');
  assert.deepEqual(f.lignes.map(r => [r.Attribute, r.Value, r.Logo]), [['Ville', 'Pessac', ['L', 101]]]);
  await fait.undo();
  assert.deepEqual(f.lignes, []);
  assert.deepEqual(f.lots.at(-1), [['RemoveTable', VALUES_TABLE]]);
  await f.reload();
  await saveValueLogos({ ...f, lang: 'fr', changes, sent });
  assert.deepEqual(f.envois, ['pessac.png'], 'Rétablir ne renvoie pas l\'image');
});

test('Enregistrer : une table déjà là n\'est pas recréée ; retirer et changer ; Annuler rend l\'image d\'avant et garde la table', async () => {
  const f = faux({ table: true, rows: [{ id: 4, Attribute: 'Ville', Value: 'Pessac', Logo: ['L', 7] }, { id: 5, Attribute: 'Ville', Value: 'Talence', Logo: ['L', 8] }] });
  const fait = await saveValueLogos({ ...f, changes: [{ colId: 'Ville', value: 'Pessac', file: { name: 'neuf.png' } }, { colId: 'Ville', value: 'Talence', file: null }] });
  assert.equal(f.lots.flat().some(a => a[0] === 'AddTable'), false);
  assert.deepEqual(f.lignes.map(r => [r.id, r.Logo]), [[4, ['L', 101]]]);
  await fait.undo();
  assert.deepEqual(f.lignes.map(r => [r.id, r.Logo]).sort((a, b) => a[0] - b[0]), [[4, ['L', 7]], [5, ['L', 8]]]);
  assert.equal(f.lots.flat().some(a => a[0] === 'RemoveTable'), false);
  assert.equal(await saveValueLogos({ ...f, changes: [] }), null, 'rien à faire');
});

test('Enregistrer : refusé sans envoi possible, ou sur une table qui n\'est pas la nôtre ; retirer seul n\'envoie rien et ne crée pas la table', async () => {
  const f = faux();
  await assert.rejects(saveValueLogos({ ...f, upload: null, changes: [{ colId: 'Ville', value: 'Pessac', file: { name: 'a.png' } }] }), /valueLogo\.noHost/);
  const autre = faux();
  autre.state.model.tables[VALUES_TABLE] = { columns: [col('Nom', 'Text')] };
  await assert.rejects(saveValueLogos({ ...autre, changes: [{ colId: 'Ville', value: 'Pessac', file: { name: 'a.png' } }] }), /valueLogo\.notOurs/);
  const retirer = faux();
  await saveValueLogos({ ...retirer, changes: [{ colId: 'Ville', value: 'Pessac', file: null }] });
  assert.deepEqual(retirer.lots, []);
});

test('l\'envoi d\'une image : vers l\'API du document avec le jeton en écriture et X-Requested-With (sans lui, Grist 1.7.19 refuse l\'envoi d\'une autre origine, sonde-envoi-image.cjs), un hôte permis seulement ; une image de 2 Mo au plus, d\'un type d\'image', async () => {
  const appels = [];
  const grist = { docApi: { getAccessToken: async options => { appels.push(['jeton', options]); return { baseUrl: 'https://grist.numerique.gouv.fr/api/docs/abc', token: 'j' }; } } };
  const doc = { querySelector: () => ({ getAttribute: () => "connect-src 'self' https://grist.numerique.gouv.fr" }) };
  const fetcher = async (url, options) => { appels.push(['fetch', url, options.method, options.body?.get?.('upload')?.name, options.headers?.['X-Requested-With']]); return { status: 200, json: async () => [42] }; };
  const images = createAttachmentImages({ grist, doc, fetcher, toDataUrl: async () => 'data:image/png;base64,AA' });
  const fichier = new File([new Uint8Array(10)], 'logo.png', { type: 'image/png' });
  assert.equal(await images.upload(fichier), 42);
  assert.deepEqual(appels, [['jeton', { readOnly: false }], ['fetch', 'https://grist.numerique.gouv.fr/api/docs/abc/attachments?auth=j', 'POST', 'logo.png', 'XMLHttpRequest']]);
  assert.equal(await images.load(42), 'data:image/png;base64,AA', 'l\'image envoyée se montre sans la relire');
  assert.equal(appels.length, 2);
  assert.equal(imageFileProblem({ type: 'application/pdf', size: 3 }), 'valueLogo.notImage');
  assert.equal(imageFileProblem({ type: 'image/png', size: IMAGE_MAX_BYTES + 1 }), 'valueLogo.tooBig');
  assert.equal(imageFileProblem(null), 'valueLogo.notImage');
  await assert.rejects(images.upload(new File(['x'], 'a.txt', { type: 'text/plain' })), /valueLogo\.notImage/);
  const ailleurs = createAttachmentImages({ grist, doc: { querySelector: () => null }, fetcher });
  await assert.rejects(ailleurs.upload(fichier), /valueLogo\.noHost/);
  const refus = createAttachmentImages({ grist, doc, fetcher: async () => ({ status: 403 }) });
  await assert.rejects(refus.upload(fichier), /valueLogo\.upload/);
});

test('le brouillon : choisir, retirer, revenir à ce qui est dans Grist', () => {
  const fichier = { name: 'a.png' };
  let draft = setValueLogo({ valueLogos: {} }, 'Ville', 'Pessac', fichier);
  assert.deepEqual(draft.valueLogos, { Ville: { Pessac: fichier } });
  draft = setValueLogo(draft, 'Ville', 'Talence', null);
  assert.deepEqual(draft.valueLogos, { Ville: { Pessac: fichier, Talence: null } });
  draft = setValueLogo(setValueLogo(draft, 'Ville', 'Pessac', undefined), 'Ville', 'Talence', undefined);
  assert.deepEqual(draft.valueLogos, {});
});

test('la fiche : un choix tapé porte son logo', () => {
  const column = { id: 'Ville', label: 'Ville', type: 'Choice', choices: [{ value: 'Pessac' }, { value: 'Talence' }] };
  const block = tagBlock({ id: 1, Ville: 'Pessac' }, column, new Map([['Pessac', 7]]));
  assert.deepEqual(block.choices.map(c => [c.value, c.logo ?? null]), [['Pessac', 7], ['Talence', null]]);
});

test('textes des logos des valeurs tapées en français et en anglais, sans nom de table technique', () => {
  for (const [key, text] of Object.entries(SETUP_TEXTS).filter(([k]) => k.startsWith('valueLogo.'))) {
    assert.ok(text.fr && text.en, key);
    assert.doesNotMatch(`${text.fr} ${text.en}`, /Calendrier_/, key);
  }
});
