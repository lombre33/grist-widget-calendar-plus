const fs=require('fs');
const H=__dirname;
let src=['data.js','js1.js','js2.js','js3.js','js4.js','js5.js','js6.js','js7.js'].map(f=>fs.readFileSync(H+'/'+f,'utf8')).join('');
src='class DCLogic{ constructor(){} setState(o){ Object.assign(this.state,o); } }\n'+src+'\nmodule.exports=Component;';
fs.writeFileSync(H+'/cm.js',src);
const C=require(H+'/cm.js');
const views=['jour','semaine','mois','annee','liste','equipe','creneaux','programme','bilan'];
let errs=0, n=0;
const ev={currentTarget:null,clientX:100,clientY:100,stopPropagation(){},preventDefault(){}};
function R(c,tag){ n++; try{ return c.renderVals(); }catch(e){ errs++; if(errs<15) console.log('ERR',tag,e.stack.split('\n').slice(0,3).join(' | ')); } }
for(let i=0;i<5;i++){ for(const size of ['page','nar']) for(const role of ['visit','part','contrib','gest']){
  const c=new C({}); c.state=c.fresh(i,size); c.state.role=role;
  for(const v of views){ c.state.view=v; c.state.src.abs = c.state.src.abs===null?null:true; c.state.ext.planning=true; if(c.state.src.slots!==null) c.state.src.slots=true;
    for(const mode of ['heures','cartes']){ c.state.wkMode=mode;
    for(const modal of ['', 'fiche','export','link','add','share','newcal']){
      c.state.modal=modal; c.state.vmenu = modal==='';
      if(modal==='fiche'){ for(const fv of ['volet','bulle','carte','pleine']){ for(const it of c.allItems().slice(0,6)){ c.state.ficheV=fv; c.state.sel=it.id; R(c,[i,size,role,v,mode,modal,fv,it.id].join(' ')); } } continue; }
      if(modal==='add'){ c.state.addD={kind:c.addKind(),t:'x',d:c.state.focus,d2:c.state.focus,h:'10:00',cat:'CA',aud:[],lieu:'',desc:'',poster:false}; }
      if(modal==='share'){ if(!c.state.cals.length) continue; c.state.shareFor='moi'; }
      if(modal==='newcal'){ c.state.newCal={name:'',link:0,color:0}; }
      if(modal==='link'){ for(const k of ['ev','abs','ses','task','slots']){ c.openLink(k); R(c,[i,size,role,v,modal,k].join(' ')); } c.state.modal=''; c.state.linkD=null;
        for(const pk of ['gear','ag','rub','attr']){ const arg = pk==='ag'?{src:'ev'}:(pk==='rub'?{col:(c.state.attrs.find(a=>c.isFilterAttr(a))||{col:'x'}).col}:{}); c.openPop(pk,ev,arg); if(pk==='attr') c.state.attrD={tpl:'tag',name:'Niveau',vals:'A, B'}; R(c,[i,size,role,v,'pop',pk].join(' ')); }
        c.state.pop=null; c.state.attrD=null; continue; }
      if(modal==='export'){ for(const t of ['month','week','int','site','ics']){ c.state.xTab=t; R(c,[i,size,role,v,modal,t].join(' ')); } continue; }
      R(c,[i,size,role,v,mode,modal].join(' '));
    }}
    // quick-create on each kind
    c.state.modal=''; c.state.vmenu=false;
    for(const k of ['ev','task','abs','ses']){ c.state.quick=null; c.openQuick({d:c.state.focus,h:'10:00',kind:k},ev); if(c.state.quick){ R(c,[i,size,role,v,'quick',k].join(' ')); } }
    c.state.quick=null; c.state.toast='';
  }
  const ds=c.ds(); c.state.view='semaine';
  if(c.state.abs.length){ c.state.modal='abs'; c.state.sel=c.state.abs[0].id; R(c,'abs'); }
  if(ds.slots.length){ for(const m of ['slot','person','sheet']){ c.state.modal=m; c.state.selSlot=ds.slots[0].id; c.state.sheetVol=ds.vols[0]; R(c,m); } }
}}
console.log('renders',n,'errors',errs);
// scénario : création rapide, tâches, partage, glisser, annuler
const c=new C({}); c.state=c.fresh(0,'page');
let v=c.renderVals();
console.log('AG', v.period, v.gr.days.map(d=>d.num+':'+d.evs.length+'/'+d.ad.length).join(' '), 'side secs', v.sd.secs.map(s=>s.title+'('+s.rows.length+')').join(', '));
c.openQuick({d:'2026-11-25',h:'15:00'},ev); c.state.quick.t='Test rapide'; c.saveQuick(); v=c.renderVals();
console.log('quick ->', c.state.toast, '| done', JSON.stringify(c.state.done));
c.toggleTask(c.allItems().find(e=>e.id==='k2'),ev); console.log('task ->', c.state.toast);
c.state.shareFor='moi'; c.state.modal='share'; v=c.renderVals(); v.sh.avail[1].add(); v=c.renderVals(); console.log('share ->', c.state.toast, v.sh.rows.length);
v.sh.rows[0].lv[2].pick(); console.log('lvl ->', c.state.toast);
c.state.modal=''; c.moveTo('a3','2026-11-26','09:00'); console.log('move ->', c.state.toast, c.state.events.find(e=>e.id==='a3').h2);
c.doUndo(); console.log('undo ->', c.state.toast, c.state.events.find(e=>e.id==='a3').d);
c.moveTo('b1','2026-11-26','09:00'); console.log('ro ->', c.state.toast);
c.state.modal='newcal'; c.openNewCal(); v=c.renderVals(); v.nc.create(); console.log('newcal ->', c.state.toast, c.state.cals.length);
c.addColleague(); console.log('coll ->', c.state.toast);
// PUI
const p=new C({}); p.state=p.fresh(1,'page'); v=p.renderVals(); console.log('PUI', v.period, v.vCards, v.showBand, v.band.title, v.wk && v.wk.days.map(d=>d.num+':'+d.cards.length).join(' '));
p.state.wkMode='heures'; v=p.renderVals(); console.log('PUI grid', v.gr.days.map(d=>d.evs.length).join(' '));

// v4.1 : attributs et rubriques
const q=new C({}); q.state=q.fresh(1,'page'); q.state.role='gest'; v=q.renderVals();
console.log('PUI rubriques', v.sd.secs.map(s=>s.title+(s.hasMenu?'*':'')).join(', '));
q.openPop('attr',ev); q.state.attrD={tpl:'tag',name:'Niveau',vals:'Débutant, Expert'}; v=q.renderVals(); v.ap.create(); v=q.renderVals();
console.log('attr ->', q.state.toast, '|', v.sd.secs.map(s=>s.title+'('+s.rows.length+')').join(', '));
const nv=v.sd.secs.find(s=>s.title==='Niveau'); nv.rows[0].pick(); v=q.renderVals(); console.log('filtre Niveau ->', q.filtered().length, v.sd.clearLabel);
q.openPop('rub',ev,{col:'Niveau'}); v=q.renderVals(); v.rb.items[1].pick(); v=q.renderVals(); console.log('retrait ->', q.state.toast, '|', v.sd.secs.map(s=>s.title).join(', '), q.filtered().length);
q.doUndo(); v=q.renderVals(); console.log('undo ->', v.sd.secs.map(s=>s.title).join(', '));
q.openPop('rub',ev,{col:'Public'}); v=q.renderVals(); v.rb.items[0].pick(); v=q.renderVals(); console.log('masquer ->', v.sd.hasHidden, v.sd.hiddenLabel);
q.openLink('ev'); v=q.renderVals(); v.lk.rows[0].onPick({target:{value:''}}); v=q.renderVals(); console.log('link oblig ->', v.lk.saveCls, v.lk.saveTip);
v.lk.rows[0].onPick({target:{value:'Titre'}}); v=q.renderVals(); v.lk.save(); console.log('link save ->', q.state.toast);
q.state.ctx='seul'; q.state.ext=q.extFor('seul'); console.log('seul ->', q.viewWhy('creneaux'), '|', q.ppWhy());
q.state.view='semaine'; q.state.wkMode='heures'; q.state.vmenu=true; v=q.renderVals(); console.log('vmenu hours', v.vm.hasHours, v.vm.h1, v.vm.h2); v.vm.h1m(ev); console.log('h1 ->', q.state.disp.h1);
