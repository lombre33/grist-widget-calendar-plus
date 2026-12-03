// Les choix d'affichage du menu des vues (maquette v4.1, « Affichage ») : la grille des heures (ou les cartes « Événements »), les week-ends dans la Semaine, les numéros de semaine,
// l'heure dans le Mois, le début et la fin de la journée, le premier jour de la semaine (retour d'Antoine du 03/12 : 1 = lundi, 0 = dimanche, 6 = samedi).
// Ils restent dans le navigateur de la personne (`cal_display`, par le stockage du kit, chez GFS quand il est là), jamais dans la vue de Grist. Pur, sauf la lecture et l'écriture.
import { isPlainObject, readStore, writeStore } from '../side/store.js';

export const DISPLAY_KEY = 'cal_display';
// La journée de la maquette : de 8 h à 20 h ; ce qui tombe avant ou après reste marqué en haut ou en bas de la grille (module, `plageHoraire`).
export const DEFAULT_DISPLAY = Object.freeze({ hours: true, weekEnds: true, weekNumbers: true, hourInMonth: true, dayStart: 8, dayEnd: 20, firstDay: 1, customDays: [1, 2, 3, 4, 5, 6, 7] });
// Les premiers jours proposés (ceux d'usage : lundi en France, dimanche aux États-Unis, samedi ailleurs) ; le module en accepte de 0 à 6.
export const FIRST_DAYS = Object.freeze([1, 0, 6]);
const MIN_SPAN = 2;
const FLAGS = ['hours', 'weekEnds', 'weekNumbers', 'hourInMonth'];

const isHour = value => Number.isInteger(value) && value >= 0 && value <= 24;
// Les jours de la vue « Personnalisée » (1 = lundi … 7 = dimanche, comme `joursVisibles` du kit 0.40.0) : triés, sans doublon, jamais vides ; sinon null.
const cleanDays = raw => {
  const days = Array.isArray(raw) ? [...new Set(raw.filter(d => Number.isInteger(d) && d >= 1 && d <= 7))].sort((a, b) => a - b) : [];
  return days.length ? days : null;
};

// Une valeur lue (abîmée, ancienne, d'une autre version) devient des choix valables : chaque case manquante prend sa valeur par défaut, une journée impossible reprend 8 h – 20 h.
export function cleanDisplay(raw) {
  const value = isPlainObject(raw) ? raw : {};
  const display = { ...DEFAULT_DISPLAY };
  for (const flag of FLAGS) if (typeof value[flag] === 'boolean') display[flag] = value[flag];
  if (isHour(value.dayStart) && isHour(value.dayEnd) && value.dayEnd - value.dayStart >= MIN_SPAN) {
    display.dayStart = value.dayStart;
    display.dayEnd = value.dayEnd;
  }
  if (FIRST_DAYS.includes(value.firstDay)) display.firstDay = value.firstDay;
  const days = cleanDays(value.customDays);
  if (days) display.customDays = days;
  return display;
}

export const readDisplay = storage => cleanDisplay(readStore(storage, DISPLAY_KEY, isPlainObject, {}));
export const writeDisplay = (storage, display) => writeStore(storage, DISPLAY_KEY, cleanDisplay(display));

export const toggleFlag = (display, flag) => (FLAGS.includes(flag) ? { ...display, [flag]: !display[flag] } : display);

// Les boutons − et + de « Journée » : une heure de plus ou de moins, au moins deux heures de journée, jamais avant 0 h ni après 24 h.
export function stepDay(display, which, step) {
  if (which === 'start') return { ...display, dayStart: Math.max(0, Math.min(display.dayEnd - MIN_SPAN, display.dayStart + step)) };
  return { ...display, dayEnd: Math.max(display.dayStart + MIN_SPAN, Math.min(24, display.dayEnd + step)) };
}

export const canStep = (display, which, step) => {
  const next = stepDay(display, which, step);
  return next.dayStart !== display.dayStart || next.dayEnd !== display.dayEnd;
};

// Heures | Événements dans la barre, et « Grille des heures » dans le menu des vues : un seul choix, deux places.
export const setHours = (display, hours) => ({ ...display, hours: Boolean(hours) });

// « Premier jour » : un des jours proposés, sinon rien ne change.
// Cocher ou décocher un jour de la vue « Personnalisée » ; le dernier jour coché reste (une semaine sans jour n'a pas de sens).
export function toggleCustomDay(display, day) {
  const days = display.customDays ?? DEFAULT_DISPLAY.customDays;
  const next = days.includes(day) ? days.filter(d => d !== day) : [...days, day];
  return cleanDays(next) && Number.isInteger(day) && day >= 1 && day <= 7 ? { ...display, customDays: cleanDays(next) } : display;
}

export const setFirstDay = (display, day) => (FIRST_DAYS.includes(day) ? { ...display, firstDay: day } : display);

// Les options du module (correctifs 0002 et 0003) qui suivent ces choix ; les heures s'écrivent comme dans la maquette (« 9 h 30 », « 9:30 AM »). Un module d'avant le 0003 ignore
// `modeSemaine` : il garde la grille des heures, et l'hôte grise alors Événements.
export const moduleOptions = display => ({
  modeSemaine: display.hours ? 'heures' : 'evenements',
  // Le Mois et l'Année en cases de cartes (correctif 0012, idée d'Antoine du 03/12 : « même principe qu'à la semaine ») ; un module d'avant l'ignore.
  modeMoisAnnee: display.hours ? 'grille' : 'evenements',
  weekEnds: display.weekEnds,
  numerosSemaine: display.weekNumbers,
  heureDansLeMois: display.hourInMonth,
  plageHoraire: { debut: display.dayStart, fin: display.dayEnd },
  formatHeure: 'lisible',
  debutSemaine: display.firstDay,
  // La vue « Personnalisée » (correctif 0007, kit 0.40.0) : ses jours.
  joursVisibles: display.customDays ?? DEFAULT_DISPLAY.customDays,
});
