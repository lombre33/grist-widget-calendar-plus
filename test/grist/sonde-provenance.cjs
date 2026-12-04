// Sonde : ce que fait Grist 1.7.19 des colonnes « Créé par » et « Mis à la corbeille par » posées en formules déclenchées sur `user` (demande du porteur du 04/12, choix « Oui,
// partout » ; app/provenance/provenance.js). Mesure, pas un essai : elle affiche ce que Grist rend. Grist du labo lancé (lancer-grist.sh), puis `node test/grist/sonde-provenance.cjs`.
// Mesuré le 04/12/2026 :
// 1. « Créé par » (recalcWhen 0, sans dépendance) ajoutée dans le même lot qu'une ligne : la ligne neuve porte « You <labo@example.test> », les lignes d'avant restent vides.
// 2. Une valeur donnée par l'app à l'ajout l'emporte ; 3. une modification de la ligne ne change pas « Créé par ».
// 4. Une dépendance (`recalcDeps`) passée à AddColumn en liste simple [n] : prise (rendue ['L', n]) ; elle demande le numéro de la colonne de la date, qui n'existe pas quand les
//    deux naissent dans le même lot. Sous la forme ['L', n] : refusée (« 'AltText' object is not iterable »), et le moteur du document reste faussé (un ajout de ligne échoue ensuite).
// 5. « Mis à la corbeille par » (recalcWhen 2, `(value or (QUI)) if $DeletedAt else ""`) : remplie à la corbeille, gardée quand la ligne change à la corbeille, vidée à la
//    restauration, laissée vide sur une ligne neuve ; une valeur donnée par l'app l'emporte.
// 6. « Créé par » posée dans un AddTable : chaque ligne neuve (seule ou en lot) porte la personne ; une ligne remise avec son numéro aussi.
const { demarrer, creerDocument } = require('./labo.cjs');

const WHO = '(u"%s <%s>" % (user.Name, user.Email)) if user.Name and user.Name != user.Email else user.Email';
(async () => {
  const labo = await demarrer();
  try {
    const doc = await creerDocument(labo, { tables: [{ id: 'Ev', colonnes: [{ id: 'Titre', type: 'Text' }, { id: 'Lieu', type: 'Text' }, { id: 'DeletedAt', type: 'DateTime:UTC' }],
      lignes: { Titre: ['Ancien', 'Autre'], Lieu: ['', ''], DeletedAt: [null, null] } }] });
    const a = doc.api;
    const lignes = async (t = 'Ev') => (await a.table(doc.id, t)).map(r => ({ id: r.id, ...r.fields }));
    const ligne = async id => (await lignes()).find(r => r.id === id);
    const ref = async colId => (await a.table(doc.id, '_grist_Tables_column')).find(r => r.fields.colId === colId);
    const essai = async (nom, fn) => { try { console.log(nom, JSON.stringify(await fn())); } catch (e) { console.log(nom, 'REFUSÉ', String(e.message).slice(0, 200)); } };

    await essai('1. colonne et ligne dans le même lot', async () => {
      await a.actions(doc.id, [['AddColumn', 'Ev', 'CreatedBy', { type: 'Text', isFormula: false, formula: WHO, recalcWhen: 0 }], ['AddRecord', 'Ev', null, { Titre: 'Neuf' }]]);
      return (await lignes()).map(r => [r.Titre, r.CreatedBy]);
    });
    await essai('2. valeur donnée par l\'app', async () => {
      await a.actions(doc.id, [['AddRecord', 'Ev', null, { Titre: 'Donné', CreatedBy: 'Quelqu\'un <q@exemple.fr>' }]]);
      return (await lignes()).at(-1).CreatedBy;
    });
    await essai('3. une modification ne change pas « Créé par »', async () => { await a.actions(doc.id, [['UpdateRecord', 'Ev', 3, { Lieu: 'Salle 1' }]]); return (await ligne(3)).CreatedBy; });
    const deleted = await ref('DeletedAt');
    await essai('4b. dépendance [n] dans AddColumn', async () => {
      await a.actions(doc.id, [['AddColumn', 'Ev', 'Dep2', { type: 'Text', isFormula: false, formula: 'user.Email', recalcWhen: 0, recalcDeps: [deleted.id] }]]);
      return (await ref('Dep2')).fields.recalcDeps;
    });
    await essai('5. « Mis à la corbeille par » ajoutée', async () => {
      await a.actions(doc.id, [['AddColumn', 'Ev', 'DeletedBy', { type: 'Text', isFormula: false, formula: `(value or (${WHO})) if $DeletedAt else ""`, recalcWhen: 2 }]]);
      return (await lignes()).map(r => r.DeletedBy);
    });
    await essai('5a. corbeille', async () => { await a.actions(doc.id, [['UpdateRecord', 'Ev', 1, { DeletedAt: 1796288400 }]]); return (await ligne(1)).DeletedBy; });
    await essai('5b. modifiée à la corbeille', async () => { await a.actions(doc.id, [['UpdateRecord', 'Ev', 1, { Lieu: 'Ailleurs' }]]); return (await ligne(1)).DeletedBy; });
    await essai('5c. restaurée', async () => { await a.actions(doc.id, [['UpdateRecord', 'Ev', 1, { DeletedAt: null }]]); return (await ligne(1)).DeletedBy; });
    await essai('5d. valeur donnée par l\'app', async () => { await a.actions(doc.id, [['UpdateRecord', 'Ev', 2, { DeletedAt: 1796288400, DeletedBy: 'App' }]]); return (await ligne(2)).DeletedBy; });
    await essai('5e. ligne neuve', async () => { await a.actions(doc.id, [['AddRecord', 'Ev', null, { Titre: 'Encore' }]]); return (await lignes()).at(-1).DeletedBy; });
    await essai('6. AddTable avec « Créé par »', async () => {
      await a.actions(doc.id, [['AddTable', 'T3', [{ id: 'Titre', type: 'Text', isFormula: false }, { id: 'CreatedBy', type: 'Text', isFormula: false, formula: WHO, recalcWhen: 0 }]],
        ['AddRecord', 'T3', null, { Titre: 'a' }]]);
      await a.actions(doc.id, [['BulkAddRecord', 'T3', [null, null], { Titre: ['b', 'c'] }]]);
      await a.actions(doc.id, [['RemoveRecord', 'T3', 1]]);
      await a.actions(doc.id, [['AddRecord', 'T3', 1, { Titre: 'a' }]]);
      return (await lignes('T3')).map(r => [r.id, r.CreatedBy]);
    });
    // En dernier : ce refus laisse le moteur du document dans un état faux (il croit la colonne là : un ajout de ligne échoue ensuite, « no such column »), mesuré le 04/12.
    // Calendar+ n'envoie jamais de dépendance.
    await essai('4a. dépendance [\'L\', n] dans AddColumn', async () => a.actions(doc.id, [['AddColumn', 'Ev', 'Dep1', { type: 'Text', isFormula: false, formula: 'user.Email', recalcWhen: 0, recalcDeps: ['L', deleted.id] }]]));
    await essai('4c. une ligne ajoutée ensuite', async () => a.actions(doc.id, [['AddRecord', 'Ev', null, { Titre: 'Après' }]]));
    const profil = await labo.page.evaluate(async () => (await (await fetch('/o/docs/api/profile/user')).json()));
    console.log('la personne du labo', JSON.stringify({ name: profil.name, email: profil.email }));
  } finally { await labo.fermer(); }
})().catch(e => { console.error(e); process.exit(1); });
