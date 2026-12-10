// Les textes de « Réserver » (consigne 020 de GFS), en français (vouvoiement) et en anglais ensemble ; app/texts.js les reprend.
export const RESERVATION_TEXTS = {
  'reserve.room': { fr: 'Salle réservée : {room}', en: 'Room to book: {room}' },
  'reserve.notWritten': { fr: 'La salle « {room} » ne sera pas notée : cet agenda n\'a pas d\'attribut Lieu relié à la table des lieux de {nom.gfs}. Ajoutez-le dans « Colonnes et attributs », ou nommez la salle dans le titre.', en: 'The room "{room}" will not be recorded: this calendar has no Place attribute linked to the {nom.gfs} places table. Add it in "Columns and attributes", or name the room in the title.' },
  'reserve.notReady': { fr: 'Aucun agenda n\'est prêt à recevoir cette réservation : ouvrez un agenda (ou choisissez une table dans « Colonnes et attributs »), puis réservez de nouveau dans {nom.gfs}.', en: 'No calendar is ready to receive this booking: open a calendar (or choose a table in "Columns and attributes"), then book again in {nom.gfs}.' },
  'reserve.noHour': { fr: 'Cet agenda ne garde pas l\'heure : une réservation de salle demande une colonne Début avec heure.', en: 'This calendar does not keep the time: booking a room needs a Start column with a time.' },
  'reserve.taken': { fr: 'La salle « {room} » est déjà prise ({when}) par « {title} » : choisissez un autre créneau ou une autre salle.', en: 'The room "{room}" is already taken ({when}) by "{title}": pick another time or another room.' },
  'reserve.takenUntitled': { fr: 'La salle « {room} » est déjà prise ({when}) : choisissez un autre créneau ou une autre salle.', en: 'The room "{room}" is already taken ({when}): pick another time or another room.' },
  'reserve.hidden': { fr: 'Cette page n\'offre pas la création d\'événements : la réservation ne peut pas s\'y préparer.', en: 'This page does not offer event creation: the booking cannot be prepared here.' },
  'reserve.checkFailed': { fr: 'Calendrier+ n\'a pas pu vérifier que la salle est libre : réessayez.', en: 'Calendar+ could not check that the room is free: try again.' },
};
