// Étude « inscription aux événements avec Form+ » (retour 5 du porteur, 04/12) : ce qu'un formulaire natif de Grist, celui que Form+ complète et publie, montre de la table
// des événements selon la façon dont la table de réception (les inscriptions) désigne l'événement. Dans un VRAI Grist 1.7.19 : lancer Grist (`sh test/grist/lancer-grist.sh`),
// puis `node test/grist/essai-inscription-form.cjs`. Rien de Calendrier+ ne tourne ici : c'est la mesure qui fonde la demande `docs/demandes-gfs/inscription-form-plus.md`.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { demarrer, api, GRIST } = require('./labo.cjs');

// La clé d'un lien public est dans la base d'accueil de Grist, pas dans le document : le labo la lit dans le conteneur (`grist-labo`, lancer-grist.sh), comme la personne la copie dans Grist.
function cleDuLien(docId, linkId) {
  const script = `const s=require('/grist/node_modules/@gristlabs/sqlite3');const db=new s.Database('/persist/home.sqlite3');db.get('select key from shares where doc_id=? and link_id=?',[process.argv[1],process.argv[2]],(e,r)=>{process.stdout.write(r?r.key:'');db.close();});`;
  return execFileSync('docker', ['exec', 'grist-labo', 'node', '-e', script, docId, linkId], { encoding: 'utf8' }).trim();
}
const anonyme = async (chemin, options) => { const r = await fetch(`${GRIST}/api/s/${chemin}`, options); const t = await r.text(); try { return { statut: r.status, corps: JSON.parse(t) }; } catch (e) { return { statut: r.status, corps: t }; } };

(async () => {
  const labo = await demarrer({});
  const a = api(labo.page);
  const wid = (await a.appeler('/orgs/docs/workspaces')).corps[0].id;
  const doc = (await a.post(`/workspaces/${wid}/docs`, { name: `Inscriptions ${Date.now()}` })).corps;
  // Deux agendas dans la même table d'événements, comme Calendrier+ les range ; l'un des événements attend la modération.
  await a.actions(doc, [
    ['AddTable', 'Calendrier_Events', [{ id: 'Title', type: 'Text' }, { id: 'Agenda', type: 'Text' }, { id: 'Status', type: 'Text' }]],
    ['BulkAddRecord', 'Calendrier_Events', [null, null, null], {
      Title: ['Pitcher son projet', 'Réunion RH confidentielle', 'Atelier à valider'], Agenda: ['PUI', 'Service RH', 'PUI'], Status: ['Publié', 'Publié', 'À modérer'],
    }],
    ['AddTable', 'Inscriptions', [
      { id: 'Nom', type: 'Text' }, { id: 'Email', type: 'Text' },
      { id: 'Evenement', type: 'Ref:Calendrier_Events' }, { id: 'Numero', type: 'Numeric' },
    ]],
  ]);
  const cols = (await a.appeler(`/docs/${doc}/tables/_grist_Tables_column/records`)).corps.records;
  const col = (table, id) => cols.find(c => c.fields.colId === id && c.fields.parentId === table);
  const tables = (await a.appeler(`/docs/${doc}/tables/_grist_Tables/records`)).corps.records;
  const tref = id => tables.find(x => x.fields.tableId === id).id;
  const titre = col(tref('Calendrier_Events'), 'Title').id;
  await a.actions(doc, [['UpdateRecord', '_grist_Tables_column', col(tref('Inscriptions'), 'Evenement').id, { visibleCol: titre }]]);
  await a.actions(doc, [['SetDisplayFormula', 'Inscriptions', null, col(tref('Inscriptions'), 'Evenement').id, '$Evenement.Title']]);
  const [v] = await a.actions(doc, [['CreateViewSection', tref('Inscriptions'), 0, 'form', null, null]]);
  const champs = (await a.appeler(`/docs/${doc}/tables/_grist_Views_section_field/records`)).corps.records.filter(f => f.fields.parentId === v.sectionRef);
  const champ = id => champs.find(f => f.fields.colRef === col(tref('Inscriptions'), id).id);
  // La Référence en champ caché, le numéro en champ caché qui prend sa valeur dans l'adresse du formulaire (« ?Numero=1 »).
  await a.actions(doc, [
    ['UpdateRecord', '_grist_Views_section_field', champ('Evenement').id, { widgetOptions: JSON.stringify({ formIsHidden: true }) }],
    ['UpdateRecord', '_grist_Views_section_field', champ('Numero').id, { widgetOptions: JSON.stringify({ formIsHidden: true, formAcceptFromUrl: true }) }],
  ]);
  const form = (await a.appeler(`/docs/${doc}/forms/${v.sectionRef}`)).corps;
  const par = id => Object.values(form.formFieldsById).find(f => f.colId === id);
  const lus = par('Evenement').refValues.map(([, texte]) => texte);
  process.stdout.write(`Référence cachée, titres envoyés à qui a le lien : ${JSON.stringify(lus)}\n`);
  assert.deepEqual(lus.sort(), ['Atelier à valider', 'Pitcher son projet', 'Réunion RH confidentielle'], 'une Référence, même cachée, envoie le titre de TOUS les événements, de tous les agendas');
  process.stdout.write('ok   une Référence vers les événements, même en champ caché, livre les titres de tous les agendas (modération et agendas privés compris)\n');
  const numero = par('Numero');
  assert.equal(numero.refValues ?? null, null, 'un numéro ne livre rien');
  assert.equal(numero.options.formIsHidden, true);
  assert.equal(numero.options.formAcceptFromUrl, true);
  process.stdout.write(`ok   un numéro d'événement en champ caché, rempli par l'adresse, ne livre rien ; options rendues : ${JSON.stringify(numero.options)}\n`);
  // Sans la Référence dans le formulaire (le champ retiré), la colonne reste dans la table, et le formulaire ne livre plus aucun titre.
  await a.actions(doc, [['RemoveRecord', '_grist_Views_section_field', champ('Evenement').id]]);
  const sans = (await a.appeler(`/docs/${doc}/forms/${v.sectionRef}`)).corps;
  const fuite = JSON.stringify(sans).includes('Réunion RH');
  assert.equal(fuite, false, 'sans le champ, aucun titre');
  process.stdout.write('ok   la Référence hors du formulaire (colonne gardée, champ retiré) : le formulaire ne livre aucun titre\n');
  // Le formulaire publié, comme le bouton « Publier » de Grist ou de Form+ le fait : un partage, la page qui le porte, la section marquée publiée.
  const pages = (await a.appeler(`/docs/${doc}/tables/_grist_Pages/records`)).corps.records;
  const [partage] = await a.actions(doc, [['AddRecord', '_grist_Shares', null, { linkId: 'inscriptions', options: JSON.stringify({ publish: true }) }]]);
  await a.actions(doc, [
    ['UpdateRecord', '_grist_Pages', pages.find(p => p.fields.viewRef === v.viewRef).id, { shareRef: partage }],
    ['UpdateRecord', '_grist_Views_section', v.sectionRef, { shareOptions: JSON.stringify({ publish: true, form: true }) }],
  ]);
  let cle = '';
  for (let i = 0; i < 20 && !cle; i++) { cle = cleDuLien(doc, 'inscriptions'); if (!cle) await new Promise(r => setTimeout(r, 500)); }
  assert.ok(cle, 'la clé du lien public');
  const public_ = await anonyme(`${cle}/forms/${v.sectionRef}`);
  assert.equal(public_.statut, 200, `le formulaire public se lit sans compte (${public_.statut})`);
  assert.equal(JSON.stringify(public_.corps).includes('Réunion RH'), false, 'le lien public ne livre aucun titre');
  process.stdout.write('ok   le formulaire publié se lit sans compte et ne livre aucun titre d\'événement\n');
  // Sans compte, par le lien : une inscription qui remplit le numéro (champ caché) ET la Référence (colonne hors du formulaire), comme Form+ l'enverrait d'après l'adresse.
  const envoi = await anonyme(`${cle}/tables/Inscriptions/records`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
    body: JSON.stringify({ records: [{ fields: { Nom: 'Visiteur A', Email: 'visiteur@example.test', Numero: 1, Evenement: 1 } }] }),
  });
  process.stdout.write(`envoi par le lien : ${envoi.statut} ${JSON.stringify(envoi.corps)}\n`);
  assert.equal(envoi.statut, 200, 'le lien ajoute la ligne');
  const recues = await a.table(doc, 'Inscriptions');
  assert.deepEqual(recues.map(r => [r.fields.Nom, r.fields.Numero, r.fields.Evenement]), [['Visiteur A', 1, 1]]);
  process.stdout.write('ok   par le lien, sans compte : la Référence vers l\'événement s\'écrit même hors du formulaire, et la ligne se relie à l\'événement dans Grist\n');
  // Le revers (contrats de GFS 11.9, point 3) : rien ne vérifie la valeur. Une inscription à l'événement d'un autre agenda passe aussi.
  const autre = await anonyme(`${cle}/tables/Inscriptions/records`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
    body: JSON.stringify({ records: [{ fields: { Nom: 'Visiteur B', Evenement: 2 } }] }),
  });
  assert.equal(autre.statut, 200);
  // Ce que le lien relit : aucune inscription (Grist rend une liste vide), aucun événement.
  const lire = await anonyme(`${cle}/tables/Inscriptions/records`);
  const evenements = await anonyme(`${cle}/tables/Calendrier_Events/records`);
  process.stdout.write(`relecture par le lien : inscriptions ${lire.statut} ${JSON.stringify(lire.corps)}, événements ${evenements.statut} ${JSON.stringify(evenements.corps).slice(0, 120)}\n`);
  assert.deepEqual(lire.corps.records ?? [], [], 'le lien ne relit aucune inscription');
  assert.equal(JSON.stringify(evenements.corps).includes('Réunion RH'), false, 'le lien ne lit aucun événement');
  process.stdout.write('ok   le lien écrit n\'importe quel numéro d\'événement (l\'app doit écarter ce qui ne vise pas un événement ouvert de l\'agenda) ; il ne relit ni les inscriptions ni les événements\n');
  await labo.fermer();
})().catch(e => { process.stdout.write(`FAIL ${e.message}\n`); process.exit(1); });
