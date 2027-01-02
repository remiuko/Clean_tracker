/* The profile page. */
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
    return `<li>${hasCover(x.m.cover)? `<img decoding="async" data-cover="${esc(x.m.cover)}" alt="">`:'<span class="th"></span>'}<a href="${titleLink(x.m)}">${esc(x.m.title)}</a><span class="sb s-${x.m.status.toLowerCase()}">${x.m.status}</span><b class="am">★ ${f1(x.a)}</b></li>`
  },top=R.slice(0,5),low=R.length>=8? R.slice(-3).reverse():[];

  el.innerHTML=head+(sum? `<p class="lead">${sum}</p>`:'')+wells+`<div class="vg"><section class="jd"><h4 class="ml">Taste fingerprint</h4>${fp}<p class="cap">Average of your latest score on each pillar, across ${wl(R.length,'rated title')}.</p></section><section class="jd"><h4 class="ml">Genres</h4>${gr||'<p class="empty">Add genres to your titles to see them here.</p>'}<p class="cap">Title count, with your average score in each genre.</p></section></div><div class="vg"><section class="jd"><h4 class="ml">Hall of fame</h4><ul class="rl hf">${top.map(li).join('')}</ul></section>${low.length? `<section class="jd"><h4 class="ml">Toughest scores</h4><ul class="rl hf">${low.map(li).join('')}</ul></section>`:''}</div>${mr&&mr.reviews.length>1? `<p class="cap">Most reviewed: <a href="#t-${list.indexOf(mr)}">${esc(mr.title)}</a> (${mr.reviews.length} reviews).</p>`:''}`
}
