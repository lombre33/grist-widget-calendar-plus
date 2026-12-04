// Les modèles de calendrier (demande du porteur du 03/12 : « des templates, avec les attributs, pour différents cas d'usage », proposition dans le doc « Calendar+ : modèles de
// calendrier »). Un modèle n'a pas de table à lui (le porteur : « rationaliser le nombre de tables ») : il crée un agenda de `Calendrier_Agendas`, ajoute à la table commune
// `Calendrier_Events` les colonnes qui lui manquent (une colonne déjà là sert à tous), et garde dans la colonne `Settings` de l'agenda les champs qu'il montre, son profil
// d'affichage et sa vue d'ouverture (choix du porteur du 03/12). Les exemples sont facultatifs (« avec et sans données »). Données pures : aucun Grist, aucun DOM.
import { EVENTS_PROFILE } from '../ui/profile.js';
import { MACROS_TABLE } from '../grist/macros.js';
import { PUI_EVENTS, PUI_MACROS } from './pui-data.js';
import { OTHER_TEMPLATES } from './others.js';
import { VALIDATED } from '../moderation/moderation-model.js';

const choice = (value, fill = null, text = null) => ({ value, fill, text });

// Des réponses d'exemple pendant la Semaine de l'innovation : des adresses de services (jamais une personne), calculées sans hasard, pour que la fiche montre des comptes.
const SERVICES = ['communication@exemple.fr', 'valorisation@exemple.fr', 'accueil@exemple.fr', 'doctorants@exemple.fr', 'partenariats@exemple.fr'];
function withAnswers(event, index) {
  if (event.day < 0 || event.day > 4) return event;
  const going = SERVICES.slice(0, 1 + (index % 4));
  return { ...event, Participation_Going: going.join('\n'), ...(index % 3 === 0 ? { Participation_Maybe: SERVICES[4] } : {}) };
}

// Le modèle de la maquette : l'agenda des événements innovation du PUI.
const PUI = {
  id: 'evenements-innovation',
  name: { fr: 'Agenda d\'événements innovation', en: 'Innovation events calendar' },
  description: { fr: 'Conférences, ateliers et salons d\'un réseau : catégories, thématiques, publics, organisateurs, macro-événements et inscription.',
    en: 'A network\'s talks, workshops and fairs: categories, themes, audiences, organisers, macro-events and registration.' },
  tags: [{ fr: 'événement', en: 'event' }, { fr: 'innovation', en: 'innovation' }, { fr: 'agenda partagé', en: 'shared calendar' }, { fr: 'communication', en: 'communication' }],
  columns: [
    { id: 'Category', type: 'Choice', choices: [choice('Atelier', '#E3ECFD', '#2A5BD7'), choice('Conférence', '#F3E8FF', '#7E22CE'), choice('Table ronde', '#FDF0D5', '#8A5A00'),
      choice('Visite', '#DFF5E8', '#146C48'), choice('Webinaire', '#E0F2FE', '#0369A1'), choice('Salon', '#FDE3E3', '#C53030'), choice('Afterwork', '#FCE7F3', '#BE185D')] },
    { id: 'Themes', type: 'ChoiceList', choices: ['Industrie', 'Pédagogie', 'Entrepreneuriat', 'Numérique', 'Créativité', 'Transition écologique', 'IA', 'Valorisation', 'Santé',
      'Partenariats', 'Financement', 'Spatial', 'Culture scientifique'].map(v => choice(v)) },
    { id: 'Audience', type: 'ChoiceList', choices: ['Recherche', 'Entreprises', 'Pédagogie', 'Étudiants', 'Personnels', 'Grand public'].map(v => choice(v)) },
    { id: 'Organizer', type: 'Choice', choices: [...new Set(PUI_EVENTS.map(e => e.Organizer))].sort((a, b) => a.localeCompare(b, 'fr')).map(v => choice(v)) },
    { id: 'Partners', type: 'ChoiceList', choices: [...new Set(PUI_EVENTS.flatMap(e => e.Partners ?? []))].sort((a, b) => a.localeCompare(b, 'fr')).map(v => choice(v)) },
    { id: 'Macro', type: `Ref:${MACROS_TABLE}` },
    { id: 'Status', type: 'Choice', choices: [choice('Proposé', '#FDF0D5', '#8A5A00'), choice(VALIDATED, '#E3ECFD', '#2A5BD7'), choice('Publié', '#DFF5E8', '#146C48'),
      choice('Refusé', '#FDE3E3', '#C53030')] },
    { id: 'Registration', type: 'Text', widget: 'HyperLink' },
    { id: 'Seats', type: 'Numeric' },
  ],
  // Comme la maquette cible (canvas « Agenda PUI » du 03/12) : la Semaine en cartes ; au volet, les macro-événements puis Catégorie, Organisateur et Public ; la fiche dans son
  // ordre ; le récap montré.
  settings: { fields: ['Category', 'Organizer', 'Partners', 'Audience', 'Macro', 'Seats', 'Status', 'Registration', 'Themes'], side: ['Macro', 'Category', 'Organizer', 'Audience'],
    ui: EVENTS_PROFILE.filter(key => key !== 'recap'), view: 'semaine', mode: 'evenements',
    // « Proposer un événement » et « À modérer » (maquette cible) : un événement créé naît « Proposé » ; « Publier » et « Refuser » écrivent Status. Le circuit en deux étapes
    // (choix du porteur du 04/12, 11 h 42) : l'établissement (l'organisateur) valide, puis l'administration publie.
    moderation: { column: 'Status', proposed: 'Proposé', published: 'Publié', refused: 'Refusé', validated: VALIDATED, establishment: 'Organizer' } },
  // L'Action de la maquette (retour du porteur du 03/12 : « il me manque la partie Action ») : chacun dit s'il vient, depuis la fiche ; les réponses vont dans la ligne de
  // l'événement (responses.js), identifiants anglais, libellés dans la langue de l'app.
  actions: [{ id: 'Participation', label: { fr: 'Participation', en: 'Attendance' },
    choices: [{ id: 'Going', fr: 'Je participe', en: 'Going' }, { id: 'Maybe', fr: 'Peut-être', en: 'Maybe' }] }],
  examples: () => ({ events: PUI_EVENTS.map(withAnswers), macros: PUI_MACROS }),
};

// « Vierge » : l'agenda tel que « Nouvel agenda » le crée, sans rien de plus.
export const BLANK = { id: 'vierge', name: { fr: 'Agenda vierge', en: 'Blank calendar' }, description: { fr: 'Titre, début, fin, catégorie, lieu, personne, description.', en: 'Title, start, end, category, place, person, description.' },
  tags: [], columns: [], settings: null, examples: () => ({ events: [], macros: [] }) };

export const CALENDAR_TEMPLATES = [BLANK, PUI, ...OTHER_TEMPLATES];
export const templateById = id => CALENDAR_TEMPLATES.find(template => template.id === id) ?? null;
