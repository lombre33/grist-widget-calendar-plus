// Sonde (04/12) : ce que Grist 1.7.19 fait des valeurs quand une action ModifyColumn change le type d'une colonne (Texte, Choix, Choix multiple), et à l'aller-retour.
// Lancer Grist (`sh test/grist/lancer-grist.sh`), puis `node test/grist/sonde-types.cjs`.
const { demarrer, creerDocument } = require('./labo.cjs');
(async () => {
  const labo = await demarrer();
  try {
    const doc = await creerDocument(labo, { nom: 'Sonde types', tables: [{ id: 'T', colonnes: [{ id: 'A', type: 'Text' }, { id: 'B', type: 'ChoiceList', widgetOptions: { choices: ['x', 'y'] } }],
      lignes: { A: ['Rouge', '', null, 'Bleu, Vert'], B: [['L', 'x'], ['L', 'x', 'y'], null, ['L']] } }] });
    const a = doc.api;
    const lire = async () => (await a.table(doc.id, 'T')).map(r => [r.fields.A, r.fields.B]);
    const pas = async (nom, actions) => { await a.actions(doc.id, actions); console.log(nom, JSON.stringify(await lire()), JSON.stringify((await a.colonnes(doc.id, 'T')).map(c => [c.id, c.fields.type]))); };
    console.log('départ', JSON.stringify(await lire()));
    await pas('A Texte→Choix', [['ModifyColumn', 'T', 'A', { type: 'Choice', widgetOptions: JSON.stringify({ choices: ['Rouge', 'Bleu, Vert'] }) }]]);
    await pas('A Choix→Choix multiple', [['ModifyColumn', 'T', 'A', { type: 'ChoiceList' }]]);
    await pas('A Choix multiple→Choix', [['ModifyColumn', 'T', 'A', { type: 'Choice' }]]);
    await pas('A Choix→Texte', [['ModifyColumn', 'T', 'A', { type: 'Text' }]]);
    await pas('B Choix multiple→Choix', [['ModifyColumn', 'T', 'B', { type: 'Choice' }]]);
    await pas('B Choix→Choix multiple', [['ModifyColumn', 'T', 'B', { type: 'ChoiceList' }]]);
    // Le plan de Calendrier+ (app/setup/attribute-kinds.js) : la colonne, puis chaque valeur réécrite ; et son Annuler.
    const { kindPlan } = await import('../../app/setup/attribute-kinds.js');
    const doc2 = await creerDocument(labo, { nom: 'Sonde plan', tables: [{ id: 'T', colonnes: [{ id: 'A', type: 'Text' }, { id: 'B', type: 'ChoiceList', widgetOptions: { choices: ['x', 'y'] } }],
      lignes: { A: ['Rouge', '', null, 'Bleu, Vert'], B: [['L', 'x'], ['L', 'y'], null, ['L']] } }] });
    const lignes = async () => (await a.table(doc2.id, 'T')).map(r => ({ id: r.id, ...r.fields }));
    const colonne = async id => { const c = (await a.colonnes(doc2.id, 'T')).find(x => x.id === id); return { id, type: c.fields.type, options: JSON.parse(c.fields.widgetOptions || '{}') }; };
    const etape = async (nom, plan, apres = []) => { await a.actions(doc2.id, plan); if (apres.length) await a.actions(doc2.id, apres); console.log(nom, JSON.stringify((await lignes()).map(r => [r.A, r.B])), (await colonne('A')).type, (await colonne('B')).type); };
    const p1 = kindPlan('T', await colonne('A'), 'text', 'tag', await lignes());
    await etape('plan A Texte→Choix multiple', p1.forward, p1.rewrite);
    await etape('annuler', p1.backward, p1.restore);
    const p2 = kindPlan('T', await colonne('B'), 'tag', 'one', await lignes());
    await etape('plan B Choix multiple→Choix', p2.forward, p2.rewrite);
    const p3 = kindPlan('T', await colonne('B'), 'one', 'tag', await lignes());
    await etape('plan B Choix→Choix multiple', p3.forward, p3.rewrite);
    await etape('annuler', p3.backward, p3.restore);
    await etape('annuler', p2.backward, p2.restore);
  } finally { await labo.arreter?.(); process.exit(0); }
})().catch(e => { console.error(e); process.exit(1); });
