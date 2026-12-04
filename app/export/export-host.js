// « Fichier .ics » de la fenêtre « Exporter » : les événements que montrent les filtres sur la période choisie, en fichier, pour un autre agenda. Le module qui écrit le fichier (ics.js) ne se charge qu'au premier
// usage. Rien n'est écrit dans Grist ; l'avis dit combien d'événements partent, et combien restent (« Sans date »).
import { h } from '../../kit/js/dom.js';
import { Marque } from '../../kit/js/marque.js';

// Un fichier, proposé au téléchargement par le navigateur (Grist et GFS le permettent depuis le cadre de l'app : mesuré dans les labos) : le .ics, et les images et PDF que
// Publipostage+ rend (un File).
export function saveFile(file, name) {
  const url = URL.createObjectURL(file);
  const link = h('a', { href: url, download: name, hidden: true });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

const download = (text, name) => saveFile(new Blob([text], { type: 'text/calendar;charset=utf-8' }), name);

// lines() : les lignes du module après les filtres ; zone() : le fuseau des heures ; source() : la table (l'identifiant stable des événements) ; name() : le nom que la personne
// voit (l'agenda ouvert, sinon la table : le nom de l'agenda dans le fichier et le nom du fichier) ; refusal() : une clé de texte quand l'export n'a pas de sens (rien à lire),
// sinon null ; flash(clé, { vars }) : l'avis de l'hôte. `save` remplace le téléchargement dans les essais. La fenêtre « Exporter » passe les lignes de sa période et son nom
// (« Décembre 2026 »), qui finit dans le nom du fichier. whiteLabel() : la marque blanche de la page (`?marque=0`), lue à chaque export.
export function createIcsExport({ lines, zone, source, name = source, refusal = () => null, flash, save = download, whiteLabel = () => Marque.on }) {
  return {
    problem: (list = lines()) => refusal() ?? (list.length ? null : 'export.empty'),
    async run({ lines: list = lines(), label = '' } = {}) {
      const { fileName, toIcs } = await import('./ics.js');
      const made = toIcs(list, { zone: zone(), source: source(), name: name(), whiteLabel: whiteLabel() });
      if (!made.count) { flash('export.noDated'); return made; }
      save(made.text, fileName([name(), label].filter(Boolean).join(' ')));
      flash(made.skipped ? 'export.doneSkipped' : 'export.done', { vars: { n: made.count, skipped: made.skipped } });
      return made;
    },
  };
}
