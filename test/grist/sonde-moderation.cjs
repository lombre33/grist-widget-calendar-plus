// Sonde : « Modéré par », l'historique des décisions du circuit de validation (choix d'Antoine du 04/12, 11 h 42 : un groupe par établissement ; proposition « Calendar+ : circuit
// de validation » : « qui a validé chaque étape se garde comme « Créé par » »). Une seule colonne : une ligne par décision, « <statut> · <personne> », posée par une formule
// déclenchée sur toute modification de la ligne (recalcWhen 2), comme « Mis à la corbeille par ». Mesure, pas un essai : elle affiche ce que Grist 1.7.19 rend.
// Grist du labo lancé, puis `node test/grist/sonde-moderation.cjs` (CAL_GRIST pour un autre Grist que celui du port 8484).
const { demarrer, creerDocument } = require('./labo.cjs');

(async () => {
  const labo = await demarrer();
  try {
    const doc = await creerDocument(labo, { tables: [{ id: 'Ev', colonnes: [{ id: 'Titre', type: 'Text' }, { id: 'Lieu', type: 'Text' },
      { id: 'Status', type: 'Choice', widgetOptions: { choices: ['Proposé', 'Validé par l\'établissement', 'Publié', 'Refusé'] } }],
    lignes: { Titre: ['Ancien', 'Deux'], Lieu: ['', ''], Status: ['Publié', 'Proposé'] } }] });
    const a = doc.api;
    const lignes = async () => (await a.table(doc.id, 'Ev')).map(r => ({ id: r.id, ...r.fields }));
    const log = async id => (await lignes()).find(r => r.id === id)?.ReviewedBy;
    const essai = async (nom, fn) => { try { console.log(nom, JSON.stringify(await fn())); } catch (e) { console.log(nom, 'REFUSÉ', String(e.message).slice(0, 300)); } };
    const { reviewFormula } = await import('../../app/moderation/review.js');
    const formula = reviewFormula('Status', 'Proposé');
    console.log('formule', JSON.stringify(formula));
    await essai('1. colonne et décision dans le même lot (2 validé)', async () => {
      await a.actions(doc.id, [['AddColumn', 'Ev', 'ReviewedBy', { type: 'Text', isFormula: false, formula, recalcWhen: 2 }], ['UpdateRecord', 'Ev', 2, { Status: 'Validé par l\'établissement' }]]);
      return (await lignes()).map(r => [r.Status, r.ReviewedBy]);
    });
    await essai('2. une modification ne change rien', async () => { await a.actions(doc.id, [['UpdateRecord', 'Ev', 2, { Lieu: 'Salle' }]]); return log(2); });
    await essai('3. publié', async () => { await a.actions(doc.id, [['UpdateRecord', 'Ev', 2, { Status: 'Publié' }]]); return log(2); });
    await essai('4. annuler la publication (retour à validé)', async () => { await a.actions(doc.id, [['UpdateRecord', 'Ev', 2, { Status: 'Validé par l\'établissement' }]]); return log(2); });
    await essai('5. refusé à l\'étape 2', async () => { await a.actions(doc.id, [['UpdateRecord', 'Ev', 2, { Status: 'Refusé' }]]); return log(2); });
    await essai('6. annuler tout (retour à proposé)', async () => { await a.actions(doc.id, [['UpdateRecord', 'Ev', 2, { Status: 'Proposé' }]]); return log(2); });
    await essai('7. ligne neuve proposée', async () => { await a.actions(doc.id, [['AddRecord', 'Ev', null, { Titre: 'Neuf', Status: 'Proposé' }]]); return (await lignes()).at(-1).ReviewedBy; });
    await essai('8. ligne d\'avant, publiée, modifiée', async () => { await a.actions(doc.id, [['UpdateRecord', 'Ev', 1, { Lieu: 'Ailleurs' }]]); return log(1); });
    await essai('9. valeur donnée par l\'app (dans GFS)', async () => { await a.actions(doc.id, [['UpdateRecord', 'Ev', 3, { Status: 'Refusé', ReviewedBy: 'Refusé · App <app@exemple.fr>' }]]); return log(3); });
    await essai('10. ligne neuve sans statut', async () => { await a.actions(doc.id, [['AddRecord', 'Ev', null, { Titre: 'Rien' }]]); return (await lignes()).at(-1).ReviewedBy; });
  } finally { await labo.fermer(); }
})().catch(e => { console.error(e); process.exit(1); });
