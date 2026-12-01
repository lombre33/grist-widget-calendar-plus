// Les choix d'affichage du volet que le navigateur de la personne garde (par le stockage du kit, chez GFS quand il est là) : du JSON, lu prudemment. Un navigateur qui refuse son
// stockage, ou une valeur abîmée, rend la valeur par défaut : le volet marche sans.
export function readStore(storage, key, isValid, fallback) {
  try {
    const raw = storage.get(key);
    if (raw === null || raw === undefined) return fallback;
    const value = JSON.parse(raw);
    return isValid(value) ? value : fallback;
  } catch (error) {
    return fallback;
  }
}

export function writeStore(storage, key, value) {
  try { storage.set(key, JSON.stringify(value)); } catch (error) { /* le navigateur refuse : le choix vaut pour cette visite */ }
}

export const isPlainObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
export const isTextList = value => Array.isArray(value) && value.every(item => typeof item === 'string');
