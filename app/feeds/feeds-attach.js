// Les agendas en lien branchés sur l'hôte dans Grist : la lecture (feed-host.js), la fenêtre (feeds-window.js), la ligne de la roue, l'avis quand un lien ne se lit pas, et les
// gestes Ajouter / Retirer dans la pile Annuler / Rétablir. La liste vient des réglages de la vue (source.feeds()), écrits par la source au seul geste.
import { createFeeds, fetchFeed } from './feed-host.js';
import { createFeedsWindow } from './feeds-window.js';
import { feedName, feedUrl, feedWindow } from './feeds.js';
import { createRefusal } from '../grist/shell-adapter.js';

// L'avis sous le calendrier quand un agenda en lien ne se lit pas : { key, vars } ou null.
export function feedNotice(results) {
  const broken = (results ?? []).find(r => r.problem);
  return broken ? { key: 'status.feeds', vars: { name: broken.name } } : null;
}

// source : la source de Grist ; getState() ; record(entrée) : la pile de la coquille (donnée plus tard, la coquille naît après l'adaptateur) ; zone(), today() ; onChange() : redessiner.
export function attachFeeds({ I18n, source, getState, record, zone, today, onChange, fetchText = url => fetchFeed(url), doc = globalThis.document }) {
  const feeds = createFeeds({ fetchText, zone, today, onChange: () => { onChange(); win.refresh(); } });
  const gesture = async (change, key, name) => {
    const steps = await source.setFeeds(change);
    record({ key, vars: { name }, undo: steps.undo, redo: steps.redo, hint: source.keptInView?.() ? null : 'done.keepHint' });
  };
  // Un fichier .ics choisi sur l'ordinateur, ajouté à la table lue d'un coup ; « Annuler » retire ses lignes tant qu'elles n'ont pas changé.
  async function importFile(file) {
    const [{ parseIcs }, { feedLines }] = await Promise.all([import('./ics-read.js'), import('./feed-lines.js')]);
    const parsed = parseIcs(await file.text());
    const { from, to } = feedWindow(today());
    const made = await source.importLines(feedLines(parsed, { feedId: 'import', zone: zone(), from, to }).lines);
    if (made.undo) record({ key: 'done.import', vars: { n: made.count, table: getState()?.tableId ?? '' }, undo: () => source.replay(made.undo, made.redo), redo: () => source.replay(made.redo, made.undo) });
    return made;
  }
  const win = createFeedsWindow({
    onImport: importFile, importRefusal: () => createRefusal(getState()),
    I18n, list: () => source.feeds(), results: () => feeds.results(),
    onAdd: feed => gesture({ add: feed }, 'done.feedAdd', feedName(feed.name, feedUrl(feed.url))),
    onRemove: url => gesture({ remove: url }, 'done.feedRemove', source.feeds().find(f => f.url === url)?.name ?? url),
  });
  doc?.addEventListener?.('visibilitychange', () => { if (!doc.hidden) feeds.wake(); });
  return {
    feeds,
    window: win,
    // « Retirer de la liste » d'un agenda en lien, depuis la colonne de gauche : le même geste que dans la fenêtre.
    remove: url => gesture({ remove: url }, 'done.feedRemove', source.feeds().find(f => f.url === url)?.name ?? url),
    menu: { problem: () => (getState()?.status === 'ready' ? null : 'menu.notReady'), open: () => win.open() },
    // Après chaque état neuf de la source : relire les liens si la liste enregistrée a changé (à l'ouverture, elle passe de rien à la liste).
    sync() { if (getState()?.status === 'ready') feeds.use(source.feeds()); },
  };
}
