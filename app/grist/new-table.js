// « Créer la table Événements » (choix du porteur du 01/12 : sans table qui convienne, la fenêtre « Colonnes et attributs » la propose, au seul clic, avec Annuler) : la table, ses sept
// colonnes de données (Titre, Début, Fin, Catégorie, Lieu, Personne, Description : celle-ci depuis le 02/12, pour les tâches à cocher), nommées dans la langue de l'interface pour que la reconnaissance les relie seule. Aucune formule, aucune ligne,
// aucune valeur inventée (la Catégorie n'a pas de choix : la personne les pose dans Grist). Pur : aucun Grist, aucun DOM.
import { accepts } from './mapping.js';

export const NEW_TABLE = Object.freeze({
  fr: { table: 'Evenements', columns: [['Titre', 'Titre', 'Text'], ['Debut', 'Début', 'DateTime'], ['Fin', 'Fin', 'DateTime'], ['Categorie', 'Catégorie', 'Choice'], ['Lieu', 'Lieu', 'Text'],
    ['Personne', 'Personne', 'Text'], ['Description', 'Description', 'Text']] },
  en: { table: 'Events', columns: [['Title', 'Title', 'Text'], ['Start', 'Start', 'DateTime'], ['End', 'End', 'DateTime'], ['Category', 'Category', 'Choice'], ['Place', 'Place', 'Text'],
    ['Person', 'Person', 'Text'], ['Description', 'Description', 'Text']] },
});

const plan = language => NEW_TABLE[String(language ?? '').slice(0, 2)] ?? NEW_TABLE.fr;

// Une table convient quand une de ses colonnes peut être le Titre et une autre le Début (les deux rôles obligatoires).
export const suits = (columns = []) => columns.some(column => accepts('title', column)) && columns.some(column => accepts('start', column));

// Ce que la fenêtre propose : { table, needed, reason }. `needed` : aucune table du document ne convient (la fenêtre le dit) ; `reason` : pourquoi le bouton est grisé (une clé de
// texte), ou null. `tables` : { [tableId]: { columns } } (model.js).
export function newTableOffer(tables = {}, language = 'fr') {
  const { table } = plan(language);
  const needed = !Object.values(tables).some(t => suits(t.columns));
  const taken = Object.keys(tables).some(id => id.toLowerCase() === table.toLowerCase());
  return { table, needed, reason: taken ? 'col.new.exists' : null };
}

// « Ajouter une colonne « Début » » à une table qui a un titre et pas de date (audit de l'interface du 23/12/2026 : la fenêtre renvoyait la personne dans Grist) : la même colonne que
// celle de la table Événements, vide ; les lignes attendent alors dans « Sans date », d'où elles se glissent sur un jour.
export function startColumn(language = 'fr') {
  const [id, label] = plan(language).columns.find(([, , type]) => type === 'DateTime');
  return { id, label };
}
export function startColumnAction(tableId, language = 'fr', zone = 'UTC') {
  const { id, label } = startColumn(language);
  return ['AddColumn', tableId, id, { type: `DateTime:${zone}`, label, isFormula: false }];
}

// L'action de Grist : `AddTable` (la table et sa page, comme le bouton « Ajouter une table » de Grist). Début et Fin gardent l'heure, dans le fuseau donné (celui du navigateur).
export function newTableAction(language = 'fr', zone = 'UTC') {
  const { table, columns } = plan(language);
  return ['AddTable', table, columns.map(([id, label, type]) => ({ id, label, type: type === 'DateTime' ? `DateTime:${zone}` : type, isFormula: false }))];
}
