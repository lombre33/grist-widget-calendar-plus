// « Reporter » dans la fiche (idée d'Antoine du 02/12/2026, « replacer une tâche ou un événement à une date donnée ») : le geste de la personne, pas un rappel automatique (celui-là
// demande un moteur qui tourne page fermée : Automation+). L'événement part au jour choisi ; son heure et sa durée restent. Pur : aucun Grist, aucun DOM.
import { ajouterJours, debutDeSemaine, ecartEnJours, estJour } from '../../kit/js/calendrier/noyau/dates.js';

const dayOf = text => (typeof text === 'string' && estJour(text.slice(0, 10)) ? text.slice(0, 10) : null);
const shift = (text, n) => `${ajouterJours(text.slice(0, 10), n)}${text.slice(10)}`;

// Les dates du module ({ debut, fin }) après le report au jour `target` ; un événement « Sans date » reçoit ce jour. null quand rien ne change (ou un jour illisible).
export function postponed(line, target) {
  if (!estJour(target)) return null;
  const start = dayOf(line?.debut);
  if (!start) return { debut: target, fin: null };
  const n = ecartEnJours(start, target);
  if (n === 0) return null;
  return { debut: shift(line.debut, n), fin: dayOf(line.fin) ? shift(line.fin, n) : null };
}

// Les pastilles de la fiche : demain, lundi prochain (le lundi de la semaine qui suit `today`), et une semaine après le jour de l'événement (ou après aujourd'hui sans date).
export function postponeTargets(line, today) {
  const from = dayOf(line?.debut) ?? today;
  return [
    { key: 'tomorrow', day: ajouterJours(today, 1) },
    { key: 'monday', day: ajouterJours(debutDeSemaine(today), 7) },
    { key: 'week', day: ajouterJours(from, 7) },
  ];
}
