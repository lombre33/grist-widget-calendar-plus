// La grille des heures remplit la hauteur du cadre (maquette v4.1 : en pleine page, une heure fait bien plus que les 40 px du module) ; dans le panneau de 700 × 400, elle garde
// ses 40 px et défile. L'hôte pose la hauteur d'une heure (`--cal-heure-h`, la variable du module) ; les blocs suivent, placés en pour cent.
const MIN_HOUR_PX = 40;

// available : la hauteur visible de la grille ; count : le nombre d'heures montrées. Rend la hauteur d'une heure en pixels entiers, jamais sous le minimum du module.
export function hourHeight(available, count, min = MIN_HOUR_PX) {
  if (!(available > 0) || !(count > 0)) return min;
  return Math.max(min, Math.floor(available / count));
}

// element : la racine du module ; rien sans grille des heures (vue Mois).
export function fitHours(element) {
  const grid = element?.querySelector?.('.cal-heures');
  if (!grid) return;
  const count = Number(getComputedStyle(grid).getPropertyValue('--cal-heures-n')) || 24;
  const next = `${hourHeight(grid.clientHeight, count)}px`;
  if (element.style.getPropertyValue('--cal-heure-h') !== next) element.style.setProperty('--cal-heure-h', next);
}
