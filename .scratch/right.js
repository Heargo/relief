let TILE=null;                                   // tuile de la vue d'ensemble qui filtre la liste
let TAB={pr:'diff',explore:'details'};            // l'onglet reste le même d'un nœud à l'autre
function renderRight(){
  if(DET.right) $('#right').innerHTML=railHTML('right');
  const el=rightEl(); if(!el) return;
  let crumb, body;
  if(!SEL){ crumb=`<b>${MODE==='pr'?"Vue d'ensemble":'Vue d\'ensemble du dépôt'}</b>`; body=MODE==='pr'?overviewHTML():exploreOverviewHTML(); }
  else if(SEL.type==='edge'){ const g=SEL.g||AGG.get(SEL.key); crumb='<span class="pill">Arête</span>'; body=edgePanel(g); }
  else { const n=SEL.node, f=fileOf(n); crumb=`<span class="pill">${esc(kindLabel(n))}</span>${esc(sysOf(n).label)}${f&&f!==n?`/…/${esc(f.label)}`:n.kind!=='system'?'/…':''}`; body=nodePanel(n); }
  el.innerHTML=`<div class="rhead"><span class="crumb">${crumb}</span><span class="sp"></span>${SEL?`<button class="btn ghost sm" data-act="overview">Vue d'ensemble <kbd>Échap</kbd></button>`:''}${detHead('right')}</div><div class="pscroll">${body}</div>`;
}
function impactOf(n){
  const adj=new Map();
  headEdges().forEach(e=>{ if(e.kind==='http'&&!L.http) return; if(!adj.has(e.b)) adj.set(e.b,[]); adj.get(e.b).push(e.a); });
  const seen=new Map(); let fr=[n], d=0;
  while(fr.length&&d<8){ d++; const nx=[]; fr.forEach(f=>(adj.get(f)||[]).forEach(t=>{ if(t===n||seen.has(t)) return; seen.set(t,d); nx.push(t); })); fr=nx; }
  return seen;
}
function overviewHTML(){
  const sigs=ALL.filter(n=>n.sig).sort((a,b)=>b.sig.breaking-a.sig.breaking), brk=sigs.filter(n=>n.sig.breaking);
  const vNew=EDGES.filter(e=>e.viol&&e.violNew), vOld=EDGES.filter(e=>e.viol&&!e.violNew);
  const {added,removed}=couplings(), hors=atRisk();
  const pl=(n,one,many)=>n>1?many:one;
  const tiles=[['brk',brk.length,pl(brk.length,'signature cassante','signatures cassantes')],['viol',vNew.length,pl(vNew.length,'violation introduite','violations introduites')],
    ['add',added.length,pl(added.length,'nouveau couplage','nouveaux couplages')],['imp',hors.length,pl(hors.length,'appelant à risque','appelants à risque')]];
  let h=`<div class="sec"><div class="tiles">${tiles.map(([c,v,k])=>`<button class="tile ${c} ${v?'':'zero'} ${TILE===c?'on':TILE?'quiet':''}" data-tile="${c}" title="${TILE===c?'Retirer le filtre':'Filtrer la liste'}"><div class="v">${v}</div><div class="k">${k}</div></button>`).join('')}</div></div>`;
  const row=(id,name,pill,mt)=>`<li data-id="${esc(id)}" title="${esc(name)}"><span class="nm">${esc(name)}</span>${pill}${mt?`<span class="mt">${esc(mt)}</span>`:''}</li>`;
  const grp=(c,title,rows,extra='')=>(TILE&&TILE!==c)||(!rows.length&&!extra)?'':`<div class="sec"><h3>${title}<span class="r"><span class="pill n">${rows.length}</span></span></h3><ul class="lst">${rows.join('')}</ul>${extra}</div>`;
  h+=grp('brk','Signatures modifiées',sigs.map(n=>{ const imp=impactOf(n), direct=[...imp.values()].filter(d=>d===1).length;
    return row(n.id,n.label,n.sig.breaking?'<span class="pill brk">cassante</span>':'<span class="pill">compatible</span>',`${direct} direct${direct>1?'s':''} · ${imp.size} transitif${imp.size>1?'s':''}`); }));
  h+=grp('viol',"Règles d'architecture",vNew.map(e=>row(e.a.id,`${e.a.label} → ${e.b.label}`,`<span class="pill viol">${esc(e.viol.id)}</span>`,'introduite')),
    vOld.length?`<details style="margin-top:6px"><summary class="faint" style="cursor:pointer;font-size:11.5px">${vOld.length} violation${vOld.length>1?'s':''} déjà existante${vOld.length>1?'s':''}</summary><ul class="lst quiet">${vOld.map(e=>row(e.a.id,`${e.a.label} → ${e.b.label}`,`<span class="pill">${esc(e.viol.id)}</span>`,'déjà existante')).join('')}</ul></details>`:'');
  h+=grp('add','Couplages entre modules',[...added.map(p=>row(p.a.id,`${p.a.path} → ${p.b.path}`,'<span class="pill add">nouveau</span>',`${p.add} lien${p.add>1?'s':''}`)),
    ...removed.map(p=>row(p.a.id,`${p.a.path} → ${p.b.path}`,'<span class="pill del">retiré</span>',''))]);
  h+=grp('imp','Hors du diff, appelle une signature cassante',hors.map(([x,src])=>row(x.id,x.label,x.t===false?'<span class="pill imp">sans test</span>':'<span class="pill add">testé</span>',`appelle ${src.label}`)));
  const fmt=ALL.filter(f=>f.kind==='file'&&f.st==='fmt');
  if(fmt.length&&!TILE) h+=`<div class="sec"><p class="empty" style="margin:0">Format seul : ${fmt.map(f=>`<a href="#" data-id="${esc(f.id)}" class="mono" style="color:var(--muted)">${esc(f.path)}</a>`).join(', ')}, masqué dans le diff. Les fichiers ajoutés, supprimés ou déplacés sont dans l'ordre de lecture.</p></div>`;
  return h;
}
function exploreOverviewHTML(){
  const sys=TOP.filter(t=>t.kind==='system'), ext=TOP.filter(t=>t.kind==='ext'), kinds={};
  headEdges().forEach(e=>kinds[e.kind]=(kinds[e.kind]||0)+1);
  return `<div class="sec"><dl class="kv">
    <dt>Détecté</dt><dd>pnpm workspaces · TypeScript</dd>
    <dt>Packages</dt><dd>${sys.map(s=>`<a href="#" data-id="${esc(s.id)}" class="mono" style="color:var(--acc)">${esc(s.label)}</a>`).join('<br>')}</dd>
    <dt>Externes</dt><dd>${ext.map(e=>esc(e.label)).join(', ')}</dd>
    <dt>Fichiers</dt><dd>${ALL.filter(n=>n.kind==='file'&&!hiddenInMode(n)).length}</dd>
    <dt>Symboles</dt><dd>${ALL.filter(n=>n.kind==='symbol'&&!hiddenInMode(n)).length}</dd>
    <dt>Liens</dt><dd>${Object.entries(kinds).map(([k,v])=>v+' '+KIND_FR[k]).join(' · ')}</dd></dl></div>
    <div class="sec"><h3>Par où commencer</h3><div class="muted" style="font-size:12.5px;line-height:1.6">Choisis un <b style="color:var(--text)">point d'entrée</b> à gauche (une route, une page) : la carte trace tout ce qu'il utilise, jusqu'à la base.</div></div>`;
}
function violCallout(e){
  const r=e.viol, isNew=MODE==='pr'&&e.violNew;
  return `<div class="callout ${MODE!=='pr'||isNew?'viol':'brk'}"><b>⚠ Règle « ${esc(r.id)} »${MODE==='pr'?(isNew?' · introduite par la PR':' · existait déjà sur main'):''}</b>${esc(r.description)}
    <div class="mono" style="font-size:11.5px;margin-top:6px">${esc(pathOf(e.a))} › ${esc(e.a.label)}<br>→ ${esc(pathOf(e.b))} › ${esc(e.b.label)}</div>
    <div class="faint mono" style="font-size:11px;margin-top:6px">from: ${esc(r.from)} · deny: ${esc(r.deny)}</div></div>`;
}
// appelants (sens inverse des arêtes) de ce que le nœud change
function impactStats(n){
  let seeds=n.kind==='symbol'?[n]:leaves(n).filter(x=>x.kind==='symbol');
  if(MODE==='pr'){ const ch=seeds.filter(isChangedLeaf); if(ch.length) seeds=ch; }
  const all=new Map();
  seeds.forEach(s=>impactOf(s).forEach((d,x)=>{ if(seeds.includes(x)) return; if(!all.has(x)||all.get(x)>d) all.set(x,d); }));
  return {direct:[...all.values()].filter(d=>d===1).length,total:all.size,untested:[...all.keys()].filter(x=>x.t===false).length};
}
function nodePanel(n){
  const pr=MODE==='pr';
  const chips=[];
  if(pr&&n.st) chips.push(`<span class="chip ${n.st}"><i class="dot ${n.st}"></i>${ST_LABEL[n.st]}</span>`);
  if(pr&&(n.add||n.del)) chips.push(`<span class="chip"><span class="plus">+${n.add}</span><span class="minus">−${n.del}</span></span>`);
  if(pr&&n.sig) chips.push(n.sig.breaking?'<span class="pill brk">cassante</span>':'<span class="pill mod">signature</span>');
  if(L.rules&&violOf(n).some(e=>e.violNew)&&pr) chips.push('<span class="pill viol">violation</span>');
  if(n.kind==='symbol'&&n.t!==undefined) chips.push(n.t?`<span class="bdg test">testé</span>`:`<span class="bdg notest">sans test</span>`);
  if(n.meta) chips.push(`<span class="chip mono">${esc(n.meta)}</span>`);
  const path=ancestors(n).reverse().map(a=>`<span data-id="${esc(a.id)}">${esc(a.kind==='module'?a.label+'/':a.label)}</span>`).join(' ');
  let mv='';
  if(n.st==='mov') mv=`<div class="faint" style="margin-top:8px;font-size:12px">↔ déplacé depuis <a href="#" data-id="${esc(n.from||'web/utils/format.ts')}" style="color:var(--mov)">apps/web/utils/format.ts</a>, contenu identique</div>`;
  if(n.st==='movfrom'||(n.kind==='symbol'&&n.parent.st==='movfrom')) mv=`<div class="faint" style="margin-top:8px;font-size:12px">Ancien emplacement → <a href="#" data-id="shared/money/format.ts" style="color:var(--mov)">packages/shared/money/format.ts</a></div>`;
  const tgt=seenTarget(n);
  let acts;
  if(pr&&tgt){ const seen=isSeen(tgt), what=tgt.kind==='symbol'?'ce symbole':'ce fichier';
    acts=`<div class="actions"><button class="btn sm ${seen?'done':''}" data-act="seen" title="Marquer ${what} comme vu">${seen?'✓ Vu':'☐ Marquer vu'} <kbd>v</kbd></button><button class="btn pri acc sm" data-act="seen-next">Vu, suivant <kbd>n</kbd></button><button class="btn ghost sm" data-act="center" title="Centrer sur la carte">⌖</button></div>`;
  } else acts=`<div class="actions"><button class="btn sm" data-act="center">⌖ Centrer</button>${n.children?`<button class="btn sm" data-act="enter">Plonger dedans</button>`:''}</div>`;
  let html=`<div class="ihead"><div class="kind">${esc(kindLabel(n))}${n.kind==='symbol'?' · '+(n.vis==='internal'?'interne':'public'):''}</div>
    <h3 title="${esc(n.label)}">${esc(n.kind==='module'?n.label+'/':n.label)}</h3><div class="path">${path||'&nbsp;'}</div>
    ${chips.length?`<div class="pn-chips">${chips.join('')}</div>`:''}${mv}${acts}</div>`;
  if(n.kind==='ext') return html+`<div class="sec"><p class="empty" style="margin:0">Dépendance externe : relief n'en lit pas le code.</p></div>`;
  // trois chiffres clés
  const s=impactStats(n);
  html+=`<div class="facts"><button data-tab="impact" title="Voir l'impact"><span class="v">${s.direct}</span><span class="k">appelants directs</span></button><button data-tab="impact" class="${s.total>5?'warn':''}"><span class="v">${s.total}</span><span class="k">transitifs</span></button><button data-tab="impact" class="${s.untested?'bad':''}"><span class="v">${s.untested}</span><span class="k">sans test</span></button></div>`;
  // onglets
  const io=fineIO(n), outE=io.outE.filter(e=>pr||e.st!=='del'), inE=io.inE.filter(e=>pr||e.st!=='del');
  const hasCode=n.kind==='symbol'||n.kind==='file';
  const tab=TAB[MODE];
  const cnt=x=>x?` <span class="pill n">${x}</span>`:'';
  html+=`<div class="tabs">${[['diff',pr?'Diff':'Code',pr?(n.add||0)+(n.del||0):0],['impact',DIR==='rev'?'Impact':'Flux',HL?HL.size:0],['deps','Dépendances',outE.length+inE.length],['details','Détails',0]]
    .map(([k,l,c])=>`<button data-tab="${k}" class="${tab===k?'on':''}">${l}${cnt(c)}</button>`).join('')}</div><div class="sec" style="border-bottom:0">`;
  if(tab==='diff'){
    if(pr&&n.sig) html+=`<div class="sig"><div class="o">${esc(n.sig.before)}</div><div class="n">${esc(n.sig.after)}</div></div>
      <div class="faint" style="font-size:11.5px;margin:6px 0 12px;display:flex;gap:6px;align-items:center;flex-wrap:wrap">${n.sig.breaking?'<span class="pill brk">cassante</span>':'<span class="pill">compatible</span>'}${esc(n.sig.why)} · ${n.vis==='internal'?'interne':'API publique'}</div>`;
    if(hasCode){
      const fmt=pr&&(n.st==='fmt'||(n.parent&&n.parent.st==='fmt'));
      html+=`${DET.right?'':`<div style="display:flex;justify-content:flex-end;margin-bottom:6px"><button class="iconbtn" data-act="wide" style="padding:1px 7px;font-size:11px">${RW_WIDE()?'⇥ réduire':'⇤ élargir'}</button></div>`}${fmt?'<div class="faint" style="margin-bottom:8px;font-size:12px">≡ 80 lignes de diff texte masquées : seul le formatage change.</div>':''}${codeHTML(n)}`;
    } else {
      const cf=changedFiles(n).filter(x=>x!==n);
      html+=pr&&cf.length?`<h3 style="margin:0 0 8px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)">Fichiers changés <span class="faint" style="text-transform:none;letter-spacing:0;font-weight:500">· ${cf.filter(isSeen).length}/${cf.length} vus</span></h3><ul class="lst">${cf.map(x=>`<li data-id="${esc(x.id)}"><i class="dot ${x.st}"></i><span class="nm">${esc(x.path.replace(n.path,''))}</span>${dd(x)}${isSeen(x)?'<span class="bdg seen">✓</span>':''}</li>`).join('')}</ul>`
        :`<p class="empty" style="margin:0">${pr?'Aucun changement dans ce conteneur.':'Plongez dans un fichier pour lire son code.'}</p>`;
    }
  } else if(tab==='impact'){
    html+=`<div style="display:flex;align-items:center;gap:8px;margin-bottom:10px"><span class="mini-seg"><button data-dir="rev" class="${DIR==='rev'?'on':''}">Appelants</button><button data-dir="fwd" class="${DIR==='fwd'?'on':''}">Dépendances</button></span><label class="faint" style="font-size:11px;display:inline-flex;gap:4px;align-items:center;cursor:pointer"><input type="checkbox" data-http ${L.http?'checked':''} style="margin:0">via HTTP</label></div>`;
    if(!L.impact) html+=`<div class="faint">Calque désactivé. <a href="#" data-act="impact-on" style="color:var(--acc)">Activer</a> <kbd>i</kbd></div>`;
    else if(!HL||!HL.size) html+=`<div class="faint">${DIR==='rev'?'Aucun appelant.':'Aucune dépendance.'}</div>`;
    else{
      const arr=[...HL].map(x=>({n:x,...HLDEPTH.get(x)})).sort((a,b)=>a.d-b.d), unt=arr.filter(x=>x.n.t===false).length;
      html+=`<div style="font-size:12.5px;margin-bottom:6px"><b>${arr.length}</b> ${DIR==='rev'?'appelants transitifs':'symboles atteints'}${DIR==='rev'?` · <span style="color:${unt?'var(--del)':'var(--add)'}">${unt} sans tests</span>`:''} · ${new Set(arr.map(x=>sysOf(x.n))).size} service(s)</div><ul class="lst">`;
      let d=0;
      arr.forEach(x=>{
        if(x.d!==d){ d=x.d; html+=`<li class="grp">${d===1?'Direct':'À '+d+' sauts'}</li>`; }
        const mod=CHANGED.has(x.n.st);
        html+=`<li data-id="${esc(x.n.id)}"><span class="nm" style="padding-left:${(x.d-1)*10}px">${esc(x.n.label)}<small>${x.kind==='http'?'via HTTP · ':''}${esc(fileOf(x.n)?fileOf(x.n).label:x.n.sub)}</small></span>${pr&&mod?`<i class="dot ${x.n.st}" title="modifié dans la PR"></i>`:pr?'<span class="bdg fmt" title="non modifié dans la PR">hors diff</span>':''}${x.n.t===false?'<span class="bdg notest">sans test</span>':x.n.t?'<span class="bdg test">testé</span>':''}</li>`;
      });
      html+='</ul>';
    }
  } else if(tab==='deps'){
    const col=(t,es,dir)=>`<div><div class="sub-h" style="margin-top:0">${t} <span class="pill n">${es.length}</span></div>${es.length?`<ul class="lst">${es.map(e=>edgeRow(e,dir)).join('')}</ul>`:'<p class="empty" style="margin:4px 0 0">Aucune.</p>'}</div>`;
    html+=`<div class="dep2">${col('Utilise',outE,'out')}${col('Utilisé par',inE,'in')}</div>`;
  } else {
    const ls=leaves(n);
    html+=`<dl class="kv">
      <dt>Complexité</dt><dd>${n.kind==='symbol'?n.cx||1:Math.max(...ls.map(x=>x.cx||1))+' (max)'}</dd>
      <dt>Churn 90 j</dt><dd>${n.kind==='symbol'?(n.churn||1)+' commits':ls.reduce((s,x)=>s+(x.churn||0),0)+' commits'}</dd>
      <dt>Tests</dt><dd>${n.kind==='symbol'?(n.t===false?'aucun':'couvert'):ls.filter(x=>x.t).length+'/'+ls.length+' symboles couverts'}</dd>
      <dt>Risque</dt><dd><span style="display:inline-block;width:80px;height:6px;border-radius:3px;background:var(--panel-2);overflow:hidden;vertical-align:middle"><i style="display:block;height:100%;width:${Math.round(n.risk*100)}%;background:var(--risk)"></i></span></dd>
      <dt>Propriétaire</dt><dd>${esc(sysOf(n).owner||'—')}</dd></dl>`;
    if(n.kind==='file'&&n.st!=='fmt') html+=`<div class="sub-h">Symboles</div><ul class="lst">${n.children.map(x=>`<li data-id="${esc(x.id)}"><i class="dot ${pr?(x.st||'none'):'none'}"></i><span class="ic ${x.sub}">${ICON[x.sub]}</span><span class="nm">${esc(x.label)}<small>${x.vis==='internal'?'interne':''}</small></span>${pr&&x.sig?`<span class="bdg ${x.sig.breaking?'brk':'api'}">sig.</span>`:''}${pr?dd(x):''}${pr&&isSeen(x)?'<span class="bdg seen">✓</span>':''}</li>`).join('')}</ul>`;
    if(n.children&&n.kind!=='file') html+=`<div class="sub-h">Contenu</div><ul class="lst">${n.children.filter(x=>!hiddenInMode(x)).map(x=>`<li data-id="${esc(x.id)}"><i class="dot ${pr?(x.st||'none'):'none'}"></i><span class="nm">${esc(x.kind==='module'?x.label+'/':x.label)}<small>${esc(kindLabel(x))}</small></span></li>`).join('')}</ul>`;
    const vs=L.rules?violOf(n):[];
    html+=`<div class="sub-h">Règles</div>${vs.length?vs.map(violCallout).join(''):'<p class="empty" style="margin:4px 0 0">Aucune violation sur ce nœud.</p>'}`;
  }
  return html+'</div>';
}
function edgePanel(g){
  if(!g) return overviewHTML();
  const cls=edgeClass(g), live=g.fine.length-g.del-g.moved;
  let html=`<div class="ihead"><div class="kind">arête agrégée</div><h3 style="font-size:14px;white-space:normal">${esc(g.a.path)}<br><span class="faint">→</span> ${esc(g.b.path)}</h3>
    <div class="pn-chips"><span class="chip">${live} lien${live>1?'s':''}</span>${[...g.kinds].map(k=>`<span class="chip">${KIND_FR[k]}</span>`).join('')}${MODE==='pr'&&g.add?`<span class="chip add">+${g.add}</span>`:''}${MODE==='pr'&&g.del?`<span class="chip del">−${g.del}</span>`:''}</div>`;
  if(cls==='add') html+=`<div class="callout" style="background:color-mix(in srgb,var(--add) 10%,transparent);border:1px solid color-mix(in srgb,var(--add) 35%,transparent)"><b>＋ Nouveau couplage</b>Cette dépendance n'existait pas avant la PR.</div>`;
  if(g.viol&&L.rules) html+=g.fine.filter(e=>e.viol).map(violCallout).join('');
  html+=`</div><div class="sec"><h3>Liens fins</h3><ul class="lst">${g.fine.map(e=>`<li data-id="${esc(e.a.id)}"><span class="nm">${esc(e.a.label)} <span class="faint">→</span> ${esc(e.b.label)}<small>${KIND_FR[e.kind]}</small></span>${MODE==='pr'?(e.kind==='moved'?'<span class="bdg mov">déplacé</span>':e.st==='add'?'<span class="bdg new">nouveau</span>':e.st==='del'?'<span class="bdg del">retiré</span>':''):''}${e.viol&&L.rules?'<span class="bdg viol">⚠</span>':''}</li>`).join('')}</ul></div>`;
  return html;
}
function onRightClick(e){
  if(e.target.closest('[data-attach]')){ reattach('right'); return; }
  if(e.target.closest('.rail')){ if(DET.right) DET.right.focus(); return; }
  const det=e.target.closest('[data-det]'); if(det){ det.dataset.det==='detach'?detach('right'):reattach('right'); return; }
  const act=e.target.closest('[data-act]');
  if(act){ e.preventDefault();
    const n=SEL&&SEL.node; const t=n&&seenTarget(n);
    if(act.dataset.act==='overview'){ SEL=null; refresh(); return; }
    if(act.dataset.act==='seen'&&t) toggleSeen(t.id);
    if(act.dataset.act==='seen-next'&&t){ if(!isSeen(t)) toggleSeen(t.id); nextFile(1); }
    if(act.dataset.act==='center'&&n) focusNode(n,{select:false});
    if(act.dataset.act==='enter'&&n) fitRect(n,60,2);
    if(act.dataset.act==='impact-on'){ L.impact=true; refresh(); }
    if(act.dataset.act==='wide'){ toggleWide(); renderRight(); }
    return; }
  const tl=e.target.closest('[data-tile]'); if(tl){ TILE=TILE===tl.dataset.tile?null:tl.dataset.tile; renderRight(); return; }
  const tb=e.target.closest('[data-tab]'); if(tb){ TAB[MODE]=tb.dataset.tab; renderRight(); return; }
  const hc=e.target.closest('[data-http]'); if(hc){ L.http=hc.checked; refresh(); return; }
  const d=e.target.closest('[data-dir]'); if(d){ DIR=d.dataset.dir; refresh(); return; }
  const it=e.target.closest('[data-id]'); if(it){ e.preventDefault(); const n=BY[it.dataset.id]; if(n){ if(n.kind==='system'||n.kind==='module'){ SEL={type:'node',node:n}; refresh(); fitRect(n,60,1.4);} else focusNode(n);} }
}
$('#right').addEventListener('click',onRightClick);

/* =====================================================================
   v6 (N11) : DÉTACHER UN PANNEAU DANS SA PROPRE FENÊTRE
   La fenêtre principale garde l'état de l'UI ; la fenêtre détachée n'affiche que le panneau et renvoie
   ses intentions (sélectionner, marquer vu, suivant), appliquées par la principale.
   ===================================================================== */
const DET={side:null,right:null};
const DET_TITLE={side:'Parcours',right:'Inspecteur'};
function detach(which){
  if(DET[which]){ DET[which].focus(); return; }
  let geo=null; try{ geo=JSON.parse(localStorage.getItem('relief.win.'+which)); }catch(e){}
  const W=geo?geo.w:(which==='right'?540:420), H=geo?geo.h:Math.min(900,screen.availHeight-60);
  const w=window.open('','relief-'+which,`popup,width=${W},height=${H}`+(geo?`,left=${geo.x},top=${geo.y}`:''));
  if(!w){ toast('Le navigateur a bloqué la fenêtre : autorisez les fenêtres surgissantes pour cette page.'); return; }
  const css=document.querySelector('style').textContent;
  w.document.open();
  w.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>relief · ${DET_TITLE[which]} · acme-shop</title><style>${css}</style></head><body class="detached"><div class="dwin"><aside class="${which}" id="${which}"></aside></div></body></html>`);
  w.document.close();
  DET[which]=w;
  const el=w.document.getElementById(which);
  el.addEventListener('click',which==='side'?onSideClick:onRightClick);
  if(which==='side') el.addEventListener('mouseover',onSideHover);
  w.addEventListener('keydown',onKey);
  w.addEventListener('pagehide',()=>{ if(DET[which]===w) reattach(which,false); });   // fermer la fenêtre rattache le panneau
  document.querySelector('.main').classList.add(which==='side'?'det-l':'det-r');
  renderSide(); renderRight();
}
function reattach(which,close=true){
  const w=DET[which]; if(!w) return;
  try{ localStorage.setItem('relief.win.'+which,JSON.stringify({x:w.screenX,y:w.screenY,w:w.outerWidth,h:w.outerHeight})); }catch(e){}
  DET[which]=null; if(close){ try{ w.close(); }catch(e){} }
  document.querySelector('.main').classList.remove(which==='side'?'det-l':'det-r');
  renderSide(); renderRight();
}
// fermer la fenêtre principale ferme les fenêtres détachées
window.addEventListener('pagehide',()=>{ ['side','right'].forEach(k=>{ if(DET[k]) try{ DET[k].close(); }catch(e){} }); });
