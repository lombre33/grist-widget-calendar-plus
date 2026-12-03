// Les agendas dans Grist (colonne de gauche, retours d'Antoine du 03/12) : leur couleur (le sélecteur de couleur du kit, guide des apps de GFS point 15), « Retirer de la liste »,
// « Ajouter un agenda », et la peinture des lignes avant le module (agendas cachés retirés, couleur de l'agenda pour les événements qui n'en ont pas). Chaque couleur est un geste
// d'Annuler et Rétablir ; Grist garde le réglage en attente de son « Enregistrer », et l'avis le dit.
import { ColorDialog } from '../kit/js/color-dialog.js';
import { ColorMath } from '../kit/js/color-math.js';
import { createColorPalette } from '../kit/js/color-palette.js';
import { closeMenu, openMenu } from './menu.js';
import { agendaTint, fadePast, keyOfLine, paintLines } from './side/agendas.js';
import { vividLines } from './side/vivid.js';

// Les rangées de la palette proposées pour un agenda : les tons foncé, vif et clair (ni les gris, ni le pastel, trop pâle pour se distinguer).
const AGENDA_ROWS = [1, 2, 3];

// La surface et le texte du thème du moment (jetons du kit), en #rrggbb ; null quand ils ne se lisent pas.
export function themeColors(element) {
  try {
    const css = getComputedStyle(element);
    const read = name => ColorMath.parseCss(css.getPropertyValue(name).trim());
    const surface = read('--surface');
    const text = read('--text');
    return surface && text ? { surface, text, accentSoft: read('--accent-soft'), accentInk: read('--accent-ink') } : null;
  } catch (error) {
    return null;
  }
}

// getState() : l'état de la source ; source : la source de Grist (colors, setColor) ; linked : les agendas en lien (feeds-attach.js) ; toggleOverlay(tableId, on) ; openOverlays(ancre) ;
// record(entrée) : la pile de la coquille ; flash, refusal : l'avis et la raison d'un refus.
// files : les agendas-fichiers (agenda-open.js) : { create(), close(), isOpen() }, ou rien.
export function createAgendaHost({ t, getState, source, linked, toggleOverlay, openOverlays, record, flash, refusal, files = null }) {
  const ready = () => getState()?.status === 'ready';

  async function setColor(agenda, color) {
    try {
      const steps = await source.setColor(agenda.key, color);
      if (steps) record({ key: color ? 'done.color' : 'done.uncolor', vars: { name: agenda.name }, undo: steps.undo, redo: steps.redo, hint: source.keptInView() ? null : 'done.keepHint' });
    } catch (error) {
      flash(refusal(error));
    }
  }

  function colorMenu(agenda, anchor) {
    const palette = createColorPalette({
      current: agenda.color, noneLabel: t('agenda.colorNone'), rows: AGENDA_ROWS,
      onPick: color => { closeMenu(); setColor(agenda, color); },
      onNone: () => { closeMenu(); setColor(agenda, null); },
      onCustom: () => { closeMenu(); ColorDialog.open({ initial: agenda.color, onApply: ({ color }) => setColor(agenda, color) }); },
    });
    openMenu({ anchor, label: t('agenda.colorLabel', { name: agenda.name }), id: 'side-agenda-color', items: [{ content: palette.element }] });
    palette.focus();
  }

  const remove = agenda => (agenda.kind === 'feed' ? linked.remove(agenda.key.slice('feed:'.length)) : toggleOverlay(agenda.name, false));

  return {
    actions: {
      color: colorMenu,
      remove,
      add: { problem: () => (ready() ? null : 'menu.notReady'), table: anchor => openOverlays(anchor), feed: () => linked.menu.open(), create: files ? () => files.create() : null },
      // « Fermer l'agenda » : proposé seulement quand un agenda-fichier est ouvert (consigne 007, `agendaOpen`).
      closeAgenda: files ? () => files.close().catch(error => flash(refusal(error))) : null,
      agendaOpen: () => Boolean(files?.isOpen()),
    },
    // Ce que la colonne de gauche montre des agendas, à côté de la table lue.
    source: () => (ready() ? { overlays: getState().overlays ?? [], feeds: linked.feeds.results(), colors: source.colors(), label: getState().agenda?.name ?? null } : {}),
    // Les lignes données au module. `hidden` : les clés cachées par la personne ; `fallback` : la teinte des agendas superposés sans couleur choisie (le gris de la charte).
    // `now` : « AAAA-MM-JJTHH:mm » quand les événements passés s'estompent (« Masquer ce qui est passé » décochée), null sinon.
    paint(lines, { hidden, element, fallback, now = null }) {
      const state = getState();
      const theme = themeColors(element);
      const tints = new Map();
      if (theme) for (const [key, color] of Object.entries(source.colors())) { const tint = agendaTint(color, theme); if (tint) tints.set(key, tint); }
      const feedUrls = new Map(linked.feeds.results().map(result => [result.feedId, result.url]));
      const painted = vividLines(paintLines(lines, { hidden, tints, keyOf: line => keyOfLine(line, { table: state.tableId, feedUrls }), fallback: line => (line.source ? fallback : null) }), theme);
      return now ? fadePast(painted, now, theme) : painted;
    },
  };
}
