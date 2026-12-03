# Les modèles d'export de l'agenda, au format de Publipostage+

Quatre modèles, un dossier chacun, comme ceux de `templates-gallery/` de Publipostage+ (`pack.json`, `template.html`). Ils sont écrits par `node outils/modeles-publipostage.mjs` (ne pas les modifier à la main) et gardés par `test/modeles-publipostage.test.mjs`. La demande à GFS est dans `GFS-ETAT.md`, section « Demandes à GFS ».

| Modèle | Format | Table de la page | Ce qu'il montre |
| --- | --- | --- | --- |
| `agenda-linkedin-semaine` | 1080 × 1080 px (285,75 mm) | `Calendrier_Agendas` | le nom de l'agenda, puis les événements publiés de la semaine : date et heure, titre, lieu, catégorie |
| `agenda-linkedin-mois` | 1080 × 1350 px (285,75 × 357,19 mm) | `Calendrier_Agendas` | la même chose pour le mois, en plus serré |
| `agenda-pdf-detaille` | A4 | `Calendrier_Events` | une page par événement : catégorie, titre, dates, lieu, organisateur, partenaires, public, thématiques, macro-événement, places, description, lien et QR code d'inscription |
| `agenda-programme` | A4 | `Calendrier_Macros` | le programme d'un macro-événement (la Semaine de l'innovation) : un tableau des événements publiés |

Les couleurs sont celles de la charte de Grist Factory (un seul bleu, des gris) ; une fois copié dans PP+, chacun modifie le modèle comme n'importe quel modèle de PP+.

---

# The calendar's export templates, in Publipostage+ format

Four templates, one folder each, like those in Publipostage+'s `templates-gallery/` (`pack.json`, `template.html`). They are written by `node outils/modeles-publipostage.mjs` (do not edit them by hand) and checked by `test/modeles-publipostage.test.mjs`. The request to GFS is in `GFS-ETAT.md`, section "Demandes à GFS": a LinkedIn image of the week (1080 × 1080 px) and of the month (1080 × 1350 px), a detailed PDF with one page per event, and the programme of a macro-event. Colours follow the Grist Factory charter; once copied into PP+, anyone edits them like any PP+ template.
