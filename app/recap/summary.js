// Les totaux de « Temps passé » à la manière de Google Agenda (maquette E v2 d'Antoine, 04/12/2026) : d'abord le total de la période, comparé à la précédente, la moyenne par
// jour, semaine ou mois, et le nombre d'événements comptés ; puis la répartition par valeur, chacune avec sa part et son écart ; le détail par colonne vient après (recap-window.js).
// Pur : aucun Grist, aucun DOM.

// L'unité de la moyenne : la semaine se lit par jour, le mois par semaine, l'année par mois.
export const AVERAGE_UNITS = Object.freeze({ semaine: 'day', mois: 'week', annee: 'month' });

// L'écart d'une période à la précédente (minutes) : { kind: 'up' | 'down' | 'same' | 'new' | 'none', minutes, percent }.
// 'new' : rien avant, quelque chose maintenant (un pourcentage n'aurait pas de sens) ; 'none' : rien ni avant ni maintenant.
export function compare(minutes, before) {
  if (!before) return { kind: minutes ? 'new' : 'none', minutes, percent: null };
  const delta = minutes - before;
  if (!delta) return { kind: 'same', minutes: 0, percent: 0 };
  return { kind: delta > 0 ? 'up' : 'down', minutes: Math.abs(delta), percent: Math.round((Math.abs(delta) / before) * 100) };
}

// recap, previous : timeRecap de la période et de la précédente ; scope : 'semaine', 'mois' ou 'annee'.
// → { total, events, allDay, unit, average (minutes par unité, arrondies), versus }.
export function summaryOf(recap, previous, scope) {
  const columns = recap.periods.length || 1;
  return { total: recap.total, events: recap.events ?? 0, allDay: recap.allDay ?? 0, unit: AVERAGE_UNITS[scope] ?? 'day', average: Math.round(recap.total / columns), versus: compare(recap.total, previous?.total ?? 0) };
}

// La répartition par valeur : [{ key, couleur, minutes, share (part du total, en %), ratio (0 à 1, face à la plus grosse valeur : la longueur de la barre), versus }].
// Une ligne à plusieurs valeurs compte pour chacune : les parts peuvent dépasser 100 % ensemble, le total ne compte ses heures qu'une fois.
export function distributionOf(recap, previous) {
  const top = Math.max(0, ...recap.groups.map(group => group.total));
  const before = new Map((previous?.groups ?? []).map(group => [group.key, group.total]));
  return recap.groups.map(group => ({
    key: group.key, couleur: group.couleur ?? null, minutes: group.total, share: recap.total ? Math.round((group.total / recap.total) * 100) : 0,
    ratio: top ? group.total / top : 0, versus: compare(group.total, before.get(group.key) ?? 0),
  }));
}
