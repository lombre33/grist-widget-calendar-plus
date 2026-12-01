var MOIS = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
var MOIS_C = ['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];
var JOURS = ['lun.','mar.','mer.','jeu.','ven.','sam.','dim.'];
var JOURS_L = ['lundi','mardi','mercredi','jeudi','vendredi','samedi','dimanche'];
function pad(n) { return (n < 10 ? '0' : '') + n; }
function iso(y, m, d) { var t = new Date(Date.UTC(y, m, d)); return t.getUTCFullYear() + '-' + pad(t.getUTCMonth() + 1) + '-' + pad(t.getUTCDate()); }
function ms(s) { return Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)); }
function add(s, n) { var t = new Date(ms(s) + n * 864e5); return iso(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()); }
function dow(s) { return (new Date(ms(s)).getUTCDay() + 6) % 7; }
function monday(s) { return add(s, -dow(s)); }
function week(s) { var th = add(s, 3 - dow(s)); var y = +th.slice(0, 4); return Math.floor((ms(th) - ms(iso(y, 0, 1))) / 864e5 / 7) + 1; }
function dd(s) { return +s.slice(8, 10); }
function mo(s) { return +s.slice(5, 7) - 1; }
function yr(s) { return +s.slice(0, 4); }
function addM(s, n) { var y = yr(s), m = mo(s) + n; return iso(y, m, 1); }
function frDate(s) { return JOURS_L[dow(s)] + ' ' + dd(s) + ' ' + MOIS[mo(s)] + ' ' + yr(s); }
function shortD(s) { return JOURS[dow(s)] + ' ' + dd(s) + ' ' + MOIS_C[mo(s)]; }
function mins(h) { if (!h) return -1; var p = h.split(':'); return +p[0] * 60 + +p[1]; }
function fh(h) { if (!h) return ''; var p = h.split(':'); return (+p[0]) + ' h' + (p[1] !== '00' ? ' ' + p[1] : ''); }
function fhm(m) { return fh(pad(Math.floor(m / 60)) + ':' + pad(m % 60)); }
function hash(s) { var h = 7; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 100003; return h; }
function clone(o) { return JSON.parse(JSON.stringify(o)); }
function initials(n) { var p = n.split(' '); return p.length > 1 ? (p[0][0] + p[p.length - 1][0]).toUpperCase() : n.slice(0, 2).toUpperCase(); }
function hm(m) { return pad(Math.floor(m / 60)) + ':' + pad(m % 60); }
var CALC = {};
var PAL = [['#e8f0fe', '#2558c4', '#2f6fed'], ['#dcf2ef', '#0f5a50', '#14857a'], ['#dcf1e2', '#1e6b34', '#2f9a5f'], ['#fdf0d8', '#7a4b07', '#d08a1e'], ['#ece6fb', '#4b2a86', '#7553cf'], ['#fde7ef', '#9d1c4f', '#c2416f'], ['#eef1f6', '#3d4a5c', '#5f6b7e']];
function kstE(e) { var c = e && e.cal && CALC[e.cal]; return c ? '--kc:' + c[0] + ';--ki:' + c[1] + ';--kb:' + c[2] + ';' : kst(e.cat); }
function svgUrl(svg) { return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")'; }
var KC = {
  'Atelier': ['#fde7ef', '#9d1c4f'], 'Conférence': ['#ece6fb', '#4b2a86'], 'Table ronde': ['#e1effa', '#0f5a8a'], 'Visite': ['#e3f4ea', '#1d6b43'],
  'Salon': ['#fdf0d8', '#7a4b07'], 'Afterwork': ['#fbe7df', '#8a3a16'], 'Webinaire': ['#dcf2ef', '#0f5a50'], 'Séance': ['#e9edf3', '#3d4a5c'],
  'Réunion': ['#e6edfb', '#2b4c9b'], 'Formation': ['#ece6fb', '#4b2a86'], 'Convivialité': ['#fdf0d8', '#7a4b07'], 'Échéance': ['#fbe9e9', '#a32020'],
  'COPIL': ['#e1effa', '#0f5a8a'], 'Stratégique': ['#ece6fb', '#4b2a86'], 'Engagement': ['#fdf0d8', '#7a4b07'], 'Scientifique': ['#e3f4ea', '#1d6b43'], 'Groupe de travail': ['#eef1f6', '#465166'],
  'Concert': ['#fde7ef', '#9d1c4f'], 'Spectacle': ['#ece6fb', '#4b2a86'], 'Balade': ['#e3f4ea', '#1d6b43']
};
function kc(cat) { return KC[cat] || ['#eef1f6', '#465166']; }
function kst(cat) { var k = kc(cat); return '--kc:' + k[0] + ';--ki:' + k[1] + ';'; }
var ROLES = [['visit', 'Visite', 'Lecture seule, sans compte : tout est visible, rien ne s’écrit'], ['part', 'Participation', 'Connecté·e : répond aux événements'], ['contrib', 'Contribution', 'Propose des événements (statut Proposé)'], ['gest', 'Gestion', 'Publie, valide, crée des attributs, voit le bilan']];
var VIEWS = [['jour', 'Jour'], ['semaine', 'Semaine'], ['mois', 'Mois'], ['annee', 'Année'], ['liste', 'Liste'], ['equipe', 'Équipe'], ['creneaux', 'Créneaux']];
var TPLS = [
  { id: 'tag', n: 'Tag', d: 'Choix multiple : thématiques, mots-clés. Devient un filtre.', ty: 'Choix multiple', ic: 'i-tag', use: 'Fiche, filtres' },
  { id: 'act', n: 'Action', d: 'Choix enregistré par chacun : Présent·e, Peut-être… Devient des boutons.', ty: 'Choix (table de réponses)', ic: 'i-check', use: 'Boutons de réponse' },
  { id: 'ind', n: 'Indicateur', d: 'Nombre : places, budget, participant·es attendu·es. Va dans le Bilan.', ty: 'Nombre', ic: 'i-num', use: 'Fiche, Bilan' },
  { id: 'link', n: 'Lien', d: 'Adresse web : inscription, replay, support.', ty: 'Texte (lien)', ic: 'i-link', use: 'Fiche' },
  { id: 'date', n: 'Date', d: 'Une échéance liée : date limite d’inscription.', ty: 'Date', ic: 'i-cal', use: 'Fiche, calendrier' },
  { id: 'bool', n: 'Oui / non', d: 'Case à cocher : accessible, gratuit, temps fort.', ty: 'Booléen', ic: 'i-toggle', use: 'Fiche, filtres' },
  { id: 'text', n: 'Texte', d: 'Note libre : consignes, matériel à prévoir.', ty: 'Texte', ic: 'i-text', use: 'Fiche' },
  { id: 'person', n: 'Personne', d: 'Une personne de l’annuaire de GFS : référent·e, intervenant·e.', ty: 'Référence (annuaire)', ic: 'i-person', use: 'Fiche' }
];
var TPL_IC = { tag: 'i-tag', act: 'i-check', ind: 'i-num', link: 'i-link', date: 'i-cal', bool: 'i-toggle', text: 'i-text', person: 'i-person' };
var SCEN = {
  respond: function (ds) { return 'Répondez « ' + ds.resp.choices[0] + ' » sur un événement : la réponse s’écrit dans la table ' + ds.resp.table + '.'; },
  prog: function () { return 'Ouvrez « Mon programme » puis ajoutez-le à votre agenda (.ics).'; },
  propose: function () { return 'En rôle Contribution, proposez un événement avec le formulaire (il arrive en « Proposé »).'; },
  publish: function () { return 'En rôle Gestion, publiez la proposition à modérer (carte hachurée), puis annulez.'; },
  export: function () { return 'Exportez la semaine en image LinkedIn (Publipostage+ en fond).'; },
  attr: function () { return 'Sous les rubriques de gauche, « Ajouter un attribut » : une vraie colonne, créée sur votre geste, qui devient une rubrique.'; },
  drag: function () { return 'Dans le Mois, glissez un événement sur un autre jour, puis Annulez.'; },
  validate: function () { return 'Validez une demande de congé hachurée (étape N+1, puis RH).'; },
  askabs: function () { return 'Demandez une absence avec le bouton « Demander ».'; },
  twocol: function () { return 'Dans la Liste, groupez par Instance pour avoir les deux colonnes.'; },
  session: function () { return 'Ouvrez une séance : ordre du jour, documents, décisions.'; },
  addses: function () { return 'Ajoutez une séance à une instance.'; },
  assign: function () { return 'Affectez une personne à un créneau rouge (fenêtre « Choisir une personne » de GFS).'; },
  jj: function () { return 'Passez en mode « Jour J » : ce qui se passe maintenant.'; },
  sheet: function () { return 'Ouvrez la feuille de route d’un·e bénévole.'; },
  quick: function () { return 'Cliquez sur une case vide (une heure, un jour, une ligne) : la bulle de création s’ouvre. Donnez un titre, Enregistrer.'; },
  mode: function () { return 'Dans la Semaine, passez de « Heures » à « Événements » (en haut à droite), puis revenez.'; },
  task: function () { return 'Cochez une tâche faite dans la ligne « Journée » de la Semaine.'; },
  share: function () { return 'Partagez « Mon agenda » avec un groupe ou un espace de GFS (icône à côté de son nom, à gauche).'; },
  fiche: function () { return 'Ouvrez un événement, puis comparez les quatre fiches (bande du bas : Fiche).'; },
  drag2: function () { return 'Glissez un événement sur une autre heure de la Semaine, puis Annulez.'; }
};
var ME_PERSON = { agenda: '', pui: 'Personne C', equipe: 'Personne E', instances: '', festival: '' };
var ADD = {
  ev: { label: 'Proposer', title: 'Proposer un événement' }, abs: { label: 'Demander', title: 'Demander une absence' },
  ses: { label: 'Ajouter', title: 'Ajouter une séance' }, task: { label: 'Tâche', title: 'Nouvelle tâche' }
};

class Component extends DCLogic {
constructor(p) {
  super(p);
  this.state = this.fresh(0, 'page');
}
fresh(i, size) {
  var ds = DATA.ds[i];
  return {
    ds: i, role: ds.role, size: size || 'page', view: ds.view, focus: ds.focus, side: true, macro: ds.macroOn,
    aud: [], cats: [], fth: [], forg: [], fst: '', upcoming: false, search: '', more: false, vmenu: false,
    src: clone(ds.src), ext: clone(ds.ext), events: clone(ds.events), mine: clone(ds.mine), part: clone(ds.part), abs: clone(ds.abs),
    asg: clone(ds.asg), attrs: this.builtinAttrs(ds), inst: clone(ds.inst), pop: null, linkD: null, hidRub: [], fat: {}, ctx: ds.ext.planning ? 'gfsp' : 'gfs',
    modal: '', sel: '', selSlot: '', sheetVol: '', q: '', setTab: 'src', xTab: 'week', draft: null, addD: null, attrD: null,
    group: ds.group === 'inst' ? 'date' : 'date', two: true, gsel: '', slotDay: ds.slotDays.length ? (ds.slotDays.indexOf(ds.today) >= 0 ? ds.today : ds.slotDays[0]) : '', freeOnly: false, jj: false,
    disp: { wn: true, workdays: false, h1: 8, h2: 20, step: 15, listSmall: true, a11y: false, dataTheme: true, second: true },
    toast: '', tUndo: false, tRedo: false, undo: [], redo: [], done: {}, scen: false, dragId: '', dropDay: '', miniM: '',
    wkMode: ds.wkMode || 'heures', ficheV: 'bulle', cals: clone(ds.cals), calsOn: ds.cals.reduce(function (o, c) { o[c.id] = c.on !== false; return o; }, {}), tdone: clone(ds.tdone),
    slotsX: [], quick: null, fpos: '', secs: { cal: true, mac: true, aud: true, cat: false, th: false, org: false, st: false, opt: false }, shareFor: '', newCal: null, dropAt: ''
  };
}
ds() { return DATA.ds[this.state.ds]; }
today() { return this.ds().today; }
stop(e) { if (e && e.stopPropagation) e.stopPropagation(); }
set(o) { if (o.modal) { o.toast = ''; } if (o.view || o.modal) { o.more = false; o.vmenu = false; } this.setState(o); }
flash(t) { this.setState({ toast: t, tUndo: false, tRedo: false }); }
mark(k) { var d = Object.assign({}, this.state.done); d[k] = true; return d; }
snap() { var S = this.state; return { events: S.events, mine: S.mine, abs: S.abs, asg: S.asg, attrs: S.attrs, inst: S.inst, cals: S.cals, tdone: S.tdone, slotsX: S.slotsX }; }
write(o, msg, doneKey) {
  var S = this.state, u = S.undo.concat([{ s: this.snap(), l: msg }]).slice(-30);
  o.undo = u; o.redo = []; o.toast = msg; o.tUndo = true; o.tRedo = false;
  if (doneKey) o.done = this.mark(doneKey);
  this.setState(o);
}
doUndo() {
  var S = this.state; if (!S.undo.length) { this.flash('Rien à annuler'); return; }
  var last = S.undo[S.undo.length - 1], o = Object.assign({}, last.s);
  o.undo = S.undo.slice(0, -1); o.redo = S.redo.concat([{ s: this.snap(), l: last.l }]);
  o.toast = 'Annulé : ' + last.l.replace(/ dans Grist.*$/, '') + ' · Grist revient à l’état d’avant'; o.tUndo = false; o.tRedo = true;
  this.setState(o);
}
doRedo() {
  var S = this.state; if (!S.redo.length) { this.flash('Rien à rétablir'); return; }
  var last = S.redo[S.redo.length - 1], o = Object.assign({}, last.s);
  o.redo = S.redo.slice(0, -1); o.undo = S.undo.concat([{ s: this.snap(), l: last.l }]);
  o.toast = 'Rétabli : ' + last.l; o.tUndo = true; o.tRedo = false;
  this.setState(o);
}
componentDidMount() {
  var self = this;
  this._kd = function (ev) { self.onKey(ev); };
  try { document.addEventListener('keydown', this._kd); } catch (e) { /* hors navigateur */ }
}
componentWillUnmount() { try { document.removeEventListener('keydown', this._kd); } catch (e) { /* hors navigateur */ } }
onKey(ev) {
  var S = this.state, t = ev.target, tag = t && t.tagName ? t.tagName.toLowerCase() : '';
  if (ev.key === 'Escape') { if (S.quick || S.modal || S.vmenu || S.pop) { this.setState({ quick: null, modal: '', vmenu: false, attrD: null, pop: null }); } return; }
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
  var k = (ev.key || '').toLowerCase();
  if ((ev.ctrlKey || ev.metaKey) && k === 'z') { ev.preventDefault(); if (ev.shiftKey) this.doRedo(); else this.doUndo(); return; }
  if ((ev.ctrlKey || ev.metaKey) && k === 'y') { ev.preventDefault(); this.doRedo(); return; }
  if (ev.ctrlKey || ev.metaKey || ev.altKey || S.modal || S.quick || S.pop) return;
  var V = { j: 'jour', s: 'semaine', m: 'mois', a: 'annee', l: 'liste' };
  if (V[k]) { this.goView(V[k]); return; }
  if (k === 't') { this.goTodayNow(); return; }
  if (k === 'arrowleft') this.nav(-1); else if (k === 'arrowright') this.nav(1);
}
goTodayNow() { var S = this.state, ds = this.ds(), T = this.today(), o = { focus: S.view === 'semaine' || S.view === 'equipe' ? monday(T) : T, miniM: '' }; if (S.view === 'creneaux' && ds.slotDays.indexOf(T) >= 0) o.slotDay = T; this.set(o); }
slots() { return this.ds().slots.concat(this.state.slotsX || []); }
componentDidUpdate() {
  if (this.state.quick && !this._qf) { this._qf = true; setTimeout(function () { try { var el = document.querySelector('.qk-t'); if (el) el.focus(); } catch (e) { /* hors navigateur */ } }, 30); }
  if (!this.state.quick) this._qf = false;
  var ap = this.state.pop && this.state.pop.k === 'attr' && this.state.attrD;
  if (ap && this._af !== this.state.attrD.tpl) { this._af = this.state.attrD.tpl; setTimeout(function () { try { var el = document.querySelector('.at-name'); if (el) { el.focus(); el.select(); } } catch (e) { /* hors navigateur */ } }, 30); }
  if (!ap) this._af = '';
  var t = this.state.toast; if (t === this._lt) return; this._lt = t;
  if (t) { var self = this; clearTimeout(this._tm); this._tm = setTimeout(function () { self.setState({ toast: '' }); }, this.state.tUndo || this.state.tRedo ? 7000 : 4200); }
}
canWrite() { return this.state.role !== 'visit'; }
isGest() { return this.state.role === 'gest'; }
theme() {
  var S = this.state, ds = this.ds(), T = DATA.themes, m = this.macroObj();
  if (!S.disp.dataTheme) return T.charte;
  return T[m ? m.theme : ds.ident.theme] || T.charte;
}
macroObj() { var S = this.state, ds = this.ds(); for (var i = 0; i < ds.macros.length; i++) if (ds.macros[i].id === S.macro) return ds.macros[i]; return null; }
orgOf(code) { var o = this.ds().orgs[code]; return o ? { code: code, name: o[0], color: o[1] } : { code: code, name: code, color: '#8a94a6' }; }
lgo(code, n) { var o = this.orgOf(code); return { code: code.length > 4 ? code.slice(0, 4) : code, name: o.name, st: 'background:' + o.color, n: n === undefined ? '' : n }; }
sesItems() {
  var S = this.state, ds = this.ds(), out = [];
  if (ds.events.some(function (e) { return e.src === 'ses'; })) return out;
  S.inst.forEach(function (ins) {
    ins.ses.forEach(function (s, k) {
      out.push({ id: 'ses-' + ins.id + '-' + k, d: s.d, d2: '', h1: s.h1, h2: s.h2, t: ins.name, st: s.odj.slice(0, 2).join(' · '), cat: 'Séance', tf: '', lieu: s.lieu, ville: '', adr: s.lieu,
        pub: ins.sub, cib: [], desc: 'Ordre du jour : ' + s.odj.join(' ; ') + '.', lien: '', org: Object.keys(ds.orgs)[0] === 'UB' ? 'PUI' : Object.keys(ds.orgs)[0], parts: [], th: [], mac: '', s: 'Publié', places: 0, src: 'ses', at: { Instance: ins.name, 'Statut de séance': s.st }, inst: ins.id });
    });
  });
  return out;
}
allItems() {
  var S = this.state, src = S.src;
  var evs = S.events.filter(function (e) { return (e.src === 'ev' && src.ev) || (e.src === 'task' && src.task) || (e.src === 'ses' && src.ses); });
  if (src.ses) evs = evs.concat(this.sesItems());
  return evs;
}
visible(e) {
  var S = this.state;
  if (e.s === 'Proposé') return S.role === 'gest' || S.role === 'contrib';
  if (e.s === 'Refusé') return S.role === 'gest';
  return true;
}
filtered(ignoreMacro) {
  var S = this.state, self = this, q = S.search.trim().toLowerCase(), T = this.today();
  return this.allItems().filter(function (e) {
    if (!self.visible(e)) return false;
    if (e.cal && S.calsOn[e.cal] === false) return false;
    if (S.macro && !ignoreMacro && e.mac !== S.macro && e.src === 'ev') return false;
    if (S.aud.length && !e.cib.some(function (c) { return S.aud.indexOf(c) >= 0; })) return false;
    if (S.cats.length && S.cats.indexOf(e.cat) < 0) return false;
    if (S.fth.length && !e.th.some(function (c) { return S.fth.indexOf(c) >= 0; })) return false;
    if (S.forg.length && S.forg.indexOf(e.org) < 0 && !e.parts.some(function (c) { return S.forg.indexOf(c) >= 0; })) return false;
    for (var fc in S.fat) { var sel = S.fat[fc]; if (!sel || !sel.length) continue; var fa = S.attrs.filter(function (a) { return a.col === fc; })[0]; if (fa && !self.attrMatch(e, fa, sel)) return false; }
    if (S.fst && e.s !== S.fst) return false;
    if (S.upcoming && (e.d2 || e.d) < T) return false;
    if (q && (e.t + ' ' + e.st + ' ' + e.lieu + ' ' + e.desc + ' ' + self.orgOf(e.org).name).toLowerCase().indexOf(q) < 0) return false;
    return true;
  }).sort(function (a, b) { return (a.d + (a.h1 || '00:00')).localeCompare(b.d + (b.h1 || '00:00')); });
}
onDay(evs, d) { return evs.filter(function (e) { return e.d === d || (e.d2 && e.d <= d && e.d2 >= d); }); }
counts(e) {
  var S = this.state, ds = this.ds(), p = S.part[e.id] || {}, y = 0, m = 0, rows = [];
  var mine = S.mine[e.id], c = ds.resp.choices, me = ds.me || Object.keys(ds.orgs)[0];
  Object.keys(p).forEach(function (o) { rows.push([o, p[o][0], p[o][1]]); });
  if (mine) { var r = rows.filter(function (x) { return x[0] === me; })[0]; if (!r) { r = [me, 0, 0]; rows.push(r); } if (mine === c[0]) r[1]++; else if (mine === c[1]) r[2]++; }
  rows.forEach(function (r) { y += r[1]; m += r[2]; });
  rows.sort(function (a, b) { return b[1] - a[1]; });
  return { y: y, m: m, rows: rows };
}
respond(e, choice, ev) {
  this.stop(ev);
  var S = this.state, ds = this.ds();
  if (!this.canWrite()) { this.flash('En visite, rien ne s’écrit : connectez-vous pour répondre'); return; }
  var mine = Object.assign({}, S.mine), had = mine[e.id];
  if (had === choice) { delete mine[e.id]; this.write({ mine: mine }, 'Réponse retirée dans Grist (table ' + ds.resp.table + ')', 'respond'); return; }
  mine[e.id] = choice;
  this.write({ mine: mine }, '« ' + choice + ' » enregistré dans Grist (table ' + ds.resp.table + ', colonne ' + ds.resp.col + ')', 'respond');
}
respBtns(e, withIc, max) {
  var S = this.state, ds = this.ds(), self = this, cur = S.mine[e.id];
  var choices = e.src === 'ses' && ds.instResp.length ? ds.instResp : ds.resp.choices;
  var ics = ['i-check', 'i-q', 'i-x'];
  var full = e.places && this.counts(e).y >= e.places;
  return choices.slice(0, max || 3).map(function (c, k) {
    var lab = c, tip = 'Écrit votre réponse dans Grist';
    if (k === 0 && full && cur !== c) { lab = 'Liste d’attente'; tip = 'Complet : vous passez en liste d’attente'; }
    if (!self.canWrite()) tip = 'En visite, rien ne s’écrit : connectez-vous pour répondre';
    return { label: lab, ic: ics[k] || 'i-check', cls: (cur === c ? 'on ' : '') + (self.canWrite() ? '' : 'dis'), tip: tip, pick: function (ev) { self.respond(e, c, ev); } };
  });
}
openItem(e, ev) {
  this.stop(ev);
  if (e.busy) { var c0 = this.calOf(e.cal); this.flash((c0 ? c0.name : 'Cette personne') + ' ne partage que ses disponibilités : « Occupé », sans le détail'); return; }
  var o = { modal: 'fiche', sel: e.id, fpos: this.popPos(ev, 400, 380), quick: null };
  if (e.src === 'ses') o.done = this.mark('session');
  this.set(o);
}
findItem(id) { var all = this.allItems(); for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i]; return null; }
publish(e, st) {
  var self = this, evs = this.state.events.map(function (x) { return x.id === e.id ? Object.assign({}, x, { s: st }) : x; });
  this.write({ events: evs, modal: '' }, st === 'Publié' ? '« ' + e.t + ' » publié : Statut = Publié dans Grist' : '« ' + e.t + ' » refusé : Statut = Refusé dans Grist', st === 'Publié' ? 'publish' : '');
}
moveTo(id, d, h) {
  var e = this.state.events.filter(function (x) { return x.id === id; })[0]; if (!e || (e.d === d && (!h || h === e.h1))) { this.setState({ dropDay: '', dropAt: '' }); return; }
  var why = this.writeWhy(e); if (why) { this.flash(why); this.setState({ dropDay: '', dropAt: '' }); return; }
  var dur = e.h1 && e.h2 ? mins(e.h2) - mins(e.h1) : 60;
  var evs = this.state.events.map(function (x) { if (x.id !== id) return x; var o = { d: d, d2: x.d2 ? add(d, Math.round((ms(x.d2) - ms(x.d)) / 864e5)) : '' }; if (h) { o.h1 = h; o.h2 = hm(Math.min(24 * 60 - 15, mins(h) + dur)); } return Object.assign({}, x, o); });
  this.write({ events: evs, dragId: '', dropDay: '', dropAt: '' }, '« ' + e.t + ' » déplacé au ' + shortD(d) + (h ? ', ' + fh(h) : '') + ' : Début modifié dans Grist', h ? 'drag2' : 'drag');
}
writeWhy(e) {
  var S = this.state, ds = this.ds();
  if (!this.canWrite()) return 'En visite, rien ne s’écrit : connectez-vous pour modifier';
  if (e.src !== 'ev' && e.src !== 'task') return 'Cet élément vient d’une autre table : modifiez-le dans sa vue';
  if (e.cal) { var c = this.calOf(e.cal); if (c && c.lvl !== 'edit') return '« ' + c.name + ' » : lecture seule (partagé avec vous sans droit de modifier)'; return ''; }
  if (S.role === 'part') return 'Déplacer demande le rôle Contribution ou Gestion (droit d’écriture sur la table)';
  return '';
}
calOf(id) { var c = this.state.cals.filter(function (x) { return x.id === id; })[0]; return c || null; }
canResp(e) { if (e.src === 'task' || e.busy || !this.ds().resp) return false; if (this.ds().cals.length) return !!e.inv; return e.s === 'Publié'; }
grow(e, ev) {
  this.stop(ev);
  var why = this.writeWhy(e); if (why) { this.flash(why); return; }
  var step = this.state.disp.step;
  var evs = this.state.events.map(function (x) { if (x.id !== e.id) return x; var m = mins(x.h2 || x.h1) + step; return Object.assign({}, x, { h2: pad(Math.floor(m / 60)) + ':' + pad(m % 60) }); });
  this.write({ events: evs }, '« ' + e.t + ' » étiré de ' + step + ' min : Fin modifiée dans Grist');
}
nav(dir) {
  var S = this.state, v = S.view, f = S.focus, ds = this.ds();
  if (v === 'jour') f = add(f, dir); else if (v === 'semaine' || v === 'liste') f = add(f, 7 * dir);
  else if (v === 'equipe') f = add(f, 7 * dir); else if (v === 'mois' || v === 'bilan' || v === 'programme') f = addM(f, dir); else if (v === 'annee') f = iso(yr(f) + dir, 0, 1);
  else if (v === 'creneaux') { var i = ds.slotDays.indexOf(S.slotDay) + dir; if (i >= 0 && i < ds.slotDays.length) this.set({ slotDay: ds.slotDays[i] }); else this.flash('Pas d’autre jour de créneaux'); return; }
  this.set({ focus: f, miniM: '' });
}
goView(v) {
  var why = this.viewWhy(v); if (why) { this.flash(why); this.setState({ vmenu: false }); return; }
  var o = { view: v };
  if (v === 'semaine' || v === 'equipe') o.focus = monday(this.state.focus);
  this.set(o);
}
viewWhy(v) {
  var S = this.state, ds = this.ds();
  if (v === 'equipe' && !S.src.abs) return S.src.abs === null ? 'Équipe : reliez une table d’absences (Personne, Début, Fin, Type) : roue › Tables et colonnes' : 'Équipe : cochez l’agenda « ' + ds.srcNames.abs + ' » à gauche';
  if (v === 'creneaux' && !S.ext.planning) return this.extWhy('Planning+ (Créneaux)');
  if (v === 'creneaux' && !S.src.slots) return 'Créneaux : cochez la source « Créneaux bénévoles »';
  if (v === 'programme' && !this.canWrite()) return 'Mon programme : connectez-vous, vos réponses sont enregistrées à votre nom';
  if (v === 'bilan' && !this.isGest()) return 'Bilan : réservé à la gestion';
  return '';
}
