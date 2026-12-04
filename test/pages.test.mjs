// Les pages des tables créées par Calendrier+ rangées sous la page du widget (règle d'Antoine du 03/12, pages.js) ; formes mesurées dans Grist 1.7.19 (test/grist/sonde-pages.cjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createdViews, nestCreatedPages, nestPagesAction, parentView } from '../app/grist/pages.js';

const page = (id, viewRef, indentation, pagePos) => ({ id, viewRef, indentation, pagePos });

test('la page parente : celle de la vue du widget, sinon la première qui montre une table GFS_, sinon rien', () => {
  const sections = [{ id: 10, parentId: 4, tableRef: 2 }, { id: 20, parentId: 7, tableRef: 9 }, { id: 21, parentId: 0, tableRef: 9 }];
  const tables = [{ id: 2, tableId: 'Clients' }, { id: 9, tableId: 'GFS_Filing' }];
  assert.equal(parentView({ sections, tables, ownSection: 10 }), 4);
  assert.equal(parentView({ sections, tables, ownSection: null }), 7, 'là où GFS range les siennes');
  assert.equal(parentView({ sections, tables, ownSection: 99 }), 7, 'une vue du widget introuvable');
  assert.equal(parentView({ sections: [sections[0]], tables: [tables[0]], ownSection: null }), null);
});

test('ranger : après la page parente et ses filles, un retrait de plus, dans l\'ordre des tables créées', () => {
  const pages = [page(1, 1, 0, 1), page(2, 2, 0, 2), page(3, 3, 1, 3), page(4, 4, 0, 4), page(5, 5, 0, 5), page(6, 6, 0, 6)];
  assert.deepEqual(nestPagesAction(pages, 2, [5, 6]), ['BulkUpdateRecord', '_grist_Pages', [5, 6], { pagePos: [3 + 1 / 3, 3 + 2 / 3], indentation: [1, 1] }]);
  assert.deepEqual(nestPagesAction(pages, 4, [5, 6]), ['BulkUpdateRecord', '_grist_Pages', [5, 6], { pagePos: [4 + 1 / 3, 4 + 2 / 3], indentation: [1, 1] }], 'la page parente est la dernière : elles la suivent');
  assert.deepEqual(nestPagesAction(pages, 3, [6]), ['BulkUpdateRecord', '_grist_Pages', [6], { pagePos: [3.5], indentation: [2] }], 'sous une page déjà en retrait');
  assert.equal(nestPagesAction(pages, 42, [5]), null, 'page parente introuvable');
  assert.equal(nestPagesAction(pages, 2, [42]), null, 'aucune page à ranger');
});

test('createdViews : les vues que rendent des AddTable, rien d\'autre', () => {
  assert.deepEqual(createdViews([{ id: 4, table_id: 'A', views: [{ id: 5, sections: [11] }] }, 7, null, { id: 5, table_id: 'B', views: [{ id: 6 }] }]), [5, 6]);
  assert.deepEqual(createdViews(undefined), []);
});

test('nestCreatedPages : lit les pages, range sous la vue du widget ; une lecture refusée (GFS) ne rejette pas et n\'écrit rien', async () => {
  const applied = [];
  const tables = {
    _grist_Views_section: { id: [10], parentId: [2], tableRef: [1] },
    _grist_Tables: { id: [1], tableId: ['Clients'] },
    _grist_Pages: { id: [1, 2, 3], viewRef: [1, 2, 3], indentation: [0, 0, 0], pagePos: [1, 2, 3] },
  };
  const port = { fetchTable: async id => tables[id], apply: async actions => { applied.push(...actions); return [null]; }, ownSection: async () => 10 };
  assert.equal(await nestCreatedPages(port, [{ id: 4, table_id: 'Calendrier_Events', views: [{ id: 3 }] }]), true);
  assert.deepEqual(applied, [['BulkUpdateRecord', '_grist_Pages', [3], { pagePos: [2.5], indentation: [1] }]], 'la page neuve, en bas, passe sous celle du widget');
  const refused = { fetchTable: async () => { throw new Error('GFS : refusé'); }, apply: async () => { throw new Error('non'); } };
  assert.equal(await nestCreatedPages(refused, [{ views: [{ id: 4 }] }]), false);
  assert.equal(await nestCreatedPages(port, [7]), false, 'aucune table créée : rien à lire');
});

// Consigne 011 de GFS (mesuré dans le labo de GFS le 04/12 : lectures de `_grist_Views_section` et `_grist_Pages` refusées par le courtier) : dans GFS, l'app ne tente plus rien.
test('nestCreatedPages dans GFS : aucune lecture ni écriture, GFS range lui-même les pages', async () => {
  const touched = [];
  const port = { hosted: true, fetchTable: async id => { touched.push(id); return {}; }, apply: async actions => { touched.push(actions); return []; }, ownSection: async () => 10 };
  assert.equal(await nestCreatedPages(port, [{ id: 4, table_id: 'Calendrier_Events', views: [{ id: 3 }] }]), false);
  assert.deepEqual(touched, []);
});
