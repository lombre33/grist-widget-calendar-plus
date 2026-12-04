// Les cases « Agendas » de la personne, gardées par agenda ouvert (décision du 04/12/2026, lot 3 : les agendas cochés avec un agenda reviennent avec lui, par personne). Dans
// GFS, son stockage par personne (`GfsLink.storageSet`, rangé par GFS dans le document, dans la ligne de la personne : contrats 5.3) ; hors de GFS, la visite seulement :
// rien dans le navigateur (règle d'Antoine du 03/12). `read()` et `write(texte)` : le stockage de GFS, absents hors de GFS. Pur : aucun Grist, aucun DOM.
export const SHOWN_KEY = 'cal_shown';
// Au plus tant d'agendas retenus (les derniers réglés d'abord), pour que la valeur reste petite.
export const SHOWN_MAX = 50;

const cleanIds = list => (Array.isArray(list) ? [...new Set(list.filter(id => Number.isInteger(id) && id > 0))] : []);

// Ce que le stockage garde : [[numéro de l'agenda ouvert, [numéros des autres agendas cochés]], …], le dernier réglé en dernier (une liste, pas un objet : un objet range ses clés
// numériques par ordre croissant, et le plus ancien ne se retrouverait plus) ; un texte illisible ne garde rien.
export function parseShown(text) {
  try {
    const value = JSON.parse(text);
    if (!Array.isArray(value)) return new Map();
    return new Map(value.filter(pair => Array.isArray(pair) && Number.isInteger(pair[0]) && pair[0] > 0).map(([id, ids]) => [id, cleanIds(ids)]));
  } catch (error) {
    return new Map();
  }
}

export function createShownStore({ read = null, write = null } = {}) {
  let saved = null;
  const all = () => (saved ??= read ? parseShown(read() ?? '') : new Map());
  return {
    // Les agendas cochés avec l'agenda `openId` (un Set, l'agenda ouvert compris), ou null quand la personne n'en a rien gardé : il s'affiche seul.
    get(openId) {
      const ids = all().get(openId);
      return ids ? new Set([openId, ...ids]) : null;
    },
    // Retenir les agendas cochés avec `openId` (`ids` : un Set ou une liste, l'agenda ouvert compris ou non).
    set(openId, ids) {
      const map = all();
      map.delete(openId);
      map.set(openId, cleanIds([...ids]).filter(id => id !== openId));
      while (map.size > SHOWN_MAX) map.delete(map.keys().next().value);
      if (write) write(JSON.stringify([...map]));
    },
  };
}
