/* Insights and Analytics, shown from the library figures. */
let insOn=false;
/** Turns the figures on while their page is open. Call redraw() afterwards. */
function showInsights(on) { insOn=on }
/**
 * Renders the statistics panel.
 */
function insights(list) {
  const el=$('#ins');
  el.hidden=!insOn;
  if(!insOn) return;
  const n=list.length;
  if(!n) {
    el.innerHTML='<div>Add a few titles to see your insights.</div>';
    return
  }

  const br=(l,x,mx,c,t) => `<div class="br"><span>${esc(l)}</span><div class="t"><i style="width:${mx? Math.min(100,x/mx*100):0}%;background:${c}"></i></div><b>${t??x}</b></div>`,sc=list.map(avg).filter(a => a!==null),cnt=s => list.filter(m => m.status===s).length;

  const hist=Array.from({ length: 10 },(_,k) => sc.filter(a => Math.min(9,Math.floor(a))===k).length),hm=Math.max(1,...hist),G={};
  list.forEach(m => GS(m).forEach(g => G[g]=(G[g]||0)+1));

  const top=Object.entries(G).sort((a,b) => b[1]-a[1]).slice(0,6),read=list.reduce((t,m) => t+(+m.read||0),0),kn=list.filter(m => +m.total>0),kr=kn.reduce((t,m) => t+Math.min(+m.read||0,+m.total),0),kt=kn.reduce((t,m) => t+ +m.total,0),best=list.map((m,i) => ({ m,a: avg(m) })).filter(x => x.a!==null).sort((x,y) => y.a-x.a)[0];

  el.innerHTML=`<div data-g="i"><h3>Status</h3><div class="stack">${TABS.map(s => `<i style="flex:${cnt(s)};background:${HUE[s]}"></i>`).join('')}</div>${TABS.map(s => br(L(s),cnt(s),n,HUE[s])).join('')}</div>
<div data-g="a"><h3>Score spread</h3><div class="hist">${hist.map((c,k) => `<div><i style="height:${c/hm*70}px"></i>${k}</div>`).join('')}</div><p class="cap">${sc.length} rated${sc.length? ` · average ${(sc.reduce((a,b) => a+b,0)/sc.length).toFixed(2)}`:''}</p></div>
<div data-g="a"><h3>Average by category</h3>${CATS.map(k => {
    const v=list.map(m => m[k]).filter(x => x!=='');
    return br(k[0].toUpperCase()+k.slice(1),v.length? v.reduce((a,b) => a+b,0)/v.length:0,10,'#d9a441',v.length? (v.reduce((a,b) => a+b,0)/v.length).toFixed(1):'–')
  }).join('')}</div>
<div data-g="i"><h3>Top genres</h3>${top.length? top.map(([g,c]) => br(g,c,top[0][1],'#b57bd8')).join(''):'<p class="cap">Add genres to your titles to see them here.</p>'}</div>
<div data-g="i"><h3>Progress</h3>${br('Known chapters',kr,kt,'#5dc269',kt? Math.round(kr/kt*100)+'%':'–')}${br('Completed',cnt('Completed'),n,'#4a90d9',Math.round(cnt('Completed')/n*100)+'%')}<p class="cap">${read.toLocaleString()} chapters read · ${Math.round(read/n)} per title${best? ` · top score ${best.a.toFixed(2)}, ${esc(best.m.title)}`:''}</p></div>`
}
