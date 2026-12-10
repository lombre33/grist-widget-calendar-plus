// Les heures modifiables dans la fiche (retour d'Antoine du 03/12 : « il faut aussi pouvoir modifier à la main l'heure de début et de fin », directement dans la fiche) : ce que
// la ligne de la date permet (bubble/card-times.js), le geste de la coquille (retime, cardGestures), l'hôte dans Grist (timeRefusal ; une occurrence change l'heure de sa série,
// repetition.test.mjs). Les champs eux-mêmes se testent dans le navigateur (test/navigateur/), ce que Grist garde dans le labo (test/grist/).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cardTimes } from '../app/bubble/card-times.js';
import { draftTimes, requestOf, setEnd, setStart } from '../app/bubble/draft.js';
import { timeRefusal } from '../app/grist/shell-adapter.js';
import { createHistory } from '../app/history.js';
import { ELEMENTS } from '../app/ui/profile.js';
import { UI_TEXTS } from '../app/ui/texts.js';
import { TEXTS } from '../app/texts.js';

const point = { id: 3, titre: 'Point', debut: '2026-12-03T10:00', fin: '2026-12-03T11:00' };

test('la ligne de la date : un événement d\'un jour, à heures, montre ses heures et les laisse changer ; le début garde la durée, la fin la change', () => {
  const state = cardTimes(point);
  assert.deepEqual([state.startReason, state.endReason], [null, null]);
  assert.deepEqual(state.text, { day: '2026-12-03', allDay: false });
  assert.deepEqual(draftTimes(state.draft), { start: '10:00', end: '11:00' });
  assert.deepEqual(requestOf(setStart(state.draft, 14 * 60)), { debut: '2026-12-03T14:00', fin: '2026-12-03T15:00' });
  assert.deepEqual(requestOf(setEnd(state.draft, 12 * 60 + 30)), { debut: '2026-12-03T10:00', fin: '2026-12-03T12:30' });
  const evening = cardTimes({ debut: '2026-12-03T23:00', fin: '2026-12-04T01:00' });
  assert.equal(evening.startReason, null, 'une soirée qui finit après minuit reste d\'un jour');
  assert.deepEqual(draftTimes(evening.draft), { start: '23:00', end: '01:00' });
});

test('la ligne de la date : une journée se donne des heures (10 h – 11 h par défaut pour la fin) ; sans colonne Fin, seul le début ; une colonne Début sans heure grise les deux', () => {
  const day = cardTimes({ debut: '2026-12-03', fin: '2026-12-03' });
  assert.deepEqual([day.startReason, day.endReason, day.text.allDay], [null, null, true]);
  assert.deepEqual(draftTimes(day.draft), { start: '', end: '' });
  assert.deepEqual(requestOf(setStart(day.draft, 8 * 60)), { debut: '2026-12-03T08:00', fin: '2026-12-03T09:00' });
  assert.deepEqual(requestOf(setEnd(day.draft, 11 * 60)), { debut: '2026-12-03T10:00', fin: '2026-12-03T11:00' });
  assert.deepEqual(Object.values(cardTimes({ debut: '2026-12-03T10:00', fin: null }, { withEnd: false })).slice(2), [null, 'create.noEnd']);
  const dateOnly = cardTimes({ debut: '2026-12-03', fin: null }, { timed: false });
  assert.deepEqual([dateOnly.startReason, dateOnly.endReason], ['create.dateOnly', 'create.dateOnly']);
});

test('la ligne de la date : sur plusieurs jours, ou sans date, les champs restent grisés avec leur raison ; la raison de l\'hôte passe avant', () => {
  for (const line of [{ debut: '2026-11-30', fin: '2026-12-02' }, { debut: '2026-12-01T10:00', fin: '2026-12-02T10:00' }, { debut: '2026-12-01T10:00', fin: '2026-12-03T09:00' }]) {
    const state = cardTimes(line);
    assert.deepEqual([state.startReason, state.endReason, state.draft, state.text], ['times.multiDay', 'times.multiDay', null, null], JSON.stringify(line));
  }
  assert.deepEqual(Object.values(cardTimes({ debut: null })).slice(2), ['times.noDate', 'times.noDate']);
  assert.deepEqual(Object.values(cardTimes(point, { refused: 'overlay.readOnly' })).slice(2), ['overlay.readOnly', 'overlay.readOnly']);
  assert.deepEqual(Object.values(cardTimes({ debut: null }, { refused: 'card.demoGrist' })).slice(2), ['card.demoGrist', 'card.demoGrist']);
});

const shellCtx = (adapter, ui = null) => {
  const flashes = [];
  const t = (key, vars = {}) => key.replace(/\{(\w+)\}/g, (_, name) => vars[name]);
  return { flashes, ctx: { t, adapter, ui, I18n: { language: 'fr' }, history: createHistory(), flash: (key, options = {}) => flashes.push([key, options.vars ?? options.text ?? null]) } };
};

test('la coquille : une heure changée dans la fiche s\'écrit par l\'hôte, entre dans la pile et l\'avis la dit ; un refus le dit et rend false', async () => {
  const { retime } = await import('../app/shell.js');
  const moved = [];
  const { ctx, flashes } = shellCtx({ move: async (id, dates) => { moved.push([id, dates]); return { undo: async () => {}, redo: async () => {} }; }, refusal: () => 'refusal.rights' });
  assert.equal(await retime(ctx, point, { debut: '2026-12-03T14:00', fin: '2026-12-03T15:00' }), true);
  assert.deepEqual(moved, [[3, { debut: '2026-12-03T14:00', fin: '2026-12-03T15:00' }]]);
  assert.equal(flashes.at(-1)[0], 'done.move');
  assert.match(flashes.at(-1)[1].when, /3 déc.*14\sh/);
  assert.equal(ctx.history.canUndo, true);
  assert.equal(await retime(ctx, point, { debut: '2026-12-03T10:00', fin: '2026-12-03T12:30' }), true);
  assert.equal(flashes.at(-1)[0], 'done.resize', 'la fin seule : « finit le »');
  assert.match(flashes.at(-1)[1].when, /12\sh\s30/);
  // La poignée de gauche du Gantt ne change que le début : l'avis le dit (« commence le »), pas « déplacé ».
  const plage = { id: 4, titre: 'Rédaction', debut: '2026-12-14', fin: '2026-12-20' };
  assert.equal(await retime(ctx, plage, { debut: '2026-12-12', fin: '2026-12-20' }), true);
  assert.equal(flashes.at(-1)[0], 'done.resizeStart', 'le début seul : « commence le »');
  assert.match(flashes.at(-1)[1].when, /12 déc/);
  const unJour = { id: 5, titre: 'Atelier', debut: '2026-12-10' };
  assert.equal(await retime(ctx, unJour, { debut: '2026-12-08', fin: '2026-12-10' }), true);
  assert.equal(flashes.at(-1)[0], 'done.resizeStart', 'une Fin absente vaut le jour du Début');
  assert.equal(await retime(ctx, plage, { debut: '2026-12-14', fin: '2026-12-23' }), true);
  assert.equal(flashes.at(-1)[0], 'done.resize', 'la fin seule : « finit le »');
  assert.equal(await retime(ctx, plage, { debut: '2026-12-15', fin: '2026-12-21' }), true);
  assert.equal(flashes.at(-1)[0], 'done.move', 'les deux : « déplacé »');
  ctx.adapter.move = async () => { throw new Error('denied'); };
  assert.equal(await retime(ctx, point, { debut: '2026-12-03T16:00', fin: '2026-12-03T17:00' }), false);
  assert.deepEqual(flashes.at(-1), ['refusal.rights', null]);
});

test('la fiche : les heures prêtes quand l\'hôte le permet, grisées avec sa raison sinon ; la colonne Début sans heure et l\'absence de Fin viennent de la bulle de création ; le profil peut les masquer', async () => {
  const { cardGestures } = await import('../app/shell.js');
  const base = { today: () => '2026-12-03', moveRefusal: () => null, move: async () => null };
  const open = cardGestures(shellCtx(base).ctx, point, {}).times;
  assert.deepEqual([open.refused, open.timed, open.withEnd], [null, true, true]);
  assert.equal(typeof open.move, 'function');
  const grist = { ...base, timeRefusal: () => 'overlay.readOnly', moveRefusal: () => 'repeat.postpone', creationInfo: () => ({ timed: false, withEnd: false }) };
  assert.deepEqual(Object.values(cardGestures(shellCtx(grist).ctx, point, {}).times).slice(0, 3), ['overlay.readOnly', false, false]);
  assert.equal(cardGestures(shellCtx({ today: () => '2026-12-03' }).ctx, point, {}).times.refused, 'card.demoGrist', 'un hôte qui n\'écrit pas les grise');
  assert.equal(cardGestures(shellCtx(base, new Set(['times'])).ctx, point, {}).times, null);
});

test('l\'hôte dans Grist : les heures se grisent comme « Reporter » (hors de Grist, ligne d\'ailleurs, à formule), mais une occurrence peut changer l\'heure de sa série', () => {
  const state = { status: 'ready', abilities: { move: true } };
  assert.equal(timeRefusal(state, { id: '1@2026-12-15', occurrence: '2026-12-15' }), null);
  assert.equal(timeRefusal(state, { id: 1 }), null);
  assert.equal(timeRefusal(state, { id: 'Taches:1' }), 'overlay.readOnly');
  assert.equal(timeRefusal(state, { id: 'ics:1:1' }), 'feeds.readOnly');
  assert.equal(timeRefusal({ ...state, abilities: { move: false } }, { id: 1 }), 'postpone.readOnly');
  assert.equal(timeRefusal({ status: 'loading' }, { id: 1 }), 'create.notReady');
  assert.equal(timeRefusal({ status: 'access' }, { id: 1 }), 'status.access');
});

test('les textes des heures de la fiche : français et anglais, vouvoiement ; l\'élément du profil d\'interface', () => {
  for (const key of ['times.multiDay', 'times.noDate']) {
    assert.ok(TEXTS[key]?.fr && TEXTS[key]?.en, key);
    assert.doesNotMatch(TEXTS[key].fr, /\b(tu|ton|ta|tes|t')\b/i, key);
  }
  assert.deepEqual(ELEMENTS.find(element => element.key === 'times'), { key: 'times', group: 'card' });
  assert.ok(UI_TEXTS['ui.el.times']?.fr && UI_TEXTS['ui.el.times']?.en);
});
