// Les textes des événements périodiques (app/repeat/), en français (vouvoiement) et en anglais ensemble ; app/texts.js les reprend. Les gestes se disent au participe : l'avis
// d'Annuler les reprend (« Annulé : … »). Les noms des répétitions viennent de CHOIX_DE_REPETITION (le kit) (les mêmes que les choix de la colonne créée).
import { CHOIX_DE_REPETITION } from '../../kit/js/calendrier/noyau/repetitions.js';

export const REPEAT_TEXTS = {
  'repeat.label': { fr: 'Répéter', en: 'Repeat' },
  'repeat.none': { fr: 'Ne se répète pas', en: 'Does not repeat' },
  ...Object.fromEntries(CHOIX_DE_REPETITION.map(choice => [`repeat.${choice.key}`, { fr: choice.fr, en: choice.en }])),
  'repeat.until': { fr: 'Jusqu\'au', en: 'Until' },
  'repeat.untilApply': { fr: 'Appliquer', en: 'Apply' },
  'repeat.forever': { fr: 'Sans fin', en: 'No end' },
  'repeat.untilPick': { fr: 'Choisissez d\'abord le dernier jour de la répétition.', en: 'Pick the last day of the repetition first.' },
  'repeat.summaryUntil': { fr: '{rule}, jusqu\'au {date}', en: '{rule}, until {date}' },
  'repeat.unknown': { fr: '« {text} » : répétition non reconnue, l\'événement se montre une fois', en: '"{text}": repetition not recognised, the event shows once' },
  'repeat.series': { fr: 'Vaut pour toute la série, qui commence le {date}.', en: 'Applies to the whole series, which starts on {date}.' },
  'repeat.set': { fr: '« {title} » se répète : {rule}', en: '"{title}" repeats: {rule}' },
  'repeat.setNew': { fr: '« {title} » se répète : {rule} (colonne « {column} » ajoutée à la table {table})', en: '"{title}" repeats: {rule} ("{column}" column added to the {table} table)' },
  'repeat.cleared': { fr: '« {title} » ne se répète plus', en: '"{title}" no longer repeats' },
  'repeat.clearedNew': { fr: '« {title} » ne se répète plus', en: '"{title}" no longer repeats' },
  'repeat.untilSet': { fr: '« {title} » se répète jusqu\'au {date}', en: '"{title}" repeats until {date}' },
  'repeat.untilSetNew': { fr: '« {title} » se répète jusqu\'au {date} (colonne « {column} » ajoutée à la table {table})', en: '"{title}" repeats until {date} ("{column}" column added to the {table} table)' },
  'repeat.untilCleared': { fr: '« {title} » se répète sans fin', en: '"{title}" repeats with no end' },
  'repeat.untilClearedNew': { fr: '« {title} » se répète sans fin', en: '"{title}" repeats with no end' },
  'repeat.trashed': { fr: '« {title} » et ses répétitions mis à la corbeille', en: '"{title}" and its repetitions moved to the trash' },
  'repeat.formula': { fr: 'La colonne de la répétition de cette table est une formule : Calendrier+ ne peut pas y écrire. Faites-en une colonne de données dans Grist.',
    en: 'This table\'s repeat column is a formula: Calendar+ cannot write to it. Make it a data column in Grist.' },
  'repeat.untilFormula': { fr: 'La colonne de fin de la répétition est une formule : Calendrier+ ne peut pas y écrire. Faites-en une colonne de données dans Grist.',
    en: 'The repeat-until column is a formula: Calendar+ cannot write to it. Make it a data column in Grist.' },
  'repeat.needRule': { fr: 'Choisissez d\'abord une répétition.', en: 'Choose a repetition first.' },
  'repeat.noDate': { fr: 'Un événement sans date ne se répète pas : placez-le d\'abord sur un jour.', en: 'An event without a date cannot repeat: place it on a day first.' },
  'repeat.postpone': { fr: 'Une occurrence ne se reporte pas seule : glissez-la pour déplacer toute la série, ou reportez le premier événement.',
    en: 'An occurrence cannot be postponed on its own: drag it to move the whole series, or postpone the first event.' },
};
