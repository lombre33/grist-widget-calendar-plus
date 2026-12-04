// Le menu des vues (maquette v4.1, capture 48) : Jour, Semaine, Mois, Année, Liste avec leur touche, puis « Affichage » : la grille des heures, les week-ends, les numéros de
// semaine, l'heure dans le Mois (en vue Mois), la journée (en vues Jour et Semaine). Les vues que le module ne sait pas dessiner (Année, Liste et les cartes « Événements » avant
// son correctif 0003, le Gantt avant le 0006) restent grisées, avec leur raison : l'hôte lit `etat().vues`.
import { FIRST_DAYS, canStep, setFirstDay, stepDay, toggleCustomDay, toggleFlag } from './display.js';
import { keyOfView } from './shortcuts.js';
import { Marque } from '../../kit/js/marque.js';

export const VIEWS = Object.freeze(['jour', 'semaine', 'personnalisee', 'mois', 'annee', 'liste', 'gantt']);
// Les vues d'un module qui ne dit pas les siennes (kit 0.34.0, avant le correctif 0003).
export const LEGACY_VIEWS = Object.freeze(['jour', 'semaine', 'mois']);
// Les vues que le module sait dessiner, dans l'ordre du menu ; state : son état (`etat()`).
export const readyViews = state => (Array.isArray(state?.vues) ? VIEWS.filter(v => state.vues.includes(v)) : [...LEGACY_VIEWS]);
// Les cartes « Événements » viennent avec le même correctif que les vues Année et Liste.
export const cardsReady = state => Array.isArray(state?.vues);
export const isTimeView = view => view === 'jour' || view === 'semaine' || view === 'personnalisee';
// Les vues où Heures | Événements a un sens : celles que le module dit (`vuesEnCartes`, correctif 0012), sinon le Jour et la Semaine.
export const hasCardMode = state => (Array.isArray(state?.vuesEnCartes) ? state.vuesEnCartes.includes(state?.vue) : isTimeView(state?.vue));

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

// « Premier jour » de la semaine (retour d'Antoine du 03/12) : lundi, dimanche ou samedi, pour la Semaine, le Mois, l'Année et le mini-mois.
function firstDayRow({ t, display, onPick }) {
  return { radios: { label: t('views.firstDay'), value: String(display.firstDay), options: FIRST_DAYS.map(day => ({ value: String(day), label: t(`views.firstDay${day}`) })), onPick: value => onPick(Number(value)) } };
}

// Les jours de la vue « Personnalisée », lundi d'abord : leur nom court en pastille, le long en infobulle (la langue de l'interface).
const MONDAY = Date.UTC(2026, 10, 2);
function customDaysRow({ t, language, display, onPick }) {
  const name = (i, weekday) => new Intl.DateTimeFormat(language, { weekday, timeZone: 'UTC' }).format(new Date(MONDAY + i * 86400000));
  const options = [1, 2, 3, 4, 5, 6, 7].map(day => ({ value: day, label: name(day - 1, 'short').replace('.', ''), title: name(day - 1, 'long') }));
  return { radios: { label: t('views.customDays'), multi: true, value: display.customDays, options, onPick } };
}

// view : la vue montrée ; display : les choix d'affichage ; ready : les vues que le module dessine ; cards : il sait les cartes ; onView(vue) ; onDisplay(choix) à chaque case ou réglette ;
// past : { hidden, onToggle } pour « Masquer ce qui est passé », la bascule de la barre, gardée ici quand la barre n'a plus la place (sous 940 px).
// whiteLabel : la marque blanche (`?marque=0`, consigne 014 de GFS) : la raison du Gantt grisé ne nomme pas Grist Factory.
export function viewMenuItems({ t, language, view, display, ready = LEGACY_VIEWS, cards = false, onView, onDisplay, past = null, whiteLabel = Marque.on }) {
  let current = display;
  const flag = (id, label, sub) => ({ check: { id, label: t(label), sub: t(sub), on: current[id], onPick: () => { current = toggleFlag(current, id); onDisplay(current); } } });
  const views = VIEWS.map(v => {
    const can = ready.includes(v);
    return { id: `view-${v}`, label: t(`views.${v}`), key: keyOfView(v, language), current: v === view, disabled: !can, reason: can ? undefined : t(v !== 'gantt' ? 'bar.soon' : whiteLabel ? 'views.ganttSoonPlain' : 'views.ganttSoon'), onPick: () => onView(v) };
  });
  return [
    ...views,
    { separator: true },
    past ? { check: { id: 'past', label: t('side.upcoming'), sub: t('views.pastSub'), on: Boolean(past.hidden), onPick: past.onToggle } } : null,
    cards ? flag('hours', 'views.grid', 'views.gridSub') : { check: { id: 'hours', label: t('views.grid'), sub: t('views.gridSub'), on: true, disabled: true, reason: t('bar.soon') } },
    flag('weekEnds', 'views.weekEnds', 'views.weekEndsSub'),
    flag('weekNumbers', 'views.weekNumbers', 'views.weekNumbersSub'),
    view === 'mois' ? flag('hourInMonth', 'views.hourInMonth', 'views.hourInMonthSub') : null,
    view === 'personnalisee' ? customDaysRow({ t, language, display: current, onPick: day => { current = toggleCustomDay(current, day); onDisplay(current); } }) : null,
    firstDayRow({ t, display: current, onPick: day => { current = setFirstDay(current, day); onDisplay(current); } }),
    isTimeView(view) ? dayStepper({ t, display, onDisplay: next => { current = { ...current, dayStart: next.dayStart, dayEnd: next.dayEnd }; onDisplay(current); } }) : null,
    { note: t('views.foot') },
  ].filter(Boolean);
}
