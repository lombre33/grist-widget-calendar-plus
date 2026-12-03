// Les libellés des colonnes que Calendrier+ crée (retour du porteur du 03/12 : « le template est en anglais ? alors que ça vient de GFS défini en fr ») : les identifiants restent
// anglais (le code, les autres agendas et GFS s'en servent), le libellé, que Grist montre et que le volet et la fiche reprennent, suit la langue de l'app au moment de la création.
// Mesuré dans Grist 1.7.19 : un libellé différent de l'identifiant garde l'identifiant donné. En anglais, le libellé est l'identifiant. Pur.
const FR = Object.freeze({
  // Calendrier_Agendas
  Name: 'Nom', Kind: 'Sorte', ModifiedAt: 'Modifié le', ModifiedBy: 'Modifié par', Settings: 'Réglages',
  // Calendrier_Events, colonnes de base
  Agenda: 'Agenda', Title: 'Titre', Start: 'Début', End: 'Fin', Category: 'Catégorie', Place: 'Lieu', Person: 'Personne', Description: 'Description',
  // Colonnes des modèles (app/templates/)
  Themes: 'Thématiques', Audience: 'Public cible', Organizer: 'Organisateur', Partners: 'Partenaires', Macro: 'Macro-événement', Status: 'Statut', Registration: 'Inscription',
  Seats: 'Places', Approval: 'Validation', HalfDay: 'Demi-journée', Resource: 'Ressource', Attendees: 'Participants', Booking: 'Réservation', Project: 'Projet', Stage: 'Étape',
  Progress: 'Avancement', Deliverable: 'Livrable', Topic: 'Thème', Materials: 'Supports', Body: 'Instance', AgendaLink: 'Ordre du jour', Minutes: 'Compte rendu',
  Channel: 'Canal', Editorial: 'Étape éditoriale', PublishedLink: 'Lien publié', Duty: 'Service',
});

// Le libellé d'une colonne créée par Calendrier+ dans la langue `lang` ('fr' ou 'en' ; toute autre : l'identifiant).
export const columnLabel = (id, lang = 'en') => (lang === 'fr' ? FR[id] ?? id : id);
export const FR_LABELS = FR;
