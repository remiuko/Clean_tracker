/* Reading log: counts chapters read per day, for pace, streaks and the yearly summary. Also the undo bar, which watches the same saves. */
(() => {
const lk='shelf.log',ll=() => { try { return JSON.parse(localStorage.getItem(lk)||'{}') } catch(_) { return {} } },day=t => { const d=new Date(t); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0') };
const tot=() => list.reduce((t,m) => t+(+m.read||0),0);
let pT=null,pN=0,snap='',undoSnap='',undoCb=null;
// Start counting from the library as first drawn, so an edit made straight away is counted too.
addEventListener('shelf-draw',function begin() {
  if(!ready) return;
  removeEventListener('shelf-draw',begin);
  pT=tot(); pN=list.length; snap=JSON.stringify(list);
  if(!localStorage.getItem(lk+'.since')) { try { localStorage.setItem(lk+'.since',Date.now()) } catch(_) { } }
});
shareData('reading',{ keys: [lk,lk+'.since'],
  read: () => ({ total: ll(),since: +localStorage.getItem(lk+'.since')||0 }),
  write: ({ total,since }) => { localStorage.setItem(lk,JSON.stringify(total)); if(since) localStorage.setItem(lk+'.since',since) } });
const ud=document.createElement('div');ud.id='ud';ud.hidden=true;$('#bk').after(ud);let udT=0;
/** Offers to put the library back for 30 seconds: to before, or to how it was at the last save. */
window.shelfUndo=showUndo;
function showUndo(n,msg,s,cb) {
  undoSnap=s||(Array.isArray(snap)?'['+snap.join(',')+']':snap);
  undoCb=cb||null;
  ud.innerHTML=`<span>${msg? esc(msg):`Removed ${n} title${n>1? 's':''}.`}</span><button class="main" data-ud="1">Undo</button><button data-ud="0">Dismiss</button>`;
  ud.hidden=false;
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    ud.getAnimations?.().forEach(a=>a.cancel());
    ud.animate?.([{opacity:0,translate:'0 12px',scale:'.98'},{opacity:1,translate:'0 0',scale:'1'}],
      {duration:200,easing:'cubic-bezier(.2,.8,.25,1)'})
  }
  clearTimeout(udT);
  udT=setTimeout(() => ud.hidden=true,30000)
}
ud.onclick=e => {
  const a=e.target.closest('[data-ud]')?.dataset.ud;
  if(!a) return;
  if(a==='1'&&undoSnap&&ready) { try { replaceLibrary(JSON.parse(undoSnap)); undoSnap=''; if(undoCb) { try { undoCb() } catch(_) { } } undoCb=null; save(); $('#note').textContent='Restored.' } catch(_) { } }
  ud.hidden=true
};

addEventListener('shelf-change',({ detail: { rows,reading } }) => {
  if(pT!==null) {
    const t=tot(),d=t-pT;
    // Imports, deletes and bulk edits change the title count, so they are not logged as reading.
    if(reading&&d>0&&list.length===pN&&d<=200) { const L=ll(),k=day(Date.now()); L[k]=(L[k]||0)+d; try { localStorage.setItem(lk,JSON.stringify(L)) } catch(_) { } }
    if(list.length<pN) showUndo(pN-list.length);
    pT=t; pN=list.length; snap=rows
  }
});
// Titles and chapters that arrive from another tab are not this tab's reading or deletions.
addEventListener('shelf-library-merged',({ detail: { before,after } }) => {
  const now=JSON.parse(after);
  if(pT!==null) { pT=tot(); pN=list.length; snap=now.map(m => JSON.stringify(m)) }
  // Undo must take back only what was done here.
  if(undoSnap) undoSnap=JSON.stringify(mergeLibrary(JSON.parse(before),JSON.parse(undoSnap),now).map(entry => entry.value))
});
addEventListener('shelf-draw',() => {
  const el=$('#ins');
  if(!insOn||!list.length||!el) return;
  const L=ll(),now=new Date(),sum=(a,b) => { let n=0; for(let i=a;i<b;i++) n+=L[day(Date.now()-i*864e5)]||0; return n },
    wk=Array.from({ length: 8 },(_,i) => sum((7-i)*7,(8-i)*7)),wm=Math.max(1,...wk);
  let st=0,i=L[day(Date.now())]? 0:1;
  while(L[day(Date.now()-i*864e5)]) { st++; i++ }
  let best=0,run=0;
  Object.keys(L).sort().forEach((k,j,a) => { if(!L[k]) return; const pv=a[j-1]; run=pv&&L[pv]&&Math.round((new Date(k)-new Date(pv))/864e5)===1? run+1:1; best=Math.max(best,run) });
  const yr=now.getFullYear(),yl=Object.entries(L).filter(([k]) => k.startsWith(yr+'-')).reduce((t,[,v]) => t+v,0),added=list.filter(m => new Date(+m.added||0).getFullYear()===yr).length,
    top=list.filter(m => +m.added&&new Date(+m.added).getFullYear()===yr&&avg(m)!==null).sort((a,b) => avg(b)-avg(a))[0],since=+localStorage.getItem(lk+'.since')||0;
  const c=document.createElement('div');
  c.setAttribute('data-g','a'); c.innerHTML=`<h3>Reading pace</h3><div class="hist">${wk.map((n,j) => `<div><i style="height:${n/wm*70}px"></i>${j===7? 'now':(7-j)+'w'}</div>`).join('')}</div><p class="cap">${sum(0,7)} chapters in the last 7 days · ${sum(0,30)} in 30 days</p><p class="cap">Streak ${st} day${st===1? '':'s'} · best ${best}${since? ' · tracking since '+new Date(since).toLocaleDateString():''}</p>`;
  const y=document.createElement('div');
  y.setAttribute('data-g','i'); y.innerHTML=`<h3>${yr} so far</h3><p class="cap">${yl} chapter${yl===1? '':'s'} logged · ${added} title${added===1? '':'s'} added</p>${top? `<p class="cap">Top-rated new title: ${esc(top.title)} (${avg(top).toFixed(2)})</p>`:''}<p class="cap">Chapter history starts the day this was added, so older reading isn’t counted.</p>`;
  el.append(c,y)
});
})();
