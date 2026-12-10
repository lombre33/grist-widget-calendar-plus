// Les règles des libellés de la recette (docs/recette.md, partie « Libellés »), sans navigateur : le vrai Grist (recette.cjs) et le banc (test/navigateur/recette-libelles.test.mjs)
// lisent le texte visible, cette fonction dit ce qui ne va pas. Retour du 04/12 : « ORGANIZER », « STATUS », « Registration » se voyaient dans une app en français.
//  - mot anglais d'interface dans l'app en français (ou mot français dans l'app en anglais) ;
//  - identifiant de colonne visible quand la colonne a un autre libellé (Organizer pour « Organisateur ») ;
//  - nom technique (Participation_Going, Calendrier_Events), clé de texte non traduite (menu.columns), trou (undefined, null, NaN, {n}, Invalid Date).
// Le texte des données (titres, lieux, valeurs saisies) est retiré avant : « Open data » dans un titre n'est pas un défaut de l'app.

// Des mots d'interface anglais qui ne sont pas des mots français (« Type », « Date », « Public », « Description », « Total » le sont, ils ne comptent pas).
const ANGLAIS = ['status', 'organizer', 'organiser', 'registration', 'category', 'categories', 'title', 'start', 'end', 'seats', 'themes', 'theme', 'partners', 'settings', 'save', 'cancel',
  'delete', 'edit', 'more', 'open', 'close', 'today', 'week', 'month', 'year', 'day', 'days', 'list', 'search', 'filter', 'filters', 'calendar', 'calendars', 'event', 'events',
  'none', 'yes', 'undo', 'redo', 'create', 'new', 'add', 'remove', 'link', 'links', 'name', 'color', 'colour', 'show', 'hide', 'back', 'previous', 'loading', 'error', 'untitled',
  'unknown', 'going', 'maybe', 'attendees', 'location', 'hours', 'hour', 'time', 'the', 'and', 'with', 'from', 'your', 'you', 'click', 'soon', 'publish', 'published', 'proposed',
  'pending', 'moderate', 'speaker', 'speakers', 'level', 'audience', 'description', 'columns', 'column', 'attribute', 'attributes', 'agenda', 'agendas', 'card', 'repeat', 'trash',
  'export', 'import', 'apply', 'confirm', 'submit', 'select', 'choose', 'other', 'others', 'empty', 'everyone', 'only', 'see', 'view', 'views', 'mode', 'grid', 'hidden', 'past',
  'upcoming', 'undated', 'notes', 'note', 'tags', 'people', 'person', 'owner', 'participants', 'max', 'min', 'all'];
// Des mots que l'anglais et le français partagent : ils ne disent rien dans un sens comme dans l'autre.
const COMMUNS = new Set(['agenda', 'agendas', 'audience', 'description', 'mode', 'notes', 'note', 'max', 'min', 'export', 'import', 'tags', 'participants', 'person']);
const FRANCAIS = ['semaine', 'mois', 'jour', 'jours', 'année', 'annuler', 'rétablir', 'fermer', 'enregistrer', 'ajouter', 'supprimer', 'modifier', 'rechercher', 'aujourd',
  'les', 'des', 'une', 'pour', 'avec', 'dans', 'sans', 'événement', 'événements', 'colonne', 'colonnes', 'créer', 'réglages', 'liste', 'fiche', 'titre', 'début', 'fin', 'lieu'];
const MOTS_ANGLAIS = new Set(ANGLAIS.filter(m => !COMMUNS.has(m)));
const MOTS_FRANCAIS = new Set(FRANCAIS);
const PREFIXES_CLES = 'app|menu|bar|side|attr|recap|export|mod|agenda|setup|trash|repeat|keys|card|bubble|create|macro|feeds|ui|cal|fold|when|fields|people|notice|time|view|display|start|col|done';
const CLE = new RegExp(`\\b(?:${PREFIXES_CLES})\\.[a-z][A-Za-z]+(?:\\.[A-Za-z]+)*\\b`);
const TROU = /\bundefined\b|\bnull\b|\bNaN\b|\[object Object\]|\{[A-Za-z|]+\}|Invalid Date/;
const TECHNIQUE = /\b[A-Za-z][A-Za-z0-9]*_[A-Za-z0-9_]+\b/;
const ADRESSE = /\b[\w.+-]+@[\w-]+(?:\.[\w-]+)+\b|\bhttps?:\/\/\S+|\bwebcal:\/\/\S+|\bwww\.\S+/g;

const sansAccents = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const echapper = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Retire du texte les morceaux de données (les plus longs d'abord), les libellés connus, les adresses.
function nettoyer(texte, retraits) {
  let t = texte.replace(ADRESSE, ' ');
  for (const r of retraits) if (r && t.includes(r)) t = t.split(r).join(' ');
  return t;
}

// textes : [{ texte, ou, sorte }] ; options : { langue: 'fr'|'en', colonnes: [{ id, label }], donnees: [chaînes des cellules], permis: [textes tolérés] }.
// Rend [{ regle, detail, texte, ou }], un constat par texte et par règle.
function analyserTextes(textes, { langue = 'fr', colonnes = [], donnees = [], permis = [] } = {}) {
  const libelles = colonnes.map(c => c.label).filter(Boolean);
  // Une ligne de données se retire telle quelle, et sans sa case de tâche (« - [x] Rédiger » se lit « Rédiger » dans la fiche).
  const lignes = donnees.flatMap(d => String(d ?? '').split('\n')).flatMap(l => [l.trim(), l.replace(/^\s*[-*]\s*\[[ xX]\]\s*/, '').trim()]);
  const retraits = [...new Set([...lignes.filter(s => s.length >= 3), ...libelles, ...permis])].sort((a, b) => b.length - a.length);
  // En anglais, les identifiants (anglais) des colonnes de Calendrier+ sont leurs libellés (« Organizer », « Settings ») : la règle ne vaut qu'en français.
  const identifiants = langue !== 'fr' ? [] : colonnes.filter(c => c.id && c.label && sansAccents(c.label) !== sansAccents(c.id) && !/^gristHelper_|^manualSort$/.test(c.id));
  const vus = new Set();
  const constats = [];
  const dire = (regle, detail, item) => { const k = `${regle}|${detail}`; if (vus.has(k)) return; vus.add(k); constats.push({ regle, detail, texte: item.texte, ou: item.ou }); };
  for (const item of textes) {
    const brut = String(item.texte ?? '');
    const reste = nettoyer(brut, retraits);
    const trou = reste.match(TROU);
    if (trou) dire('trou', `« ${trou[0]} » dans « ${brut.slice(0, 80)} »`, item);
    const cle = reste.match(CLE);
    if (cle) dire('clé de texte', `« ${cle[0]} » dans « ${brut.slice(0, 80)} »`, item);
    const tech = reste.match(TECHNIQUE);
    if (tech) dire('nom technique', `« ${tech[0]} » dans « ${brut.slice(0, 80)} »`, item);
    for (const c of identifiants) {
      const re = new RegExp(`(^|[^\\p{L}\\p{N}_])(${echapper(c.id)}|${echapper(c.id.toUpperCase())})(?=$|[^\\p{L}\\p{N}_])`, 'u');
      if (re.test(reste)) dire('identifiant de colonne', `« ${c.id} » au lieu de « ${c.label} » (${brut.slice(0, 60)})`, item);
    }
    const mots = reste.split(/[^\p{L}'-]+/u).map(m => m.replace(/^'+|'+$/g, '')).filter(Boolean);
    for (const m of mots) {
      const bas = m.toLowerCase();
      if (langue === 'fr' && MOTS_ANGLAIS.has(bas)) dire('mot anglais', `« ${m} » dans « ${brut.slice(0, 80)} »`, item);
      if (langue === 'en' && (MOTS_FRANCAIS.has(bas) || (/[àâçéèêëîïôûùüÿœ]/i.test(m) && !COMMUNS.has(bas)))) dire('mot français', `« ${m} » dans « ${brut.slice(0, 80)} »`, item);
    }
  }
  return constats;
}

module.exports = { analyserTextes, MOTS_ANGLAIS, MOTS_FRANCAIS };
