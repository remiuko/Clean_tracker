/* Trends: how scores move over time. */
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

  const mv=[...gp.values()].filter(a => a.length>1).map(a => ({ i: a[0].i,m: a[0].m,f: a[0].a,l: a.at(-1).a,d: a.at(-1).a-a[0].a })),row=x => `<li><a href="${titleLink(x.m)}">${esc(x.m.title)}</a><span class="sm">${f1(x.f)} → ${f1(x.l)}</span><b class="${gcl(x.d)}">${gsg(x.d)}</b></li>`;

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

// Months shown. 0 is all of them.
let trR=12;
$('#trends').onclick=e => {
  const b=e.target.closest('[data-tr]');
  if(b) {
    trR=+b.dataset.tr;
    renderTrends()
  }
};
