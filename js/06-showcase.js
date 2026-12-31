/* Manhwa shelf - Showcase carousel, engine, palette, Focal integration */
(() => {
  const q=$('#q'),clean=() => {
    if(location.hash) history.replaceState(null,'',location.pathname+location.search)
  };

  addEventListener('keydown',e => {
    const t=document.activeElement.tagName;
    if(e.key==='/'&&!e.metaKey&&!e.ctrlKey&&!/^(INPUT|TEXTAREA|SELECT)$/.test(t)) {
      e.preventDefault();
      q.focus();
      q.select()
    } else if(e.key==='Escape'&&document.activeElement===q) q.blur()
  });

  q.addEventListener('input',() => {
    if(location.hash) {
      clean();
      draw()
    }
  });

  $('#nav').addEventListener('click',e => {
    const b=e.target.closest('[data-nav]');
    if(!b) return;
    const k=b.dataset.nav;
    selOn=false;
    sel.clear();
    scrollTo(0,0);
    if(k==='reviews') {
      location.hash='#data/reviews';
      return;
    }
    if(k==='plugins') {
      if(window.openTrackerPlugins)window.openTrackerPlugins();
      else location.hash='#data/genome';
      return;
    }
    if(k==='profile') {
      location.hash='#me/profile';
      return;
    }
    insOn=false;
    if(location.hash) location.hash='#lib';
    else draw();
  });

  $('#nav .wm').addEventListener('click',e => {
    e.preventDefault();
    clean();
    draw()
  })
})();

const MN=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],gsg=v => Math.abs(v)<.05? '±0':(v>=0? '+':'−')+f1(Math.abs(v)),gcl=v => Math.abs(v)<.05? 'eq':v>0? 'up':'dn',mean=a => a.length? a.reduce((s,v) => s+v,0)/a.length:null,wl=(n,w) => n+' '+w+(n===1? '':'s');


/**
 * Draws the Trends page.
 */
function renderTrends() {

  const el=$('#trends'),now=Date.now(),span=trR? trR*30.44*864e5:0,all=[];

  list.forEach((m,i) => (!window.TRK||TRK.ok(m))&&m.reviews.forEach(x => {
    const a=avg(x);
    if(a!==null) all.push({ m,i,a,x,t: +x.t||0 })
  }));

  const dated=all.filter(r => r.t>0),cur=dated.filter(r => !trR||r.t>=now-span).sort((a,b) => a.t-b.t),prev=trR? dated.filter(r => r.t<now-span&&r.t>=now-2*span):[];

  const ca=mean(cur.map(r => r.a)),pa=mean(prev.map(r => r.a)),key=t => {
    const d=new Date(t);
    return d.getFullYear()*12+d.getMonth()
  };

  const seg=[[3,'3M'],[6,'6M'],[12,'12M'],[0,'All']].map(([v,l]) => `<button data-tr="${v}" aria-pressed="${trR===v}">${l}</button>`).join('');

  const head=`<div class="vh"><div><h2>Trends</h2><small>How your scores have moved over time</small></div><div class="seg">${seg}</div></div>`;

  if(!cur.length) {
    el.innerHTML=head+`<section class="jd"><p class="empty">No dated reviews in this range. Log reviews as you read and your trend builds here.${all.length>dated.length? ' '+wl(all.length-dated.length,'review')+' without a date are left out.':''}</p></section>`;
    return
  }

  const k1=key(now);
  let k0=trR? k1-trR:key(cur[0].t);
  if(k1-k0>23) k0=k1-23;

  const B=[];
  for(let k=k0;k<=k1;k++)B.push({ k,n: 0,s: 0 });
  cur.forEach(r => {
    const b=B[key(r.t)-k0];
    if(b) {
      b.n++;
      b.s+=r.a
    }
  });

  const av=B.filter(b => b.n).map(b => b.s/b.n),lo=Math.max(0,Math.floor(Math.min(...av))-1),hi=10,W=640,H=210,pl=30,pr=8,pt=10,pb=24,pw=W-pl-pr,ph=H-pt-pb,bw=pw/B.length,ys=v => pt+ph*(1-(v-lo)/(hi-lo)),mx=Math.max(...B.map(b => b.n)),st=hi-lo>6? 2:1;

  let g='';
  for(let v=lo;v<=hi;v+=st)g+=`<line x1="${pl}" x2="${W-pr}" y1="${ys(v)}" y2="${ys(v)}" class="gl"/><text x="${pl-6}" y="${ys(v)+4}" text-anchor="end">${v}</text>`;

  const ev=Math.ceil(B.length/12),pts=[];
  let bars='',xl='',dots='';

  B.forEach((b,i) => {
    const x=pl+(i+.5)*bw,mo=b.k%12,yr=Math.floor(b.k/12);
    if(b.n) {
      const h=ph*.28*b.n/mx;
      bars+=`<rect x="${x-Math.min(bw*.3,12)}" y="${pt+ph-h}" width="${Math.min(bw*.6,24)}" height="${h}" rx="2" class="cb"><title>${wl(b.n,'review')}</title></rect>`;
      const y=ys(b.s/b.n);
      pts.push(x+','+y);
      dots+=`<circle cx="${x}" cy="${y}" r="3.5" class="cd"><title>${MN[mo]} ${yr}: ${f1(b.s/b.n)} average, ${wl(b.n,'review')}</title></circle>`
    }

    if((B.length-1-i)%ev===0) xl+=`<text x="${x}" y="${H-6}" text-anchor="middle">${MN[mo]}${mo===0||i===0? ' '+String(yr).slice(2):''}</text>`
  });

  const svg=`<svg viewBox="0 0 ${W} ${H}" class="tc" role="img" aria-label="Average review score by month">${g}${bars}${pts.length>1? `<polyline points="${pts.join(' ')}" class="cl"/>`:''}${dots}${xl}</svg>`;

  const best=B.filter(b => b.n>=2).sort((a,b) => b.s/b.n-a.s/a.n)[0],ti=new Set(cur.map(r => r.i)).size,dl=pa!==null? `<small class="${gcl(ca-pa)}">${gsg(ca-pa)} vs previous</small>`:'';

  const wells=`<div class="nums"><div><b>${cur.length}</b><span>Reviews logged</span></div><div><b>${f1(ca)} ${dl}</b><span>Average score</span></div><div><b>${ti}</b><span>Titles reviewed</span></div><div><b>${best? f1(best.s/best.n):'–'}</b><span>${best? 'Best month · '+MN[best.k%12]+' '+Math.floor(best.k/12):'Best month'}</span></div></div>`;

  const gp=new Map();
  cur.forEach(r => {
    if(!gp.has(r.i)) gp.set(r.i,[]);
    gp.get(r.i).push(r)
  });

  const mv=[...gp.values()].filter(a => a.length>1).map(a => ({ i: a[0].i,m: a[0].m,f: a[0].a,l: a.at(-1).a,d: a.at(-1).a-a[0].a })),row=x => `<li><a href="#t-${x.i}">${esc(x.m.title)}</a><span class="sm">${f1(x.f)} → ${f1(x.l)}</span><b class="${gcl(x.d)}">${gsg(x.d)}</b></li>`;

  const ris=mv.filter(x => x.d>=.05).sort((a,b) => b.d-a.d).slice(0,5),fal=mv.filter(x => x.d<=-.05).sort((a,b) => a.d-b.d).slice(0,5),lst=a => a.length? `<ul class="rl">${a.map(row).join('')}</ul>`:'<p class="empty">Nothing here yet. A title needs two reviews in this range.</p>';

  let dr='';
  if(cur.length>=4) {
    const h=Math.floor(cur.length/2);
    dr=CATS.map(k => {
      const e=mean(cur.slice(0,h).map(r => r.x[k]).filter(v => v!==''&&v!=null).map(Number)),l=mean(cur.slice(h).map(r => r.x[k]).filter(v => v!==''&&v!=null).map(Number));
      return e===null||l===null? '':`<div class="pc"><span class="ml">${CS[k]}</span><b>${f1(l)}<small>/10</small></b><span class="pd ${gcl(l-e)}">${gsg(l-e)} from ${f1(e)}</span></div>`
    }).join('')
  }

  el.innerHTML=head+wells+`<section class="jd"><div class="jh"><h4 class="ml">Average score by month</h4><span class="sm lg"><i class="ld"></i>Average <i class="lb"></i>Reviews logged</span></div>${svg}${all.length>dated.length? `<p class="cap">${wl(all.length-dated.length,'review')} without a date are left out.</p>`:''}</section><div class="vg"><section class="jd"><h4 class="ml">Rising</h4>${lst(ris)}</section><section class="jd"><h4 class="ml">Falling</h4>${lst(fal)}</section></div>${dr? `<section class="jd"><h4 class="ml">Pillar drift · first half vs second half of this range</h4><div class="pcs">${dr}</div></section>`:''}`
}

$('#trends').onclick=e => {
  const b=e.target.closest('[data-tr]');
  if(b) {
    trR=+b.dataset.tr;
    renderTrends()
  }
};


/**
 * Draws the Profile page.
 */
function renderProfile() {
  const FP=scopedList();

  const el=$('#profile'),n=FP.length,R=list.map((m,i) => ({ m,i,a: avg(m) })).filter(x => !window.TRK||TRK.ok(x.m)).filter(x => x.a!==null).sort((x,y) => y.a-x.a),cnt=s => FP.filter(m => m.status===s).length,done=cnt('Completed'),drop=cnt('Dropped');

  const head=`<div class="vh"><div><h2>Profile</h2><small>Your taste as a reader, across everything you’ve scored</small></div></div>`;

  if(!R.length) {
    el.innerHTML=head+'<section class="jd"><p class="empty">Rate a few titles and your taste profile builds here.</p></section>';
    return
  }

  const P=CATS.map(k => {
    const v=FP.map(m => m[k]).filter(v => v!==''&&v!=null).map(Number);
    return { k,v: mean(v),n: v.length }
  }).filter(p => p.v!==null),hiP=[...P].sort((a,b) => b.v-a.v)[0],loP=[...P].sort((a,b) => a.v-b.v)[0];

  const sum=P.length>1&&hiP.k!==loP.k? `You score ${CN[hiP.k].toLowerCase()} highest (${f1(hiP.v)}) and ${CN[loP.k].toLowerCase()} lowest (${f1(loP.v)}).`:'';

  const fin=done+drop? Math.round(done/(done+drop)*100)+'%':'–',gen=Math.round(R.filter(x => x.a>=8).length/R.length*100),mr=[...FP].sort((a,b) => b.reviews.length-a.reviews.length)[0],tr=FP.reduce((t,m) => t+m.reviews.length,0);

  const wells=`<div class="nums"><div><b>${fin}</b><span>Finish rate</span></div><div><b>${gen}%</b><span>Scored 8 or higher</span></div><div><b>${f1(mean(R.map(x => x.a)))}</b><span>Average score given</span></div><div><b>${tr}</b><span>Reviews written</span></div></div>`;

  const fp=P.map(p => `<div class="br"><span>${CS[p.k]}</span><div class="t"><i style="${barCss(p.v)}"></i></div><b>${f1(p.v)}</b></div>`).join('');

  const G=new Map();
  FP.forEach(m => GS(m).forEach(g => {
    const o=G.get(g)||{ n: 0,s: [] };
    o.n++;
    const a=avg(m);
    if(a!==null) o.s.push(a);
    G.set(g,o)
  }));

  const gl=[...G].sort((a,b) => b[1].n-a[1].n).slice(0,8),gm=gl.length? gl[0][1].n:1,gr=gl.map(([g,o]) => `<div class="gr"><span>${esc(g)}</span><div class="gb"><u style="width:${o.n/gm*100}%"></u></div><b>${o.n}</b><span class="am">${o.s.length? '★ '+f1(mean(o.s)):'–'}</span></div>`).join('');

  const li=x => {
    const u=src(x.m);
    return `<li>${u? `<img loading="lazy" decoding="async" src="${u}" alt="">`:'<span class="th"></span>'}<a href="#t-${x.i}">${esc(x.m.title)}</a><span class="sb s-${x.m.status.toLowerCase()}">${x.m.status}</span><b class="am">★ ${f1(x.a)}</b></li>`
  },top=R.slice(0,5),low=R.length>=8? R.slice(-3).reverse():[];

  el.innerHTML=head+(sum? `<p class="lead">${sum}</p>`:'')+wells+`<div class="vg"><section class="jd"><h4 class="ml">Taste fingerprint</h4>${fp}<p class="cap">Average of your latest score on each pillar, across ${wl(R.length,'rated title')}.</p></section><section class="jd"><h4 class="ml">Genres</h4>${gr||'<p class="empty">Add genres to your titles to see them here.</p>'}<p class="cap">Title count, with your average score in each genre.</p></section></div><div class="vg"><section class="jd"><h4 class="ml">Hall of fame</h4><ul class="rl hf">${top.map(li).join('')}</ul></section>${low.length? `<section class="jd"><h4 class="ml">Toughest scores</h4><ul class="rl hf">${low.map(li).join('')}</ul></section>`:''}</div>${mr&&mr.reviews.length>1? `<p class="cap">Most reviewed: <a href="#t-${list.indexOf(mr)}">${esc(mr.title)}</a> (${mr.reviews.length} reviews).</p>`:''}`
}
const ICN={chart:'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V11M10 20V4M16 20v-6M22 20H2"/></svg>',refresh:'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 11-3-6.7M21 4v5h-5"/></svg>',plus:'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',sliders:'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>',check:'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>',trend:'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17l6-6 4 4 8-8M15 7h6v6"/></svg>',pie:'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v9h9"/><path d="M20.5 15.5A9 9 0 1111 3.5"/></svg>',theme:'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 100 18c1.5 0 2.2-1 1.7-2.2-.5-1.3.3-2.5 1.7-2.5H17a4 4 0 004-4c0-5-4-9.3-9-9.3z"/><circle cx="7.8" cy="11" r=".9"/><circle cx="10.5" cy="7.2" r=".9"/><circle cx="15" cy="7.6" r=".9"/></svg>',sections:'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="6" rx="1.5"/><rect x="3" y="14" width="18" height="6" rx="1.5"/></svg>',grid:'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="1.2"/><rect x="13" y="4" width="7" height="7" rx="1.2"/><rect x="4" y="13" width="7" height="7" rx="1.2"/><rect x="13" y="13" width="7" height="7" rx="1.2"/></svg>',list:'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/></svg>',sharp:'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l9 9-9 9-9-9z"/></svg>',feather:'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c4 4 6 7 6 10a6 6 0 01-12 0c0-3 2-6 6-10z"/></svg>',palette:'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 100 18c1.5 0 2.2-1 1.7-2.2-.5-1.3.3-2.5 1.7-2.5H17a4 4 0 004-4c0-5-4-9.3-9-9.3z"/></svg>'};
/* ---- Showcase carousel ---- */

const SC={ n: 0,i: 0,items: [],sig: '',w: 0,hold: 0,t: null,manage: false,bg: 0 };

const scAll=() => {
  try {
    const j=JSON.parse(covers.showcase||'[]');
    return Array.isArray(j)? j.filter(x => x&&/^[\w-]+$/.test(x.id)&&x.w>0&&x.h>0&&/^data:image\//.test(covers[x.id+'t']||'')):[]
  } catch(e) {
    return []
  }
};
/* each image belongs to one page (tracker); the All page shows every image */
const scVis=x => !window.TRK||TRK.showOk(x);
const scMan=() => scAll().filter(scVis);
const scSave=m => {
  const keep=scAll().filter(x => !scVis(x)),dk=window.TRK? TRK.def():'';
  return putCover('showcase',JSON.stringify([...keep,...m.map(({ id,w,h,k }) => ({ id,w,h,k: k||dk }))]))
};

const thumbOf=im => {
  const c=document.createElement('canvas'),mx=Math.max(im.width,im.height),mn=Math.min(im.width,im.height),k=Math.min(1,Math.max(560/mx,320/mn));
  c.width=Math.max(1,Math.round(im.width*k));
  c.height=Math.max(1,Math.round(im.height*k));
  const x=c.getContext('2d');
  x.fillStyle='#fff';
  x.fillRect(0,0,c.width,c.height);
  x.drawImage(im,0,0,c.width,c.height);
  return c.toDataURL('image/jpeg',.72)
};

const softOf=im => {
  const c=document.createElement('canvas'),mn=Math.min(im.width,im.height),k=Math.min(1,56/mn);
  c.width=Math.max(8,Math.round(im.width*k));
  c.height=Math.max(8,Math.round(im.height*k));
  const x=c.getContext('2d');
  x.fillStyle='#fff';
  x.fillRect(0,0,c.width,c.height);
  x.imageSmoothingQuality='high';
  x.drawImage(im,0,0,c.width,c.height);
  return c.toDataURL('image/jpeg',.6)
},scPend=new Set();

const midOf=im => {
  const mx=Math.max(im.width,im.height),mn=Math.min(im.width,im.height),k=Math.min(1,1900/mx,Math.max(760/mx,700/mn)),c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(im.width*k));
  c.height=Math.max(1,Math.round(im.height*k));
  const x=c.getContext('2d');
  x.fillStyle='#fff';
  x.fillRect(0,0,c.width,c.height);
  x.imageSmoothingQuality='high';
  x.drawImage(im,0,0,c.width,c.height);
  return c.toDataURL('image/jpeg',.82)
},scMidPend=new Set();

// A restored library may be missing dozens of Showcase previews. Decode
// only one at a time and never compete with a gesture for the next frame.
let midBusy=false;
function nextMid(){
  if(midBusy||!scMidPend.size||renderActivity.paused)return;
  midBusy=true;
  const process=async()=>{
    try{
      if(renderActivity.paused)return;
      if(SC.drag||SC.goal!=null)return;
      const id=scMidPend.values().next().value;
      scMidPend.delete(id);
      const src=covers[id]||covers[id+'t'];
      if(!src||covers[id+'m'])return;
      const im=await decodeCover(src);
      if((covers[id]||covers[id+'t'])!==src)return;
      if(renderActivity.paused||SC.drag||SC.goal!=null)scMidPend.add(id);
      else await putCover(id+'m',midOf(im),scRefresh)
    }catch(_){ /* Keep the existing small preview. */ }
    finally{
      midBusy=false;
      if(!SC.drag&&SC.goal==null)nextMid()
    }
  };
  if(window.requestIdleCallback)requestIdleCallback(process,{timeout:900});
  else setTimeout(process,80)
}
addEventListener('shelf-render-activity',nextMid);

function ensureSoft(x) {
  if(covers[x.id+'s']||scPend.has(x.id)) return;
  scPend.add(x.id);
  const im=new Image();
  im.onload=() => putCover(x.id+'s',softOf(im));
  im.src=covers[x.id+'t']
}


// A matched page background has its own visibility, independent of the strip.
let scInView=true;
new IntersectionObserver(entries=>{
  scInView=entries[entries.length-1].isIntersecting;
  if(!scInView){clearPanelLights();cancelPrediction();trimShowcase()}
  else if(SC.built)scSettle()
}).observe($('#sc_stage'));

// The sortable strip is separate from the looping track. Keep its container
// (and Sortable binding) but release the thumbnails when Manage closes.
function renderShowcaseOrder(){
  const order=$('#sc_order');
  order.hidden=!SC.manage||SC.n<2;
  order.replaceChildren();
  if(order.hidden)return;
  const fragment=document.createDocumentFragment();
  SC.items.forEach(({id},j)=>{
    const figure=document.createElement('figure'),image=new Image(),label=document.createElement('span');
    figure.dataset.id=id;
    image.loading='lazy';image.decoding='async';image.alt='';image.draggable=false;
    image.src=covers[id+'t'];
    label.textContent=j+1;
    figure.append(image,label);
    fragment.append(figure)
  });
  order.append(fragment)
}

function renderShowcase() {

  const el=$('#sc');
  if(!el) return;
  const it=scMan(),sig=JSON.stringify(it.map(x => [x.id,x.w,x.h]));

  if(sig!==SC.sig) {
    const keep=SC.items[SC.i];
    SC.sig=sig;
    SC.items=it;
    SC.n=it.length;

    let idx=keep? it.findIndex(x => x.id===keep.id):-1;
    if(idx<0) idx=Math.min(SC.i,Math.max(0,SC.n-1));
    SC.i=Math.max(0,idx);

    $('#sc_stage').hidden=!SC.n;
    $('#sc_studio').hidden=!SC.n;
    $('#sc_man').hidden=!SC.n;
    $('#scc').textContent=SC.n? SC.n+(SC.n>1? ' images':' image'):'';
    $('#sc_hint').hidden=!!SC.n;

    if(!SC.n) {
      SC.manage=false;
      el.classList.remove('mg');
      $('#sc_mt').hidden=true
    }

    scMidPend.clear();
    for(const x of it)if(!covers[x.id+'m'])scMidPend.add(x.id);
    nextMid();
    for(const [key,cached] of scU){
      if(covers[key]===cached.d)continue;
      scU.delete(key);
      if(cached.u.startsWith('blob:'))URL.revokeObjectURL(cached.u)
    }
    cancelPrediction();
    if(!SC.n){
      clearPanelLights();
      $('#sc_track').replaceChildren();
      SC.el=null;
      SC.uiK=null;
    }
    trimShowcase();

    clearTimeout(SC.wt);
    SC.dn=null;
    SC.drag=false;
    SC.built=false;
    SC.pos=SC.i;
    SC.vel=0;
    SC.goal=null;

    renderShowcaseOrder();

    SC.w=0;
    SC.cx=[];
    clearInterval(SC.t);
    if(SC.n>1&&!matchMedia('(prefers-reduced-motion:reduce)').matches) SC.t=setInterval(() => {
      if($('#sc_studio').open||!scInView||renderActivity.paused||Date.now()<SC.hold||SC.manage||!$('#sc_stage').offsetParent) return;
      scGo(1)
    },4500)
  }

  const st=$('#sc_stage');
  // ResizeObserver already owns size changes after the initial layout.
  if(SC.n){
    if(!SC.built||(!window.ResizeObserver&&st.clientWidth!==SC.w))scLay();
    else scRefresh()
  }
}
/* ---- Showcase engine ----
   A transform-driven coverflow. Position is one float (pos, in cards); every card is placed from it each frame,
   so dragging, flicking, clicking and autoplay all share one spring. A fixed pool of cards is recycled around
   the centre, so the strip loops forever and always reaches both screen edges. Images are cached as blob URLs. */
const scMod=(a,n) => ((a%n)+n)%n,scU=new Map();

function scUrl(key) {
  const d=covers[key];
  if(!/^data:image\//.test(d||'')) return '';
  const c=scU.get(key);
  if(c&&c.d===d) return c.u;
  let u=d;
  try {
    const i=d.indexOf(',');
    if(i>0&&/;base64$/.test(d.slice(0,i))) {
      let a;
      if(Uint8Array.fromBase64)a=Uint8Array.fromBase64(d.slice(i+1));
      else{
        const bin=atob(d.slice(i+1));a=new Uint8Array(bin.length);
        for(let q=0;q<bin.length;q++)a[q]=bin.charCodeAt(q)
      }
      u=URL.createObjectURL(new Blob([a],{ type: d.slice(5,d.indexOf(';')) }))
    }
  } catch(e) {
    u=d
  }
  if(c&&c.u.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(c.u),4000);
  scU.set(key,{ d,u });
  return u
}

const scKey=j => { const x=SC.items[j]; return covers[x.id+'m']? x.id+'m':x.id+'t' };

function scSet(el,a) {
  const n=SC.n,j=scMod(a,n),key=scKey(j),u=scUrl(key),w=SC.wd[j];
  el.dataset.a=a;
  el.dataset.i=j;
  // Moving an existing image from one end to the other only changes its
  // logical position. Do not restart a decode or a playing GIF on wrap.
  if(el._key!==key||el._u!==u){
    if(scLit?.slot===el)clearPanelLights();
    el._key=key;
    el._u=u;
    el._f=0;
    el.art.src=u
  }
  el.style.width=w+'px';
  el.style.height=SC.AH+'px';
  el.style.margin=(-SC.AH/2)+'px 0 0 '+(-w/2)+'px';
}

/* a picture finished generating (or changed): swap it in without rebuilding anything */
function scRefresh() {
  if(!SC.el||!SC.n) return;
  SC.el.forEach(el => {
    if(el._f||el.dataset.a==null) return;
    const key=scKey(scMod(+el.dataset.a,SC.n)),u=scUrl(key);
    if(u&&u!==el._u) {
      el._key=key;
      el._u=u;
      el.art.src=u
    }
  })
}

function scLay() {
  const st=$('#sc_stage'),tr=$('#sc_track');
  if(!SC.n||!st.clientWidth) return;
  st.style.removeProperty('--ah');
  st.style.removeProperty('--sh');
  const W=SC.w=st.clientWidth,cs=getComputedStyle(st),AH0=parseFloat(cs.getPropertyValue('--ah')),SH0=parseFloat(cs.getPropertyValue('--sh')),k=SC.k=SH0/AH0,G=SC.G=W<=600? 8:14;
  /* size the cards so the centre one plus about three each side fill the strip edge to edge */
  const as=SC.items.map(m => Math.min(2.6,Math.max(.6,m.w/m.h))).sort((x,y) => x-y),ab=as[as.length>>1]||.7,sides=document.documentElement.classList.contains('scmode')? (W<=600? .6:.8):(W<=600? 1.7:3.2);
  let AH=AH0;
  if(SC.n>1) AH=Math.round(Math.max(W<=600? 150:170,Math.min(AH0,((W/2-sides*G)/(.5+sides*k))/ab)));
  SC.AH=AH;
  st.style.setProperty('--ah',AH+'px');
  st.style.setProperty('--sh',(AH*k).toFixed(1)+'px');
  SC.wd=SC.items.map(m => Math.round(Math.min(Math.min(2.6,Math.max(.6,m.w/m.h))*AH,W*.9)));
  const ws=[...SC.wd].sort((x,y) => x-y),med=ws[ws.length>>1]||AH*.7;
  SC.step=med*(1+k)/2+G;
  const radius=Math.max(3,Math.min(9,Math.ceil((W/2)/(med*k+G))+2));
  const S=Math.min(SC.n,2*radius+1);

  if(!SC.built||S!==SC.S) {
    SC.lo=null;
    SC.S=S;
    SC.centres=new Float64Array(S);
    SC.spans=new Float64Array(S);
    tr.innerHTML=Array.from({ length: S },() => '<figure class="sci showcase-item"><img class="sc-art" alt="" draggable="false" decoding="async"><i class="scd"></i></figure>').join('');
    SC.el=[...tr.children];
    SC.el.forEach(e => {
      e.art=e.querySelector('.sc-art');
      e.dm=e.querySelector('.scd')
    });
    SC.built=true
  }

  SC.sa=new Array(SC.S).fill(null);
  if(SC.pos==null) SC.pos=SC.i;
  scPlace();
  scSettle()
}

function scPlace() {
  const n=SC.n,S=SC.S,els=SC.el;
  if(!n||!els||!S||!SC.wd||!SC.built) return;
  const k=SC.k,G=SC.G,W=SC.w,pos=SC.pos,f=Math.floor(pos),t=pos-f,a0=Math.round(pos);
  // Consecutive logical positions map one-to-one to slots AND to items.
  // For even sets the farthest item is equidistant at rest. Leave it on
  // its current side until motion establishes the next direction.
  let lo=Math.floor(pos-S/2)+1;
  if(S%2===0&&t===0&&SC.lo===lo-1)lo--;
  SC.lo=lo;
  for(let a=lo;a<lo+S;a++){
    const i=scMod(a,S);
    if(SC.sa[i]!==a){
      // A short ring always maps a slot to the same item, including negative laps.
      if(S===n&&SC.sa[i]!=null)els[i].dataset.a=a;
      else scSet(els[i],a);
      SC.sa[i]=a
    }
  }

  // Reuse the slot buffers across frames, even after many wraps. Each
  // mixed-width card contributes its scaled half width to both neighbours.
  const centres=SC.centres,spans=SC.spans;
  for(let i=0;i<S;i++){
    const focus=Math.max(0,1-Math.abs(lo+i-pos));
    spans[i]=SC.wd[scMod(lo+i,n)]*(k+(1-k)*focus)/2;
    if(i)centres[i]=centres[i-1]+spans[i-1]+spans[i]+G
  }
  const left=f-lo;
  const centre=S===1||!t?centres[a0-lo]:centres[left]+t*(centres[left+1]-centres[left]);
  for(let i=0;i<S;i++){
    const a=lo+i,el=els[scMod(a,S)],d=Math.abs(a-pos),p=Math.max(0,1-d),s=k+(1-k)*p;
    const x=centres[i]-centre,hide=Math.abs(x)-spans[i]>W/2+12;
    const on=a===a0;
    if(el._on!==on){
      if(!on&&scLit?.slot===el)clearPanelLights();
      el._on=on;el.classList.toggle('on',on)}
    if(el._hidden!==hide){el._hidden=hide;el.style.visibility=hide?'hidden':''}
    if(hide) continue;
    el.style.transform='translate3d('+x.toFixed(1)+'px,0,0) scale('+s.toFixed(4)+')';
    // On a short odd strip the outermost card may change sides in view.
    // Fade it through the seam without creating a second instance.
    if(S===n&&S>1&&S%2){
      const opacity=Math.min(1,(S/2-d)*4);
      if(el._opacity!==opacity){el._opacity=opacity;el.style.opacity=opacity.toFixed(3)}
    }
    const z=Math.max(0,60-Math.round(d*6));
    if(el._depth!==z){el._depth=z;el.style.zIndex=z}
    if(el._focus!==p) {
      el._focus=p;
      el.art.style.filter=p===1?'none':'blur('+((1-p)*3.2).toFixed(2)+'px)';
      el.dm.style.opacity=(1-p).toFixed(3)
    }
  }
  if(scU.size>2*S+4)trimShowcase();
  scUi(a0)
}
/** Keeps the "1 of N" pill in step with the centred image. */
function scUi(a0) {
  const pill=document.getElementById('sc_pill');
  if(!pill||!SC.n) return;
  const j=scMod(a0,SC.n);
  if(SC.uiJ===j&&SC.uiK===SC.items)return;
  if(SC.uiJ!==j) document.getElementById('sc').classList.remove('zm');
  SC.uiK=SC.items;
  SC.uiJ=SC.ci=j;
  pill.textContent=(j+1)+' of '+SC.n;
}

function scTick(now) {
  SC.raf=0;
  const dt=SC.lt? Math.max(0,Math.min(.064,(now-SC.lt)/1000)):.016;
  SC.lt=now;
  let more=false;

  // Pointer and wheel events already kick a frame when the position changes.
  if(!SC.drag&&SC.goal!=null) {
    // Exact critically damped spring. One long frame and two shorter
    // frames covering the same time should land at the same position.
    const next=shelfMotion.step(SC.pos,SC.vel,SC.goal,10,dt);
    SC.pos=next.value;
    SC.vel=next.velocity;
    if(shelfMotion.reduced.matches || (Math.abs(SC.pos-SC.goal)<.0008&&Math.abs(SC.vel)<.01)) {
      SC.pos=SC.goal;
      SC.vel=0;
      SC.goal=null
    } else more=true
  }

  scPlace();
  if(more) SC.raf=requestAnimationFrame(scTick); else if(!SC.drag) scSettleSoon()
}

function scKick() {
  if(!SC.raf) {
    SC.lt=0;
    SC.raf=requestAnimationFrame(scTick)
  }
}

function scTo(a) {
  if(!SC.S||SC.n<2||SC.dn?.mv) return;
  clearTimeout(SC.wt);
  SC.drag=false;
  SC.goal=a;
  predictLanding(a);
  SC.i=scMod(a,SC.n);
  scKick()
}

function scGo(d) {
  if(SC.n<2||!d) return;
  scTo((SC.goal!=null? SC.goal:Math.round(SC.pos))+d)
}

function scSettleSoon() {
  clearTimeout(SC.st);
  SC.st=setTimeout(scSettle,32)
}

// Keep the carousel pool, its centre image and at most one predicted full
// image. The original data stays in the library even when a URL is released.
let predicted=null,predictTimer=0,direction=1;
function trimShowcase(){
  const keep=new Set();
  for(const slot of SC.el||[]){
    keep.add(slot._key);
    if(slot._f)keep.add(slot._f)
  }
  if(predicted)keep.add(predicted.item.id);
  if($('#sc_view').open)keep.add($('#sc_vi').dataset.key);
  for(const [key,{u}] of scU){
    if(keep.has(key))continue;
    scU.delete(key);
    if(u.startsWith('blob:'))URL.revokeObjectURL(u)
  }
}
function cancelPrediction(){
  clearTimeout(predictTimer);
  predicted=null
}
function prepareFull(m){
  const data=covers[m.id];
  if(!data||data===covers[m.id+'m'])return null;
  if(predicted?.item===m&&predicted.data===data)return predicted;
  const url=scUrl(m.id);
  if(!url)return null;
  const image=new Image();
  image.decoding='async';
  image.src=url;
  const decoded=image.decode?image.decode().then(()=>true,()=>false):Promise.resolve(true);
  return predicted={item:m,data,url,image,decoded}
}
function predictLanding(goal,velocity=0){
  const item=SC.items[scMod(goal,SC.n)];
  direction=Math.sign(velocity)||Math.sign(goal-SC.pos)||direction;
  clearTimeout(predictTimer);
  // Wait out a burst of arrow presses. Decoding never commits a palette.
  predictTimer=setTimeout(()=>{
    if(SC.goal!==goal||SC.drag||!scInView||renderActivity.paused)return;
    prepareFull(item);
    trimShowcase()
  },90)
}

function scSettle(){
  if(!SC.n||!SC.el||SC.drag||SC.goal!=null)return;
  clearTimeout(predictTimer);
  SC.i=scMod(Math.round(SC.pos),SC.n);
  nextMid();
  if(scInView)scFull();
  scTheme(SC.items[SC.i]);
  trimShowcase();
  if(!scInView||SC.n<2)return;
  const current=SC.items[SC.i];
  const warm=()=>{
    if(!scInView||renderActivity.paused||SC.drag||SC.goal!=null||SC.items[SC.i]!==current)return;
    const next=SC.items[scMod(SC.i+direction,SC.n)];
    scPalette(next).then(p=>{
      if(!scInView||renderActivity.paused||SC.drag||SC.goal!=null||SC.items[SC.i]!==current)return;
      window.FX?.preload(SCP.ov[next.id]||SCP.rg[next.id]?.p||p);
    }).catch(()=>{});
    // Skip expensive speculative decodes on constrained devices and for GIFs.
    if(navigator.connection?.saveData||navigator.deviceMemory<=2||
       next.w*next.h>5000000||covers[next.id]?.startsWith('data:image/gif'))return;
    if(predicted?.item===current&&SC.el[scMod(Math.round(SC.pos),SC.S)]?._f!==current.id)return;
    prepareFull(next);
    trimShowcase()
  };
  predictTimer=setTimeout(()=>{
    if(window.requestIdleCallback)requestIdleCallback(warm,{timeout:1200});
    else warm()
  },220)
}

function scFull() {
  const n=SC.n,S=SC.S;
  if(!n||!SC.el) return;
  const a=Math.round(SC.pos),act=SC.el[scMod(a,S)];
  SC.el.forEach(el => {
    if(el._f&&el!==act) {
      el._f=0;
      el.art.src=el._u
    }
  });
  if(!act||+act.dataset.a!==a) return;
  const m=SC.items[scMod(a,n)];
  if(act._f===m.id)return;
  const full=prepareFull(m);
  if(!full)return;
  full.decoded.then(ok=>{
    if(!ok&&predicted===full)cancelPrediction();
    if(!ok||predicted!==full||!act.isConnected||+act.dataset.a!==a||Math.round(SC.pos)!==a||
       SC.drag||SC.goal!=null||SC.items[SC.i]!==m||covers[m.id]!==full.data)return;
    act.art.src=full.url;
    act._f=m.id
  })
}

(() => {
  const st=$('#sc_stage');
  const threshold=6;
  let suppressUntil=0;

  st.addEventListener('pointerdown',e => {
    if(!SC.step||SC.n<2||SC.dn||!e.isPrimary||e.button!==0||e.target.closest('[data-sc],.sccapbox'))return;
    suppressUntil=0;
    SC.dn={x:e.clientX,y:e.clientY,id:e.pointerId,mv:false,gesture:shelfMotion.gesture()}
  },{passive:true});

  function sample(d,e){
    SC.pos=d.p0-(e.clientX-d.anchor)/SC.step;
    d.gesture.add(SC.pos,e.timeStamp)
  }

  st.addEventListener('pointermove',e => {
    const d=SC.dn;
    if(!d||e.pointerId!==d.id)return;
    if(!d.mv){
      const dx=e.clientX-d.x,dy=e.clientY-d.y;
      if(Math.max(Math.abs(dx),Math.abs(dy))<threshold)return;
      if(Math.abs(dy)>=Math.abs(dx)){SC.dn=null;return}
      clearTimeout(SC.wt);
      d.mv=SC.drag=true;
      SC.goal=null;
      SC.vel=0;
      d.p0=SC.pos;
      // Include travel beyond the dead zone even on the first move.
      d.anchor=d.x+Math.sign(dx)*threshold;
      try{st.setPointerCapture(e.pointerId)}catch(_){}
    }
    SC.hold=Date.now()+8000;
    sample(d,e);
    scKick()
  },{passive:true});

  function land(v){
    SC.vel=v;
    scTo(Math.round(SC.pos+v*.18))
  }
  function up(e){
    // Touch capture moves from the cover to the stage on the first drag.
    if(e.type==='lostpointercapture'&&e.target!==st)return;
    const d=SC.dn;
    if(!d||e.pointerId!==d.id)return;
    SC.dn=null;
    if(!d.mv)return;
    suppressUntil=performance.now()+60;
    let v=0;
    // Cancellations and pauses settle locally, without a phantom fling.
    if(e.type==='pointerup'){
      v=d.gesture.speed(e.timeStamp);
      sample(d,e)
    }
    land(Math.max(-14,Math.min(14,v)))
  }
  // A mouse can leave the stage before crossing the drag threshold.
  for(const type of ['pointerup','pointercancel'])addEventListener(type,up,true);
  st.addEventListener('lostpointercapture',up);
  function interrupt(){
    if(SC.dn)up({pointerId:SC.dn.id});
    if(SC.drag)land(0)
  }
  addEventListener('blur',interrupt);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt()});

  st.addEventListener('click',e=>{
    if(e.detail&&performance.now()<suppressUntil){
      e.stopImmediatePropagation();
      e.preventDefault()
    }
  },true);

  st.addEventListener('wheel',e=>{
    if(!SC.step||SC.n<2||SC.dn||e.ctrlKey||Math.abs(e.deltaX)<=Math.abs(e.deltaY))return;
    e.preventDefault();
    SC.goal=null;
    SC.vel=0;
    SC.drag=true;
    const unit=e.deltaMode===1?16:e.deltaMode===2?SC.step:1;
    SC.pos+=e.deltaX*unit/SC.step*.9;
    SC.hold=Date.now()+8000;
    scKick();
    clearTimeout(SC.wt);
    SC.wt=setTimeout(()=>land(0),120)
  },{passive:false})
})();
/* ---- Showcase palette + generated backgrounds ---- */

const scLs=(k,v) => {
  try {
    if(v===undefined) return localStorage.getItem('shelf.'+k);
    localStorage.setItem('shelf.'+k,v)
  } catch(e) {
    if(v!==undefined) saveFailed('a showcase setting',e);
    return null
  }
};

const scJ=(k,d) => {
  try {
    return JSON.parse(scLs(k))||d
  } catch(e) {
    return d
  }
};

const SC_VALID_TPL=[5,6,7,8,11,13,14,16,20,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37];
const SCP={ tpl: SC_VALID_TPL.includes(+scLs('sc.tpl'))? +scLs('sc.tpl'):13,pal: scJ('sc.pal2',{}),tok: null };
SCP.rg=scJ('sc.rg',{});
SCP.ov=scJ('sc.ov',{});

const scImg=src => new Promise((ok,no) => {
  const im=new Image();
  if(!/^(data|blob):/.test(src)) im.crossOrigin='anonymous';
  im.onload=() => ok(im);
  im.onerror=no;
  im.src=src
});

async function scPaletteFromUrl(src) {
  const im=await scImg(src),k=Math.min(1,64/Math.max(im.width,im.height)),w=Math.max(1,Math.round(im.width*k)),h=Math.max(1,Math.round(im.height*k)),c=document.createElement('canvas');
  c.width=w;
  c.height=h;
  const x=c.getContext('2d',{ willReadFrequently: true });
  x.drawImage(im,0,0,w,h);
  const p=scFromPixels(x.getImageData(0,0,w,h).data);
  c.width=c.height=0;
  if(!p) throw new Error('blank read');
  return p
}

window.scPaletteFromUrl=scPaletteFromUrl;

// One lighting layer follows the resting slot. Never clone the artwork.
let scLiving=scLs('sc.living')==='on',scLit;
function clearPanelLights(){
  scLit?.layer.remove();
  scLit?.spill.remove();
  scLit=null;
}
function updatePanelLights(){
  const info=$('#panelInfo'),m=scCurrent();
  $('#panelAuto').setAttribute('aria-checked',String(scLiving));
  if(!scLiving||!scInView||!m||SC.manage||SC.drag||SC.goal!=null){
    clearPanelLights();
    info.textContent=!scLiving?'Light up bright details in Showcase artwork.':
      SC.manage?'Paused while managing images.':'Waiting for the centred image.';
    return;
  }
  const slot=SC.el?.[scMod(Math.round(SC.pos),SC.S)];
  const lights=SCP.pal[m.id]?.focal?.lights;
  if(!slot||!slot._on||+slot.dataset.i!==SC.i||!lights){
    clearPanelLights();
    info.textContent=scPendingPalettes.has(m.id+':'+scPrefs.key)?'Looking for light sources…':'Waiting for image analysis.';
    return;
  }
  if(scLit?.slot===slot&&scLit.lights===lights&&scLit.width===SC.wd[SC.i]&&scLit.height===SC.AH)return;
  clearPanelLights();
  // Mirror object-fit: cover, including the centre crop on narrow screens.
  const width=SC.wd[SC.i],height=SC.AH,scale=Math.max(width/m.w,height/m.h);
  const layer=document.createElement('div');
  const spill=document.createElement('div');
  spill.className='panel-spill';
  spill.setAttribute('aria-hidden','true');
  layer.className='panel-lights';
  layer.setAttribute('aria-hidden','true');
  let count=0;
  for(const light of lights){
    const x=width/2+(light.x-.5)*m.w*scale,y=height/2+(light.y-.5)*m.h*scale;
    if(x<0||x>width||y<0||y>height)continue;
    const node=document.createElement('span');
    const size=Math.min(height*.74,Math.min(m.w,m.h)*scale*light.r*7);
    Object.assign(node.style,{left:x+'px',top:y+'px',width:size+'px',height:size+'px'});
    node.style.setProperty('--lamp',light.rgb.join(','));
    node.style.setProperty('--strength',Math.min(.74,light.power/115));
    node.style.setProperty('--cycle',(3.6+count*.87+light.x)+'s');
    // Cast the strongest visible source behind the picture, towards
    // the closest rim. Only opacity animates on this prepainted layer.
    if(!count){
      spill.style.setProperty('--lamp',light.rgb.join(','));
      spill.style.setProperty('--cycle',node.style.getPropertyValue('--cycle'));
      spill.style.setProperty('--dx',((x/width-.5)*24)+'px');
      spill.style.setProperty('--dy',((y/height-.5)*24)+'px');
    }
    layer.append(node);
    count++;
  }
  info.textContent=count?count+(count===1?' light source':' light sources')+' in view':
    lights.length?'Light sources outside the crop.':'No distinct light sources detected.';
  if(count){
    slot.prepend(spill);
    slot.append(layer);
    scLit={slot,layer,spill,lights,width,height};
  }
}

const scAtmos={enabled:scLs('sc.atmos')==='on',manual:SCP.tpl,scene:null};
const scCurrent=()=>SC.items[SC.i];
const scCustom=id=>SCP.ov[id]||SCP.rg[id]?.p;
const scSource=id=>covers[id]||covers[id+'m']||covers[id+'t'];
const scPendingPalettes=new Map();
let scWorker,scIdle,scQueue=Promise.resolve(),scPendingCount=0;
function scReadPreferences(){
  function get(key){
    try{return localStorage.getItem('focal-'+key)}catch{return null}
  }
  function json(key){
    try{return JSON.parse(get(key))}catch{return null}
  }
  const history=json('lessons-v1');
  const updates=get('personal')!=='off'&&Array.isArray(history)?history.map(x=>x?.update)
    .filter(a=>Array.isArray(a)&&a.length===6&&a.every(Number.isFinite)):[];
  const settings={weights:json('weights'),adaptive:get('adaptive')!=='off',updates};
  const value=JSON.stringify(settings);
  let key=0;
  for(let i=0;i<value.length;i++)key=Math.imul(key,31)+value.charCodeAt(i)|0;
  return {settings,key:'12-at2-'+key};
}
let scPrefs=scReadPreferences();
function scRunWorker(src,settings){
  clearTimeout(scIdle);
  const worker=scWorker??=new Worker('./js/focal-worker.js?v=166',{type:'module'});
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(fail,30000);
    function fail(){
      clearTimeout(timer);
      worker.terminate();scWorker=null;
      reject(new Error('Focal unavailable'));
    }
    worker.onerror=fail;
    worker.onmessage=async({data})=>{
      if(data.error)return fail();
      if(data.sample){
        // Older browsers can still perform all scoring off the main thread.
        try{
          const im=await scImg(src),scale=Math.min(1,420/Math.max(im.width,im.height));
          if(scWorker!==worker)return;
          const c=document.createElement('canvas');
          c.width=Math.max(1,Math.round(im.width*scale));c.height=Math.max(1,Math.round(im.height*scale));
          const ctx=c.getContext('2d');
          ctx.drawImage(im,0,0,c.width,c.height);
          const pixels=ctx.getImageData(0,0,c.width,c.height).data;
          worker.postMessage({pixels,w:c.width,h:c.height,settings},[pixels.buffer]);
        }catch{if(scWorker===worker)fail()}
        return;
      }
      clearTimeout(timer);
      worker.onmessage=worker.onerror=null;
      scIdle=setTimeout(()=>{worker.terminate();scWorker=null},20000);
      resolve(data);
    };
    worker.postMessage({src,settings});
  });
}
function scSaveCache(){
  const ids=new Set(scAll().map(x=>x.id));
  for(const key of Object.keys(SCP.pal))if(!ids.has(key))delete SCP.pal[key];
  scLs('sc.pal2',JSON.stringify(SCP.pal));
}
function scPalette(m,force=false,replace=false){
  const id=m.id,prefs=scPrefs,old=SCP.pal[id];
  const prior=scCustom(id);
  if(prior&&!replace&&!scAtmos.enabled&&!scLiving)return Promise.resolve(prior);
  if(!force&&old?.focal?.key===prefs.key&&(!scLiving||old.focal.lights))return Promise.resolve(old);
  const token=id+':'+prefs.key;
  if(scPendingPalettes.has(token))return scPendingPalettes.get(token);
  // One decode at a time. Queued work retains only IDs, never decoded bitmaps.
  const job=scQueue.then(async()=>{
    const src=scSource(id);
    if(!src||scCustom(id)!==prior||scPrefs.key!==prefs.key)return;
    let next;
    try{
      const {roles,...info}=await scRunWorker(src,prefs.settings);
      next={...roles,focal:{...info,key:prefs.key}};
    }catch{
      if(force)throw new Error('Focal unavailable');
      if(old)return old;
      next=await scPaletteFromUrl(covers[id+'t']||src);
    }
    if(scPrefs.key!==prefs.key||scSource(id)!==src||scCustom(id)!==prior||!scAll().some(x=>x.id===id))return;
    if(replace){
      delete SCP.ov[id];delete SCP.rg[id];
      scLs('sc.ov',JSON.stringify(SCP.ov));
      scLs('sc.rg',JSON.stringify(SCP.rg));
    }
    SCP.pal[id]=next;
    scSaveCache();
    return next;
  }).finally(()=>{
    scPendingPalettes.delete(token);
    scUpdatePanel();
  });
  scQueue=job.catch(()=>{});
  scPendingPalettes.set(token,job);
  scUpdatePanel();
  return job;
}

async function scBatch(items,force=false,replace=false){
  let skipped=0,failed=0;
  scPendingCount+=items.length;
  for(const m of items){
    scUpdatePanel();
    try{
      if(!replace&&scCustom(m.id)){skipped++;continue}
      const p=await scPalette(m,force,replace);
      if(!p?.focal||p.focal.key!==scPrefs.key)failed++;
      if(scCurrent()?.id===m.id&&!SC.drag&&SC.goal==null&&p&&p!==SCP.cur)scApply(scCustom(m.id)||p);
    }catch{failed++}
    finally{scPendingCount--;scUpdatePanel()}
  }
  $('#focalProgress').textContent=(items.length-skipped-failed)+' analysed · '+skipped+' custom kept'+(failed?' · '+failed+' unavailable':'');
}
/* templates */

const svgUri=s => 'data:image/svg+xml,'+encodeURIComponent(s);


const WISP_D=['M-60 330C180 110 380 400 640 210S960 40 1080 120','M-60 360C220 190 420 410 700 250S980 110 1080 170'];

const wispUri=c => svgUri(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1000 400' preserveAspectRatio='none'><defs><filter id='b' x='-20%' y='-20%' width='140%' height='140%'><feGaussianBlur stdDeviation='12'/></filter></defs><g filter='url(#b)' fill='none' stroke='${c}' stroke-linecap='round' opacity='.55'><path d='${WISP_D[0]}' stroke-width='16'/><path d='${WISP_D[1]}' stroke-width='5'/></g></svg>`);

const WISP=`<svg class="wisp" viewBox="0 0 1000 400" preserveAspectRatio="none" aria-hidden="true"><path d="${WISP_D[0]}" stroke-width="16"/><path d="${WISP_D[1]}" stroke-width="5" opacity=".6"/></svg>`;

/* Sky: swirling cloud look. Three self-contained SVG layers (palette-neutral white rims, black shading, stars) blended over palette-coloured gradients. */
const skyArm=(cx,cy,R,ph,turns) => {
  let d='';
  for(let i=0;i<=64;i++) {
    const t=i/64,a=ph+t*turns*6.2832,r=R*Math.pow(1-t,.85)+5;
    d+=(i? 'L':'M')+(cx+r*Math.cos(a)).toFixed(1)+' '+(cy+r*.8*Math.sin(a)).toFixed(1)
  }
  return d
};

const skyArms=(cx,cy,R,n,off,sw,op,col) => Array.from({ length: n },(_,k) => `<path d='${skyArm(cx,cy,R,off+k*6.2832/n,1.15)}' stroke='${col}' stroke-width='${sw}' stroke-opacity='${op}'/>`).join('');

const SKY_HEAD="<svg xmlns='http://www.w3.org/2000/svg' width='1400' height='700' viewBox='0 0 1400 700'>";

const SKY_RIM=svgUri(SKY_HEAD+`<defs><filter id='w' x='0' y='0' width='100%' height='100%' color-interpolation-filters='sRGB'><feTurbulence type='fractalNoise' baseFrequency='.0024 .0075' numOctaves='3' seed='4' stitchTiles='stitch' result='wp'/><feTurbulence type='fractalNoise' baseFrequency='.0032 .011' numOctaves='3' seed='11' stitchTiles='stitch' result='nz'/><feDisplacementMap in='nz' in2='wp' scale='300' xChannelSelector='R' yChannelSelector='G' result='d'/><feColorMatrix in='d' values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 2.6 0 0 0 -1.15'/><feGaussianBlur stdDeviation='9'/></filter><filter id='e' x='0' y='0' width='100%' height='100%' color-interpolation-filters='sRGB'><feTurbulence type='fractalNoise' baseFrequency='.0024 .0075' numOctaves='3' seed='4' stitchTiles='stitch' result='wp'/><feTurbulence type='fractalNoise' baseFrequency='.0032 .011' numOctaves='3' seed='11' stitchTiles='stitch' result='nz'/><feDisplacementMap in='nz' in2='wp' scale='300' xChannelSelector='R' yChannelSelector='G' result='d'/><feColorMatrix in='d' values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 1 0 0 0 0' result='a'/><feComponentTransfer in='a' result='b'><feFuncA type='table' tableValues='0 0 0 0 .3 1 .3 0 0 0 0'/></feComponentTransfer><feTurbulence type='fractalNoise' baseFrequency='.0035 .005' numOctaves='1' seed='2' stitchTiles='stitch' result='pt'/><feColorMatrix in='pt' values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 5 0 0 0 -3.1' result='pm'/><feComposite in='b' in2='pm' operator='in'/><feGaussianBlur stdDeviation='1.6'/></filter></defs><rect width='100%' height='100%' filter='url(#w)' opacity='.14'/><rect width='100%' height='100%' filter='url(#e)' opacity='.9'/></svg>`);

const SKY_SHADE=svgUri(SKY_HEAD+`<defs><filter id='s' x='0' y='0' width='100%' height='100%' color-interpolation-filters='sRGB'><feTurbulence type='fractalNoise' baseFrequency='.0016 .0048' numOctaves='3' seed='21' stitchTiles='stitch' result='w'/><feTurbulence type='fractalNoise' baseFrequency='.0026 .0072' numOctaves='2' seed='14' stitchTiles='stitch' result='n'/><feDisplacementMap in='n' in2='w' scale='320' xChannelSelector='R' yChannelSelector='G' result='d'/><feColorMatrix in='d' values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 2 0 0 0 -.85'/><feGaussianBlur stdDeviation='14'/></filter><filter id='u' x='-30%' y='-30%' width='160%' height='160%'><feGaussianBlur stdDeviation='26' result='b'/><feTurbulence type='fractalNoise' baseFrequency='.008' numOctaves='2' seed='6' result='t'/><feDisplacementMap in='b' in2='t' scale='70' xChannelSelector='R' yChannelSelector='G'/></filter></defs><rect width='100%' height='100%' filter='url(#s)' opacity='.12'/><g fill='none' stroke-linecap='round' filter='url(#u)'>${skyArms(1010,300,300,4,.6,70,.06,'#000')}</g></svg>`);

const SKY_STARS=svgUri(SKY_HEAD+"<defs><filter id='t' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='.55' numOctaves='1' seed='8' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 90 0 0 0 -72'/></filter><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='.3' stop-color='#fff'/><stop offset='.75' stop-color='#000'/></linearGradient><mask id='m'><rect width='100%' height='100%' fill='url(#g)'/></mask></defs><rect width='100%' height='100%' filter='url(#t)' mask='url(#m)'/></svg>");

const SKY_KF='@keyframes scsky{from{background-position:34% 45%,38% 45%,0 0,66% 45%,0 0,0 0}to{background-position:66% 45%,62% 45%,0 0,34% 45%,0 0,0 0}}';


const SCT={
  5: { css: 'var(--sk-stars,url("'+SKY_STARS+'")),var(--sk-rim,url("'+SKY_RIM+'")),radial-gradient(circle min(60vmax,430px) at 27% 70%,#fff 0,color-mix(in srgb,var(--color-highlight) 90%,#fff) 2.5%,color-mix(in srgb,var(--color-highlight) 70%,transparent) 7%,color-mix(in srgb,var(--color-highlight) 35%,transparent) 22%,transparent 46%),var(--sk-shade,url("'+SKY_SHADE+'")),radial-gradient(ellipse 60% 60% at 82% 22%,color-mix(in srgb,var(--color-primary) 90%,#000) 0,transparent 70%),linear-gradient(180deg,color-mix(in srgb,var(--color-primary) 85%,#000) 0%,var(--color-primary) 30%,color-mix(in srgb,var(--color-primary) 60%,var(--color-accent)) 55%,var(--color-accent) 80%,color-mix(in srgb,var(--color-accent) 80%,#000) 100%)',x: 'background-size:cover,cover,auto,cover,auto,auto;background-repeat:no-repeat;background-position:34% 45%,38% 45%,0 0,66% 45%,0 0,0 0;background-blend-mode:screen,screen,normal,multiply,normal,normal;animation:scsky 90s ease-in-out infinite alternate;' },
  6: { css: 'linear-gradient(180deg,color-mix(in srgb,var(--color-primary) 48%,#07111d) 0%,color-mix(in srgb,var(--color-secondary) 55%,#101b29) 52%,color-mix(in srgb,var(--bg-base) 82%,#03080f) 100%)',x: 'background-size:100% 100%;background-repeat:no-repeat;background-position:center;' },
  7: { css: 'var(--bg-base)' },
  8: { css: 'var(--bg-base)' },
  13: { css: 'linear-gradient(#020204,color-mix(in srgb,var(--color-primary) 42%,#000))' },
  14: { css: 'color-mix(in srgb,var(--bg-base) 20%,#000)' },
  11: { css: 'var(--bg-base)' },
  20: { css: 'radial-gradient(ellipse at 30% 70%,var(--color-highlight),var(--color-secondary) 22%,var(--color-accent) 48%,var(--bg-base))' },
  26: { css: 'url("assets/starwater.jpg?v=2") center/cover no-repeat' },
  16: { css: 'url("assets/kame-pastel.webp") center/cover no-repeat' },
  23: { css: 'url("assets/shrine-bay.jpg") center/cover no-repeat' },
  24: { css: 'url("assets/sky-arch.jpg") center/cover no-repeat' },
  25: { css: 'url("assets/lantern-ridge.jpg") center/cover no-repeat' },
  27: { css: 'radial-gradient(ellipse at 50% 95%,color-mix(in srgb,var(--color-accent) 42%,transparent),transparent 58%),linear-gradient(180deg,color-mix(in srgb,var(--bg-base) 88%,#000),color-mix(in srgb,var(--color-primary) 35%,#090507))' },
  28: { css: 'radial-gradient(ellipse at 45% 40%,color-mix(in srgb,var(--color-accent) 32%,transparent),transparent 60%),linear-gradient(160deg,color-mix(in srgb,var(--color-primary) 65%,#04121b),color-mix(in srgb,var(--bg-base) 88%,#000))' },
  29: { css: 'radial-gradient(circle at 50% 50%,#030306 16%,color-mix(in srgb,var(--color-highlight) 58%,transparent) 18%,color-mix(in srgb,var(--color-accent) 42%,transparent) 26%,color-mix(in srgb,var(--color-primary) 24%,transparent) 42%,var(--bg-base) 68%)' },
  30: { css: 'url("assets/bamboo-rain.jpg") center/cover no-repeat' },
  31: { css: 'url("assets/conservatory.jpg") center/cover no-repeat' },
  32: { css: 'url("assets/tide-pool.jpg") center/cover no-repeat' },
  33: { css: 'url("assets/astral-blade.webp") center/cover no-repeat' },
  34: { css: 'url("assets/desert-dunes.webp") center/cover no-repeat' },
  35: { css: 'url("assets/glacial-ice.webp") center/cover no-repeat' },
  36: { css: 'url("assets/spirit-archive.webp") center/cover no-repeat' },
  37: { css: 'url("assets/obsidian-glass.webp") center/cover no-repeat' }
};

(() => {
  const s=document.createElement('style');
  s.textContent=Object.entries(SCT).map(([k,t]) => `.sctb[data-t="${k}"]:not([data-live]){background:${t.css};${t.x||''}}`).join('')+SKY_KF;
  document.head.appendChild(s)
})();

/* Bake the sky layers to small bitmaps once (iPad Safari then scrolls cheap bitmaps instead of re-running SVG filters). Falls back to the inline SVGs if anything fails. */
(() => {
  const bake=(uri,w,h) => new Promise(res => {
    const im=new Image();
    im.onload=() => {
      try {
        const c=document.createElement('canvas'),x=c.getContext('2d');
        c.width=w;c.height=h;
        x.drawImage(im,0,0,w,h);
        const d=x.getImageData(0,0,w,h).data;
        let a=0;
        for(let i=3;i<d.length;i+=64) a+=d[i];
        if(!a) return res(null);
        c.toBlob(b => res(b? URL.createObjectURL(b):null),'image/png')
      } catch(e) { res(null) }
    };
    im.onerror=() => res(null);
    im.src=uri
  });
  const go=async () => {
    for(const [k,u] of [['--sk-rim',SKY_RIM],['--sk-shade',SKY_SHADE],['--sk-stars',SKY_STARS]]) {
      const b=await bake(u,1600,800);
      if(b) document.documentElement.style.setProperty(k,'url("'+b+'")')
    }
  };
  /* Only bake when the Sky template is in use (it cost ~0.6s of main-thread time on every launch). */
  let baked=false;
  window.skyBake=() => {
    if(baked)return;
    (window.requestIdleCallback||(f => setTimeout(f,400)))(()=>{
      if(baked||SCP.tpl!==5||document.querySelector('#sc_bg[data-live],#pgbg[data-live]'))return;
      baked=true;
      go()
    })
  };
  if(SCP.tpl===5) window.skyBake()
})();
const scCr=(a,b)=>{const x=scRel(a),y=scRel(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
/* apply */

/* Other modules react to showcase changes by subscribing here, instead of overwriting scApply/scSetTpl.
   Listeners run in subscription (file load) order; one failing does not stop the rest. */
const scListeners=[];
function scOnChange(fn) { scListeners.push(fn) }
function scNotify() { for(const fn of scListeners) { try { fn() } catch(e) { console.error('Showcase listener failed',e) } } }

function scApply(p) {
  if(p) scApplyPalette(p);
  if(scAtmos.enabled){
    scAtmos.scene=SCP.pal[scCurrent()?.id]?.focal?.scene||null;
    const raw=scAtmos.scene?.tpl;
    const effect=SC_VALID_TPL.includes(raw)?raw:scAtmos.manual;
    if(effect!==SCP.tpl)return scSetTpl(effect,false);
  }
  scNotify()
}

function scApplyPalette(p) {
  SCP.cur=p;
  const T=SCP.tok=scTokens(p),r=$('#sc');
  for(const k in T) r.style.setProperty(k,T[k]);

  const lab={ primary: 'Primary',secondary: 'Secondary',accent: 'Accent',highlight: 'Highlight' };

  $('#sc_sw').innerHTML=[...Object.keys(lab).map(k => [lab[k],p[k]]),['Base',T['--bg-base']]].map(([n,h]) => `<button type="button" data-hex="${h}" style="background:${h};color:${p.base?scInk(h):scText(h)}" aria-label="Copy ${n} ${h}"><span>${n}</span><b>${h.toUpperCase()}</b></button>`).join('');

  scLs('sc.last',JSON.stringify(p));
  scUpdatePanel()
}

// Only commit the resting card. A new gesture may start while its thumbnail decodes.
const scProfiles={accent:'Compact accent',glow:'Concentrated light',band:'Horizontal light band',
  muted:'Muted tones',fields:'Broad colour fields',uniform:'Single shade',balanced:'Mixed composition'};
function scUpdatePanel(){
  if(scLiving)updatePanelLights();
  const id=scCurrent()?.id;
  if(!id)return;
  const custom=scCustom(id),p=custom||SCP.pal[id],meta=p?.focal;
  const busy=scPendingPalettes.has(id+':'+scPrefs.key);
  $('#focalMode').textContent=custom?'Custom':busy?'Analysing…':meta?.personal?'Personal':meta?.adaptive?'Adaptive':meta?'Fixed':'Standard';
  $('#focalDetail').textContent=custom?'Your saved colours are protected.':
    busy?'Keeping the current colours while Focal works.':
    meta?.key===scPrefs.key?(scProfiles[meta.profile]||'Mixed composition')+' · '+(5-meta.generated.length)+' sampled · '+meta.generated.length+' generated':
    'Focal unavailable or out of date. Retry when online.';
  $('#focalRetry').textContent=custom?'Use automatic':'Reanalyse';
  $('#focalOpen').disabled=!window.BroadcastChannel;
  $('#focalRetry').disabled=busy||!!scPendingCount;
  $('#focalAll').disabled=!!scPendingCount;
  if(scPendingCount)$('#focalProgress').textContent=scPendingCount+' remaining';
}
function scTheme(m){
  if(!m)return;
  const id=m.id;
  function apply(p){
    if(!p||SC.drag||SC.goal!=null||scCurrent()?.id!==id)return;
    if(p!==SCP.cur||(scAtmos.enabled&&scAtmos.scene!==(SCP.pal[id]?.focal?.scene||null)))scApply(p);
    scUpdatePanel();
  }
  apply(scCustom(id)||SCP.pal[id]);
  scPalette(m).then(()=>apply(scCustom(id)||SCP.pal[id])).catch(scUpdatePanel);
}
// The background picker is also the registry of scenes that require artwork.
function scNeedsArtwork(n) {
  const id=Number(n);
  return !!document.querySelector(`#sc_backgrounds [data-tp="${id}"],#sc_tabs [data-artwork][data-tp="${id}"]`);
}
function scSetTpl(n,fade) {
  // Keep the online preference intact while temporarily showing Sky.
  const fallback=!navigator.onLine&&scNeedsArtwork(n);
  if(fallback)n=5;
  SCP.tpl=n;
  if(n===5&&window.skyBake) skyBake();
  if(!scAtmos.enabled&&!fallback){scAtmos.manual=n;scLs('sc.tpl',String(n))}
  for(const e of [$('#sc_bg'),$('#sc_mock')]) {
    e.dataset.t=n;
    if(fade&&e.animate) e.animate([{ opacity: .15 },{ opacity: 1 }],{ duration: 800,easing: 'ease' })
  }

  document.querySelectorAll('#sc_tabs button,#sc_backgrounds button').forEach(b => b.setAttribute('aria-pressed',+b.dataset.tp===n));
  scNotify()
}

function scExport() {
  const T=SCP.tok;
  if(!T) return '';
  const t=SCT[SCP.tpl],q=s => s.replace(/\n$/,'');

  return q(`:root {\n${Object.entries(T).map(([k,v]) => `  ${k}: ${v};`).join('\n')}\n}\n\n/* Put your content inside .hero-bg. */\n.hero-bg {\n  position: relative;\n  isolation: isolate;\n  overflow: hidden;\n  color: var(--text-primary);\n  background-color: var(--bg-base);\n  background: ${t.css};\n${t.x? '  '+t.x.split(';').filter(Boolean).join(';\n  ')+';\n':''}}\n.hero-bg > * { position: relative; z-index: 1; }\n${false? `.hero-bg::after {\n  content: "";\n  position: absolute;\n  inset: 0;\n  z-index: 0;\n  pointer-events: none;\n  mix-blend-mode: screen;\n  background: url("${wispUri(T['--color-highlight'])}") center / 100% 100% no-repeat;\n}\n`:''}`)
}

async function scCopy(txt,done) {
  try {
    await navigator.clipboard.writeText(txt)
  } catch(e) {
    const a=document.createElement('textarea');
    a.value=txt;
    a.style.cssText='position:fixed;opacity:0';
    document.body.appendChild(a);
    a.select();
    try {
      document.execCommand('copy')
    } catch(_) { }
    a.remove()
  }
  done&&done()
}

(() => {
  // Only accept colour values. Previewing never writes to the Showcase.
  const panel=$('#focalPanel'),preview=$('#focalPreview'),status=$('#focalStatus');
  const apply=$('#focalApply'),file=$('#focalFile');
  let pending=null;
  function previewTheme(data){
    const roles=['primary','secondary','accent','highlight','base'];
    pending=null;
    apply.disabled=preview.hidden=true;
    if(!data||!roles.every(k=>typeof data[k]==='string'&&/^#[0-9a-f]{6}$/i.test(data[k]))){
      status.textContent='Send a palette from Focal or import its exported JSON file.';
      return;
    }
    pending=Object.fromEntries(roles.map(k=>[k,data[k]]));
    const p=pending,tokens=scTokens(p);
    preview.style.background='radial-gradient(ellipse at 90% 20%,'+p.primary+',transparent 65%),linear-gradient(130deg,'+p.base+','+p.secondary+')';
    Object.assign(preview.firstElementChild.style,{background:p.base,color:p.highlight});
    Object.assign(preview.querySelector('span').style,{background:p.accent,color:tokens['--text-on-accent']});
    status.textContent='Preview only. Applying replaces colour edits for the current image.';
    apply.disabled=preview.hidden=false;
  }
  function readTheme(){
    try{previewTheme(JSON.parse(localStorage.getItem('focal-theme-v1')))}
    catch{previewTheme(null)}
  }
  panel.addEventListener('toggle',()=>{if(panel.open)readTheme()});
  window.addEventListener('storage',e=>{
    if(panel.open&&e.key==='focal-theme-v1')readTheme();
  });
  $('#focalLoad').onclick=()=>file.click();
  file.onchange=async()=>{
    const selected=file.files[0];
    file.value='';
    if(!selected)return;
    previewTheme(null);
    try{
      if(selected.size<1000000)previewTheme(JSON.parse(await selected.text()).theme?.roles);
    }catch{}
    if(!pending)status.textContent='Choose a Focal JSON export with all five colour roles.';
  };
  apply.onclick=()=>{
    if(!pending||!scCurrent()||SC.drag||SC.goal!=null){
      status.textContent='Wait for a Showcase image to settle and try again.';
      return;
    }
    SCP.ov[scCurrent().id]={...pending};
    scLs('sc.ov',JSON.stringify(SCP.ov));
    scApply(SCP.ov[scCurrent().id]);
    status.textContent='Applied. Choose Use automatic to restore Focal analysis.';
  };
  $('#focalRetry').onclick=async()=>{
    const m=scCurrent();
    if(!m||SC.drag||SC.goal!=null)return;
    const id=m.id;
    const replace=!!scCustom(id);
    if(replace&&!confirm('Replace this image’s saved palette or region with automatic colours?'))return;
    await scBatch([m],true,replace);
  };
  $('#focalAll').onclick=()=>scBatch(scAll(),true);
  $('#focalOpen').onclick=()=>{
    const current=scCurrent(),src=current&&scSource(current.id);
    if(!src||SC.drag||SC.goal!=null)return;
    const channelId=Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join('');
    const channel=new BroadcastChannel('focal-'+channelId);
    const timeout=setTimeout(()=>channel.close(),60000);
    channel.onmessage=({data})=>{
      if(data!=='ready')return;
      channel.postMessage(src);
      channel.close();clearTimeout(timeout);
    };
    window.open('../Colour-extraction-test/?v=12#showcase='+channelId,'_blank','noopener');
  };
  function refreshPreferences(){
    const next=scReadPreferences();
    if(next.key===scPrefs.key)return;
    scPrefs=next;
    $('#focalProgress').textContent='';
    scTheme(scCurrent());
  }
  window.addEventListener('storage',e=>{if(!e.key||e.key.startsWith('focal-'))refreshPreferences()});
  window.addEventListener('focus',refreshPreferences);
  $('#sc_studio').addEventListener('toggle',()=>{
    if($('#sc_studio').open){SC.hold=Date.now()+8000;scUpdatePanel()}
  });
})();

(() => {
  for(const id of ['#sc_bg','#sc_mock']) $(id).insertAdjacentHTML('afterbegin',WISP);

  $('#panelAuto').onclick=()=>{
    scLiving=!scLiving;
    scLs('sc.living',scLiving?'on':'off');
    updatePanelLights();
    if(scLiving)scTheme(scCurrent());
  };
  $('#sceneAuto').onclick=()=>{
    scAtmos.enabled=!scAtmos.enabled;
    scLs('sc.atmos',scAtmos.enabled?'on':'off');
    scAtmos.scene=null;
    if(!scAtmos.enabled)scSetTpl(scAtmos.manual,false);
    else {scNotify();scTheme(scCurrent())}
  };
  function updateConnection(){
    for(const b of document.querySelectorAll('#sc_backgrounds [data-tp],#sc_tabs [data-artwork]')){
      b.disabled=!navigator.onLine;
      b.title=b.disabled?'Available online':'';
    }
    const choice=SC_VALID_TPL.includes(scAtmos.scene?.tpl)?scAtmos.scene.tpl:scAtmos.manual;
    if(scNeedsArtwork(choice))scSetTpl(choice,false);
  }
  addEventListener('online',updateConnection);
  addEventListener('offline',updateConnection);
  scSetTpl(SCP.tpl,false);
  if(!navigator.onLine)updateConnection();
  const last=scJ('sc.last',null);
  if(last&&last.primary) scApply(last);

  $('#sc_backgrounds').onclick=$('#sc_tabs').onclick=e => {
    const b=e.target.closest('[data-tp]');
    if(b&&!b.disabled&&(+b.dataset.tp!==SCP.tpl||(!scAtmos.enabled&&scAtmos.manual!==SCP.tpl))) scSetTpl(+b.dataset.tp,true)
  };

  $('#sc_sw').onclick=e => {
    const b=e.target.closest('[data-hex]');
    if(!b) return;
    const v=b.querySelector('b'),o=v.textContent;
    scCopy(b.dataset.hex,() => {
      v.textContent='Copied';
      setTimeout(() => v.textContent=o,1100)
    })
  };

  $('#sc_css').onclick=e => {
    const b=e.currentTarget,css=scExport();
    if(!css) return;
    scCopy(css,() => {
      b.textContent='Copied';
      setTimeout(() => b.textContent='Copy production CSS',1400)
    })
  };

  const sec=$('#sc'),hasF=e => [...(e.dataTransfer?.types||[])].includes('Files');

  ['dragenter','dragover'].forEach(t => sec.addEventListener(t,e => {
    if(hasF(e)) {
      e.preventDefault();
      sec.classList.add('dz')
    }
  }));

  sec.addEventListener('dragleave',e => {
    if(!sec.contains(e.relatedTarget)) sec.classList.remove('dz')
  });

  sec.addEventListener('drop',e => {
    if(!hasF(e)) return;
    e.preventDefault();
    sec.classList.remove('dz');
    window.scAdd&&window.scAdd([...e.dataTransfer.files].filter(f => f.type.startsWith('image/')))
  })
})();

(() => {
  const st=$('#sc_stage'),fi=$('#sc_f');
  addEventListener('resize',() => {
    if(SC.n&&st.clientWidth&&st.clientWidth!==SC.w) scLay()
  });
  if(window.ResizeObserver){
    let scRaf=0;
    new ResizeObserver(() => {
      if(!scRaf) scRaf=requestAnimationFrame(()=>{scRaf=0;if(SC.n&&st.clientWidth&&st.clientWidth!==SC.w) scLay(false)});
    }).observe(st);
  }

  ['pointerdown','touchstart','wheel'].forEach(t => st.addEventListener(t,() => {
    SC.hold=Date.now()+8000;
    SC.tgt=null
  },{ passive: true }));



  st.addEventListener('mouseenter',() => SC.hold=Date.now()+8000);
  st.addEventListener('focusin',() => SC.hold=Date.now()+8000);

  st.addEventListener('keydown',e => {
    if(e.target.closest('.sccapbox')||e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault();
      SC.hold=Date.now()+8000;
      scGo(e.key==='ArrowRight'?1:-1)
    }else if(e.key==='Enter'&&!e.target.closest('button'))scOpen()
  });

  st.addEventListener('click',e => {
    const n=e.target.closest('[data-sc]');
    if(n) {
      scGo(+n.dataset.sc);
      return
    }
    const f=e.target.closest('.sci');
    if(!f) return;
    if(f.classList.contains('on')) {
      if(!SC.manage) scOpen(); else $('#sc').classList.toggle('zm')
    } else scTo(+f.dataset.a)
  });

  $('#sc_add').onclick=() => fi.click();

  $('#sc_man').onclick=() => {
    SC.manage=!SC.manage;
    if(scLiving)updatePanelLights();
    $('#sc').classList.toggle('mg',SC.manage);
    $('#sc_mt').hidden=!SC.manage;
    $('#sc_man').innerHTML=SC.manage? ICN.check+' Done':ICN.sliders+' Manage';
    renderShowcaseOrder();
    if(!SC.manage) $('#sc').classList.remove('zm');
    SC.uiK=null;
    scUi(Math.round(SC.pos))
  };

  const setupShowcaseSort=()=>Sortable.create($('#sc_order'),{
draggable: 'figure',animation: 150,delay: 150,delayOnTouchOnly: true,forceFallback: true,fallbackOnBody: true,
    onEnd: async e => {
      if(e.oldIndex===e.newIndex) return;
      const ids=[...e.to.querySelectorAll('figure')].map(f => f.dataset.id),man=scMan(),by=new Map(man.map(x => [x.id,x])),nx=ids.map(id => by.get(id)).filter(Boolean);
      if(nx.length===man.length) await scSave(nx)
    }  
});

  if(window.Sortable)setupShowcaseSort();
  else document.getElementById('dragLibrary').addEventListener('load',()=>{
    setupShowcaseSort();
    if(ready&&sortOn())draw()
  },{once:true});

  const scAdd=async fs => {
    if(!fs.length||!ready) return;
    const man=scMan(),initialCount=man.length,b=$('#sc_add');
    b.disabled=true;
    let k=0;

    for(const f of fs) {
      b.textContent='…';b.title=`Adding ${++k} of ${fs.length}`;
      try {
        const im=await createImageBitmap(f),mx=Math.max(im.width,im.height),mn=Math.min(im.width,im.height),id='s'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),
          full=f.type==='image/gif'
            // GIFs are stored untouched: compressing would keep only the first frame.
            ? await new Promise((ok,no) => {
              if(f.size>15e6) return no(new Error('GIF over 15 MB'));
              const r=new FileReader();
              r.onload=() => ok(r.result);
              r.onerror=no;
              r.readAsDataURL(f)
            })
            : await shrink(f,{ lim: 800000,maxd: Math.min(mx,Math.max(2200,1100*mx/mn)) });
        await putCover(id+'t',thumbOf(im));
        await putCover(id+'m',midOf(im));
        await putCover(id,full);
        man.push({ id,w: im.width,h: im.height })
      } catch(x) {
        warn('One image couldn’t be added. GIFs must be under 15 MB.')
      }
    }

    await scSave(man);
    if(man.length>initialCount)scBatch(man.slice(initialCount));
    b.disabled=false;
    b.textContent='+'
  };
  window.scAdd=scAdd;
  fi.onchange=e => {
    const fs=[...e.target.files];
    e.target.value='';
    scAdd(fs)
  };

  $('#sc_mt').onclick=async e => {
    const a=e.target.closest('[data-sm]')?.dataset.sm;
    if(!a||!SC.n) return;
    const man=scMan(),j=SC.i%SC.n;
    let gone=[];

    if(a==='del') {
      if(!confirm('Remove this image from the showcase?')) return;
      const [r]=man.splice(j,1);
      gone=[r.id,r.id+'t',r.id+'s',r.id+'m'];
      for(const k of gone) delete covers[k]
    }

    await scSave(man);

    if(covRef) for(const k of gone) {
      try {
        await covRef.doc(k).delete()
      } catch(e) { }
    }
  };

  const v=$('#sc_view');

  window.scOpen=() => {
    if(!SC.n) return;
    scShow();
    if(!v.open) v.showModal()
  };

  // Share the track's full-size URL while open, then release the viewer's
  // reference so a hidden dialog never pins a previously visited image.
  v.addEventListener('close',()=>{
    if(v.open)return;
    const im=$('#sc_vi');
    im.removeAttribute('src');
    delete im.dataset.key;
    trimShowcase()
  });
  window.scShow=() => {
    const m=SC.items[SC.i%SC.n],im=$('#sc_vi');
    const key=covers[m.id]?m.id:m.id+'t';
    im.dataset.key=key;
    im.src=scUrl(key);
    im.alt='';
    $('#sc_vc').textContent=(SC.i%SC.n+1)+' / '+SC.n;
    $('#sc_vb').classList.toggle('tall',m.w/m.h<.6)
  };

  v.addEventListener('click',e => {
    const a=e.target.closest('[data-v]')?.dataset.v;
    if(a==='x'||e.target===v||e.target.id==='sc_vb') v.close(); else if(a==='p'||a==='n') {
      scGo(a==='n'? 1:-1);
      scShow()
    }
  });

  v.addEventListener('keydown',e => {
    if(e.key==='ArrowRight') {
      scGo(1);
      scShow()
    } else if(e.key==='ArrowLeft') {
      scGo(-1);
      scShow()
    }
  });

  renderShowcase()
})();
