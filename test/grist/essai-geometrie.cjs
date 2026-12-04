// La règle « rogné » du balayage de la recette (recette-balayage.cjs, geometrie) : un contrôle coupé par un parent qui ne défile pas est un défaut ; un contrôle que le parent laisse
// atteindre en défilant (menu à défilement vertical, coupé sur les côtés) n'en est pas un. Sans Grist : une page de papier dans le navigateur (npm run essai-geometrie n'existe pas, `node test/grist/essai-geometrie.cjs`).
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { geometrie } = require('./recette-balayage.cjs');

const PAGE = `<body style="margin:0;width:700px;height:400px">
  <div id="zone-defile" style="width:200px;height:60px;overflow-x:hidden;overflow-y:auto"><button style="display:block;height:30px">Haut</button><button style="display:block;height:30px">Milieu</button><button style="display:block;height:30px">Bas atteint en défilant</button></div>
  <div id="zone-coupee" style="width:200px;height:60px;overflow:hidden"><button style="display:block;height:30px">Haut</button><button style="display:block;height:30px">Milieu</button><button style="display:block;height:30px">Bas coupé</button></div>
  <div id="zone-cote" style="width:100px;height:60px;overflow-x:hidden;overflow-y:auto"><button style="display:block;width:300px;height:30px">Large coupé sur le côté</button></div>
  <div id="corps-coupe" style="width:200px;height:60px;overflow:hidden"><div style="height:60px;overflow-y:auto"><button style="display:block;height:30px">Haut</button><button style="display:block;height:30px">Milieu</button><button style="display:block;height:30px">Bas atteint dans la colonne</button></div></div>
  <div id="corps-sorti" style="width:200px;height:60px;overflow:hidden"><div style="height:120px;overflow-y:auto"><button style="display:block;height:30px">Haut</button><button style="display:block;height:30px">Milieu</button><button style="display:block;height:30px">Bas hors du corps</button></div></div>
</body>`;

(async () => {
  const navigateur = await chromium.launch();
  const page = await navigateur.newPage({ viewport: { width: 700, height: 400 } });
  await page.setContent(PAGE);
  const cadre = { evaluate: (fn, arg) => page.evaluate(fn, arg) };
  const rogne = async portee => (await geometrie(cadre, { portee })).filter(([regle]) => regle === 'rogné').map(([, detail]) => detail);
  const resultats = [];
  const essai = async (nom, fn) => { try { await fn(); resultats.push(true); process.stdout.write(`ok   ${nom}\n`); } catch (e) { resultats.push(false); process.stdout.write(`FAIL ${nom}\n     ${String(e.message).split('\n').slice(0, 6).join(' | ')}\n`); } };

  await essai('un menu qui défile en hauteur n\'est pas rogné : son dernier contrôle s\'atteint en défilant', async () => assert.deepEqual(await rogne('#zone-defile'), []));
  await essai('un parent qui coupe sans défiler rogne ses contrôles du bas', async () => { const [detail] = await rogne('#zone-coupee'); assert.match(detail, /Bas coupé/); });
  await essai('un parent coupé sur le côté rogne un contrôle plus large que lui, même s\'il défile en hauteur', async () => { const [detail] = await rogne('#zone-cote'); assert.match(detail, /Large coupé/); });
  await essai('une colonne qui défile dans un corps coupé n\'est pas rognée : son dernier contrôle s\'atteint en défilant (la fenêtre « Colonnes et attributs »)', async () => assert.deepEqual(await rogne('#corps-coupe'), []));
  await essai('une colonne plus haute que le corps qui la coupe rogne ses contrôles du bas : le défilement de la colonne ne les ramène pas dans le corps', async () => { const [detail] = await rogne('#corps-sorti'); assert.match(detail, /Bas hors du corps/); });
  await navigateur.close();
  process.stdout.write(`\n${resultats.filter(Boolean).length}/${resultats.length}\n`);
  process.exit(resultats.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
