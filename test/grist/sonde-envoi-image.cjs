// Sonde : une image envoyée par l'API des pièces jointes depuis l'origine du widget, avec le jeton de getAccessToken (CORS, statut). Mesure, pas un essai.
process.env.CAL_CSP_GRIST = '1';
const { demarrer, creerDocument, ouvrir } = require('./labo.cjs');
(async () => {
  const labo = await demarrer({ largeur: 1100, hauteur: 700 });
  try {
    const doc = await creerDocument(labo, { tables: [{ id: 'Evenements', colonnes: [{ id: 'Titre', type: 'Text' }, { id: 'Debut', type: 'DateTime:Europe/Paris' }], lignes: { Titre: ['a'], Debut: [1796385000] } }], tableWidget: 'Evenements' });
    const cadre = await ouvrir(labo, doc);
    await cadre.locator('body').waitFor();
    const r = await cadre.evaluate(async () => {
      const out = {};
      const jeton = await window.grist.docApi.getAccessToken({ readOnly: false });
      out.base = jeton.baseUrl;
      const png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='), c => c.charCodeAt(0));
      for (const [nom, init] of [['multipart', () => { const f = new FormData(); f.append('upload', new Blob([png], { type: 'image/png' }), 'a.png'); return { method: 'POST', body: f }; }],
        ['multipart+XRW', () => { const f = new FormData(); f.append('upload', new Blob([png], { type: 'image/png' }), 'a.png'); return { method: 'POST', body: f, headers: { 'X-Requested-With': 'XMLHttpRequest' } }; }],
        ['get', () => ({})]]) {
        try {
          const url = nom === 'get' ? `${jeton.baseUrl}/attachments?auth=${jeton.token}` : `${jeton.baseUrl}/attachments?auth=${jeton.token}`;
          const x = await fetch(url, init());
          out[nom] = [x.status, (await x.text()).slice(0, 200)];
        } catch (e) { out[nom] = String(e); }
      }
      return out;
    });
    process.stdout.write(JSON.stringify(r, null, 1) + '\n');
  } finally { await labo.fermer(); }
})();
