// Les autres modèles de calendrier (doc « Calendar+ : modèles de calendrier », 03/12) : congés, salles, projets, formations, instances, plan de communication, permanences, et
// l'agenda simple. Chacun : les colonnes qu'il ajoute à `Calendrier_Events` (une colonne déjà là sert à tous ; une colonne propre au cas porte un nom qui le dit, pour que deux
// agendas ne mêlent pas leurs choix), les champs qu'il montre, son profil (les clés de app/ui/profile.js) et sa vue d'ouverture, et quelques exemples datés en jours depuis le
// lundi de la semaine en cours (`day`, others-data.js). Aucun nom de personne réel. Données pures.
import { boardEvents, editorialEvents, leaveEvents, onCallEvents, projectEvents, roomEvents, simpleEvents, trainingEvents } from './others-data.js';
const choice = (value, fill = null, text = null) => ({ value, fill, text });
const tags = (...pairs) => pairs.map(([fr, en]) => ({ fr, en }));

const SIMPLE = {
  id: 'agenda-simple',
  name: { fr: 'Agenda simple', en: 'Simple calendar' },
  description: { fr: 'Réunions, projets et jalons d\'une équipe, avec une catégorie en couleur.', en: 'A team\'s meetings, projects and milestones, with a coloured category.' },
  tags: tags(['agenda', 'calendar'], ['équipe', 'team'], ['réunion', 'meeting']),
  columns: [{ id: 'Category', type: 'Choice', choices: [choice('Réunion', '#E3ECFD', '#2A5BD7'), choice('Projet', '#DFF5E8', '#146C48'), choice('Jalon', '#FDF0D5', '#8A5A00')] }],
  settings: { fields: ['Category'], ui: [], view: 'semaine' },
  examples: () => ({ macros: [], events: simpleEvents() }),
};

const LEAVE = {
  id: 'conges-absences',
  name: { fr: 'Congés et absences', en: 'Leave and absences' },
  description: { fr: 'Qui est absent et quand : type d\'absence, validation, demi-journée. Vue du mois et de l\'année.', en: 'Who is away and when: type, approval, half day. Month and year views.' },
  tags: tags(['congés', 'leave'], ['absence', 'absence'], ['RH', 'HR'], ['équipe', 'team']),
  columns: [
    { id: 'Category', type: 'Choice', choices: [choice('Congé', '#DFF5E8', '#146C48'), choice('RTT', '#E0F2FE', '#0369A1'), choice('Maladie', '#FDE3E3', '#C53030'), choice('Formation', '#F3E8FF', '#7E22CE'),
      choice('Télétravail', '#F1F5F9', '#475569')] },
    { id: 'Approval', type: 'Choice', choices: [choice('Demandé', '#FDF0D5', '#8A5A00'), choice('Validé', '#DFF5E8', '#146C48'), choice('Refusé', '#FDE3E3', '#C53030')] },
    { id: 'HalfDay', type: 'Bool' },
  ],
  settings: { fields: ['Category', 'Approval', 'Person', 'HalfDay'], ui: ['mode', 'view-jour', 'view-semaine', 'recap'], view: 'mois' },
  examples: () => ({ macros: [], events: leaveEvents() }),
};

const ROOMS = {
  id: 'reservation-salles',
  name: { fr: 'Réservation de salles et de matériel', en: 'Room and equipment booking' },
  description: { fr: 'Les créneaux de chaque salle ou matériel : ressource, nombre de participants, statut. Vue des heures.', en: 'Each room\'s or item\'s slots: resource, attendees, status. Hours view.' },
  tags: tags(['réservation', 'booking'], ['salle', 'room'], ['matériel', 'equipment'], ['créneau', 'slot']),
  columns: [
    { id: 'Resource', type: 'Choice', choices: [choice('Salle 1', '#E3ECFD', '#2A5BD7'), choice('Salle 2', '#DFF5E8', '#146C48'), choice('Amphithéâtre', '#F3E8FF', '#7E22CE'), choice('Vidéoprojecteur', '#FDF0D5', '#8A5A00')] },
    { id: 'Attendees', type: 'Numeric' },
    { id: 'Booking', type: 'Choice', choices: [choice('Demandée', '#FDF0D5', '#8A5A00'), choice('Confirmée', '#DFF5E8', '#146C48'), choice('Annulée', '#FDE3E3', '#C53030')] },
  ],
  settings: { fields: ['Resource', 'Booking', 'Person', 'Attendees'], ui: ['view-annee', 'view-gantt', 'undated', 'postpone'], view: 'semaine' },
  // Dans GFS, avec une table de lieux (consigne 017) : la ressource devient une Référence vers ses salles (rooms.js).
  places: { replaces: 'Resource' },
  examples: () => ({ macros: [], events: roomEvents() }),
};

const PROJECTS = {
  id: 'suivi-projet',
  name: { fr: 'Suivi de projet et jalons', en: 'Project tracking and milestones' },
  description: { fr: 'Les tâches et jalons d\'un ou plusieurs projets : étape, avancement, livrable. Vue Gantt.', en: 'Tasks and milestones of one or more projects: stage, progress, deliverable. Gantt view.' },
  tags: tags(['projet', 'project'], ['jalon', 'milestone'], ['Gantt', 'Gantt'], ['planning', 'planning']),
  columns: [
    { id: 'Project', type: 'Choice', choices: [choice('Portail', '#E3ECFD', '#2A5BD7'), choice('Déménagement', '#FDF0D5', '#8A5A00'), choice('Formation', '#DFF5E8', '#146C48')] },
    { id: 'Stage', type: 'Choice', choices: [choice('À faire', '#F1F5F9', '#475569'), choice('En cours', '#E0F2FE', '#0369A1'), choice('Fait', '#DFF5E8', '#146C48'), choice('Bloqué', '#FDE3E3', '#C53030')] },
    { id: 'Progress', type: 'Numeric' },
    { id: 'Deliverable', type: 'Text', widget: 'HyperLink' },
  ],
  settings: { fields: ['Project', 'Stage', 'Person', 'Progress', 'Deliverable'], ui: ['mode', 'view-jour', 'view-semaine'], view: 'gantt' },
  examples: () => ({ macros: [], events: projectEvents() }),
};

const TRAININGS = {
  id: 'formations-sessions',
  name: { fr: 'Formations et sessions', en: 'Trainings and sessions' },
  description: { fr: 'Le calendrier des sessions : thème, formateur, places, support.', en: 'The session calendar: topic, trainer, seats, materials.' },
  tags: tags(['formation', 'training'], ['session', 'session'], ['inscription', 'registration']),
  columns: [
    { id: 'Topic', type: 'Choice', choices: [choice('Bureautique', '#E3ECFD', '#2A5BD7'), choice('Management', '#F3E8FF', '#7E22CE'), choice('Sécurité', '#FDE3E3', '#C53030'), choice('Numérique', '#DFF5E8', '#146C48')] },
    { id: 'Seats', type: 'Numeric' },
    { id: 'Materials', type: 'Text', widget: 'HyperLink' },
  ],
  settings: { fields: ['Topic', 'Person', 'Seats', 'Materials'], ui: ['view-gantt', 'recap', 'postpone'], view: 'mois' },
  examples: () => ({ macros: [], events: trainingEvents() }),
};

const BOARDS = {
  id: 'reunions-instances',
  name: { fr: 'Réunions et instances', en: 'Meetings and boards' },
  description: { fr: 'Comités, conseils et assemblées : l\'instance, les participants, l\'ordre du jour et le compte rendu.', en: 'Committees, boards and assemblies: body, participants, agenda and minutes.' },
  tags: tags(['instance', 'board'], ['comité', 'committee'], ['réunion', 'meeting'], ['gouvernance', 'governance']),
  columns: [
    { id: 'Body', type: 'Choice', choices: [choice('Comité de direction', '#E3ECFD', '#2A5BD7'), choice('Conseil d\'administration', '#F3E8FF', '#7E22CE'), choice('Comité de pilotage', '#DFF5E8', '#146C48'),
      choice('Assemblée générale', '#FDF0D5', '#8A5A00')] },
    { id: 'AgendaLink', type: 'Text', widget: 'HyperLink' },
    { id: 'Minutes', type: 'Text', widget: 'HyperLink' },
  ],
  settings: { fields: ['Body', 'Person', 'AgendaLink', 'Minutes'], ui: ['mode', 'view-gantt', 'recap'], view: 'mois' },
  examples: () => ({ macros: [], events: boardEvents() }),
};

const EDITORIAL = {
  id: 'plan-communication',
  name: { fr: 'Plan de communication', en: 'Communication plan' },
  description: { fr: 'Les publications à venir : canal, étape de rédaction, responsable, lien publié.', en: 'Upcoming posts: channel, writing stage, owner, published link.' },
  tags: tags(['communication', 'communication'], ['éditorial', 'editorial'], ['réseaux sociaux', 'social media'], ['newsletter', 'newsletter']),
  columns: [
    { id: 'Channel', type: 'Choice', choices: [choice('LinkedIn', '#E0F2FE', '#0369A1'), choice('Newsletter', '#FDF0D5', '#8A5A00'), choice('Site', '#DFF5E8', '#146C48'), choice('Presse', '#F3E8FF', '#7E22CE')] },
    { id: 'Editorial', type: 'Choice', choices: [choice('Idée', '#F1F5F9', '#475569'), choice('Rédaction', '#E0F2FE', '#0369A1'), choice('Validé', '#FDF0D5', '#8A5A00'), choice('Publié', '#DFF5E8', '#146C48')] },
    { id: 'PublishedLink', type: 'Text', widget: 'HyperLink' },
  ],
  settings: { fields: ['Channel', 'Editorial', 'Person', 'PublishedLink'], ui: ['view-jour', 'view-gantt', 'recap'], view: 'mois' },
  examples: () => ({ macros: [], events: editorialEvents() }),
};

const ON_CALL = {
  id: 'permanences-astreintes',
  name: { fr: 'Permanences et astreintes', en: 'On-call and front desk' },
  description: { fr: 'Qui tient la permanence, l\'accueil ou l\'astreinte, et où.', en: 'Who covers the front desk, reception or on-call duty, and where.' },
  tags: tags(['permanence', 'front desk'], ['astreinte', 'on-call'], ['planning', 'rota']),
  columns: [{ id: 'Duty', type: 'Choice', choices: [choice('Permanence', '#E3ECFD', '#2A5BD7'), choice('Astreinte', '#FDE3E3', '#C53030'), choice('Accueil', '#DFF5E8', '#146C48')] }],
  settings: { fields: ['Duty', 'Person'], ui: ['view-annee', 'undated', 'postpone'], view: 'semaine' },
  examples: () => ({ macros: [], events: onCallEvents() }),
};

export const OTHER_TEMPLATES = [SIMPLE, LEAVE, ROOMS, PROJECTS, TRAININGS, BOARDS, EDITORIAL, ON_CALL];
