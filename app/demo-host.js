// L'hôte hors de Grist : le module sur des lignes de démonstration, qui bougent en mémoire seulement. Rien n'est écrit nulle part, et le bandeau le dit.
// Le volet de gauche y marche comme dans Grist, sur une colonne « Catégorie » de démonstration.
import { h } from '../kit/js/dom.js';
import { DEMO_ATTRIBUTES, demoRows } from './demo-rows.js';
import { attachSide } from './side/attach.js';

export function startDemo({ root, main, slot, I18n, storage, creerCalendrier }) {
  let rows = demoRows();
  let calendar = null;
  const side = attachSide({ app: root, I18n, storage, goTo: day => calendar.aller(day), onFilters: () => draw() });
  const draw = () => calendar.definir({ lignes: side.shown(rows, { columns: DEMO_ATTRIBUTES }), options: { langue: I18n.language } });
  const refresh = () => {
    draw();
    side.panel.update({ table: I18n.t('app.demoTable'), rowCount: rows.length, attributes: DEMO_ATTRIBUTES, rows, today: side.today() });
  };
  calendar = creerCalendrier({
    onOuvrir: () => {},
    onDeplacer: async ({ id, debut, fin }) => { rows = rows.map(row => (row.id === id ? { ...row, debut, fin } : row)); refresh(); },
    onAjouter: async ({ debut, titre }) => { rows = [...rows, { id: Date.now(), titre, debut }]; refresh(); },
    onEtat: ({ vue, jourCourant }) => side.panel.update({ view: vue, current: jourCourant }),
  });
  slot.append(calendar.element);
  refresh();
  const banner = h('div', { class: 'demo-banner', role: 'status' }, I18n.t('app.demo'));
  main.append(banner);
  return {
    openColumns: null,
    refresh() { refresh(); side.retranslate(); banner.textContent = I18n.t('app.demo'); },
  };
}
