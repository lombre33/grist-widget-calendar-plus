// Le modèle « Réservation de salles » sur la table des lieux du document (consigne 017 de GFS, 04/12/2026) : quand GFS dit une table de lieux (`GfsLink.places()`), la ressource
// n'est plus une liste figée (`Resource` en Choix) mais une Référence `Room` vers cette table, qui montre son nom ; ses choix ne sont que les salles de réunion (`Use` = `Meeting`,
// la même valeur dans toutes les langues), et ses exemples prennent les premières salles de la table. Sans table de lieux (l'app seule, un GFS d'avant), rien ne change. Pur.

export const ROOM_COLUMN = 'Room';
export const ROOM_USE = 'Meeting';

const swap = (list, from, to) => (Array.isArray(list) ? list.map(id => (id === from ? to : id)) : list);

// Le modèle tel qu'il s'installe : `place` est une table de lieux (placeChoices, attribute-actions.js : { table, column, ref, use }), ou null. Un modèle sans `places` est rendu tel quel.
// Le modèle rendu porte `rooms` : { column, from, table, name, use }, pour ses exemples (roomExamples).
export function withPlaces(template, place) {
  const spec = template?.places;
  if (!spec || !place?.table || !place?.column || !Number.isInteger(place?.ref)) return template;
  const columns = template.columns.map(column => (column.id === spec.replaces ? { id: ROOM_COLUMN, type: `Ref:${place.table}`, visibleCol: place.ref, display: place.column } : column));
  const settings = { ...template.settings, fields: swap(template.settings?.fields, spec.replaces, ROOM_COLUMN), ...(template.settings?.side ? { side: swap(template.settings.side, spec.replaces, ROOM_COLUMN) } : {}),
    ...(place.use ? { choices: { [ROOM_COLUMN]: { column: place.use, value: ROOM_USE } } } : {}) };
  return { ...template, columns, settings, rooms: { column: ROOM_COLUMN, from: spec.replaces, table: place.table, name: place.column, use: place.use ?? null } };
}

// Les salles de la table des lieux, rangées par leur nom : les lignes dont l'usage est `Meeting` (toutes quand la table n'a pas de colonne d'usage). rows : celles de la table.
export function meetingRooms(rows, rooms) {
  const named = row => String(row?.[rooms.name] ?? '').trim();
  return (rows ?? []).filter(row => named(row) && (!rooms.use || row[rooms.use] === ROOM_USE)).sort((a, b) => named(a).localeCompare(named(b), 'fr'));
}

// Les exemples sur les salles de la table : chaque ressource d'exemple (« Salle 1 », « Salle 2 »…) prend, dans son ordre d'apparition, la salle de même rang ; une ressource sans
// salle (plus de ressources que de salles) laisse ses événements sans lieu. La colonne d'origine (`Resource`) n'est plus écrite.
export function roomExamples(examples, rows, rooms) {
  const ids = meetingRooms(rows, rooms).map(row => row.id);
  const names = [...new Set((examples?.events ?? []).map(event => event[rooms.from]).filter(Boolean))];
  const events = (examples?.events ?? []).map(event => {
    const { [rooms.from]: name, ...rest } = event;
    const id = ids[names.indexOf(name)];
    return Number.isInteger(id) ? { ...rest, [rooms.column]: id } : rest;
  });
  return { ...examples, events };
}
