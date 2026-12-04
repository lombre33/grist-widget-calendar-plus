// Emplacements de la fiche (retour d'Antoine du 04/12/2026) : un ou plusieurs attributs dans le bandeau (là où s'affiche « ATELIER »), un attribut en sous-titre, une Image en logo
// en haut à droite près du titre. Le modèle (presentation.js), ce que la fiche en lit (details.js), l'image lue par l'API de Grist (attachment-images.js), et les réglages de l'agenda.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanPresentation, headerOf, placeOf, renamedPresentation, withPlace } from '../app/grist/presentation.js';
import { eventDetails } from '../app/bubble/details.js';
import { IMAGE_MAX_BYTES, createAttachmentImages } from '../app/grist/attachment-images.js';
import { parseSettings } from '../app/grist/agenda-templates.js';
import { TEXTS } from '../app/texts.js';
import { SETUP_TEXTS } from '../app/setup/setup-texts.js';

test('modèle : le bandeau est le type par défaut ; placer un attribut le retire de sa place d\'avant ; sous-titre et logo n\'en prennent qu\'un ; le bandeau d\'origine ne s\'écrit pas', () => {
  assert.deepEqual(headerOf({}, 'Type'), ['Type']);
  assert.deepEqual(headerOf({}, null), []);
  assert.equal(placeOf({}, 'Type', 'Type'), 'header');
  assert.equal(placeOf({}, 'Ville', 'Type'), 'panel');
  let shown = withPlace({}, 'Ville', 'header', 'Type');
  assert.deepEqual(shown, { header: ['Type', 'Ville'] });
  shown = withPlace(shown, 'Public', 'subtitle', 'Type');
  assert.equal(placeOf(shown, 'Public', 'Type'), 'subtitle');
  shown = withPlace(shown, 'Ville', 'subtitle', 'Type');
  assert.deepEqual(shown, { subtitle: 'Ville' }, 'Public revient dans l\'encadré, Ville quitte le bandeau (redevenu le type seul, il ne s\'écrit plus)');
  assert.equal(placeOf(shown, 'Public', 'Type'), 'panel');
  shown = withPlace(shown, 'Ville', 'panel', 'Type');
  assert.deepEqual(shown, {}, 'le type seul au bandeau : rien d\'écrit');
  shown = withPlace(shown, 'Type', 'panel', 'Type');
  assert.deepEqual(shown, { header: [] }, 'le type retiré du bandeau : un bandeau vide se garde');
  assert.equal(placeOf(shown, 'Type', 'Type'), 'panel');
  shown = withPlace(withPlace({}, 'Photo', 'logo', 'Type'), 'Affiche', 'logo', 'Type');
  assert.deepEqual(shown, { logo: 'Affiche' });
  assert.deepEqual(withPlace({ logo: 'Photo' }, 'Photo', 'header', 'Type'), { header: ['Type', 'Photo'] });
  assert.deepEqual(withPlace({}, 'Ville', 'header', null), { header: ['Ville'] });
  assert.deepEqual(withPlace({ header: ['Ville'] }, 'Ville', 'panel', null), {});
});

test('nettoyage et renommage : bandeau (même vide) et sous-titre gardés, n\'importe quoi retiré ; une colonne créée suit son identifiant', () => {
  assert.deepEqual(cleanPresentation({ header: [], subtitle: 'Ville', logo: 'Photo' }), { header: [], subtitle: 'Ville', logo: 'Photo' });
  assert.deepEqual(cleanPresentation({ header: ['A', 'A', 3, ''], subtitle: 4 }), { header: ['A'] });
  assert.deepEqual(cleanPresentation({ header: 'A', subtitle: '' }), {});
  const rename = new Map([['nouveau-1', 'Salle'], ['nouveau-2', 'Photo_1']]);
  assert.deepEqual(renamedPresentation({ header: ['Type', 'nouveau-1'], subtitle: 'nouveau-1', logo: 'nouveau-2' }, rename), { header: ['Type', 'Salle'], subtitle: 'Salle', logo: 'Photo_1' });
});

const COL = {
  type: { id: 'Type', label: 'Type', type: 'Choice', choices: [{ value: 'Atelier' }] },
  ville: { id: 'Ville', label: 'Ville', type: 'Choice', choices: [{ value: 'Bordeaux' }] },
  public: { id: 'Public', label: 'Public', type: 'ChoiceList', choices: [{ value: 'Élèves' }, { value: 'Parents' }] },
  photo: { id: 'Photo', label: 'Photo', type: 'Attachments' },
  lien: { id: 'Lien', label: 'Lien', type: 'Text', options: { widget: 'HyperLink' } },
};
const ROW = { id: 1, Type: 'Atelier', Ville: 'Bordeaux', Public: ['L', 'Élèves', 'Parents'], Photo: ['L', 12, 13], Lien: 'https://exemple.fr' };
const fiche = presentation => eventDetails({ table: 'Evenements', row: ROW, attributes: [COL.type, COL.ville, COL.public, COL.photo], fields: [COL.lien], colorColumn: COL.type, presentation });
const encadre = details => (details.items ?? []).map(item => item.colId ?? item.id);

test('fiche : par défaut le type au bandeau, hors de l\'encadré, ni sous-titre ni logo (comme avant)', () => {
  const details = fiche(null);
  assert.equal(details.kind, 'Atelier');
  assert.equal('subtitle' in details, false);
  assert.equal('logo' in details, false);
  assert.deepEqual(encadre(details), ['Ville', 'Public', 'Photo', 'Lien']);
});

test('fiche : bandeau Type et Ville, sous-titre Public, logo Photo (sa première image) ; tous trois quittent l\'encadré', () => {
  const details = fiche({ header: ['Type', 'Ville'], subtitle: 'Public', logo: 'Photo' });
  assert.equal(details.kind, 'Atelier · Bordeaux');
  assert.equal(details.subtitle, 'Élèves, Parents');
  assert.deepEqual(details.logo, { colId: 'Photo', id: 12 });
  assert.deepEqual(encadre(details), ['Lien']);
  assert.equal(fiche({ subtitle: 'Lien' }).subtitle, 'https://exemple.fr', 'un champ peut être en sous-titre');
});

test('fiche : bandeau vide, le type revient dans l\'encadré ; valeur vide ou colonne disparue, rien ne s\'affiche', () => {
  const vide = fiche({ header: [] });
  assert.equal(vide.kind, '');
  assert.deepEqual(encadre(vide).slice(0, 1), ['Type']);
  const sans = eventDetails({ table: 'Evenements', row: { ...ROW, Ville: '', Photo: null }, attributes: [COL.type, COL.ville, COL.photo], colorColumn: COL.type, presentation: { header: ['Ville', 'Absente'], subtitle: 'Absente', logo: 'Photo' } });
  assert.equal(sans.kind, '');
  assert.equal('subtitle' in sans, false);
  assert.equal('logo' in sans, false);
});

// Un faux fetch : rend une réponse dont le Blob a ce type et cette taille.
function banc({ type = 'image/png', size = 100, status = 200, base = 'https://grist.numerique.gouv.fr/api/docs/abc' } = {}) {
  const appels = [];
  const grist = { docApi: { getAccessToken: async options => { appels.push(['jeton', options]); return { baseUrl: base, token: 'j t' }; } } };
  const doc = { querySelector: () => ({ getAttribute: () => "default-src 'none'; connect-src 'self' https://grist.numerique.gouv.fr https://docs.getgrist.com" }) };
  const fetcher = async (url, options) => { appels.push(['fetch', url, options]); return { status, blob: async () => ({ type, size }) }; };
  return { appels, images: createAttachmentImages({ grist, doc, fetcher, toDataUrl: async blob => `data:${blob.type};base64,AAAA` }) };
}

test('logo : l\'image lue par l\'API de Grist avec le jeton en lecture seule, montrée en data: ; lue une fois', async () => {
  const { appels, images } = banc();
  assert.equal(await images.load(12), 'data:image/png;base64,AAAA');
  assert.equal(await images.load(12), 'data:image/png;base64,AAAA');
  assert.deepEqual(appels.filter(a => a[0] === 'fetch').map(a => a[1]), ['https://grist.numerique.gouv.fr/api/docs/abc/attachments/12/download?auth=j%20t']);
  assert.deepEqual(appels[0], ['jeton', { readOnly: true }]);
  assert.equal(appels[1][2].credentials, 'omit');
});

test('logo : rien pour un autre type de fichier, une image trop lourde, une réponse refusée, un hôte que la politique ne permet pas, un numéro invalide, ou sans Grist', async () => {
  assert.equal(await banc({ type: 'application/pdf' }).images.load(1), null);
  assert.equal(await banc({ size: IMAGE_MAX_BYTES + 1 }).images.load(1), null);
  assert.equal(await banc({ status: 403 }).images.load(1), null);
  const ailleurs = banc({ base: 'https://grist.ailleurs.fr/api/docs/abc' });
  assert.equal(await ailleurs.images.load(1), null);
  assert.equal(ailleurs.appels.some(a => a[0] === 'fetch'), false, 'rien ne part vers un hôte non permis');
  assert.equal(await banc().images.load(0), null);
  assert.equal(await banc().images.load('12'), null);
  assert.equal(await createAttachmentImages({ grist: null, fetcher: null }).load(3), null);
  const casse = createAttachmentImages({ grist: { docApi: { getAccessToken: async () => { throw new Error('refusé'); } } }, doc: { querySelector: () => null }, fetcher: async () => ({}) });
  assert.equal(await casse.load(3), null, 'une erreur ne remonte pas');
});

test('réglages d\'un agenda : bandeau et sous-titre relus ; « Enregistrer » les remplace, les retire quand ils ne sont plus donnés', async () => {
  assert.deepEqual(parseSettings({ fields: ['Type'], header: ['Type', 'Ville'], subtitle: 'Public', logo: 'Photo' }), { fields: ['Type'], header: ['Type', 'Ville'], subtitle: 'Public', logo: 'Photo' });
  const { agendaGestures } = await import('../app/grist/agenda-source.js');
  let settings = { fields: ['Type'], header: ['Ville'], subtitle: 'Public', template: 'pui' };
  const state = { agenda: { id: 1, settings }, status: 'ready', model: { tables: { Calendrier_Agendas: { columns: [{ id: 'Settings', isFormula: false }] } } } };
  const port = { apply: async actions => { for (const a of actions) if (a[0] === 'UpdateRecord') settings = JSON.parse(a[3].Settings); return []; } };
  const files = agendaGestures({ state, port, pending: { track: p => p }, reload: async () => { state.agenda.settings = settings; }, identity: async () => null, current: { get: () => 1, set: () => {} } });
  await files.setAgendaSetup(['Type'], { logo: 'Photo' });
  assert.deepEqual([settings.header, settings.subtitle, settings.logo, settings.template], [undefined, undefined, 'Photo', 'pui']);
});

test('textes des emplacements en français et en anglais', () => {
  const all = { ...TEXTS, ...SETUP_TEXTS };
  for (const key of ['setup.place', 'setup.place.panel', 'setup.place.header', 'setup.place.subtitle', 'setup.place.logo', 'setup.place.logoKind', 'setup.place.imageText', 'setup.place.note', 'card.logo']) {
    assert.ok(all[key]?.fr && all[key]?.en, key);
  }
});

test('une Image (Pièces jointes) est un champ qu\'on peut ajouter à la fiche : dans l\'encadré, son nombre d\'images ; vide, rien', async () => {
  const { fieldRow } = await import('../app/bubble/fields.js');
  const { canBeAttribute } = await import('../app/setup/setup-model.js');
  const { fieldColumns } = await import('../app/side/attributes.js');
  assert.equal(canBeAttribute({ ...COL.photo, isFormula: false }), true);
  assert.deepEqual(fieldColumns([COL.photo], {}, ['Photo']).map(c => c.id), ['Photo']);
  assert.equal(fieldRow(COL.photo, ['L', 12, 13]).value, '2 images');
  assert.equal(fieldRow(COL.photo, ['L', 12], 'en').value, '1 image');
  assert.equal(fieldRow(COL.photo, ['L']), null);
  assert.equal(fieldRow(COL.photo, null), null);
});
