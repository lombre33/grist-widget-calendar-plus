// Le mini-mois de la colonne de gauche : un mois du lundi au dimanche, ses numéros de semaine ISO, aujourd'hui, et ce que montre le calendrier (le jour, sa semaine ou son mois).
// Les calculs de dates sont ceux du module du kit (mêmes jours civils). Pur : aucun DOM.
import { ajouterMois, grilleDuMois, joursDeSemaine, premierDuMois, semaineDeLaLigne } from '../../kit/js/calendrier/noyau/dates.js';
import { titreDuMois } from '../../kit/js/calendrier/noyau/format.js';

// Les jours que le calendrier montre : la semaine entière en vue Semaine, le jour seul sinon (en vue Mois, le mini-mois souligne le jour courant).
export function shownDays(view, current) {
  if (!current) return [];
  return view === 'semaine' ? joursDeSemaine(current) : [current];
}

export const shiftMonth = (month, n) => premierDuMois(ajouterMois(premierDuMois(month), n));

// { title, weeks: [{ number, days: [{ day, n, out, today, shown }] }] } pour le mois qui contient `month`.
export function miniMonth(month, { today, view, current, language = 'fr' }) {
  const shown = new Set(shownDays(view, current));
  const weeks = grilleDuMois(premierDuMois(month)).map(line => ({
    number: semaineDeLaLigne(line.map(cell => cell.jour)),
    days: line.map(cell => ({ day: cell.jour, n: Number(cell.jour.slice(8, 10)), out: !cell.dansLeMois, today: cell.jour === today, shown: shown.has(cell.jour) })),
  }));
  return { title: titreDuMois(premierDuMois(month), language), weeks };
}
