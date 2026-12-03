// Sonde : ce que fait Grist 1.7.19 d'une Liste de choix (ChoiceList) sans choix qui garde des adresses, avec une formule déclenchée sur sa propre colonne qui remplace « @moi »
// par l'adresse de qui écrit. Mesure, pas un essai.
const { demarrer, creerDocument, ouvrir, GRIST } = require('./labo.cjs');
(async () => {
  const labo = await demarrer();
  try {
    const doc = await creerDocument(labo, { tables: [{ id: 'Ev', colonnes: [{ id: 'Titre', type: 'Text' }, { id: 'Debut', type: 'DateTime:Europe/Paris' }], lignes: { Titre: ['A', 'B'], Debut: [1796288400, 1796292000] } }] });
    const a = doc.api;
    const add = await a.actions(doc.id, [
      ['AddColumn', 'Ev', 'Participation_Present', { type: 'ChoiceList', label: 'Participation · Présent·e', isFormula: false, widgetOptions: JSON.stringify({ choices: [], calAction: { name: 'Participation', value: 'Présent·e' } }) }],
      ['AddColumn', 'Ev', 'Participation_Absent', { type: 'ChoiceList', label: 'Participation · Absent·e', isFormula: false, widgetOptions: JSON.stringify({ choices: [] }) }],
    ]);
    console.log('add', JSON.stringify(add));
    const formula = '[user.Email if v == "@moi" else v for v in (value or [])] or None';
    for (const v of [
      ['ModifyColumn', 'Ev', add[0].colId, { formula, recalcWhen: 0 }],
      ['ModifyColumn', 'Ev', add[0].colId, { recalcDeps: ['L', add[0].colRef] }],
      ['UpdateRecord', '_grist_Tables_column', add[1].colRef, { formula, recalcWhen: 0, recalcDeps: ['L', add[1].colRef] }],
    ]) console.log('essai', JSON.stringify(v).slice(0, 80), JSON.stringify(await a.actions(doc.id, [v]).catch(e => String(e))));
    await a.actions(doc.id, [['UpdateRecord', 'Ev', 1, { Participation_Absent: ['L', 'x@y.fr', '@moi'] }]]);
    console.log('après @moi', JSON.stringify((await a.table(doc.id, 'Ev')).map(r => r.fields)));
    await a.actions(doc.id, [['UpdateRecord', 'Ev', 1, { Participation_Present: ['L', 'x@y.fr'], Participation_Absent: ['L', 'z@y.fr'] }]]);
    await a.actions(doc.id, [['AddRecord', 'Ev', null, { Titre: 'C' }]]);
    console.log('après écriture directe et ligne neuve', JSON.stringify((await a.table(doc.id, 'Ev')).map(r => r.fields)));
    const cols = await a.colonnes(doc.id, 'Ev');
    console.log('colonnes', JSON.stringify(cols.map(c => [c.id, c.fields.type, c.fields.widgetOptions, c.fields.recalcWhen, c.fields.recalcDeps])));
    // L'aspect dans la grille de Grist : une page grille de Ev.
    await labo.page.goto(`${GRIST}/o/docs/${doc.id}/x/p/1`);
    await labo.page.waitForTimeout(3000);
    await labo.page.screenshot({ path: 'test/grist/captures/sonde-reponses-grille.png' });
    const html = await labo.page.locator('.field_clip').allInnerTexts().catch(() => []);
    console.log('cellules', JSON.stringify(html.slice(0, 20)));
  } finally { await labo.fermer(); }
})().catch(e => { console.error(e); process.exit(1); });
