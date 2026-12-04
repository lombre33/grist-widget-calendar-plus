// La barre de GFS recouvre un bord du cadre (contrat 5.2, point 7) : les menus et les bulles, posés dans le cadre de l'app, restent en deçà de la gouttière qu'elle laisse
// (app/chrome.js, `keepClear`). Parties pures : la place d'un menu (app/menu.js, menuSpot), d'une bulle (app/bubble/popover.js, placeBubble) et la lecture de la gouttière.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { menuSpot } from '../app/menu.js';
import { placeBubble } from '../app/bubble/popover.js';
import { insetOf, NO_INSET } from '../app/gutters.js';

const rect = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height });
const cadre = rect(0, 0, 700, 400);

test('menuSpot sans gouttière : comme avant (sous le bouton, remonté s\'il dépasse, calé à gauche ou à droite)', () => {
  assert.deepEqual(menuSpot({ frame: cadre, box: rect(10, 8, 28, 28), width: 280, height: 150 }), { top: 40, max: 352, left: 10 });
  assert.deepEqual(menuSpot({ frame: cadre, box: rect(600, 360, 28, 28), width: 280, height: 150, align: 'end' }), { top: 242, max: 150, right: 72 });
  assert.deepEqual(menuSpot({ frame: cadre, box: rect(10, 8, 28, 28), width: 280, height: 500 }), { top: 40, max: 352, left: 10 });
});

test('menuSpot : la barre en bas laisse sa gouttière libre, le menu défile avant elle', () => {
  const inset = { top: 0, right: 0, bottom: 40, left: 0 };
  const long = menuSpot({ frame: cadre, box: rect(10, 8, 28, 28), width: 280, height: 500, inset });
  assert.equal(long.top + long.max <= 400 - 40 - 8, true, `le bas du menu (${long.top + long.max}) passe sous la barre`);
  const court = menuSpot({ frame: cadre, box: rect(10, 330, 28, 28), width: 280, height: 150, inset });
  assert.equal(court.top + 150 <= 400 - 40 - 8, true, `un menu court remonte au-dessus de la barre (${court.top})`);
});

test('menuSpot : la barre en haut, à gauche ou à droite pousse le menu en deçà', () => {
  assert.equal(menuSpot({ frame: cadre, box: rect(10, 0, 28, 10), width: 280, height: 100, inset: { top: 40, right: 0, bottom: 0, left: 0 } }).top >= 48, true);
  assert.equal(menuSpot({ frame: cadre, box: rect(0, 100, 28, 28), width: 280, height: 100, inset: { top: 0, right: 0, bottom: 0, left: 40 } }).left >= 48, true);
  const droite = menuSpot({ frame: cadre, box: rect(660, 8, 28, 28), width: 280, height: 100, align: 'end', inset: { top: 0, right: 48, bottom: 0, left: 0 } });
  assert.equal(droite.right >= 56, true, `le menu déborde sur la barre de droite (${droite.right})`);
});

test('placeBubble : la gouttière est respectée aux quatre bords, sans elle rien ne change', () => {
  const ancre = rect(300, 350, 210, 40);
  const base = placeBubble({ anchor: ancre, frame: cadre, width: 400, height: 200, minTop: 8 });
  assert.deepEqual(placeBubble({ anchor: ancre, frame: cadre, width: 400, height: 200, minTop: 8, inset: NO_INSET }), base);
  const bas = placeBubble({ anchor: ancre, frame: cadre, width: 400, height: 200, minTop: 8, inset: { top: 0, right: 0, bottom: 40, left: 0 } });
  assert.equal(bas.top + 200 <= 400 - 40 - 8, true, `la bulle passe sous la barre du bas (${bas.top})`);
  const haut = placeBubble({ anchor: rect(300, 0, 210, 20), frame: cadre, width: 400, height: 200, minTop: 8, inset: { top: 40, right: 0, bottom: 0, left: 0 } });
  assert.equal(haut.top >= 48, true, `la bulle passe sous la barre du haut (${haut.top})`);
  const gauche = placeBubble({ anchor: rect(0, 100, 30, 30), frame: cadre, width: 200, height: 100, minTop: 8, inset: { top: 0, right: 0, bottom: 0, left: 40 } });
  assert.equal(gauche.left >= 48, true, `la bulle passe sous la barre de gauche (${gauche.left})`);
  const droite = placeBubble({ anchor: rect(340, 100, 30, 30), frame: cadre, width: 300, height: 100, minTop: 8, inset: { top: 0, right: 48, bottom: 0, left: 0 } });
  assert.equal(droite.left + 300 <= 700 - 48 - 8, true, `la bulle passe sous la barre de droite (${droite.left})`);
});

test('insetOf : lit la gouttière dans le remplissage du cadre ; sans style lisible, aucune', () => {
  const host = { ownerDocument: { defaultView: { getComputedStyle: () => ({ paddingTop: '40px', paddingRight: '0px', paddingBottom: '12.5px', paddingLeft: '' }) } } };
  assert.deepEqual(insetOf(host), { top: 40, right: 0, bottom: 12.5, left: 0 });
  assert.deepEqual(insetOf({}), NO_INSET);
  assert.deepEqual(insetOf(null), NO_INSET);
});
