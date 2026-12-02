// Les agendas en lien (idée d'Antoine du 02/12/2026 : « inclure un lien live, en acceptant tout type d'agenda existant » ; choix du même jour : liens directs seulement, sans
// relais). La liste est un réglage de la vue (`cal_feeds`), écrit au seul geste ; le widget relit chaque lien à son ouverture. Un agenda qui refuse d'être lu par une page web
// (pas d'en-tête CORS) le dit, avec la raison. Pur : aucun réseau, aucun DOM.

export const OPTION_FEEDS = 'cal_feeds';
export const MAX_FEEDS = 5;
const MAX_NAME = 60;

// Le lien tapé ou collé, en https : « webcal:// » (iCloud, Outlook) devient « https:// » ; un lien en http ou d'un autre schéma est refusé (clé de texte en erreur).
export function feedUrl(text) {
  const raw = String(text ?? '').trim().replace(/^webcals?:\/\//i, 'https://');
  let url;
  try { url = new URL(raw); } catch (error) { throw new Error('feeds.badUrl'); }
  if (url.protocol !== 'https:') throw new Error('feeds.notHttps');
  return url.href;
}

// Le nom montré : celui donné, sinon l'hôte du lien (« calendar.google.com »).
export function feedName(name, url) {
  const given = String(name ?? '').trim().slice(0, MAX_NAME);
  if (given) return given;
  try { return new URL(url).hostname; } catch (error) { return ''; }
}

// La liste enregistrée, nettoyée : [{ url, name }], liens https sans double, cinq au plus.
export function cleanFeeds(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (const item of raw) {
    let url;
    try { url = feedUrl(item?.url); } catch (error) { continue; }
    if (seen.has(url)) continue;
    seen.add(url);
    out.push({ url, name: feedName(item?.name, url) });
  }
  return out.slice(0, MAX_FEEDS);
}

// La liste avec un agenda de plus (erreur : lien déjà là, ou cinq déjà) ou de moins.
export function withFeed(list, { url, name }) {
  const current = cleanFeeds(list);
  const clean = feedUrl(url);
  if (current.some(feed => feed.url === clean)) throw new Error('feeds.already');
  if (current.length >= MAX_FEEDS) throw new Error('feeds.limit');
  return [...current, { url: clean, name: feedName(name, clean) }];
}
export const withoutFeed = (list, url) => cleanFeeds(list).filter(feed => feed.url !== url);

// L'identifiant d'un agenda : « ics:1 », selon sa place ; ses lignes sont « ics:1:7 » (overlay.js les sait étrangères à la table lue).
export const feedIdOf = index => `ics:${index + 1}`;

// Pourquoi un lien ne se lit pas, en clé de texte. Le navigateur ne dit pas la raison d'un refus réseau : une erreur sans réponse est un refus CORS ou un lien injoignable.
export function feedProblem(error) {
  const text = String(error?.message ?? error ?? '');
  if (/^feeds\.\w+$/.test(text)) return text;
  if (/agenda illisible/.test(text)) return 'feeds.notIcs';
  if (/^http \d+/.test(text)) return 'feeds.http';
  return 'feeds.blocked';
}

// La fenêtre des répétitions dépliées : six mois avant aujourd'hui, dix-huit après.
export function feedWindow(today) {
  const [y, m, d] = String(today).split('-').map(Number);
  const at = months => { const t = new Date(Date.UTC(y, m - 1 + months, d)); return t.toISOString().slice(0, 10); };
  return { from: at(-6), to: at(18) };
}
