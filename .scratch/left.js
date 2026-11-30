/* ---------- v4 : signaux classés par gravité (« À regarder d'abord ») ---------- */
const modOf=n=>{ let x=n; while(x && x.kind!=='module' && x.parent) x=x.parent; return x; };
function couplings(){
  const pairs=new Map();
  EDGES.forEach(e=>{ if(e.kind==='moved') return; const a=modOf(e.a), b=modOf(e.b); if(a===b) return; const k=a.id+'>'+b.id; if(!pairs.has(k)) pairs.set(k,{a,b,base:0,add:0,del:0}); const p=pairs.get(k); if(e.st==='add') p.add++; else if(e.st==='del') p.del++; else p.base++; });
  const ps=[...pairs.values()];
  return {
    added:ps.filter(p=>p.base===0&&p.add>0&&!(EDGES.some(e=>e.viol&&modOf(e.a)===p.a&&modOf(e.b)===p.b))),
    removed:ps.filter(p=>p.base===0&&p.del>0&&p.add===0),
  };
}
// appelants directs hors du diff d'une signature cassante
function atRisk(){
  const hors=new Map();
  ALL.filter(n=>n.sig&&n.sig.breaking).forEach(n=>impactOf(n).forEach((d,x)=>{ if(d===1&&!CHANGED.has(x.st)) hors.set(x,n); }));
  return [...hors].sort((a,b)=>(a[0].t===false?0:1)-(b[0].t===false?0:1));
}
function signals(){
  const out=[];
  ALL.filter(n=>n.sig&&n.sig.breaking).forEach(n=>{ const imp=impactOf(n), unt=[...imp.keys()].filter(x=>x.t===false).length;
    out.push({c:'brk',g:'!',t:n.label,why:`signature cassante · ${imp.size} appelants, ${unt} sans test`,n}); });
  EDGES.filter(e=>e.viol&&e.violNew).forEach(e=>out.push({c:'viol',g:'⊘',t:e.a.label,why:`règle ${e.viol.id} introduite (→ ${e.b.label})`,n:e.a}));
  const {added,removed}=couplings();
  added.forEach(p=>out.push({c:'add',g:'+',t:`${p.a.path} → ${p.b.path}`,why:`nouveau couplage · ${p.add} lien${p.add>1?'s':''}`,n:p.a}));
  atRisk().forEach(([x,src])=>out.push({c:'imp',g:'↯',t:x.label,why:`hors du diff, appelle ${src.label} · ${x.t===false?'sans test':'testé'}`,n:x}));
  EDGES.filter(e=>e.viol&&!e.violNew).forEach(e=>out.push({c:'viol',g:'⊘',t:e.a.label,why:`${e.viol.id}, déjà existante`,n:e.a,quiet:true}));
  removed.forEach(p=>out.push({c:'info',g:'−',t:`${p.a.path} → ${p.b.path}`,why:'couplage retiré',n:p.a,quiet:true}));
  return out;
}
let SIGS=[], MORE_SIG=false, STEP=false;
let DISP_OPEN=(()=>{ try{ return localStorage.getItem('relief.disp')==='1'; }catch(e){ return false; } })();

/* ---------- v3 (U23) : comparaison base → head ---------- */
const RANGE={base:'main',head:'feat/promo-codes',mode:'mb',menu:null};
const MB='4e1a9c2', HEADSHA='a7c03f1';
const isWT=()=>RANGE.head==='Working tree';
const RANGE_OPTS={
  head:[['feat/promo-codes','PR #142 · 5 commits'],['Working tree','non commité, index compris']],
  base:[['main','branche par défaut'],['v1.2','tag']],
};
function cmpHTML(){
  const wt=isWT();
  const arrowTitle=wt?'':RANGE.mode==='mb'?"Depuis l'ancêtre commun (...) : ce que head ajoute, comme une PR. Clic : diff direct.":"Diff direct (..) : head comparé à base tel quel. Clic : depuis l'ancêtre commun.";
  const tip=`Changements (head) : ${wt?'Working tree, non commité, index compris':RANGE.head}\nRéférence (base) : ${RANGE.base}\nComparée à : ${wt?HEADSHA:RANGE.mode==='mb'?MB+" (depuis l'ancêtre commun)":RANGE.base}${wt?'':'\nMode : '+(RANGE.mode==='mb'?'base...head':'base..head')}`;
  const menu=RANGE.menu?`<div class="rmenu" style="${RANGE.menu==='base'?'left:0':'right:0'}">${RANGE_OPTS[RANGE.menu].map(([v,s])=>`<button data-pick="${esc(v)}" class="${RANGE[RANGE.menu]===v?'on':''}"><span class="mono">${esc(v)}</span><small>${esc(s)}</small></button>`).join('')}</div>`:'';
  return `<div class="cmp" title="${esc(tip)}">
    <button class="rside base" data-rng="base"><span class="k">Référence · base</span><span class="v">${esc(RANGE.base)}</span></button>
    <button class="arrow" data-rng="mode" ${wt?'disabled':''} title="${esc(arrowTitle)}">${wt?'→':RANGE.mode==='mb'?'···→':'→'}</button>
    <button class="rside head" data-rng="head"><span class="k">Changements · head</span><span class="v">${esc(RANGE.head)}</span></button>
    <button class="swap" data-rng="swap" ${wt?'disabled':''} title="${wt?'Indisponible : le working tree est toujours du côté des changements':'Inverser référence et changements'}">⇄</button>${menu}</div>`;
}
function readlineHTML(){
  if(isWT()) return `La carte montre ce que vos modifications non commitées changent par rapport à <b>HEAD</b> (<b>${HEADSHA}</b>).`;
  return `La carte montre ce que <b>${esc(RANGE.head)}</b> change par rapport à <b>${esc(RANGE.base)}</b>, ${RANGE.mode==='mb'?`depuis leur ancêtre commun <b>${MB}</b>`:'tel quel (diff direct)'}.`;
}
let rlT;
function showReadline(ms=5000){ if(MODE!=='pr') return; const r=$('#readline'); r.innerHTML=readlineHTML(); r.classList.remove('off'); clearTimeout(rlT); rlT=setTimeout(hideReadline,ms); }
function hideReadline(){ clearTimeout(rlT); $('#readline').classList.add('off'); }
function rangeChanged(){
  showReadline();
  if(!(RANGE.base==='main'&&RANGE.head==='feat/promo-codes')) toast('Maquette : seul le diff de main...feat/promo-codes (#142) est simulé, la carte ne change pas');
}

/* ---------- v4 : ordre de lecture et barre d'action ---------- */
function readItems(){
  if(READ_MODE==='symbol') return READING_SYM.map(n=>({n}));
  if(READ_MODE==='commit') return COMMITS.flatMap(c=>c.files.map(f=>BY[f]).filter(f=>chSyms(f).length).map(f=>({n:f,c})));
  return READING.map(r=>({n:BY[r.f]}));
}
function curItem(items){
  const s=SEL&&SEL.type==='node'?SEL.node:null; if(!s) return null;
  return items.find(it=>it.n===s) || items.find(it=>it.n.kind==='file'&&(fileOf(s)===it.n)) || (s.kind==='file'?items.find(it=>fileOf(it.n)===s):null) || null;
}
function rowPills(n){
  const xs=n.kind==='symbol'?[n]:(n.children||[]), p=[];
  if(xs.some(x=>x.sig&&x.sig.breaking)) p.push('<span class="pill brk">cassante</span>');
  else if(xs.some(x=>x.sig)) p.push('<span class="pill mod">signature</span>');
  if(EDGES.some(e=>e.violNew&&(n.kind==='symbol'?e.a===n:fileOf(e.a)===n))) p.push('<span class="pill viol">violation</span>');
  if(n.st==='mov') p.push('<span class="pill mov">déplacé</span>');
  return p.join('');
}
function readingHTML(){
  const items=readItems(), cur=curItem(items);
  const seg=`<div class="rohead"><span class="mini-seg">${[['file','Fichier'],['symbol','Symbole'],['commit','Commit']].map(([k,l])=>`<button data-rm="${k}" class="${READ_MODE===k?'on':''}">${l}</button>`).join('')}</span></div>`;
  const row=it=>{ const n=it.n, f=n.kind==='file'?n:fileOf(n), sn=isSeen(n), sys=sysOf(f);
    const name=n.kind==='symbol'?n.label:f.label;
    const ctx=n.kind==='symbol'?f.label:(f.parent.path.slice(sys.label.length+1)||sys.label);
    const lines=n.st==='mov'?'→':`<span class="plus">+${n.add||0}</span> <span class="minus">−${n.del||0}</span>`;
    return `<li data-f="${esc(n.id)}" class="${sn?'seen':''} ${cur===it?'cur':''}" title="${esc(f.path)}"><span class="ck">✓</span><i class="dot ${n.st}"></i><span class="nm"><b>${esc(name)}</b><small>${esc(ctx)}</small></span><span class="rt">${rowPills(n)}<span class="lines">${lines}</span></span></li>`; };
  let list='';
  if(READ_MODE==='commit'){
    list=COMMITS.map((c,ci)=>{ const its=items.filter(it=>it.c===c), sn=its.filter(it=>isSeen(it.n)).length, extra=c.files.length-its.length;
      return `<li class="cgrp ${CF===c?'on':''}" data-commit="${ci}"><span class="sha">${c.sha}</span><span class="t"><b>${esc(c.msg)}</b><small>${ci+1}/${COMMITS.length} · ${sn}/${its.length} vus${extra?` · ${extra} sans changement structurel`:''}${CF===c?' · carte filtrée':''}</small></span></li>`+its.map(row).join(''); }).join('');
  } else {
    let last=null;
    items.forEach(it=>{ const s=sysOf(it.n).label; if(READ_MODE==='file'&&s!==last){ list+=`<li class="grp">${esc(s)}</li>`; last=s; } list+=row(it); });
  }
  return `<div class="sec"><h3>Ordre de lecture <span class="r"><label class="stepchk" title="Seuls l'élément en cours et ses voisins directs restent vifs"><input type="checkbox" data-step ${STEP?'checked':''} style="margin:0"> Pas à pas</label></span></h3>
    ${seg}${CF?'<div style="font-size:11px;margin:-2px 0 6px"><a href="#" data-cf-clear style="color:var(--acc)">voir tous les commits</a></div>':''}
    <ol class="ro ${READ_MODE}">${list}</ol></div>`;
}
function stickyHTML(){
  const items=readItems(), cur=curItem(items)||items.find(it=>!isSeen(it.n)), i=cur?items.indexOf(cur):-1;
  return `<div class="sticky"><span class="curf" title="${cur?esc(cur.n.path):''}">${cur?`${i+1}. ${esc(cur.n.label)}`:'Tout est vu'}</span>
    <button class="btn ghost sm" data-go="skip" title="Avance sans marquer comme vu">Passer</button>
    <button class="btn pri acc sm" data-go="next">✓ Vu, suivant <kbd>n</kbd></button></div>`;
}
function seenAndNext(){
  const items=readItems(), cur=curItem(items);
  if(cur&&!isSeen(cur.n)){ setSeen(cur.n,true); if(READING.every(r=>isSeen(BY[r.f]))) toast('🎉 Tout le diff de la PR a été vu'); }
  nextFile(1);
}

/* ---------- v6 (N11) : en-tête des panneaux, détacher / rattacher ---------- */
function detHead(which){
  return DET[which]
    ? `<span class="sync"><i></i>synchronisé</span><button class="btn ghost sm" data-det="attach" title="Rattacher le panneau à la fenêtre principale">↙ Rattacher</button>`
    : `<button class="detbtn" data-det="detach" title="Ouvrir dans une fenêtre (${which==='side'?'j':'d'})">⧉</button>`;
}
function railHTML(which){
  return `<div class="rail" data-rail="${which}" title="Mettre la fenêtre détachée au premier plan"><button data-attach="${which}" title="Rattacher">↙</button><span class="vt">${DET_TITLE[which]} · dans une autre fenêtre</span></div>`;
}
const sideEl=()=>DET.side?DET.side.document.getElementById('side'):$('#side');
const rightEl=()=>DET.right?DET.right.document.getElementById('right'):$('#right');

function displayHTML(){
  return `<div class="sec"><button class="fold" data-fold aria-expanded="${DISP_OPEN}"><span class="chev">›</span>Affichage<span class="r">disposition, calques</span></button>
    ${DISP_OPEN?`<div class="foldbody">${layoutHTML()}${layersHTML()}</div>`:''}</div>`;
}
function renderSide(){
  if(DET.side) $('#side').innerHTML=railHTML('side');
  const el=sideEl(); if(!el) return;
  const modeSeg=`<div class="sec"><div class="seg"><button data-mode="pr" class="${MODE==='pr'?'on':''}">Relire la PR</button><button data-mode="explore" class="${MODE==='explore'?'on':''}">Explorer le repo</button></div></div>`;
  const head=`<div class="phd">${MODE==='pr'?'Mon parcours':'Exploration'}<span class="sp"></span>${detHead('side')}</div>`;
  let body;
  if(MODE==='pr'){
    const st=prStats(), items=readItems(), seenN=items.filter(it=>isSeen(it.n)).length;
    SIGS=signals();
    const top=SIGS.filter(s=>!s.quiet).slice(0,4), rest=SIGS.filter(s=>!top.includes(s));
    const shown=MORE_SIG?top.concat(rest):top;
    const LBL={add:['ajouté','ajoutés'],mod:['modifié','modifiés'],del:['supprimé','supprimés'],mov:['déplacé','déplacés']};
    const sel=SEL&&SEL.type==='node'?SEL.node:null;
    body=modeSeg+`
    <div class="sec">
      ${cmpHTML()}
      <div class="prmeta"><span><b>${st.files}</b> fichiers</span><span class="plus">+${st.add}</span><span class="minus">−${st.del}</span><span class="r">${COMMITS.length} commits</span></div>
      <div class="stack" title="Statut des symboles changés">${st.by.filter(b=>b[1]).map(([s,c])=>`<i style="flex:${c};background:var(--${s})"></i>`).join('')}</div>
      <div class="stackleg">${st.by.filter(b=>b[1]).map(([s,c])=>`<span><i class="dot ${s}"></i>${c} ${LBL[s][c>1?1:0]}</span>`).join('')}</div>
      <div class="progrow"><div class="prog"><i style="width:${items.length?seenN/items.length*100:0}%"></i></div><span class="t"><b>${seenN}</b> / ${items.length} vus</span></div>
    </div>
    <div class="sec"><h3>À regarder d'abord <span class="pill n">${top.length}</span>${rest.length?`<span class="r"><button class="more" data-more>${MORE_SIG?'Réduire':`+ ${rest.length} autres`}</button></span>`:''}</h3>
      <ul class="att">${shown.map(s=>`<li data-sig="${SIGS.indexOf(s)}" class="${s.quiet?'quiet':''} ${sel&&s.n===sel?'on':''}" title="${esc(s.t)}"><span class="gi ${s.c}">${s.g}</span><span class="tt">${esc(s.t)}</span><span class="why">${esc(s.why)}</span></li>`).join('')}</ul>
    </div>
    ${readingHTML()}
    ${displayHTML()}`;
  } else {
    const entries=ALL.filter(n=>n.sub==='route'||n.sub==='job'||(n.sub==='component'&&n.parent.parent.label==='pages'));
    const hot=ALL.filter(n=>n.kind==='symbol'&&!hiddenInMode(n)).sort((a,b)=>b.risk-a.risk).slice(0,6);
    body=modeSeg+`
    <div class="sec"><div class="prtitle">acme-shop <span class="faint mono" style="font-weight:400;font-size:12px">@ feat/promo-codes</span></div>
      <div class="stats"><span>4 packages</span><span>${ALL.filter(n=>n.kind==='file'&&!hiddenInMode(n)).length} fichiers</span><span>${ALL.filter(n=>n.kind==='symbol'&&!hiddenInMode(n)).length} symboles</span></div></div>
    <div class="sec"><h3>Points d'entrée</h3>
      <ul class="lst">${entries.map(n=>`<li data-id="${esc(n.id)}"><span class="ic ${n.sub}">${ICON[n.sub]}</span><span class="nm">${esc(n.meta||n.label)}<small>${esc(sysOf(n).label)}</small></span></li>`).join('')}</ul>
      <div class="faint" style="font-size:11px;margin-top:6px">Clic : trace le flux depuis ce point d'entrée.</div></div>
    <div class="sec"><h3>Hotspots <span class="r faint">complexité × churn × tests</span></h3>
      <ul class="lst">${hot.map(n=>`<li data-id="${esc(n.id)}"><span class="nm">${esc(n.label)}<small>${esc(fileOf(n).label)}</small></span><span class="bar" style="width:50px;height:5px;border-radius:3px;background:var(--panel-2);overflow:hidden;flex:none"><i style="display:block;height:100%;width:${Math.round(n.risk*100)}%;background:var(--risk)"></i></span></li>`).join('')}</ul></div>
    ${rulesHTML()}${displayHTML()}`;
  }
  el.innerHTML=head+`<div class="pscroll">${body}</div>`+(MODE==='pr'?stickyHTML():'');
}
function rulesHTML(){
  return `<div class="sec"><h3>Règles d'architecture <span class="r faint mono">relief.config.yaml</span></h3>
  ${RULES.map(r=>{ const v=EDGES.filter(e=>e.viol===r), nw=v.filter(e=>e.violNew).length, old=v.length-nw;
    return `<div class="rule" data-rule="${r.id}"><div><b class="mono" style="font-size:12px">${esc(r.id)}</b>${MODE==='pr'&&nw?`<span class="bdg viol">${nw} introduite${nw>1?'s':''}</span>`:''}${old||(MODE!=='pr'&&nw)?`<span class="bdg fmt">${MODE==='pr'?old:v.length} existante${(MODE==='pr'?old:v.length)>1?'s':''}</span>`:''}${!v.length?'<span class="bdg test">respectée</span>':''}</div>
      <div class="mono faint" style="font-size:11px">${esc(r.from)} ↛ ${esc(r.deny)}</div></div>`; }).join('')}
  <details><summary class="faint" style="cursor:pointer;font-size:11.5px;margin-top:8px">Voir le fichier</summary><pre class="yaml">${esc(CONFIG_YAML)}</pre></details></div>`;
}
function layoutHTML(){
  const manual=Object.keys(ORDER).length>0;
  return `<div class="sub-t">Disposition <span style="text-transform:none;letter-spacing:0;font-weight:500"> · <span id="xcount">${CROSS}</span> croisements à l'écran</span></div>
    <div class="seg"><button data-layout="opt" class="${LAYOUT==='opt'?'on':''}">Moins de croisements</button><button data-layout="grid" class="${LAYOUT==='grid'?'on':''}">Grille brute</button></div>
    <div class="faint" style="font-size:11px;margin-top:6px">Croisements, tous niveaux confondus : <b style="color:var(--text)">${SCORE.opt}</b> optimisé, contre ${SCORE.grid} en ordre alphabétique.</div>
    <div style="display:flex;align-items:center;gap:8px;margin-top:10px;font-size:12px">${manual?'<span style="color:var(--acc)">✋ Disposition personnelle</span>':'<span class="faint">Glissez l\'en-tête d\'une boîte pour la ranger.</span>'}<span style="flex:1"></span><button class="btn sm" data-reset ${manual?'':'disabled style="opacity:.5;cursor:default"'}>Réinitialiser la disposition</button></div>`;
}
function setLayout(m){
  if(m===LAYOUT) return; LAYOUT=m; try{ localStorage.setItem('relief.layout',m); }catch(e){}
  const old=new Map(ALL.map(n=>[n,[n.x,n.y,n.w,n.h]]));
  doLayout();
  const nw=new Map(ALL.map(n=>[n,[n.x,n.y,n.w,n.h]]));
  const W=map.clientWidth,H=map.clientHeight, s1=fitScale();
  const v0={...V}, v1={s:s1,tx:W/2-(WORLD.x+WORLD.w/2)*s1,ty:H/2-(WORLD.y+WORLD.h/2)*s1};
  const t0=performance.now(); cancelAnimationFrame(anim);
  const step=t=>{
    let u=Math.min(1,(t-t0)/650); u=u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2;
    ALL.forEach(n=>{ const a=old.get(n), b=nw.get(n); n.x=a[0]+(b[0]-a[0])*u; n.y=a[1]+(b[1]-a[1])*u; n.w=a[2]+(b[2]-a[2])*u; n.h=a[3]+(b[3]-a[3])*u; });
    V.s=Math.exp(Math.log(v0.s)+(Math.log(v1.s)-Math.log(v0.s))*u); V.tx=v0.tx+(v1.tx-v0.tx)*u; V.ty=v0.ty+(v1.ty-v0.ty)*u;
    render(); if(u<1) anim=requestAnimationFrame(step);
  };
  anim=requestAnimationFrame(step);
  renderSide();
}
function layersHTML(){
  const t=(k,l,s,kb)=>`<div class="tog ${L[k]?'on':''}" data-t="${k}"><span class="sw"></span><span>${l}${s?`<small>${s}</small>`:''}</span>${kb?`<kbd>${kb}</kbd>`:''}</div>`;
  return `<div class="sub-t">Calques</div>
    ${MODE==='pr'?t('diff','Calque de diff','couleurs ajouté / modifié / supprimé'):''}
    ${MODE==='pr'?t('base','Arêtes inchangées','sinon seulement les dépendances qui bougent'):''}
    ${MODE==='pr'?t('focus','Focus PR','le changé + 1 saut, le reste estompé','f'):''}
    ${t('impact',MODE==='pr'?"Rayon d'impact":'Tracé de flux','à la sélection d\'un nœud','i')}
    ${t('rules',"Règles d'architecture",'relief.config.yaml · '+RULES.length+' règles')}
    ${t('http','Impact à travers HTTP','suit les appels entre services (front → API)')}
    ${t('risk','Carte de risque','complexité × churn × absence de tests')}`;
}
function onSideClick(e){
  const panel=e.currentTarget;
  if(e.target.closest('[data-attach]')){ reattach('side'); return; }
  if(e.target.closest('.rail')){ if(DET.side) DET.side.focus(); return; }
  const det=e.target.closest('[data-det]'); if(det){ det.dataset.det==='detach'?detach('side'):reattach('side'); return; }
  // v3 : comparaison
  const pk=e.target.closest('[data-pick]');
  if(pk){ const k=RANGE.menu, v=pk.dataset.pick; RANGE.menu=null; RANGE[k]=v;
    if(k==='head'){ if(v==='Working tree') RANGE.base='HEAD'; else if(RANGE.base==='HEAD') RANGE.base='main'; }
    renderSide(); rangeChanged(); return; }
  const rg=e.target.closest('[data-rng]');
  if(rg){ const k=rg.dataset.rng;
    if(k==='mode'){ RANGE.mode=RANGE.mode==='mb'?'direct':'mb'; RANGE.menu=null; renderSide(); rangeChanged(); return; }
    if(k==='swap'){ [RANGE.base,RANGE.head]=[RANGE.head,RANGE.base]; RANGE.menu=null; renderSide(); rangeChanged(); return; }
    if(k==='base'&&isWT()){ toast('Working tree : la base est toujours HEAD'); return; }
    RANGE.menu=RANGE.menu===k?null:k; renderSide(); return; }
  if(RANGE.menu){ RANGE.menu=null; renderSide(); }
  if(e.target.closest('[data-step]')){ STEP=e.target.closest('[data-step]').checked; refresh(); toast(STEP?'Pas à pas : seuls l\'élément en cours et ses voisins restent vifs':'Pas à pas désactivé'); return; }
  const go=e.target.closest('[data-go]'); if(go){ if(go.dataset.go==='next') seenAndNext(); else nextFile(1); return; }
  if(e.target.closest('[data-more]')){ MORE_SIG=!MORE_SIG; renderSide(); return; }
  if(e.target.closest('[data-fold]')){ DISP_OPEN=!DISP_OPEN; try{ localStorage.setItem('relief.disp',DISP_OPEN?'1':'0'); }catch(_){} renderSide(); return; }
  if(e.target.closest('[data-reset]')){ if(Object.keys(ORDER).length) resetOrder(); return; }
  const m=e.target.closest('[data-mode]'); if(m){ setMode(m.dataset.mode); return; }
  const lo=e.target.closest('[data-layout]'); if(lo){ setLayout(lo.dataset.layout); return; }
  const ru=e.target.closest('.rule'); if(ru){ const r=RULES.find(r=>r.id===ru.dataset.rule); const v=EDGES.filter(e=>e.viol===r).sort((a,b)=>b.violNew-a.violNew)[0];
    if(!v){ toast(`« ${r.id} » : aucune violation`); return; } const a=visibleOf(v.a), b=visibleOf(v.b); const g=AGG.get(a.id+'>'+b.id);
    if(g){ SEL={type:'edge',key:g.key,g}; refresh(); } else focusNode(v.a); return; }
  const rm=e.target.closest('[data-rm]'); if(rm){ READ_MODE=rm.dataset.rm; try{ localStorage.setItem('relief.read',READ_MODE); }catch(_){} if(READ_MODE!=='commit') CF=null; refresh(); return; }
  if(e.target.closest('[data-cf-clear]')){ e.preventDefault(); CF=null; refresh(); return; }
  const cg=e.target.closest('[data-commit]'); if(cg){ const c=COMMITS[+cg.dataset.commit]; CF=CF===c?null:c; refresh(); if(CF) fitFiles(c); return; }
  const li=e.target.closest('li[data-f]');
  if(li){ if(e.target.closest('.ck')){ toggleSeen(li.dataset.f); return; } const n=BY[li.dataset.f];
    if(READ_MODE==='commit') CF=COMMIT_OF.get(n.kind==='file'?n:fileOf(n))||CF;
    focusNode(n); return; }
  const sg=e.target.closest('[data-sig]'); if(sg){ const s=SIGS[+sg.dataset.sig]; if(s&&s.n){ if(s.n.kind==='module'||s.n.kind==='system'){ SEL={type:'node',node:s.n}; refresh(); fitRect(s.n,80,1.4);} else focusNode(s.n);} return; }
  const tg=e.target.closest('.tog'); if(tg){ L[tg.dataset.t]=!L[tg.dataset.t]; refresh(); return; }
  const it=e.target.closest('li[data-id]'); if(it){ focusNode(BY[it.dataset.id]); }
}
function onSideHover(e){ if(e.target.closest('.cmp')) showReadline(); }
$('#side').addEventListener('click',onSideClick);
$('#side').addEventListener('mouseover',onSideHover);
function fitFiles(c){
  const ns=c.files.map(f=>BY[f]).filter(n=>!hiddenInMode(n));
  const x0=Math.min(...ns.map(n=>n.x)), y0=Math.min(...ns.map(n=>n.y)), x1=Math.max(...ns.map(n=>n.x+n.w)), y1=Math.max(...ns.map(n=>n.y+n.h));
  fitRect({x:x0,y:y0,w:x1-x0,h:y1-y0},80,1.2);
}
