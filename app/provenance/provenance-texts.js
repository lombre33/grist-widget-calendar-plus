// Les textes de « Créé par » et « Mis à la corbeille par » (app/provenance/), en français (vouvoiement) et en anglais ensemble ; app/texts.js les reprend.
export const PROVENANCE_TEXTS = {
  'provenance.createdBy': { fr: 'Créé par {who}', en: 'Created by {who}' },
  'provenance.deletedBy': { fr: 'Mis à la corbeille par {who}', en: 'Moved to the trash by {who}' },
  // La première fois dans un agenda d'avant la 0.67.0 : l'avis dit la colonne ajoutée.
  'done.createAgendaNew': { fr: '« {title} » ajouté à l\'agenda « {table} » (colonne « {column} » ajoutée : l\'administration de l\'agenda voit qui crée chaque événement)',
    en: '"{title}" added to the "{table}" calendar ("{column}" column added: the calendar\'s administrators see who creates each event)' },
  'trash.movedNewBy': { fr: '« {title} » mis à la corbeille (colonnes « {column} » et « {by} » ajoutées à la table {table})',
    en: '"{title}" moved to the trash ("{column}" and "{by}" columns added to the {table} table)' },
};
