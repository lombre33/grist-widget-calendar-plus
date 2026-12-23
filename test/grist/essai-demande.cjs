// La réception des demandes d'autres apps (consigne 028 de GFS, app/demande/) dans un VRAI Grist 1.7.19 : ce que Grist rend d'un lot (les numéros de ligne), comment il range les dates d'une
// colonne DateTime (le fuseau de la colonne), ses règles d'accès qui refusent un événement du lot (le lot entier est rejeté, chaque événement est alors réessayé seul), la Référence `Agenda`,
// la durée d'une demande de deux cents événements (GFS laisse 120 secondes). Le labo n'a pas GFS : le code de Calendrier+ tourne dans le cadre du widget (la vraie source, le vrai port
// de Grist, la vraie réception) et reçoit la demande tout droit ; l'inscription auprès de GFS et la demande qui passe par lui se mesurent dans le labo de GFS (test/gfs/run-calendrier-demande.mjs).
// Lancer Grist (`sh test/grist/lancer-grist.sh`), puis `node test/grist/essai-demande.cjs`.
const assert = require('node:assert/strict');
const { demarrer, creerDocument, ouvrir } = require('./labo.cjs');

const resultats = [];
async function essai(nom, fn) {
  try { await fn(); resultats.push(true); process.stdout.write(`ok   ${nom}\n`); } catch (e) { resultats.push(false); process.stdout.write(`FAIL ${nom}\n     ${String(e.message || e.stack).split('\n').slice(0, 14).join(' | ').slice(0, 900)}\n`); }
}

const vue = { id: 'Evenements', colonnes: [{ id: 'Titre', type: 'Text' }, { id: 'Debut', type: 'DateTime:Europe/Paris' }], lignes: { Titre: ['Atelier'], Debut: [Date.UTC(2026, 11, 4, 9) / 1000] } };
const paris = (jour, heure = '00:00') => Date.parse(`${jour}T${heure}:00+01:00`) / 1000; // décembre : Paris est à UTC+1

// La réception montée dans le cadre du widget, avec le vrai port de Grist ; `window.__demande` la garde d'une demande à l'autre.
async function monter(cadre, { agendas = [], zone = 'Europe/Paris' } = {}) {
  return cadre.evaluate(async ({ agendas, zone }) => {
    const { createGristPort } = await import('/app/grist/port.js');
    const { createSource } = await import('/app/grist/source.js');
    const { createDemande } = await import('/app/demande/demande-host.js');
    const { createRightsHost } = await import('/app/rights/rights-host.js');
    const { createOwnerProof } = await import('/app/rights/owner-proof.js');
    const { TEXTS } = await import('/app/texts.js');
    const t = (key, vars = {}) => String(TEXTS[key]?.fr ?? key).replace(/\{(\w+)\}/g, (_, name) => vars[name] ?? `{${name}}`);
    const source = createSource(createGristPort(window.grist), { language: () => 'fr' });
    await source.start();
    for (const name of agendas) { await source.newAgenda({ name, zone, lang: 'fr' }); await source.closeAgenda(); }
    const rights = createRightsHost({ GfsLink: {}, ownerProof: createOwnerProof({ grist: window.grist }) });
    window.__demande = { source, demande: createDemande({ source, rights, t, language: () => 'fr', zone: () => zone }) };
    return source.state.status;
  }, { agendas, zone });
}

// Une demande, comme GFS la passe à l'app : { de, action, valeurs } ; rend la réponse, ou l'erreur (son code) quand toute la demande est refusée, avec la durée en millisecondes.
const demander = (cadre, evenements) => cadre.evaluate(async list => {
  const debut = performance.now();
  try {
    const reponse = await window.__demande.demande.handle({ de: { app: 'board' }, action: 'evenement.creer', valeurs: { evenements: list } });
    return { reponse, ms: Math.round(performance.now() - debut) };
  } catch (error) {
    return { erreur: { code: error.code ?? null, message: String(error.message) }, ms: Math.round(performance.now() - debut) };
  }
}, evenements);

(async () => {
  const labo = await demarrer({ largeur: 1100, hauteur: 760 });
  const lignes = async doc => (await doc.api.table(doc.id, 'Calendrier_Events')).map(r => ({ id: r.id, ...r.fields }));
  const agendas = async doc => (await doc.api.table(doc.id, 'Calendrier_Agendas')).map(r => ({ id: r.id, ...r.fields }));
  let doc;
  let cadre;
  let equipe;
  let conges;

  await essai('un document avec deux agendas : la réception se monte, la source est prête', async () => {
    doc = await creerDocument(labo, { nom: 'Demande', tables: [vue], tableWidget: 'Evenements' });
    cadre = await ouvrir(labo, doc);
    await monter(cadre, { agendas: ['Équipe', 'Congés'] });
    const liste = await agendas(doc);
    assert.deepEqual(liste.map(a => a.Name), ['Équipe', 'Congés']);
    [equipe, conges] = liste.map(a => a.id);
  });

  await essai('un événement avec heures, lieu et note : créé dans l\'agenda nommé ; Grist range Start et End à l\'heure de la colonne (Europe/Paris), la réponse porte le numéro de la ligne', async () => {
    const { reponse } = await demander(cadre, [{ titre: 'Atelier', debut: '2026-12-28T10:00', fin: '2026-12-28T11:30', agenda: 'Équipe', lieu: 'Salle 3', note: 'Apporter les notes' }]);
    assert.equal(reponse.refuses.length, 0, JSON.stringify(reponse));
    const ligne = (await lignes(doc)).find(l => l.Title === 'Atelier');
    assert.deepEqual(reponse.crees, [{ index: 0, id: String(ligne.id), agenda: 'Équipe' }]);
    assert.equal(ligne.Agenda, equipe);
    assert.equal(ligne.Start, paris('2026-12-28', '10:00'));
    assert.equal(ligne.End, paris('2026-12-28', '11:30'));
    assert.equal(ligne.Place, 'Salle 3');
    assert.equal(ligne.Description, 'Apporter les notes');
  });

  await essai('journée entière du 28 au 31 : début le 28 à 9 h, fin le 31 à 9 h (le dernier jour compris) ; un seul jour : pas de fin ; avec heures et sans fin : une heure', async () => {
    const { reponse } = await demander(cadre, [{ titre: 'Séminaire', debut: '2026-12-28', fin: '2026-12-31', agenda: 'Équipe' }, { titre: 'Fermeture', debut: '2026-12-24', agenda: 'Équipe' }, { titre: 'Appel', debut: '2026-12-29T14:00', agenda: 'Équipe' }]);
    assert.equal(reponse.refuses.length, 0, JSON.stringify(reponse));
    const par = Object.fromEntries((await lignes(doc)).map(l => [l.Title, l]));
    assert.deepEqual([par['Séminaire'].Start, par['Séminaire'].End], [paris('2026-12-28', '09:00'), paris('2026-12-31', '09:00')]);
    assert.equal(par.Fermeture.Start, paris('2026-12-24', '09:00'));
    assert.ok(!par.Fermeture.End, `pas de fin : ${par.Fermeture.End}`);
    assert.deepEqual([par.Appel.Start, par.Appel.End], [paris('2026-12-29', '14:00'), paris('2026-12-29', '15:00')]);
  });

  await essai('sans agenda nommé : le premier agenda où l\'on peut écrire ; un agenda inconnu : GFS_INTROUVABLE avec son nom, aucun agenda créé', async () => {
    const { reponse } = await demander(cadre, [{ titre: 'Sans agenda', debut: '2026-12-30' }, { titre: 'Ailleurs', debut: '2026-12-30', agenda: 'Comité' }]);
    assert.deepEqual(reponse.crees.map(c => [c.index, c.agenda]), [[0, 'Équipe']]);
    assert.deepEqual(reponse.refuses.map(r => [r.index, r.code]), [[1, 'GFS_INTROUVABLE']]);
    assert.match(reponse.refuses[0].raison, /Comité/);
    assert.equal((await agendas(doc)).length, 2);
  });

  await essai('un lieu et une note dans une colonne qui n\'existe pas : refusés sans rien écrire (document sans colonne « Lieu »)', async () => {
    await doc.api.actions(doc.id, [['RemoveColumn', 'Calendrier_Events', 'Place']]);
    await monter(cadre);
    const { reponse } = await demander(cadre, [{ titre: 'Sans salle', debut: '2026-12-30', agenda: 'Équipe', lieu: 'Salle 3' }, { titre: 'Sans lieu', debut: '2026-12-30', agenda: 'Équipe' }]);
    assert.deepEqual(reponse.crees.map(c => c.index), [1]);
    assert.deepEqual(reponse.refuses.map(r => [r.index, r.code]), [[0, 'GFS_REFUSE']]);
    assert.ok(!(await lignes(doc)).some(l => l.Title === 'Sans salle'));
    assert.ok(!(await doc.api.colonnes(doc.id, 'Calendrier_Events')).some(c => c.id === 'Place'), 'aucune colonne recréée');
  });

  await essai('deux cents événements dans deux agendas : un lot par agenda, une réponse chacun, bien avant les 120 secondes de GFS', async () => {
    const avant = (await lignes(doc)).length;
    const liste = Array.from({ length: 200 }, (_, i) => ({ titre: `Rafale ${i}`, debut: `2027-01-${String(1 + (i % 28)).padStart(2, '0')}T${String(8 + (i % 9)).padStart(2, '0')}:00`, agenda: i % 2 ? 'Équipe' : 'Congés' }));
    const { reponse, ms } = await demander(cadre, liste);
    process.stdout.write(`     200 événements : ${ms} ms\n`);
    assert.equal(reponse.crees.length, 200, JSON.stringify(reponse.refuses.slice(0, 3)));
    assert.deepEqual(reponse.crees.map(c => c.index), liste.map((_, i) => i));
    const apres = await lignes(doc);
    assert.equal(apres.length - avant, 200);
    const ids = new Map(apres.map(l => [String(l.id), l]));
    for (const c of reponse.crees) assert.equal(ids.get(c.id)?.Title, `Rafale ${c.index}`, `la ligne ${c.id} est bien l'événement ${c.index}`);
    assert.ok(ms < 60000, 'dans les 120 secondes de GFS, avec de la marge');
    assert.ok(apres.filter(l => /^Rafale/.test(l.Title)).every(l => l.Agenda === (Number(l.Title.slice(7)) % 2 ? equipe : conges)));
  });

  await essai('une règle d\'accès de Grist refuse un événement : le lot est rejeté en bloc, chacun est réessayé seul, seul le refusé reste dehors (GFS_ACCES)', async () => {
    // Une règle qui refuse la création du titre « Interdit », puis la règle de tout document (tout est permis), que Grist ne pose qu'avec la première règle.
    await doc.api.actions(doc.id, [['AddRecord', '_grist_ACLResources', -1, { tableId: 'Calendrier_Events', colIds: '*' }], ['AddRecord', '_grist_ACLResources', -2, { tableId: '*', colIds: '*' }],
      ['AddRecord', '_grist_ACLRules', null, { resource: -1, aclFormula: 'newRec.Title == "Interdit"', permissionsText: '-C', rulePos: 1, memo: 'Essai demande' }],
      ['AddRecord', '_grist_ACLRules', null, { resource: -2, aclFormula: '', permissionsText: 'all', rulePos: 2, memo: 'Essai demande' }]]);
    // Grist recharge le document quand ses règles changent : la page et son cadre repartent.
    cadre = await ouvrir(labo, doc);
    await monter(cadre);
    const { reponse } = await demander(cadre, [{ titre: 'Bon un', debut: '2027-02-01', agenda: 'Équipe' }, { titre: 'Interdit', debut: '2027-02-01', agenda: 'Équipe' }, { titre: 'Bon deux', debut: '2027-02-02', agenda: 'Équipe' }]);
    process.stdout.write(`     réponse : ${JSON.stringify(reponse)}\n`);
    assert.deepEqual(reponse.crees.map(c => c.index), [0, 2]);
    assert.equal(reponse.refuses.length, 1);
    assert.equal(reponse.refuses[0].index, 1);
    assert.equal(reponse.refuses[0].code, 'GFS_ACCES');
    assert.ok(reponse.refuses[0].raison.length <= 300);
    const titres = (await lignes(doc)).map(l => l.Title);
    assert.ok(titres.includes('Bon un') && titres.includes('Bon deux') && !titres.includes('Interdit'));
  });

  await essai('un document sans agenda : une demande qui en nomme un est refusée sans rien créer ; sans nom, l\'agenda « Agenda » naît avec ses tables et reçoit les événements', async () => {
    const neuf = await creerDocument(labo, { nom: 'DemandeVide', tables: [vue], tableWidget: 'Evenements' });
    const cadreNeuf = await ouvrir(labo, neuf);
    await monter(cadreNeuf);
    const tablesAvant = await neuf.api.tables(neuf.id);
    const nomme = await demander(cadreNeuf, [{ titre: 'A', debut: '2026-12-28', agenda: 'Équipe' }]);
    assert.deepEqual(nomme.reponse.refuses.map(r => [r.index, r.code]), [[0, 'GFS_INTROUVABLE']]);
    assert.deepEqual(await neuf.api.tables(neuf.id), tablesAvant, 'aucune table créée');
    const libre = await demander(cadreNeuf, [{ titre: 'B', debut: '2026-12-28T10:00' }, { titre: 'C', debut: '2026-12-29' }]);
    assert.equal(libre.reponse.crees.length, 2, JSON.stringify(libre));
    assert.deepEqual((await agendas(neuf)).map(a => a.Name), ['Agenda']);
    assert.deepEqual((await lignes(neuf)).map(l => l.Title).sort(), ['B', 'C']);
    assert.ok(libre.reponse.crees.every(c => c.agenda === 'Agenda'));
  });

  await essai('aucune violation de la politique de sécurité', async () => {
    assert.deepEqual(labo.violations, []);
  });

  await labo.fermer();
  const echecs = resultats.filter(r => !r).length;
  process.stdout.write(`\n${resultats.length - echecs}/${resultats.length} essais passés\n`);
  process.exit(echecs ? 1 : 0);
})();
