// Le fuseau écrit dans le coin de l'en-tête des jours (maquette v4.1 : « UTC+1 ») : celui de la colonne Début quand elle a des heures (« DateTime:Europe/Paris »), sinon celui du
// navigateur. L'écart se lit au jour donné, pour suivre l'heure d'été. Pur, sauf l'horloge et le fuseau du navigateur passés en défaut.
import { partiesDansFuseau } from '../../kit/js/calendrier/noyau/fuseaux.js';

export const browserZone = () => {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (error) { return 'UTC'; }
};

// timeZone : un nom de l'IANA (un nom inconnu vaut l'UTC) ; at : un instant (Date). « UTC », « UTC+1 », « UTC+5:30 », « UTC−3 ».
export function utcLabel(timeZone, at = new Date()) {
  const seconds = Math.floor(at.getTime() / 1000);
  const p = partiesDansFuseau(seconds, timeZone || 'UTC');
  const minutes = Math.round((Date.UTC(p.annee, p.mois - 1, p.jour, p.heure, p.minute, p.seconde) / 1000 - seconds) / 60);
  if (minutes === 0) return 'UTC';
  const size = Math.abs(minutes);
  const rest = size % 60;
  return `UTC${minutes < 0 ? '−' : '+'}${Math.floor(size / 60)}${rest ? `:${String(rest).padStart(2, '0')}` : ''}`;
}
