poster(e, h) {
  var k = kc(e.cat), th = this.theme(), s = hash(e.id + e.cat), W = 180, H = h || 120, p = '';
  var a = k[1], b = th.th, r = function (n) { s = (s * 9301 + 49297) % 233280; return Math.floor(s / 233280 * n); };
  var kind = hash(e.cat) % 6;
  if (kind === 0) { for (var i = 0; i < 4; i++) p += "<circle cx='" + r(W) + "' cy='" + r(H) + "' r='" + (24 + r(50)) + "' fill='#fff' fill-opacity='" + (0.08 + r(14) / 100) + "'/>"; }
  if (kind === 1) { for (var j = 0; j < 7; j++) p += "<circle cx='" + W + "' cy='" + H + "' r='" + (20 + j * 22) + "' fill='none' stroke='#fff' stroke-opacity='.22' stroke-width='6'/>"; }
  if (kind === 2) { for (var x = 8; x < W; x += 16) for (var y = 8; y < H; y += 16) p += "<circle cx='" + x + "' cy='" + y + "' r='" + (1.5 + ((x + y + s) % 3)) + "' fill='#fff' fill-opacity='.28'/>"; }
  if (kind === 3) { for (var t = -H; t < W; t += 22) p += "<path d='M" + t + " " + H + "L" + (t + H) + " 0' stroke='#fff' stroke-opacity='.18' stroke-width='9'/>"; }
  if (kind === 4) { for (var g = 0; g < 6; g++) p += "<rect x='" + (r(W) - 20) + "' y='" + (r(H) - 20) + "' width='" + (30 + r(60)) + "' height='" + (30 + r(60)) + "' rx='8' fill='#fff' fill-opacity='.14' transform='rotate(" + r(40) + " 90 60)'/>"; }
  if (kind === 5) { for (var v = 0; v < 6; v++) p += "<path d='M0 " + (20 + v * 18) + " Q45 " + (5 + v * 18) + " 90 " + (20 + v * 18) + " T180 " + (20 + v * 18) + "' fill='none' stroke='#fff' stroke-opacity='.25' stroke-width='4'/>"; }
  var svg = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 " + W + " " + H + "' preserveAspectRatio='xMidYMid slice'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='" + a + "'/><stop offset='1' stop-color='" + b + "'/></linearGradient></defs><rect width='" + W + "' height='" + H + "' fill='url(#g)'/>" + p + "<circle cx='" + (W - 30) + "' cy='26' r='" + (10 + r(10)) + "' fill='" + b + "' fill-opacity='.55'/></svg>";
  return 'background-image:' + svgUrl(svg);
}
listItem(e) {
  var S = this.state, ds = this.ds(), self = this, w = this.whoVals(e, 4), tags = this.cardTags(e, true), m = ds.macros.filter(function (x) { return x.id === e.mac; })[0];
  var c = this.counts(e), hasP = e.places > 0, left = Math.max(0, e.places - c.y), hasResp = this.canResp(e);
  return { t: e.t, st: e.st, hasSt: !!e.st, cat: e.cat, kst: kstE(e), cls: e.s === 'Proposé' ? 'prop' : '', poster: this.poster(e), hasMacImg: !!(m && m.img), macImgSt: m && m.img ? 'background-image:url(' + m.img + ')' : '',
    hr: e.h1 ? fh(e.h1) : (e.src === 'task' ? 'Échéance' : 'Journée'), hr2: e.h2 ? 'jusqu’à ' + fh(e.h2) : '', tags: tags, hasTags: tags.length > 0,
    hasLieu: !!e.lieu, lieu: e.lieu + (e.ville && e.lieu.indexOf(e.ville) < 0 ? ', ' + e.ville : ''), hasPub: !!e.pub, pub: e.pub, hasWho: w.has, who: w.who,
    hasPlaces: hasP, placesLabel: !hasP ? '' : (left ? left + ' places restantes' : 'Complet · liste d’attente'), mst: 'width:' + Math.min(100, Math.round(c.y / (e.places || 1) * 100)) + '%',
    resp: hasResp ? this.respBtns(e, true, 2) : [], open: function (ev) { self.openItem(e, ev); } };
}
listVals(evs) {
  var S = this.state, ds = this.ds(), self = this, start = this.macroObj() ? '0000' : monday(S.focus), byDate = S.group === 'date';
  var groups = [['date', 'Date']];
  if (ds.inst.length) groups.push(['inst', 'Instance']);
  groups.push(['cat', 'Catégorie']); if (Object.keys(ds.orgs).length > 2) groups.push(['org', 'Organisateur']); if (ds.macros.length) groups.push(['mac', 'Macro-événement']);
  var out = { groups: groups.map(function (g) { return { label: g[1], cls: S.group === g[0] ? 'on' : '', tip: 'Grouper par ' + g[1].toLowerCase(), pick: function () { var o = { group: g[0], gsel: '' }; if (g[0] === 'inst') o.done = self.mark(S.two ? 'twocol' : ''); self.setState(o); } }; }),
    canTwo: !byDate, twoCls: S.two ? 'on' : '', toggleTwo: function () { self.setState({ two: !S.two, done: !S.two && S.group === 'inst' ? self.mark('twocol') : S.done }); },
    byDate: byDate, byGroupTwo: !byDate && S.two, byGroupOne: !byDate && !S.two, note: '' };
  if (byDate) {
    var list = evs.filter(function (e) { return (e.d2 || e.d) >= start; }), days = [], cur = null;
    list.slice(0, 40).forEach(function (e) { if (!cur || cur.d !== e.d) { cur = (function (d) { return { d: d, dow: JOURS[dow(d)], num: dd(d), mon: MOIS_C[mo(d)] + ' ' + yr(d), items: [], tip: 'Créer le ' + shortD(d), pick: function (ev) { self.openQuick({ d: d, h: '' }, ev); } }; })(e.d); days.push(cur); } cur.items.push(self.listItem(e)); });
    out.days = days; out.empty = !days.length; out.note = list.length > 40 ? '40 premiers sur ' + list.length + ' · la liste défile en continu' : 'La liste défile en continu, idéale sur téléphone et à imprimer';
    return out;
  }
  var key = function (e) { return S.group === 'inst' ? (e.inst || '—') : S.group === 'cat' ? e.cat : S.group === 'org' ? e.org : (e.mac || '—'); };
  var name = function (k) {
    if (S.group === 'inst') { var i = S.inst.filter(function (x) { return x.id === k; })[0]; return i ? i.name : 'Hors instance'; }
    if (S.group === 'org') return self.orgOf(k).name; if (S.group === 'mac') { var m = ds.macros.filter(function (x) { return x.id === k; })[0]; return m ? m.name : 'Hors macro-événement'; }
    return k;
  };
  var all = S.group === 'inst' ? this.filtered(true).filter(function (e) { return e.src === 'ses'; }) : this.filtered(true), keys = [], map = {};
  all.forEach(function (e) { var k = key(e); if (!map[k]) { map[k] = []; keys.push(k); } map[k].push(e); });
  if (S.group === 'inst') keys = S.inst.map(function (i) { return i.id; }).filter(function (k) { return map[k]; });
  var sel = S.gsel && map[S.gsel] ? S.gsel : keys[0], T = this.today();
  var sesRow = function (e) {
    var past = (e.d2 || e.d) < T, st = e.at && e.at['Statut de séance'] ? e.at['Statut de séance'] : (past ? 'Passé' : 'À venir');
    return { dn: dd(e.d), dm: MOIS_C[mo(e.d)] + ' ' + String(yr(e.d)).slice(2), t: S.group === 'inst' ? (e.st || e.t) : e.t, sub: (e.h1 ? fh(e.h1) + (e.h2 ? ' – ' + fh(e.h2) : '') + ' · ' : '') + (e.lieu || ''), st: st,
      stCls: st === 'Tenue' || st === 'Passé' ? 'okk' : 'o', cls: past ? '' : '', open: function (ev) { self.openItem(e, ev); } };
  };
  out.gl = keys.map(function (k) {
    var i = S.inst.filter(function (x) { return x.id === k; })[0], nm = name(k), next = map[k].filter(function (e) { return e.d >= T; })[0];
    return { name: nm, sub: (i ? i.sub + ' · ' : '') + map[k].length + (S.group === 'inst' ? ' séance' : ' élément') + (map[k].length > 1 ? 's' : '') + (next ? ' · prochaine le ' + dd(next.d) + ' ' + MOIS_C[mo(next.d)] : ''),
      av: initials(nm), avst: S.group === 'cat' ? 'background:' + kc(k)[0] + ';color:' + kc(k)[1] : (S.group === 'org' ? 'background:' + self.orgOf(k).color + ';color:#fff' : ''), cls: k === sel ? 'on' : '', pick: function () { self.setState({ gsel: k }); } };
  });
  var items = sel ? map[sel] : [], yy = yr(S.focus);
  out.gname = sel ? name(sel) : 'Aucun groupe'; var ii = S.inst.filter(function (x) { return x.id === sel; })[0];
  out.gsub = ii ? ii.sub + (ii.quorum ? ' · quorum ' + ii.quorum : '') : items.length + ' élément(s)';
  out.strip = MOIS_C.map(function (l, m) { var n = items.filter(function (e) { return mo(e.d) === m && yr(e.d) === yy; }).length, d0 = iso(yy, m, 1); while (dow(d0) >= 5) d0 = add(d0, 1);
    return { l: l, n: n ? n : '+', cls: n ? 'has' : '', tip: S.group === 'inst' ? 'Ajouter une séance en ' + MOIS[m] : '', pick: function (ev) { if (S.group !== 'inst') return; self.openQuick({ kind: 'ses', d: d0, h: '14:00', inst: sel }, ev); } }; });
  out.items = items.map(sesRow);
  out.canAddSes = S.group === 'inst'; out.addSesCls = this.isGest() ? '' : 'dis'; out.addSesTip = this.isGest() ? 'Nouvelle ligne dans la table des séances' : 'Réservé à la gestion';
  out.addSes = function () { if (!self.isGest()) { self.flash('Ajouter une séance : réservé à la gestion'); return; } self.openAdd(T, '14:00', 'ses', sel); };
  out.sections = keys.map(function (k) { return { name: name(k), n: map[k].length, items: map[k].map(sesRow) }; });
  out.note = S.two ? 'Deux colonnes : les groupes à gauche, leurs éléments à droite' : 'Une colonne : les groupes à la suite';
  return out;
}
teamVals() {
  var S = this.state, ds = this.ds(), self = this, m0 = monday(S.focus), nd = this.nar() ? 7 : 14, T = this.today(), gest = this.isGest();
  var cols = 'grid-template-columns:' + (this.nar() ? 120 : 150) + 'px repeat(' + (nd * 2) + ',minmax(0,1fr)) ' + (this.nar() ? '' : '64px');
  var days = [], dl = [];
  for (var i = 0; i < nd; i++) { var d = add(m0, i); dl.push(d); days.push({ dow: JOURS[dow(d)].slice(0, 2), num: dd(d), cls: d === T ? 'tod' : '', st: 'grid-column:' + (2 + i * 2) + '/span 2' }); }
  var bgOf = function () {
    var b = []; dl.forEach(function (d, i) { var c = ds.hol.indexOf(d) >= 0 ? 'hol' : dow(d) >= 5 ? 'we' : d === T ? 'tod' : ''; if (c) b.push({ cls: c, st: 'grid-column:' + (2 + i * 2) + '/span 2' }); }); return b;
  };
  var conflicts = {};
  S.abs.forEach(function (a) { if (a.ty !== 'Réservation') return; S.abs.forEach(function (b) { if (b !== a && b.p === a.p && b.ty === 'Réservation' && b.d <= a.d2 && b.d2 >= a.d) conflicts[a.id] = 'Conflit : deux réservations de ' + a.p + ' le même jour'; }); });
  S.abs.forEach(function (a) { if (a.ty !== 'Réservation') return; S.events.forEach(function (e) { if (e.lieu && e.lieu.toLowerCase().indexOf(a.p.toLowerCase()) >= 0 && e.d >= a.d && e.d <= a.d2) conflicts[a.id] = 'Conflit avec « ' + e.t + ' » (même lieu, même jour)'; }); });
  var label = function (a) { var hide = !gest && (a.ty === 'Maladie' || a.ty === 'Absent'); return hide ? 'Absent·e' : a.ty; };
  var blocks = function (name) {
    return S.abs.filter(function (a) { return a.p === name && a.d <= dl[nd - 1] && a.d2 >= dl[0]; }).map(function (a) {
      var s = Math.max(0, Math.round((ms(a.d) - ms(dl[0])) / 864e5)), e = Math.min(nd - 1, Math.round((ms(a.d2) - ms(dl[0])) / 864e5));
      var c0 = 2 + s * 2 + (a.half === 'après-midi' ? 1 : 0), c1 = 2 + e * 2 + 2 - (a.half === 'matin' ? 1 : 0);
      var lab = label(a), SH = { 'Télétravail': 'TT', 'Formation': 'Form.', 'Absent·e': 'Abs.', 'Maladie': 'Abs.', 'Réservation': 'Rés.' }, short = c1 - c0 <= 2, st = a.st === 'demandée' || a.st === 'validée N+1' ? 's-demandée' : a.st === 'refusée' ? 's-refusée' : '';
      var cf = conflicts[a.id];
      return { label: short ? (SH[lab] || lab) : lab + (a.half ? ' (' + a.half + ')' : '') + (a.st === 'validée N+1' ? ' · N+1 ✓' : ''), cls: 't-' + (lab === 'Absent·e' ? 'Absent' : a.ty) + ' ' + st + (cf ? ' s-conflit' : ''),
        st: 'grid-column:' + c0 + '/' + c1, tip: (cf ? cf + ' · ' : '') + lab + ' · ' + a.st + ' · ' + shortD(a.d) + (a.d2 !== a.d ? ' → ' + shortD(a.d2) : ''), open: function () { self.set({ modal: 'abs', sel: a.id }); } };
    });
  };
  var rows = [], groups = [];
  ds.people.concat(ds.res).forEach(function (p) { if (groups.indexOf(p.g) < 0) groups.push(p.g); });
  groups.forEach(function (g) {
    rows.push({ cls: 'grp', name: g, nst: 'grid-column:1/-1', hasAv: false, bg: [], cells: [], blocks: [], hasSolde: false });
    ds.people.concat(ds.res).filter(function (p) { return p.g === g; }).forEach(function (p) {
      var isRes = p.solde === undefined;
      var cells = [];
      dl.forEach(function (d, i) { if (ds.hol.indexOf(d) >= 0 || dow(d) >= 5) return; ['matin', 'après-midi'].forEach(function (hf, k) {
        cells.push({ st: 'grid-column:' + (2 + i * 2 + k) + '/span 1', tip: (isRes ? 'Réserver ' : 'Absence de ') + p.n + ' · ' + shortD(d) + ', ' + hf, pick: function (ev) { self.openQuick({ kind: 'abs', d: d, person: p.n, half: hf, res: isRes }, ev); } }); }); });
      rows.push({ cls: '', name: p.n, nst: '', hasAv: true, av: isRes ? '▣' : initials(p.n), bg: bgOf(), cells: cells, blocks: blocks(p.n), hasSolde: !isRes && !self.nar(), solde: isRes ? '' : p.solde + ' j', soldeSub: 'CA restants' });
    });
  });
  var thr = ds.threshold || Math.ceil(ds.people.length * 0.6);
  var foot = dl.map(function (d, i) {
    var off = ds.hol.indexOf(d) >= 0 || dow(d) >= 5, abs = self.absOn(d), out = abs.filter(function (a) { return a.ty !== 'Télétravail'; }).length, n = ds.people.length - out;
    return { n: off ? '—' : n, cls: !off && n < thr ? 'warn' : '', st: 'grid-column:' + (2 + i * 2) + '/span 2;' + (!off && n < thr ? 'color:#c53030;font-weight:800' : 'font-weight:650;color:#1b2430'), tip: off ? '' : n + ' présent·es sur ' + ds.people.length + (n < thr ? ' : sous le seuil de ' + thr : '') };
  });
  return { cols: cols, days: days, rows: rows, foot: foot, title: 'Personnes', lastSt: 'grid-column:' + (2 + nd * 2) + '/span 1', note: 'Seuil de présence : ' + thr + ' · soldes lus dans Grist (formules)' };
}
slotVals() {
  var S = this.state, ds = this.ds(), self = this, day = S.slotDay, T = this.today(), now = mins(ds.now), isToday = day === T;
  var hours = []; for (var h = 8; h < 20; h++) hours.push({ l: h + ' h', st: 'grid-column:' + (2 + (h - 8) * 2) + '/span 2;padding-left:4px' });
  var slots = this.slots().filter(function (s) { return s.d === day; }), filled = 0, need = 0, anom = [];
  var rows = ds.missions.map(function (m) {
    var mine = slots.filter(function (s) { return s.m === m; }), cnt = 0;
    var blocks = mine.map(function (s) {
      var got = (S.asg[s.id] || []).length; need += s.need; filled += Math.min(got, s.need); cnt += Math.max(0, s.need - got);
      var c = got >= s.need ? 'sl-full' : got > 0 ? 'sl-part' : 'sl-empty';
      if (S.freeOnly && got >= s.need) c += ' sl-dim';
      var a = s.a * 30, b = s.b * 30;
      if (S.jj && isToday && b <= now) c += ' sl-dim';
      if (S.jj && isToday && a <= now && b > now && got < s.need) c += ' sl-warn';
      if (got === 0) anom.push({ l: m + ' ' + fhm(a) + ' : personne', cls: 'warn', s: s });
      else if (got < s.need) anom.push({ l: m + ' ' + fhm(a) + ' : ' + got + ' / ' + s.need, cls: 'mid', s: s });
      return { h: fhm(a) + ' – ' + fhm(b), fill: got + ' / ' + s.need + (s.mx > s.need ? ' (max ' + s.mx + ')' : ''), cls: c, st: 'grid-column:' + (2 + s.a - 16) + '/' + (2 + s.b - 16) + ';grid-row:1',
        tip: m + ', ' + fhm(a) + ' – ' + fhm(b) + ' : ' + got + ' affecté·e(s), besoin ' + s.need + ' à ' + s.mx, open: function () { self.set({ modal: 'slot', selSlot: s.id }); } };
    });
    var cells = [];
    for (var a = 16; a < 40; a++) (function (a) { if (mine.some(function (s) { return s.a <= a && s.b > a; })) return; cells.push({ st: 'grid-column:' + (2 + a - 16) + '/span 1;grid-row:1', tip: 'Ajouter un créneau ' + m + ' à ' + fhm(a * 30), pick: function () { self.addSlot(m, day, a); } }); })(a);
    return { m: m, sub: cnt ? cnt + ' place' + (cnt > 1 ? 's' : '') + ' à pourvoir' : 'complet', blocks: blocks, cells: cells };
  });
  var busy = {}; slots.forEach(function (s) { (S.asg[s.id] || []).forEach(function (v) { (busy[v] = busy[v] || []).push(s); }); });
  Object.keys(busy).forEach(function (v) { var l = busy[v]; for (var i = 0; i < l.length; i++) for (var j = i + 1; j < l.length; j++) if (l[i].a < l[j].b && l[j].a < l[i].b) anom.unshift({ l: v + ' sur deux créneaux à ' + fhm(Math.max(l[i].a, l[j].a) * 30), cls: 'warn', s: l[j] }); });
  var cur = slots.filter(function (s) { return s.a * 30 <= now && s.b * 30 > now; }), holes = cur.filter(function (s) { return (S.asg[s.id] || []).length < s.need; }).length;
  return { days: ds.slotDays.map(function (d) { return { label: JOURS_L[dow(d)] + ' ' + dd(d), cls: d === day ? 'on' : '', pick: function () { self.setState({ slotDay: d }); } }; }),
    freeCls: S.freeOnly ? 'on' : '', toggleFree: function () { self.setState({ freeOnly: !S.freeOnly }); },
    jjCls: S.jj ? 'on' : '', jjTip: isToday ? 'Ce qui se passe maintenant' : 'Le mode Jour J se règle sur aujourd’hui', toggleJJ: function () { var o = { jj: !S.jj }; if (!S.jj) { o.done = self.mark('jj'); if (ds.slotDays.indexOf(T) >= 0) o.slotDay = T; } self.setState(o); },
    auto: function () { self.flash('Le moteur d’affectation de Planning+ viendra après : affectez à la main pour l’instant'); },
    summary: filled + ' / ' + need + ' postes pourvus', hours: hours, rows: rows, anom: anom.slice(0, 5).map(function (a) { return { l: a.l, cls: a.cls, open: function () { self.set({ modal: 'slot', selSlot: a.s.id }); } }; }),
    showJJ: S.jj && isToday, nowLabel: 'Maintenant · ' + fh(ds.now), jjText: cur.length + ' créneaux en cours · ' + (holes ? holes + ' poste(s) vide(s) à remplacer' : 'tout le monde est en place'),
    jjActs: [{ l: 'Feuilles de route', pick: function () { var v = Object.keys(busy)[0] || ds.vols[0]; self.set({ modal: 'sheet', sheetVol: v, done: self.mark('sheet') }); } }, { l: 'Prévenir un remplaçant', pick: function () { self.flash('Prévenir : Automation+ (à installer depuis l’app store de GFS)'); } }],
    hasNow: isToday && now > 480 && now < 1200, nowSt: 'left:calc(150px + (100% - 150px) * ' + ((now - 480) / 720).toFixed(4) + ')' };
}
progVals() {
  var S = this.state, ds = this.ds(), self = this, all = this.allItems(), ids = Object.keys(S.mine);
  var items = all.filter(function (e) { return ids.indexOf(e.id) >= 0; }).sort(function (a, b) { return (a.d + a.h1).localeCompare(b.d + b.h1); });
  var days = [], cur = null;
  items.forEach(function (e, i) {
    if (!cur || cur.d !== e.d) { cur = { d: e.d, label: frDate(e.d), items: [] }; days.push(cur); }
    var clash = items.filter(function (o) { return o !== e && o.d === e.d && o.h1 && e.h1 && mins(o.h1) < mins(e.h2 || e.h1) + 1 && mins(e.h1) < mins(o.h2 || o.h1) + 1; })[0];
    var r = S.mine[e.id], k = ds.resp.choices.indexOf(r);
    cur.items.push({ h: fh(e.h1) || 'Journée', h2: e.h2 ? 'à ' + fh(e.h2) : '', t: e.t, lieu: (e.lieu || '') + (e.ville ? ', ' + e.ville : ''), kst: kstE(e), r: r, rcls: k === 0 ? 'th' : 'o',
      warn: !!clash, warnLabel: clash ? 'Chevauche « ' + clash.t + ' »' : '', open: function (ev) { self.openItem(e, ev); } });
  });
  return { days: days, count: items.length, empty: !items.length, emptyTitle: 'Votre programme est encore vide', dis: items.length ? '' : 'dis',
    emptyText: 'Répondez « ' + ds.resp.choices[0] + ' » ou « ' + ds.resp.choices[1] + ' » sur un événement : il apparaît ici, et votre réponse est enregistrée dans Grist.',
    ics: function () { if (!items.length) { self.flash('Rien à exporter pour l’instant'); return; } self.setState({ toast: 'mon-programme.ics téléchargé : ' + items.length + ' événement(s)', tUndo: false, tRedo: false, done: self.mark('prog') }); },
    print: function () { self.flash('Impression : la Liste de votre programme, une page par jour'); } };
}
bilanVals(evs) {
  var S = this.state, ds = this.ds(), self = this, list = evs.filter(function (e) { return e.src === 'ev' || e.src === 'ses'; });
  var pub = list.filter(function (e) { return e.s === 'Publié'; }), prop = S.events.filter(function (e) { return e.s === 'Proposé'; }).length, y = 0, m = 0, orgs = {}, cats = {}, cap = 0, capY = 0;
  pub.forEach(function (e) { var c = self.counts(e); y += c.y; m += c.m; c.rows.forEach(function (r) { orgs[r[0]] = (orgs[r[0]] || 0) + r[1]; }); cats[e.cat] = (cats[e.cat] || 0) + 1; if (e.places) { cap += e.places; capY += Math.min(c.y, e.places); } });
  var maxC = Math.max.apply(null, [1].concat(Object.keys(cats).map(function (k) { return cats[k]; }))), maxO = Math.max.apply(null, [1].concat(Object.keys(orgs).map(function (k) { return orgs[k]; })));
  var top = pub.filter(function (e) { return e.places; }).map(function (e) { var c = self.counts(e); return { e: e, r: c.y / e.places }; }).sort(function (a, b) { return b.r - a.r; }).slice(0, 6);
  var yy = yr(S.focus), byM = MOIS_C.map(function (l, k) { return S.events.filter(function (e) { return e.src === 'ev' && mo(e.d) === k && yr(e.d) === yy && e.s === 'Publié'; }).length; }), maxM = Math.max.apply(null, [1].concat(byM));
  var ind = S.attrs.filter(function (a) { return a.tpl === 'ind'; }).map(function (a) { return a.n; });
  return { kpis: [{ l: 'Publiés', v: pub.length, s: this.macroObj() ? this.macroObj().name : 'sur la période' }, { l: 'À modérer', v: prop, s: prop ? 'statut Proposé' : 'rien en attente' },
      { l: ds.resp.choices[0], v: y, s: 'réponses enregistrées' }, { l: ds.resp.choices[1], v: m, s: 'à relancer' }, { l: 'Remplissage', v: cap ? Math.round(capY / cap * 100) + ' %' : '—', s: 'indicateur ' + (ind[0] || 'Places') },
      { l: ds.etabs.length ? 'Établissements' : 'Catégories', v: ds.etabs.length ? Object.keys(orgs).length : Object.keys(cats).length, s: 'représenté·es' }],
    catNote: list.length + ' au total', cats: Object.keys(cats).sort(function (a, b) { return cats[b] - cats[a]; }).map(function (k) { return { l: k, v: cats[k], kst: kst(k), st: 'width:' + Math.round(cats[k] / maxC * 100) + '%;background:' + kc(k)[1] }; }),
    orgTitle: ds.etabs.length ? 'Participant·es par établissement' : 'Réponses « ' + ds.resp.choices[0] + ' »', respTable: ds.resp.table,
    orgs: Object.keys(orgs).sort(function (a, b) { return orgs[b] - orgs[a]; }).slice(0, 6).map(function (k) { var o = self.orgOf(k); return { l: o.name, code: k.slice(0, 4), lst: 'background:' + o.color, v: orgs[k], st: 'width:' + Math.round(orgs[k] / maxO * 100) + '%;background:' + o.color }; }),
    fillTitle: 'Taux de remplissage', fillNote: 'indicateur « ' + (ind[0] || 'Places') + ' » (attribut)', top: top.map(function (t) { return { l: t.e.t, v: Math.round(t.r * 100) + ' %', st: 'width:' + Math.min(100, Math.round(t.r * 100)) + '%' }; }),
    months: MOIS_C.map(function (l, k) { return { l: l.slice(0, 3), st: 'height:' + Math.round(byM[k] / maxM * 100) + '%' }; }),
    note: 'Comptes faits à l’affichage, rien n’est écrit : les réponses viennent de la table ' + ds.resp.table + ', les indicateurs de vos attributs.',
    biCls: S.ext.bi ? '' : 'dis', biTip: S.ext.bi ? 'Tableau de bord complet dans Grist-BI' : self.extWhy('Grist-BI'), ppCls: S.ext.pp ? '' : 'dis', ppTip: S.ext.pp ? 'Rapport fabriqué par Publipostage+ à partir de votre modèle' : 'Publipostage+ désactivée',
    openBI: function () { self.flash(S.ext.bi ? 'Grist-BI s’ouvre sur ces données (même document)' : self.extWhy('Grist-BI')); },
    report: function () { self.flash(S.ext.pp ? 'Rapport d’activité : Publipostage+ le fabrique avec votre modèle' : self.ppWhy()); } };
}
