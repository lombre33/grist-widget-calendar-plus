// La roue des Réglages : un petit menu (lot A2, maquette v4.1), plus de fenêtre. Ce que lit le calendrier (Table et colonnes), « Ajouter un attribut », la langue, le thème et les
// crédits. Dans GFS, la langue se choisit chez GFS : le choix est grisé avec sa raison, jamais masqué (guide des apps, 1.2 point 8 ; consigne 019). Hors de Grist (démonstration),
// les trois premières lignes sont grisées avec la leur.
// host : { openColumns(), addAttribute: { open(), problem() -> clé de texte | null }, overlays: { open(ancre), problem() }, exportIcs: { run(), problem() }, simplify: { open() },
// ui : le profil d'interface } dans Grist ; { exportIcs, simplify, ui } dans la démonstration.
// « Simplifier l'affichage… » ne se masque jamais (on peut toujours revenir en arrière) ; les lignes que le profil masque ne sont pas dans le menu.
import { h } from '../kit/js/dom.js';
import { closeMenu, isMenuOpen, openMenu } from './menu.js';

function credits(t) {
  return h('span', { class: 'app-menu-credits' }, 'Grist Factory · ',
    h('a', { href: 'https://grist-factory.fr', target: '_blank', rel: 'noopener noreferrer', role: 'menuitem' }, 'grist-factory.fr'), ` · ${t('app.license')} GNU GPL v3.0`);
}

// « Table et colonnes » : grisé hors de Grist, et quand un agenda de GFS est ouvert (il a ses colonnes à lui).
function columnsItem(host, t) {
  const problem = host.openColumns ? host.columnsProblem?.() ?? null : 'menu.gristOnly';
  return { id: 'columns', label: t('menu.columns'), sub: t('menu.columnsSub'), disabled: Boolean(problem), reason: problem ? t(problem) : '', onPick: () => host.openColumns() };
}

// « Exporter en .ics » : grisé avec sa raison quand il n'y a rien à exporter.
function exportItem(host, t) {
  const problem = host.exportIcs ? host.exportIcs.problem() : 'menu.gristOnly';
  return { id: 'export', label: t('menu.export'), sub: t('menu.exportSub'), disabled: Boolean(problem), reason: problem ? t(problem) : '', onPick: () => host.exportIcs.run() };
}

// « Superposer une table… » : grisé hors de Grist et tant que la table lue n'est pas prête ; le second menu s'ouvre au même endroit.
function overlayItem(host, t, anchor) {
  const problem = host.overlays ? host.overlays.problem() : 'menu.gristOnly';
  return { id: 'overlay', label: t('menu.overlay'), sub: t('menu.overlaySub'), disabled: Boolean(problem), reason: problem ? t(problem) : '', onPick: () => host.overlays.open(anchor()) };
}

// La ligne du menu → l'élément du profil d'interface (app/ui/profile.js) qui la masque.
const UI_KEYS = { columns: 'columns', attribute: 'addAttribute', overlay: 'overlay', export: 'export' };

function simplifyItem(host, t) {
  return { id: 'simplify', label: t('menu.simplify'), title: t('menu.simplifySub'), disabled: !host.simplify, reason: t('menu.gristOnly'), onPick: () => host.simplify.open() };
}

export function createSettings({ I18n, Theme, hosted, host = {} }) {
  const t = (key, vars) => I18n.t(key, vars);

  function items() {
    const gristOnly = t('menu.gristOnly');
    const attributeProblem = host.addAttribute ? host.addAttribute.problem() : 'menu.gristOnly';
    return [
      columnsItem(host, t),
      { id: 'attribute', label: t('menu.addAttribute'), sub: t('menu.addAttributeSub'), disabled: Boolean(attributeProblem), reason: attributeProblem ? t(attributeProblem) : '', onPick: () => host.addAttribute.open() },
      overlayItem(host, t, () => anchor),
      exportItem(host, t),
      simplifyItem(host, t),
      { separator: true },
      { radios: { label: t('app.language'), value: I18n.language, disabled: hosted, reason: t('app.languageGfs'),
        options: [{ value: 'fr', label: 'Français' }, { value: 'en', label: 'English' }],
        onPick: choice => { I18n.setLanguage(choice); I18n.store(choice); } } },
      { radios: { label: t('app.theme'), value: Theme.choice,
        options: [{ value: 'system', label: t('menu.themeSystem'), title: t('app.themeSystem') }, { value: 'light', label: t('app.themeLight') }, { value: 'dark', label: t('app.themeDark') }],
        onPick: choice => Theme.set(choice) } },
      { separator: true },
      { note: credits(t) },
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
