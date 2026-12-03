// Les couleurs des événements sont calculées pour le thème du moment (side/vivid.js) : il faut redessiner quand il change autrement que par la roue (Theme.onChange). Le système passe
// en sombre, Grist change d'apparence (data-grist-appearance), GFS pose son ambiance (attributs et jetons sur <html>) : un seul redessin par image.
const WATCHED = ['data-theme', 'data-grist-appearance', 'style', 'class'];

export function onThemeShift(callback) {
  let pending = false;
  const later = () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => { pending = false; callback(); });
  };
  try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', later); } catch (error) { /* pas de matchMedia : rien à suivre */ }
  const observer = new MutationObserver(later);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: WATCHED });
  return () => observer.disconnect();
}
