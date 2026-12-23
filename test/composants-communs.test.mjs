// Un seul jeu de composants (audit de l'interface du 23/12/2026, lot 2) : les boutons prennent les classes du kit, un seul rendu du grisé, et aucune autre feuille de l'app ne redonne
// un grisé, une hauteur ou un arrondi à un contrôle commun.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const racine = new URL('../', import.meta.url);
const lire = chemin => readFileSync(new URL(chemin, racine), 'utf8');
const feuilles = readdirSync(new URL('css/', racine)).filter(nom => nom.endsWith('.css'));
const regles = nom => [...lire(`css/${nom}`).replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selecteur, corps]) => ({ nom, selecteur: selecteur.trim(), corps }));
const toutes = feuilles.flatMap(regles);

test('le grisé : écrit une seule fois (css/commun.css), en tirets et texte discret, jamais par transparence', () => {
  const grises = toutes.filter(({ selecteur }) => /\[aria-disabled="true"\]/.test(selecteur) && !/:not\(\[aria-disabled="true"\]\)/.test(selecteur));
  assert.ok(grises.length >= 4, 'les règles du grisé');
  assert.deepEqual(grises.filter(regle => regle.nom !== 'commun.css').map(regle => regle.selecteur), [], 'un grisé à part');
  assert.deepEqual(grises.filter(regle => /opacity/.test(regle.corps)).map(regle => regle.selecteur), [], 'un grisé transparent');
  const boutons = grises.find(({ selecteur }) => selecteur.startsWith(':is(button, a, #app-grise)[aria-disabled="true"]:not('));
  assert.match(boutons.corps, /border-style: dashed; border-color: var\(--text-muted\)/);
  assert.match(boutons.corps, /color: var\(--text-muted\)/);
});

test('les boutons : les classes du kit partout, et aucune feuille de l\'app ne leur redonne une forme', () => {
  const COMMUNS = ['app-btn', 'app-chip', 'app-link-button', 'app-primary', 'app-bar-pill', 'app-bar-icon', 'app-bar-create', 'app-foot-action', 'app-foot-link', 'app-bubble-tool', 'app-notice-action',
    'app-win-x', 'app-win-q', 'app-fold-pin', 'side-create', 'side-clear', 'side-more', 'side-arrow'];
  const sources = readdirSync(new URL('app/', racine), { recursive: true }).filter(nom => nom.endsWith('.js'));
  const nus = sources.flatMap(nom => [...lire(`app/${nom}`).matchAll(/class(?:Name)?: ['`]([^'`]*)['`]/g)].map(([, classes]) => ({ nom, classes: classes.split(/\s+/) })))
    .filter(({ classes }) => classes.some(classe => COMMUNS.includes(classe)) && !classes.includes('gf-btn'));
  assert.deepEqual(nus, []);
  const refaites = toutes.filter(({ nom, selecteur, corps }) => nom !== 'commun.css' && selecteur.split(',').some(s => COMMUNS.some(classe => s.trim() === `.${classe}`))
    && /(^|[;\s])(height|border-radius|opacity|font-size|font-weight):/.test(corps));
  assert.deepEqual(refaites.map(regle => `${regle.nom} ${regle.selecteur}`), []);
});

test('les feuilles : les composants du kit avant celles de l\'app, css/commun.css en dernier', () => {
  const ordre = [...lire('index.html').matchAll(/<link rel="stylesheet" href="([^?"]+)/g)].map(([, href]) => href);
  assert.ok(ordre.indexOf('kit/css/composants.css') > ordre.indexOf('kit/css/tokens.css'));
  assert.ok(ordre.indexOf('kit/css/composants.css') < ordre.indexOf('css/app.css'));
  assert.equal(ordre.at(-1), 'css/commun.css');
});

test('aucun titre en capitales dans l\'app : 13 px, casse normale (les en-têtes des jours du calendrier et la pastille « Bientôt » restent)', () => {
  const capitales = toutes.filter(({ corps }) => /text-transform: uppercase/.test(corps)).map(({ selecteur }) => selecteur);
  assert.deepEqual(capitales.sort(), ['.attr-card-badge', '.cal-entete']);
});
