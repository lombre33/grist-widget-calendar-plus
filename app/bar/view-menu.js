// Le menu des vues (maquette v4.1, capture 48) : Jour, Semaine, Personnalisée, Mois, Année, Liste, Gantt avec leur touche, puis « Options d'affichage… » (display-window.js). Les vues que
// le module ne sait pas dessiner (Année, Liste et les cartes « Événements » avant son correctif 0003, le Gantt avant le 0006) restent grisées, avec leur raison : l'hôte lit `etat().vues`.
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

// Le menu : les vues, puis « Options d'affichage… » (audit du 23/12/2026 : quatorze lignes, dont la moitié sous le bord du panneau de 700 × 400 ; huit maintenant, sans défiler).
// view : la vue montrée ; ready : les vues que le module dessine ; onView(vue) ; onOptions() ; whiteLabel : la marque blanche (`?marque=0`, consigne 014 de GFS), où la raison du Gantt
// grisé ne nomme pas Grist Factory.
export function viewMenuItems({ t, language, view, ready = LEGACY_VIEWS, onView, onOptions, whiteLabel = Marque.on }) {
  const views = VIEWS.map(v => {
    const can = ready.includes(v);
    return { id: `view-${v}`, label: t(`views.${v}`), key: keyOfView(v, language), current: v === view, disabled: !can, reason: can ? undefined : t(v !== 'gantt' ? 'bar.soon' : whiteLabel ? 'views.ganttSoonPlain' : 'views.ganttSoon'), onPick: () => onView(v) };
  });
  return [...views, { separator: true }, { id: 'display', label: t('views.options'), title: t('display.sub'), onPick: onOptions }];
}
