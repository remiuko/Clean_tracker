/* Manhwa shelf - Elo Arena */
/* Manhwa Shelf — Elo Arena (eloVersion 2). Decoupled from pillar scores: never writes to characters/art/story/world. */
window.ARENA=(function(){
const PIL=['art','story','characters','world'],LBL={art:'Art & Visuals',story:'Story & Plot',characters:'Characters & Cast',world:'World & Setting'};
const MIN_G=15,MIN_P=8,MIN_S=5,SK='manhwa.arena.v2',BASE=1500,S=400;
let db={eloVersion:2,series:{},log:[],unlockedOnce:false},cur=null,st={};
try{const r=JSON.parse(localStorage.getItem(SK)||'null');if(r&&r.eloVersion===2)db=r}catch(e){}
const persist=()=>{try{localStorage.setItem(SK,JSON.stringify(db));return true}catch(e){warn('Couldn’t save Arena data. Export a backup.')}};
// Ranking history names titles by their permanent ID.
function sid(m){if(!m.id)assignIds(list);return m.id}
const P=m=>{const v=avg(m);return v};
const isRated=m=>{const p=P(m);return Number.isFinite(p)&&p>0&&PIL.every(k=>m[k]!==''&&m[k]!=null&&Number.isFinite(+m[k]))};
const blank=()=>({elo:BASE,matches:0,wins:0,losses:0,draws:0});
const rec=m=>entry(sid(m));
const entry=k=>{if(!db.series[k]){db.series[k]={...blank(),pillarElo:Object.fromEntries(PIL.map(p=>[p,blank()]))}}return db.series[k]};
const pool=()=>list.filter(isRated);
const rated=()=>new Set(pool().map(sid));
const valid=()=>{const R=rated();return db.log.filter(l=>l.outcome!=='SKIP'&&R.has(l.aId)&&R.has(l.bId))};
const pdu=p=>valid().filter(l=>l.pillar===p).length;
const rankingAvailable=()=>valid().length>=(db.unlockedOnce?MIN_G-3:MIN_G);
const unlocked=()=>{db.unlockedOnce=rankingAvailable();return db.unlockedOnce};
// Chart reads must not initialise missing series or change the unlock flag.
function chartRanks(items){
 if(!rankingAvailable())return null;
 const rows=items.filter(isRated).map(m=>({m,r:db.series[sid(m)]||blank()})).sort(byElo);
 return new Map(rows.map(({m,r},i)=>[m,{rank:i+1,elo:r.elo}]))
}
const byElo=(x,y)=>y.r.elo-x.r.elo||x.m.title.localeCompare(y.m.title);
const eloOf=m=>isRated(m)?rec(m).elo:-1;
const rnd=a=>a[Math.floor(Math.random()*a.length)];
function roulette(items,w){const t=w.reduce((a,b)=>a+b,0);let r=Math.random()*t;for(let i=0;i<items.length;i++){r-=w[i];if(r<=0)return items[i]}return items[items.length-1]}
function pickPillar(){const V=valid();const w=PIL.map(p=>1/(1+V.filter(l=>l.pillar===p).length*.25));return roulette(PIL,w.map(x=>Math.exp(x/Math.max(...w))))}
function pairKey(a,b,p){return JSON.stringify([p,...[a,b].sort()])}
const repeats=new Map();
function pickPair(){
 const pl=pool(),p=pickPillar();
 if(pl.length<2)return null;
 const games=m=>rec(m).pillarElo[p].matches;
 const a=roulette(pl,pl.map(m=>1/(1+games(m)+rec(m).matches*.2)));
 const opponents=pl.filter(m=>sid(m)!==sid(a));
 if(!opponents.length)return null;
 const recent=new Set(db.log.slice(-4).map(e=>pairKey(e.aId,e.bId,'')));
 const b=roulette(opponents,opponents.map(m=>{
   const key=pairKey(sid(a),sid(m),p);
   const distance=Math.abs(rec(a).pillarElo[p].elo-rec(m).pillarElo[p].elo)/200+Math.abs(a[p]-m[p])*.45;
   return (recent.has(pairKey(sid(a),sid(m),''))?.08:1)/
     ((1+distance)*(1+games(m)*.25)*(1+(repeats.get(key)||0))**2);
 }));
 return Math.random()<.5?{a,b,p}:{a:b,b:a,p}
}
let sess=0;
const VAL={slight:.65,win:.85,strong:1};
// Online logistic update with a Gaussian prior. As in Glicko, uncertain
// opponents convey less information. Repeated evidence is correlated.
function updatePair(a,b,result,weight){
 const q=Math.LN10/S;
 const variance=x=>x.variance??160**2;
 const g=x=>1/Math.sqrt(1+3*q*q*variance(x)/Math.PI**2);
 function change(x,y,out){
   const k=q*g(y),expected=1/(1+Math.exp(k*(y.elo-x.elo)));
   const v=1/(1/variance(x)+weight*k*k*expected*(1-expected));
   return {variance:Math.max(45**2,v),elo:x.elo+v*k*weight*(out-expected)}
 }
 const left=change(a,b,result),right=change(b,a,1-result);
 for(const [x,delta,out] of [[a,left,result],[b,right,1-result]]){
   Object.assign(x,delta);x.matches++;x[out===.5?'draws':out>.5?'wins':'losses']++
 }
}
function applyDuel(e){
 if(e.outcome==='SKIP'||e.aId===e.bId||!PIL.includes(e.pillar))return;
 const a=entry(e.aId),b=entry(e.bId),p=e.pillar;
 const v=VAL[e.strength]??.85,result=e.outcome==='A'?v:e.outcome==='B'?1-v:.5;
 for(const category of ['',p]){
   const key=pairKey(e.aId,e.bId,category),n=repeats.get(key)||0;
   repeats.set(key,n+1);
   updatePair(category?a.pillarElo[p]:a,category?b.pillarElo[p]:b,result,
     category?1/(1+n)**1.5:.45/(1+n*.5)**1.5);
 }
}
function rebuild(){
 db.series={};repeats.clear();
 for(const e of db.log)applyDuel(e)
 cur=null
}
function race(items){
 const ids=new Map(items.map((m,i)=>[sid(m),i])),steps=[];
 const original=db.series,counts=new Map(repeats);
 try{
   db.series={};repeats.clear();
   for(const e of db.log){
     applyDuel(e);
     if(e.outcome==='SKIP'||!e.timestamp)continue;
     const updates=[e.aId,e.bId].filter(k=>ids.has(k)&&isRated(items[ids.get(k)])&&db.series[k])
       .map(k=>[ids.get(k),db.series[k].elo]);
     if(updates.length)steps.push([e.timestamp,updates])
   }
 }finally{db.series=original;repeats.clear();counts.forEach((v,k)=>repeats.set(k,v))}
 return steps
}
function duel(outcome,strength='win'){
 if(!cur)return;
 const {a,b,p}=cur,timestamp=Date.now();
 const e={id:timestamp+'-'+Math.random().toString(36).slice(2,6),aId:sid(a),bId:sid(b),pillar:p,scoreA:+a[p],scoreB:+b[p],outcome,strength,timestamp};
 db.log.push(e);applyDuel(e);
 if(!persist()){db.log.pop();rebuild()}else if(outcome!=='SKIP')sess++;
 next();render();redraw()
}
function undo(){
 const e=db.log.pop();if(!e)return;
 if(!persist())db.log.push(e);else if(e.outcome!=='SKIP')sess=Math.max(0,sess-1);
 rebuild();next();render();redraw()
}
rebuild();
function next(){cur=pickPair()}
// Another tab may have added duels. Without this, the next one here would overwrite them.
const stored=()=>{try{const r=JSON.parse(localStorage.getItem(SK)||'null');if(r&&r.eloVersion===2)return r}catch(e){}return db};
addEventListener('storage',e=>{if(e.key?.endsWith(SK)){db=stored();rebuild();if($('#ar_dlg')?.open){next();render()}redraw()}});
/* ranking */
function ranks(titles=pool()){const R=titles.map(m=>({m,r:rec(m),P:P(m)}));

 const byE=[...R].sort(byElo),byP=[...R].sort((x,y)=>y.P-x.P);
 byE.forEach((x,i)=>x.eloRank=i+1);byP.forEach((x,i)=>x.pRank=i+1);
 const n=R.length,mean=a=>a.reduce((t,v)=>t+v,0)/(a.length||1),sd=(a,m)=>Math.sqrt(mean(a.map(v=>(v-m)**2)));
 const mP=mean(R.map(x=>x.P)),sP=sd(R.map(x=>x.P),mP),mE=mean(R.map(x=>x.r.elo)),sE=sd(R.map(x=>x.r.elo),mE);
 R.forEach(x=>{x.div=x.pRank-x.eloRank;const w=.45*Math.min(1,x.r.matches/10);x.blend=(1-w)*((x.P-mP)/Math.max(sP,1e-6))+w*((x.r.elo-mE)/Math.max(sE,1e-6))});
 return byE}
function drift(){const o={};PIL.forEach(p=>{let c=0;valid().filter(l=>l.pillar===p&&l.outcome!=='DRAW').forEach(l=>{const w=l.outcome==='A'?l.scoreA:l.scoreB,lo=l.outcome==='A'?l.scoreB:l.scoreA;if(lo-w>=.8)c++});o[p]=c});return o}
function gaps(){const R=pool(),out=[];PIL.forEach(p=>{if(pdu(p)<MIN_P)return;const a=[...R].sort((x,y)=>rec(y).pillarElo[p].elo-rec(x).pillarElo[p].elo),b=[...R].sort((x,y)=>y[p]-x[p]);a.forEach((m,i)=>{const d=b.indexOf(m)-i;if(Math.abs(d)>=3)out.push(`${m.title}: ${LBL[p]} ${d>0?'outperforms':'underperforms'} its score by ${Math.abs(d)} spots`)})});return out}
/* UI */
const E=t=>esc(String(t));
/** Draws the ranking above the library, or hides it when given null. */
function topPanel(filtered){const el=$('#ar_top');if(!el)return;
 document.body.classList.toggle('ar_rk',!!filtered);
 if(!filtered){el.hidden=true;return}
 el.hidden=false;
 const reset='<button type="button" data-reset-rankings'+(db.log.length?'':' disabled')+'>Reset rankings</button>';
 if(!unlocked()){const V=valid().length;el.innerHTML=`<div class="ar_box"><h3>Rankings</h3><div class="ar_bar"><i style="width:${Math.min(100,V/MIN_G*100)}%"></i></div><div class="mut">${V} / ${MIN_G} duels to unlock. Rated titles will be placed here.</div><div class="ar_row"><button class="main" data-open="1">Start a Face-Off</button>${reset}</div></div>`;return}
 const R=ranks(filtered.filter(isRated));
 el.innerHTML='<div class="ar_row" style="justify-content:flex-end;margin:0 0 12px">'+reset+'</div>'+(R.length?'<div class="ar_grid">'+R.map(x=>{const d=x.div,mv=d>0?`<span class="ar_dv up">+${d}</span>`:d<0?`<span class="ar_dv dn">−${-d}</span>`:`<span class="ar_dv">＝</span>`;
  return `<article class="ar_gc"><div class="ar_cov">${hasCover(x.m.cover)?`<img alt="" data-cover="${E(x.m.cover)}">`:''}<span class="ar_num">${x.eloRank}</span></div><h2>${E(x.m.title)}</h2><div class="ar_meta"><span>${Math.round(x.r.elo)} Elo${x.r.matches<MIN_S?'*':''}</span>${mv}</div></article>`}).join('')+'</div><div class="mut" style="margin-top:8px">Rated titles only. +/− = places moved vs your rating order. * = provisional.</div>':'<p class="mut">No rated titles yet.</p>')}
function card(m,p,k){return `<div class="ar_c"><button class="ar_cv" data-pick="${k}">${hasCover(m.cover)?`<img alt="" data-cover="${E(m.cover)}" data-eager>`:''}<b>${E(m.title)}</b><small>${LBL[p]}: ${(+m[p]).toFixed(1)} · Overall ${P(m).toFixed(1)}</small></button><div class="ar_st"><button data-s="${k}:slight">Slightly</button><button data-s="${k}:strong">Strongly</button></div></div>`}
function render(){const d=$('#ar_dlg');if(!d||!d.open)return;
 const n=pool().length,V=valid().length,u=unlocked(),pct=Math.min(100,V/MIN_G*100);
 let h=`<h3>Face-Off</h3><div class="mut">Duels never change your pillar scores. Only fully rated titles take part. New opponents count more than rematches.</div>`;
 h+=u?`<div class="ar_bar"><i style="width:100%"></i></div><div class="mut">Top Rankings unlocked · ${V} duels</div>`:`<div class="ar_bar"><i style="width:${pct}%"></i></div><div class="mut">${V} / ${MIN_G} duels to unlock Top Rankings</div>`;
 h+=`<div class="ar_chips">${PIL.map(p=>{const c=pdu(p);return `<span class="${c>=MIN_P?'ok':''}">${LBL[p].split(' ')[0]}: ${Math.min(c,MIN_P)}/${MIN_P}</span>`}).join('')}</div>`;
 if(n<2)h+=`<p>Rate at least 2 titles (all four pillars) to start a Face-Off.</p>`;
 else if(!cur)h+=`<p>No eligible pairs right now.</p>`;
 else h+=`<div class="ar_q">Which title has better <b>${LBL[cur.p]}</b>?</div><div class="ar_duel">${card(cur.a,cur.p,'A')}${card(cur.b,cur.p,'B')}</div><div class="mut" style="text-align:center;margin-top:8px">Tap a cover for a clear pick, or choose Slightly / Strongly. ${sess?sess+' this session':''}</div><div class="ar_row"><button data-o="DRAW">Equal</button><button data-o="SKIP">Skip</button><button data-o="UNDO">Undo last</button></div>`;
 h+=`<div class="ar_row"><button data-o="CLOSE">Close</button></div>`;d.innerHTML=h}
// Compute the comparisons only when someone expands the Settings row.
function diagnostics(){
 if(!unlocked()){
   const left=MIN_G-valid().length;
   return `<p>Complete ${left} more ${left===1?'duel':'duels'} to unlock ranking diagnostics.</p>`;
 }
 const dr=drift();
 const flags=PIL.filter(p=>dr[p]>=2&&pdu(p)>=MIN_P)
   .map(p=>`${LBL[p]} · Lower-scored titles won ${dr[p]} duels.`).concat(gaps());
 const picks=ranks().sort((x,y)=>y.blend-x.blend).slice(0,3);
 return '<p>Clash starts at 1,500. Results against different opponents count more than repeated meetings. Uncertain opponents carry less weight. Category results update both that category and the overall ranking.</p>'+ (picks.length?`<p><b>Top blended picks</b> ${picks.map(x=>E(x.m.title)).join(' · ')}</p>`:'')+
   (flags.length?`<ul>${flags.map(t=>`<li>${E(t)}</li>`).join('')}</ul>`:
     `<p>No differences flagged yet. Each category needs ${MIN_P} duels.</p>`);
}
function open(){cur=null;const d=$('#ar_dlg');if(!cur)next();d.showModal();render()}
function mount(){
 if($('#ar_b'))return;const add=$('#add');if(!add)return;
 const b=document.createElement('button');b.id='ar_b';b.className='main ic1';b.setAttribute('aria-label','Face-Off');b.title='Face-Off';b.innerHTML='<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="13.2" width="5" height="7.5" rx="1.4" style="fill:currentColor;stroke:none"/><rect x="17" y="9.5" width="5" height="11.3" rx="1.4" style="fill:currentColor;stroke:none"/><path d="M12 21.5V4.6M8.5 7.2L12 4.6l3.5 2.6" style="fill:none;stroke:currentColor;stroke-linecap:round;stroke-linejoin:round"/></svg>';add.before(b);b.onclick=open;
 const d=document.createElement('dialog');d.id='ar_dlg';document.body.append(d);
 d.onclick=e=>{const t=e.target.closest('button');if(!t)return;if(t.dataset.pick)duel(t.dataset.pick,'win');else if(t.dataset.s){const q=t.dataset.s.split(':');duel(q[0],q[1])}else if(t.dataset.o==='CLOSE')d.close();else if(t.dataset.o==='UNDO')undo();else if(t.dataset.o)duel(t.dataset.o)};
 const tp=document.createElement('div');tp.id='ar_top';tp.hidden=true;$('#list').before(tp);tp.onclick=e=>{if(e.target.closest('[data-open]'))open()}}
mount();
shareData('duels',{keys:[SK],read:()=>{const r=stored();return{log:r.log,reset:r.reset||0}},
 write:({log,reset})=>{db={...stored(),log,reset};rebuild();if(!persist())throw Error('Couldn’t store Clash results.');redraw()}});
return{chartRanks,race,tasteId:sid,eloOf,unlocked,diagnostics,topPanel,ranked:items=>ranks(items.filter(isRated)).map(x=>x.m),export:()=>db,import:o=>{if(o&&o.eloVersion===2){
 const before=db;db=o;rebuild();
 if(!persist()){db=before;rebuild();throw Error('Clash storage full. Existing history kept.')}
 sess=0
}}}})();
