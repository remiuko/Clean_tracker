/* Find duplicates: merges titles that look the same. */
(() => {
const dpd=$('#dp_dlg'),dpr=$('#dp_res'),nk=m => (+m.al>0? 'al'+m.al:'t'+String(m.title).toLowerCase().replace(/[^a-z0-9\u00c0-\uffff]+/g,''));
const groups=() => { const G={}; list.forEach((m,i) => (G[nk(m)]=G[nk(m)]||[]).push(i)); return Object.values(G).filter(a => a.length>1) };
function dupUI() {
  const G=groups();
  dpr.innerHTML=G.length? '<p>These look like the same title. Merging keeps the furthest progress, all reviews, the cover and every genre. You can undo it right after.</p>'+G.map((a,k) => `<div class="alr" style="cursor:default"><span><b>${esc(list[a[0]].title)}</b><small>${a.length} copies · ${a.map(i => 'Ch. '+(list[i].read||0)).join(', ')}</small></span><button class="main" data-mg="${k}" style="margin-left:auto">Merge</button></div>`).join(''):'<p>No duplicates found. Titles are compared by name and AniList link.</p>';
  dpr.onclick=e => {
    const b=e.target.closest('[data-mg]');
    if(!b||!ready) return;
    const a=groups()[+b.dataset.mg];
    if(!a) return;
    const sc=m => (m.cover? 4:0)+(m.reviews||[]).length+(+m.read||0)/1e3,pi=[...a].sort((x,y) => sc(list[y])-sc(list[x]))[0],P=list[pi],o=a.filter(i => i!==pi).map(i => list[i]);
    const mx=k => Math.max(...[P,...o].map(m => +m[k]||0))||'',ids=new Set(),rv=[...P.reviews||[],...o.flatMap(m => m.reviews||[])].filter(r => { const k=r.id+'|'+r.t; return ids.has(k)? false:ids.add(k) });
    const gl=[...new Set([P,...o].flatMap(GS))].join(', '),gal=[...new Set([P,...o].flatMap(m => String(m.gallery||'').split(',')).filter(Boolean))].join(',');
    const M=clean({ ...P,mediaType:P.mediaType||o.find(m=>m.mediaType)?.mediaType||'',typeOverride:P.typeOverride||o.find(m=>m.typeOverride)?.typeOverride||'',read: mx('read'),total: mx('total'),latest: mx('latest'),genre: gl,gallery: gal,link: P.link||o.map(m => m.link).find(Boolean)||'',links: [P,...o].flatMap(m => [m.link,m.links]).filter(s => s&&s!==P.link).join('\n'),cover: P.cover||o.map(m => m.cover).find(Boolean)||'',desc: P.desc||o.map(m => m.desc).find(Boolean)||'',al: P.al||o.map(m => m.al).find(Boolean)||'',bm: [P,...o].some(m => m.bm)? 1:'',added: (a => Number.isFinite(a)? a:Date.now())(Math.min(...[P,...o].map(m => +m.added||Infinity))),updated: Date.now(),reviews: rv });
    replaceTitle(pi,M);
    removeTitles(a.filter(i => i!==pi));
    clearSelection();
    save();
    dupUI()
  }
}
window.shelfDup=() => { dupUI(); dpd.showModal() };
dpd.addEventListener('click',e => { if(e.target===dpd||e.target.closest('[data-dpx]')) dpd.close() });
})();
