// Sonde : renommer une colonne par l'API (ModifyColumn { label }) garde-t-il son identifiant ? Et RemoveColumn puis AddColumn à l'identique. Mesure, pas un essai.
const { demarrer, creerDocument } = require('./labo.cjs');
(async () => {
  const labo = await demarrer();
  try {
    const doc = await creerDocument(labo, { tables: [{ id: 'Ev', colonnes: [{ id: 'Titre', type: 'Text' }, { id: 'Niveau', type: 'ChoiceList', widgetOptions: { choices: ['A', 'B'], choiceOptions: { A: { fillColor: '#FF0000' } } } }], lignes: { Titre: ['x'] } }] });
    const a = doc.api;
    const show = async t => console.log(t, JSON.stringify((await a.colonnes(doc.id, 'Ev')).map(c => [c.id, c.fields.label, c.fields.untieColIdFromLabel, c.fields.widgetOptions])));
    await show('avant');
    console.log(JSON.stringify(await a.actions(doc.id, [['ModifyColumn', 'Ev', 'Niveau', { label: 'Degré' }]])));
    await show('label seul');
    console.log(JSON.stringify(await a.actions(doc.id, [['ModifyColumn', 'Ev', 'Degre', { label: 'Palier', untieColIdFromLabel: true }]]).catch(e => String(e))));
    await show('label + untie');
    console.log(JSON.stringify(await a.actions(doc.id, [['ModifyColumn', 'Ev', 'Niveau', { label: 'Palier', untieColIdFromLabel: true }]]).catch(e => String(e))));
    await show('label + untie sur Niveau');
  } finally { await labo.fermer(); }
})().catch(e => { console.error(e); process.exit(1); });
