// Des blocs d'événements plus vifs (retour d'Antoine du 03/12 : « les couleurs des blocs sont un peu ternes ») : la teinte de l'événement reste la sienne (le choix de sa colonne
// Couleur dans Grist, la couleur de son agenda, l'accent par défaut), mais son fond et son encre sont refaits pour le thème du moment. En clair, un fond franchement teinté et une
// encre saturée et foncée ; en sombre, un fond profond de la même teinte et une encre claire, au lieu des fonds pastel de Grist qui éblouissaient sur la surface sombre. L'encre se
// lit toujours à 4,5:1 au moins sur son fond. Un gris reste un gris (la teinte des agendas superposés sans couleur, de la charte). Pur : aucun Grist, aucun DOM.
import { ColorMath } from '../../kit/js/color-math.js';

const READABLE = 4.5;
// L'écart minimal entre le fond d'un bloc et la surface claire.
const STANDS_OUT = 1.2;
// Sous ce chroma (saturation × valeur), une couleur est un gris : elle n'a pas de teinte à raviver.
const GREY = 0.12;
// Le fond et l'encre, en teinte-saturation-valeur, selon le thème.
const LIGHT = { fond: { s: 0.3, v: 1 }, texte: { s: 0.95, v: 0.6 } };
const DARK = { fond: { s: 0.62, v: 0.42 }, texte: { s: 0.32, v: 1 } };

const parse = value => (typeof value === 'string' ? ColorMath.parseCss(value) ?? ColorMath.parseHex(value) : null);
const hsv = hex => ColorMath.rgbToHsv(ColorMath.toRgb(hex));
const hex = ({ h, s, v }) => ColorMath.toHex(ColorMath.hsvToRgb({ h, s: Math.min(1, Math.max(0, s)), v: Math.min(1, Math.max(0, v)) }));

// La teinte d'une couleur d'événement : celle de sa couleur la plus vive (le fond pastel ou l'encre saturée de Grist) ; null pour un gris.
export function hueOf(couleur) {
  const candidates = [couleur?.texte, couleur?.fond].map(parse).filter(Boolean).map(hsv);
  const best = candidates.sort((a, b) => b.s * b.v - a.s * a.v)[0];
  return best && best.s * best.v >= GREY ? best.h : null;
}

// Un thème sombre : sa surface est plus proche du noir que du blanc.
export const isDark = surface => ColorMath.contrast(surface, '#000000') < ColorMath.contrast(surface, '#ffffff');

// Le fond et l'encre vifs d'une teinte sur un thème ({ surface } en #rrggbb). L'encre s'assombrit (en clair) ou s'éclaircit (en sombre) jusqu'à se lire.
export function vividPair(h, surface) {
  const dark = isDark(surface);
  const plan = dark ? DARK : LIGHT;
  let fond = hex({ h, ...plan.fond });
  // Les teintes claires par nature (jaune, vert clair) se perdent sur un fond blanc : on les sature jusqu'à ce que le bloc se détache de la surface.
  for (let s = plan.fond.s; !dark && ColorMath.contrast(fond, surface) < STANDS_OUT && s < 0.6; s += 0.05) fond = hex({ h, s, v: plan.fond.v });
  for (let step = 0; step <= 10; step += 1) {
    const texte = dark ? hex({ h, s: plan.texte.s - step * 0.03, v: 1 }) : hex({ h, s: plan.texte.s, v: plan.texte.v - step * 0.04 });
    if (ColorMath.contrast(texte, fond) >= READABLE) return { fond, texte };
  }
  return { fond, texte: ColorMath.inkOn(fond) };
}

// Les lignes données au module, ravivées. `theme` : { surface, accentInk } (themeColors) ; une ligne sans couleur prend la teinte de l'accent. Sans thème lisible, rien ne change.
export function vividLines(lines, theme) {
  const surface = parse(theme?.surface);
  if (!surface) return lines;
  const accent = hueOf({ texte: theme.accentInk });
  return lines.map(line => {
    const h = line.couleur ? hueOf(line.couleur) : accent;
    return h === null ? line : { ...line, couleur: vividPair(h, surface) };
  });
}
