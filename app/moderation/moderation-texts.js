// Les textes de la modération (app/moderation/), en français (vouvoiement) et en anglais ensemble ; app/texts.js les reprend. Les gestes se disent au participe : l'avis d'Annuler
// les reprend (« Annulé : … »).
export const MODERATION_TEXTS = {
  'mod.bar': { fr: 'À modérer', en: 'To review' },
  'mod.barTip': { fr: 'À modérer : {count} événement(s) proposé(s)', en: 'To review: {count} proposed event(s)' },
  'mod.title': { fr: 'À modérer', en: 'To review' },
  'mod.intro': { fr: 'Les événements proposés dans l\'agenda « {name} » attendent une décision. « Publier » et « Refuser » écrivent leur statut dans la colonne « {column} » ; c\'est Grist qui décide qui peut le faire.',
    en: 'Events proposed in the "{name}" calendar are waiting for a decision. "Publish" and "Decline" write their status in the "{column}" column; Grist decides who can do it.' },
  'mod.empty': { fr: 'Rien à modérer : aucun événement proposé n\'attend.', en: 'Nothing to review: no proposed event is waiting.' },
  'mod.list': { fr: 'Événements proposés', en: 'Proposed events' },
  'mod.view': { fr: 'Voir', en: 'View' },
  'mod.viewTip': { fr: 'Voir « {title} » dans le calendrier', en: 'Show "{title}" in the calendar' },
  'mod.publish': { fr: 'Publier', en: 'Publish' },
  'mod.publishTip': { fr: 'Publier « {title} » : son statut devient « {value} »', en: 'Publish "{title}": its status becomes "{value}"' },
  'mod.refuse': { fr: 'Refuser', en: 'Decline' },
  'mod.refuseTip': { fr: 'Refuser « {title} » : son statut devient « {value} »', en: 'Decline "{title}": its status becomes "{value}"' },
  'mod.published': { fr: '« {title} » publié', en: '"{title}" published' },
  'mod.refused': { fr: '« {title} » refusé', en: '"{title}" declined' },
  'mod.proposedHint': { fr: 'Il est proposé : il attend qu\'on le publie (« À modérer »).', en: 'It is proposed: it waits to be published ("To review").' },
  'moderation.none': { fr: 'Cet agenda n\'a pas de modération (ou sa colonne de statut a changé).', en: 'This calendar has no review step (or its status column changed).' },
};
