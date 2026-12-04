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
  Seats: 'Places', Approval: 'Validation', HalfDay: 'Demi-journée', Resource: 'Ressource', Room: 'Salle', Attendees: 'Participants', Booking: 'Réservation', Project: 'Projet', Stage: 'Étape',
  Progress: 'Avancement', Deliverable: 'Livrable', Topic: 'Thème', Materials: 'Supports', Body: 'Instance', AgendaLink: 'Ordre du jour', Minutes: 'Compte rendu',
  Channel: 'Canal', Editorial: 'Étape éditoriale', PublishedLink: 'Lien publié', Duty: 'Service',
  // Colonnes créées au premier geste (corbeille, répétition : recette du 04/12)
  DeletedAt: 'Supprimé le', Repeat: 'Répétition', RepeatUntil: 'Fin de la répétition',
  // Qui a créé, qui a mis à la corbeille (app/provenance/, demande du 04/12)
  CreatedBy: 'Créé par', DeletedBy: 'Mis à la corbeille par', ReviewedBy: 'Modéré par',
  // Calendrier_Agendas : les groupes qui administrent un agenda, hors de GFS (app/rights/groups.js)
  Admins: 'Administrateurs',
  // La table des logos des valeurs tapées (value-logos.js, point 6 du 04/12)
  Attribute: 'Attribut', Value: 'Valeur', Logo: 'Logo',
});

// Le libellé d'une colonne créée par Calendrier+ dans la langue `lang` ('fr' ou 'en' ; toute autre : l'identifiant).
export const columnLabel = (id, lang = 'en') => (lang === 'fr' ? FR[id] ?? id : id);
export const FR_LABELS = FR;

// L'intitulé montré d'une colonne que Calendrier+ a créée, dans la langue de l'app (retour du porteur du 04/12 : « FR et anglais, aucune harmonisation ») : un agenda créé avant
// la 0.36.0, ou en anglais, garde dans Grist « Category », « Organizer »… L'intitulé suit la langue tant qu'il est l'un des deux que Calendrier+ pose (l'identifiant ou sa
// traduction) ; un intitulé que la personne a changé dans Grist est le sien, montré tel quel. Rien n'est écrit dans Grist.
export const ownLabel = (id, label, lang) => (FR[id] && (label === id || label === FR[id]) ? columnLabel(id, lang) : label);
