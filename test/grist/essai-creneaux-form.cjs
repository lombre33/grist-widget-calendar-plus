// Étude « réservation par formulaire » (retour 6 du 03/12) : dans un VRAI Grist 1.7.19, un formulaire natif de Grist dont une question est une Référence vers une table Créneaux
// ne propose que les créneaux dont le libellé n'est pas vide. Un libellé à formule qui se vide quand le créneau est pris (réservé, ou couvert par un événement de l'agenda) suffit
// donc à ne montrer que les créneaux libres, sans serveur. Lancer Grist (`sh test/grist/lancer-grist.sh`), puis `node test/grist/essai-creneaux-form.cjs`.
const assert = require('node:assert/strict');
const { demarrer, api } = require('./labo.cjs');

(async () => {
  const labo = await demarrer({});
  const a = api(labo.page);
  const wid = (await a.appeler('/orgs/docs/workspaces')).corps[0].id;
  const doc = (await a.post(`/workspaces/${wid}/docs`, { name: `Creneaux ${Date.now()}` })).corps;
  const t = Date.UTC(2026, 11, 7, 9) / 1000;
  await a.actions(doc, [
    ['AddTable', 'Agenda', [{ id: 'Titre', type: 'Text' }, { id: 'Debut', type: 'DateTime:Europe/Paris' }, { id: 'Fin', type: 'DateTime:Europe/Paris' }]],
    ['AddTable', 'Creneaux', [{ id: 'Debut', type: 'DateTime:Europe/Paris' }, { id: 'Fin', type: 'DateTime:Europe/Paris' }]],
    ['AddTable', 'Reservations', [{ id: 'Nom', type: 'Text' }, { id: 'Email', type: 'Text' }, { id: 'Creneau', type: 'Ref:Creneaux' }]],
  ]);
  // Un créneau est pris quand une réservation le vise, ou quand un événement de l'agenda le chevauche (nos disponibilités réelles).
  await a.actions(doc, [
    ['AddColumn', 'Creneaux', 'Pris', { type: 'Bool', isFormula: true, formula: 'bool(Reservations.lookupOne(Creneau=$id)) or any(e.Debut < $Fin and e.Fin > $Debut for e in Agenda.all)' }],
    ['AddColumn', 'Creneaux', 'Libelle', { type: 'Text', isFormula: true, formula: '"" if $Pris else $Debut.strftime("%d/%m %H:%M")' }],
    ['BulkAddRecord', 'Creneaux', [null, null, null], { Debut: [t, t + 3600, t + 7200], Fin: [t + 3600, t + 7200, t + 10800] }],
    ['AddRecord', 'Agenda', null, { Titre: 'Réunion', Debut: t + 3600, Fin: t + 5400 }],
    ['AddRecord', 'Reservations', null, { Nom: 'Déjà', Creneau: 3 }],
  ]);
  const cols = (await a.appeler(`/docs/${doc}/tables/_grist_Tables_column/records`)).corps.records;
  const libelle = cols.find(c => c.fields.colId === 'Libelle').id;
  const creneau = cols.find(c => c.fields.colId === 'Creneau');
  await a.actions(doc, [['UpdateRecord', '_grist_Tables_column', creneau.id, { visibleCol: libelle }]]);
  const tables = (await a.appeler(`/docs/${doc}/tables/_grist_Tables/records`)).corps.records;
  const resa = tables.find(x => x.fields.tableId === 'Reservations').id;
  const [v] = await a.actions(doc, [['CreateViewSection', resa, 0, 'form', null, null]]);
  const form = (await a.appeler(`/docs/${doc}/forms/${v.sectionRef}`)).corps;
  const champ = Object.values(form.formFieldsById).find(f => f.colId === 'Creneau');
  const proposes = champ.refValues.map(([id, texte]) => [id, texte]);
  process.stdout.write(`créneaux proposés : ${JSON.stringify(proposes)}\n`);
  assert.deepEqual(proposes.map(([id]) => id), [1], 'seul le créneau 1 est libre (2 chevauche la réunion, 3 est réservé)');
  // Une réservation par le formulaire prend le créneau : il disparaît du formulaire suivant.
  await a.actions(doc, [['AddRecord', 'Reservations', null, { Nom: 'Ada', Creneau: 1 }]]);
  const apres = (await a.appeler(`/docs/${doc}/forms/${v.sectionRef}`)).corps;
  assert.deepEqual(Object.values(apres.formFieldsById).find(f => f.colId === 'Creneau').refValues, []);
  process.stdout.write('ok   un formulaire natif de Grist ne propose que les créneaux libres (libellé vide = caché), et une réservation retire le sien\n');
  await labo.fermer();
})().catch(e => { process.stdout.write(`FAIL ${e.message}\n`); process.exit(1); });
