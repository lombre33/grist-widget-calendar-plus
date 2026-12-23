// La fenêtre « Agendas en lien » (roue) : les liens enregistrés, chacun avec ce qu'il a donné (combien d'événements, ou pourquoi il ne se lit pas) et « Retirer » ; un champ pour
// en ajouter un, son nom facultatif, et où trouver le lien chez les agendas courants. Rien n'est enregistré avant « Ajouter » ou « Retirer » ; l'hôte écrit (onAdd, onRemove).
import { h } from '../../kit/js/dom.js';
import { createFrame } from '../ui/frame.js';

const PROVIDERS = ['google', 'outlook', 'icloud', 'nextcloud', 'proton'];

// L'état d'un agenda lu, en une phrase.
export function feedStatus(result, t) {
  if (!result || result.loading) return t('feeds.loading');
  if (result.problem) return t(result.problem);
  return t(result.cut ? 'feeds.countCut' : 'feeds.count', { n: result.lines.length });
}

// list() : [{ url, name }] enregistrés ; results() : ce que chacun a donné (feed-host.js) ; onAdd({ url, name }) et onRemove(url) : promesses, refusées avec une clé de texte.
// onImport(file) : importer un fichier .ics dans la table, promesse de { count, duplicates } ; importRefusal() : la clé qui grise ce bouton, ou null.
export function createFeedsWindow({ I18n, list, results, onAdd, onRemove, onImport = null, importRefusal = () => null }) {
  const t = (key, vars) => I18n.t(key, vars);
  // Un lien tapé et pas encore ajouté serait perdu à la fermeture : la fenêtre le demande d'abord.
  const win = createFrame({ id: 'app-feeds-window', titleId: 'app-feeds-title', size: 'md', guard: { dirty: () => Boolean(url.value.trim() || name.value.trim()),
    texts: () => ({ question: t('feeds.askClose'), back: t('win.askBack'), discard: t('feeds.askDiscard'), save: t('feeds.add') }), save: () => add() } });
  const { cancel, ok } = win.addButtons();
  cancel.addEventListener('click', () => win.requestClose());
  const url = h('input', { type: 'url', id: 'feeds-url', class: 'attr-input', inputmode: 'url', autocomplete: 'off', spellcheck: 'false' });
  const name = h('input', { type: 'text', id: 'feeds-name', class: 'attr-input', autocomplete: 'off' });
  const errorLine = h('p', { class: 'attr-error', role: 'alert', hidden: true });
  const importLine = h('p', { class: 'attr-note feeds-import-result', role: 'status' });
  const file = h('input', { type: 'file', accept: '.ics,text/calendar', id: 'feeds-file', hidden: true });
  file.addEventListener('change', async () => {
    const chosen = file.files?.[0];
    file.value = '';
    if (!chosen || !onImport) return;
    importLine.textContent = t('feeds.importing');
    try {
      const made = await onImport(chosen);
      importLine.textContent = t(made.count ? (made.duplicates ? 'feeds.importedDuplicates' : 'feeds.imported') : 'feeds.importNothing', { n: made.count, duplicates: made.duplicates });
    } catch (error) {
      importLine.textContent = t(/agenda illisible/.test(String(error?.message)) ? 'feeds.notIcs' : 'feeds.importFailed');
    }
  });
  const say = key => { errorLine.textContent = key ? t(key) : ''; errorLine.hidden = !key; };
  let busy = false;
  const enter = event => { if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); add(); } };
  url.addEventListener('keydown', enter);
  name.addEventListener('keydown', enter);
  url.addEventListener('input', () => say(null));

  async function run(action) {
    if (busy) return;
    busy = true;
    ok.setAttribute('aria-disabled', 'true');
    try { await action(); say(null); return true; } catch (error) { say(/^feeds\.\w+$/.test(error?.message) ? error.message : 'feeds.saveFailed'); return false; } finally { busy = false; fill(); }
  }

  async function add() {
    if (!url.value.trim()) { say('feeds.badUrl'); url.focus(); return; }
    if (await run(() => onAdd({ url: url.value, name: name.value }))) { url.value = ''; name.value = ''; url.focus(); }
  }
  ok.addEventListener('click', () => { if (ok.getAttribute('aria-disabled') !== 'true') add(); });

  function row(feed) {
    const result = results().find(r => r.url === feed.url);
    return h('li', { class: 'feeds-item', dataset: { url: feed.url } },
      h('span', { class: 'feeds-text' }, h('span', { class: 'feeds-name' }, feed.name), h('small', { class: 'feeds-url', title: feed.url }, feed.url),
        h('small', { class: `feeds-status${result?.problem ? ' feeds-problem' : ''}`, role: 'status' }, feedStatus(result, t))),
      h('button', { type: 'button', class: 'gf-btn gf-btn-sm app-chip feeds-remove', on: { click: () => run(() => onRemove(feed.url)) } }, t('feeds.remove')));
  }

  // « Importer un fichier .ics… » : le repli quand un agenda ne laisse pas lire son lien ; grisé avec sa raison quand la table ne s'écrit pas.
  function importRow() {
    const refused = onImport ? importRefusal() : 'menu.gristOnly';
    const button = h('button', { type: 'button', class: 'gf-btn gf-btn-sm app-chip feeds-import', id: 'feeds-import', 'aria-disabled': refused ? 'true' : undefined, title: refused ? t(refused) : t('feeds.importSub'),
      on: { click: () => { if (refused) { importLine.textContent = t(refused); return; } file.click(); } } }, t('feeds.import'));
    return h('div', { class: 'feeds-import-row' }, button, file, importLine);
  }

  function fill() {
    const active = win.body.contains(document.activeElement) ? document.activeElement.id : null;
    win.setTexts({ title: t('feeds.title'), sub: t('feeds.sub'), help: t('feeds.intro'), note: t('feeds.note'), close: t('app.close') });
    cancel.textContent = t('app.close');
    ok.textContent = t('feeds.add');
    ok.setAttribute('aria-disabled', String(busy));
    const saved = list();
    win.body.replaceChildren(
      saved.length ? h('ul', { class: 'feeds-list' }, saved.map(row)) : h('p', { class: 'attr-note' }, t('feeds.none')),
      h('label', { class: 'attr-row', for: 'feeds-url' }, h('span', null, t('feeds.url')), url),
      h('label', { class: 'attr-row', for: 'feeds-name' }, h('span', null, t('feeds.name')), name),
      errorLine,
      h('p', { class: 'attr-note' }, t('feeds.secret')),
      importRow(),
      h('details', { class: 'feeds-help' }, h('summary', null, t('feeds.where')),
        h('ul', null, PROVIDERS.map(p => h('li', null, h('strong', null, t(`feeds.where.${p}.name`)), ' : ', t(`feeds.where.${p}`))))),
    );
    url.placeholder = 'https://… .ics';
    name.placeholder = t('feeds.namePlaceholder');
    if (active) document.getElementById(active)?.focus();
  }

  return {
    open() { say(null); fill(); win.show(url); },
    // Les liens viennent d'être relus, ou la langue a changé : redessiner sans perdre la saisie.
    refresh() { if (win.isOpen()) fill(); },
    retranslate() { if (win.isOpen()) fill(); },
    isOpen: () => win.isOpen(),
  };
}
