// Les modèles d'export de l'agenda au format de Publipostage+ (choix du porteur du 30/11, redit le 03/12 : « tu designes un modèle que l'on va hardcoder, avec PP+, et c'est
// éditable par les gens ») : quatre dossiers comme ceux de la galerie de PP+ (`templates-gallery/<id>/pack.json` et `template.html`), à mettre dans son catalogue par GFS
// (demande dans GFS-ETAT.md). Calendrier+ ne les charge jamais : il demandera à PP+, par GFS, de fabriquer le fichier (image LinkedIn, PDF) avec l'un d'eux.
// Écrit par cet outil, commité : `node outils/modeles-publipostage.mjs` (refait les fichiers à l'identique), `--verifier` (dit seulement si un fichier n'est plus à jour).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const OUT = join(ROOT, 'docs', 'demandes-gfs', 'modeles-publipostage');
const EVENTS = 'Calendrier_Events';
// Les couleurs de la charte de Grist Factory : un seul bleu, des gris (kit/css/tokens.css), écrites dans le document comme PP+ les écrit.
const BLUE = 'rgb(47, 111, 237)';
const INK = 'rgb(27, 36, 48)';
const GREY = 'rgb(91, 107, 121)';

const attr = value => JSON.stringify(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const esc = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// Une bulle #Variable de PP+ (js/editor-nodes.js) ; `format`, `loop`, `condition` : ses réglages, sérialisés comme PP+ les sérialise.
export function badge(table, column, { format = null, loop = null, condition = null } = {}) {
  const parts = [`class="var-badge"`, `data-table="${table}"`, `data-column="${column}"`, `data-key="${table}.${column}"`];
  if (format) parts.push(`data-format="${attr(format)}"`);
  if (condition) parts.push(`data-condition="${attr(condition)}"`);
  if (loop) parts.push(`data-loop="${attr(loop)}"`, `data-loop-repeat="${loop.repeat}"`);
  return `<span ${parts.join(' ')}></span>`;
}
const span = (style, inner) => `<span style="${style}">${inner}</span>`;
const p = (inner, align = null) => `<p${align ? ` style="text-align: ${align}"` : ''}>${inner}</p>`;
const filled = column => ({ mode: 'all', rules: [{ column, operator: 'non vide', value: '' }] });
const published = { mode: 'all', rules: [{ column: 'Status', operator: '=', value: 'Publié' }] };
const when = { type: 'date', preset: 'ddd_d_mmm_yyyy', time: 'natural' };
// La boucle des événements : les publiés seulement, dans l'ordre de leur début. `all: 'view'` : ceux que la vue montre (pour la table de la page) ; pour une table liée, la
// règle de liaison du pack choisit les lignes, et l'appel de Calendrier+ (la semaine affichée) les restreint.
const eventsLoop = (repeat, extra = {}) => ({ repeat, table: EVENTS, filter: published, sort: { column: 'Start', direction: 'asc' }, empty: 'text', emptyText: 'Aucun événement publié.', ...extra });
const ev = (column, options) => badge(EVENTS, column, options);

// Une image carrée ou en portrait pour LinkedIn : un titre, puis un événement par élément de liste ; sans fond (le PNG sans fond est une demande à PP+).
function linkedin({ kicker, subtitle, size }) {
  const item = `<li>${p(`${span(`color: ${BLUE}; font-size: ${size.when}pt`, `<strong>${ev('Start', { format: when, loop: eventsLoop('item') })}</strong>`)}`)}`
    + `${p(span(`color: ${INK}; font-size: ${size.title}pt`, `<strong>${ev('Title')}</strong>`))}`
    + `${p(span(`color: ${GREY}; font-size: ${size.place}pt`, `${ev('Place')} · ${ev('Category')}`))}</li>`;
  return [
    p(span(`color: ${BLUE}; font-size: 16pt`, `<strong>${esc(kicker)}</strong>`)),
    p(span(`color: ${INK}; font-size: 40pt`, `<strong>${badge('Calendrier_Agendas', 'Name')}</strong>`)),
    p(span(`color: ${GREY}; font-size: 20pt`, esc(subtitle))),
    `<ul>${item}</ul>`,
    p(span(`color: ${GREY}; font-size: 14pt`, 'Programme complet et inscriptions dans l’agenda.')),
  ].join('');
}

// Une page par événement (l'export en lot de PP+ sur les lignes de la vue) : tout ce que la fiche dit, et le lien d'inscription en QR code.
function detailed() {
  const row = (label, column) => `<div class="conditional-text" data-condition="${attr(filled(column))}">${p(`${span(`color: ${GREY}; font-size: 10pt`, esc(label))} ${span(`color: ${INK}; font-size: 11pt`, ev(column))}`)}</div>`;
  return [
    p(span(`color: ${BLUE}; font-size: 12pt`, `<strong>${ev('Category')}</strong>`)),
    p(span(`color: ${INK}; font-size: 26pt`, `<strong>${ev('Title')}</strong>`)),
    p(span(`color: ${INK}; font-size: 13pt`, `${ev('Start', { format: { type: 'date', preset: 'dddd_d_mmmm_yyyy', time: 'natural' } })} – ${ev('End', { format: { type: 'date', preset: 'dddd_d_mmmm_yyyy', time: 'natural' } })}`)),
    p(span(`color: ${GREY}; font-size: 12pt`, ev('Place'))),
    '<div class="two-columns-zone"><div class="two-columns-column">',
    row('Organisateur', 'Organizer'), row('Partenaires', 'Partners'), row('Public', 'Audience'), row('Thématiques', 'Themes'), row('Macro-événement', 'Macro'), row('Places', 'Seats'),
    '</div><div class="two-columns-column">',
    `<div class="conditional-text" data-condition="${attr(filled('Registration'))}">${p(`<img class="editor-image" alt="QR code de l’inscription" style="width: 120px; aspect-ratio: 1 / 1" data-layer="normal" data-wrap="inline" data-qr-text="#${EVENTS}.Registration">`, 'right')}`
    + `${p(span(`color: ${GREY}; font-size: 9pt`, 'Inscription'), 'right')}</div>`,
    '</div></div>',
    p(span(`color: ${INK}; font-size: 11pt`, ev('Description'))),
    `<div class="conditional-text" data-condition="${attr(filled('Registration'))}">${p(`${span(`color: ${GREY}; font-size: 10pt`, 'S’inscrire :')} ${span(`color: ${BLUE}; font-size: 10pt`, ev('Registration'))}`)}</div>`,
  ].join('');
}

const WIDTHS = [180, 290, 210, 110];
// Le programme d'un macro-événement (la Semaine de l'innovation), à afficher sur place : un tableau, une ligne par événement publié.
function programme() {
  const head = ['Quand', 'Événement', 'Lieu', 'Catégorie'].map((label, i) => `<th colwidth="${WIDTHS[i]}"><p>${span(`color: ${GREY}; font-size: 9pt`, `<strong>${esc(label)}</strong>`)}</p></th>`).join('');
  const cells = [
    span(`color: ${BLUE}; font-size: 10pt`, `<strong>${ev('Start', { format: when, loop: eventsLoop('row') })}</strong>`),
    span(`color: ${INK}; font-size: 11pt`, `<strong>${ev('Title')}</strong>`),
    span(`color: ${GREY}; font-size: 10pt`, ev('Place')),
    span(`color: ${GREY}; font-size: 10pt`, ev('Category')),
  ].map((inner, i) => `<td colwidth="${WIDTHS[i]}"><p>${inner}</p></td>`).join('');
  const date = column => badge('Calendrier_Macros', column, { format: { type: 'date', preset: 'd_mmmm_yyyy' } });
  return [
    p(span(`color: ${BLUE}; font-size: 12pt`, '<strong>PROGRAMME</strong>')),
    p(span(`color: ${INK}; font-size: 32pt`, `<strong>${badge('Calendrier_Macros', 'Name')}</strong>`)),
    p(span(`color: ${GREY}; font-size: 13pt`, `Du ${date('Start')} au ${date('End')} · ${badge('Calendrier_Macros', 'Place')}`)),
    `<table><tbody><tr data-row-height="26" style="height: 26px">${head}</tr><tr data-row-height="40" style="height: 40px">${cells}</tr></tbody></table>`,
  ].join('');
}

const page = (format, margins, orientation = 'portrait') => ({ format, orientation, margins });
// 1080 px à 96 ppp = 285,75 mm ; 1350 px = 357,19 mm (les formats d'image de LinkedIn).
export const TEMPLATES = [
  { id: 'agenda-linkedin-semaine', name: { fr: 'Agenda · image LinkedIn de la semaine', en: 'Calendar · LinkedIn image of the week' },
    pack: { main: 'Calendrier_Agendas', tables: ['Calendrier_Agendas', EVENTS], links: [{ table: EVENTS, mode: 'match', target: 'Agenda', source: 'id' }],
      template: { type: 'document', pdfName: 'Agenda #Calendrier_Agendas.Name', page: page('285.75x285.75', [18, 18, 18, 18]) } },
    html: () => linkedin({ kicker: 'AGENDA', subtitle: 'Les rendez-vous de la semaine', size: { when: 15, title: 19, place: 13 } }) },
  { id: 'agenda-linkedin-mois', name: { fr: 'Agenda · image LinkedIn du mois', en: 'Calendar · LinkedIn image of the month' },
    pack: { main: 'Calendrier_Agendas', tables: ['Calendrier_Agendas', EVENTS], links: [{ table: EVENTS, mode: 'match', target: 'Agenda', source: 'id' }],
      template: { type: 'document', pdfName: 'Agenda du mois #Calendrier_Agendas.Name', page: page('285.75x357.19', [18, 18, 18, 18]) } },
    html: () => linkedin({ kicker: 'CE MOIS-CI', subtitle: 'Tous les événements du mois', size: { when: 12, title: 15, place: 11 } }) },
  { id: 'agenda-pdf-detaille', name: { fr: 'Agenda · PDF détaillé (une page par événement)', en: 'Calendar · detailed PDF (one page per event)' },
    pack: { main: EVENTS, tables: [EVENTS], links: [], template: { type: 'document', pdfName: '#Calendrier_Events.Title', page: page('A4', [18, 18, 18, 18]) } },
    html: detailed },
  { id: 'agenda-programme', name: { fr: 'Agenda · programme d’un macro-événement', en: 'Calendar · programme of a macro-event' },
    pack: { main: 'Calendrier_Macros', tables: ['Calendrier_Macros', EVENTS], links: [{ table: EVENTS, mode: 'match', target: 'Macro', source: 'id' }],
      template: { type: 'document', pdfName: 'Programme #Calendrier_Macros.Name', page: page('A4', [15, 15, 15, 15]) } },
    html: programme },
];

// Les fichiers d'un modèle : { chemin: texte }.
export function filesOf(template) {
  const pack = { version: 1, family: 'calendrier', ...template.pack };
  return { [join(template.id, 'pack.json')]: `${JSON.stringify(pack, null, 2)}\n`, [join(template.id, 'template.html')]: `${template.html()}\n` };
}

function main() {
  const check = process.argv.includes('--verifier');
  const stale = [];
  for (const template of TEMPLATES) {
    for (const [relative, text] of Object.entries(filesOf(template))) {
      const path = join(OUT, relative);
      if ((existsSync(path) ? readFileSync(path, 'utf8') : null) === text) continue;
      stale.push(relative);
      if (!check) { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, text); }
    }
  }
  process.stdout.write(check ? (stale.length ? `pas à jour : ${stale.join(', ')}\n` : 'à jour\n') : `${TEMPLATES.length} modèles, ${stale.length} fichier(s) écrit(s)\n`);
  if (check && stale.length) process.exitCode = 1;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) main();
