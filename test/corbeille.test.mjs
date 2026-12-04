// La corbeille (app/trash/, demande d'Antoine du 03/12/2026) : la colonne « Supprimé le » reconnue ou créée au premier geste, les lignes à la corbeille écartées du calendrier,
// restaurer, supprimer définitivement, vider, et Annuler / Rétablir pour chacun. Ce que Grist envoie vraiment se mesure dans le labo (test/grist/essais-corbeille.cjs) ; ici, un port
// d'essai au format déjà mesuré (fetchTable en colonnes, dates en secondes).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRASH_NAMES, addTrashColumnAction, freeColumnId, isTrashed, purgeSteps, restoreAction, splitTrash, trashAction, trashColumnOf, trashColumnPlan, trashItems, trashValue } from '../app/trash/trash-model.js';
import { trashInfo, trashRefusal } from '../app/trash/trash-host.js';
import { deletedLabel, trashKey } from '../app/trash/trash-window.js';
import { TRASH_TEXTS } from '../app/trash/trash-texts.js';
import { createSource } from '../app/grist/source.js';
import { refusalReason } from '../app/grist/entries.js';
import { TEXTS } from '../app/texts.js';

const col = (id, type, more = {}) => ({ id, label: more.label ?? id, type, isFormula: false, ...more });

test('la colonne : reconnue par son nom (français ou anglais, accents et casse ignorés) et son type Date ou Date et heure ; une formule se lit mais grise le geste', () => {
  assert.equal(trashColumnOf([col('Titre', 'Text'), col('Supprime_le', 'DateTime:Europe/Paris', { label: 'Supprimé le' })]).column.id, 'Supprime_le');
  assert.equal(trashColumnOf([col('DeletedAt', 'DateTime:UTC')]).column.id, 'DeletedAt', 'le nom anglais des tables de Calendrier+');
  assert.equal(trashColumnOf([col('Deleted_at', 'Date', { label: 'Deleted at' })]).column.id, 'Deleted_at');
  assert.equal(trashColumnOf([col('Corbeille', 'Date')]).column.id, 'Corbeille');
  assert.deepEqual(trashColumnOf([col('Supprime', 'Text', { label: 'Supprimé' })]), { column: null, problem: null }, 'une colonne Texte du même nom ne sert pas de corbeille');
  assert.deepEqual(trashColumnOf([col('Debut', 'DateTime:UTC'), col('Fin', 'DateTime:UTC')]), { column: null, problem: null }, 'Début et Fin ne sont jamais la corbeille');
  const formula = trashColumnOf([col('Supprime_le', 'DateTime:UTC', { label: 'Supprimé le', isFormula: true })]);
  assert.equal(formula.column.id, 'Supprime_le');
  assert.equal(formula.problem, 'trash.formula');
  assert.ok(TRASH_NAMES.includes('supprime le') && TRASH_NAMES.includes('deletedat'));
});

test('la colonne à créer : en anglais dans les tables de Calendrier+, sinon dans la langue ; un identifiant pris donne le suivant, comme Grist', () => {
  assert.deepEqual(trashColumnPlan('Calendrier_Events', 'fr'), { id: 'DeletedAt', label: 'Supprimé le' }, 'le libellé suit la langue (recette du 04/12)');
  assert.deepEqual(trashColumnPlan('Calendrier_Events', 'en'), { id: 'DeletedAt', label: 'DeletedAt' });
  assert.deepEqual(trashColumnPlan('Evenements', 'fr'), { id: 'Supprime_le', label: 'Supprimé le' });
  assert.deepEqual(trashColumnPlan('Events', 'en'), { id: 'Deleted_at', label: 'Deleted at' });
  assert.equal(freeColumnId('Supprime_le', [col('Titre', 'Text')]), 'Supprime_le');
  assert.equal(freeColumnId('Supprime_le', [col('supprime_le', 'Text'), col('Supprime_le2', 'Text')]), 'Supprime_le3');
  assert.deepEqual(addTrashColumnAction('Evenements', { id: 'Supprime_le', label: 'Supprimé le' }, 'Europe/Paris'),
    ['AddColumn', 'Evenements', 'Supprime_le', { type: 'DateTime:Europe/Paris', label: 'Supprimé le', isFormula: false }]);
});

test('à la corbeille : une valeur dans la colonne ; vide, 0 ou absente, non ; les lignes se partagent sans perdre leur ordre', () => {
  assert.equal(isTrashed({ D: 1764770000 }, 'D'), true);
  for (const value of [null, undefined, '', 0, false]) assert.equal(isTrashed({ D: value }, 'D'), false);
  assert.equal(isTrashed({ D: 5 }, null), false, 'sans colonne, rien n\'est à la corbeille');
  const rows = [{ id: 1, D: null }, { id: 2, D: 9 }, { id: 3 }, { id: 4, D: 7 }];
  assert.deepEqual(splitTrash(rows, 'D'), { live: [rows[0], rows[2]], trashed: [rows[1], rows[3]] });
  assert.deepEqual(splitTrash(rows, null), { live: rows, trashed: [] });
});

test('la valeur écrite : l\'instant pour une Date et heure, minuit UTC du jour pour une Date (comme Grist garde une Date)', () => {
  const now = Date.UTC(2026, 11, 3, 14, 20, 30);
  assert.equal(trashValue('DateTime:Europe/Paris', now), Math.floor(now / 1000));
  const day = new Date(now);
  assert.equal(trashValue('Date', now), Date.UTC(day.getFullYear(), day.getMonth(), day.getDate()) / 1000);
  assert.deepEqual(trashAction('T', 4, col('D', 'DateTime:UTC'), now), ['UpdateRecord', 'T', 4, { D: Math.floor(now / 1000) }]);
  assert.deepEqual(restoreAction('T', 4, 'D'), ['UpdateRecord', 'T', 4, { D: null }]);
});

test('supprimer définitivement : BulkRemoveRecord, et de quoi remettre les lignes telles quelles (colonnes de données seulement, ni formules ni GFS_)', () => {
  const columns = [col('Titre', 'Text'), col('Tags', 'ChoiceList'), col('Duree', 'Numeric', { isFormula: true }), col('GFS_Auteur', 'Text'), col('D', 'DateTime:UTC')];
  const rows = [{ id: 3, Titre: 'A', Tags: ['L', 'x'], Duree: 2, GFS_Auteur: 'a@b', D: 10 }, { id: 8, Titre: 'B', Tags: null, Duree: 1, D: 11 }];
  assert.deepEqual(purgeSteps('T', rows, columns), {
    action: ['BulkRemoveRecord', 'T', [3, 8]],
    undo: ['BulkAddRecord', 'T', [3, 8], { Titre: ['A', 'B'], Tags: [['L', 'x'], null], D: [10, 11] }],
  });
});

test('la liste de la fenêtre : la dernière mise à la corbeille d\'abord, avec la ligne du module (titre, dates)', () => {
  const rows = [{ id: 1, D: 100 }, { id: 2, D: 300 }, { id: 3, D: 200 }];
  const lines = [{ id: 1, titre: 'Un' }, { id: 2, titre: 'Deux' }];
  assert.deepEqual(trashItems(rows, lines, 'D').map(i => [i.id, i.line?.titre ?? null, i.deletedAt]), [[2, 'Deux', 300], [3, null, 200], [1, 'Un', 100]]);
});

test('le geste grisé : source pas prête, accès, ligne d\'un agenda en lien ou d\'une table superposée, colonne à formule', () => {
  assert.equal(trashRefusal({ status: 'access' }), 'status.access');
  assert.equal(trashRefusal({ status: 'setup' }), 'create.notReady');
  assert.equal(trashRefusal({ status: 'ready', trash: { problem: null } }, { id: 'ics:1:2' }), 'feeds.readOnly');
  assert.equal(trashRefusal({ status: 'ready', trash: { problem: null } }, { id: 'Autre:2' }), 'overlay.readOnly');
  assert.equal(trashRefusal({ status: 'ready', trash: { problem: 'trash.formula' } }, { id: 2 }), 'trash.formula');
  assert.equal(trashRefusal({ status: 'ready', trash: { problem: null } }, { id: 2 }), null);
  assert.equal(refusalReason(new Error('écriture refusée : trash.gone')), 'trash.gone', 'la raison de la corbeille passe telle quelle');
  assert.equal(refusalReason(new Error('écriture refusée : trash.formula')), 'trash.formula');
});

test('ce que montre la fenêtre : la table, la colonne (ou celle qui naîtra), l\'agenda ouvert, le fuseau de la colonne', () => {
  const none = trashInfo({ status: 'ready', tableId: 'Evenements' }, { language: 'fr', tableName: 'Evenements' });
  assert.deepEqual([none.column, none.known, none.items], ['Supprimé le', false, []]);
  const state = { status: 'ready', tableId: 'Calendrier_Events', agenda: { name: 'PUI' },
    trash: { column: col('DeletedAt', 'DateTime:Europe/Paris'), problem: null, rows: [{ id: 4, DeletedAt: 50 }], lines: [{ id: 4, titre: 'Salon' }] } };
  const info = trashInfo(state, { language: 'fr', tableName: 'PUI' });
  assert.deepEqual([info.table, info.column, info.known, info.agenda, info.zone, info.items[0].line.titre], ['PUI', 'DeletedAt', true, 'PUI', 'Europe/Paris', 'Salon']);
});

test('la fenêtre au clavier, comme la corbeille de GFS : ↑ ↓ Début Fin, Entrée restaure, Suppr et Retour arrière suppriment ; avec Ctrl, rien', () => {
  const press = (key, more = {}) => ({ key, ctrlKey: false, altKey: false, metaKey: false, ...more });
  assert.equal(trashKey(press('ArrowDown')), 'next');
  assert.equal(trashKey(press('ArrowUp')), 'prev');
  assert.equal(trashKey(press('Home')), 'first');
  assert.equal(trashKey(press('End')), 'last');
  assert.equal(trashKey(press('Enter')), 'restore');
  assert.equal(trashKey(press('Delete')), 'purge');
  assert.equal(trashKey(press('Backspace')), 'purge');
  assert.equal(trashKey(press('Delete', { ctrlKey: true })), null);
  assert.equal(trashKey(press('a')), null);
  assert.match(deletedLabel(Date.UTC(2026, 11, 3, 14, 20) / 1000, 'fr', 'Europe/Paris'), /3 déc\. 2026.*15:20/);
  assert.equal(deletedLabel(0, 'fr'), '');
});

test('les textes : français et anglais pour chaque clé, vouvoiement, et tous repris par app/texts.js', () => {
  for (const [key, value] of Object.entries(TRASH_TEXTS)) {
    assert.ok(value.fr && value.en, key);
    assert.doesNotMatch(value.fr, /\b(tu|ton|ta|tes|t')\b/i, key);
    assert.equal(TEXTS[key], value, key);
  }
});

// Le port d'essai : la table Evenements, Titre / Debut / Fin ; `withTrash` ajoute la colonne de la corbeille, avec la ligne 2 dedans.
const utc = (y, m, d) => Date.UTC(y, m - 1, d) / 1000;
function fakePort({ withTrash = false, formula = false } = {}) {
  const meta = () => {
    const extra = port.trashColumn ? [port.trashColumn] : [];
    return {
      tables: { id: [1], tableId: ['Evenements'], summarySourceTable: [0] },
      columns: {
        id: [10, 11, 12, ...extra.map((_, i) => 13 + i)], parentId: [1, 1, 1, ...extra.map(() => 1)], colId: ['Titre', 'Debut', 'Fin', ...extra.map(c => c.colId)],
        label: ['Titre', 'Début', 'Fin', ...extra.map(c => c.label)], type: ['Text', 'Date', 'Date', ...extra.map(c => c.type)], isFormula: [false, false, false, ...extra.map(() => formula)],
        formula: ['', '', '', ...extra.map(() => (formula ? '$Fin' : ''))], widgetOptions: ['', '', '', ...extra.map(() => '')], visibleCol: [0, 0, 0, ...extra.map(() => 0)], parentPos: [1, 2, 3, ...extra.map((_, i) => 4 + i)],
      },
    };
  };
  const port = {
    applied: [], trashColumn: withTrash ? { colId: 'Supprime_le', label: 'Supprimé le', type: 'DateTime:Europe/Paris' } : null,
    rows: [{ id: 1, Titre: 'Atelier', Debut: utc(2026, 11, 3), Fin: null }, { id: 2, Titre: 'Congé', Debut: utc(2026, 11, 5), Fin: null }, { id: 3, Titre: 'Salon', Debut: utc(2026, 11, 9), Fin: null }],
    async metadata() { return meta(); },
    async sectionTable() { return 'Evenements'; },
    async fetchTable() {
      const names = ['id', 'Titre', 'Debut', 'Fin', ...(port.trashColumn ? [port.trashColumn.colId] : [])];
      return Object.fromEntries(names.map(name => [name, port.rows.map(row => row[name] ?? null)]));
    },
    async apply(actions) {
      for (const action of actions) port.run(action);
      port.applied.push(...actions);
      return actions.map(() => null);
    },
    run([kind, , rowId, values]) {
      if (kind === 'AddColumn') port.trashColumn = { colId: rowId, label: values.label, type: values.type };
      else if (kind === 'RemoveColumn') { port.rows.forEach(row => delete row[rowId]); port.trashColumn = null; }
      else if (kind === 'UpdateRecord') Object.assign(port.rows.find(r => r.id === rowId), values);
      else if (kind === 'BulkRemoveRecord') port.rows = port.rows.filter(row => !rowId.includes(row.id));
      else if (kind === 'BulkAddRecord') rowId.forEach((id, i) => port.rows.push({ id, ...Object.fromEntries(Object.entries(values).map(([k, list]) => [k, list[i]])) }));
    },
    onOptions(fn) { queueMicrotask(() => fn({ cal_table: 'Evenements', cal_mapping: { title: 'Titre', start: 'Debut', end: 'Fin' } })); },
    async saveOptions() { return true; },
    subscribe() {},
    watchOtherTable() {},
  };
  if (withTrash) port.rows[1].Supprime_le = utc(2026, 12, 1);
  return port;
}
const startSource = async port => { const source = createSource(port, { wait: () => Promise.resolve() }); await source.start(); return source; };

test('la source : une ligne à la corbeille n\'est plus montrée (ni comptée), la corbeille la garde avec sa ligne du module', async () => {
  const source = await startSource(fakePort({ withTrash: true }));
  assert.deepEqual(source.state.lines.map(l => l.id), [1, 3]);
  assert.deepEqual(source.state.rows.map(r => r.id), [1, 3]);
  assert.equal(source.state.trash.column.id, 'Supprime_le');
  assert.deepEqual(source.state.trash.rows.map(r => r.id), [2]);
  assert.equal(source.state.trash.lines[0].titre, 'Congé');
});

test('mettre à la corbeille, la première fois : la colonne « Supprimé le » et la date dans le même lot ; Annuler retire la colonne restée vide ; Rétablir la recrée', async () => {
  const port = fakePort();
  const source = await startSource(port);
  const made = await source.trash(1, { language: 'fr', zone: 'Europe/Paris', now: Date.UTC(2026, 11, 3, 14, 0) });
  assert.equal(made.createdColumn, 'Supprimé le');
  assert.deepEqual(port.applied, [['AddColumn', 'Evenements', 'Supprime_le', { type: 'DateTime:Europe/Paris', label: 'Supprimé le', isFormula: false }],
    ['UpdateRecord', 'Evenements', 1, { Supprime_le: Date.UTC(2026, 11, 3, 14, 0) / 1000 }]]);
  assert.deepEqual(source.state.lines.map(l => l.id), [2, 3], 'l\'événement ne se montre plus');
  await made.undo();
  assert.deepEqual(port.applied.at(-1), ['RemoveColumn', 'Evenements', 'Supprime_le'], 'la colonne née du geste repart, vide');
  assert.deepEqual(source.state.lines.map(l => l.id), [1, 2, 3]);
  await made.redo();
  assert.equal(port.applied.at(-2)[0], 'AddColumn');
  assert.deepEqual(source.state.lines.map(l => l.id), [2, 3]);
});

test('Annuler la première mise à la corbeille : si une autre ligne est entre-temps à la corbeille, la colonne reste et seule la date s\'efface', async () => {
  const port = fakePort();
  const source = await startSource(port);
  const first = await source.trash(1, { language: 'fr', zone: 'UTC', now: 1000e3 });
  await source.trash(3, { now: 2000e3 });
  await first.undo();
  assert.deepEqual(port.applied.at(-1), ['UpdateRecord', 'Evenements', 1, { Supprime_le: null }]);
  assert.deepEqual(source.state.trash.rows.map(r => r.id), [3]);
});

test('mettre à la corbeille quand la colonne existe : la date seule ; Annuler et Rétablir rejouent, sauf si la ligne a changé entre-temps', async () => {
  const port = fakePort({ withTrash: true });
  const source = await startSource(port);
  const made = await source.trash(1, { now: 5000e3 });
  assert.equal(made.createdColumn, undefined);
  assert.deepEqual(port.applied, [['UpdateRecord', 'Evenements', 1, { Supprime_le: 5000 }]]);
  await made.undo();
  assert.deepEqual(port.applied.at(-1), ['UpdateRecord', 'Evenements', 1, { Supprime_le: null }]);
  await made.redo();
  port.rows[0].Supprime_le = 7777; // quelqu'un l'a changée dans Grist
  await assert.rejects(made.undo(), /ligne changée/);
});

test('mettre à la corbeille : une colonne à formule refuse le geste, rien n\'est écrit', async () => {
  const port = fakePort({ withTrash: true, formula: true });
  const source = await startSource(port);
  await assert.rejects(source.trash(1), /trash\.formula/);
  assert.deepEqual(port.applied, []);
});

test('restaurer : la colonne se vide, l\'événement revient ; Annuler le remet à la corbeille', async () => {
  const port = fakePort({ withTrash: true });
  const source = await startSource(port);
  const made = await source.restore(2);
  assert.deepEqual(port.applied, [['UpdateRecord', 'Evenements', 2, { Supprime_le: null }]]);
  assert.deepEqual(source.state.lines.map(l => l.id), [1, 2, 3]);
  await made.undo();
  assert.deepEqual(port.applied.at(-1), ['UpdateRecord', 'Evenements', 2, { Supprime_le: utc(2026, 12, 1) }]);
  assert.deepEqual(source.state.trash.rows.map(r => r.id), [2]);
});

test('supprimer définitivement : la ligne quitte la table ; Annuler la remet avec son numéro et ses valeurs ; Rétablir la retire de nouveau', async () => {
  const port = fakePort({ withTrash: true });
  const source = await startSource(port);
  const made = await source.purge([2]);
  assert.equal(made.count, 1);
  assert.deepEqual(port.applied, [['BulkRemoveRecord', 'Evenements', [2]]]);
  assert.deepEqual(source.state.trash.rows, []);
  await made.undo();
  assert.deepEqual(port.applied.at(-1), ['BulkAddRecord', 'Evenements', [2], { Titre: ['Congé'], Debut: [utc(2026, 11, 5)], Fin: [null], Supprime_le: [utc(2026, 12, 1)] }]);
  assert.deepEqual(source.state.trash.rows.map(r => r.id), [2]);
  await made.redo();
  assert.deepEqual(port.applied.at(-1), ['BulkRemoveRecord', 'Evenements', [2]]);
});

test('supprimer définitivement : jamais une ligne qui n\'est pas (ou plus) à la corbeille ; vider ne prend que la corbeille', async () => {
  const port = fakePort({ withTrash: true });
  const source = await startSource(port);
  await assert.rejects(source.purge([1]), /trash\.gone/, 'une ligne montrée ne se supprime pas par la corbeille');
  await source.trash(3, { now: 9000e3 });
  const all = await source.purge(null);
  assert.equal(all.count, 2);
  assert.deepEqual(port.applied.at(-1), ['BulkRemoveRecord', 'Evenements', [2, 3]]);
  assert.deepEqual(port.rows.map(r => r.id), [1], 'la ligne montrée reste');
});

test('Annuler une suppression définitive : refusé si le numéro a été repris entre-temps', async () => {
  const port = fakePort({ withTrash: true });
  const source = await startSource(port);
  const made = await source.purge([2]);
  port.rows.push({ id: 2, Titre: 'Autre' });
  await assert.rejects(made.undo(), /ligne changée/);
});
