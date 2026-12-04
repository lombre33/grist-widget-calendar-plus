// La roue des Réglages : un petit menu (lot A2, maquette v4.1), plus de fenêtre. Ce que lit le calendrier (Colonnes et attributs), « Ajouter un attribut », la langue, le thème et les
// crédits. Dans GFS, la langue se choisit chez GFS : le choix est grisé avec sa raison, jamais masqué (guide des apps, 1.2 point 8 ; consigne 019). Hors de Grist (démonstration),
// les trois premières lignes sont grisées avec la leur.
// host : { openColumns(), addAttribute: { open(), problem() -> clé de texte | null }, exportWindow: { open() }, simplify: { open() }, trash: { open(), problem() }, keys: { open() },
// ui : le profil d'interface } dans Grist ; { exportWindow, simplify, ui } dans la démonstration.
// « Simplifier l'affichage… » ne se masque jamais (on peut toujours revenir en arrière) ; les lignes que le profil masque ne sont pas dans le menu.
import { h } from '../kit/js/dom.js';
import { NOMS } from '../kit/js/noms.js';
import { closeMenu, isMenuOpen, openMenu } from './menu.js';

// En marque blanche (`?marque=0`, consignes 014 et 015 de GFS), seule la licence reste : ni le nom ni le site de la marque, rien à leur place. Le nom et le site viennent du kit
// (`kit/js/noms.js`, le seul endroit où ils s'écrivent).
function credits(t, whiteLabel) {
  const license = `${t('app.license')} GNU GPL v3.0`;
  if (whiteLabel) return h('span', { class: 'app-menu-credits' }, license);
  return h('span', { class: 'app-menu-credits' }, `${NOMS.marque} · `,
    h('a', { href: `https://${NOMS.site}`, target: '_blank', rel: 'noopener noreferrer', role: 'menuitem' }, NOMS.site), ` · ${license}`);
}

// « Colonnes et attributs » : grisé hors de Grist, et quand un agenda de GFS est ouvert (il a ses colonnes à lui).
function columnsItem(host, t) {
  const problem = host.openColumns ? host.columnsProblem?.() ?? null : 'menu.gristOnly';
  return { id: 'columns', label: t('menu.columns'), sub: t('menu.columnsSub'), disabled: Boolean(problem), reason: problem ? t(problem) : '', onPick: () => host.openColumns() };
}

// « Exporter… » : la fenêtre des formats (app/export/export-window.js), la même que le bouton de la barre ; chaque format y dit lui-même s'il est grisé, et pourquoi.
function exportItem(host, t) {
  return { id: 'export', label: t('menu.export'), sub: t('menu.exportSub'), disabled: !host.exportWindow, reason: t('menu.gristOnly'), onPick: () => host.exportWindow.open() };
}


// La ligne du menu → l'élément du profil d'interface (app/ui/profile.js) qui la masque.
const UI_KEYS = { export: 'export', trash: 'trashBin' };

// « Corbeille… » (app/trash/) : grisée hors de Grist et tant que la table n'est pas choisie. « Raccourcis clavier… » : toujours là (la touche « ? » ouvre la même fenêtre).
function trashItem(host, t) {
  const problem = host.trash ? host.trash.problem() : 'menu.gristOnly';
  return { id: 'trash', label: t('trash.menu'), title: t('trash.menuSub'), disabled: Boolean(problem), reason: problem ? t(problem) : '', onPick: () => host.trash.open() };
}
// Sans sous-titre (l'infobulle le porte, comme « Simplifier l'affichage… ») : la roue doit tenir dans le panneau de 700 × 400 avec la langue et le thème.
const keysItem = (host, t) => ({ id: 'keys', label: t('keys.menu'), title: t('keys.menuSub'), disabled: !host.keys, reason: t('menu.gristOnly'), onPick: () => host.keys.open() });

function simplifyItem(host, t) {
  return { id: 'simplify', label: t('menu.simplify'), title: t('menu.simplifySub'), disabled: !host.simplify, reason: t('menu.gristOnly'), onPick: () => host.simplify.open() };
}

export function createSettings({ I18n, Theme, hosted, whiteLabel = false, host = {} }) {
  const t = (key, vars) => I18n.t(key, vars);

  function items() {
    const attributeProblem = host.addAttribute ? host.addAttribute.problem() : 'menu.gristOnly';
    return [
      columnsItem(host, t),
      { id: 'attribute', label: t('menu.addAttribute'), sub: t('menu.addAttributeSub'), disabled: Boolean(attributeProblem), reason: attributeProblem ? t(attributeProblem) : '', onPick: () => host.addAttribute.open() },
      // « Superposer… » n'est plus dans la roue (retour d'Antoine du 03/12 : « pas de sens ») : une autre table s'ajoute par « Ajouter un agenda » du volet.
      exportItem(host, t),
      simplifyItem(host, t),
      trashItem(host, t),
      keysItem(host, t),
      { separator: true },
      // Langue et thème : dans GFS, c'est GFS qui les règle ; ils ne sont montrés que hors de GFS (retour d'Antoine du 03/12, exception voulue à « grisé jamais masqué »).
      ...(hosted ? [] : [
        { radios: { label: t('app.language'), value: I18n.language,
          options: [{ value: 'fr', label: 'Français' }, { value: 'en', label: 'English' }],
          onPick: choice => { I18n.setLanguage(choice); I18n.store(choice); } } },
        { radios: { label: t('app.theme'), value: Theme.choice,
          options: [{ value: 'system', label: t('menu.themeSystem'), title: t('app.themeSystem') }, { value: 'light', label: t('app.themeLight') }, { value: 'dark', label: t('app.themeDark') }],
          onPick: choice => Theme.set(choice) } },
        { separator: true },
      ]),
      { note: credits(t, whiteLabel) },
    ].filter(item => !(UI_KEYS[item.id] && host.ui?.has(UI_KEYS[item.id])));
  }

  let anchor = null;
  const show = () => openMenu({ anchor, items: items(), label: t('app.settings'), id: 'app-settings-menu', align: 'end' });
  return {
    // Un second clic sur la roue referme le menu.
    open(gear) {
      if (isMenuOpen() && anchor === gear) { closeMenu(); return; }
      anchor = gear;
      show();
    },
    // La langue a changé (souvent depuis ce menu) : on le redessine dans la nouvelle langue, au même endroit.
    retranslate() {
      if (!isMenuOpen() || !document.getElementById('app-settings-menu')) return;
      show().element.querySelector('.app-menu-group [aria-checked="true"]')?.focus();
    },
  };
}
