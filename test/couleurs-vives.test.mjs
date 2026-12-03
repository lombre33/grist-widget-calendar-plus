// Retours d'Antoine du 03/12/2026 (suite) : des blocs d'événements moins ternes, lisibles en clair comme en sombre ; et, dans « Nouvel attribut », des cartes grisées qui se
// distinguent des cartes prêtes par un mot. Pur, sous Node.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ColorMath } from '../kit/js/color-math.js';
import { hueOf, isDark, vividLines, vividPair } from '../app/side/vivid.js';
import { TEMPLATES, badgeOf } from '../app/grist/attribute-actions.js';
import { TEXTS } from '../app/texts.js';

const LIGHT = { surface: '#ffffff', text: '#1f2937', accentSoft: '#e8f0fe', accentInk: '#2558c4' };
const DARK = { surface: '#1e2430', text: '#e6e9ef', accentSoft: '#24324b', accentInk: '#74a3f7' };
const chroma = hex => { const { s, v } = ColorMath.rgbToHsv(ColorMath.toRgb(hex)); return s * v; };
// Les couleurs que Grist propose pour ses choix (fond pastel, encre saturée) et celles de la démonstration.
const GRIST = [
  { fond: '#D0DCFF', texte: '#1D4ED8' }, { fond: '#C8F7C5', texte: '#15803D' }, { fond: '#FECDD3', texte: '#BE123C' },
  { fond: '#FEF3C7', texte: '#92400E' }, { fond: '#E9D5FF', texte: '#7E22CE' }, { fond: '#dff5e8', texte: '#146c48' }, { fond: '#fdf0d5', texte: '#8a5a00' },
  { fond: '#D0DCFF' }, { texte: '#BE123C' },
];

test('la teinte d\'une couleur d\'événement : celle de sa couleur la plus vive ; un gris n\'en a pas', () => {
  assert.ok(Math.abs(hueOf({ fond: '#D0DCFF', texte: '#1D4ED8' }) - 224) < 3);
  assert.equal(hueOf({ fond: '#eeeeee', texte: '#555555' }), null);
  assert.equal(hueOf(null), null);
  assert.equal(hueOf({ fond: 'pas une couleur' }), null);
});

test('le thème sombre se lit à sa surface', () => {
  assert.equal(isDark('#ffffff'), false);
  assert.equal(isDark('#1e2430'), true);
});

test('en clair, le fond est plus vif que le pastel de Grist, et l\'encre se lit à 4,5:1 (échoue sur l\'ancien rendu, qui gardait le pastel)', () => {
  for (const couleur of GRIST) {
    const [line] = vividLines([{ id: 1, couleur }], LIGHT);
    assert.ok(ColorMath.contrast(line.couleur.texte, line.couleur.fond) >= 4.5, JSON.stringify(line.couleur));
    if (couleur.fond) assert.ok(chroma(line.couleur.fond) > chroma(couleur.fond), `${couleur.fond} → ${line.couleur.fond}`);
    assert.ok(ColorMath.contrast(line.couleur.fond, LIGHT.surface) >= 1.2, 'le bloc se détache de la surface');
  }
});

test('en sombre, le fond est profond (plus de pastel qui éblouit sur la surface sombre) et l\'encre claire se lit à 4,5:1', () => {
  for (const couleur of GRIST) {
    const [line] = vividLines([{ id: 1, couleur }], DARK);
    assert.ok(ColorMath.luminance(line.couleur.fond) < 0.15, `fond ${line.couleur.fond}`);
    assert.ok(ColorMath.luminance(line.couleur.texte) > ColorMath.luminance(line.couleur.fond));
    assert.ok(ColorMath.contrast(line.couleur.texte, line.couleur.fond) >= 4.5, JSON.stringify(line.couleur));
  }
});

test('toutes les teintes, de 10° en 10°, se lisent à 4,5:1 dans les deux thèmes', () => {
  for (let h = 0; h < 360; h += 10) {
    for (const theme of [LIGHT, DARK]) {
      const { fond, texte } = vividPair(h, theme.surface);
      assert.ok(ColorMath.contrast(texte, fond) >= 4.5, `${h}° ${theme.surface} : ${texte} sur ${fond}`);
    }
  }
});

test('une ligne sans couleur prend la teinte de l\'accent ; un gris (agenda superposé sans couleur) reste tel quel ; sans thème, rien ne change', () => {
  const grey = { fond: '#eef1f6', texte: '#4b5563' };
  const [plain, gris] = vividLines([{ id: 1 }, { id: 2, couleur: grey }], LIGHT);
  assert.ok(Math.abs(hueOf(plain.couleur) - hueOf({ texte: LIGHT.accentInk })) < 4);
  assert.deepEqual(gris.couleur, grey);
  const lines = [{ id: 1, couleur: GRIST[0] }];
  assert.equal(vividLines(lines, null), lines);
  assert.equal(vividLines(lines, { surface: 'rien' }), lines);
});

test('la ligne ravivée garde tout le reste et n\'est jamais modifiée en place', () => {
  const line = { id: 7, titre: 'Point', debut: '2026-12-03T09:00', couleur: { ...GRIST[0] } };
  const [out] = vividLines([line], LIGHT);
  assert.equal(out.titre, 'Point');
  assert.deepEqual(line.couleur, GRIST[0]);
});

test('Nouvel attribut : une carte grisée porte un mot court (Bientôt, Sans annuaire, Vérification…), en français et en anglais', () => {
  for (const template of TEMPLATES.filter(x => !x.ready)) assert.equal(badgeOf(template.reason), 'attr.badge.soon');
  assert.equal(badgeOf('attr.reason.directoryWait'), 'attr.badge.wait');
  assert.equal(badgeOf('attr.reason.directoryNone'), 'attr.badge.directory');
  assert.equal(badgeOf('attr.reason.directoryRefused'), 'attr.badge.directory');
  for (const key of ['attr.badge.soon', 'attr.badge.wait', 'attr.badge.directory']) assert.ok(TEXTS[key]?.fr && TEXTS[key]?.en, key);
});
