// Le fuseau écrit dans le coin de l'en-tête des jours : celui de la colonne Début quand elle a des heures (« DateTime:Europe/Paris »), sinon celui du navigateur. Sa ville, « Paris », et
// pas « UTC+1 » (audit du 23/12/2026 : un mot que personne n'a à connaître pour lire une heure). Pur, sauf le fuseau du navigateur.

export const browserZone = () => {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (error) { return 'UTC'; }
};

// timeZone : un nom de l'IANA, « Europe/Paris », « America/Argentina/Buenos_Aires » : sa ville. Un fuseau sans ville (« UTC », « Etc/GMT-2 ») garde son nom ; rien sans fuseau.
export function zoneLabel(timeZone) {
  const name = String(timeZone ?? '').trim();
  return name.split('/').at(-1).replaceAll('_', ' ');
}
