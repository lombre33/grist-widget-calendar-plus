// La gouttière que la barre de GFS laisse libre (app/chrome.js, `keepClear`) est le remplissage du cadre de l'app : un menu ou une bulle, posé dans ce cadre, doit rester en deçà
// (contrat 5.2, point 7 : rien de l'app ne passe sous la barre). `insetOf(cadre)` la lit en pixels ; sans style lisible (hors navigateur), aucune.
export const NO_INSET = Object.freeze({ top: 0, right: 0, bottom: 0, left: 0 });

export function insetOf(host) {
  const style = host?.ownerDocument?.defaultView?.getComputedStyle?.(host);
  if (!style) return NO_INSET;
  const px = name => Number.parseFloat(style[name]) || 0;
  return { top: px('paddingTop'), right: px('paddingRight'), bottom: px('paddingBottom'), left: px('paddingLeft') };
}
