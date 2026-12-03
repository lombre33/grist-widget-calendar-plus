// Sonde : ce que rend AddTable (la vue, la page), et ranger sa page sous une autre (_grist_Pages : pagePos, indentation). Mesure, pas un essai.
const { demarrer, creerDocument } = require('./labo.cjs');
(async () => {
  const labo = await demarrer();
  try {
    const doc = await creerDocument(labo, { tables: [{ id: 'Ev', colonnes: [{ id: 'Titre', type: 'Text' }] }, { id: 'Autre', colonnes: [{ id: 'X', type: 'Text' }] }] });
    const a = doc.api;
    const pages = async () => (await a.table(doc.id, '_grist_Pages')).map(r => [r.id, r.fields.viewRef, r.fields.indentation, r.fields.pagePos]);
    const secs = async () => (await a.table(doc.id, '_grist_Views_section')).map(r => [r.id, r.fields.parentId, r.fields.tableRef, r.fields.parentKey]);
    console.log('pages avant', JSON.stringify(await pages()), 'vue du widget', doc.vue, 'sections', JSON.stringify(doc.sections));
    const ret = await a.actions(doc.id, [['AddTable', 'Calendrier_Agendas', [{ id: 'Name', type: 'Text' }]], ['AddTable', 'Calendrier_Events', [{ id: 'Title', type: 'Text' }]]]);
    console.log('AddTable rend', JSON.stringify(ret).slice(0, 400));
    console.log('pages après', JSON.stringify(await pages()));
    console.log('sections', JSON.stringify(await secs()));
    console.log(JSON.stringify(await a.actions(doc.id, [['BulkUpdateRecord', '_grist_Pages', [5, 6], { pagePos: [2.3, 2.6], indentation: [1, 1] }]]).catch(e => String(e))));
    console.log('pages rangées', JSON.stringify(await pages()));
  } finally { await labo.fermer(); }
})().catch(e => { console.error(e); process.exit(1); });
