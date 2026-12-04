// « Modéré par » (app/moderation/review.js) : la formule que Grist pose hors de GFS, et ce que Calendar+ écrit dans GFS, rendent la même chose (mesuré dans Grist 1.7.19 par
// test/grist/sonde-moderation.cjs : chaque cas ci-dessous y a son pendant).
import test from 'node:test';
import assert from 'node:assert/strict';
import { REVIEW_SEPARATOR, nextReview, parseReview, reviewFormula } from '../app/moderation/review.js';
import { WHO } from '../app/provenance/provenance.js';

const P = 'Proposé';
const V = 'Validé par l\'établissement';
const A = 'Anne Martin <anne@exemple.fr>';
const B = 'com@exemple.fr';

test('la formule lit la colonne du statut, se vide à « Proposé », garde les décisions jusqu\'au statut écrit et ajoute la personne sinon', () => {
  const formula = reviewFormula('Status', P);
  assert.match(formula, /^s = \$Status\n/);
  assert.ok(formula.includes('if not s or s == "Proposé":\n  return ""'));
  assert.ok(formula.includes(`if line.startswith(s + " · "):`));
  assert.ok(formula.endsWith(`return "\\n".join(lines + [s + " · " + (${WHO})])`));
  assert.equal(REVIEW_SEPARATOR, ' · ');
});

test('la formule écrit un statut avec guillemets en littéral de Python', () => {
  assert.ok(reviewFormula('Etat', 'En "attente"').includes('s == "En \\"attente\\""'));
});

test('validé, puis publié : deux lignes dans l\'ordre (sonde 1 et 3)', () => {
  const first = nextReview('', V, A, P);
  assert.equal(first, `${V} · ${A}`);
  assert.equal(nextReview(first, 'Publié', B, P), `${V} · ${A}\nPublié · ${B}`);
});

test('une modification qui garde le statut ne change rien (sonde 2)', () => {
  assert.equal(nextReview(`${V} · ${A}`, V, B, P), `${V} · ${A}`);
});

test('Annuler la publication retire sa ligne (sonde 4) ; un refus à l\'étape 2 s\'ajoute (sonde 5)', () => {
  const both = `${V} · ${A}\nPublié · ${B}`;
  assert.equal(nextReview(both, V, B, P), `${V} · ${A}`);
  assert.equal(nextReview(`${V} · ${A}`, 'Refusé', B, P), `${V} · ${A}\nRefusé · ${B}`);
});

test('revenir à « Proposé », ou un statut vide, vide tout (sonde 6, 7, 10)', () => {
  assert.equal(nextReview(`${V} · ${A}`, P, B, P), '');
  assert.equal(nextReview(`${V} · ${A}`, '', B, P), '');
  assert.equal(nextReview(null, null, B, P), '');
});

test('une ligne d\'avant le circuit, marquée « <statut> · », ne prend pas la personne qui la modifie', () => {
  assert.equal(nextReview('Publié · ', 'Publié', B, P), 'Publié · ');
});

test('les décisions lues : statut, nom, adresse ; une ligne sans personne ou illisible est laissée de côté', () => {
  assert.deepEqual(parseReview(`${V} · ${A}\nPublié · ${B}`), [{ status: V, name: 'Anne Martin', email: 'anne@exemple.fr' }, { status: 'Publié', name: B, email: B }]);
  assert.deepEqual(parseReview('Publié · '), []);
  assert.deepEqual(parseReview('n\'importe quoi'), []);
  assert.deepEqual(parseReview(null), []);
});
