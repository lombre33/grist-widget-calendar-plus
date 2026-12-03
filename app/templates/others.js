// Les autres modèles de calendrier (doc « Calendar+ : modèles de calendrier », 03/12) : congés, salles, projets, formations, instances, plan de communication, permanences, et
// l'agenda simple. Chacun : les colonnes qu'il ajoute à `Calendrier_Events` (une colonne déjà là sert à tous ; une colonne propre au cas porte un nom qui le dit, pour que deux
// agendas ne mêlent pas leurs choix), les champs qu'il montre, son profil (les clés de app/ui/profile.js) et sa vue d'ouverture, et quelques exemples datés en jours depuis le
// lundi de la semaine en cours (`day`). Aucun nom de personne réel. Données pures.
const choice = (value, fill = null, text = null) => ({ value, fill, text });
const choices = (...values) => values.map(value => choice(value));
const ev = (day, from, to, Title, extra = {}) => ({ day, from, to, Title, ...extra });
const tags = (...pairs) => pairs.map(([fr, en]) => ({ fr, en }));

const SIMPLE = {
  id: 'agenda-simple',
  name: { fr: 'Agenda simple', en: 'Simple calendar' },
  description: { fr: 'Réunions, projets et jalons d\'une équipe, avec une catégorie en couleur.', en: 'A team\'s meetings, projects and milestones, with a coloured category.' },
  tags: tags(['agenda', 'calendar'], ['équipe', 'team'], ['réunion', 'meeting']),
  columns: [{ id: 'Category', type: 'Choice', choices: [choice('Réunion', '#E3ECFD', '#2A5BD7'), choice('Projet', '#DFF5E8', '#146C48'), choice('Jalon', '#FDF0D5', '#8A5A00')] }],
  settings: { fields: ['Category'], ui: [], view: 'semaine' },
  examples: () => ({ macros: [], events: [
    ev(0, '09:30', '10:00', 'Point d\'équipe', { Category: 'Réunion', Place: 'Salle 2' }), ev(1, '14:00', '16:00', 'Atelier de cadrage', { Category: 'Projet' }),
    ev(3, '10:00', '11:00', 'Comité de suivi', { Category: 'Réunion', Place: 'Visio' }), ev(4, '09:00', '09:30', 'Livraison de la maquette', { Category: 'Jalon' }),
    ev(7, '09:30', '10:00', 'Point d\'équipe', { Category: 'Réunion', Place: 'Salle 2' }), ev(9, '13:30', '17:00', 'Tests avec les utilisateurs', { Category: 'Projet' }),
  ] }),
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
  settings: { fields: ['Category', 'Approval', 'Person', 'HalfDay'], ui: ['mode', 'view-jour', 'view-semaine', 'overlay', 'recap'], view: 'mois' },
  examples: () => ({ macros: [], events: [
    ev(2, '09:00', '18:00', 'Congé', { Category: 'Congé', Person: 'Agent A', Approval: 'Validé', endDay: 6 }), ev(3, '09:00', '12:30', 'RTT', { Category: 'RTT', Person: 'Agent B', Approval: 'Validé', HalfDay: true }),
    ev(8, '09:00', '18:00', 'Formation', { Category: 'Formation', Person: 'Agent C', Approval: 'Demandé', endDay: 9 }), ev(10, '09:00', '18:00', 'Télétravail', { Category: 'Télétravail', Person: 'Agent A', Approval: 'Validé' }),
    ev(14, '09:00', '18:00', 'Congé', { Category: 'Congé', Person: 'Agent D', Approval: 'Demandé', endDay: 25 }),
  ] }),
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
  examples: () => ({ macros: [], events: [
    ev(0, '09:00', '10:30', 'Réunion de service', { Resource: 'Salle 1', Attendees: 12, Booking: 'Confirmée', Person: 'Service A' }),
    ev(0, '14:00', '17:00', 'Jury', { Resource: 'Salle 2', Attendees: 6, Booking: 'Confirmée', Person: 'Service B' }),
    ev(1, '10:00', '12:00', 'Conférence', { Resource: 'Amphithéâtre', Attendees: 150, Booking: 'Demandée', Person: 'Service C' }),
    ev(2, '13:30', '15:00', 'Formation interne', { Resource: 'Vidéoprojecteur', Booking: 'Confirmée', Person: 'Service A' }),
    ev(3, '09:00', '12:00', 'Atelier', { Resource: 'Salle 1', Attendees: 20, Booking: 'Annulée', Person: 'Service D' }),
  ] }),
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
  examples: () => ({ macros: [], events: [
    ev(-7, '09:00', '18:00', 'Cadrage', { Project: 'Portail', Stage: 'Fait', Progress: 100, endDay: -3 }), ev(0, '09:00', '18:00', 'Maquettes', { Project: 'Portail', Stage: 'En cours', Progress: 60, endDay: 9 }),
    ev(10, '09:00', '18:00', 'Développement', { Project: 'Portail', Stage: 'À faire', Progress: 0, endDay: 30 }), ev(2, '09:00', '18:00', 'Inventaire des bureaux', { Project: 'Déménagement', Stage: 'Bloqué', Progress: 20, endDay: 6 }),
    ev(14, '09:00', '18:00', 'Sessions de formation', { Project: 'Formation', Stage: 'À faire', Progress: 0, endDay: 18 }),
  ] }),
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
  examples: () => ({ macros: [], events: [
    ev(1, '09:00', '12:00', 'Tableur : les bases', { Topic: 'Bureautique', Person: 'Formateur A', Seats: 10, Place: 'Salle info' }),
    ev(3, '14:00', '17:00', 'Animer une réunion', { Topic: 'Management', Person: 'Formatrice B', Seats: 12 }),
    ev(8, '09:00', '17:00', 'Gestes de premiers secours', { Topic: 'Sécurité', Person: 'Organisme C', Seats: 8 }),
    ev(15, '09:30', '12:00', 'Travailler avec Grist', { Topic: 'Numérique', Person: 'Formateur A', Seats: 15, Materials: 'https://support.getgrist.com/fr/' }),
  ] }),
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
  examples: () => ({ macros: [], events: [
    ev(1, '09:00', '11:00', 'Comité de direction', { Body: 'Comité de direction', Place: 'Salle du conseil' }), ev(8, '09:00', '11:00', 'Comité de direction', { Body: 'Comité de direction', Place: 'Salle du conseil' }),
    ev(10, '14:00', '17:00', 'Conseil d\'administration', { Body: 'Conseil d\'administration', Place: 'Amphithéâtre' }), ev(4, '10:00', '12:00', 'Comité de pilotage du portail', { Body: 'Comité de pilotage' }),
    ev(30, '14:00', '18:00', 'Assemblée générale', { Body: 'Assemblée générale' }),
  ] }),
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
  examples: () => ({ macros: [], events: [
    ev(1, '10:00', '10:30', 'Annonce de l\'événement', { Channel: 'LinkedIn', Editorial: 'Validé' }), ev(3, '09:00', '09:30', 'Lettre du mois', { Channel: 'Newsletter', Editorial: 'Rédaction' }),
    ev(6, '12:00', '12:30', 'Retour en images', { Channel: 'Site', Editorial: 'Idée' }), ev(8, '09:00', '10:00', 'Communiqué', { Channel: 'Presse', Editorial: 'Idée' }),
    ev(-2, '10:00', '10:30', 'Portrait d\'équipe', { Channel: 'LinkedIn', Editorial: 'Publié', PublishedLink: 'https://www.linkedin.com/' }),
  ] }),
};

const ON_CALL = {
  id: 'permanences-astreintes',
  name: { fr: 'Permanences et astreintes', en: 'On-call and front desk' },
  description: { fr: 'Qui tient la permanence, l\'accueil ou l\'astreinte, et où.', en: 'Who covers the front desk, reception or on-call duty, and where.' },
  tags: tags(['permanence', 'front desk'], ['astreinte', 'on-call'], ['planning', 'rota']),
  columns: [{ id: 'Duty', type: 'Choice', choices: [choice('Permanence', '#E3ECFD', '#2A5BD7'), choice('Astreinte', '#FDE3E3', '#C53030'), choice('Accueil', '#DFF5E8', '#146C48')] }],
  settings: { fields: ['Duty', 'Person'], ui: ['view-annee', 'undated', 'postpone'], view: 'semaine' },
  examples: () => ({ macros: [], events: [
    ev(0, '08:30', '12:30', 'Accueil', { Duty: 'Accueil', Person: 'Agent A', Place: 'Hall' }), ev(0, '13:30', '17:30', 'Accueil', { Duty: 'Accueil', Person: 'Agent B', Place: 'Hall' }),
    ev(1, '09:00', '17:00', 'Permanence', { Duty: 'Permanence', Person: 'Agent C', Place: 'Bureau 12' }), ev(4, '18:00', '23:00', 'Astreinte', { Duty: 'Astreinte', Person: 'Agent D', endDay: 6 }),
  ] }),
};

export const OTHER_TEMPLATES = [SIMPLE, LEAVE, ROOMS, PROJECTS, TRAININGS, BOARDS, EDITORIAL, ON_CALL];
