// Les modèles d'export au format de Publipostage+ (outils/modeles-publipostage.mjs ; choix du porteur du 30/11, redit le 03/12) : à jour, et ne citant que des colonnes que
// Calendrier+ crée (le modèle PUI, Calendrier_Agendas, Calendrier_Macros).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { OUT, TEMPLATES, filesOf } from '../outils/modeles-publipostage.mjs';
import { templateById } from '../app/templates/catalog.js';
import { eventBaseColumns } from '../app/grist/agenda-files.js';

const PUI = templateById('evenements-innovation');
const COLUMNS = {
  Calendrier_Events: new Set([...eventBaseColumns().map(c => c.id), ...PUI.columns.map(c => c.id)]),
  Calendrier_Agendas: new Set(['Name']),
  Calendrier_Macros: new Set(['Name', 'Start', 'End', 'Place']),
};

test('les fichiers commités sont ceux que l\'outil écrit (node outils/modeles-publipostage.mjs)', () => {
  for (const template of TEMPLATES) for (const [relative, text] of Object.entries(filesOf(template))) assert.equal(readFileSync(join(OUT, relative), 'utf8'), text, relative);
});

test('quatre modèles : nom en français et en anglais, un pack comme ceux de PP+ (sa table principale parmi ses tables, ses liens vers une Référence qui existe)', () => {
  assert.deepEqual(TEMPLATES.map(t => t.id), ['agenda-linkedin-semaine', 'agenda-linkedin-mois', 'agenda-pdf-detaille', 'agenda-programme']);
  for (const t of TEMPLATES) {
    const pack = JSON.parse(filesOf(t)[join(t.id, 'pack.json')]);
    assert.ok(t.name.fr && t.name.en, t.id);
    assert.equal(pack.version, 1);
    assert.ok(pack.tables.includes(pack.main), t.id);
    for (const link of pack.links) assert.ok(COLUMNS[link.table].has(link.target), `${t.id} : ${link.target}`);
    assert.match(pack.template.page.format, /^(A4|\d+(\.\d+)?x\d+(\.\d+)?)$/);
  }
});

test('chaque bulle cite une table du pack et une colonne que Calendrier+ crée ; les boucles ne gardent que les publiés, dans l\'ordre du début', () => {
  const status = PUI.columns.find(c => c.id === 'Status').choices.map(c => c.value);
  for (const t of TEMPLATES) {
    const html = filesOf(t)[join(t.id, 'template.html')];
    const pack = JSON.parse(filesOf(t)[join(t.id, 'pack.json')]);
    const badges = [...html.matchAll(/data-table="([^"]+)" data-column="([^"]+)"/g)];
    assert.ok(badges.length >= 4, t.id);
    for (const [, table, column] of badges) {
      assert.ok(pack.tables.includes(table), `${t.id} : ${table}`);
      assert.ok(COLUMNS[table].has(column), `${t.id} : ${table}.${column}`);
    }
    for (const [, raw] of html.matchAll(/data-loop="([^"]+)"/g)) {
      const loop = JSON.parse(raw.replace(/&quot;/g, '"').replace(/&amp;/g, '&'));
      assert.deepEqual(loop.sort, { column: 'Start', direction: 'asc' });
      assert.ok(status.includes(loop.filter.rules[0].value), `${t.id} : ${loop.filter.rules[0].value}`);
    }
    assert.doesNotMatch(html, /<script|\son\w+=/i, 'aucun script');
  }
});
