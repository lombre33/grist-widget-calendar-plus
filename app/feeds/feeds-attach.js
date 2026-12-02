// Les agendas en lien branchés sur l'hôte dans Grist : la lecture (feed-host.js), la fenêtre (feeds-window.js), la ligne de la roue, l'avis quand un lien ne se lit pas, et les
// gestes Ajouter / Retirer dans la pile Annuler / Rétablir. La liste vient des réglages de la vue (source.feeds()), écrits par la source au seul geste.
import { createFeeds, fetchFeed } from './feed-host.js';
import { createFeedsWindow } from './feeds-window.js';
import { feedName, feedUrl } from './feeds.js';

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
    record({ key, vars: { name }, undo: steps.undo, redo: steps.redo });
  };
  const win = createFeedsWindow({
    I18n, list: () => source.feeds(), results: () => feeds.results(),
    onAdd: feed => gesture({ add: feed }, 'done.feedAdd', feedName(feed.name, feedUrl(feed.url))),
    onRemove: url => gesture({ remove: url }, 'done.feedRemove', source.feeds().find(f => f.url === url)?.name ?? url),
  });
  doc?.addEventListener?.('visibilitychange', () => { if (!doc.hidden) feeds.wake(); });
  return {
    feeds,
    window: win,
    menu: { problem: () => (getState()?.status === 'ready' ? null : 'menu.notReady'), open: () => win.open() },
    // Après chaque état neuf de la source : relire les liens si la liste enregistrée a changé (à l'ouverture, elle passe de rien à la liste).
    sync() { if (getState()?.status === 'ready') feeds.use(source.feeds()); },
  };
}
