// Le menu des vues (maquette v4.1, capture 48) : Jour, Semaine, Mois, Année, Liste avec leur touche, puis « Affichage » : la grille des heures, les week-ends, les numéros de
// semaine, l'heure dans le Mois (en vue Mois), la journée (en vues Jour et Semaine). Année, Liste et les cartes « Événements » arrivent au lot D : grisées, avec leur raison.
import { canStep, stepDay, toggleFlag } from './display.js';
import { keyOfView } from './shortcuts.js';

export const VIEWS = Object.freeze(['jour', 'semaine', 'mois', 'annee', 'liste']);
// Les vues que le module dessine aujourd'hui ; les autres viennent avec le correctif 0003 (lot D).
export const READY_VIEWS = Object.freeze(['jour', 'semaine', 'mois']);
export const isTimeView = view => view === 'jour' || view === 'semaine';

const hourText = (t, hour) => t('views.hour', { h: hour });

function dayStepper({ t, display, onDisplay }) {
  let current = display;
  const step = (which, sign) => () => {
    current = stepDay(current, which, sign);
    onDisplay(current);
    return { value: hourText(t, which === 'start' ? current.dayStart : current.dayEnd), decDisabled: !canStep(current, which, -1), incDisabled: !canStep(current, which, 1) };
  };
  const side = (which, joiner) => ({
    joiner,
    value: hourText(t, which === 'start' ? display.dayStart : display.dayEnd),
    dec: { id: `${which}-dec`, label: t(`views.${which}Earlier`), disabled: !canStep(display, which, -1), onPick: step(which, -1) },
    inc: { id: `${which}-inc`, label: t(`views.${which}Later`), disabled: !canStep(display, which, 1), onPick: step(which, 1) },
  });
  return { stepper: { label: t('views.day'), steps: [side('start'), side('end', t('views.to'))] } };
}

// view : la vue montrée ; display : les choix d'affichage ; onView(vue) ; onDisplay(choix) à chaque case ou réglette.
export function viewMenuItems({ t, language, view, display, onView, onDisplay }) {
  let current = display;
  const flag = (id, label, sub) => ({ check: { id, label: t(label), sub: t(sub), on: current[id], onPick: () => { current = toggleFlag(current, id); onDisplay(current); } } });
  const views = VIEWS.map(v => {
    const ready = READY_VIEWS.includes(v);
    return { id: `view-${v}`, label: t(`views.${v}`), key: keyOfView(v, language), current: v === view, disabled: !ready, reason: ready ? undefined : t('bar.soon'), onPick: () => onView(v) };
  });
  return [
    ...views,
    { separator: true },
    { check: { id: 'hours', label: t('views.grid'), sub: t('views.gridSub'), on: true, disabled: true, reason: t('bar.soon') } },
    flag('weekEnds', 'views.weekEnds', 'views.weekEndsSub'),
    flag('weekNumbers', 'views.weekNumbers', 'views.weekNumbersSub'),
    view === 'mois' ? flag('hourInMonth', 'views.hourInMonth', 'views.hourInMonthSub') : null,
    isTimeView(view) ? dayStepper({ t, display, onDisplay: next => { current = { ...current, dayStart: next.dayStart, dayEnd: next.dayEnd }; onDisplay(current); } }) : null,
    { note: t('views.foot') },
  ].filter(Boolean);
}
