draftOf() { var S = this.state; return { disp: clone(S.disp), ext: clone(S.ext), src: clone(S.src) }; }
exportVals(evs) {
  var S = this.state, ds = this.ds(), self = this, m = this.macroObj(), T = this.today(), th = this.theme(), tab = S.xTab, pp = S.ext.pp;
  var list = evs.filter(function (e) { return e.src === 'ev' && e.s === 'Publié'; });
  var scope;
  if (m) { scope = m.name; }
  else if (tab === 'week') { var a = monday(S.focus), b = add(a, 6); list = list.filter(function (e) { return e.d >= a && e.d <= b; }); scope = 'semaine du ' + dd(a) + ' ' + MOIS[mo(a)]; }
  else if (tab === 'int') { list = list.filter(function (e) { return e.d >= T && e.d <= add(T, 21); }); scope = 'les trois prochaines semaines'; }
  else { list = list.filter(function (e) { return mo(e.d) === mo(S.focus) && yr(e.d) === yr(S.focus); }); scope = MOIS[mo(S.focus)] + ' ' + yr(S.focus); }
  var title = m ? m.name : ds.ident.title, rows = list.slice(0, 7).map(function (e) { return { n: dd(e.d), m: MOIS_C[mo(e.d)], t: e.t, sub: (e.h1 ? fh(e.h1) + ' · ' : '') + (e.lieu || '') + (e.ville ? ', ' + e.ville : ''), c: e.cat, kst: kstE(e) }; });
  var wdays = [], seen = {};
  list.forEach(function (e) { if (!seen[e.d]) { seen[e.d] = []; wdays.push(e.d); } seen[e.d].push(e); });
  var wrows = wdays.slice(0, 5).map(function (d) { return { d: JOURS[dow(d)].toUpperCase() + ' ' + dd(d), evs: seen[d].slice(0, 3).map(function (e) { return { h: fh(e.h1), c: e.cat, t: e.t.length > 52 ? e.t.slice(0, 50) + '…' : e.t, kst: kstE(e) }; }) }; });
  var today = this.onDay(this.allItems().filter(function (e) { return e.s === 'Publié' && e.src === 'ev'; }), T), now = mins(ds.now);
  var srows = today.slice(0, 4).map(function (e) { var a = mins(e.h1), b = e.h2 ? mins(e.h2) : a + 60, cur = a <= now && b > now; return { h: fh(e.h1), t: e.t, sub: e.lieu, tag: cur ? 'En cours' : (a > now ? 'À suivre' : 'Terminé'), cls: cur ? 'now' : '' }; });
  var text = (m ? 'Le programme de la ' + m.name + (m.sub ? ', ' + m.sub.split(' · ')[0] : '') : title + ' : ' + scope) + '\n\n' + list.slice(0, 8).map(function (e) { return '• ' + shortD(e.d) + (e.h1 ? ', ' + fh(e.h1) : '') + ' : ' + e.t; }).join('\n') + (list.length > 8 ? '\n… et ' + (list.length - 8) + ' autres rendez-vous' : '') + '\n\nInscriptions et programme complet : lien en commentaire.\n#innovation #recherche #Bordeaux';
  var dl = function (what) { return function () { if (!pp) { self.flash(self.ppWhy()); return; } self.setState({ toast: what + ' : fabriqué par Publipostage+ avec le modèle « ' + (m ? m.name : 'Agenda') + ' »', tUndo: false, tRedo: false, done: self.mark('export') }); }; };
  var ppA = function (l, ic, what) { return { l: l, ic: ic, cls: pp ? 'prim' : 'dis', tip: pp ? 'Publipostage+ fabrique le fichier en fond' : self.ppWhy(), pick: dl(what) }; };
  var copy = { l: 'Copier le texte', ic: 'i-doc', cls: '', tip: '', pick: function () { self.flash('Texte copié dans le presse-papiers'); } };
  var model = { l: 'Modifier le modèle', ic: 'i-ext', cls: pp ? '' : 'dis', tip: pp ? 'Ouvre le modèle dans Publipostage+' : self.ppWhy(), pick: function () { self.flash(pp ? 'Publipostage+ ouvre le modèle (vous l’avez créé, vous le modifiez)' : 'Publipostage+ désactivée'); } };
  var acts = { month: [ppA('Image LinkedIn (PNG)', 'i-down', 'Image PNG 1080 × 1080'), ppA('PDF détaillé', 'i-doc', 'PDF détaillé'), copy, model], week: [ppA('Image LinkedIn (PNG)', 'i-down', 'Image PNG 1080 × 1080'), ppA('PDF détaillé', 'i-doc', 'PDF détaillé'), copy, model],
    int: [copy, { l: 'Envoyer aux partenaires', ic: 'i-share', cls: 'dis', tip: 'Envoi : Automation+ (à installer)', pick: function () { self.flash('Envoyer : Automation+, à installer depuis l’app store de GFS'); } }, model],
    site: [{ l: 'Ouvrir en plein écran', ic: 'i-ext', cls: 'prim', tip: '', pick: function () { self.flash('Affichage sur place : la vue s’ouvre en plein écran et se met à jour seule'); } }, { l: 'Copier le lien d’affichage', ic: 'i-link', cls: '', tip: '', pick: function () { self.flash('Lien d’affichage copié'); } }],
    ics: [{ l: 'Télécharger le fichier .ics', ic: 'i-down', cls: 'prim', tip: '', pick: function () { self.flash(list.length + ' événements exportés dans agenda.ics'); } }, { l: 'S’abonner (flux vivant)', ic: 'i-link', cls: 'dis', tip: 'Un flux vivant demande un serveur : Automation+', pick: function () { self.flash('Flux vivant : Automation+ (demande un serveur)'); } }] };
  var notes = { month: 'Sans fond, aux couleurs du macro-événement quand il y en a un. ' + list.length + ' événement(s) dans le cadre, 7 visibles.', week: 'Une ligne par jour, trois événements au plus par jour.', int: 'Texte prêt à coller dans un courriel ou une lettre interne.', site: 'Pour un écran à l’accueil : maintenant, à suivre, mis à jour en continu.', ics: 'Un fichier à importer dans Outlook, Google Agenda ou Thunderbird.' };
  return { scope: scope, tabs: [['month', 'LinkedIn · mois en liste'], ['week', 'LinkedIn · semaine en grille'], ['int', 'Communication interne'], ['site', 'Affichage sur place'], ['ics', 'Agenda (.ics)']].map(function (t) { return { label: t[1], cls: tab === t[0] ? 'on' : '', pick: function () { self.setState({ xTab: t[0] }); } }; }),
    isMonth: tab === 'month', isWeek: tab === 'week', isInt: tab === 'int', isSite: tab === 'site', isIcs: tab === 'ics', pvCls: '', band: m ? m.short : MOIS[mo(S.focus)].toUpperCase(), hasImg: !!(m && m.img), imgSt: m && m.img ? 'background-image:url(' + m.img + ')' : '',
    head: tab === 'site' ? 'Aujourd’hui · ' + (m ? m.name : title) : title, headSub: m ? m.sub : scope, rows: rows, wrows: wrows, srows: srows.length ? srows : [{ h: '', t: 'Rien d’autre aujourd’hui', sub: '', tag: '', cls: '' }], clock: fh(ds.now),
    icsCount: list.length + ' événements', qr: this.qr('ics' + list.length), textLabel: tab === 'site' || tab === 'ics' ? 'Ce que contient l’export' : 'Texte du post', text: tab === 'ics' ? list.slice(0, 10).map(function (e) { return 'BEGIN:VEVENT · ' + e.d + (e.h1 ? ' ' + e.h1 : '') + ' · ' + e.t; }).join('\n') : (tab === 'site' ? srows.map(function (r) { return r.h + '  ' + r.t + '  (' + r.tag + ')'; }).join('\n') : text),
    note: notes[tab] + (pp || tab === 'site' || tab === 'ics' ? '' : ' ' + self.ppWhy() + ' : les boutons d’image sont grisés.'), acts: acts[tab] };
}
demoVals() {
  var S = this.state, ds = this.ds(), self = this, LBL = ['Mon agenda', 'Agenda PUI', 'Congés', 'Instances', 'Festival'];
  var tasks = ds.scen.map(function (k) { return { l: SCEN[k](ds), cls: S.done[k] ? 'ok' : '' }; });
  var FV = [['volet', 'Volet'], ['bulle', 'Bulle'], ['carte', 'Carte'], ['pleine', 'Pleine page']];
  return { ds: DATA.ds.map(function (d, i) { return { label: LBL[i], tip: d.name + ' : ' + d.pitch, cls: S.ds === i ? 'on' : '', pick: function () { var f = self.fresh(i, S.size); f.scen = S.scen; f.ficheV = S.ficheV; if (S.size === 'nar') { f.side = false; } f.toast = d.name + ' : même widget, autres tables'; self.setState(f); } }; }),
    roles: ROLES.map(function (r) { return { label: r[1], tip: r[2], cls: S.role === r[0] ? 'on' : '', pick: function () { var o = { role: r[0], modal: '', quick: null }; var keep = self.state.role; self.state.role = r[0]; if (self.viewWhy(S.view)) o.view = ds.view === 'creneaux' && !S.ext.planning ? 'semaine' : ds.view; self.state.role = keep; o.toast = 'Rôle : ' + r[1] + ' · ' + r[2]; o.tUndo = false; o.tRedo = false; self.setState(o); } }; }),
    ctxs: [['seul', 'Seul', 'Calendar+ seul sur une table : aucune extension, aucune autre app'], ['gfs', 'Dans GFS', 'Dans Grist Factory Suite : les apps actives dans « Apps et extensions »'], ['gfsp', 'GFS + Planning+', 'Dans GFS, avec l’extension Planning+ activée dans « Apps et extensions »']].map(function (c) { return { label: c[1], tip: c[2], cls: S.ctx === c[0] ? 'on' : '', pick: function () { var o = { ctx: c[0], ext: self.extFor(c[0]), pop: null, toast: c[2], tUndo: false, tRedo: false }; if (c[0] !== 'gfsp' && S.view === 'creneaux') o.view = 'semaine'; if (c[0] === 'gfsp' && ds.slotDays.length && S.src.slots !== null && S.src.slots !== undefined) { o.src = Object.assign({}, S.src, { slots: true }); } self.setState(o); } }; }),
    sizes: [['page', 'Page'], ['nar', '700 × 400']].map(function (z) { return { label: z[1], cls: S.size === z[0] ? 'on' : '', pick: function () { var o = { size: z[0], side: z[0] === 'page', more: false, vmenu: false, quick: null }; if (z[0] === 'nar' && S.disp.listSmall && (S.view === 'mois' || S.view === 'annee')) o.view = 'liste'; if (z[0] === 'nar' && S.view === 'semaine') o.focus = S.focus < monday(S.focus) ? S.focus : (self.onDay(self.filtered(), self.today()).length ? self.today() : monday(S.focus)); self.setState(o); } }; }),
    fiches: FV.map(function (f) { return { label: f[1], cls: S.ficheV === f[0] ? 'on' : '', tip: 'La fiche d’un événement s’ouvre en « ' + f[1] + ' »', pick: function () { var o = { ficheV: f[0] }; if (S.modal === 'fiche') { o.done = self.mark('fiche'); } else { o.toast = 'Fiche en « ' + f[1] + ' » : ouvrez un événement pour la voir'; o.tUndo = false; o.tRedo = false; } self.setState(o); } }; }),
    done: ds.scen.filter(function (k) { return S.done[k]; }).length + ' / ' + ds.scen.length, scen: S.scen, toggleScen: function () { self.setState({ scen: !S.scen }); },
    reset: function () { var f = self.fresh(S.ds, S.size); f.scen = S.scen; f.ficheV = S.ficheV; f.side = S.size === 'page'; f.toast = 'Démo réinitialisée'; self.setState(f); }, dsName: ds.name, pitch: ds.pitch, tasks: tasks };
}
openCreate(ev) {
  var S = this.state, T = this.today(), d = S.view === 'jour' ? S.focus : (S.focus <= T && add(S.focus, 6) >= T ? T : S.focus), ds = this.ds();
  var nowH = Math.min(S.disp.h2 - 1, Math.max(S.disp.h1, Math.floor(mins(ds.now) / 60) + 1));
  this.openQuick({ d: d, h: S.view === 'equipe' ? '' : pad(nowH) + ':00', kind: S.view === 'equipe' ? 'abs' : '' }, ev);
}
renderVals() {
  var S = this.state, ds = this.ds(), self = this, th = this.theme(), v = S.view, nar = this.nar(), m = this.macroObj();
  CALC = {}; S.cals.forEach(function (c) { CALC[c.id] = c.c; });
  var evs = this.filtered(), kinds = this.quickKinds(), timeV = v === 'semaine' || v === 'jour';
  var addWhy = S.role === 'visit' ? 'En visite, rien ne s’écrit' : (!kinds.length ? 'Créer demande le rôle Contribution' : '');
  var VL = { jour: 'Jour', semaine: 'Semaine', mois: 'Mois', annee: 'Année', liste: 'Liste', equipe: 'Équipe', creneaux: 'Créneaux', programme: 'Mon programme', bilan: 'Bilan' };
  var vals = {
    rootCls: (nar ? 'nar ' : '') + (S.disp.a11y ? 'a11y ' : '') + (S.side ? 'side-on' : 'side-off'), themeStyle: '--th:' + th.th + ';--ths:' + th.ths + ';--thb:' + th.thb + ';--thi:' + th.thi + ';--ff:' + th.ff,
    sideCls: S.side ? 'on' : '', toggleSide: function () { self.setState({ side: !S.side, quick: null }); }, prevP: function () { self.nav(-1); }, nextP: function () { self.nav(1); },
    goToday: function () { self.goTodayNow(); }, period: this.period(), title: ds.ident.title, isVisit: S.role === 'visit', roTip: 'Visite sans compte : tout est visible, rien ne s’écrit',
    undoCls: S.undo.length ? '' : 'dis', redoCls: S.redo.length ? '' : 'dis', undoTip: S.undo.length ? 'Annuler : ' + S.undo[S.undo.length - 1].l + ' (Ctrl+Z)' : 'Rien à annuler', redoTip: S.redo.length ? 'Rétablir : ' + S.redo[S.redo.length - 1].l + ' (Ctrl+Maj+Z)' : 'Rien à rétablir',
    undo: function () { self.doUndo(); }, redo: function () { self.doRedo(); }, wide: !nar, narrow: nar,
    search: S.search, onSearch: function (e) { self.setState({ search: e.target.value }); },
    showMode: timeV && !nar, modeH: S.wkMode === 'heures' ? 'on' : '', modeC: S.wkMode === 'cartes' ? 'on' : '',
    setH: function () { if (S.wkMode !== 'heures') self.setState({ wkMode: 'heures', done: self.mark('mode') }); }, setC: function () { if (S.wkMode !== 'cartes') self.setState({ wkMode: 'cartes', done: self.mark('mode') }); },
    viewLabel: VL[v], vmCls: S.vmenu ? 'on' : '', toggleVMenu: function (ev) { self.setState({ vmenu: !S.vmenu, quick: null, vmPos: self.anchorBelow(ev, 290) }); }, vmPos: S.vmPos || 'right:12px;top:50px', closeVMenu: function () { self.setState({ vmenu: false }); },
    exportTip: S.ext.pp ? 'Exporter : images LinkedIn, PDF, communication interne, affichage, .ics' : 'Exporter : images grisées (' + self.ppWhy() + '), le .ics reste possible',
    openExport: function () { self.set({ modal: 'export', xTab: S.macro ? 'week' : S.xTab }); },
    createCls: addWhy ? 'dis' : '', createTip: addWhy || 'Créer (ou cliquez sur une case vide du calendrier)', openCreate: function (ev) { if (addWhy) { self.flash(addWhy); return; } self.openCreate(ev); },
    showBarCreate: !S.side || nar,
    openGear: function (ev) { self.openPop('gear', ev); }, openAttrs: function (ev) { if (!self.isGest()) { self.flash('Créer une colonne : réservé à la gestion'); return; } self.openPop('attr', ev); },
    sideShow: S.side, mini: this.miniVals(), sd: this.sideVals(), sideFoot: 'Données : « ' + ds.name + ' ». Même widget, mêmes fonctions ; seules les tables reliées changent.',
    meLabel: S.role === 'visit' ? 'Visiteur, sans compte' : ds.meLabel, goWeek: function () { self.set({ view: nar ? 'liste' : 'semaine' }); },
    showDayTabs: nar && v === 'semaine' && S.wkMode === 'cartes', dayTabs: nar && v === 'semaine' ? this.dayTabVals(evs) : [],
    vGrid: timeV && S.wkMode === 'heures', vCards: timeV && S.wkMode === 'cartes', vMonth: v === 'mois', vYear: v === 'annee', vList: v === 'liste', vTeam: v === 'equipe', vSlots: v === 'creneaux', vProg: v === 'programme', vBilan: v === 'bilan',
    showVMenu: S.vmenu, closeModal: function () { self.setState({ modal: '', attrD: null, newCal: null }); }, closeQuick: function () { self.setState({ quick: null }); },
    showSmall: ['abs', 'slot', 'person', 'sheet'].indexOf(S.modal) >= 0, showAdd: S.modal === 'add' && !!S.addD, showLink: S.modal === 'link' && !!S.linkD, showExport: S.modal === 'export',
    showShare: S.modal === 'share', showNewCal: S.modal === 'newcal' && !!S.newCal, showQuick: !!S.quick && !S.modal,
    hasToast: !!S.toast, toast: S.toast, toastCls: S.modal || S.quick ? 'inwin' : '', toastUndo: S.tUndo && S.undo.length > 0, toastRedo: S.tRedo && S.redo.length > 0, hideToast: function () { self.setState({ toast: '' }); },
    dm: this.demoVals()
  };
  var band = this.bandVals(); vals.showBand = !!band; vals.band = band || {};
  if (S.vmenu) vals.vm = this.viewMenuVals();
  if (vals.vGrid) vals.gr = this.gridVals(evs, v === 'jour' ? [S.focus] : this.weekDays());
  if (vals.vCards) vals.wk = this.weekVals(evs, v === 'jour' || nar ? [S.focus] : this.weekDays());
  if (v === 'mois') vals.mo = this.monthVals(evs);
  if (v === 'annee') vals.yr = this.yearVals(evs);
  if (v === 'liste') vals.ls = this.listVals(evs);
  if (v === 'equipe') vals.tm = this.teamVals();
  if (v === 'creneaux') vals.sl = this.slotVals();
  if (v === 'programme') vals.pg = this.progVals();
  if (v === 'bilan') vals.bi = this.bilanVals(this.filtered());
  var fv = S.ficheV, f = S.modal === 'fiche' ? this.ficheVals() : null;
  vals.f = f || {}; vals.fpos = nar ? 'left:50%;top:50%;transform:translate(-50%,-50%)' : S.fpos;
  vals.showVolet = !!f && fv === 'volet'; vals.showBulle = !!f && fv === 'bulle'; vals.showCarte = !!f && fv === 'carte'; vals.showPleine = !!f && fv === 'pleine';
  if (vals.showSmall) { vals.sm = this.smallVals(); if (!vals.sm) vals.showSmall = false; }
  if (vals.showAdd) vals.ad = this.addVals();
  if (vals.showLink) vals.lk = this.linkVals();
  var P = S.pop, pk = P ? P.k : ''; vals.pos = P ? P.pos : ''; vals.closePop = function () { self.closePop(); };
  vals.showGear = pk === 'gear'; vals.showAg = pk === 'ag'; vals.showRub = pk === 'rub'; vals.showAttrPop = pk === 'attr';
  vals.gm = pk === 'gear' ? this.gearVals() : {}; vals.ag = pk === 'ag' ? this.agMenuVals() : {}; vals.ap = pk === 'attr' ? this.attrPopVals() : {};
  vals.rb = pk === 'rub' ? this.rubMenuVals() : null; if (!vals.rb) { vals.showRub = false; vals.rb = {}; }
  if (S.modal === 'export') vals.x = this.exportVals(this.filtered());
  if (vals.showShare) { vals.sh = this.shareVals(); if (!vals.sh) vals.showShare = false; }
  if (vals.showNewCal) vals.nc = this.newCalVals();
  if (vals.showQuick) vals.q = this.quickVals();
  return vals;
}
