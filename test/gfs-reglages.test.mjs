// Retour du 03/12 : dans GFS, la couleur d'un agenda ne tenait pas. Le courtier de GFS écrit lui-même les réglages dans sa vue, sans « Enregistrer », mais seulement les clés que le
// manifeste déclare (il ignore les autres : contrats de GFS 7.2 et 7.3). Pur, sous Node : le port avec un objet `grist` réduit à ce que la branche appelle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createGristPort } from '../app/grist/port.js';

const grist = ({ refuseMeta = false } = {}) => {
  const calls = [];
  return {
    calls,
    setOptions: async options => { calls.push(['setOptions', options]); },
    docApi: {
      fetchTable: async id => { calls.push(['fetchTable', id]); if (refuseMeta) throw new Error('GFS_REFUSE'); return { id: [] }; },
      applyUserActions: async actions => { calls.push(['apply', actions]); return {}; },
    },
  };
};

test('dans GFS : les réglages partent par setOptions, sans chercher la vue, et sont dits gardés (pas d\'avis « Enregistrer ») ; échoue sur l\'ancien code', async () => {
  const g = grist({ refuseMeta: true });
  const port = createGristPort(g, { doc: null, hosted: true });
  assert.equal(await port.saveOptions({ cal_colors: { 'table:A': '#ef4444' } }), true);
  assert.deepEqual(g.calls, [['setOptions', { cal_colors: { 'table:A': '#ef4444' } }]]);
});

test('seul dans Grist, vue introuvable : setOptions, et dit non gardé (l\'avis reste juste)', async () => {
  const g = grist();
  const port = createGristPort(g, { doc: null });
  assert.equal(await port.saveOptions({ cal_table: 'A' }), false);
  assert.deepEqual(g.calls.at(-1), ['setOptions', { cal_table: 'A' }]);
});

test('le manifeste proposé à GFS déclare chaque réglage de la vue que le code écrit (sans quoi le courtier de GFS l\'ignore)', () => {
  const files = [];
  const walk = dir => { for (const name of readdirSync(dir)) { const path = join(dir, name); if (statSync(path).isDirectory()) walk(path); else if (path.endsWith('.js')) files.push(path); } };
  walk('app');
  const keys = new Set(files.flatMap(path => [...readFileSync(path, 'utf8').matchAll(/export const OPTION_[A-Z_]+ = '(cal_[a-z_]+)'/g)].map(m => m[1])));
  assert.ok(keys.has('cal_colors') && keys.size >= 6, [...keys].join(','));
  const declared = JSON.parse(readFileSync('docs/demandes-gfs/manifeste-calendrier.json', 'utf8')).reglages;
  // cal_agenda : écrit hors de GFS seulement (dans GFS, l'ouverture de GFS dit l'agenda ; test/modeles.test.mjs le vérifie), donc rien à déclarer.
  const outsideGfs = new Set(['cal_agenda']);
  for (const key of keys) if (!outsideGfs.has(key)) assert.ok(declared.includes(key), `${key} manque au manifeste`);
  assert.ok(![...outsideGfs].some(key => declared.includes(key)));
});
