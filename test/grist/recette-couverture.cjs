// La couverture de docs/recette.md par ce que le balayage a vu : chaque bouton relevé dans un bilan (bilan-*.json de recette.cjs ou de recette-gfs.mjs) doit être nommé dans le
// document, par son identifiant (`#app-moderate`), son `data-id` (`data-id="admins"`) ou son libellé. Ce qui n'y est pas est dit : une ligne à ajouter à la recette, ou un bouton
// que la recette ignorait (retour du 04/12 : des boutons passaient sans que personne les ait listés).
// Usage : node test/grist/recette-couverture.cjs bilan-fr.json [bilan-en.json …]
const fs = require('node:fs');
const path = require('node:path');

const doc = fs.readFileSync(path.join(__dirname, '../../docs/recette.md'), 'utf8');
const sansAccents = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
// Un nom entre « » (celui d'un agenda, d'une rubrique) change d'un agenda à l'autre : il compte pour « … » des deux côtés.
const replier = t => sansAccents(t.replace(/\s+/g, ' ').replace(/«[^»]*»/g, '«»'));
const texteDoc = sansAccents(doc.replace(/\s+/g, ' '));
const texteDocReplie = replier(doc);
const connu = ({ texte, id, data }) => (id && doc.includes(id)) || (data && (doc.includes(`"${data}"`) || doc.includes(`'${data}'`) || doc.includes(data))) || (texte && (texteDoc.includes(sansAccents(texte.replace(/\.\.\.|…/g, '').trim())) || texteDocReplie.includes(replier(texte.replace(/\.\.\.|…/g, '').trim()))));

const inconnus = new Map();
let total = 0;
for (const fichier of process.argv.slice(2)) {
  const { zones } = JSON.parse(fs.readFileSync(fichier, 'utf8'));
  for (const zone of zones) for (const b of zone.noms ?? []) {
    total++;
    if (!(b.texte || b.id || b.data) || b.donnee || /^https?:\/\//.test(b.texte) || (b.data && b.texte === b.data) || connu(b)) continue;
    const cle = `${zone.zone} › ${b.texte || b.id || b.data}${b.id ? ` (#${b.id})` : ''}${b.data ? ` [${b.data}]` : ''}`;
    inconnus.set(cle, true);
  }
}
process.stdout.write(`${total} boutons relevés, ${inconnus.size} absents de docs/recette.md :\n${[...inconnus.keys()].map(k => `  - ${k}`).join('\n')}\n`);
process.exit(inconnus.size ? 1 : 0);
