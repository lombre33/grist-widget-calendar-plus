// Les agendas en lien, côté page : chaque lien lu par `fetch` à l'ouverture du widget, quand la liste change, et au retour sur la page après un quart d'heure ; ses événements
// en lignes du module, en lecture seule. Le lecteur (ics-read.js, feed-lines.js) ne se charge qu'au premier agenda. Aucun écrit dans Grist.
import { readChecklist } from '../grist/checklist.js';
import { feedIdOf, feedProblem, feedWindow } from './feeds.js';

const STALE_MS = 15 * 60 * 1000;
const TIMEOUT_MS = 20000;

// fetchText(url) → le texte, ou une erreur (« http 404 », refus du navigateur) ; zone() : le fuseau du calendrier ; today() : « AAAA-MM-JJ » ; onChange() : redessiner.
export function createFeeds({ fetchText, zone, today, onChange, now = () => Date.now() }) {
  let list = [];
  let results = [];
  let loadedAt = 0;
  let round = 0;

  async function readOne(feed, index) {
    const feedId = feedIdOf(index);
    try {
      const [{ parseIcs }, { feedLines }] = await Promise.all([import('./ics-read.js'), import('./feed-lines.js')]);
      const parsed = parseIcs(await fetchText(feed.url));
      const { from, to } = feedWindow(today());
      const read = feedLines(parsed, { feedId, zone: zone(), from, to, name: feed.name });
      return { feedId, ...feed, lines: read.lines, cut: read.cut, problem: null };
    } catch (error) {
      return { feedId, ...feed, lines: [], cut: false, problem: feedProblem(error) };
    }
  }

  async function load() {
    const mine = ++round;
    loadedAt = now();
    results = list.map((feed, index) => ({ feedId: feedIdOf(index), ...feed, lines: [], cut: false, problem: null, loading: true }));
    onChange();
    const read = await Promise.all(list.map((feed, index) => readOne(feed, index)));
    if (mine !== round) return;
    results = read;
    onChange();
  }

  const find = id => {
    const feedId = String(id).split(':').slice(0, 2).join(':');
    return results.find(r => r.feedId === feedId) ?? null;
  };

  return {
    // La liste enregistrée a peut-être changé : relire seulement si elle n'est plus la même.
    use(next) {
      if (JSON.stringify(next) === JSON.stringify(list)) return;
      list = next;
      load();
    },
    reload: () => load(),
    // Au retour sur la page : relire si la dernière lecture date de plus d'un quart d'heure.
    wake() { if (list.length && now() - loadedAt > STALE_MS) load(); },
    results: () => results,
    lines: () => results.flatMap(r => r.lines),
    lineOf: id => find(id)?.lines.find(line => line.id === id) ?? null,
    // La fiche d'un événement d'agenda : le nom de l'agenda, sa description (ses « - [ ] » se lisent, sans se cocher : l'agenda n'est pas à nous).
    detailsOf(id) {
      const line = find(id)?.lines.find(l => l.id === id);
      return { agenda: find(id)?.name ?? '', kind: '', rows: [], notes: line?.description?.trim() ? readChecklist(line.description) : null };
    },
    isFeed: id => typeof id === 'string' && id.startsWith('ics:'),
  };
}

// Lire un lien depuis la page : sans cookie, avec un délai ; une réponse qui n'est pas 2xx est une erreur « http NNN ».
export async function fetchFeed(url, { fetchImpl = globalThis.fetch, timeout = TIMEOUT_MS } = {}) {
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeout) : null;
  try {
    const response = await fetchImpl(url, { credentials: 'omit', cache: 'no-store', redirect: 'follow', signal: controller?.signal });
    if (!response.ok) throw new Error(`http ${response.status}`);
    return await response.text();
  } finally {
    if (timer) clearTimeout(timer);
  }
}
