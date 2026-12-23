// La part « Pour LinkedIn et l'impression » de la fenêtre « Exporter » (consigne 016 de GFS) : Image, PDF et PDF détaillé, que Publipostage+ fabrique dans GFS, leur ligne d'état
// et « Modifier le modèle ». Hors de GFS, ou d'un GFS (d'une Publipostage+) qui ne connaît pas encore l'appel, ils sont grisés et la ligne dit pourquoi ; un clic grisé la met en
// valeur. Le clic est le geste de la personne : pendant la fabrication (jusqu'à 90 s de démarrage et 120 s de fabrication par fichier), le format cliqué est occupé, les autres
// grisés, la fenêtre reste ouverte et la ligne dit où on en est ; chaque fichier arrive dans les téléchargements. `GFS_ANNULE` : la personne a dit non, rien n'est dit.
import { h } from '../../kit/js/dom.js';
import { MODELS, PP_FORMATS, linkedInModel, planCalls, planProblem, planProgramme, programmeProblem } from './fabrication-plan.js';

// Un format : son nom, ce qu'il donne ; grisé, le clic dit sa raison (charte : grisé jamais masqué, raison en infobulle et au clic) ; occupé pendant sa fabrication.
export function formatButton({ format, t, problem, onPick, say, busy = false, sub: text = null }) {
  const sub = busy ? t('export.ppWorking') : text ?? t(`export.${format}Sub`);
  return h('button', { type: 'button', class: 'export-format', dataset: { format }, 'aria-disabled': String(Boolean(problem) || busy), 'aria-busy': busy ? 'true' : null,
    title: problem ?? sub, on: { click: () => (problem ? say(problem) : busy ? null : onPick()) } },
  h('strong', null, t(`export.${format}`)), h('span', null, sub));
}

const WHY = Object.freeze({ GFS_REFUSE: 'refused', GFS_INTROUVABLE: 'missing', GFS_ACCES: 'access', GFS_INACTIF: 'inactive', GFS_ECHEC: 'failed' });
// La phrase que GFS (ou Publipostage+) a rendue, dans la langue de la personne ; pas un code, ni le texte de repli du kit. `GFS_ACCES` reprend le texte de Grist, en anglais : la nôtre.
// Une phrase qui nomme une table, une colonne ou un réglage (« Lecture de Calendrier_Macros non déclarée dans le manifeste (permissions.lit). », mesurée dans le labo de GFS le
// 04/12) : la nôtre aussi, aucun nom technique à l'écran.
const TECHNICAL = /^GFS_|erreur de GFS|GFS absent|\b\w+_\w+\b|\b[a-z]+\.[a-z]+\b|manifest/i;
const phraseOf = error => {
  const text = typeof error?.message === 'string' ? error.message.trim() : '';
  return error?.code !== 'GFS_ACCES' && /\s/.test(text) && !TECHNICAL.test(text) ? text : null;
};
const quoted = (t, names) => names.map(name => t('export.fileName', { name })).join(', ');

// Ce que la ligne d'état dit d'un échec, ou null (`GFS_ANNULE` : la personne le sait).
export function failureText(t, format, error) {
  const code = error?.code;
  if (code === 'GFS_ANNULE') return null;
  if (code === 'GFS_INCONNU') return t('export.ppSoon');
  const text = t(`export.ppFailed.${format}`, { why: phraseOf(error) ?? t(`export.why.${WHY[code] ?? 'other'}`) });
  return error?.done?.length ? `${text} ${t('export.ppDoneBefore', { names: quoted(t, error.done) })}` : text;
}

// t : I18n.t ; pp : l'export par Publipostage+ (fabrication.js), null hors de GFS ; redraw(focus) : redessine la fenêtre et rend le focus à l'élément `focus`.
export function createPpSection({ t, pp, redraw }) {
  let busy = null; // le format en fabrication
  let progress = '';
  let said = null; // { text, at } : la dernière phrase dite (raison d'un clic, résultat, échec), pour la période `at`
  let at = '';
  let note = null;

  const base = () => (pp ? pp.problem() : 'export.ppGfs');
  const focusOf = format => `.export-format[data-format="${format}"]`;

  // Redit une phrase dans la ligne d'état, mise en valeur : vidée puis remplie, les lecteurs d'écran la redisent ; ramenée en vue si elle n'y était pas.
  function say(text) {
    said = { text, at };
    if (!note) return;
    note.dataset.said = 'true';
    note.textContent = '';
    requestAnimationFrame(() => { note.textContent = text; note.scrollIntoView({ block: 'nearest' }); });
  }

  async function make(format, calls) {
    busy = format;
    said = null;
    progress = t('export.ppMaking', { name: calls[0].nom || calls[0].periode.libelle });
    redraw(focusOf(format));
    try {
      const names = await pp.make(calls, ({ index, total, call }) => {
        progress = t(total > 1 ? 'export.ppMakingOf' : 'export.ppMaking', { name: call.nom || call.periode.libelle, i: index + 1, n: total }); // le nom que GFS dit aussi
        if (note) note.textContent = progress;
      });
      said = { text: t('export.ppDone', { n: names.length, names: quoted(t, names) }), at };
    } catch (error) {
      const text = failureText(t, format, error);
      said = text ? { text, at } : null;
    } finally {
      busy = null;
      redraw(focusOf(format));
    }
  }

  async function edit(catalogue) {
    try {
      await pp.edit(catalogue);
    } catch (error) {
      if (error?.code === 'GFS_ANNULE') return;
      said = { text: t(error?.code === 'GFS_INTROUVABLE' ? 'export.editGone' : 'export.editFailed'), at };
      redraw(`.export-model[data-model="${catalogue}"]`);
    }
  }

  // Le programme du macro-événement coché seul (`programme` : { picked, tableId, target }, ou null) : un PDF, quelle que soit la période.
  function programmeButton({ programme, language, blocked }) {
    const picked = programme?.picked ?? null;
    const key = programmeProblem(picked, programme ?? {});
    const calls = blocked || busy || key ? [] : planProgramme(picked, { language, nom: t('export.programmeName', { name: picked.item.name }) });
    const problem = blocked ?? (busy === 'programme' ? progress : busy ? t('export.ppBusy') : key ? t(key) : null);
    const sub = picked?.item ? t('export.programmeOf', { name: picked.item.name }) : null;
    return formatButton({ format: 'programme', t, problem, busy: busy === 'programme', sub, onPick: () => make('programme', calls), say });
  }

  // « Modifier le modèle » d'un modèle du catalogue : grisé tant que Publipostage+ n'en a pas fait de copie à la personne.
  function modelLink(catalogue, key, blocked) {
    const problem = blocked ?? (busy ? t('export.ppBusy') : pp.model(catalogue) ? null : t('export.editNone'));
    return h('button', { type: 'button', class: 'gf-btn gf-btn-sm gf-btn-quiet app-link-button export-model', dataset: { model: catalogue }, 'aria-disabled': String(Boolean(problem)), title: problem ?? t('export.editTip'),
      on: { click: () => (problem ? say(problem) : edit(catalogue)) } }, t(key));
  }

  // Les formats, la ligne d'état et « Modifier le modèle », pour la période `range` (null : une date manque), ses lignes `list` et le macro-événement coché.
  function render({ kind, range, list, language, name, programme = null }) {
    at = `${kind}:${range?.from ?? ''}:${range?.to ?? ''}`;
    const blocked = base() ? t(base()) : null;
    const formats = PP_FORMATS.map(format => {
      const calls = blocked || busy ? [] : planCalls({ format, kind, range, lines: list, language, name, detailTag: t('export.detailTag') });
      const key = !range ? 'export.noDates' : !list.length ? 'export.emptyPeriod' : planProblem(calls);
      const problem = blocked ?? (busy === format ? progress : busy ? t('export.ppBusy') : key ? t(key) : null);
      return formatButton({ format, t, problem, busy: busy === format, onPick: () => make(format, calls), say });
    });
    const shown = busy ? progress : said?.at === at ? said.text : blocked ?? t('export.ppHosted');
    note = h('p', { class: 'attr-note export-pp-note', role: 'status', dataset: busy || said?.at === at ? { said: 'true' } : null }, shown);
    const linkedIn = linkedInModel(kind, range);
    const models = h('div', { class: 'export-models' }, modelLink(linkedIn, linkedIn === MODELS.semaine ? 'export.editWeek' : 'export.editMonth', blocked),
      modelLink(MODELS.detail, 'export.editDetail', blocked), modelLink(MODELS.programme, 'export.editProgramme', blocked));
    return [h('div', { class: 'export-formats' }, formats, programmeButton({ programme, language, blocked })), note, models];
  }

  // À l'ouverture de la fenêtre : la ligne d'état reprend son texte (une fabrication en cours garde le sien).
  const reset = () => { said = null; };
  return { render, reset, isBusy: () => busy !== null };
}
