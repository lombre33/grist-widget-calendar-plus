// La fenêtre « Table et colonnes » : quelle table, et quelle colonne pour chaque rôle (Titre et Début obligatoires, signalés ; colonnes reconnues déjà choisies ; conséquence dite en
// une phrase). Elle n'écrit rien d'elle-même : seul « Enregistrer » enregistre les réglages de la vue (règle du dépôt). Grisé jamais masqué : un type qui ne convient pas reste visible.
import { h } from '../kit/js/dom.js';
import { ModalBase } from '../kit/js/modal-base.js';
import { browserZone } from './bar/zone.js';
import { refusalReason } from './grist/entries.js';
import { ROLES, REQUIRED, choicesFor, verify } from './grist/mapping.js';
import { newTableOffer } from './grist/new-table.js';
import { reasonLine } from './reason.js';

function reasonText(reason, t) {
  const [kind, other] = String(reason).split('.');
  return t(`col.reason.${kind}`, other ? { role: t(`col.role.${other}`) } : {});
}

function columnSelect(role, columns, mapping, t, onPick) {
  const options = choicesFor(role, columns, mapping).map(choice => {
    const name = choice.value === '' ? t('col.none') : `${choice.label} · ${choice.type}`;
    const label = choice.reason ? `${name} (${reasonText(choice.reason, t)})` : name;
    return h('option', { value: choice.value, disabled: choice.disabled || undefined, selected: (mapping[role] ?? '') === choice.value || undefined }, label);
  });
  const select = h('select', { id: `col-${role}`, dataset: { role }, on: { change: () => onPick(role, select.value || null) } }, options);
  select.value = mapping[role] ?? '';
  return select;
}

function roleRow(role, columns, mapping, t, onPick) {
  const required = REQUIRED.includes(role);
  return h('div', { class: 'columns-role' },
    h('label', { for: `col-${role}` }, t(`col.role.${role}`), required ? h('span', { class: 'columns-required', title: t('col.required') }, ' *') : null),
    columnSelect(role, columns, mapping, t, onPick),
    h('p', { class: 'columns-consequence' }, t(`col.consequence.${role}`)));
}

function tableSelect(source, tableId, t, onTable) {
  const section = source.state.sectionTable;
  const options = source.tables().map(id => h('option', { value: id, selected: id === tableId || undefined }, id === section ? `${id} (${t('col.viewTable')})` : id));
  const select = h('select', { id: 'col-table', on: { change: () => onTable(select.value) } }, options);
  select.value = tableId ?? '';
  return h('div', { class: 'columns-role' }, h('label', { for: 'col-table' }, t('col.table')), select, h('p', { class: 'columns-consequence' }, t('col.consequence.table')));
}

// « Créer la table Événements » (choix du porteur du 01/12) : toujours là, sous la table ; la phrase dit quand aucune table ne convient ; grisé avec sa raison quand la table existe
// déjà, ou sans l'accès complet. Une fois créée : ce qui a été fait, et « Annuler ». `note` : { key, vars } d'un résultat ou d'un refus.
function newTableBlock({ source, t, language, created, note, onCreate, onUndo }) {
  const said = note ? h('p', { class: 'columns-notice', role: 'status' }, t(note.key, note.vars)) : null;
  if (created) {
    return h('div', { class: 'columns-new' }, h('p', { class: 'columns-notice', role: 'status' }, t('col.new.done', { table: created.tableId })),
      h('button', { type: 'button', class: 'app-link-button', id: 'col-new-undo', on: { click: onUndo } }, t('col.new.undo')), said);
  }
  const offer = newTableOffer(source.state.model?.tables ?? {}, language);
  const reason = source.state.status === 'access' ? 'status.access' : offer.reason;
  const why = reason ? t(reason, { table: offer.table }) : null;
  const { element: line, show } = reasonLine('columns-notice');
  const button = h('button', { type: 'button', class: 'app-link-button', id: 'col-new', 'aria-disabled': reason ? 'true' : 'false', title: why ?? t('col.new.tip', { table: offer.table }),
    on: { click: () => { if (reason) { said?.remove(); show(why); } else onCreate(); } } }, t('col.new.button'));
  return h('div', { class: 'columns-new' }, offer.needed ? h('p', { class: 'columns-notice' }, t('col.new.none')) : null, button, said, line);
}

function summary(check, t) {
  if (!check.ok) return h('p', { class: 'columns-error', role: 'status' }, check.errors.map(e => t(`col.error.${e.reason}`, { role: t(`col.role.${e.role}`) })).join(' '));
  if (check.readOnly.length) return h('p', { class: 'columns-notice', role: 'status' }, t('col.formula', { roles: check.readOnly.map(r => t(`col.role.${r.role}`)).join(', ') }));
  return null;
}

export function createColumnsWindow({ I18n, source, onSaved = () => {}, onError = () => {} }) {
  const t = (key, vars) => I18n.t(key, vars);
  const win = ModalBase.create({ id: 'app-columns-window', titleId: 'app-columns-title', size: 'md' });
  const { cancel, ok } = win.addButtons();
  let tableId = null;
  let mapping = null;
  let created = null;
  let note = null;

  async function createTable() {
    try {
      const made = await source.createTable(I18n.language, browserZone());
      created = { tableId: made.tableId, before: { tableId, mapping } };
      tableId = made.tableId;
      mapping = source.propose(tableId).mapping;
      note = null;
    } catch (error) {
      note = { key: refusalReason(error) };
    }
    fill();
  }

  // « Annuler » : la table repart si elle est restée vide, et la fenêtre revient à la table d'avant.
  async function undoTable() {
    const vars = { table: created.tableId };
    try {
      await source.undoTable(created.tableId);
      ({ tableId, mapping } = created.before);
      if (!source.tables().includes(tableId)) { tableId = source.tables()[0] ?? null; mapping = source.propose(tableId).mapping; }
      created = null;
      note = { key: 'col.new.undone', vars };
    } catch (error) {
      note = { key: /table remplie/.test(String(error?.message)) ? 'col.new.filled' : refusalReason(error), vars };
    }
    fill();
  }

  function fill() {
    const columns = source.columnsOf(tableId);
    const check = verify(mapping, columns);
    win.title.textContent = t('col.title');
    cancel.textContent = t('app.cancel');
    ok.textContent = t('col.save');
    ok.disabled = !check.ok;
    ok.title = check.ok ? '' : t('col.saveReason');
    const pick = (role, colId) => { mapping = { ...mapping, [role]: colId }; fill(); };
    const table = tableSelect(source, tableId, t, next => { tableId = next; mapping = source.propose(next).mapping; fill(); });
    const offer = newTableBlock({ source, t, language: I18n.language, created, note, onCreate: createTable, onUndo: undoTable });
    win.body.replaceChildren(h('p', { class: 'columns-intro' }, t('col.intro')), table, offer, ...ROLES.map(role => roleRow(role, columns, mapping, t, pick)), summary(check, t) ?? '');
  }

  cancel.addEventListener('click', () => win.hide());
  ok.addEventListener('click', async () => {
    ok.disabled = true;
    try {
      const check = await source.save(tableId, mapping);
      if (check.ok) { win.hide(); onSaved(); } else fill();
    } catch (error) {
      onError(error);
      fill();
    }
  });

  return {
    open() {
      tableId = source.state.tableId ?? source.tables()[0] ?? null;
      mapping = source.propose(tableId).mapping;
      created = null;
      note = null;
      fill();
      win.show();
    },
    isOpen: () => win.isOpen(),
    // Un agenda de GFS vient de s'ouvrir : il a ses colonnes à lui, la fenêtre n'a plus rien à choisir.
    close: () => win.hide(),
    retranslate() { if (win.isOpen()) fill(); },
  };
}
