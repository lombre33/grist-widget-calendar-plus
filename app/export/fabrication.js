// Les images et les PDF de la fenêtre « Exporter », fabriqués par Publipostage+ dans GFS (consigne 016 de GFS, contrats 5.4 point 20, kit 0.45.0 `GfsLink.fabriquer`) : les appels
// l'un après l'autre (GFS les met en file), chaque fichier proposé au téléchargement dès qu'il arrive. La première fois, Publipostage+ fait à la personne une copie du modèle du
// catalogue et la nomme dans sa réponse (`modele: { app, id, type }`) : l'app la garde dans l'espace de la personne chez GFS (5.3 : rangé dans le document, à elle seule ; rien dans le
// navigateur, aucun réglage de la vue), redonne son `id` à l'appel suivant pour que la personne retrouve son modèle modifié, et « Modifier le modèle » l'ouvre (`openFile`).
// Une copie que Publipostage+ ne trouve plus est oubliée, et l'appel repart une fois du modèle du catalogue. Hors de GFS, rien ne part : la fenêtre grise ces formats avec leur raison.
import { PP_APP } from './fabrication-plan.js';

export const MODELS_KEY = 'cal_modeles_pp';

// Le nom du fichier en lettres simples, sa terminaison gardée, comme celui du .ics : Chromium nomme « download » un fichier aux lettres accentuées (mesuré le 02/12 pour le .ics,
// le 04/12 pour ceux de Publipostage+, dont GFS garde les accents).
export function plainFileName(name, fallback = 'calendrier') {
  const text = String(name ?? '');
  const dot = text.lastIndexOf('.');
  const plain = part => part.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
  const base = plain(dot >= 0 ? text.slice(0, dot) : text) || fallback;
  const end = dot >= 0 ? plain(text.slice(dot + 1)).toLowerCase() : '';
  return end ? `${base}.${end}` : base;
}

const isText = value => typeof value === 'string' && value.trim() !== '';
const isModel = value => Boolean(value) && typeof value === 'object' && isText(value.app) && (isText(value.id) || Number.isInteger(value.id)) && isText(value.type);

// GfsLink : le lien du kit (ou un faux dans les essais) ; table() : la table lue (`Calendrier_Events` dans un agenda), sauf quand l'appel dit la sienne (le programme d'un
// macro-événement : `Calendrier_Macros`) ; save(fichier, nom) : le téléchargement.
export function createPpExport({ GfsLink, table, save }) {
  let unsupported = false; // un GFS ou une Publipostage+ qui ne connaît pas encore l'appel : la raison d'avant revient, pour la session
  const hosted = () => Boolean(GfsLink) && (GfsLink.hosted === true || GfsLink.context?.() != null);

  function read() {
    try {
      const saved = JSON.parse(GfsLink.storageGet(MODELS_KEY) ?? '{}');
      return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
    } catch (error) {
      return {};
    }
  }
  function write(models) {
    try { GfsLink.storageSet(MODELS_KEY, Object.keys(models).length ? JSON.stringify(models) : null); } catch (error) { /* GFS ne le garde pas : la copie se refera */ }
  }
  const model = catalogue => (isModel(read()[catalogue]) ? read()[catalogue] : null);
  const remember = (catalogue, made) => { if (isModel(made)) write({ ...read(), [catalogue]: { app: made.app, id: String(made.id), type: made.type } }); };
  const forget = catalogue => { const models = read(); delete models[catalogue]; write(models); };

  // Un fichier : la copie de la personne si elle en a une, sinon le modèle du catalogue.
  async function one(call) {
    const mine = model(call.modele);
    const ask = modele => GfsLink.fabriquer({ app: PP_APP, modele, format: call.format, table: call.table ?? table(), lignes: call.lignes, periode: call.periode, ...(isText(call.nom) ? { nom: call.nom } : {}) });
    let made;
    try {
      made = await ask(mine ? mine.id : call.modele);
    } catch (error) {
      if (!mine || error?.code !== 'GFS_INTROUVABLE') throw error;
      forget(call.modele);
      made = await ask(call.modele);
    }
    if (!made?.fichier) throw Object.assign(new Error(''), { code: 'GFS_ECHEC' });
    remember(call.modele, made.modele);
    const name = plainFileName(isText(made.nom) ? made.nom : `${call.nom || call.periode?.libelle || ''}.${call.format}`);
    save(made.fichier, name);
    return name;
  }

  return {
    // Une clé de texte quand ces formats ne peuvent pas partir d'ici, sinon null.
    problem: () => (!hosted() || typeof GfsLink.fabriquer !== 'function' ? 'export.ppGfs' : unsupported ? 'export.ppSoon' : null),
    // Les appels l'un après l'autre ; onStep({ index, total, call }) avant chacun. Rend les noms des fichiers ; une erreur arrête la suite et porte `done`, les noms d'avant.
    async make(calls, onStep = () => {}) {
      const done = [];
      for (const [index, call] of calls.entries()) {
        onStep({ index, total: calls.length, call });
        try {
          done.push(await one(call));
        } catch (error) {
          if (error?.code === 'GFS_INCONNU') unsupported = true;
          const failure = error instanceof Error ? error : new Error(String(error ?? ''));
          failure.done = done;
          throw failure;
        }
      }
      return done;
    },
    model,
    // Ouvre dans Publipostage+ la copie du modèle de la personne : Publipostage+ prend la place de l'app (une seule à la fois). Une copie disparue est oubliée.
    async edit(catalogue) {
      const mine = model(catalogue);
      if (!mine) return false;
      try {
        return await GfsLink.openFile({ app: mine.app, id: mine.id, type: mine.type });
      } catch (error) {
        if (error?.code === 'GFS_INTROUVABLE') forget(catalogue);
        throw error;
      }
    },
  };
}
