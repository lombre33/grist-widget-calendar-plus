// La règle « rogné » du balayage de la recette (recette-balayage.cjs, geometrie) : un contrôle coupé par un parent qui ne défile pas est un défaut ; un contrôle que le parent laisse
// atteindre en défilant (menu à défilement vertical, coupé sur les côtés) n'en est pas un. Sans Grist : une page de papier dans le navigateur (npm run essai-geometrie n'existe pas, `node test/grist/essai-geometrie.cjs`).
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { geometrie, recouvert } = require('./recette-balayage.cjs');

const PAGE = `<body style="margin:0;width:700px;height:400px">
  <div id="zone-defile" style="width:200px;height:60px;overflow-x:hidden;overflow-y:auto"><button style="display:block;height:30px">Haut</button><button style="display:block;height:30px">Milieu</button><button style="display:block;height:30px">Bas atteint en défilant</button></div>
  <div id="zone-coupee" style="width:200px;height:60px;overflow:hidden"><button style="display:block;height:30px">Haut</button><button style="display:block;height:30px">Milieu</button><button style="display:block;height:30px">Bas coupé</button></div>
  <div id="zone-cote" style="width:100px;height:60px;overflow-x:hidden;overflow-y:auto"><button style="display:block;width:300px;height:30px">Large coupé sur le côté</button></div>
  <div id="corps-coupe" style="width:200px;height:60px;overflow:hidden"><div style="height:60px;overflow-y:auto"><button style="display:block;height:30px">Haut</button><button style="display:block;height:30px">Milieu</button><button style="display:block;height:30px">Bas atteint dans la colonne</button></div></div>
  <div id="corps-sorti" style="width:200px;height:60px;overflow:hidden"><div style="height:120px;overflow-y:auto"><button style="display:block;height:30px">Haut</button><button style="display:block;height:30px">Milieu</button><button style="display:block;height:30px">Bas hors du corps</button></div></div>
  <div id="liste" style="position:absolute;left:300px;top:0;width:200px;height:40px;overflow-y:auto"><p style="margin:0;height:30px">Carte visible</p><p style="margin:0;height:30px">Carte à demi sous le pli</p><p style="margin:0;height:30px">Carte tout en bas</p></div>
  <p id="vue" style="position:absolute;left:300px;top:100px;margin:0">Texte vu</p>
  <div id="coupe-fixe" style="position:absolute;left:0;top:200px;width:50px;height:20px;overflow:hidden"><span style="position:fixed;left:600px;top:350px">Fixe dans un parent qui coupe</span></div>
  <svg id="icone" style="position:absolute;left:600px;top:300px" width="20" height="20"><circle cx="10" cy="10" r="8"/></svg>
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
  // La zone de la barre de GFS : de 300 à 500 de large, de 45 à 130 de haut. La liste (de 0 à 40, elle défile) a une carte qui dépasse son pli de 8 points, dans la zone sans que la liste la montre, et une autre
  // entièrement cachée ; « Texte vu » est dans la zone et se voit.
  const sous = async zone => recouvert(cadre, zone);
  await essai('la barre ne recouvre que ce qui se voit : une carte sous le pli d\'une liste qui défile n\'est pas recouverte', async () => { const trouves = await sous({ x: 300, y: 45, largeur: 200, hauteur: 85 }); assert.ok(trouves.some(t => /Texte vu/.test(t)), trouves.join(' | ')); assert.ok(!trouves.some(t => /sous le pli|tout en bas/.test(t)), trouves.join(' | ')); });
  await essai('la barre recouvre un élément fixe, même placé dans un parent qui coupe, et une icône', async () => { const trouves = await sous({ x: 580, y: 290, largeur: 120, hauteur: 90 }); assert.ok(trouves.some(t => /Fixe dans un parent/.test(t)), trouves.join(' | ')); assert.ok(trouves.some(t => /^svg#icone/.test(t)), trouves.join(' | ')); });
  await navigateur.close();
  process.stdout.write(`\n${resultats.filter(Boolean).length}/${resultats.length}\n`);
  process.exit(resultats.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
