// Les exemples des autres modèles (retour du porteur du 03/12 : « pour les autres templates j'ai l'impression que la donnée est vide ? ex congés ») : de 20 à 45 événements par
// modèle, sur quatre semaines autour de la semaine en cours (jour 0 = son lundi), pour que chaque vue ait de quoi se lire comme la maquette PUI. Des rôles (« Agent A »,
// « Service B »), jamais des prénoms. Données pures, calculées sans hasard : le même modèle donne toujours les mêmes exemples.
const ev = (day, from, to, Title, extra = {}) => ({ day, from, to, Title, ...extra });
// Les jours ouvrés de `first` à `last` (jours depuis le lundi de la semaine en cours).
const workdays = (first, last) => Array.from({ length: last - first + 1 }, (_, i) => first + i).filter(day => ((day % 7) + 7) % 7 < 5);
const weekday = (week, dow) => week * 7 + dow;
const WEEKS = [-1, 0, 1, 2];
const pick = (list, i) => list[((i % list.length) + list.length) % list.length];

export function simpleEvents() {
  const list = [];
  for (const week of WEEKS) {
    list.push(ev(weekday(week, 0), '09:30', '10:00', 'Point d\'équipe', { Category: 'Réunion', Place: 'Salle 2' }));
    list.push(ev(weekday(week, 3), '10:00', '11:00', 'Comité de suivi', { Category: 'Réunion', Place: 'Visio' }));
    list.push(ev(weekday(week, 1), '14:00', '16:30', pick(['Atelier de cadrage', 'Ateliers utilisateurs', 'Revue des maquettes', 'Atelier de priorisation'], week + 1), { Category: 'Projet', Place: 'Salle 1' }));
    list.push(ev(weekday(week, 2), '09:00', '12:00', pick(['Rédaction du cahier des charges', 'Prototype', 'Tests avec les utilisateurs', 'Corrections'], week + 1), { Category: 'Projet' }));
    list.push(ev(weekday(week, 4), '11:00', '11:30', pick(['Cahier des charges validé', 'Livraison de la maquette', 'Version de test en ligne', 'Mise en service'], week + 1), { Category: 'Jalon' }));
  }
  list.push(ev(4, '14:00', '17:00', 'Séminaire d\'équipe', { Category: 'Réunion', Place: 'Tiers-lieu', endDay: 4 }));
  list.push(ev(9, '12:00', '14:00', 'Déjeuner d\'équipe', { Category: 'Réunion', Place: 'Restaurant administratif' }));
  list.push(ev(-3, '16:00', '17:00', 'Rétrospective', { Category: 'Réunion', Place: 'Salle 2' }));
  list.push(ev(11, '09:00', '17:00', 'Formation à l\'outil', { Category: 'Projet', Place: 'Salle info' }));
  return list;
}

const AGENTS = ['Agent A', 'Agent B', 'Agent C', 'Agent D', 'Agent E', 'Agent F', 'Agent G', 'Agent H'];
export function leaveEvents() {
  const list = [
    ev(-7, '09:00', '18:00', 'Congé', { Category: 'Congé', Person: 'Agent A', Approval: 'Validé', endDay: -3 }),
    ev(2, '09:00', '18:00', 'Congé', { Category: 'Congé', Person: 'Agent C', Approval: 'Validé', endDay: 6 }),
    ev(14, '09:00', '18:00', 'Congé', { Category: 'Congé', Person: 'Agent D', Approval: 'Demandé', endDay: 25 }),
    ev(21, '09:00', '18:00', 'Congé', { Category: 'Congé', Person: 'Agent F', Approval: 'Validé', endDay: 27 }),
    ev(8, '09:00', '18:00', 'Congé', { Category: 'Congé', Person: 'Agent G', Approval: 'Refusé', endDay: 9 }),
    ev(-2, '09:00', '18:00', 'Maladie', { Category: 'Maladie', Person: 'Agent H', Approval: 'Validé', endDay: 1 }),
    ev(17, '09:00', '18:00', 'Maladie', { Category: 'Maladie', Person: 'Agent B', Approval: 'Validé' }),
    ev(8, '09:00', '18:00', 'Formation', { Category: 'Formation', Person: 'Agent C', Approval: 'Demandé', endDay: 9 }),
    ev(15, '09:00', '18:00', 'Formation', { Category: 'Formation', Person: 'Agent E', Approval: 'Validé', endDay: 16 }),
  ];
  // Le télétravail de chaque semaine (un jour fixe par agent) et des RTT d'une demi-journée.
  for (const week of WEEKS) {
    list.push(ev(weekday(week, 2), '09:00', '18:00', 'Télétravail', { Category: 'Télétravail', Person: 'Agent B', Approval: 'Validé' }));
    list.push(ev(weekday(week, 4), '09:00', '18:00', 'Télétravail', { Category: 'Télétravail', Person: 'Agent E', Approval: 'Validé' }));
    list.push(ev(weekday(week, 1), '09:00', '18:00', 'Télétravail', { Category: 'Télétravail', Person: pick(AGENTS, week + 6), Approval: week > 0 ? 'Demandé' : 'Validé' }));
    list.push(ev(weekday(week, 3), '14:00', '18:00', 'RTT', { Category: 'RTT', Person: pick(AGENTS, week + 3), Approval: week > 1 ? 'Demandé' : 'Validé', HalfDay: true }));
    list.push(ev(weekday(week, 0), '09:00', '12:30', 'RTT', { Category: 'RTT', Person: pick(AGENTS, week + 7), Approval: 'Validé', HalfDay: true }));
  }
  return list;
}

const ROOM_SLOTS = [['09:00', '10:30'], ['11:00', '12:00'], ['14:00', '16:00'], ['16:30', '17:30']];
const BOOKINGS = [
  ['Salle 1', 'Réunion de service', 12], ['Salle 2', 'Jury', 6], ['Amphithéâtre', 'Conférence', 150], ['Vidéoprojecteur', 'Formation interne', null], ['Salle 1', 'Atelier', 20],
  ['Salle 2', 'Entretiens', 3], ['Amphithéâtre', 'Rentrée des étudiants', 220], ['Salle 1', 'Comité', 9], ['Vidéoprojecteur', 'Présentation', null], ['Salle 2', 'Visio avec les partenaires', 8],
];
export function roomEvents() {
  const list = [];
  workdays(-4, 18).forEach((day, i) => {
    for (const [n, slot] of ROOM_SLOTS.entries()) {
      if ((i + n) % 3 === 2) continue;
      const [Resource, Title, Attendees] = pick(BOOKINGS, i * 3 + n);
      const Booking = day < 0 ? 'Confirmée' : pick(['Confirmée', 'Confirmée', 'Demandée', 'Confirmée', 'Annulée'], i + n);
      list.push(ev(day, slot[0], slot[1], Title, { Resource, Booking, Person: pick(['Service A', 'Service B', 'Service C', 'Service D'], i + n), ...(Attendees ? { Attendees } : {}) }));
    }
  });
  return list;
}

const STEP = (Project, Title, day, endDay, Stage, Progress, extra = {}) => ev(day, '09:00', '18:00', Title, { Project, Stage, Progress, endDay, ...extra });
export function projectEvents() {
  return [
    STEP('Portail', 'Cadrage', -21, -15, 'Fait', 100, { Person: 'Service A' }), STEP('Portail', 'Ateliers utilisateurs', -14, -8, 'Fait', 100, { Person: 'Service A' }),
    STEP('Portail', 'Maquettes', -7, 4, 'En cours', 70, { Person: 'Service B', Deliverable: 'https://www.example.org/maquettes' }),
    STEP('Portail', 'Développement', 7, 32, 'À faire', 0, { Person: 'Service C' }), STEP('Portail', 'Recette', 28, 39, 'À faire', 0, { Person: 'Service A' }),
    ev(4, '17:00', '18:00', 'Jalon : maquettes validées', { Project: 'Portail', Stage: 'À faire', Progress: 0 }),
    ev(39, '17:00', '18:00', 'Jalon : mise en ligne', { Project: 'Portail', Stage: 'À faire', Progress: 0 }),
    STEP('Déménagement', 'Inventaire des bureaux', -10, 2, 'Bloqué', 40, { Person: 'Service D' }), STEP('Déménagement', 'Choix du prestataire', -3, 6, 'En cours', 50, { Person: 'Service D' }),
    STEP('Déménagement', 'Plan des nouveaux locaux', 3, 13, 'En cours', 20, { Person: 'Service B' }), STEP('Déménagement', 'Cartons et étiquetage', 21, 25, 'À faire', 0, { Person: 'Service D' }),
    ev(26, '08:00', '18:00', 'Jalon : jour du déménagement', { Project: 'Déménagement', Stage: 'À faire', Progress: 0 }),
    STEP('Formation', 'Recensement des besoins', -14, -4, 'Fait', 100, { Person: 'Service A' }), STEP('Formation', 'Programme', -3, 5, 'En cours', 80, { Person: 'Service C' }),
    STEP('Formation', 'Sessions de formation', 14, 18, 'À faire', 0, { Person: 'Service C' }), STEP('Formation', 'Bilan', 21, 23, 'À faire', 0, { Person: 'Service A' }),
    ev(5, '16:00', '17:00', 'Jalon : programme validé', { Project: 'Formation', Stage: 'En cours', Progress: 0 }),
  ];
}

const SESSIONS = [
  ['Tableur : les bases', 'Bureautique', 'Formateur A', 10, 'Salle info'], ['Animer une réunion', 'Management', 'Formatrice B', 12, 'Salle 2'],
  ['Gestes de premiers secours', 'Sécurité', 'Organisme C', 8, 'Salle 1'], ['Travailler avec Grist', 'Numérique', 'Formateur A', 15, 'Salle info'],
  ['Tableur : aller plus loin', 'Bureautique', 'Formateur A', 10, 'Salle info'], ['Conduire un entretien annuel', 'Management', 'Formatrice B', 10, 'Salle 2'],
  ['Évacuation et incendie', 'Sécurité', 'Organisme C', 20, 'Amphithéâtre'], ['Visio et travail à distance', 'Numérique', 'Formateur D', 12, 'En ligne'],
  ['Écrire des courriels clairs', 'Bureautique', 'Formatrice B', 12, 'Salle 2'], ['Protéger ses données', 'Numérique', 'Formateur D', 15, 'En ligne'],
];
export function trainingEvents() {
  const list = [];
  workdays(-7, 25).forEach((day, i) => {
    if (i % 6 === 5) return;
    const [Title, Topic, Person, Seats, Place] = pick(SESSIONS, i);
    const morning = i % 2 === 0;
    list.push(ev(day, morning ? '09:00' : '14:00', morning ? '12:00' : '17:00', Title, { Topic, Person, Seats, Place, ...(Topic === 'Numérique' ? { Materials: 'https://support.getgrist.com/fr/' } : {}) }));
    if (i % 5 === 1) list.push(ev(day, '09:00', '17:00', pick(SESSIONS, i + 2)[0], { Topic: pick(SESSIONS, i + 2)[1], Person: 'Organisme C', Seats: 8, Place: 'Salle 1' }));
  });
  return list;
}

const PAST = { AgendaLink: 'https://www.example.org/ordre-du-jour', Minutes: 'https://www.example.org/compte-rendu' };
export function boardEvents() {
  const list = [];
  for (const week of WEEKS) {
    const day = weekday(week, 0);
    list.push(ev(day, '09:00', '11:00', 'Comité de direction', { Body: 'Comité de direction', Place: 'Salle du conseil', Person: 'Service direction', ...(day < 0 ? PAST : { AgendaLink: PAST.AgendaLink }) }));
    list.push(ev(weekday(week, 3), '09:00', '10:00', 'Bureau de direction', { Body: 'Comité de direction', Place: 'Bureau 1', Person: 'Service direction', ...(week < 0 ? PAST : {}) }));
    list.push(ev(weekday(week, 3), '14:00', '15:30', pick(['Comité de pilotage du portail', 'Comité de pilotage du déménagement'], week + 1), { Body: 'Comité de pilotage', Place: 'Visio', Person: 'Service A', ...(week < 0 ? PAST : {}) }));
  }
  list.push(ev(10, '14:00', '17:00', 'Conseil d\'administration', { Body: 'Conseil d\'administration', Place: 'Amphithéâtre', Person: 'Service direction', AgendaLink: PAST.AgendaLink }));
  list.push(ev(-11, '14:00', '17:00', 'Conseil d\'administration', { Body: 'Conseil d\'administration', Place: 'Amphithéâtre', Person: 'Service direction', ...PAST }));
  list.push(ev(23, '14:00', '18:00', 'Assemblée générale', { Body: 'Assemblée générale', Place: 'Amphithéâtre', Person: 'Service direction' }));
  list.push(ev(2, '10:00', '12:00', 'Préparation du conseil', { Body: 'Comité de direction', Place: 'Salle du conseil', Person: 'Service direction' }));
  list.push(ev(16, '10:00', '12:00', 'Préparation de l\'assemblée', { Body: 'Comité de direction', Place: 'Salle du conseil', Person: 'Service direction' }));
  list.push(ev(-5, '09:30', '11:30', 'Comité de pilotage annuel', { Body: 'Comité de pilotage', Place: 'Salle 1', Person: 'Service A', ...PAST }));
  return list;
}

const POSTS = [
  ['LinkedIn', 'Annonce de l\'événement'], ['Newsletter', 'Lettre du mois'], ['Site', 'Article : retour en images'], ['LinkedIn', 'Portrait d\'équipe'], ['Presse', 'Communiqué'],
  ['LinkedIn', 'Chiffre de la semaine'], ['Site', 'Actualité du projet'], ['LinkedIn', 'Témoignage d\'un partenaire'], ['Site', 'Agenda du mois'], ['LinkedIn', 'Appel à participation'],
];
export function editorialEvents() {
  const list = [];
  workdays(-10, 20).forEach((day, i) => {
    if (i % 6 === 5) return;
    const [Channel, Title] = pick(POSTS, i);
    const Editorial = day < 0 ? 'Publié' : day < 4 ? 'Validé' : day < 11 ? 'Rédaction' : 'Idée';
    list.push(ev(day, i % 2 ? '12:00' : '10:00', i % 2 ? '12:30' : '10:30', Title, { Channel, Editorial, Person: pick(['Service communication', 'Service A'], i), ...(Editorial === 'Publié' ? { PublishedLink: 'https://www.example.org/publication' } : {}) }));
  });
  list.push(ev(1, '09:00', '09:30', 'Lettre du mois', { Channel: 'Newsletter', Editorial: 'Validé', Person: 'Service communication' }));
  list.push(ev(15, '09:00', '09:30', 'Lettre spéciale', { Channel: 'Newsletter', Editorial: 'Idée', Person: 'Service communication' }));
  return list;
}

export function onCallEvents() {
  const list = [];
  workdays(-4, 18).forEach((day, i) => {
    list.push(ev(day, '08:30', '12:30', 'Accueil', { Duty: 'Accueil', Person: pick(AGENTS, i), Place: 'Hall' }));
    list.push(ev(day, '13:30', '17:30', 'Accueil', { Duty: 'Accueil', Person: pick(AGENTS, i + 3), Place: 'Hall' }));
    if (((day % 7) + 7) % 7 === 2) list.push(ev(day, '09:00', '17:00', 'Permanence', { Duty: 'Permanence', Person: pick(AGENTS, i + 5), Place: 'Bureau 12' }));
  });
  for (const week of WEEKS) list.push(ev(weekday(week, 4), '18:00', '08:00', 'Astreinte', { Duty: 'Astreinte', Person: pick(AGENTS, week + 4), endDay: weekday(week + 1, 0) }));
  return list;
}
