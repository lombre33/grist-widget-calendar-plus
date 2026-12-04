// Seule, sans GFS, qui administre un agenda : les propriétaires du document (choix du porteur du 04/12 ; les éditeurs contribuent). Grist ne dit pas au widget qui est connecté ;
// on lui demande une chose que seul un propriétaire peut lire, la liste des webhooks du document (`GET …/webhooks`, réservée aux propriétaires dans Grist, comme la preuve de GFS,
// contrats 5.2 point 8) : 200, propriétaire ; 403, non ; tout le reste (réseau, autre réponse), on ne sait pas et rien n'est grisé.
// Le jeton est celui que Grist donne au widget en accès complet (`getAccessToken`) ; il ne sert qu'à cette lecture et n'est gardé nulle part. La demande ne part que vers un hôte
// que la politique de la page permet (`connect-src` de index.html : la DINUM et docs.getgrist.com, choix du porteur du 04/12) : ailleurs, rien ne part, le rôle reste inconnu.

// Les origines exactes que `connect-src` permet (sans 'self' ni les motifs à étoile, qui ne désignent pas un Grist ; http pour le Grist du labo, que son serveur y ajoute).
export function allowedOrigins(doc = globalThis.document) {
  const policy = doc?.querySelector?.('meta[http-equiv="Content-Security-Policy"]')?.getAttribute('content') ?? '';
  const directive = policy.split(';').map(part => part.trim().split(/\s+/)).find(([name]) => name === 'connect-src') ?? [];
  return directive.slice(1).filter(source => /^https?:\/\/[^*/]+$/.test(source));
}

const originOf = url => { try { return new URL(url).origin; } catch (error) { return null; } };

// grist : l'API des widgets ; doc : la page (sa politique) ; fetcher : fetch.
export function createOwnerProof({ grist, doc = globalThis.document, fetcher = globalThis.fetch?.bind(globalThis) }) {
  return async function ownerProof() {
    if (typeof grist?.docApi?.getAccessToken !== 'function' || typeof fetcher !== 'function') return null;
    const access = await grist.docApi.getAccessToken({ readOnly: false });
    const base = typeof access?.baseUrl === 'string' ? access.baseUrl.replace(/\/+$/, '') : '';
    if (!base || typeof access.token !== 'string' || !allowedOrigins(doc).includes(originOf(base))) return null;
    const answer = await fetcher(`${base}/webhooks?auth=${encodeURIComponent(access.token)}`, { credentials: 'omit', cache: 'no-store' });
    if (answer?.status === 200) return true;
    return answer?.status === 403 ? false : null;
  };
}
