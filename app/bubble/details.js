// Ce que les bulles montrent d'une ligne de Grist (maquette v4.1) : dans la fiche, l'agenda (la table lue) et la valeur de la colonne des couleurs, puis une ligne par attribut
// rempli (la bulle de création : app/grist/create-cells.js). Pur : aucun DOM, aucun Grist.
import { baseType } from '../grist/dates.js';
import { readChecklist } from '../grist/checklist.js';
import { BLANK, cellKeys } from '../side/attributes.js';
import { fieldRow, fieldRows } from './fields.js';
import { editRaw, fieldKind } from '../grist/create-cells.js';
import { isRefTagColumn, isTagColumn, refTagBlock, tagBlock } from '../grist/tags.js';
import { displayOf, headerOf, inOrder } from '../grist/presentation.js';
import { unnamed } from '../grist/unnamed.js';

const isRef = column => ['Ref', 'RefList'].includes(baseType(column.type));

// Le texte d'une cellule d'attribut : ses valeurs séparées par des virgules ; une référence par le texte de la ligne citée ; Oui / non par `words`.
export function cellText(value, column, { labels = null, words = {} } = {}) {
  if (baseType(column.type) === 'Bool') return value === true ? words.yes ?? 'Oui' : words.no ?? 'Non';
  return cellKeys(value, column).filter(key => key !== BLANK).map(key => (isRef(column) ? labels?.get(Number(key)) ?? unnamed(key) : key)).join(', ');
}

// La première image d'une Pièce jointe (['L', 12, 13] dans Grist), ou null.
function logoOf(value, colId) {
  const id = (Array.isArray(value) ? value.slice(value[0] === 'L' ? 1 : 0) : [value]).find(item => Number.isInteger(item) && item > 0);
  return id ? { colId, id } : null;
}

// table : la table lue ; row : la ligne de Grist ; attributes : les colonnes des rubriques ; labels : Map(colId → Map(id → texte)) des références ; colorColumn : la colonne des couleurs ;
// descriptionColumn : la colonne du rôle Description, dont le texte et les tâches (`notes`, checklist.js) se lisent dans la fiche ; null quand elle est vide ou pas reliée ;
// fields : les champs de la fiche (Indicateur, Lien, Date, Texte, fields.js), après les attributs ; words.language : la langue des dates et des nombres.
// answers : les Actions (responses.js, answerBlocks), rendues telles quelles à la fiche.
// tags : les attributs Choix et Choix multiple de données (tags.js), remplis ou non : la fiche les fait remplir (retour du 03/12) ; les autres attributs restent des lignes, remplies seulement.
// items : l'encadré de la fiche (maquette D, choix du porteur du 03/12) : les attributs dans l'ordre de « Colonnes et attributs » ({ type: 'tag', ...tagBlock } ou { type: 'row', ... }),
// puis les champs remplis ; links : les champs Lien remplis ({ id, label, href }), en boutons dans le pied de la fiche, à côté des Actions.
// logos : Map(colId → Map(id ou valeur → pièce jointe)) des logos des valeurs : prises dans une table (ref-labels.js) ou tapées (value-logos.js).
// presentation : l'affichage des choix d'un Tag (boutons ou liste avec recherche, presentation.js), dit par `display` ; les emplacements (presentation.js) : `kind` est le texte des
// attributs du bandeau (le type par défaut), `subtitle` celui de l'attribut sous le titre, `logo` ({ colId, id }) la première image de la colonne logo ; un attribut placé là
// quitte l'encadré.
// roleColumns : { title, place } : les colonnes du titre et du lieu ; avec la Description, elles donnent `roles` ({ title, place, description } : { colId, edit, raw }), pour les
// modifier sur place dans la fiche (retour du 04/12). Absente : la partie se lit seulement.
// createdBy : { name, email } de qui a créé l'événement, pour l'administration de l'agenda seule (app/provenance/), ou null ; reviews : les décisions de son circuit de
// validation ([{ status, name, email }], app/moderation/review.js), pour elle seule aussi.
export function eventDetails({ table, row, attributes = [], fields = [], labels = new Map(), logos = new Map(), allowed = new Map(), colorColumn = null, descriptionColumn = null, roleColumns = {}, words = {},
  answers = [], presentation = null, createdBy = null, reviews = [], order = null }) {
  const text = column => cellText(row?.[column.id], column, { labels: labels.get(column.id) ?? null, words });
  const all = [...attributes, ...fields, ...(colorColumn ? [colorColumn] : [])];
  const find = id => all.find(column => column.id === id) ?? null;
  const header = headerOf(presentation, colorColumn?.id);
  const kind = row ? header.map(find).filter(Boolean).map(text).filter(Boolean).join(' · ') : '';
  const placed = new Set([...header, presentation?.subtitle, presentation?.logo].filter(Boolean));
  const shown = column => !placed.has(column.id) && column.id !== descriptionColumn?.id;
  const subtitle = row && find(presentation?.subtitle) ? text(find(presentation.subtitle)) : '';
  const logo = row && find(presentation?.logo) ? logoOf(row[presentation.logo], presentation.logo) : null;
  // Chaque ligne de l'encadré se modifie dans la fiche (retour du 04/12) : remplie ou vide, avec sa sorte de saisie (`edit`, create-cells.js) et son texte de départ (`raw`).
  // Une Référence dont la table visée ne se lit pas se lit seulement (ses choix manquent).
  const editable = column => ({ colId: column.id, edit: ['ref', 'refs'].includes(fieldKind(column)) ? 'locked' : fieldKind(column), raw: editRaw(column, row?.[column.id]) });
  // Un attribut à Référence (tags.js) se remplit comme un Tag, ses choix étant les lignes de la table visée ; illisible, il se lit seulement.
  const tagOf = column => (isTagColumn(column) ? tagBlock(row, column, logos.get(column.id)) : isRefTagColumn(column) ? refTagBlock(row, column, labels.get(column.id), logos.get(column.id), allowed.get(column.id)) : null);
  const items = row ? attributes.filter(shown).map(column => {
    const tag = tagOf(column);
    return tag ? { type: 'tag', ...tag, display: displayOf(column.id, tag.choices.length, presentation) }
      : { type: 'row', id: column.id, label: column.label, value: text(column), kind: 'tag', href: null, ...editable(column) };
  }) : [];
  const tags = items.filter(item => item.type === 'tag').map(({ type, ...tag }) => tag);
  const rows = items.filter(item => item.type === 'row' && item.value).map(({ type, colId, edit, raw, ...r }) => r);
  const language = words.language ?? 'fr';
  const filled = fieldRows(fields.filter(shown), row, language);
  rows.push(...filled);
  if (row) items.push(...fields.filter(shown).map(column => ({ type: 'row', ...(fieldRow(column, row[column.id], language) ?? { id: column.id, label: column.label, value: '', kind: 'text', href: null }), ...editable(column) })));
  // L'encadré suit l'ordre de « Colonnes et attributs », attributs et champs mêlés (`order` : la liste enregistrée ; maquette A+ du 04/12, où l'aperçu montre la vraie fiche).
  if (Array.isArray(order)) items.splice(0, items.length, ...inOrder(items, order, item => item.colId ?? item.id));
  const links = filled.filter(r => r.href).map(r => ({ id: r.id, label: r.value === r.href ? r.label : r.value, href: r.href }));
  const raw = descriptionColumn && row ? row[descriptionColumn.id] : null;
  const notes = typeof raw === 'string' && raw.trim() ? readChecklist(raw) : null;
  const roleOf = column => (column && row ? { colId: column.id, edit: fieldKind(column), raw: editRaw(column, row[column.id]) } : null);
  const roles = Object.fromEntries(Object.entries({ title: roleColumns.title, place: roleColumns.place, description: descriptionColumn }).map(([role, column]) => [role, roleOf(column)]).filter(([, v]) => v));
  return { agenda: table ?? '', kind, rows, notes, ...(subtitle ? { subtitle } : {}), ...(logo ? { logo } : {}), ...(Object.keys(roles).length ? { roles } : {}), ...(tags.length ? { tags } : {}), ...(answers.length ? { answers } : {}), ...(items.length ? { items } : {}), ...(links.length ? { links } : {}),
    ...(createdBy ? { createdBy } : {}), ...(reviews.length ? { reviews } : {}) };
}
