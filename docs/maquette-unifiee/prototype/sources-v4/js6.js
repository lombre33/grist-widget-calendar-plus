popPos(ev, w, h) {
  var mid = 'left:50%;top:50%;transform:translate(-50%,-50%)';
  try {
    var t = ev && ev.currentTarget, root = t && t.closest ? t.closest('.root') : null;
    if (!root) return mid;
    var R = root.getBoundingClientRect(), r = t.getBoundingClientRect(), cx = ev.clientX || (r.left + r.width / 2);
    if (r.width > w * 0.9) { r = { left: cx - 6, right: cx + 6, top: (ev.clientY || r.top) - 10 }; }
    var x = r.right + 8 - R.left, y = r.top - R.top;
    if (x + w > R.width - 8) x = r.left - R.left - w - 8;
    if (x < 8) x = Math.max(8, Math.min(R.width - w - 8, cx - R.left - w / 2));
    y = Math.max(56, Math.min(R.height - h - 8, y));
    if (R.height < h + 64) y = 8;
    return 'left:' + Math.round(x) + 'px;top:' + Math.round(y) + 'px';
  } catch (e) { return mid; }
}
quickKinds() {
  var S = this.state, ds = this.ds(), gest = this.isGest(), k = [];
  if (S.role === 'visit') return k;
  if (S.src.ev && (!ds.moder || S.role !== 'part' || ds.ext.form)) k.push('ev');
  if (ds.cals.length && S.src.task) k.push('task');
  if (S.src.abs !== null && S.src.abs !== undefined && ds.people.length) k.push('abs');
  if (ds.inst.length && gest && (S.src.ses || !S.src.ev)) k.push('ses');
  if (S.view === 'equipe') k.sort(function (a, b) { return (b === 'abs') - (a === 'abs'); });
  return k;
}
openQuick(o, ev) {
  this.stop(ev);
  var S = this.state, ds = this.ds(), kinds = this.quickKinds();
  if (S.role === 'visit') { this.flash('En visite, rien ne s’écrit : connectez-vous pour créer'); return; }
  if (!kinds.length) { this.flash('Créer demande le rôle Contribution (ou le formulaire de Form+)'); return; }
  var k = o.kind && kinds.indexOf(o.kind) >= 0 ? o.kind : kinds[0];
  var cal = (S.cals.filter(function (c) { return c.lvl === 'edit' && c.id !== 'taches' && S.calsOn[c.id] !== false; })[0] || {}).id || '';
  var cat = k === 'abs' ? (o.res ? 'Réservation' : 'CA') : (k === 'ses' ? (o.inst || (S.inst[0] && S.inst[0].id)) : ds.cats[0]);
  this.setState({ quick: { kind: k, d: o.d, h: k === 'abs' || k === 'task' ? '' : (o.h || ''), h0: o.h || '', t: '', cal: cal, cat: cat, person: o.person || '', res: !!o.res, half: o.half || '', dur: 60, pos: this.popPos(ev, 372, 330) },
    more: false, vmenu: false, modal: '', toast: '' });
}
quickVals() {
  var S = this.state, ds = this.ds(), self = this, Q = S.quick, gest = this.isGest(), kinds = this.quickKinds(), k = Q.kind;
  var up = function (o) { self.setState({ quick: Object.assign({}, self.state.quick, o) }); };
  var LBL = { ev: ds.moder && !gest ? 'Proposition' : 'Événement', task: 'Tâche', abs: 'Absence', ses: 'Séance' };
  var day = JOURS_L[dow(Q.d)] + ' ' + dd(Q.d) + ' ' + MOIS[mo(Q.d)];
  var when = day + (Q.h ? ' · ' + fh(Q.h) + ' – ' + fh(hm(Math.min(1439, mins(Q.h) + Q.dur))) : (k === 'abs' ? ' · ' + (Q.half ? Q.half : 'journée entière') : ' · journée'));
  var durs = k === 'ev' || k === 'ses' ? [[30, '30 min'], [60, '1 h'], [90, '1 h 30'], [120, '2 h'], [0, 'Journée']].map(function (x) {
    var on = x[0] ? (Q.h && Q.dur === x[0]) : !Q.h;
    return { label: x[1], cls: on ? 'on' : '', pick: function () { if (!x[0]) up({ h: '' }); else up({ dur: x[0], h: Q.h || Q.h0 || '10:00' }); } };
  }) : [];
  var chips = [], chipLabel = '';
  if (k === 'ev' && ds.cals.length) { chipLabel = 'Agenda'; chips = S.cals.filter(function (c) { return c.lvl === 'edit' && c.id !== 'taches'; }).map(function (c) { return { label: c.name, cls: Q.cal === c.id ? 'on' : '', dot: 'background:' + c.c[2], pick: function () { up({ cal: c.id }); } }; }); }
  else if (k === 'ev') { chipLabel = 'Catégorie'; chips = ds.cats.slice(0, 7).map(function (c) { return { label: c, cls: Q.cat === c ? 'on' : '', dot: 'background:' + kc(c)[1], pick: function () { up({ cat: c }); } }; }); }
  else if (k === 'abs') { chipLabel = 'Type'; chips = (Q.res ? ['Réservation'] : ['CA', 'RTT', 'Télétravail', 'Formation']).map(function (c) { return { label: c, cls: Q.cat === c ? 'on' : '', dot: 'background:#8a94a6', pick: function () { up({ cat: c }); } }; }); }
  else if (k === 'ses') { chipLabel = 'Instance'; chips = S.inst.map(function (i) { return { label: i.name, cls: Q.cat === i.id ? 'on' : '', dot: 'background:' + kc(i.id)[1], pick: function () { up({ cat: i.id }); } }; }); }
  var person = Q.person || ME_PERSON[ds.id] || 'Vous';
  var tbl = k === 'task' ? ds.tables.task : (k === 'abs' ? ds.tables.abs : (k === 'ses' ? ds.tables.ses : ds.tables.ev));
  var note = k === 'ev' ? (ds.moder && !gest ? 'Arrive en « Proposé » : la gestion relit avant publication. ' : '') + 'S’écrit dans la table ' + tbl + ' de ce document Grist.'
    : (k === 'abs' ? (Q.res ? 'Réservation de ' + person + ' : un conflit est signalé, jamais refusé.' : 'Demande de ' + person + ' : elle part au N+1, puis à la RH.') : (k === 'task' ? 'S’écrit dans la table ' + tbl + ' ; cochez-la quand c’est fait.' : 'S’ajoute à l’instance choisie (table ' + tbl + ').'));
  return { kinds: kinds.map(function (x) { return { label: LBL[x], cls: x === k ? 'on' : '', pick: function () { var o = { kind: x, h: x === 'abs' || x === 'task' ? '' : (Q.h || Q.h0 || ''), cat: x === 'abs' ? (Q.res ? 'Réservation' : 'CA') : (x === 'ses' ? (S.inst[0] && S.inst[0].id) : ds.cats[0]) }; up(o); } }; }),
    oneKind: kinds.length < 2, manyKinds: kinds.length > 1, kindTitle: LBL[k], chipIc: k === 'ev' && ds.cals.length ? 'i-cal' : 'i-tag', pos: Q.pos, t: Q.t, ph: k === 'abs' ? 'Motif (facultatif, visible par la gestion)' : (k === 'task' ? 'Ajouter une tâche' : (k === 'ses' ? 'Premier point de l’ordre du jour' : 'Ajouter un titre')),
    onT: function (ev) { up({ t: ev.target.value }); }, onKey: function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); self.saveQuick(); } if (ev.key === 'Escape') self.setState({ quick: null }); },
    when: when, hasDur: durs.length > 0, durs: durs, hasChips: chips.length > 0, chipLabel: chipLabel, chips: chips, hasPerson: k === 'abs', person: person, note: note,
    saveLabel: k === 'abs' ? 'Envoyer la demande' : (k === 'ev' && ds.moder && !gest ? 'Envoyer' : 'Enregistrer'),
    more: function () {
      if (k === 'task') { self.flash('Une tâche n’a qu’un titre et une échéance : tout est ici'); return; }
      self.setState({ quick: null, modal: 'add', addD: { kind: k, t: k === 'abs' ? '' : Q.t, d: Q.d, d2: Q.d, h: Q.h, cat: Q.cat, aud: [], lieu: '', desc: k === 'abs' ? Q.t : '', poster: false, person: Q.person, cal: Q.cal } });
    },
    save: function () { self.saveQuick(); } };
}
saveQuick() {
  var S = this.state, ds = this.ds(), Q = S.quick, gest = this.isGest(), id = 'q' + Date.now();
  if (!Q) return;
  if (Q.kind === 'abs' || Q.kind === 'ses') { this.saveAdd({ kind: Q.kind, t: Q.kind === 'abs' ? '' : Q.t, d: Q.d, d2: Q.d, h: Q.kind === 'ses' ? (Q.h || '14:00') : Q.half, cat: Q.cat, aud: [], lieu: '', desc: Q.kind === 'abs' ? Q.t : '', poster: false, person: Q.person }); return; }
  var t = Q.t.trim() || '(Sans titre)', isT = Q.kind === 'task';
  var c = isT ? this.calOf('taches') : this.calOf(Q.cal);
  var e = { id: id, d: Q.d, d2: '', h1: isT ? '' : Q.h, h2: !isT && Q.h ? hm(Math.min(1439, mins(Q.h) + Q.dur)) : '', t: t, st: '', cat: isT ? 'Tâche' : Q.cat, tf: '', lieu: '', ville: '', adr: '', pub: '', cib: [], desc: '', lien: '',
    org: ds.me || Object.keys(ds.orgs)[0], parts: [], th: [], mac: S.macro && this.macroObj() && Q.d >= this.macroObj().d && Q.d <= this.macroObj().d2 ? S.macro : '', s: !ds.moder || gest ? 'Publié' : 'Proposé', places: 0,
    src: isT ? 'task' : 'ev', at: {}, cal: c ? c.id : '', inv: false, rec: '', busy: false, priv: false };
  if (c && c.id !== 'moi' && c.id !== 'taches') e.org = { eq: 'EQ', proj: 'PRJ' }[c.id] || e.org;
  var msg = e.s === 'Proposé' ? '« ' + t + ' » proposé : ligne ajoutée dans Grist (statut Proposé)' : '« ' + t + ' » ajouté' + (c ? ' à « ' + c.name + ' »' : '') + ' : ligne écrite dans la table ' + (isT ? ds.tables.task : ds.tables.ev);
  var o = { events: S.events.concat([e]), quick: null };
  if (S.calsOn[e.cal] === false) { var co = Object.assign({}, S.calsOn); co[e.cal] = true; o.calsOn = co; }
  this.write(o, msg, e.s === 'Proposé' ? 'propose' : 'quick');
  if (e.s !== 'Proposé') { var d = Object.assign({}, this.state.done); d.quick = true; this.setState({ done: d }); }
}
toggleTask(e, ev) {
  this.stop(ev);
  var why = this.writeWhy(e); if (why) { this.flash(why); return; }
  var td = Object.assign({}, this.state.tdone), was = !!td[e.id]; td[e.id] = !was;
  this.write({ tdone: td }, '« ' + e.t + ' » ' + (was ? 'rouverte' : 'faite') + ' : colonne Fait ' + (was ? 'décochée' : 'cochée') + ' dans Grist', 'task');
}
gridVals(evs, days) {
  var S = this.state, ds = this.ds(), self = this, T = this.today(), h1 = S.disp.h1, h2 = S.disp.h2, span = (h2 - h1) * 60, now = mins(ds.now), Q = S.quick, mac = this.macroObj(), single = days.length === 1;
  var pct = function (m) { return (Math.max(0, Math.min(span, m - h1 * 60)) / span * 100).toFixed(3) + '%'; };
  var hours = []; for (var h = h1 + 1; h < h2; h++) hours.push({ l: h + ' h', st: 'top:' + pct(h * 60) });
  var cols = days.map(function (d) {
    var list = self.onDay(evs, d), we = dow(d) >= 5, hol = ds.hol.indexOf(d) >= 0;
    var timed = list.filter(function (e) { return e.h1 && (!e.d2 || e.d2 === e.d); }), ad = list.filter(function (e) { return !e.h1 || (e.d2 && e.d2 !== e.d); });
    timed.sort(function (a, b) { return mins(a.h1) - mins(b.h1) || (mins(b.h2 || b.h1) - mins(a.h2 || a.h1)); });
    var placed = [], cluster = [], cEnd = -1;
    var flush = function () { var colEnd = []; cluster.forEach(function (p) { var c = 0; while (colEnd[c] !== undefined && colEnd[c] > p.a) c++; colEnd[c] = p.b; p.c = c; }); var n = Math.max(1, colEnd.length); cluster.forEach(function (p) { p.n = n; placed.push(p); }); cluster = []; };
    timed.forEach(function (e) { var a = mins(e.h1), b = e.h2 ? mins(e.h2) : a + 60; if (b <= a) b = a + 30; if (cluster.length && a >= cEnd) { flush(); cEnd = -1; } cluster.push({ e: e, a: a, b: b }); cEnd = Math.max(cEnd, b); });
    flush();
    var evv = placed.map(function (p) {
      var e = p.e, w = 100 / p.n, short = p.b - p.a <= 45, past = d < T || (d === T && p.b <= now), canW = !self.writeWhy(e), wid = p.c < p.n - 1 ? w * 1.35 : w;
      return { t: e.t, sub: short ? ', ' + fh(e.h1) : fh(e.h1) + ' – ' + fh(e.h2 || hm(p.b)) + (e.lieu && !single ? '' : (e.lieu ? ' · ' + e.lieu : '')), lieu: !short && e.lieu && !single ? e.lieu : '', hasLieu: !short && !!e.lieu && !single,
        cls: (short ? 'short ' : '') + (e.s === 'Proposé' ? 'prop ' : '') + (e.busy ? 'busy ' : '') + (past ? 'past ' : '') + (e.inv && !S.mine[e.id] && self.canWrite() ? 'pend ' : '') + (S.mine[e.id] === (ds.resp && ds.resp.choices[2]) ? 'decl ' : '') + (S.sel === e.id && S.modal === 'fiche' ? 'sel' : ''),
        st: kstE(e) + 'top:' + pct(p.a) + ';height:calc(' + ((Math.min(p.b, h2 * 60) - Math.max(p.a, h1 * 60)) / span * 100).toFixed(3) + '% - 2px);left:calc(' + (p.c * w).toFixed(2) + '% + 1px);width:calc(' + Math.min(wid, 100 - p.c * w).toFixed(2) + '% - 4px);z-index:' + (2 + p.c),
        tip: e.t + ' · ' + fh(e.h1) + (e.h2 ? ' – ' + fh(e.h2) : '') + (e.lieu ? ' · ' + e.lieu : ''), drag: canW && !e.busy ? 'true' : 'false', canGrow: canW && !short && !e.busy, hasRec: !!e.rec,
        start: function (ev) { if (ev && ev.dataTransfer) { ev.dataTransfer.setData('text/plain', e.id); ev.dataTransfer.effectAllowed = 'move'; } self._drag = e.id; },
        end: function () { self.setState({ dropAt: '' }); }, open: function (ev) { self.openItem(e, ev); }, grow: function (ev) { self.grow(e, ev); } };
    });
    var cells = [];
    for (var m = h1 * 60; m < h2 * 60; m += 30) (function (m) {
      var key = d + ' ' + hm(m);
      cells.push({ cls: (m % 60 ? 'half' : 'hour') + (S.dropAt === key ? ' drop' : ''), st: 'top:' + pct(m) + ';height:' + (30 / span * 100).toFixed(3) + '%', tip: shortD(d) + ', ' + fh(hm(m)),
        pick: function (ev) { self.openQuick({ d: d, h: hm(m) }, ev); },
        over: function (ev) { if (ev && ev.preventDefault) ev.preventDefault(); if (self.state.dropAt !== key) self.setState({ dropAt: key }); },
        drop: function (ev) { if (ev && ev.preventDefault) ev.preventDefault(); var id = (ev && ev.dataTransfer && ev.dataTransfer.getData('text/plain')) || self._drag; self._drag = ''; if (id) self.moveTo(id, d, hm(m)); else self.setState({ dropAt: '' }); } });
    })(m);
    var abs = S.src.abs ? self.absOn(d) : [], MAXAD = single ? 6 : 3;
    var adv = ad.slice(0, MAXAD).map(function (e) {
      var isT = e.src === 'task', done = !!S.tdone[e.id];
      return { t: e.t, kst: kstE(e), cls: (isT ? 'task ' : '') + (done ? 'done ' : '') + (e.s === 'Proposé' ? 'prop' : ''), isTask: isT && !!e.cal, tip: (isT ? (done ? 'Tâche faite · ' : 'Tâche · ') : 'Journée · ') + e.t, doneCls: done ? 'on' : '',
        toggle: function (ev) { self.toggleTask(e, ev); }, open: function (ev) { self.openItem(e, ev); } };
    });
    var ghost = !!(Q && Q.d === d && Q.h && (Q.kind === 'ev' || Q.kind === 'ses'));
    return { dow: JOURS[dow(d)].replace('.', ''), num: dd(d), cls: (d === T ? 'tod ' : '') + (we ? 'we ' : '') + (hol ? 'hol ' : '') + (mac && d >= mac.d && d <= mac.d2 ? 'mac' : ''),
      ccls: (we ? 'we ' : '') + (hol ? 'hol ' : '') + (d === T ? 'tod' : ''), hol: hol ? 'férié' : '',
      pick: function () { if (!single) self.set({ view: 'jour', focus: d }); }, ptip: single ? frDate(d) : 'Voir le ' + frDate(d) + ' en vue Jour',
      ad: adv, hasMoreAd: ad.length > MAXAD, moreAd: '+' + (ad.length - MAXAD), moreAdPick: function (ev) { self.stop(ev); self.set({ view: 'jour', focus: d }); },
      hasAbs: abs.length > 0, absLabel: self.absLabel(abs), absPick: function (ev) { self.stop(ev); self.set({ view: 'equipe', focus: monday(d) }); },
      addAllDay: function (ev) { self.openQuick({ d: d, h: '' }, ev); }, adTip: 'Créer le ' + shortD(d) + ', sur la journée', cells: cells, evs: evv,
      hasNow: d === T && now > h1 * 60 && now < h2 * 60, nowSt: 'top:' + pct(now),
      hasGhost: ghost, ghostSt: ghost ? 'top:' + pct(mins(Q.h)) + ';height:calc(' + ((Q.dur || 60) / span * 100).toFixed(3) + '% - 2px)' : '', ghostL: ghost ? (Q.t || '(Sans titre)') : '', ghostH: ghost ? fh(Q.h) + ' – ' + fh(hm(mins(Q.h) + (Q.dur || 60))) : '' };
  });
  return { days: cols, cols: 'grid-template-columns:52px repeat(' + days.length + ',minmax(0,1fr))', hours: hours, inH: 'min-height:' + ((h2 - h1) * 46) + 'px', single: single,
    cls: single ? 'one' : '', tz: 'UTC+1' };
}
weekDays() {
  var S = this.state, m0 = monday(S.focus), out = [];
  for (var i = 0; i < 7; i++) { var d = add(m0, i); if (S.disp.workdays && i >= 5) continue; out.push(d); }
  return out;
}
sideVals() {
  var S = this.state, ds = this.ds(), self = this, secs = [], items = this.allItems();
  function tog(key, v) { return function () { var a = S[key].slice(), i = a.indexOf(v); if (i >= 0) a.splice(i, 1); else a.push(v); var o = {}; o[key] = a; self.setState(o); }; }
  var push = function (k, title, rows, x) {
    var open = S.secs[k] === undefined ? k.indexOf('at_') !== 0 : S.secs[k] !== false, n = rows.filter(function (r) { return r.on === 'on'; }).length, isF = ['aud', 'cat', 'th', 'org', 'st', 'opt'].indexOf(k) >= 0;
    isF = isF || k.indexOf('at_') === 0;
    var o = Object.assign({ title: title, rows: open ? rows : [], open: open, chev: open ? 'open' : '', badge: isF && n ? n + '' : '', hasBadge: isF && n > 0, exp: open ? 'true' : 'false', hasMenu: false, menuTip: '', menu: function () {},
      toggle: function () { var s = Object.assign({}, S.secs); s[k] = !open; self.setState({ secs: s }); }, hasLink: false, linkLabel: '', link: function () {} }, x || {});
    if (!open) o.hasLink = false;
    secs.push(o);
  };
  var row = function (o) { return Object.assign({ name: '', sub: '', hasSub: false, on: '', col: 'color:#5f6b7e', cls: '', tip: '', pick: function () {}, hasAct: false, actIc: 'i-users', actTip: '', act: function () {}, radio: '' }, o); };
  if (ds.cals.length) {
    [['mine', 'Mes agendas'], ['team', 'Agendas d’équipe'], ['others', 'Partagés avec moi']].forEach(function (g) {
      var rows = S.cals.filter(function (c) { return c.grp === g[0]; }).map(function (c) {
        var on = S.calsOn[c.id] !== false, canShare = (c.own || c.grp === 'team') && c.id !== 'taches';
        return row({ name: c.name, sub: c.sub, hasSub: true, on: on ? 'on' : '', col: 'color:' + c.c[2], tip: on ? 'Masquer cet agenda' : 'Afficher cet agenda',
          pick: function () { var o = Object.assign({}, S.calsOn); o[c.id] = !on; self.setState({ calsOn: o }); },
          hasAct: canShare, actIc: 'i-share2', actTip: 'Partager « ' + c.name + ' »', act: function (ev) { self.stop(ev); self.set({ modal: 'share', shareFor: c.id }); } });
      });
      var x = g[0] === 'team' ? { hasLink: true, linkLabel: 'Créer un agenda d’équipe', link: function () { self.openNewCal(); } } : (g[0] === 'others' ? { hasLink: true, linkLabel: 'Ajouter l’agenda d’un·e collègue', link: function () { self.addColleague(); } } : {});
      push('cal_' + g[0], g[1], rows, x);
    });
  } else {
    var sv = this.srcVals();
    push('cal', 'Agendas', sv.map(function (s) { return row({ name: s.name, sub: s.sub, hasSub: true, on: s.on, col: s.col, cls: s.cls, tip: s.tip, pick: s.pick, hasAct: s.linked, actIc: 'i-more', actTip: 'Options de « ' + s.name + ' »', act: function (ev) { self.openPop('ag', ev, { src: s.k }); } }); }),
      { hasLink: true, linkLabel: 'Relier une table…', link: function () { var k = ['ev', 'abs', 'ses', 'task', 'slots'].filter(function (x) { return S.src[x] === null || S.src[x] === undefined; })[0] || 'ev'; self.openLink(k); } });
  }
  if (ds.macros.length) push('mac', 'Macro-événements', this.macroVals().map(function (m, i) { var mm = ds.macros[i]; return row({ name: m.name, sub: m.dates, hasSub: true, on: m.cls === 'on' ? 'on' : '', col: 'color:' + DATA.themes[mm.theme].th, tip: m.tip, pick: m.pick, radio: 'radio' }); }));
  if (ds.moder && (S.role === 'gest' || S.role === 'contrib')) push('st', 'Statut', ['Publié', 'Proposé'].map(function (s) { return row({ name: s, on: S.fst === s ? 'on' : '', radio: 'radio', pick: function () { self.setState({ fst: S.fst === s ? '' : s }); } }); }));
  push('opt', 'Période', [row({ name: 'À venir seulement', sub: 'Masque ce qui est passé', hasSub: true, on: S.upcoming ? 'on' : '', pick: function () { self.setState({ upcoming: !S.upcoming }); } })]);
  var hidden = this.attrSections(push, row, tog, items), gest = this.isGest();
  var nfat = Object.keys(S.fat).reduce(function (a, k) { return a + (S.fat[k] || []).length; }, 0);
  var all = S.aud.length + S.cats.length + S.fth.length + S.forg.length + nfat + (S.fst ? 1 : 0) + (S.upcoming ? 1 : 0) + (S.search ? 1 : 0);
  return { secs: secs, hasClear: all > 0, clearLabel: 'Effacer les filtres (' + all + ')', clear: function () { self.setState({ aud: [], cats: [], fth: [], forg: [], fat: {}, fst: '', upcoming: false, search: '' }); },
    addAttrCls: gest ? '' : 'dis', addAttrTip: gest ? 'Une vraie colonne de Grist, créée sur votre geste, qui devient une rubrique' : 'Créer une colonne : réservé à la gestion (droit sur la structure)',
    addAttr: function (ev) { if (!gest) { self.flash('Créer une colonne : réservé à la gestion'); return; } self.openPop('attr', ev); },
    hasHidden: hidden.length > 0, hiddenLabel: hidden.length + (hidden.length > 1 ? ' rubriques masquées · les afficher' : ' rubrique masquée · l’afficher'), showHidden: function () { self.setState({ hidRub: [] }); } };
}
viewMenuVals() {
  var S = this.state, self = this, v = S.view;
  var G = [[['jour', 'Jour', 'J'], ['semaine', 'Semaine', 'S'], ['mois', 'Mois', 'M'], ['annee', 'Année', 'A'], ['liste', 'Liste', 'L']], [['equipe', 'Équipe', ''], ['creneaux', 'Créneaux', '']], [['programme', 'Mon programme', ''], ['bilan', 'Bilan', '']]];
  var groups = G.map(function (g) { return { items: g.map(function (x) { var why = self.viewWhy(x[0]); return { label: x[1], key: x[2], hasKey: !!x[2], why: why, hasWhy: !!why, cls: (v === x[0] ? 'on ' : '') + (why ? 'off' : ''), pick: function () { self.goView(x[0]); } }; }) }; });
  var opts = [];
  opts.push({ label: 'Grille des heures', sub: 'Jour et Semaine ; sinon les événements seuls, en cartes', on: S.wkMode === 'heures' ? 'on' : '', pick: function () { self.setState({ wkMode: S.wkMode === 'heures' ? 'cartes' : 'heures', vmenu: false, done: self.mark('mode') }); } });
  opts.push({ label: 'Week-ends', sub: 'Samedi et dimanche dans la Semaine', on: S.disp.workdays ? '' : 'on', pick: function () { var d = clone(S.disp); d.workdays = !d.workdays; self.setState({ disp: d }); } });
  opts.push({ label: 'Numéros de semaine', sub: 'Norme ISO', on: S.disp.wn ? 'on' : '', pick: function () { var d = clone(S.disp); d.wn = !d.wn; self.setState({ disp: d }); } });
  if (v === 'mois') opts.push({ label: 'Heure dans le Mois', sub: 'Avant le titre des pastilles', on: S.disp.second ? 'on' : '', pick: function () { var d = clone(S.disp); d.second = !d.second; self.setState({ disp: d }); } });
  var hrs = (v === 'jour' || v === 'semaine') && S.wkMode === 'heures';
  var step = function (key, dir) { return function (ev) { self.stop(ev); var d = clone(S.disp); if (key === 'h1') d.h1 = Math.max(0, Math.min(d.h2 - 2, d.h1 + dir)); else d.h2 = Math.max(d.h1 + 2, Math.min(24, d.h2 + dir)); self.setState({ disp: d }); }; };
  return { groups: groups, opts: opts, hasHours: hrs, h1: S.disp.h1 + ' h', h2: S.disp.h2 + ' h', h1m: step('h1', -1), h1p: step('h1', 1), h2m: step('h2', -1), h2p: step('h2', 1),
    foot: 'Ces choix d’affichage restent dans votre navigateur.' };
}
bandVals() {
  var S = this.state, ds = this.ds(), self = this, m = this.macroObj();
  if (!m) return null;
  var n = Object.keys(S.mine).filter(function (k) { var c = S.mine[k]; return c === ds.resp.choices[0] || c === ds.resp.choices[1]; }).length, pw = this.viewWhy('programme');
  return { title: m.name, sub: m.sub, hasImg: !!m.img, noImg: !m.img, imgSt: m.img ? 'background-image:url(' + m.img + ')' : '', initials: m.short,
    progN: n, progCls: (S.view === 'programme' ? 'on ' : '') + (pw ? 'dis' : ''), progTip: pw || 'Les événements auxquels vous avez répondu', goProg: function () { self.goView('programme'); },
    leave: function () { self.set({ macro: '' }); } };
}
shareVals() {
  var S = this.state, ds = this.ds(), self = this, cal = this.calOf(S.shareFor); if (!cal) return null;
  var L = [['dispo', 'Disponibilités'], ['details', 'Détails'], ['edit', 'Modifier']];
  var save = function (share, msg) { if (!self.canWrite()) { self.flash('En visite, rien ne s’écrit'); return; } var cals = S.cals.map(function (c) { return c.id === cal.id ? Object.assign({}, c, { share: share }) : c; }); self.write({ cals: cals }, msg, 'share'); };
  var IC = { group: 'i-users', space: 'i-table', person: 'i-person' }, KIND = { group: 'Groupe', space: 'Espace', person: 'Personne' };
  var rows = (cal.share || []).map(function (s, i) {
    return { ic: IC[s.k], n: s.n, sub: s.sub, lv: L.map(function (l) { return { label: l[1], cls: s.lvl === l[0] ? 'on' : '', pick: function () { if (s.lvl === l[0]) return; var sh = cal.share.map(function (x, j) { return j === i ? Object.assign({}, x, { lvl: l[0] }) : x; }); save(sh, '« ' + s.n + ' » voit maintenant : ' + l[1].toLowerCase() + ' (table Partages)'); } }; }),
      remove: function () { save(cal.share.filter(function (x, j) { return j !== i; }), 'Partage avec « ' + s.n + ' » retiré : ligne supprimée dans la table Partages'); } };
  });
  var avail = ds.gfsDir.filter(function (g) { return !(cal.share || []).some(function (s) { return s.n === g.n; }); }).map(function (g) {
    return { ic: IC[g.k], n: g.n, sub: g.sub, kind: KIND[g.k], add: function () { save((cal.share || []).concat([Object.assign({}, g, { lvl: 'details' })]), 'Agenda partagé avec « ' + g.n + ' » (détails) : ligne ajoutée dans la table Partages'); } };
  });
  return { title: 'Partager « ' + cal.name + ' »', rows: rows, hasRows: rows.length > 0, noRows: !rows.length, avail: avail, hasAvail: avail.length > 0,
    pickPerson: function () { if ((cal.share || []).some(function (s) { return s.n === 'Personne F'; })) { self.flash('Personne F voit déjà cet agenda'); return; } save((cal.share || []).concat([{ k: 'person', n: 'Personne F', sub: 'Choisie dans l’annuaire de GFS', lvl: 'dispo' }]), 'Agenda partagé avec Personne F (disponibilités) : ligne ajoutée dans la table Partages'); },
    note: 'Les groupes et les espaces viennent de GFS ; une personne se choisit dans l’annuaire de GFS (Calendar+ ne reçoit que son nom et son e-mail).',
    foot: 'Chaque partage est une ligne de la table Partages ; les règles d’accès de Grist s’en servent. Annuler défait le dernier geste.' };
}
openNewCal() { if (!this.canWrite()) { this.flash('En visite, rien ne s’écrit'); return; } this.set({ modal: 'newcal', newCal: { name: '', link: 0, color: 0 } }); }
newCalVals() {
  var S = this.state, ds = this.ds(), self = this, N = S.newCal;
  var up = function (o) { self.setState({ newCal: Object.assign({}, self.state.newCal, o) }); };
  return { name: N.name, onName: function (ev) { up({ name: ev.target.value }); },
    links: ds.gfsDir.map(function (g, i) { return { label: g.n, sub: g.sub, cls: N.link === i ? 'on' : '', pick: function () { up({ link: i }); } }; }),
    colors: PAL.map(function (c, i) { return { st: 'background:' + c[2], cls: N.color === i ? 'on' : '', pick: function () { up({ color: i }); } }; }),
    create: function () {
      var g = ds.gfsDir[N.link], name = N.name.trim() || ('Agenda · ' + g.n), id = 'c' + Date.now();
      var cal = { id: id, name: name, sub: g.sub, grp: 'team', c: PAL[N.color], lvl: 'edit', own: true, share: [{ k: g.k, n: g.n, sub: g.sub, lvl: 'edit' }] };
      var co = Object.assign({}, S.calsOn); co[id] = true;
      self.write({ cals: S.cals.concat([cal]), calsOn: co, modal: '', newCal: null }, 'Agenda « ' + name + ' » créé et partagé avec « ' + g.n + ' » : ligne ajoutée dans la table Agendas', 'share');
    } };
}
addColleague() {
  var S = this.state;
  if (!this.canWrite()) { this.flash('En visite, rien ne s’écrit'); return; }
  if (this.calOf('pf')) { this.flash('L’agenda de Personne F est déjà dans la liste'); return; }
  var co = Object.assign({}, S.calsOn); co.pf = true;
  this.write({ cals: S.cals.concat([{ id: 'pf', name: 'Personne F', sub: 'Disponibilités seulement', grp: 'others', c: PAL[1], lvl: 'dispo', own: false, share: [] }]), calsOn: co },
    'Personne F choisie dans l’annuaire de GFS : son agenda s’affiche selon ce qu’elle partage');
}
addSlot(m, d, a) {
  var S = this.state, ds = this.ds();
  if (!this.isGest()) { this.flash('Créer un créneau : réservé à la gestion'); return; }
  var slot = { id: 'sn' + Date.now(), d: d, m: m, a: a, b: Math.min(40, a + 4), need: 2, mx: 3 };
  this.write({ slotsX: (S.slotsX || []).concat([slot]) }, 'Créneau ajouté : ' + m + ', ' + fhm(a * 30) + ' – ' + fhm(slot.b * 30) + ', besoin 2 personnes (table Creneaux)', 'quick');
}
anchorBelow(ev, w) {
  try {
    var t = ev && ev.currentTarget, root = t && t.closest ? t.closest('.root') : null; if (!root) return 'right:12px;top:50px';
    var R = root.getBoundingClientRect(), r = t.getBoundingClientRect();
    return 'left:' + Math.round(Math.max(8, Math.min(R.width - w - 8, r.right - w - R.left))) + 'px;top:' + Math.round(r.bottom + 6 - R.top) + 'px';
  } catch (e) { return 'right:12px;top:50px'; }
}
