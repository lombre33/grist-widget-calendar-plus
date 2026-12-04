// Le nom d'une ligne citée qui n'en a pas (recette du 04/12, point 20 : « #12 » ne disait rien à la personne) : « Sans nom (ligne 12) », dans la langue de l'app. Le numéro reste,
// pour distinguer deux lignes sans nom. La langue vient de l'app (main.js : setUnnamedLanguage) ; pur sinon, aucun DOM.
const WORDS = {
  fr: { row: id => `Sans nom (ligne ${id})`, agenda: id => `Agenda sans nom (n° ${id})` },
  en: { row: id => `Untitled (row ${id})`, agenda: id => `Untitled calendar (no. ${id})` },
};
let language = () => 'fr';

export const setUnnamedLanguage = read => { language = typeof read === 'function' ? read : () => read; };
const words = lang => WORDS[(lang ?? language()) === 'en' ? 'en' : 'fr'];
export const unnamed = (id, lang) => words(lang).row(id);
export const unnamedAgenda = (id, lang) => words(lang).agenda(id);
