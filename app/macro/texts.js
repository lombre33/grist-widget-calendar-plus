// Les textes des macro-événements (« Nouvel attribut › Macro-événement », le bandeau), en français et en anglais ensemble ; app/texts.js les reprend.
export const MACRO_TEXTS = {
  'attr.tpl.macro': { fr: 'Macro', en: 'Macro' },
  'attr.tpl.macro.desc': { fr: 'Regroupe des événements sous un temps fort (une Semaine de l\'innovation) : un bandeau et un saut à ses dates. Devient une rubrique de filtres à gauche.',
    en: 'Groups events under a highlight (an Innovation Week): a banner and a jump to its dates. Becomes a filter section on the left.' },
  'attr.type.Ref': { fr: 'Référence', en: 'Reference' },
  'attr.tpl.macro.name': { fr: 'Macro-événement', en: 'Macro-event' },
  'attr.summaryMacro': { fr: 'Calendrier+ va créer la table {macros} (Nom, Début, Fin, Lieu) et sa page, puis la colonne {name} (Référence vers {macros}) dans la table {table}. Vous pourrez annuler.',
    en: 'Calendar+ will create the table {macros} (Name, Start, End, Place) and its page, then the column {name} (Reference to {macros}) in the table {table}. You can undo it.' },
  'attr.summaryMacroMore': { fr: 'Calendrier+ va créer la colonne {name} (Référence vers {macros}, qui montre le nom) dans la table {table}, et rien d\'autre. Vous pourrez annuler.',
    en: 'Calendar+ will create the column {name} (Reference to {macros}, showing Name) in the table {table}, and nothing else. You can undo it.' },
  'attr.reason.macrosOther': { fr: 'La table Calendrier_Macros de ce document n\'a pas les colonnes Nom (Name, texte) et Début (Start, date) : Calendrier+ n\'y touche pas.',
    en: 'This document\'s Calendrier_Macros table lacks the columns Name (text) and Start (date): Calendar+ leaves it alone.' },
  'attr.createdMacro': { fr: 'Macro-événement « {name} » créé dans la table {table} : ajoutez vos temps forts dans la table Calendrier_Macros, puis rattachez-y les événements.',
    en: 'Macro-event "{name}" created in the table {table}: add your highlights to the Calendrier_Macros table, then link events to them.' },
  'macro.banner': { fr: '{label} : {name}', en: '{label}: {name}' },
  'macro.clear': { fr: 'Voir tous les événements', en: 'Show all events' },
  'macro.clearOf': { fr: 'Voir tous les événements, sans le filtre {name}', en: 'Show all events, without the {name} filter' },
};
