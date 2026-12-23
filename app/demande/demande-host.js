// La réception des demandes d'autres apps (consigne 028 de GFS, `GfsLink.onDemande`, kit 0.53.0) : Board+ demande des événements, Calendrier+ les écrit. GFS démarre l'app CACHÉE, dans un
// second cadre, seulement pour cette demande : aucune fenêtre ni question (elle ne peut demander à GFS que `contexte` et `stockage`), prête en 90 secondes, réponse en 120 secondes, une
// demande à la fois, de 1 à 200 événements. Chaque événement reçoit sa réponse : créé (son numéro de ligne et son agenda) ou refusé (un code `GFS_…` et une phrase) ; l'app n'en oublie
// aucun (GFS compte refusé celui dont elle ne dit rien). Les règles sont les siennes, pas celles de l'app qui demande : l'agenda par nom (jamais un agenda créé pour l'occasion), l'écriture
// refusée dans un agenda qu'on ne fait que lire, la colonne du lieu ou de la note qui manque, les dates comme la bulle de création les écrirait (demande-model.js). Une seule exception à
// « aucune table créée » : sans aucun agenda dans le document, une demande sans agenda nommé crée l'agenda « Agenda » avec ses tables ; GFS a posé à la personne, une fois, la question
// « Créer des tables pour recevoir cette demande ? » (un refus : `GFS_ANNULE`, rien n'est écrit).
import { browserZone } from '../bar/zone.js';
import { AGENDAS_TABLE, agendaTablesProblem } from '../grist/agenda-files.js';
import { agendasOf } from '../grist/agenda-views.js';
import { writeRefusal } from '../rights/rights.js';
import { ACTION, CODES, cellsOf, failureOf, momentsOf, planAgendas, refusedItem, replyOf } from './demande-model.js';

// 90 secondes pour être prête côté GFS : l'app en garde 60 pour attendre sa première lecture du document.
const READY_MS = 60000;
const coded = (code, message) => Object.assign(new Error(message), { code });

// source : la source de Grist (grist/source.js) ; rights : les droits (rights/rights-host.js) ; t(clé, vars) : les textes dans la langue de l'app ; language() : 'fr' ou 'en' ;
// zone() : le fuseau du navigateur, pour l'agenda créé sans agenda dans le document ; wait(ms) : les essais le remplacent.
export function createDemande({ source, rights, t, language = () => 'fr', zone = browserZone, wait = ms => new Promise(resolve => setTimeout(resolve, ms)) }) {
  // La première lecture du document est faite (l'hôte démarre la source juste après l'inscription), puis relue : une demande ne se fie pas à ce qu'une visite d'avant a lu.
  async function settle() {
    const started = Date.now();
    while (source.state.status === 'loading') {
      if (Date.now() - started > READY_MS) throw coded(CODES.failed, t('demande.notReady'));
      await wait(100);
    }
    await source.reload();
    if (source.state.status === 'access') throw coded(CODES.access, t('demande.access'));
    if (source.state.status === 'error') throw coded(CODES.failed, t('demande.unreadable'));
  }

  const listAgendas = async () => (source.docTables()[AGENDAS_TABLE] ? agendasOf(await source.tableRows(AGENDAS_TABLE)) : []);

  // Un document sans aucun agenda et une demande qui n'en nomme pas : l'agenda « Agenda », avec ses tables (la même écriture que « Créer l'agenda »).
  async function createDefault() {
    await source.newAgenda({ name: t('agenda.defaultName'), zone: zone(), lang: language() === 'en' ? 'en' : 'fr' });
    return listAgendas();
  }

  // Les événements d'un agenda, écrits d'un lot dans l'agenda ouvert. Rend { created: [{ index, id, agenda }], refused: [{ index, code, raison }] }.
  async function writeGroup(agenda, items) {
    const created = [];
    const refused = [];
    const all = (refusal, detail) => items.forEach(item => refused.push(refusedItem(t, item.index, refusal, detail)));
    let opened = false;
    try { opened = await source.openAgenda(agenda.id); } catch (error) { opened = false; }
    if (!opened || source.state.status !== 'ready') { all({ code: CODES.failed, key: 'demande.agendaProblem', vars: { name: agenda.name } }); return { created, refused }; }
    const { state } = source;
    const view = { name: agenda.name, mapping: state.mapping, columns: source.columnsOf(state.tableId), labels: state.attributeLabels, allowed: state.attributeAllowed };
    const requests = [];
    for (const { index, event } of items) {
      const cells = cellsOf(event, view);
      if (cells.refusal) refused.push(refusedItem(t, index, cells.refusal));
      else requests.push({ index, titre: event.titre, ...momentsOf(event), values: cells.values });
    }
    if (!requests.length) return { created, refused };
    let results;
    try { results = await source.createMany(requests); } catch (error) { results = requests.map(request => ({ index: request.index, error })); }
    for (const result of results) {
      if (result.error) { const { refusal, detail } = failureOf(result.error, agenda.name); refused.push(refusedItem(t, result.index, refusal, detail)); } else created.push({ index: result.index, id: result.id, agenda: agenda.name });
    }
    return { created, refused };
  }

  // L'agenda que la personne regardait revient (dans l'app cachée, personne ne regarde : sans effet).
  async function restore(previous) {
    try {
      if (previous) await source.openAgenda(previous); else if (source.agenda()) await source.closeAgenda();
    } catch (error) { /* l'écriture est faite : le reste n'est qu'un retour à l'état d'avant */ }
  }

  async function run(events, previous) {
    if (agendaTablesProblem(source.docTables())) throw coded(CODES.refused, t('demande.badTables'));
    let agendas = await listAgendas();
    if (!agendas.length && events.some(event => event.agenda === undefined)) agendas = await createDefault();
    await rights.refresh();
    const writable = agenda => !writeRefusal(rights.forAgenda(agenda.id, agenda.admins));
    const plan = planAgendas(events, agendas, { writable, openId: previous });
    const created = [];
    const refused = [...plan.refused].map(([index, refusal]) => refusedItem(t, index, refusal));
    for (const [id, items] of plan.groups) {
      const done = await writeGroup(agendas.find(agenda => agenda.id === id), items);
      created.push(...done.created);
      refused.push(...done.refused);
    }
    return replyOf({ created, refused });
  }

  return {
    // La demande de GFS : `{ de, action, valeurs }` ; rend { crees, refuses }. Une erreur qui porte un code `GFS_…` part avec lui : toute la demande est alors refusée.
    async handle({ action, valeurs }) {
      if (action !== ACTION) throw coded(CODES.refused, t('demande.action'));
      await settle();
      const previous = source.agenda()?.id ?? null;
      try {
        return await run(valeurs.evenements, previous);
      } finally {
        await restore(previous);
      }
    },
  };
}

// L'inscription de la réception, dès le chargement de la page, avant de dessiner l'interface : une demande arrivée avant est gardée par le kit (mais ses 90 secondes courent).
export function attachDemande({ GfsLink, source, rights, I18n }) {
  if (typeof GfsLink.onDemande !== 'function') return null;
  const demande = createDemande({ source, rights, t: (key, vars) => I18n.t(key, vars), language: () => I18n.language });
  GfsLink.onDemande(request => demande.handle(request));
  return demande;
}
