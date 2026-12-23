// Les phrases des refus que Calendrier+ renvoie quand une autre app lui demande de créer des événements (consigne 028 de GFS, `GfsLink.onDemande`), en français (vouvoiement) et en
// anglais ensemble ; app/texts.js les reprend. GFS les rend telles quelles à l'app qui demande, qui les montre à la personne : des mots simples, 300 signes au plus.
export const DEMANDE_TEXTS = {
  'demande.agendaUnknown': { fr: 'L\'agenda « {name} » n\'existe pas dans ce document.', en: 'The calendar "{name}" does not exist in this document.' },
  'demande.agendaTwice': { fr: 'Plusieurs agendas s\'appellent « {name} » : précisez lequel.', en: 'Several calendars are named "{name}": say which one.' },
  'demande.agendaReadOnly': { fr: 'L\'agenda « {name} » est en lecture seule pour vous.', en: 'The calendar "{name}" is read-only for you.' },
  'demande.noWritable': { fr: 'Vous ne pouvez écrire dans aucun agenda de ce document.', en: 'You cannot write in any calendar of this document.' },
  'demande.agendaProblem': { fr: 'L\'agenda « {name} » ne s\'ouvre pas : il n\'a pas été créé.', en: 'The calendar "{name}" does not open: the event was not created.' },
  'demande.placeUnknown': { fr: 'Le lieu « {place} » n\'existe pas pour l\'agenda « {name} ».', en: 'The place "{place}" does not exist for the calendar "{name}".' },
  'demande.noPlaceColumn': { fr: 'L\'agenda « {name} » n\'a pas de colonne pour le lieu : l\'événement n\'a pas été créé.', en: 'The calendar "{name}" has no column for the place: the event was not created.' },
  'demande.noNoteColumn': { fr: 'L\'agenda « {name} » n\'a pas de colonne pour la description : l\'événement n\'a pas été créé.', en: 'The calendar "{name}" has no column for the description: the event was not created.' },
  'demande.refusedByGrist': { fr: 'Grist n\'a pas permis d\'écrire dans l\'agenda « {name} ».', en: 'Grist did not allow writing in the calendar "{name}".' },
  'demande.failed': { fr: 'L\'événement n\'a pas pu être écrit dans l\'agenda « {name} ».', en: 'The event could not be written in the calendar "{name}".' },
  'demande.badTables': { fr: 'Les tables d\'agendas de ce document ne sont pas celles de Calendrier+ : rien n\'a été écrit.', en: 'The calendar tables of this document are not Calendar+\'s: nothing was written.' },
  'demande.access': { fr: 'Calendrier+ n\'a pas l\'accès complet au document : rien n\'a été écrit.', en: 'Calendar+ does not have full access to the document: nothing was written.' },
  'demande.notReady': { fr: 'Calendrier+ n\'a pas fini de lire le document : réessayez dans un instant.', en: 'Calendar+ has not finished reading the document: try again in a moment.' },
  'demande.unreadable': { fr: 'Calendrier+ n\'a pas pu lire le document : rien n\'a été écrit.', en: 'Calendar+ could not read the document: nothing was written.' },
  'demande.action': { fr: 'Calendrier+ ne sait pas faire cette demande.', en: 'Calendar+ does not know how to do this request.' },
};
