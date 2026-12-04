// Les idées d'Antoine du 02/12/2026 dans un vrai navigateur, sur la démonstration : les tâches de la description cochées dans la fiche (avec Annuler), « Reporter » et
// « Exporter en .ics » (un vrai fichier téléchargé). Dans Grist, les mêmes gestes se mesurent dans le labo (test/grist/essais.cjs).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { demarrer } from './banc.mjs';

let banc;
before(async () => { banc = await demarrer(); });
after(async () => { await banc?.arreter(); });

async function avecLaPage(options, essai) {
  const page = await banc.ouvrir(options);
  try {
    await essai(page);
    assert.deepEqual(page.erreurs, []);
  } finally {
    await page.contexte.close();
  }
}

const ouvrirFiche = async (page, titre) => {
  await page.locator('#calendar').getByText(titre, { exact: true }).first().click();
  return page.locator('.app-bubble[role="dialog"]');
};

test('la fiche montre la description et ses tâches ; cocher l\'écrit, l\'avis le dit, et Annuler la décoche', async () => {
  await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
    let fiche = await ouvrirFiche(page, 'Rédiger le cahier des charges');
    const notes = fiche.locator('.app-bubble-notes');
    assert.equal(await notes.locator('.app-bubble-tasks-count').innerText(), '1 sur 3 tâches faites');
    assert.equal(await notes.locator('.app-bubble-note').innerText(), 'Étapes :');
    const cases = notes.locator('input[type="checkbox"]');
    assert.deepEqual(await cases.evaluateAll(list => list.map(c => c.checked)), [true, false, false]);
    await notes.getByText('Rédiger la première version').click();
    await page.getByText('Tâche cochée dans « Rédiger le cahier des charges »').waitFor();
    assert.equal(await cases.nth(1).isChecked(), true);
    await page.keyboard.press('Escape');
    await page.locator('#app-undo').click();
    await page.getByText('Annulé : Tâche cochée dans « Rédiger le cahier des charges »').waitFor();
    fiche = await ouvrirFiche(page, 'Rédiger le cahier des charges');
    assert.deepEqual(await fiche.locator('.app-bubble-notes input').evaluateAll(list => list.map(c => c.checked)), [true, false, false]);
    assert.equal(await fiche.locator('.app-bubble-notes').getAttribute('aria-label'), 'Description et tâches');
  });
});

test('« Reporter » : trois pastilles et un jour au choix ; « +1 semaine » déplace l\'événement, heure gardée, et Annuler le remet', async () => {
  await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
    await page.keyboard.press('s');
    let fiche = page.locator('.app-bubble[role="dialog"]');
    await page.locator('.cal-bloc:not(.cal-fantome)').filter({ hasText: 'Point d\'équipe' }).click();
    const ligne = fiche.locator('.app-bubble-postpone');
    const ouvrir = ligne.locator('.app-fold-toggle');
    assert.equal(await ouvrir.getAttribute('aria-expanded'), 'false', 'repliée par défaut (retour du 03/12 : elle prenait un tiers de la fiche)');
    assert.equal(await ligne.locator('[data-postpone="week"]').isVisible(), false);
    await ouvrir.click();
    assert.equal(await ouvrir.getAttribute('aria-expanded'), 'true');
    assert.deepEqual(await ligne.locator('.app-chip').allInnerTexts(), ['Demain', 'Lundi prochain', '+1 semaine', 'OK']);
    await ligne.locator('[data-postpone="date"]').click();
    assert.equal(await fiche.locator('.app-bubble-reason').innerText(), 'Choisissez d\'abord un jour.', 'sans jour choisi, OK dit pourquoi');
    await ligne.locator('[data-postpone="week"]').click();
    assert.equal(await fiche.count(), 0, 'la fiche se ferme');
    await page.getByText(/« Point d'équipe » déplacé au .*9.h.30/).waitFor();
    const bloc = page.locator('.cal-bloc:not(.cal-fantome)').filter({ hasText: 'Point d\'équipe' });
    assert.equal(await bloc.count(), 0, 'il a quitté la semaine montrée');
    await page.locator('#app-undo').click();
    await bloc.waitFor();
  });
});

test('« Exporter en .ics » (roue) : un vrai fichier téléchargé, avec les événements datés de la démonstration', async () => {
  await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
    await page.locator('#app-settings').click();
    const ligne = page.locator('#app-settings-menu [data-id="export"]');
    assert.notEqual(await ligne.getAttribute('aria-disabled'), 'true');
    const [telechargement] = await Promise.all([page.waitForEvent('download'), ligne.click()]);
    assert.match(telechargement.suggestedFilename(), /\.ics$/);
    const texte = await readFile(await telechargement.path(), 'utf8');
    assert.ok(texte.startsWith('BEGIN:VCALENDAR\r\n'));
    assert.equal((texte.match(/BEGIN:VEVENT/g) ?? []).length, 9, 'neuf événements datés (dont les deux de la Semaine de l\'innovation), les deux « Sans date » laissés');
    assert.ok(texte.includes('SUMMARY:Point d\'équipe'));
    await page.getByText('9 événement(s) exporté(s) ; 2 sans date laissé(s) de côté').waitFor();
  });
});

test('700 × 400 : la fiche avec ses tâches et « Reporter » tient dans le cadre (elle défile ; trop haute pour passer sous la barre, elle monte en haut, comme les autres bulles)', async () => {
  await avecLaPage({ langue: 'en-GB' }, async page => {
    const fiche = await ouvrirFiche(page, 'Rédiger le cahier des charges');
    assert.equal(await fiche.locator('.app-bubble-tasks-count').innerText(), '1 of 3 tasks done');
    assert.equal(await fiche.locator('.app-bubble-postpone .app-fold-label').innerText(), 'Postpone');
    await fiche.locator('.app-bubble-postpone .app-fold-toggle').click();
    // La fiche se replace à l'image suivante (ResizeObserver de popover.js) : on attend qu'elle tienne, au plus une seconde.
    const tient = b => b && b.x >= 0 && b.x + b.width <= 700 && b.y >= 0 && b.y + b.height <= 400;
    let b = await fiche.boundingBox();
    for (let i = 0; i < 20 && !tient(b); i += 1) { await page.waitForTimeout(50); b = await fiche.boundingBox(); }
    assert.ok(tient(b), JSON.stringify(b));
    await fiche.locator('[data-postpone="tomorrow"]').scrollIntoViewIfNeeded();
    assert.ok(await fiche.locator('[data-postpone="tomorrow"]').isVisible(), 'on atteint « Reporter » en faisant défiler la fiche');
  });
});

const ficheDuBloc = async (page, titre) => {
  await page.locator('.cal-bloc:not(.cal-fantome)').filter({ hasText: titre }).first().click();
  return page.locator('.app-bubble[role="dialog"]');
};

test('l\'épingle garde « Reporter » ouvert sur la fiche suivante ; désépinglé, il revient replié ', async () => {
  await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
    await page.keyboard.press('s');
    let fiche = await ficheDuBloc(page, 'Point d\'équipe');
    const epingle = fiche.locator('.app-bubble-postpone .app-fold-pin');
    assert.equal(await epingle.getAttribute('aria-pressed'), 'false');
    assert.equal(await epingle.getAttribute('aria-label'), 'Épingler « Reporter » : ouvert sur toutes les fiches');
    await epingle.click();
    assert.equal(await fiche.locator('.app-bubble-postpone .app-fold-toggle').getAttribute('aria-expanded'), 'true', 'épinglée, elle s\'ouvre');
    await page.keyboard.press('Escape');
    fiche = await ficheDuBloc(page, 'Point d\'équipe');
    assert.equal(await fiche.locator('.app-bubble-postpone .app-fold-toggle').getAttribute('aria-expanded'), 'true', 'la fiche suivante l\'a ouverte');
    await fiche.locator('.app-bubble-postpone .app-fold-pin').click();
    await page.keyboard.press('Escape');
    fiche = await ficheDuBloc(page, 'Point d\'équipe');
    assert.equal(await fiche.locator('.app-bubble-postpone .app-fold-toggle').getAttribute('aria-expanded'), 'false');
  });
});

// La fiche telle que Grist la donne (mise en page D, choix du porteur du 03/12) : un Tag « Niveau » (Choix multiple) dans l'encadré, une ligne « Organisateur », deux Actions
// (« Participe » à trois choix, « Je viens » à un seul), un lien et « Modifier ». Un hôte d'essai garde ce que la fiche écrit et rend la ligne relue.
async function ficheAvecTag(page, { disabled = false, answerDisabled = false } = {}) {
  await page.evaluate(async ({ disabled, answerDisabled }) => {
    const { eventCardContent } = await import('/app/bubble/event-card.js');
    const { cardPins } = await import('/app/bubble/fold.js');
    const { tagBlock } = await import('/app/grist/tags.js');
    const { I18n } = await import('/kit/js/i18n.js');
    const column = { id: 'Niveau', label: 'Niveau', type: 'ChoiceList', isFormula: false, choices: [{ value: 'Débutant' }, { value: 'Confirmé', fill: '#ffeeaa' }, { value: 'Expert' }] };
    const row = { id: 3, Niveau: null };
    globalThis.ecrits = [];
    globalThis.reponses = [];
    globalThis.grist = 0;
    const raison = 'Dans Grist seulement : la démonstration n\'a pas de table.';
    const tag = { disabled, reason: disabled ? raison : '',
      set: async (colId, value) => {
        globalThis.ecrits.push([colId, value]);
        const values = (row.Niveau ?? ['L']).slice(1);
        const next = values.includes(value) ? values.filter(v => v !== value) : [...values, value];
        row.Niveau = next.length ? ['L', ...next] : null;
      },
      latest: () => [tagBlock(row, column)] };
    let mine = { Participe: null, Viens: null };
    const counts = { Oui: 4, 'Peut-être': 1, Non: 0, 'Je viens': 2 };
    const answers = () => [
      { colId: 'Participe', label: 'Participe', mine: mine.Participe, choices: ['Oui', 'Peut-être', 'Non'].map(value => ({ value, count: counts[value] + (mine.Participe === value ? 1 : 0), mine: mine.Participe === value })) },
      { colId: 'Viens', label: 'Viens', mine: mine.Viens, choices: [{ value: 'Je viens', count: counts['Je viens'] + (mine.Viens ? 1 : 0), mine: Boolean(mine.Viens) }] }];
    const answer = { disabled: answerDisabled, reason: answerDisabled ? 'Cet agenda est en lecture seule.' : '',
      respond: async (colId, value) => { globalThis.reponses.push([colId, value]); mine = { ...mine, [colId]: mine[colId] === value ? null : value }; }, latest: answers };
    const boite = Object.assign(document.createElement('div'), { id: 'essai', className: 'app-bubble app-event-card' });
    boite.style.cssText = 'position: fixed; left: 8px; top: 8px; z-index: 50; width: 400px; max-height: 800px; background: var(--surface);';
    const items = [{ type: 'row', id: 'Orga', label: 'Organisateur', value: 'PUI', kind: 'tag', href: null }, { type: 'tag', ...tagBlock(row, column) }];
    boite.append(...eventCardContent({ t: (k, v) => I18n.t(k, v), language: 'fr', line: { id: 3, titre: 'Atelier', debut: '2026-12-04T10:00', fin: '2026-12-04T11:00', couleur: { fond: '#1d4ed8' } },
      details: { agenda: 'Agenda PUI', kind: 'Atelier', rows: [], notes: null, tags: [tagBlock(row, column)], items, answers: answers(), links: [{ id: 'Inscription', label: 'S\'inscrire', href: 'https://exemple.fr/a' }] },
      showInGrist: { run: () => { globalThis.grist += 1; } }, tag, answer, pins: cardPins(), close: () => {} }));
    document.body.append(boite);
  }, { disabled, answerDisabled });
  return page.locator('#essai');
}

test('la fiche D : le bandeau dit le type et l\'agenda, l\'encadré suit l\'ordre avec ses intitulés, le pied réunit Actions et lien (plus de « Modifier », retour du 04/12)', async () => {
  await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
    const fiche = await ficheAvecTag(page);
    assert.equal(await fiche.locator('.app-bubble-band-text').innerText(), 'ATELIER · AGENDA PUI');
    assert.equal(await fiche.locator('.app-bubble-band [data-tool="x"]').count(), 1, 'fermer dans le bandeau');
    const bandeau = await fiche.locator('.app-bubble-band').evaluate(el => ({ ink: el.style.getPropertyValue('--band-ink'), fill: el.style.getPropertyValue('--band-fill'),
      color: getComputedStyle(el).color, text: getComputedStyle(document.body).color }));
    assert.equal(bandeau.ink, 'var(--text)', 'un fond seul : le texte du thème, lisible');
    assert.match(bandeau.fill, /color-mix\(in srgb, #1d4ed8 30%/, 'un fond seul se pâlit');
    assert.deepEqual(await fiche.locator('.app-panel-label').allInnerTexts(), ['ORGANISATEUR', 'NIVEAU']);
    assert.deepEqual(await fiche.locator('.app-foot-buttons > *').evaluateAll(list => list.map(el => el.textContent.trim())), ['Participe5', 'Je viens2', 'S\'inscrire']);
    const lien = fiche.locator('.app-foot-link');
    assert.deepEqual([await lien.getAttribute('href'), await lien.getAttribute('target'), await lien.getAttribute('rel')], ['https://exemple.fr/a', '_blank', 'noopener noreferrer']);
    const pied = await fiche.locator('.app-bubble-foot').boundingBox();
    const encadre = await fiche.locator('.app-bubble-panel').boundingBox();
    assert.ok(pied.y >= encadre.y + encadre.height, 'le pied est sous l\'encadré');
  });
});

test('une Action à plusieurs choix : le clic montre ses choix au-dessus des boutons ; répondre la passe en bleu, le même choix retire ; à un seul choix, un clic répond', async () => {
  await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
    const fiche = await ficheAvecTag(page);
    const choix = fiche.locator('.app-foot-choices');
    assert.equal(await choix.isHidden(), true);
    await fiche.locator('.app-foot-action[data-action="Participe"]').click();
    assert.equal(await fiche.locator('.app-foot-action[data-action="Participe"]').getAttribute('aria-expanded'), 'true');
    assert.deepEqual(await choix.locator('.app-answer').allInnerTexts(), ['Oui\n4', 'Peut-être\n1', 'Non']);
    await choix.locator('[data-answer="Oui"]').click();
    await choix.locator('[data-answer="Oui"][aria-pressed="true"]').waitFor();
    assert.equal(await fiche.locator('.app-foot-action[data-action="Participe"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await choix.locator('[data-answer="Oui"] .app-answer-count').innerText(), '5');
    await choix.locator('[data-answer="Oui"]').click();
    await choix.locator('[data-answer="Oui"][aria-pressed="false"]').waitFor();
    await fiche.locator('.app-foot-action[data-action="Participe"]').click();
    assert.equal(await choix.isHidden(), true, 'un second clic sur l\'Action replie ses choix');
    await fiche.locator('.app-foot-action[data-action="Viens"]').click();
    await fiche.locator('.app-foot-action[data-action="Viens"][aria-pressed="true"]').waitFor();
    assert.deepEqual(await page.evaluate(() => globalThis.reponses), [['Participe', 'Oui'], ['Participe', 'Oui'], ['Viens', 'Je viens']]);
  });
});

test('sans droit de répondre : les Actions restent visibles, grisées, et un clic dit pourquoi sans rien écrire', async () => {
  await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
    const fiche = await ficheAvecTag(page, { answerDisabled: true });
    const viens = fiche.locator('.app-foot-action[data-action="Viens"]');
    assert.equal(await viens.getAttribute('aria-disabled'), 'true');
    await viens.click({ force: true });
    assert.equal(await fiche.locator('.app-bubble-reason').innerText(), 'Cet agenda est en lecture seule.');
    await fiche.locator('.app-foot-action[data-action="Participe"]').click();
    await fiche.locator('.app-foot-choices [data-answer="Non"]').click({ force: true });
    assert.deepEqual(await page.evaluate(() => globalThis.reponses), []);
  });
});

test('un Tag se remplit depuis l\'encadré : « à remplir », un clic montre ses choix en pastilles ; un clic pose la valeur, un autre en ajoute une, le même la retire', async () => {
  await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
    const fiche = await ficheAvecTag(page);
    const partie = fiche.locator('.app-bubble-tag');
    assert.equal(await partie.locator('.app-panel-label').innerText(), 'NIVEAU');
    assert.equal(await partie.locator('.app-panel-values').innerText(), 'à remplir');
    assert.equal(await partie.locator('.app-panel-value').getAttribute('aria-expanded'), 'false');
    assert.equal(await partie.locator('.app-tag').first().isHidden(), true);
    await partie.locator('.app-panel-value').click();
    assert.deepEqual(await partie.locator('.app-tag').allInnerTexts(), ['Débutant', 'Confirmé', 'Expert']);
    await partie.locator('[data-tag="Confirmé"]').click();
    await page.waitForFunction(() => globalThis.ecrits.length === 1);
    assert.equal(await partie.locator('[data-tag="Confirmé"]').getAttribute('aria-pressed'), 'true');
    await partie.locator('[data-tag="Expert"]').click();
    await partie.locator('[data-tag="Confirmé"]').click();
    await page.waitForFunction(() => globalThis.ecrits.length === 3);
    assert.equal(await partie.locator('.app-panel-chip').evaluateAll(list => list.map(el => el.textContent).join()), 'Expert');
    assert.deepEqual(await page.evaluate(() => globalThis.ecrits), [['Niveau', 'Confirmé'], ['Niveau', 'Expert'], ['Niveau', 'Confirmé']]);
  });
});

test('un Tag en lecture seule : ses pastilles sont grisées, jamais masquées, et un clic dit pourquoi sans rien écrire', async () => {
  await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
    const fiche = await ficheAvecTag(page, { disabled: true });
    await fiche.locator('.app-bubble-tag .app-panel-value').click();
    const puce = fiche.locator('[data-tag="Expert"]');
    assert.equal(await puce.getAttribute('aria-disabled'), 'true');
    await puce.click({ force: true });
    assert.equal(await fiche.locator('.app-bubble-reason').innerText(), 'Dans Grist seulement : la démonstration n\'a pas de table.');
    assert.deepEqual(await page.evaluate(() => globalThis.ecrits), []);
  });
});

// Retour d'Antoine du 03/12 : « Superposer » dans la roue n'avait pas de sens ; une autre table s'ajoute par « Ajouter un agenda » du volet.
test('la roue n\'a plus « Superposer… » (une autre table s\'ajoute par « Ajouter un agenda » du volet)', async () => {
  await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
    await page.locator('#app-settings').click();
    await page.locator('#app-settings-menu').waitFor();
    assert.equal(await page.locator('#app-settings-menu [data-id="overlay"]').count(), 0);
    assert.doesNotMatch(await page.locator('#app-settings-menu').innerText(), /Superposer/);
  });
});

// Retour du porteur du 04/12/2026 : « Modifier ne fait rien » ; « pouvoir changer les valeurs des attributs d'un évènement depuis la carte ». Chaque valeur de l'encadré se modifie
// d'un clic ; vide, elle se remplit ; ce qui ne se tape pas (Référence) se lit, avec sa raison.
async function ficheModifiable(page, { disabled = false } = {}) {
  await page.evaluate(async ({ disabled }) => {
    const { eventCardContent } = await import('/app/bubble/event-card.js');
    const { cardPins } = await import('/app/bubble/fold.js');
    const { I18n } = await import('/kit/js/i18n.js');
    const valeurs = { Orga: 'PUI', Places: 20, Visio: false, Limite: '', Macro: 'Semaine de l\'innovation' };
    const items = () => [
      { type: 'row', id: 'Orga', colId: 'Orga', label: 'Organisateur', value: valeurs.Orga ?? '', kind: 'tag', href: null, edit: 'text', raw: valeurs.Orga ?? '' },
      { type: 'row', id: 'Places', colId: 'Places', label: 'Places', value: valeurs.Places === null ? '' : String(valeurs.Places), kind: 'num', href: null, edit: 'number', raw: valeurs.Places === null ? '' : String(valeurs.Places) },
      { type: 'row', id: 'Visio', colId: 'Visio', label: 'Visio', value: valeurs.Visio ? 'Oui' : 'Non', kind: 'tag', href: null, edit: 'bool', raw: valeurs.Visio },
      { type: 'row', id: 'Limite', colId: 'Limite', label: 'Limite', value: valeurs.Limite, kind: 'date', href: null, edit: 'date', raw: valeurs.Limite },
      { type: 'row', id: 'Macro', colId: 'Macro', label: 'Macro-événement', value: valeurs.Macro, kind: 'tag', href: null, edit: 'locked', raw: '' }];
    globalThis.ecrits = [];
    const cell = { disabled, reason: disabled ? 'Cet agenda est en lecture seule.' : '',
      set: async (colId, value) => { globalThis.ecrits.push([colId, value]); valeurs[colId] = value; }, latest: items };
    const boite = Object.assign(document.createElement('div'), { id: 'modifiable', className: 'app-bubble app-event-card' });
    boite.style.cssText = 'position: fixed; left: 8px; top: 8px; z-index: 50; width: 400px; background: var(--surface);';
    boite.append(...eventCardContent({ t: (k, v) => I18n.t(k, v), language: 'fr', line: { id: 3, titre: 'Atelier', debut: '2026-12-04T10:00', fin: '2026-12-04T11:00' },
      details: { agenda: 'Agenda PUI', kind: 'Atelier', rows: [], notes: null, items: items() }, cell, pins: cardPins(), close: () => {} }));
    document.body.append(boite);
  }, { disabled });
  return page.locator('#modifiable');
}

test('modifier dans la fiche : un texte (Entrée), un nombre (la sortie du champ), Oui/Non d\'un clic, un jour vide qui se remplit ; Échap annule ; une Référence se lit, sa raison au survol', async () => {
  await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
    const f = await ficheModifiable(page);
    assert.equal(await f.locator('.app-foot-edit').count(), 0, 'plus de « Modifier » mort');
    await f.locator('[data-edit="Orga"]').click();
    await f.locator('[data-col="Orga"] input').fill('Région Nouvelle-Aquitaine');
    await f.locator('[data-col="Orga"] input').press('Enter');
    await page.waitForFunction(() => globalThis.ecrits.length === 1);
    assert.equal(await f.locator('[data-col="Orga"] .app-panel-value').innerText(), 'Région Nouvelle-Aquitaine', 'la valeur relue se montre');
    await f.locator('[data-edit="Places"]').click();
    await f.locator('[data-col="Places"] input').fill('vingt');
    await f.locator('[data-col="Places"] input').press('Enter');
    assert.equal(await f.locator('.app-bubble-reason').innerText(), '« Places » attend un nombre.');
    await f.locator('[data-col="Places"] input').fill('1 250,5');
    await f.locator('.app-bubble-title, h2, .app-bubble-band').first().click();
    await page.waitForFunction(() => globalThis.ecrits.length === 2);
    await f.locator('[data-edit="Visio"]').click();
    await page.waitForFunction(() => globalThis.ecrits.length === 3);
    assert.equal(await f.locator('[data-col="Limite"] .app-panel-empty').innerText(), 'à remplir');
    await f.locator('[data-edit="Limite"]').click();
    assert.equal(await f.locator('[data-col="Limite"] input').getAttribute('type'), 'date');
    await f.locator('[data-col="Limite"] input').fill('2026-12-14');
    await f.locator('[data-col="Limite"] input').press('Enter');
    await page.waitForFunction(() => globalThis.ecrits.length === 4);
    assert.deepEqual(await page.evaluate(() => globalThis.ecrits), [['Orga', 'Région Nouvelle-Aquitaine'], ['Places', 1250.5], ['Visio', true], ['Limite', '2026-12-14']]);
    await f.locator('[data-edit="Orga"]').click();
    await f.locator('[data-col="Orga"] input').fill('Autre');
    await f.locator('[data-col="Orga"] input').press('Escape');
    assert.equal(await f.locator('[data-col="Orga"] .app-panel-value').innerText(), 'Région Nouvelle-Aquitaine', 'Échap annule');
    assert.equal(await page.evaluate(() => globalThis.ecrits.length), 4);
    assert.equal(await f.locator('[data-col="Macro"] button').count(), 0);
    assert.match(await f.locator('[data-col="Macro"] .app-panel-cell').getAttribute('title'), /Se modifie dans Grist/);
  });
});

test('modifier dans la fiche, sans le droit : la valeur est grisée, jamais masquée ; le clic dit pourquoi et n\'écrit rien', async () => {
  await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
    const f = await ficheModifiable(page, { disabled: true });
    assert.equal(await f.locator('[data-edit="Orga"]').getAttribute('aria-disabled'), 'true');
    await f.locator('[data-edit="Orga"]').click({ force: true });
    assert.equal(await f.locator('.app-bubble-reason').innerText(), 'Cet agenda est en lecture seule.');
    assert.equal(await f.locator('[data-col="Orga"] input').count(), 0);
    assert.equal(await page.evaluate(() => globalThis.ecrits.length), 0);
  });
});

// Retour du 04/12/2026 (suite) : le titre, le lieu et la description se modifient sur place, comme l'encadré.
async function ficheRoles(page, { disabled = false, lieu = 'Salle 2', placeEdit = 'text' } = {}) {
  await page.evaluate(async ({ disabled, lieu, placeEdit }) => {
    const { eventCardContent } = await import('/app/bubble/event-card.js');
    const { cardPins } = await import('/app/bubble/fold.js');
    const { readChecklist } = await import('/app/grist/checklist.js');
    const { I18n } = await import('/kit/js/i18n.js');
    const description = 'Préparer la salle\n- [ ] Badges';
    globalThis.ecrits = [];
    const cell = { disabled, reason: disabled ? 'Cet agenda est en lecture seule.' : '', set: async (colId, value, label) => { globalThis.ecrits.push([colId, value, label]); return true; }, latest: () => [] };
    const tasks = { disabled: false, reason: '', toggle: async () => { globalThis.ecrits.push(['tâche']); } };
    const boite = Object.assign(document.createElement('div'), { id: 'roles', className: 'app-bubble app-event-card' });
    boite.style.cssText = 'position: fixed; left: 8px; top: 8px; z-index: 50; width: 400px; background: var(--surface);';
    boite.append(...eventCardContent({ t: (k, v) => I18n.t(k, v), language: 'fr', line: { id: 3, titre: 'Atelier', lieu, debut: '2026-12-04T10:00', fin: '2026-12-04T11:00' },
      details: { agenda: 'Agenda PUI', kind: 'Atelier', rows: [], notes: readChecklist(description),
        roles: { title: { colId: 'Title', edit: 'text', raw: 'Atelier' }, place: { colId: 'Place', edit: placeEdit, raw: lieu ?? '' }, description: { colId: 'Description', edit: 'text', raw: description } } },
      cell, tasks, pins: cardPins(), close: () => {} }));
    document.body.append(boite);
  }, { disabled, lieu, placeEdit });
  return page.locator('#roles');
}

test('le titre, le lieu, la description se modifient sur place : Entrée, la sortie du champ, Ctrl+Entrée dans la description ; un titre vide est refusé ; les tâches se cochent toujours', async () => {
  await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
    const f = await ficheRoles(page);
    await f.locator('.app-bubble-title [data-edit="Title"]').click();
    await f.locator('.app-bubble-title input').fill('  ');
    await f.locator('.app-bubble-title input').press('Enter');
    assert.equal(await f.locator('.app-bubble-reason').innerText(), 'Donnez un titre : rien n\'est écrit sans titre.');
    await f.locator('.app-bubble-title input').fill('Atelier pitch');
    await f.locator('.app-bubble-title input').press('Enter');
    await page.waitForFunction(() => globalThis.ecrits.length === 1);
    assert.equal(await f.locator('.app-bubble-title').innerText(), 'Atelier pitch');
    await f.locator('[data-edit="Place"]').click();
    await f.locator('input[data-col="Place"]').fill('Amphi A');
    await f.locator('.app-bubble-band-text').click();
    await page.waitForFunction(() => globalThis.ecrits.length === 2);
    await f.locator('.app-bubble-task input, .app-bubble-task').first().click();
    await page.waitForFunction(() => globalThis.ecrits.length === 3);
    assert.deepEqual(await page.evaluate(() => globalThis.ecrits[2]), ['tâche'], 'cocher une tâche n\'ouvre pas la saisie');
    await f.locator('.app-inplace-link[data-edit="Description"]').click();
    const zone = f.locator('textarea[data-col="Description"]');
    assert.equal(await zone.inputValue(), 'Préparer la salle\n- [ ] Badges');
    await zone.press('End');
    await zone.press('Enter');
    await zone.type('- [ ] Café');
    await zone.press('Control+Enter');
    await page.waitForFunction(() => globalThis.ecrits.length === 4);
    assert.deepEqual(await page.evaluate(() => globalThis.ecrits.map(e => e.slice(0, 3))), [['Title', 'Atelier pitch', 'Titre'], ['Place', 'Amphi A', 'Lieu'], ['tâche'],
      ['Description', 'Préparer la salle\n- [ ] Badges\n- [ ] Café', 'Description']]);
    assert.match(await f.locator('.app-bubble-notes').innerText(), /Café/, 'la description relue, ses tâches avec');
  });
});

test('le titre et le lieu sans le droit : grisés, le clic dit pourquoi ; un lieu en Référence se lit avec sa raison ; un lieu vide s\'ajoute', async () => {
  await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
    const f = await ficheRoles(page, { disabled: true });
    await f.locator('.app-bubble-title [data-edit="Title"]').click({ force: true });
    assert.equal(await f.locator('.app-bubble-reason').innerText(), 'Cet agenda est en lecture seule.');
    assert.equal(await f.locator('.app-bubble-title input').count(), 0);
  });
  await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
    const f = await ficheRoles(page, { placeEdit: 'locked' });
    assert.equal(await f.locator('[data-edit="Place"]').count(), 0);
    assert.match(await f.locator('.app-bubble-row .app-inplace-text').getAttribute('title'), /Se modifie dans Grist/);
  });
  await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
    const f = await ficheRoles(page, { lieu: null });
    assert.equal(await f.locator('[data-edit="Place"]').innerText(), 'Ajouter un lieu');
  });
});

// Recette du 04/12/2026 : sur une fiche longue qui défile, la raison d'un outil grisé du bandeau (« Ajouter une personne de l'annuaire ») s'écrivait hors de la vue.
test('une fiche longue : la raison d\'un outil grisé du bandeau se voit dans le pied, sans défiler ; sans raison, pas de pied vide', async () => {
  await avecLaPage({ largeur: 1440, hauteur: 850 }, async page => {
    await page.evaluate(async () => {
      const { eventCardContent } = await import('/app/bubble/event-card.js');
      const { cardPins } = await import('/app/bubble/fold.js');
      const { I18n } = await import('/kit/js/i18n.js');
      const items = Array.from({ length: 20 }, (_, i) => ({ type: 'row', id: `C${i}`, colId: `C${i}`, label: `Champ ${i}`, value: `valeur ${i}`, kind: 'tag', href: null, edit: 'locked', raw: '' }));
      const boite = Object.assign(document.createElement('div'), { id: 'longue', className: 'app-bubble app-event-card' });
      boite.style.cssText = 'position: fixed; left: 8px; top: 8px; z-index: 50; width: 400px; max-height: 380px; background: var(--surface);';
      boite.append(...eventCardContent({ t: (k, v) => I18n.t(k, v), language: 'fr', line: { id: 3, titre: 'Atelier', debut: '2026-12-04T10:00', fin: '2026-12-04T11:00' },
        details: { agenda: 'Agenda PUI', kind: 'Atelier', rows: [], notes: null, items }, person: { disabled: true, reason: 'Dans GFS seulement.' }, pins: cardPins(), close: () => {} }));
      document.body.append(boite);
    });
    const f = page.locator('#longue');
    assert.equal(await f.locator('.app-bubble-foot').isVisible(), false, 'pas de pied vide');
    await f.locator('[data-tool="person-plus"]').click({ force: true });
    const [raison, boite] = [await f.locator('.app-bubble-reason').boundingBox(), await f.boundingBox()];
    assert.equal(await f.locator('.app-bubble-reason').innerText(), 'Dans GFS seulement.');
    assert.ok(raison && raison.y + raison.height <= boite.y + boite.height + 1, JSON.stringify({ raison, boite }));
  });
});
