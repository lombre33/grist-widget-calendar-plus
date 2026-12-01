period() {
  var S = this.state, f = S.focus, v = S.view;
  if (v === 'jour') return frDate(f);
  if (v === 'semaine') { var m = monday(f), e = add(m, 6); return dd(m) + (mo(m) !== mo(e) ? ' ' + MOIS_C[mo(m)] : '') + ' – ' + dd(e) + ' ' + MOIS[mo(e)] + ' ' + yr(e) + (S.disp.wn ? ' · S' + week(m) : ''); }
  if (v === 'equipe') { var a = monday(f), b = add(a, this.nar() ? 6 : 13); return dd(a) + ' ' + MOIS_C[mo(a)] + ' – ' + dd(b) + ' ' + MOIS_C[mo(b)] + ' ' + yr(b); }
  if (v === 'annee') return '' + yr(f);
  if (v === 'liste') { var mm = this.macroObj(); return mm ? mm.name : 'À partir du ' + dd(monday(f)) + ' ' + MOIS[mo(monday(f))]; }
  if (v === 'creneaux') return S.slotDay ? frDate(S.slotDay) : 'Créneaux';
  if (v === 'programme') return 'Mon programme';
  if (v === 'bilan') { var m2 = this.macroObj(); return 'Bilan · ' + (m2 ? m2.name : MOIS[mo(f)] + ' ' + yr(f)); }
  return MOIS[mo(f)] + ' ' + yr(f);
}
nar() { return this.state.size === 'nar'; }
segVals() {
  var S = this.state, self = this;
  return VIEWS.map(function (v) {
    var why = self.viewWhy(v[0]);
    return { label: v[1], cls: S.view === v[0] ? 'on' : (why ? 'off' : ''), pressed: S.view === v[0] ? 'true' : 'false', tip: why || v[1], pick: function () { self.goView(v[0]); } };
  });
}
miniVals() {
  var S = this.state, self = this, base = S.miniM || iso(yr(S.focus), mo(S.focus), 1), T = this.today(), m = this.macroObj();
  var start = monday(base), cells = [], wkA = monday(S.focus), wkB = add(wkA, 6);
  for (var i = 0; i < 42; i++) {
    var d = add(start, i); if (i >= 35 && mo(d) !== mo(base)) break;
    (function (d) {
      var c = [];
      if (mo(d) !== mo(base)) c.push('out');
      if ((S.view === 'semaine' || S.view === 'equipe') && d >= wkA && d <= wkB) c.push('wk');
      if (m && d >= m.d && d <= m.d2) c.push('mac');
      if (d === T) c.push('tod'); else if (d === S.focus) c.push('sel');
      cells.push({ n: dd(d), cls: c.join(' '), tip: frDate(d), pick: function () { self.set({ focus: d, miniM: '', view: S.view === 'annee' || S.view === 'programme' || S.view === 'bilan' ? 'jour' : S.view }); } });
    })(d);
  }
  return { label: MOIS[mo(base)] + ' ' + yr(base), cells: cells,
    prev: function () { self.setState({ miniM: addM(base, -1) }); }, next: function () { self.setState({ miniM: addM(base, 1) }); } };
}
srcVals() {
  var S = this.state, ds = this.ds(), self = this, cols = { ev: this.theme().th, abs: '#5f6b7e', ses: '#3d4a5c', task: '#a32020', slots: '#1e6b34' };
  var n = { ev: S.events.filter(function (e) { return e.src === 'ev'; }).length, abs: S.abs.length, ses: S.inst.reduce(function (a, i) { return a + i.ses.length; }, 0) || S.events.filter(function (e) { return e.src === 'ses'; }).length,
    task: S.events.filter(function (e) { return e.src === 'task'; }).length, slots: this.slots().length };
  return ['ev', 'abs', 'ses', 'task', 'slots'].map(function (k) {
    var linked = S.src[k] !== null && S.src[k] !== undefined, on = !!S.src[k];
    var tip = linked ? (on ? 'Masquer cet agenda' : 'Afficher cet agenda') : 'Aucune table de ce genre : cliquez pour en relier une';
    if (k === 'slots' && linked && !S.ext.planning) tip = self.extWhy('Planning+');
    return { k: k, linked: linked, name: ds.srcNames[k], sub: linked ? 'table ' + ds.tables[k] + ' · ' + n[k] + ' lignes' : 'non reliée', on: on ? 'on' : '', col: 'color:' + (linked ? cols[k] : '#c3cad6'),
      cls: linked ? '' : 'dis', tip: tip, pick: function () {
        if (!linked) { self.openLink(k); return; }
        var src = Object.assign({}, S.src); src[k] = !on;
        var o = { src: src };
        if (k === 'slots' && !on && !S.ext.planning) { self.flash(self.extWhy('Planning+')); return; }
        if (k === 'abs' && on && S.view === 'equipe') o.view = 'semaine';
        if (k === 'slots' && on && S.view === 'creneaux') o.view = 'semaine';
        self.setState(o);
      } };
  });
}
macroVals() {
  var S = this.state, ds = this.ds(), self = this, T = DATA.themes;
  return ds.macros.map(function (m) {
    var on = S.macro === m.id, th = T[m.theme];
    return { name: m.name, short: m.short, dates: dd(m.d) + ' – ' + dd(m.d2) + ' ' + MOIS_C[mo(m.d2)] + ' ' + yr(m.d2), hasImg: !!m.img, noImg: !m.img, imgSt: m.img ? 'background-image:url(' + m.img + ')' : '',
      cls: on ? 'on' : '', st: '--mc:' + th.th, swst: m.img ? '' : 'background:' + th.th, tip: on ? 'Voir tout l’agenda' : 'Ne montrer que ce macro-événement, à ses dates',
      pick: function () { self.set(on ? { macro: '' } : { macro: m.id, focus: S.view === 'mois' ? iso(yr(m.d), mo(m.d), 1) : monday(m.d) }); } };
  });
}
identVals() {
  var S = this.state, ds = this.ds(), m = this.macroObj(), id = ds.ident, self = this;
  var n = Object.keys(S.mine).filter(function (k) { var c = S.mine[k]; return c === ds.resp.choices[0] || c === ds.resp.choices[1] || c === (ds.instResp[0] || '-'); }).length;
  var pw = this.viewWhy('programme'), bw = this.viewWhy('bilan');
  return { title: m && S.disp.dataTheme ? m.title : id.title, sub: m ? m.sub : id.sub, hasImg: !!(m && m.img), noImg: !(m && m.img), imgSt: m && m.img ? 'background-image:url(' + m.img + ')' : '', initials: m ? m.short : id.initials,
    progN: n, progCls: (S.view === 'programme' ? 'on ' : '') + (pw ? 'dis' : ''), progTip: pw || 'Les événements auxquels vous avez répondu',
    bilCls: (S.view === 'bilan' ? 'on ' : '') + (bw ? 'dis' : ''), bilTip: bw || 'Participant·es, remplissage, indicateurs',
    meAv: S.role === 'visit' ? '?' : initials(ds.meLabel.replace('Vous · ', '')), meLabel: S.role === 'visit' ? 'Visiteur, sans compte' : ds.meLabel };
}
filterVals(evs) {
  var S = this.state, ds = this.ds(), self = this, hasAud = !!ds.aud;
  function tog(key, v) { return function () { var a = S[key].slice(), i = a.indexOf(v); if (i >= 0) a.splice(i, 1); else a.push(v); var o = {}; o[key] = a; self.setState(o); }; }
  var audB = hasAud ? ds.aud.values.map(function (v) { var on = S.aud.indexOf(v) >= 0; return { label: v, cls: on ? 'on' : '', pressed: on ? 'true' : 'false', pick: tog('aud', v) }; }) : [];
  var catB = hasAud || this.nar() ? [] : ds.cats.map(function (c) { var on = S.cats.indexOf(c) >= 0; return { label: c, cls: on ? 'on' : '', pressed: on ? 'true' : 'false', dot: 'background:' + kc(c)[1], pick: tog('cats', c) }; });
  var nMore = (hasAud ? S.cats.length : 0) + S.fth.length + S.forg.length + (S.fst ? 1 : 0) + (S.upcoming ? 1 : 0);
  var all = S.aud.length + S.cats.length + S.fth.length + S.forg.length + (S.fst ? 1 : 0) + (S.upcoming ? 1 : 0) + (S.search ? 1 : 0);
  var noun = ds.id === 'instances' ? 'séance' : (ds.id === 'equipe' ? 'élément' : 'événement');
  return { hasAud: hasAud, audLabel: hasAud ? ds.aud.label : '', audB: audB, catB: catB, moreCls: (S.more ? 'on ' : '') + (nMore ? 'on' : ''), moreLabel: nMore ? 'Filtres · ' + nMore : 'Plus de filtres',
    hasClear: all > 0, count: evs.length + ' ' + noun + (evs.length > 1 ? 's' : ''),
    toggleMore: function () { self.setState({ more: !S.more, vmenu: false }); },
    clearFilters: function () { self.setState({ aud: [], cats: [], fth: [], forg: [], fst: '', upcoming: false, search: '' }); },
    onSearch: function (e) { self.setState({ search: e.target.value }); } };
}
moreVals() {
  var S = this.state, ds = this.ds(), self = this, items = this.allItems(), th = {}, og = {};
  items.forEach(function (e) { e.th.forEach(function (t) { th[t] = 1; }); og[e.org] = 1; e.parts.forEach(function (p) { og[p] = 1; }); });
  function tog(key, v) { return function () { var a = S[key].slice(), i = a.indexOf(v); if (i >= 0) a.splice(i, 1); else a.push(v); var o = {}; o[key] = a; self.setState(o); }; }
  var groups = [];
  if (ds.aud || this.nar()) groups.push({ label: 'Catégorie', items: ds.cats.map(function (c) { return { label: c, cls: S.cats.indexOf(c) >= 0 ? 'on' : '', hasDot: true, dot: 'background:' + kc(c)[1], pick: tog('cats', c) }; }) });
  var ths = Object.keys(th).sort(); if (ths.length) groups.push({ label: 'Thématique', items: ths.map(function (t) { return { label: t, cls: S.fth.indexOf(t) >= 0 ? 'on' : '', hasDot: false, pick: tog('fth', t) }; }) });
  var ogs = Object.keys(og).sort(); if (ogs.length > 1) groups.push({ label: 'Organisateur ou partenaire', items: ogs.map(function (o) { return { label: self.orgOf(o).name, cls: S.forg.indexOf(o) >= 0 ? 'on' : '', hasDot: true, dot: 'background:' + self.orgOf(o).color, pick: tog('forg', o) }; }) });
  if (S.role === 'gest' || S.role === 'contrib') groups.push({ label: 'Statut', items: ['Publié', 'Proposé'].map(function (s) { return { label: s, cls: S.fst === s ? 'on' : '', hasDot: false, pick: function () { self.setState({ fst: S.fst === s ? '' : s }); } }; }) });
  var left = S.side && !this.nar() ? 250 : 14;
  return { st: 'left:' + left + 'px;top:' + (this.nar() ? 82 : 132) + 'px;width:' + (this.nar() ? 560 : 640) + 'px;max-height:' + (this.nar() ? 250 : 470) + 'px;overflow:auto', groups: groups, upCls: S.upcoming ? 'on' : '',
    toggleUp: function () { self.setState({ upcoming: !S.upcoming }); } };
}
cardTags(e, full) {
  var S = this.state, ds = this.ds(), t = [];
  if (e.s === 'Proposé') t.push({ l: 'Proposé · à modérer', cls: 'prop' });
  if (e.s === 'Refusé') t.push({ l: 'Refusé', cls: 'prop' });
  if (e.tf) t.push({ l: e.tf, cls: 'th' });
  if (e.src === 'task') t.push({ l: 'Tuesday', cls: 'o' });
  if (full) { var m = ds.macros.filter(function (x) { return x.id === e.mac; })[0]; if (m && !S.macro) t.push({ l: m.name, cls: 'th' }); e.th.slice(0, 3).forEach(function (x) { t.push({ l: x, cls: 'o' }); }); }
  return t;
}
whoVals(e, max) {
  var self = this, c = this.counts(e), seen = {}, out = [];
  if (this.ds().etabs.length) {
    c.rows.slice(0, max).forEach(function (r) { seen[r[0]] = 1; out.push(self.lgo(r[0], r[1])); });
    return { who: out, has: out.length > 0, y: c.y, m: c.m };
  }
  [e.org].concat(e.parts).slice(0, max).forEach(function (o) { if (!seen[o]) { seen[o] = 1; out.push(self.lgo(o, '')); } });
  return { who: out, has: out.length > 0 && !!e.parts.length, y: c.y, m: c.m };
}
weekCard(e) {
  var self = this, w = this.whoVals(e, 3), ds = this.ds(), tags = this.cardTags(e, false);
  var hasResp = this.canResp(e);
  return { t: e.t, st: e.st, hasSt: !!e.st && !this.nar(), hr: e.h1 ? fh(e.h1) + (e.h2 ? ' – ' + fh(e.h2) : '') : (e.src === 'task' ? 'Échéance' : 'Journée'), cat: e.src === 'ses' && e.cat === 'Séance' ? 'Séance' : e.cat,
    kst: kstE(e), cls: (e.s === 'Proposé' ? 'prop ' : '') + (e.src === 'ses' ? 'ses' : ''), tags: tags, hasTags: tags.length > 0,
    hasLieu: !!e.lieu, lieu: e.lieu + (e.ville && e.lieu.indexOf(e.ville) < 0 ? ', ' + e.ville : ''), hasWho: w.has || (this.ds().etabs.length > 0), who: w.who, hasCnt: !ds.etabs.length && (w.y > 0), yes: w.y, maybe: w.m,
    hasResp: hasResp, resp: hasResp ? this.respBtns(e, false, 2) : [], open: function (ev) { self.openItem(e, ev); } };
}
weekVals(evs, list0) {
  var S = this.state, ds = this.ds(), self = this, T = this.today(), mac = this.macroObj(), days = [], cols = [];
  var nar = this.nar(), anyEv = false, one = list0.length === 1;
  list0.forEach(function (d) { if (self.onDay(evs, d).length) anyEv = true; });
  list0.forEach(function (d) {
    var list = self.onDay(evs, d), we = dow(d) >= 5;
    var thin = !one && !nar && !list.length && (we || anyEv);
    cols.push(thin ? '54px' : 'minmax(140px,1fr)');
    var abs = S.src.abs ? self.absOn(d) : [], nm = list.filter(function (e) { return S.mine[e.id]; }).length, hol = ds.hol.indexOf(d) >= 0;
    days.push({ dow: JOURS_L[dow(d)], num: thin ? dd(d) : dd(d) + ' ' + MOIS_C[mo(d)], cls: thin ? 'thin' : '', hcls: ((mac && d >= mac.d && d <= mac.d2) || (!mac && !hol && !we) ? 'mac ' : '') + (d === T ? 'tod' : ''),
      hasMine: nm > 0 && !thin, mine: nm, hasAbs: abs.length > 0 && !thin, absLabel: self.absLabel(abs), absPick: function () { self.set({ view: 'equipe', focus: monday(d) }); },
      empty: !list.length && !thin, emptyLabel: hol ? 'Jour férié' : (we ? 'Week-end' : 'Rien de prévu'), cards: thin ? [] : list.map(function (e) { return self.weekCard(e); }),
      canAdd: !thin && self.canWrite(), add: function (ev) { self.openQuick({ d: d, h: '' }, ev); }, addTip: 'Créer le ' + shortD(d),
      pickDay: function () { if (!one) self.set({ view: 'jour', focus: d }); } });
  });
  return { days: days, cols: 'grid-template-columns:' + cols.join(' ') };
}
dayTabVals(evs) {
  var S = this.state, self = this, m0 = monday(S.focus), out = [];
  for (var i = 0; i < 7; i++) (function (d) {
    var nm = self.onDay(evs, d).length;
    out.push({ dow: JOURS[dow(d)], num: dd(d), cls: d === S.focus ? 'on' : '', hasMine: nm > 0, mine: nm, pick: function () { self.setState({ focus: d }); } });
  })(add(m0, i));
  return out;
}
absOn(d) {
  var S = this.state, ds = this.ds();
  if (ds.hol.indexOf(d) >= 0 || dow(d) >= 5) return [];
  var names = ds.people.map(function (p) { return p.n; });
  return S.abs.filter(function (a) { return names.indexOf(a.p) >= 0 && a.d <= d && a.d2 >= d && a.st !== 'refusée'; });
}
absLabel(abs) {
  var tt = abs.filter(function (a) { return a.ty === 'Télétravail'; }).length, out = abs.length - tt, p = [];
  if (out) p.push(out + ' absent·e' + (out > 1 ? 's' : ''));
  if (tt) p.push(tt + ' en télétravail');
  return p.join(' · ');
}
dayVals(evs) {
  var S = this.state, self = this, d = S.focus, list = this.onDay(evs, d), h1 = S.disp.h1, h2 = S.disp.h2, HH = this.nar() ? 40 : 52, T = this.today(), ds = this.ds();
  var timed = list.filter(function (e) { return e.h1 && (!e.d2 || e.d === d); }), allday = list.filter(function (e) { return !e.h1 || (e.d2 && e.d !== d); });
  var lines = [];
  for (var h = h1; h <= h2; h++) (function (h) {
    lines.push({ label: h + ' h', st: 'top:' + ((h - h1) * HH) + 'px;--hh:' + HH + 'px', cls: 'free', tip: 'Ajouter à ' + h + ' h', pick: function () { self.openAdd(d, pad(h) + ':00'); } });
  })(h);
  timed.sort(function (a, b) { return mins(a.h1) - mins(b.h1); });
  var colEnd = [], placed = [];
  timed.forEach(function (e) {
    var a = mins(e.h1), b = e.h2 ? mins(e.h2) : a + 60, c = 0;
    while (colEnd[c] !== undefined && colEnd[c] > a) c++;
    colEnd[c] = b; placed.push({ e: e, a: a, b: b, c: c });
  });
  var nc = Math.max(1, colEnd.length);
  var evv = placed.map(function (p) {
    var top = (p.a - h1 * 60) / 60 * HH, hgt = Math.max(22, (p.b - p.a) / 60 * HH - 2), w = 100 / nc;
    return { t: p.e.t, sub: fh(p.e.h1) + (p.e.h2 ? ' – ' + fh(p.e.h2) : '') + (p.e.lieu ? ' · ' + p.e.lieu : ''), cls: p.e.s === 'Proposé' ? 'prop' : '',
      st: kstE(p.e) + 'top:' + top + 'px;height:' + hgt + 'px;left:calc(' + (p.c * w) + '% + 2px);width:calc(' + w + '% - 6px)',
      open: function (ev) { self.openItem(p.e, ev); }, grow: function (ev) { self.grow(p.e, ev); } };
  });
  var now = mins(ds.now);
  return { label: frDate(d), count: list.length + ' élément' + (list.length > 1 ? 's' : ''), allday: allday.map(function (e) { return { t: e.t, kst: kstE(e), open: function (ev) { self.openItem(e, ev); } }; }),
    note: 'Pas de ' + S.disp.step + ' min · cliquez une heure libre pour ajouter', lines: lines, evs: evv, h: 'height:' + ((h2 - h1) * HH + 20) + 'px;margin-top:10px',
    hasNow: d === T && now > h1 * 60 && now < h2 * 60, nowSt: 'top:' + ((now - h1 * 60) / 60 * HH) + 'px' };
}
monthVals(evs) {
  var S = this.state, ds = this.ds(), self = this, f = iso(yr(S.focus), mo(S.focus), 1), start = monday(f), T = this.today(), mac = this.macroObj(), weeks = [];
  var macs = ds.macros, nrows = 0, maxc0 = this.nar() ? 1 : 3, nw = 0;
  for (var w0 = 0; w0 < 6; w0++) { if (w0 > 3 && mo(add(start, w0 * 7)) !== mo(f)) break; nw++; }
  if (nw >= 6 && !this.nar()) maxc0 = 2;
  for (var w = 0; w < 6; w++) {
    var ws = add(start, w * 7); if (w > 3 && mo(ws) !== mo(f)) break; nrows++;
    var days = [];
    for (var i = 0; i < 7; i++) (function (d, i) {
      var list = self.onDay(evs, d), c = [], hol = ds.hol.indexOf(d) >= 0;
      if (mo(d) !== mo(f)) c.push('out'); if (i >= 5) c.push('we'); if (hol) c.push('hol'); if (d === T) c.push('tod'); if (S.dropDay === d) c.push('drop');
      var mm = macs.filter(function (m) { return d >= m.d && d <= m.d2 && (!S.macro || S.macro === m.id); })[0];
      var bar = '', barCls = '';
      if (mm) { barCls = (d === mm.d || i === 0 ? 'st ' : '') + (d === mm.d2 || i === 6 ? 'en ' : ''); bar = (d === mm.d || i === 0) ? mm.name : ''; if (!bar) barCls += ' blank'; }
      var abs = S.src.abs ? self.absOn(d) : [], maxc = Math.max(1, maxc0 - (mm ? 1 : 0) - (abs.length && !self.nar() ? 1 : 0));
      var shown = list.filter(function (e) { return !(e.src === 'ev' && e.mac && mm && e.mac === mm.id && false); });
      days.push({ num: dd(d), hol: hol ? 'férié' : '', cls: c.join(' '), tip: 'Créer le ' + shortD(d), hasBar: !!mm, bar: bar || '·', barCls: barCls + (mm ? '' : ''),
        chips: shown.slice(0, maxc).map(function (e) {
          return { label: (e.h1 && S.disp.second ? fh(e.h1).replace(' ', '') + ' ' : '') + e.t, tip: e.t + (e.lieu ? ' · ' + e.lieu : ''), kst: kstE(e), cls: (e.s === 'Proposé' ? 'prop ' : '') + (S.mine[e.id] ? 'mine' : ''),
            drag: e.src === 'ev' ? 'true' : 'false', start: function (ev) { if (ev && ev.dataTransfer) { ev.dataTransfer.setData('text/plain', e.id); ev.dataTransfer.effectAllowed = 'move'; } self._drag = e.id; },
            end: function () { self.setState({ dropDay: '' }); }, open: function (ev) { self.openItem(e, ev); } };
        }),
        hasMore: shown.length > maxc, moreLabel: '+' + (shown.length - maxc) + ' autre' + (shown.length - maxc > 1 ? 's' : ''), more: function (ev) { self.stop(ev); self.set({ view: 'jour', focus: d }); },
        hasAbs: abs.length > 0 && !self.nar(), absLabel: self.absLabel(abs),
        pick: function (ev) { self.openQuick({ d: d, h: '' }, ev); }, dayPick: function (ev) { self.stop(ev); self.set({ view: 'jour', focus: d }); }, dayTip: 'Voir le ' + frDate(d) + ' en vue Jour',
        over: function (ev) { if (ev && ev.preventDefault) ev.preventDefault(); if (self.state.dropDay !== d) self.setState({ dropDay: d }); },
        leave: function () {}, drop: function (ev) { if (ev && ev.preventDefault) ev.preventDefault(); var id = (ev && ev.dataTransfer && ev.dataTransfer.getData('text/plain')) || self._drag; self._drag = ''; if (id) self.moveTo(id, d); else self.setState({ dropDay: '' }); } });
    })(add(ws, i), i);
    weeks.push({ n: S.disp.wn ? week(ws) : '', days: days });
  }
  return { weeks: weeks, rows: 'grid-template-rows:repeat(' + nrows + ',minmax(0,1fr))', wnLabel: S.disp.wn ? 'S.' : '' };
}
yearVals(evs) {
  var S = this.state, ds = this.ds(), self = this, y = yr(S.focus), T = this.today(), months = [], m0 = this.macroObj();
  for (var m = 0; m < 12; m++) (function (m) {
    var f = iso(y, m, 1), start = monday(f), cells = [], n = 0;
    for (var i = 0; i < 42; i++) {
      var d = add(start, i); if (i >= 35 && mo(d) !== m) break;
      if (mo(d) !== m) { cells.push({ n: '', cls: 'pad', tip: '', pick: function () {} }); continue; }
      var k = self.onDay(evs, d).length + (S.src.abs ? self.absOn(d).length * 0.5 : 0); n += self.onDay(evs, d).length;
      var c = [k >= 4 ? 'l3' : k >= 2 ? 'l2' : k > 0 ? 'l1' : ''];
      if (ds.hol.indexOf(d) >= 0) c.push('hol');
      if (ds.macros.some(function (mm) { return d >= mm.d && d <= mm.d2; })) c.push('mac');
      if (d === T) c.push('tod');
      (function (d) { cells.push({ n: dd(d), cls: c.join(' '), tip: frDate(d) + (k ? ' · ' + Math.ceil(k) + ' élément(s)' : '') + ' · cliquer pour créer', pick: function (ev) { self.openQuick({ d: d, h: '' }, ev); } }); })(d);
    }
    months.push({ name: MOIS[m], count: n ? n + '' : '', cls: (m === mo(T) && y === yr(T) ? 'cur' : ''), cells: cells, pick: function () { self.set({ view: 'mois', focus: f }); } });
  })(m);
  return { months: months };
}
