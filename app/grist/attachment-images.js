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

const IMAGE_TYPES = /^image\/(png|jpeg|gif|webp|svg\+xml|avif)$/;
// Pourquoi un fichier ne peut pas servir de logo (une clé de texte), ou null : une image de 2 Mo au plus.
export const imageFileProblem = file => (!file || typeof file.size !== 'number' || !IMAGE_TYPES.test(file.type ?? '') ? 'valueLogo.notImage' : file.size > IMAGE_MAX_BYTES ? 'valueLogo.tooBig' : null);

// grist : l'API des widgets ; doc : la page (sa politique) ; fetcher : fetch ; toDataUrl : Blob → `data:` (remplaçable sous Node).
// Rend { load(id) → Promise<string | null>, upload(fichier) → Promise<numéro de pièce jointe>, preview(fichier) → Promise<`data:` | null> }.
export function createAttachmentImages({ grist, doc = globalThis.document, fetcher = globalThis.fetch?.bind(globalThis), toDataUrl = dataUrlOf }) {
  const cache = new Map();
  // L'adresse de l'API du document et le jeton, vers un hôte que la politique permet ; null sinon.
  async function access(readOnly) {
    if (typeof grist?.docApi?.getAccessToken !== 'function' || typeof fetcher !== 'function') return null;
    const given = await grist.docApi.getAccessToken({ readOnly });
    const base = typeof given?.baseUrl === 'string' ? given.baseUrl.replace(/\/+$/, '') : '';
    return base && typeof given.token === 'string' && allowedOrigins(doc).includes(originOf(base)) ? { base, auth: encodeURIComponent(given.token) } : null;
  }
  async function read(id) {
    const to = await access(true);
    if (!to) return null;
    const answer = await fetcher(`${to.base}/attachments/${id}/download?auth=${to.auth}`, { credentials: 'omit' });
    if (answer?.status !== 200) return null;
    const blob = await answer.blob();
    return imageFileProblem(blob) ? null : toDataUrl(blob);
  }
  return {
    load(id) {
      if (!Number.isInteger(id) || id <= 0) return Promise.resolve(null);
      if (!cache.has(id)) cache.set(id, read(id).catch(() => null));
      return cache.get(id);
    },
    // Envoyer une image à Grist (le logo d'une valeur, value-logos.js) : rend son numéro de pièce jointe ; un refus lève une erreur « écriture refusée : <clé> ».
    async upload(file) {
      const problem = imageFileProblem(file);
      if (problem) throw new Error(`écriture refusée : ${problem}`);
      const to = await access(false);
      if (!to) throw new Error('écriture refusée : valueLogo.noHost');
      const form = new FormData();
      form.append('upload', file, file.name || 'logo');
      // X-Requested-With : sans lui, Grist 1.7.19 refuse l'envoi venu d'une autre origine, sans en-tête CORS (mesuré : test/grist/sonde-envoi-image.cjs).
      const answer = await fetcher(`${to.base}/attachments?auth=${to.auth}`, { method: 'POST', body: form, credentials: 'omit', headers: { 'X-Requested-With': 'XMLHttpRequest' } });
      const ids = answer?.status === 200 ? await answer.json() : null;
      if (!Array.isArray(ids) || !Number.isInteger(ids[0])) throw new Error('écriture refusée : valueLogo.upload');
      cache.set(ids[0], toDataUrl(file).catch(() => null));
      return ids[0];
    },
    // L'aperçu d'un fichier choisi, avant de l'envoyer (la politique ne permet que `data:`).
    preview: file => (imageFileProblem(file) ? Promise.resolve(null) : toDataUrl(file).catch(() => null)),
  };
}
