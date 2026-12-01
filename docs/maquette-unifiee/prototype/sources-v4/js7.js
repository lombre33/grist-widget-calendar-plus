// v4.1 : plus de fenêtre « Réglages de la vue ». Chaque réglage vit là où il agit :
// la table et les colonnes sur chaque agenda (colonne de gauche), les attributs sous leurs rubriques,
// l'affichage dans le menu des vues, les extensions et les autres apps dans GFS (« Apps et extensions »).
anchorLeft(ev, w, hh) {
  try {
    var t = ev && ev.currentTarget, root = t && t.closest ? t.closest('.root') : null; if (!root) return 'left:12px;top:50px';
    var R = root.getBoundingClientRect(), r = t.getBoundingClientRect();
    var top = Math.max(8, Math.min(r.bottom + 6 - R.top, R.height - (hh || 220) - 8));
    return 'left:' + Math.round(Math.max(8, Math.min(R.width - w - 8, r.left - R.left))) + 'px;top:' + Math.round(top) + 'px';
  } catch (e) { return 'left:12px;top:50px'; }
}
openPop(k, ev, arg) {
  this.stop(ev);
  var w = k === 'attr' ? 360 : (k === 'gear' ? 300 : 250), right = k === 'gear';
  this.setState({ pop: Object.assign({ k: k, pos: right ? this.anchorBelow(ev, w) : this.anchorLeft(ev, w, k === 'attr' ? 380 : 230) }, arg || {}), vmenu: false, quick: null, attrD: k === 'attr' ? null : this.state.attrD });
}
closePop() { this.setState({ pop: null, attrD: null }); }
// Ce que GFS apporte : seul, aucune extension ni autre app ; dans GFS, ce qui est actif dans « Apps et extensions ».
extFor(ctx) { var e = clone(this.ds().ext); if (ctx === 'seul') { Object.keys(e).forEach(function (k) { e[k] = false; }); } else { e.planning = ctx === 'gfsp'; } return e; }
extWhy(name) { return this.state.ctx === 'seul' ? name + ' : avec Grist Factory Suite seulement' : name + ' n’est pas active : GFS, fenêtre « Apps et extensions »'; }
ppWhy() { return this.extWhy('Publipostage+'); }
builtinAttrs(ds) {
  var A = [], items = ds.events, th = {}, og = {}, hasTh = ds.attrs.some(function (a) { return a.col === 'Thematiques'; });
  items.forEach(function (e) { (e.th || []).forEach(function (t) { th[t] = 1; }); if (e.org) og[e.org] = 1; (e.parts || []).forEach(function (p) { og[p] = 1; }); });
  if (ds.aud) A.push({ n: ds.aud.label, ty: 'choix multiple', tpl: 'tag', col: 'Public', key: 'aud', bi: true });
  if (ds.cats.length && !ds.cals.length) A.push({ n: 'Catégorie', ty: 'choix', tpl: 'tag', col: 'Categorie', key: 'cat', bi: true });
  if (Object.keys(th).length && !hasTh) A.push({ n: 'Thématiques', ty: 'choix multiple', tpl: 'tag', col: 'Thematiques', key: 'th', bi: true });
  if (Object.keys(og).length > 2 && !ds.cals.length) A.push({ n: 'Organisateur', ty: 'référence', tpl: 'person', col: 'Organisateur', key: 'org', bi: true });
  return A.concat(clone(ds.attrs).map(function (a) { return a.col === 'Thematiques' ? Object.assign(a, { key: 'th' }) : a; }));
}
isFilterAttr(a) { return a.tpl !== 'act' && (a.ty === 'choix' || a.ty === 'choix multiple' || a.ty === 'référence' || a.ty === 'oui/non'); }
attrValues(a) {
  var seen = {}, out = [];
  (a.vals || []).forEach(function (v) { if (!seen[v]) { seen[v] = 1; out.push(v); } });
  if (a.ty === 'oui/non') return ['Oui', 'Non'];
  this.allItems().forEach(function (e) { var v = e.at && e.at[a.n]; if (v === undefined || v === '') return; String(v).split(/\s*,\s*/).forEach(function (x) { if (x && !seen[x]) { seen[x] = 1; out.push(x); } }); });
  return out.sort(function (x, y) { return x.localeCompare(y, 'fr'); });
}
attrMatch(e, a, sel) {
  var v = e.at && e.at[a.n]; if (v === undefined || v === '') return false;
  if (a.ty === 'oui/non') { var yes = v === true || v === 'Oui'; return sel.indexOf(yes ? 'Oui' : 'Non') >= 0; }
  return String(v).split(/\s*,\s*/).some(function (x) { return sel.indexOf(x) >= 0; });
}
// Les rubriques des attributs, dans l'ordre des colonnes ; « Ajouter un attribut » à la fin.
attrSections(push, row, tog, items) {
  var S = this.state, ds = this.ds(), self = this, hidden = [];
  var th = {}, og = {}; items.forEach(function (e) { e.th.forEach(function (t) { th[t] = 1; }); og[e.org] = 1; e.parts.forEach(function (p) { og[p] = 1; }); });
  S.attrs.filter(function (a) { return self.isFilterAttr(a); }).forEach(function (a) {
    if (S.hidRub.indexOf(a.col) >= 0) { hidden.push(a); return; }
    var x = { hasMenu: true, menuTip: 'Rubrique « ' + a.n + ' » : colonne ' + a.col, menu: function (ev) { self.openPop('rub', ev, { col: a.col }); } }, rows;
    if (a.key === 'aud') rows = ds.aud.values.map(function (v) { return row({ name: v, on: S.aud.indexOf(v) >= 0 ? 'on' : '', pick: tog('aud', v) }); });
    else if (a.key === 'cat') rows = ds.cats.map(function (c) { return row({ name: c, on: S.cats.indexOf(c) >= 0 ? 'on' : '', col: 'color:' + kc(c)[1], pick: tog('cats', c) }); });
    else if (a.key === 'th') rows = Object.keys(th).sort().map(function (t) { return row({ name: t, on: S.fth.indexOf(t) >= 0 ? 'on' : '', pick: tog('fth', t) }); });
    else if (a.key === 'org') rows = Object.keys(og).sort().map(function (o) { var g = self.orgOf(o); return row({ name: g.name, on: S.forg.indexOf(o) >= 0 ? 'on' : '', col: 'color:' + g.color, pick: tog('forg', o) }); });
    else {
      var cur = S.fat[a.col] || [];
      rows = self.attrValues(a).map(function (v) { return row({ name: v, on: cur.indexOf(v) >= 0 ? 'on' : '', pick: function () { var f = Object.assign({}, S.fat), c = (f[a.col] || []).slice(), i = c.indexOf(v); if (i >= 0) c.splice(i, 1); else c.push(v); f[a.col] = c; self.setState({ fat: f }); } }); });
      if (!rows.length) rows = [row({ name: 'Aucune valeur pour l’instant', sub: 'Elles viennent de la colonne ' + a.col + ' : remplissez-la dans une fiche ou dans Grist', hasSub: true, cls: 'dis', tip: 'Rien à filtrer tant que la colonne est vide' })];
    }
    push(a.key || 'at_' + a.col, a.n, rows, x);
  });
  return hidden;
}
rubMenuVals() {
  var S = this.state, self = this, a = S.attrs.filter(function (x) { return x.col === S.pop.col; })[0], gest = this.isGest(); if (!a) return null;
  return { title: a.n, sub: 'Colonne ' + a.col + ' · ' + a.ty,
    items: [
      { l: 'Masquer cette rubrique', s: 'Pour vous seul·e : l’attribut reste dans les fiches', ic: 'i-x', cls: '', tip: '', pick: function () { self.setState({ hidRub: S.hidRub.concat([a.col]), pop: null, toast: 'Rubrique « ' + a.n + ' » masquée, dans votre navigateur seulement', tUndo: false, tRedo: false }); } },
      { l: 'Retirer l’attribut', s: 'La colonne ' + a.col + ' reste dans Grist ; Calendar+ ne s’en sert plus', ic: 'i-tag', cls: gest ? '' : 'dis', tip: gest ? '' : 'Réservé à la gestion (droit sur la structure)',
        pick: function () { if (!gest) { self.flash('Retirer un attribut : réservé à la gestion'); return; } var o = { attrs: S.attrs.filter(function (x) { return x.col !== a.col; }), pop: null }; self.clearFilterOf(a, o); self.write(o, 'Attribut « ' + a.n + ' » retiré de Calendar+ : la colonne ' + a.col + ' reste dans Grist', 'attr'); } }
    ] };
}
clearFilterOf(a, o) { var S = this.state; if (a.key === 'aud') o.aud = []; else if (a.key === 'cat') o.cats = []; else if (a.key === 'th') o.fth = []; else if (a.key === 'org') o.forg = []; else { var f = Object.assign({}, S.fat); delete f[a.col]; o.fat = f; } }
attrPopVals() {
  var S = this.state, ds = this.ds(), self = this, A = S.attrD, gest = this.isGest(), tpl = A ? TPLS.filter(function (t) { return t.id === A.tpl; })[0] : null;
  var tableOf = ds.tables.ev || ds.tables.ses || ds.tables.task || 'Evenements', table = tpl && tpl.id === 'act' ? ds.resp.table : tableOf;
  var colName = A ? (A.name || tpl.n).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '') : '';
  var withVals = tpl && (tpl.id === 'tag' || tpl.id === 'act');
  var create = function () {
    if (!gest) { self.flash('Créer une colonne : réservé à la gestion'); return; }
    if (!A.name.trim()) { self.flash('Donnez un nom à l’attribut'); return; }
    if (S.attrs.some(function (a) { return a.col === colName; })) { self.flash('La colonne ' + colName + ' est déjà un attribut : rien n’est créé'); return; }
    var vals = (A.vals || '').split(',').map(function (v) { return v.trim(); }).filter(Boolean);
    var at = { n: A.name.trim(), ty: tpl.ty.toLowerCase().replace(' (table de réponses)', '').replace(' (lien)', '').replace(' (annuaire)', '').replace('booléen', 'oui/non'), tpl: A.tpl, col: colName, vals: vals };
    var secs = Object.assign({}, S.secs); secs['at_' + colName] = true;
    var rub = self.isFilterAttr(at) ? ' et une rubrique à gauche' : '';
    self.write({ attrs: S.attrs.concat([at]), pop: null, attrD: null, secs: secs, side: true }, 'Colonne « ' + colName + ' » créée dans la table ' + table + ' : l’attribut apparaît dans les fiches' + rub, 'attr');
  };
  return {
    tpls: TPLS.map(function (t) { return { n: t.n, ic: t.ic, tip: t.d, cls: A && A.tpl === t.id ? 'on' : '', pick: function () { var NM = { tag: 'Niveau', act: 'Inscription', ind: 'Participant·es attendu·es', link: 'Lien d’inscription', date: 'Date limite', bool: 'Accessible', text: 'Consignes', person: 'Référent·e' }; self.setState({ attrD: { tpl: t.id, name: NM[t.id] || t.n, vals: t.id === 'tag' ? 'Débutant, Confirmé, Expert' : (t.id === 'act' ? 'Inscrit·e, Liste d’attente' : '') } }); } }; }),
    hasDraft: !!A, noDraft: !A, d: tpl ? tpl.d : '', name: A ? A.name : '', onName: function (ev) { self.setState({ attrD: Object.assign({}, S.attrD, { name: ev.target.value }) }); },
    withVals: !!withVals, vals: A ? A.vals || '' : '', onVals: function (ev) { self.setState({ attrD: Object.assign({}, S.attrD, { vals: ev.target.value }) }); },
    onKey: function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); create(); } },
    sum: tpl ? 'Calendar+ va créer la colonne ' + colName + ' (' + tpl.ty + ') dans la table ' + table + ', et rien d’autre. Vous pourrez annuler.' : 'Un attribut est une vraie colonne de Grist, créée seulement quand vous cliquez.',
    createCls: gest ? 'prim' : 'prim dis', createTip: gest ? 'Crée la colonne, sur votre geste' : 'Créer une colonne : réservé à la gestion (droit sur la structure)', create: create };
}
agMenuVals() {
  var S = this.state, ds = this.ds(), self = this, k = S.pop.src, on = !!S.src[k], gest = this.isGest();
  return { title: ds.srcNames[k], sub: 'table ' + ds.tables[k],
    items: [
      { l: 'Colonnes reliées…', s: 'Quelle colonne donne le titre, le début, la fin…', ic: 'i-table', cls: '', tip: '', pick: function () { self.openLink(k); } },
      { l: on ? 'Masquer dans la vue' : 'Afficher dans la vue', s: 'Comme la case à cocher', ic: on ? 'i-x' : 'i-check', cls: '', tip: '', pick: function () { self.setState({ pop: null }); self.srcVals().filter(function (s) { return s.k === k; })[0].pick(); } },
      { l: 'Ne plus relier cette table', s: 'La table reste dans Grist ; Calendar+ ne la lit plus', ic: 'i-link', cls: gest ? '' : 'dis', tip: gest ? '' : 'Réservé à la gestion',
        pick: function () { if (!gest) { self.flash('Délier une table : réservé à la gestion'); return; } var src = Object.assign({}, S.src); src[k] = null; var o = { src: src, pop: null }; if (k === 'abs' && S.view === 'equipe') o.view = 'semaine'; if (k === 'slots' && S.view === 'creneaux') o.view = 'semaine'; self.write(o, 'Table ' + ds.tables[k] + ' déliée : elle reste dans Grist, Calendar+ ne la lit plus'); } }
    ] };
}
gearVals() {
  var S = this.state, self = this, gest = this.isGest(), seul = S.ctx === 'seul', firstK = ['ev', 'ses', 'task', 'abs', 'slots'].filter(function (k) { return S.src[k] !== null && S.src[k] !== undefined; })[0] || 'ev';
  return { items: [
    { l: 'Tables et colonnes…', s: 'Les tables que lit ce calendrier', ic: 'i-table', cls: '', tip: '', pick: function () { self.openLink(firstK); } },
    { l: 'Ajouter un attribut…', s: 'Une colonne de Grist, créée sur votre geste', ic: 'i-tag', cls: gest ? '' : 'dis', tip: gest ? '' : 'Réservé à la gestion (droit sur la structure)', pick: function (ev) { if (!gest) { self.flash('Créer une colonne : réservé à la gestion'); return; } self.setState({ pop: Object.assign({}, S.pop, { k: 'attr', pos: 'right:12px;top:52px' }), attrD: null }); } },
    { l: 'Raccourcis clavier', s: 'T, ← →, J S M A L, C, Ctrl+Z', ic: 'i-q', cls: '', tip: '', pick: function () { self.setState({ pop: null, toast: 'T aujourd’hui · ← → période · J S M A L les vues · C créer · Échap fermer · Ctrl+Z annuler · Ctrl+Maj+Z rétablir', tUndo: false, tRedo: false }); } }
  ], infos: [
    { l: 'Langue et thème', s: seul ? 'Ceux de votre navigateur (français et anglais)' : 'Ceux de GFS : rien à régler ici', ic: 'i-info' },
    { l: 'Apps et extensions', s: seul ? 'Avec Grist Factory Suite : Planning+, Publipostage+, Form+…' : 'Dans GFS, fenêtre « Apps et extensions » (Planning+ ' + (S.ext.planning ? 'active' : 'inactive') + ')', ic: 'i-puzzle' }
  ], tip: seul ? 'Calendar+ seul, hors de GFS' : 'Calendar+ dans GFS' };
}
// La fenêtre « Table et colonnes » : celle de l'app réelle (app/columns-window.js), ouverte depuis l'agenda concerné.
colsOf(k) {
  var ds = this.ds();
  return {
    ev: [['Titre', 'les cartes', 1], ['Début', 'toutes les vues', 1], ['Fin', 'la durée'], ['Catégorie', 'les couleurs et une rubrique'], ['Lieu', 'la ligne secondaire'], ['Public', 'la rubrique « Pour qui ? »'], ['Organisateur', 'les logos'], ['Statut', 'la modération'], ['Macro-événement', 'l’identité et le filtre global'], ['Affiche', 'les visuels']],
    abs: [['Personne', 'la vue Équipe', 1], ['Début', 'les blocs', 1], ['Fin', 'les blocs'], ['Type', 'les couleurs'], ['Statut', 'le circuit N+1 puis RH'], ['Demi-journée', 'les demi-journées']],
    ses: [['Instance', 'la Liste en deux colonnes', 1], ['Date', 'toutes les vues', 1], ['Ordre du jour', 'la fiche de séance'], ['Documents', 'les pièces jointes'], ['Décisions', 'la fiche']],
    task: [['Tâche', 'les échéances', 1], ['Échéance', 'le calendrier', 1], ['Fait', 'la case à cocher']],
    slots: [['Mission', 'les lignes des Créneaux', 1], ['Début', 'les blocs', 1], ['Fin', 'les blocs'], ['Besoin min.', 'la tension'], ['Besoin max.', 'la tension'], ['Affectations', 'Choisir une personne']]
  }[k] || [];
}
openLink(k) { var m = {}; this.colsOf(k).forEach(function (c) { m[c[0]] = c[0]; }); this.setState({ pop: null, modal: 'link', linkD: { k: k, m: m } }); }
linkVals() {
  var S = this.state, ds = this.ds(), self = this, D = S.linkD, k = D.k, linked = S.src[k] !== null && S.src[k] !== undefined, gest = this.isGest();
  var cols = this.colsOf(k), names = cols.map(function (c) { return c[0]; }).concat(['Commentaire', 'Créé le']);
  var missing = cols.filter(function (c) { return c[2] && !D.m[c[0]]; }).map(function (c) { return c[0]; });
  var kinds = ['ev', 'abs', 'ses', 'task', 'slots'].map(function (x) { var l = S.src[x] !== null && S.src[x] !== undefined; return { label: ds.srcNames[x], cls: (x === k ? 'on ' : '') + (l ? '' : 'off'), tip: l ? 'table ' + ds.tables[x] : 'Aucune table de ce genre dans ce document', pick: function () { self.openLink(x); } }; });
  var why = !gest ? 'Relier des colonnes : réservé à la gestion' : (!linked ? 'Aucune table de ce genre dans ce document : Calendar+ n’en crée jamais' : (missing.length ? 'Obligatoire : ' + missing.join(', ') : ''));
  return { kinds: kinds, linked: linked, unlinked: !linked, table: linked ? ds.tables[k] : '', tableLine: linked ? 'table ' + ds.tables[k] : 'aucune table de ce genre',
    rows: cols.map(function (c) { var v = D.m[c[0]] || ''; return { role: c[0], req: c[2] ? 'req' : '', reqMark: c[2] ? ' *' : '', lights: c[1], v: v, cls: linked ? '' : 'dis', opts: [{ v: '', l: '— aucune —' }].concat(names.map(function (n) { return { v: n, l: n }; })),
      onPick: function (ev) { var m = Object.assign({}, self.state.linkD.m); m[c[0]] = ev.target.value; self.setState({ linkD: { k: k, m: m } }); } }; }),
    saveCls: why ? 'prim dis' : 'prim', saveTip: why || 'Enregistre la correspondance dans la vue (cal_mapping)',
    save: function () { if (why) { self.flash(why); return; } self.write({ modal: '', linkD: null }, 'Colonnes de la table ' + ds.tables[k] + ' enregistrées dans la vue (cal_mapping)'); },
    foot: 'Calendar+ lit ces colonnes : il n’en crée ni n’en modifie aucune. * obligatoire.' };
}
}
