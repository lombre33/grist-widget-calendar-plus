// Les lignes de démonstration (hors de Grist) : des dates relatives à aujourd'hui, pour que le calendrier ne s'ouvre jamais sur un mois vide. Rien n'est écrit nulle part.
// Une colonne à choix « Catégorie », décrite comme Grist décrit les siennes, donne au volet de gauche une rubrique à filtrer, et aux cartes et à la Liste leur catégorie ; un lieu
// sur quelques lignes montre la ligne secondaire des cartes.
import { ajouterJours, aujourdhui, debutDeSemaine } from '../kit/js/calendrier/noyau/dates.js';

const CHOICES = {
  Projet: { fill: '#dff5e8', text: '#146c48' },
  Réunion: { fill: '#e3ecfd', text: '#2a5bd7' },
  Jalon: { fill: '#fdf0d5', text: '#8a5a00' },
  Décision: { fill: '#fde3e3', text: '#c53030' },
};

// La colonne de la description, avec ses tâches à cocher (checklist.js).
export const DEMO_DESCRIPTION = { id: 'description', label: 'Description', type: 'Text' };

export const DEMO_ATTRIBUTES = [{ id: 'Categorie', label: 'Catégorie', type: 'Choice', choices: Object.entries(CHOICES).map(([value, style]) => ({ value, ...style })) }];

// Un macro-événement de démonstration (macros.js) : la colonne « Temps fort », une Référence vers une table datée, et sa seule macro, la Semaine de l'innovation.
export const DEMO_MACRO_COLUMN = { id: 'TempsFort', label: 'Temps fort', type: 'Ref:TempsForts', target: 'TempsForts' };
export function demoMacros(now) {
  const monday = debutDeSemaine(aujourdhui(now));
  return [{ colId: DEMO_MACRO_COLUMN.id, label: DEMO_MACRO_COLUMN.label, items: [{ id: 1, name: 'Semaine de l\'innovation', start: ajouterJours(monday, 14), end: ajouterJours(monday, 18), place: 'Bordeaux' }] }];
}

export const demoColor = choice => (CHOICES[choice] ? { fond: CHOICES[choice].fill, texte: CHOICES[choice].text } : undefined);

export function demoRows(now) {
  const monday = debutDeSemaine(aujourdhui(now));
  const day = n => ajouterJours(monday, n);
  const rows = [
    { id: 1, titre: 'Rédiger le cahier des charges', debut: day(-2), fin: day(2), Categorie: 'Projet', description: 'Étapes :\n- [x] Recueillir les besoins\n- [ ] Rédiger la première version\n- [ ] Faire relire' },
    { id: 2, titre: 'Arbitrage budget', debut: day(1), Categorie: 'Jalon', lieu: 'Salle du conseil' },
    { id: 3, titre: 'Point d\'équipe', debut: `${day(1)}T09:30`, fin: `${day(1)}T10:30`, Categorie: 'Réunion', lieu: 'Salle 2' },
    { id: 4, titre: 'Atelier maquettes', debut: `${day(1)}T10:00`, fin: `${day(1)}T12:00`, Categorie: 'Réunion', lieu: 'Visio' },
    { id: 5, titre: 'Choix de l\'hébergeur', debut: day(8), Categorie: 'Décision' },
    { id: 6, titre: 'Charte graphique', debut: day(10), fin: day(12), Categorie: 'Projet' },
    { id: 7, titre: 'Tests utilisateurs', debut: day(16) },
    { id: 8, titre: 'À planifier : revue de contenu', Categorie: 'Projet' },
    { id: 9, titre: 'À planifier : sauvegarde' },
    { id: 10, titre: 'Conférence d\'ouverture', debut: `${day(14)}T09:00`, fin: `${day(14)}T10:30`, Categorie: 'Réunion', lieu: 'Amphithéâtre', TempsFort: 1 },
    { id: 11, titre: 'Hackathon', debut: day(16), fin: day(17), Categorie: 'Projet', TempsFort: 1 },
  ];
  return rows.map(row => (CHOICES[row.Categorie] ? { ...row, couleur: demoColor(row.Categorie) } : row));
}

// Une ligne de démonstration telle que le module la lit : sa catégorie est la valeur de la colonne « Catégorie ».
export const demoLine = row => ({ ...row, categorie: row.Categorie ?? '' });
