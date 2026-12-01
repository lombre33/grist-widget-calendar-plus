qr(seed) {
  var n = 21, s = hash(seed), p = '';
  var r = function () { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  var fin = function (x, y) { return (x < 7 && y < 7) || (x > n - 8 && y < 7) || (x < 7 && y > n - 8); };
  for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
    var on;
    if (fin(x, y)) { var cx = x < 7 ? 3 : n - 4, cy = y < 7 ? 3 : n - 4, d = Math.max(Math.abs(x - cx), Math.abs(y - cy)); on = d !== 2 && d <= 3; }
    else on = r() > 0.52;
    if (on) p += "<rect x='" + x + "' y='" + y + "' width='1' height='1'/>";
  }
  return 'background-image:' + svgUrl("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 21 21' shape-rendering='crispEdges'><rect width='21' height='21' fill='#fff'/><g fill='#1b2430'>" + p + '</g></svg>');
}
ficheVals() {
  var S = this.state, ds = this.ds(), self = this, e = this.findItem(S.sel);
  if (!e) return null;
  var m = ds.macros.filter(function (x) { return x.id === e.mac; })[0], tags = this.cardTags(e, true), c = this.counts(e), gest = this.isGest();
  var ins = e.inst ? S.inst.filter(function (i) { return i.id === e.inst; })[0] : null, ses = ins ? ins.ses.filter(function (s) { return s.d === e.d; })[0] : null;
  var orgs = [e.org].concat(e.parts).filter(function (x, i, a) { return x && a.indexOf(x) === i; }).map(function (o, i) { var g = self.orgOf(o); return { code: o.slice(0, 4), name: g.name, role: i ? 'Partenaire' : 'Organisateur', st: 'background:' + g.color, cls: '' }; });
  var attrs = S.attrs.map(function (a) {
    var v = e.at && e.at[a.n] !== undefined ? e.at[a.n] : (a.col === 'Places' && e.places ? e.places : (a.col === 'Thematiques' ? e.th.join(', ') : ''));
    var meter = a.tpl === 'ind' && a.col === 'Places' && e.places > 0;
    return { n: a.n, ic: TPL_IC[a.tpl] || 'i-tag', v: meter ? c.y + ' inscrit·es sur ' + e.places : (v === '' ? '—' : v), meter: meter, mst: 'width:' + Math.min(100, Math.round(c.y / (e.places || 1) * 100)) + '%' };
  });
  var hasResp = this.canResp(e), maxY = Math.max.apply(null, [1].concat(c.rows.map(function (r) { return r[1] + r[2]; })));
  var acts = [{ l: '.ics', ic: 'i-cal', cls: '', tip: 'Ajouter à mon agenda', pick: function () { self.flash('« ' + e.t + ' ».ics téléchargé'); } },
    { l: 'Partager', ic: 'i-link', cls: '', tip: 'Copier le lien de la fiche', pick: function () { self.flash('Lien copié : il ouvre cette fiche dans la vue'); } }];
  if (e.src === 'ev') acts.push({ l: 'Exporter', ic: 'i-share', cls: '', tip: 'Image LinkedIn de cet événement', pick: function () { self.set({ modal: 'export', xTab: 'week' }); } });
  if (e.s === 'Proposé' && gest) { acts.unshift({ l: 'Refuser', ic: 'i-x', cls: 'danger', tip: 'Statut = Refusé', pick: function () { self.publish(e, 'Refusé'); } }); acts.unshift({ l: 'Publier', ic: 'i-check', cls: 'prim', tip: 'Statut = Publié', pick: function () { self.publish(e, 'Publié'); } }); }
  else if (e.s === 'Proposé') acts.unshift({ l: 'Publier', ic: 'i-check', cls: 'dis', tip: 'Publier : réservé à la gestion', pick: function () { self.flash('Publier : réservé à la gestion (modération)'); } });
  acts.push({ l: 'Ouvrir dans Grist', ic: 'i-table', cls: S.role === 'visit' ? 'dis' : '', tip: 'La carte de Grist de cette ligne', pick: function () { self.flash(S.role === 'visit' ? 'En visite, la fiche de Grist n’est pas accessible' : 'Grist ouvre la carte de la ligne (table ' + (ds.tables[e.src] || ds.tables.ev) + ')'); } });
  var respChoices = e.src === 'ses' && ds.instResp.length ? ds.instResp : ds.resp.choices;
  var cal = e.cal ? this.calOf(e.cal) : null, isMod = function (a) { return a.l === 'Publier' || a.l === 'Refuser'; };
  var x = { calLabel: cal ? cal.name : (e.src === 'task' ? 'Tâche' : e.cat), calDot: 'background:' + (cal ? cal.c[2] : kc(e.cat)[1]), hasCal: !!cal, kindLabel: cal ? e.cat : '',
    whenLine: frDate(e.d) + (e.d2 && e.d2 !== e.d ? ' → ' + frDate(e.d2) : '') + (e.h1 ? ' · ' + fh(e.h1) + (e.h2 ? ' – ' + fh(e.h2) : '') : ' · journée'), hasRec: !!e.rec, rec: e.rec,
    orgLine: (e.parts.length ? 'Organisé par ' : 'Par ') + orgs.map(function (o) { return o.name; }).join(', '), hasOrgLine: orgs.length > 0 && !cal,
    main: acts.filter(isMod), hasMain: acts.some(isMod), tools: acts.filter(function (a) { return !isMod(a); }), isTask: e.src === 'task', taskDone: !!S.tdone[e.id], toggleTask: function (ev) { self.toggleTask(e, ev); },
    taskLabel: S.tdone[e.id] ? 'Faite · rouvrir' : 'Marquer comme faite', descClamp: e.desc && e.desc.length > 150 ? e.desc.slice(0, 148) + '…' : e.desc, toVolet: function () { self.setState({ ficheV: 'carte', done: self.mark('fiche') }); } };
  return Object.assign(x, { t: e.t, st: e.st, hasSt: !!e.st, cat: e.src === 'ses' ? 'Séance · ' + (ins ? ins.name : e.cat) : e.cat, kst: kstE(e), poster: this.poster(e, 150), hasMac: !!m, hasMacImg: !!(m && m.img), macImgSt: m && m.img ? 'background-image:url(' + m.img + ')' : '', macName: m ? m.name : '',
    tags: tags, hasTags: tags.length > 0, date: frDate(e.d) + (e.d2 && e.d2 !== e.d ? ' → ' + frDate(e.d2) : ''), week: 'Semaine ' + week(e.d) + (e.src === 'task' ? ' · échéance Tuesday' : ''),
    hasHours: !!e.h1, hours: fh(e.h1) + (e.h2 ? ' – ' + fh(e.h2) : ''), hasLieu: !!e.lieu, hasMap: !/visio|en ligne/i.test(e.lieu), lieu: e.lieu, adr: e.adr && e.adr !== e.lieu ? e.adr : (e.ville || ''),
    maps: 'https://www.openstreetmap.org/search?query=' + encodeURIComponent((e.adr || e.lieu) + (e.ville ? ', ' + e.ville : '')), hasPub: !!e.pub, pub: e.pub,
    hasOrgs: orgs.length > 0, orgs: orgs, orgTitle: e.parts.length ? 'Organisé par et avec' : 'Organisé par',
    hasOdj: !!ses, odj: ses ? ses.odj.map(function (l) { return { l: l }; }) : [], docs: ses ? ses.docs.map(function (l) { return { l: l, pick: function (ev) { if (ev && ev.preventDefault) ev.preventDefault(); self.flash('« ' + l + ' » s’ouvre (pièce jointe de Grist)'); } }; }) : [], noDocs: !!ses && !ses.docs.length, hasDec: !!(ses && ses.dec), dec: ses ? ses.dec : '',
    hasDesc: !!e.desc && !ses, desc: e.desc, hasLien: !!e.lien, lien: e.lien, attrs: attrs,
    hasResp: hasResp, respTitle: e.src === 'ses' ? 'Votre présence' : 'Votre réponse', respNote: S.mine[e.id] ? ' · enregistrée dans ' + ds.resp.table : (this.canWrite() ? ' · s’écrit dans ' + ds.resp.table : ' · connectez-vous pour répondre'),
    resp: hasResp ? this.respBtns(e, true, respChoices.length) : [],
    hasWho: hasResp && c.rows.length > 0, whoTotal: c.y + ' ' + respChoices[0].toLowerCase() + ' · ' + c.m + ' ' + respChoices[1].toLowerCase(),
    who: c.rows.slice(0, 5).map(function (r) { var o = self.orgOf(r[0]); return { code: r[0].slice(0, 4), name: o.name, st: 'background:' + o.color, y: r[1], m: r[2], bst: 'width:' + Math.round((r[1] + r[2]) / maxY * 100) + '%;background:' + o.color }; }),
    whoNote: gest ? 'Gestion : la liste nominative est dans la table ' + ds.resp.table + ' (une ligne par personne).' : 'Les noms restent dans Grist ; ici, seulement les comptes.',
    qr: this.qr(e.id), acts: acts });
}
smallVals() {
  var S = this.state, ds = this.ds(), self = this, gest = this.isGest();
  if (S.modal === 'abs') {
    var a = S.abs.filter(function (x) { return x.id === S.sel; })[0]; if (!a) return null;
    var isRes = a.ty === 'Réservation', hide = !gest && (a.ty === 'Maladie' || a.ty === 'Absent');
    var setSt = function (st, msg, key) { return function () { if (!gest) { self.flash('Valider ou refuser : réservé à la gestion (N+1 ou RH)'); return; } self.write({ abs: S.abs.map(function (x) { return x.id === a.id ? Object.assign({}, x, { st: st }) : x; }), modal: '' }, msg, key); }; };
    var acts = [{ l: 'Fermer', cls: '', tip: '', pick: function () { self.set({ modal: '' }); } }];
    if (!isRes && a.st === 'demandée') { acts.push({ l: 'Refuser', cls: 'danger ' + (gest ? '' : 'dis'), tip: gest ? 'Statut = refusée' : 'Réservé à la gestion', pick: setSt('refusée', 'Demande refusée : Statut écrit dans Grist', '') }); acts.push({ l: 'Valider (N+1)', cls: 'prim ' + (gest ? '' : 'dis'), tip: gest ? 'Première étape du circuit' : 'Réservé à la gestion', pick: setSt('validée N+1', 'Validée par le N+1 : Statut écrit dans Grist, la RH prend la suite', 'validate') }); }
    if (!isRes && a.st === 'validée N+1') { acts.push({ l: 'Refuser', cls: 'danger ' + (gest ? '' : 'dis'), tip: '', pick: setSt('refusée', 'Demande refusée par la RH : Statut écrit dans Grist', '') }); acts.push({ l: 'Valider (RH)', cls: 'prim ' + (gest ? '' : 'dis'), tip: '', pick: setSt('validée', 'Validée par la RH : Statut = validée dans Grist', 'validate') }); }
    var order = ['demandée', 'validée N+1', 'validée'], k = order.indexOf(a.st);
    return { title: (isRes ? 'Réservation · ' : 'Absence · ') + a.p, hasNote: false, rows: [
        { k: isRes ? 'Ressource' : 'Personne', v: a.p, isText: true }, { k: 'Dates', v: shortD(a.d) + (a.d2 !== a.d ? ' → ' + shortD(a.d2) : '') + (a.half ? ' (' + a.half + ')' : ''), isText: true },
        { k: 'Type', v: hide ? 'Absent·e' : a.ty, isTag: true, cls: 't-' + (hide ? 'Absent' : a.ty) }, { k: isRes ? 'Objet' : 'Motif', v: hide ? 'Masqué : règle d’accès de Grist' : (a.motif || '—'), isText: true },
        { k: 'Statut', v: a.st, isTag: true, cls: a.st === 'refusée' ? 's-refusée' : a.st === 'validée' ? 'okk' : 'mid' }],
      hasSteps: !isRes, steps: a.st === 'refusée' ? [{ l: 'Demandée', cls: 'done' }, { l: 'Refusée', cls: 'ko' }] : [{ l: 'Demandée', cls: k >= 0 ? 'done' : '' }, { l: 'N+1', cls: k >= 1 ? 'done' : (k === 0 ? 'cur' : '') }, { l: 'RH', cls: k >= 2 ? 'done' : (k === 1 ? 'cur' : '') }],
      foot: isRes ? 'Un conflit est signalé, jamais refusé : les règles d’accès de Grist décident.' : 'Circuit N+1 puis RH, chaque étape écrit le Statut dans Grist.', acts: acts };
  }
  var s = this.slots().filter(function (x) { return x.id === S.selSlot; })[0];
  if (S.modal === 'slot' && s) {
    var got = S.asg[s.id] || [], free = s.mx - got.length;
    var people = got.map(function (v) { return { n: v, av: 'B' + v.split(' ')[1], sub: self.volLoad(v), dis: gest ? '' : 'dis', tip: gest ? 'Retire l’affectation dans Grist' : 'Réservé à la gestion',
      sheet: function () { self.set({ modal: 'sheet', sheetVol: v, done: self.mark('sheet') }); },
      remove: function () { if (!gest) { self.flash('Retirer : réservé à la gestion'); return; } var asg = Object.assign({}, S.asg); asg[s.id] = got.filter(function (x) { return x !== v; }); self.write({ asg: asg }, v + ' retiré·e de ' + s.m + ' : ligne supprimée dans Grist'); } }; });
    return { title: s.m + ' · ' + shortD(s.d) + ' · ' + fhm(s.a * 30) + ' – ' + fhm(s.b * 30), hasNote: true, note: 'Besoin : ' + s.need + ' à ' + s.mx + ' personne(s). ' + (got.length >= s.need ? 'Créneau couvert.' : 'Il manque ' + (s.need - got.length) + ' personne(s).'),
      rows: [], hasSteps: false, hasPeople: true, peopleTitle: 'Affecté·es (' + got.length + ')', noPeople: !got.length, people: people,
      foot: 'Planning+ écrit une ligne par affectation (table Affectations).', acts: [{ l: 'Fermer', cls: '', tip: '', pick: function () { self.set({ modal: '' }); } },
        { l: 'Choisir une personne…', cls: 'prim ' + (gest && free > 0 ? '' : 'dis'), tip: !gest ? 'Réservé à la gestion' : (free > 0 ? 'Fenêtre de GFS : l’annuaire' : 'Créneau plein (maximum atteint)'), pick: function () { if (!gest || free <= 0) { self.flash(!gest ? 'Affecter : réservé à la gestion' : 'Créneau plein : maximum ' + s.mx); return; } self.set({ modal: 'person', q: '' }); } }] };
  }
  if (S.modal === 'person' && s) {
    var gotP = S.asg[s.id] || [], q = S.q.toLowerCase();
    var cands = ds.vols.filter(function (v) { return gotP.indexOf(v) < 0 && v.toLowerCase().indexOf(q) >= 0; }).map(function (v) {
      var busy = self.volBusy(v, s), avail = hash(v + s.d) % 4 !== 0;
      return { v: v, rank: (busy ? 2 : 0) + (avail ? 0 : 1), busy: busy, avail: avail };
    }).sort(function (a, b) { return a.rank - b.rank; }).map(function (c, i) {
      return { n: c.v, av: 'B' + c.v.split(' ')[1], sub: c.busy ? 'Déjà sur ' + c.busy : (c.avail ? 'Disponible · ' + self.volLoad(c.v) : 'Pas disponible ce jour-là (disponibilités)'), tag: i === 0 && !c.busy && c.avail ? 'Recommandé·e' : (c.busy ? 'Chevauchement' : (c.avail ? 'Disponible' : 'Indisponible')),
        cls: i === 0 && !c.busy && c.avail ? 'okk' : (c.busy ? 'warn' : (c.avail ? 'o' : 'mid')),
        pick: function () { var asg = Object.assign({}, S.asg); asg[s.id] = (S.asg[s.id] || []).concat([c.v]); self.write({ asg: asg, modal: 'slot' }, c.v + ' affecté·e à ' + s.m + ', ' + fhm(s.a * 30) + ' – ' + fhm(s.b * 30) + ' dans Grist', 'assign'); } };
    });
    return { title: 'Choisir une personne dans l’annuaire', hasNote: true, note: 'Fenêtre de GFS (GfsLink.choosePerson) : Calendar+ ne reçoit que le nom et l’e-mail de la personne choisie. Classement : disponibles d’abord, chevauchements en dernier.',
      rows: [], hasPick: true, q: S.q, onQ: function (ev) { self.setState({ q: ev.target.value }); }, cands: cands, foot: s.m + ' · ' + shortD(s.d) + ' · ' + fhm(s.a * 30) + ' – ' + fhm(s.b * 30),
      acts: [{ l: 'Retour', cls: '', tip: '', pick: function () { self.set({ modal: 'slot' }); } }] };
  }
  if (S.modal === 'sheet') {
    var v = S.sheetVol, rows = [];
    this.slots().forEach(function (x) { if ((S.asg[x.id] || []).indexOf(v) >= 0) rows.push({ d: shortD(x.d), m: x.m, h: fhm(x.a * 30) + ' – ' + fhm(x.b * 30), k: x.d + pad(x.a) }); });
    rows.sort(function (a, b) { return a.k.localeCompare(b.k); });
    return { title: 'Feuille de route', hasNote: false, rows: [], hasSheet: true, sheetName: v, sheetSub: ds.ident.title + ' · ' + rows.length + ' créneau(x) · rendez-vous 15 min avant au point Accueil', sheetRows: rows,
      foot: 'Imprimée par Publipostage+ avec votre modèle.', acts: [{ l: 'Fermer', cls: '', tip: '', pick: function () { self.set({ modal: '' }); } }, { l: 'Envoyer', cls: 'dis', tip: 'Envoi : Automation+ (à installer)', pick: function () { self.flash('Envoyer : Automation+, à installer depuis l’app store de GFS'); } },
        { l: 'Imprimer', cls: 'prim ' + (S.ext.pp ? '' : 'dis'), tip: S.ext.pp ? 'PDF par Publipostage+' : self.ppWhy(), pick: function () { self.flash(S.ext.pp ? 'Feuille de route de ' + v + ' : PDF fabriqué par Publipostage+' : self.ppWhy()); } }] };
  }
  return null;
}
volLoad(v) { var S = this.state, n = 0; this.slots().forEach(function (x) { if ((S.asg[x.id] || []).indexOf(v) >= 0) n++; }); return n + ' créneau(x) au total'; }
volBusy(v, s) { var S = this.state, hit = ''; this.slots().forEach(function (x) { if (x.d === s.d && x.id !== s.id && x.a < s.b && s.a < x.b && (S.asg[x.id] || []).indexOf(v) >= 0) hit = x.m + ' ' + fhm(x.a * 30); }); return hit; }
openAdd(d, h, kind, inst) {
  var S = this.state, ds = this.ds();
  kind = kind || this.addKind();
  if (S.role === 'visit') { this.flash('En visite, rien ne s’écrit : connectez-vous pour proposer'); return; }
  if (kind === 'ses' && !this.isGest()) { this.flash('Ajouter une séance : réservé à la gestion'); return; }
  if (kind === 'ev' && S.role === 'part' && !ds.ext.form) { this.flash('Proposer : rôle Contribution'); return; }
  var c0 = kind === 'abs' ? 'CA' : (kind === 'ses' ? (inst || (S.inst[0] && S.inst[0].id)) : ds.cats[0]);
  this.set({ modal: 'add', addD: { kind: kind, t: '', d: d || S.focus, d2: d || S.focus, h: h || (kind === 'abs' ? '' : '10:00'), cat: c0, aud: [], lieu: '', desc: '', poster: false } });
}
addKind() { var S = this.state, ds = this.ds(); if (S.view === 'equipe' && S.src.abs) return 'abs'; if (S.src.ev) return 'ev'; if (S.src.ses || ds.inst.length) return 'ses'; return 'abs'; }
addVals() {
  var S = this.state, ds = this.ds(), self = this, A = S.addD, k = A.kind, gest = this.isGest() || !ds.moder;
  var up = function (o) { self.setState({ addD: Object.assign({}, S.addD, o) }); };
  var cats = k === 'abs' ? ['CA', 'RTT', 'Télétravail', 'Formation'] : (k === 'ses' ? S.inst.map(function (i) { return i.id; }) : ds.cats);
  var catName = function (c) { if (k === 'ses') { var i = S.inst.filter(function (x) { return x.id === c; })[0]; return i ? i.name : c; } return c; };
  var badge = k === 'ev' ? (gest || !ds.moder ? 'Publié directement' : 'Arrive en « Proposé »') : (k === 'abs' ? 'Statut : demandée' : 'Nouvelle séance');
  var can = k === 'abs' ? true : (k === 'ses' ? gest : S.role !== 'part');
  return { title: ADD[k].title, badge: badge, intro: k === 'ev' ? 'Formulaire de Form+ : il écrit une ligne dans la table ' + ds.tables.ev + '. ' + (gest ? 'En gestion, l’événement est publié tout de suite.' : 'La gestion la relit avant publication.') : (k === 'abs' ? 'La demande part au N+1, puis à la RH. Vous la verrez hachurée jusqu’à la validation.' : 'La séance s’ajoute à l’instance choisie, avec son ordre du jour.'),
    tLabel: k === 'abs' ? 'Personne' : (k === 'ses' ? 'Premier point de l’ordre du jour' : 'Titre'), t: k === 'abs' ? (ME_PERSON[ds.id] || 'Vous') : A.t, tPh: k === 'ses' ? 'Ex. : Point d’étape' : 'Ex. : Atelier design de services',
    onT: function (ev) { up({ t: ev.target.value }); }, d: A.d, onD: function (ev) { up({ d: ev.target.value || A.d }); }, hLabel: k === 'abs' ? 'Demi-journée' : 'Début', h: k === 'abs' ? (A.h || 'Journée entière') : A.h, onH: function (ev) { up({ h: ev.target.value }); },
    cLabel: k === 'abs' ? 'Type d’absence' : (k === 'ses' ? 'Instance' : 'Catégorie'),
    cats: cats.map(function (c) { return { label: catName(c), cls: A.cat === c ? 'on' : '', dot: 'background:' + (k === 'ev' ? kc(c)[1] : '#8a94a6'), pick: function () { up({ cat: c }); } }; }),
    hasAud: k === 'ev' && !!ds.aud, audLabel: ds.aud ? ds.aud.label : '', aud: ds.aud && k === 'ev' ? ds.aud.values.map(function (v) { return { label: v, cls: A.aud.indexOf(v) >= 0 ? 'on' : '', pick: function () { var a = A.aud.slice(), i = a.indexOf(v); if (i >= 0) a.splice(i, 1); else a.push(v); up({ aud: a }); } }; }) : [],
    isEv: k === 'ev', isAbs: k === 'abs', lieu: A.lieu, onLieu: function (ev) { up({ lieu: ev.target.value }); }, org: this.orgOf(ds.me || Object.keys(ds.orgs)[0]).name, desc: A.desc, onDesc: function (ev) { up({ desc: ev.target.value }); },
    d2: A.d2, onD2: function (ev) { up({ d2: ev.target.value || A.d2 }); },
    dropCls: A.poster ? 'has' : '', dropSt: A.poster ? this.poster({ id: 'new' + A.t, cat: A.cat }) : '', dropLabel: A.poster ? 'affiche.jpg · changer' : 'Déposer une image (pièce jointe de Grist)', pickPoster: function () { up({ poster: !A.poster }); },
    foot: k === 'ev' ? 'Rien n’est écrit avant « ' + (gest ? 'Publier' : 'Envoyer') + ' ». Vous pourrez annuler.' : 'Rien n’est écrit avant d’enregistrer. Vous pourrez annuler.',
    saveLabel: k === 'ev' ? (gest ? 'Publier' : 'Envoyer la proposition') : (k === 'abs' ? 'Envoyer la demande' : 'Ajouter la séance'), saveCls: can ? '' : 'dis', saveTip: can ? '' : 'Proposer demande le rôle Contribution',
    save: function () { self.saveAdd(); } };
}
saveAdd(A0) {
  var S = this.state, ds = this.ds(), A = A0 || S.addD, k = A.kind, gest = this.isGest(), id = 'n' + Date.now();
  if (k === 'abs') {
    var p = A.person || ME_PERSON[ds.id] || (ds.people[0] && ds.people[0].n); if (!p) { this.flash('Aucune personne reliée'); return; }
    var half = A.h === 'matin' || A.h === 'après-midi' ? A.h : '', isRes = A.cat === 'Réservation';
    this.write({ abs: S.abs.concat([{ id: id, p: p, d: A.d, d2: A.d2 < A.d ? A.d : A.d2, ty: A.cat, st: isRes ? 'validée' : 'demandée', half: half, motif: A.desc }]), modal: '', quick: null, view: S.src.abs ? 'equipe' : S.view, focus: monday(A.d) },
      isRes ? 'Réservation de ' + p + ' ajoutée : ligne écrite dans Grist' : 'Demande d’absence de ' + p + ' envoyée : ligne ajoutée dans Grist (statut demandée)', isRes ? 'quick' : 'askabs');
    return;
  }
  if (k === 'ses') {
    var inst = S.inst.map(function (i) { return i.id !== A.cat ? i : Object.assign({}, i, { ses: i.ses.concat([{ d: A.d, h1: A.h || '14:00', h2: '', lieu: 'À préciser', odj: [A.t || 'Ordre du jour à compléter'], docs: [], dec: '', st: 'Prévue' }]) }); });
    var i0 = S.inst.filter(function (i) { return i.id === A.cat; })[0];
    var evs = S.events; if (ds.events.some(function (e) { return e.src === 'ses'; })) evs = S.events.concat([Object.assign({}, S.events.filter(function (e) { return e.src === 'ses'; })[0], { id: id, d: A.d, h1: A.h || '14:00', h2: '', st: A.t || 'Ordre du jour à compléter', t: i0 ? i0.name : 'Séance', cat: (S.events.filter(function (e) { return e.inst === A.cat; })[0] || {}).cat || 'COPIL', lieu: 'À préciser', inst: A.cat, at: { Instance: i0 ? i0.name : '', 'Statut de séance': 'Prévue' } })]);
    this.write({ inst: inst, events: evs, modal: '', quick: null, gsel: A.cat }, 'Séance ajoutée à « ' + (i0 ? i0.name : '') + ' » le ' + shortD(A.d) + ' dans Grist', 'addses');
    return;
  }
  if (!A.t.trim()) { this.flash('Donnez un titre : rien n’est envoyé sans titre'); return; }
  var e = { id: id, d: A.d, d2: '', h1: A.h, h2: '', t: A.t.trim(), st: '', cat: A.cat, tf: '', lieu: A.lieu || 'À préciser', ville: '', adr: A.lieu, pub: A.aud.join(', '), cib: A.aud.slice(), desc: A.desc, lien: '', org: ds.me || Object.keys(ds.orgs)[0], parts: [], th: [], mac: S.macro && A.d >= (this.macroObj() || {}).d && A.d <= (this.macroObj() || {}).d2 ? S.macro : '', s: gest || !ds.moder ? 'Publié' : 'Proposé', places: 0, src: 'ev', at: {}, cal: A.cal || (ds.cals.length ? 'moi' : ''), inv: false, rec: '', busy: false, priv: false };
  if (A.h && !e.h2) e.h2 = hm(Math.min(1439, mins(A.h) + 60));
  var pub = e.s === 'Publié';
  this.write({ events: S.events.concat([e]), modal: '', quick: null, focus: S.view === 'mois' || S.view === 'annee' || S.view === 'liste' ? S.focus : (S.view === 'jour' ? A.d : monday(A.d)) }, pub ? '« ' + e.t + ' » ajouté : ligne écrite dans la table ' + ds.tables.ev : '« ' + e.t + ' » proposé : ligne ajoutée dans Grist (statut Proposé)', pub ? 'quick' : 'propose');
}
