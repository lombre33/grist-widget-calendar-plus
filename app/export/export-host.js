// « Exporter en .ics » dans la roue : les événements que montrent les filtres, en fichier, pour un autre agenda. Le module qui écrit le fichier (ics.js) ne se charge qu'au premier
// usage. Rien n'est écrit dans Grist ; l'avis dit combien d'événements partent, et combien restent (« Sans date »).
import { h } from '../../kit/js/dom.js';

// Le fichier, proposé au téléchargement par le navigateur (Grist le permet depuis le cadre du widget : mesuré dans le labo).
function download(text, name) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' }));
  const link = h('a', { href: url, download: name, hidden: true });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// lines() : les lignes du module après les filtres ; zone() : le fuseau des heures ; source() : la table (le nom du fichier et de l'agenda) ; refusal() : une clé de texte quand
// l'export n'a pas de sens (rien à lire), sinon null ; flash(clé, { vars }) : l'avis de l'hôte. `save` remplace le téléchargement dans les essais.
export function createIcsExport({ lines, zone, source, refusal = () => null, flash, save = download }) {
  return {
    problem: () => refusal() ?? (lines().length ? null : 'export.empty'),
    async run() {
      const { fileName, toIcs } = await import('./ics.js');
      const made = toIcs(lines(), { zone: zone(), source: source() });
      if (!made.count) { flash('export.noDated'); return made; }
      save(made.text, fileName(source()));
      flash(made.skipped ? 'export.doneSkipped' : 'export.done', { vars: { n: made.count, skipped: made.skipped } });
      return made;
    },
  };
}
