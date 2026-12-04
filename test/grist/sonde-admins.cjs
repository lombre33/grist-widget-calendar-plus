// Sonde : des administrateurs d'agenda désignés par groupes, hors de GFS (choix d'Antoine du 04/12, 11 h 42 : « Oui, au clic d'un propriétaire »). Calendar+ écrirait une colonne
// `Admins` dans la table des agendas et des règles d'accès de Grist ; cette sonde mesure dans un VRAI Grist 1.7.19, à trois personnes, ce que Grist fait de ces règles et ce
// qu'un widget en voit. Mesure, pas un essai : elle affiche ce que Grist rend. Grist à deux personnes sur le port 8485 (voir essai-droits.cjs), puis
// `node test/grist/sonde-admins.cjs`.
process.env.CAL_GRIST ||= 'http://localhost:8485';
process.env.CAL_CSP_GRIST = '1';
const { chromium } = require('playwright');
const { serveur, creerDocument, ouvrir, api, GRIST } = require('./labo.cjs');

async function personne(navigateur, widget, email) {
  const contexte = await navigateur.newContext({ viewport: { width: 1100, height: 760 }, locale: 'fr-FR' });
  const plugin = await (await fetch(`${GRIST}/grist-plugin-api.js`)).text();
  await contexte.route('https://docs.getgrist.com/grist-plugin-api.js', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: plugin }));
  const page = await contexte.newPage();
  await page.goto(`${GRIST}/test/login?username=${encodeURIComponent(email)}&name=${encodeURIComponent(email.split('@')[0])}&next=${encodeURIComponent(`${GRIST}/o/docs/`)}`);
  await page.waitForFunction(async () => (await (await fetch('/o/docs/api/orgs/docs/workspaces')).json())?.[0]?.id, null, { timeout: 30000 });
  return { contexte, page, widget };
}

const essai = async (nom, fn) => { try { console.log(nom, JSON.stringify(await fn())); } catch (e) { console.log(nom, 'REFUSÉ', String(e.message || e).slice(0, 300)); } };

(async () => {
  const s = await serveur();
  const widget = `http://localhost:${s.address().port}/index.html`;
  const navigateur = await chromium.launch();
  try {
    const proprio = await personne(navigateur, widget, 'proprio@example.test');
    const membre = await personne(navigateur, widget, 'membre@example.test');
    const autre = await personne(navigateur, widget, 'autre@example.test');
    const doc = await creerDocument(proprio, { nom: 'Admins', tableWidget: 'Evenements', tables: [
      { id: 'Evenements', colonnes: [{ id: 'Titre', type: 'Text' }], lignes: { Titre: ['Atelier'] } },
      { id: 'Equipes', colonnes: [{ id: 'Email', type: 'Text' }, { id: 'Groupe', type: 'Choice', widgetOptions: { choices: ['Com', 'Etab A'] } }],
        lignes: { Email: ['membre@example.test', 'autre@example.test'], Groupe: ['Com', 'Etab A'] } },
      { id: 'Calendrier_Agendas', colonnes: [{ id: 'Name', type: 'Text' }, { id: 'Settings', type: 'Text' }],
        lignes: { Name: ['PUI', 'Libre'], Settings: ['{"view":"mois"}', '{}'] } },
    ] });
    const a = doc.api;
    const partage = await a.appeler(`/docs/${doc.id}/access`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ delta: { users: { 'membre@example.test': 'editors', 'autre@example.test': 'editors' } } }) });
    console.log('partage', partage.statut);
    const meta = async t => (await a.table(doc.id, t)).map(r => ({ id: r.id, ...r.fields }));
    console.log('ressources d\'un document neuf', JSON.stringify(await meta('_grist_ACLResources')));
    console.log('règles d\'un document neuf', JSON.stringify(await meta('_grist_ACLRules')));

    // 1. La colonne Admins (liste de choix) et l'attribut d'utilisateur « Equipe » (la table d'appariement), comme une personne les poserait dans « Règles d'accès ».
    await essai('1. colonne Admins', async () => a.actions(doc.id, [['AddColumn', 'Calendrier_Agendas', 'Admins', { type: 'ChoiceList', isFormula: false, label: 'Admins',
      widgetOptions: JSON.stringify({ choices: ['Com', 'Etab A'] }) }], ['UpdateRecord', 'Calendrier_Agendas', 1, { Admins: ['L', 'Com'] }]]));
    await essai('1b. attribut d\'utilisateur Equipe (ressource *:* + règle userAttributes)', async () => a.actions(doc.id, [
      ['AddRecord', '_grist_ACLResources', -1, { tableId: '*', colIds: '*' }],
      ['AddRecord', '_grist_ACLRules', null, { resource: -1, userAttributes: JSON.stringify({ name: 'Equipe', tableId: 'Equipes', lookupColId: 'Email', charId: 'Email' }), rulePos: 1 }]]));

    // 2. Les règles de Calendar+, envoyées depuis le widget de la propriétaire (applyUserActions) : est-ce qu'un widget « accès complet » d'une propriétaire peut les poser ?
    let cadreP = await ouvrir(proprio, doc);
    let cadreM = await ouvrir(membre, doc);
    const NON_MEMBRE = 'user.Access != OWNER and rec.Admins and user.Equipe.Groupe not in rec.Admins';
    await essai('2. règles posées par le widget de la propriétaire', async () => cadreP.evaluate(async formule => grist.docApi.applyUserActions([
      ['AddRecord', '_grist_ACLResources', -2, { tableId: 'Calendrier_Agendas', colIds: 'Admins' }],
      ['AddRecord', '_grist_ACLResources', -3, { tableId: 'Calendrier_Agendas', colIds: 'Settings' }],
      ['AddRecord', '_grist_ACLRules', null, { resource: -2, aclFormula: 'user.Access != OWNER', permissionsText: '-U', rulePos: 2, memo: 'Calendar+' }],
      ['AddRecord', '_grist_ACLRules', null, { resource: -2, aclFormula: formule, permissionsText: '-R', rulePos: 3, memo: 'Calendar+' }],
      ['AddRecord', '_grist_ACLRules', null, { resource: -3, aclFormula: formule, permissionsText: '-U', rulePos: 4, memo: 'Calendar+' }],
    ]).then(r => r.retValues), NON_MEMBRE));
    await proprio.page.waitForTimeout(3000);
    console.log('2b. après les règles, cadres détachés : propriétaire', cadreP.isDetached(), ', membre (ouvert avant)', cadreM.isDetached());
    console.log('règles après', JSON.stringify((await meta('_grist_ACLRules')).map(r => ({ id: r.id, resource: r.resource, aclFormula: r.aclFormula, parsed: r.aclFormulaParsed, permissionsText: r.permissionsText, rulePos: r.rulePos, userAttributes: r.userAttributes }))));

    // 3. Ce que chaque widget lit de la table des agendas (fetchTable), et des règles.
    cadreP = await ouvrir(proprio, doc);
    cadreM = await ouvrir(membre, doc);
    let cadreA = await ouvrir(autre, doc);
    const lire = cadre => cadre.evaluate(async () => { const t = await grist.docApi.fetchTable('Calendrier_Agendas'); return { Name: t.Name, Admins: t.Admins, Settings: t.Settings }; });
    await essai('3a. propriétaire lit', () => lire(cadreP));
    await essai('3b. membre du groupe Com lit', () => lire(cadreM));
    await essai('3c. autre (Etab A) lit', () => lire(cadreA));
    const regles = cadre => cadre.evaluate(async () => { const t = await grist.docApi.fetchTable('_grist_ACLRules'); return { userAttributes: t.userAttributes, aclFormula: t.aclFormula }; });
    await essai('3d. propriétaire lit _grist_ACLRules', () => regles(cadreP));
    await essai('3e. autre lit _grist_ACLRules', () => regles(cadreA));
    await essai('3f. propriétaire lit _grist_ACLResources', () => cadreP.evaluate(async () => grist.docApi.fetchTable('_grist_ACLResources')));

    // 4. Les écritures.
    const ecrire = (cadre, actions) => cadre.evaluate(async x => grist.docApi.applyUserActions(x).then(r => r.retValues), actions);
    await essai('4a. autre change Settings de PUI', () => ecrire(cadreA, [['UpdateRecord', 'Calendrier_Agendas', 1, { Settings: '{"view":"semaine"}' }]]));
    await essai('4b. membre change Settings de PUI', () => ecrire(cadreM, [['UpdateRecord', 'Calendrier_Agendas', 1, { Settings: '{"view":"semaine"}' }]]));
    await essai('4c. membre change Admins de PUI', () => ecrire(cadreM, [['UpdateRecord', 'Calendrier_Agendas', 1, { Admins: ['L', 'Com', 'Etab A'] }]]));
    await essai('4d. autre change Settings de Libre (sans Admins)', () => ecrire(cadreA, [['UpdateRecord', 'Calendrier_Agendas', 2, { Settings: '{"view":"liste"}' }]]));
    await essai('4e. autre crée un agenda avec Settings', () => ecrire(cadreA, [['AddRecord', 'Calendrier_Agendas', null, { Name: 'Neuf', Settings: '{"view":"mois"}' }]]));
    await essai('4f. autre crée un agenda avec Admins', () => ecrire(cadreA, [['AddRecord', 'Calendrier_Agendas', null, { Name: 'Pirate', Admins: ['L', 'Etab A'] }]]));
    await essai('4g. autre ajoute un événement', () => ecrire(cadreA, [['AddRecord', 'Evenements', null, { Titre: 'Libre' }]]));
    await essai('4h. autre change le nom de PUI', () => ecrire(cadreA, [['UpdateRecord', 'Calendrier_Agendas', 1, { Name: 'PUI 2' }]]));
    await essai('4i. propriétaire lit après', () => lire(cadreP));
    await essai('4j. propriétaire change Admins de PUI (une donnée)', () => ecrire(cadreP, [['UpdateRecord', 'Calendrier_Agendas', 1, { Admins: ['L', 'Com', 'Etab A'] }]]));
    await proprio.page.waitForTimeout(1500);
    console.log('4k. cadre de la propriétaire détaché après une donnée', cadreP.isDetached());
    await essai('4l. autre lit après (Etab A ajouté)', () => lire(cadreA));
    await essai('4m. annuler de Grist (undo) depuis le widget de la propriétaire ?', () => cadreP.evaluate(async () => typeof grist.docApi.undo));

    // 5. Annuler : la propriétaire retire ses règles et la colonne depuis le widget.
    await essai('5. annuler (retirer règles, ressources, colonne)', async () => {
      const rules = (await meta('_grist_ACLRules')).filter(r => r.memo === 'Calendar+').map(r => r.id);
      const res = (await meta('_grist_ACLResources')).filter(r => r.tableId === 'Calendrier_Agendas').map(r => r.id);
      return ecrire(cadreP, [['BulkRemoveRecord', '_grist_ACLRules', rules], ['BulkRemoveRecord', '_grist_ACLResources', res], ['RemoveColumn', 'Calendrier_Agendas', 'Admins']]);
    });
    await proprio.page.waitForTimeout(3000);
    console.log('5a. cadres détachés après le retrait : propriétaire', cadreP.isDetached(), ', autre', cadreA.isDetached());
    cadreA = await ouvrir(autre, doc);
    await essai('5b. autre lit après', () => lire(cadreA));
    await essai('5c. autre change Settings de PUI après', () => ecrire(cadreA, [['UpdateRecord', 'Calendrier_Agendas', 1, { Settings: '{"view":"semaine"}' }]]));
  } finally { await navigateur.close(); s.close(); }
})().catch(e => { console.error(e); process.exit(1); });
