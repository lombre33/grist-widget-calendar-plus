// Génère le catalogue des modèles pour « Nouveau › Depuis un modèle » de GFS (contrats 5.4, point 13) depuis app/templates/catalog.js, la seule source : `modeles/modeles.json`.
// Ce qu'un outil génère est commité ; GFS range ce fichier et ses vignettes dans son dossier `modeles/calendrier/` (demande dans GFS-ETAT.md). À lancer après chaque changement
// d'un modèle : node outils/modeles.mjs
// Le modèle vierge n'y est pas : c'est « Nouveau › Agenda ». Les vignettes (240 × 320, WebP, 12 Ko au plus) viennent d'un vrai Grist : test/grist/essais-modeles.cjs.
import { writeFileSync } from 'node:fs';
import { CALENDAR_TEMPLATES, BLANK } from '../app/templates/catalog.js';
import { AGENDA_KIND } from '../app/grist/agenda-files.js';

export function catalogue() {
  return CALENDAR_TEMPLATES.filter(template => template !== BLANK).map(template => ({
    id: template.id, type: AGENDA_KIND, nom: template.name, description: template.description, etiquettes: template.tags, vignette: `${template.id}.webp`, tables: true,
  }));
}

export const texte = () => `${JSON.stringify(catalogue(), null, 2)}\n`;

if (import.meta.url === `file://${process.argv[1]}`) writeFileSync(new URL('../modeles/modeles.json', import.meta.url), texte());
