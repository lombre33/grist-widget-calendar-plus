// Les images des Pièces jointes de Grist, pour le logo de la fiche (emplacements de la fiche, retour d'Antoine du 04/12/2026). La politique de la page ne laisse les images venir que
// d'elle-même ou d'un `data:` (`img-src 'self' data:`, index.html ; Antoine ne veut pas l'assouplir, 04/12) : l'image est lue par l'API de Grist, vers un hôte que `connect-src`
// permet (la DINUM, docs.getgrist.com), avec le jeton en lecture seule que Grist donne au widget, puis montrée en `data:`. Gardée en mémoire le temps de la page, jamais dans le
// navigateur ; une image trop lourde, d'un autre type ou illisible n'est pas montrée.
import { allowedOrigins } from '../rights/owner-proof.js';

export const IMAGE_MAX_BYTES = 2 * 1024 * 1024;
const originOf = url => { try { return new URL(url).origin; } catch (error) { return null; } };

// Un Blob en `data:` (FileReader).
const dataUrlOf = blob => new Promise(resolve => {
  const reader = new FileReader();
  reader.addEventListener('load', () => resolve(typeof reader.result === 'string' ? reader.result : null));
  reader.addEventListener('error', () => resolve(null));
  reader.readAsDataURL(blob);
});

// grist : l'API des widgets ; doc : la page (sa politique) ; fetcher : fetch ; toDataUrl : Blob → `data:` (remplaçable sous Node). Rend { load(id) → Promise<string | null> }.
export function createAttachmentImages({ grist, doc = globalThis.document, fetcher = globalThis.fetch?.bind(globalThis), toDataUrl = dataUrlOf }) {
  const cache = new Map();
  async function read(id) {
    if (typeof grist?.docApi?.getAccessToken !== 'function' || typeof fetcher !== 'function') return null;
    const access = await grist.docApi.getAccessToken({ readOnly: true });
    const base = typeof access?.baseUrl === 'string' ? access.baseUrl.replace(/\/+$/, '') : '';
    if (!base || typeof access.token !== 'string' || !allowedOrigins(doc).includes(originOf(base))) return null;
    const answer = await fetcher(`${base}/attachments/${id}/download?auth=${encodeURIComponent(access.token)}`, { credentials: 'omit' });
    if (answer?.status !== 200) return null;
    const blob = await answer.blob();
    if (!/^image\/(png|jpeg|gif|webp|svg\+xml|avif)$/.test(blob?.type ?? '') || blob.size > IMAGE_MAX_BYTES) return null;
    return toDataUrl(blob);
  }
  return {
    load(id) {
      if (!Number.isInteger(id) || id <= 0) return Promise.resolve(null);
      if (!cache.has(id)) cache.set(id, read(id).catch(() => null));
      return cache.get(id);
    },
  };
}
