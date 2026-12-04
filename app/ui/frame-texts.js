// Les phrases du cadre commun des fenêtres (app/ui/frame.js, refonte du 04/12/2026) : sous le titre, ce que fait la fenêtre ; dans le pied, la règle d'écriture (« Chaque case
// s'applique tout de suite », « Rien n'est écrit avant… », « Lecture seule ») ; et la question avant de perdre une saisie. Français et anglais, vouvoiement.
export const FRAME_TEXTS = {
  'win.askBack': { fr: 'Revenir', en: 'Go back' },
  'ui.sub': { fr: 'Choisissez ce que la page montre ou cache : par vous seul, ou par tous.', en: 'Choose what the page shows or hides: for you alone, or for everyone.' },
  'ui.cardSub': { fr: 'Choisissez ce que montre la fiche d\'un événement : par vous seul, ou par tous.', en: 'Choose what an event card shows: for you alone, or for everyone.' },
  'ui.note': { fr: 'Chaque case s\'applique tout de suite.', en: 'Each box applies at once.' },
  'mod.sub': { fr: 'Publiez ou refusez les événements proposés, et choisissez le circuit de validation.', en: 'Publish or refuse the proposed events, and choose the approval circuit.' },
  'mod.note': { fr: 'Chaque décision est écrite tout de suite, et « Annuler » la défait.', en: 'Each decision is written at once, and "Undo" reverses it.' },
  'keys.sub': { fr: 'Les touches de Calendrier+, par groupe.', en: 'The Calendar+ keys, by group.' },
  'keys.note': { fr: 'Lecture seule.', en: 'Read only.' },
  'export.sub': { fr: 'Choisissez la période, puis le format du fichier.', en: 'Choose the period, then the file format.' },
  'export.note': { fr: 'Les événements ne sont pas modifiés.', en: 'Events are not modified.' },
  'feeds.sub': { fr: 'Lisez d\'autres agendas par leur lien, sans les copier dans la table.', en: 'Read other calendars through their link, without copying them into the table.' },
  'feeds.note': { fr: 'Chaque ajout ou retrait est écrit tout de suite.', en: 'Each addition or removal is written at once.' },
  'feeds.askClose': { fr: 'Fermer sans ajouter ce lien ?', en: 'Close without adding this link?' },
  'feeds.askDiscard': { fr: 'Fermer sans ajouter', en: 'Close without adding' },
  'admins.sub': { fr: 'Qui peut régler les attributs, l\'affichage et la modération de cet agenda.', en: 'Who can set this calendar\'s attributes, display and moderation.' },
  'trash.sub': { fr: 'Les événements mis à la corbeille : restaurez-les, ou supprimez-les pour de bon.', en: 'Events moved to the trash: restore them, or delete them for good.' },
  'agenda.sub': { fr: 'Choisissez un modèle et nommez l\'agenda.', en: 'Choose a template and name the calendar.' },
  'agenda.note': { fr: 'Rien n\'est écrit avant « Créer l\'agenda ».', en: 'Nothing is written before "Create the calendar".' },
  'agenda.askClose': { fr: 'Fermer sans créer l\'agenda ?', en: 'Close without creating the calendar?' },
  'agenda.askDiscard': { fr: 'Fermer sans créer', en: 'Close without creating' },
};
