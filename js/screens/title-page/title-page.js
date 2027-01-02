/* The title page, and the swipe back to the library. */
const UIO={ desc: '',jd: '' };
document.addEventListener('toggle',e => {
  const k=e.target&&e.target.dataset&&e.target.dataset.uio;
  if(k) UIO[k]=e.target.open? location.hash:''
},true);

const descBox=m => {
  const t=String(m.desc||'').trim();
  if(!t) return '';
  return `<details class="dsc" data-blk="desc" data-uio="desc"${UIO.desc===location.hash? ' open':''}><summary aria-label="Show or hide full description"><span class="synopsis">${esc(t)}</span></summary></details>`
};

/** The newest chapter and how far the reader is from it. Empty when no chapter number is known. */
function chapterLine(m) {
  const latest=+m.latest||0,total=+m.total||0,read=+m.read||0,newest=latest||total;
  if(!newest) return read>0? `<div class="title-chapters"><p><span>You’re on chapter ${read}</span></p></div>`:'';
  const name=!latest? 'Total chapters':m.rel==='Completed'&&latest>=total? 'Final chapter':'Latest chapter';
  const left=+(newest-read).toFixed(2);
  const place=left<=0? '<span class="ok">All caught up</span>':read<=0? '<span>Not started</span>':
    `<span>You’re on ${read}</span>${m.status==='Completed'? '':`<span class="left">${left} ${latest? 'new':'left'}</span>`}`;
  return `<div class="title-chapters"><p><span class="newest">${name} <b>${newest}</b></span>${place}</p>
    <i aria-hidden="true"><u style="width:${Math.min(100,Math.max(0,read*100/newest))}%"></u></i></div>`
}

function titleInsights(m) {

  const P=m.reviews.filter(x => avg(x)!==null).sort((a,b) => a.t-b.t||(+a.ch||0)-(+b.ch||0));

  if(!P.length) return '<section class="jd jslim"><p class="empty">Rate a chapter in Reviews to start tracking your score.</p></section>';

  const o=P.map(avg),F=o[0],La=o[o.length-1],net=La-F,sg=v => (v>=0? '+':'−')+f1(Math.abs(v)),cl=v => Math.abs(v)<.05? 'eq':v>0? 'up':'dn';

  const arch=P.length>1? archetype(o,P.map(x => x.ch)):'First impression';

  const pil=CATS.map(k => {
    const v=P.map(x => x[k]).filter(x => x!==''&&x!=null).map(Number);
    if(!v.length) return '';
    const c=v[v.length-1],pk=Math.max(...v),d=c-pk;
    return `<div class="pc"><span class="ml">${CS[k]}</span><b>${f1(c)}<small>/10</small></b><i class="bar"><u style="${barCss(c)}"></u></i><span class="pd ${d>-.05? 'eq':'dn'}">${d>-.05? 'At peak':sg(d)+' from peak '+f1(pk)}</span></div>`
  }).join('');

  const tc=k => {
    const c={};
    P.forEach(x => x[k].forEach(t => c[t]=(c[t]||0)+1));
    return Object.entries(c).sort((a,b) => b[1]-a[1]).slice(0,8).map(([t,n]) => `<span class="tag ${k}">${esc(t)}${n>1? `<b>${n}</b>`:''}</span>`).join('')
  };

  const tg=tc('good')+tc('bad');

  const tl=P.map((x,i) => {
    const d=i? o[i]-o[i-1]:null,c=d===null||Math.abs(d)<.05? '#64748B':d>0? '#22C55E':'#EF4444',lb=x.context||x.coverage||(x.ch!==''&&x.ch!=null? 'Ch. '+x.ch:when(x.t)||'Review '+(i+1));
    return `<li style="--c:${c}"><b>${f1(o[i])}</b><span>${esc(lb)}</span>${d===null? '':`<span class="${cl(d)}">${sg(d)}</span>`}</li>`
  }).join('');

  const label=i=>P[i].coverage||(P[i].ch!==''&&P[i].ch!=null?'Ch. '+P[i].ch:'Review '+(i+1));
  let shift=0;
  for(let i=1;i<o.length;i++){
    if(Math.abs(o[i]-o[i-1])>(shift?Math.abs(o[shift]-o[shift-1]):.049))shift=i;
  }
  const note=P[shift].text||'';
  const change=shift?`Biggest change · ${label(shift-1)} → ${label(shift)} (${sg(o[shift]-o[shift-1])})`:
    P.length===1?'First rating · '+label(0):'Steady across '+P.length+' ratings';
  const summary=`${P.length===1?'Current rating':P.length===2?'Latest rating':arch} · ${f1(La)}/10${P.length>1?' ('+sg(net)+')':''}`;
  return `<div class="ins-trend"><strong>${esc(summary)}</strong>
    ${o.length>1?spark(o,{w:114,h:36,c:'var(--acc)',label:'Rating trend'}):''}</div>
    <div class="ins-shift">${esc(change)}${note?`<blockquote>${esc(note)}</blockquote>`:''}</div>
    ${aiBlock(m)}
    <div class="pcs">${pil}</div>${tg?`<h4>Review tags</h4><div class="tgs">${tg}</div>`:''}
    <h4>Rating history</h4><ol class="tl">${tl}</ol>`

}


function rankTitles(source){
  if(window.ARENA?.unlocked()){
    const byTitle=new Map(source.map(x=>[x.m,x]));
    return ARENA.ranked([...byTitle.keys()]).map(m=>byTitle.get(m))
  }
  return source.filter(x=>x.a!==null).sort((x,y)=>y.a-x.a||x.m.title.localeCompare(y.m.title))
}

function readingUrl(link){
  if(typeof link!=='string')return null;
  try {
    const url=new URL(link);
    return ['https:','http:'].includes(url.protocol)&&url.hostname?url:null;
  } catch { return null }
}

/** Everywhere a title can be read, the main link first. */
const readingLinks=m=>[...new Map([m.link,...m.links.split('\n')].map(readingUrl).filter(Boolean).map(url=>[url.href,url])).values()];

function readingSites(m){
  const urls=readingLinks(m);
  if(!urls.length)return '';
  const labels={'anilist.co':'al','myanimelist.net':'mal','mangaupdates.com':'mu',
    'mangadex.org':'md','mangabaka.org':'mb'};
  return `<div class="reading-site"><h4>Read on</h4>${urls.map(url=>{
    const host=url.hostname.replace(/^www\./,''),label=labels[host]||host.split('.')[0];
    return `<a href="${esc(url.href)}" target="_blank" rel="noopener noreferrer" title="${esc(url.hostname)}" aria-label="Read on ${esc(url.hostname)}">
      <span aria-hidden="true">${esc(label[0].toUpperCase())}</span>${esc(label)}
    </a>`}).join('')}</div>`
}

// Request only each site's public icon, without the chapter URL or a third-party lookup.
function loadReadingIcons(){
  for(const anchor of document.querySelectorAll('#page .reading-site a')){
    const icon=new Image(18,18);
    icon.alt='';
    icon.referrerPolicy='no-referrer';
    icon.onload=()=>anchor.querySelector('span').replaceWith(icon);
    icon.src='https://'+anchor.hostname+'/favicon.ico?size=32'
  }
}

/**
 * Shows the page that matches the address: a title, trends, profile or library.
 */
function page() {
  renderPage();
  dispatchEvent(new Event('shelf-page'))
}

function renderPage() {
  window.renderShowcase&&renderShowcase();
  const rt=/^#(profile)$/.exec(location.hash);
  $('#trends').hidden=true;
  $('#profile').hidden=!rt;
  if(rt) {
    $('#lib').hidden=$('#page').hidden=true;
    window.renderProfile?.();
    return
  }
  const i=routeIndex(),m=list[i];
  if(m&&location.hash!==titleLink(m)) history.replaceState(history.state,'',titleLink(m));
  $('#lib').hidden=!!m;
  $('#page').hidden=!m;
  if(!m) return;

  const a=avg(m);
  const stats=reviewStats(m.reviews);
  const {badges,genres}=journey(m);
  const ranked=rankTitles(list.map((m,i)=>({m,i,a:avg(m)})).filter(x=>TRK.ok(x.m)));
  const rank=ranked.findIndex(x=>x.m===m)+1;
  const count=imgs(m).length;
  const trophy='<svg viewBox="0 0 24 24" width="17" height="17" stroke="currentColor" fill="none" stroke-width="1.8" aria-hidden="true"><path d="M6 3h12v6a6 6 0 0 1-12 0zM6 5H2v2q0 5 5 5m11-7h4v2q0 5-5 5m-5 3v5m-5 1h10"/></svg>';
  const fa=document.activeElement,fk=fa&&fa.dataset&&fa.dataset.d,fp=fa&&fa.selectionStart;
  $('#page').innerHTML=`<button class="back" data-p="back">← Back</button>
    <div class="hd title-hero">${hasCover(m.cover)?'<div class="cover-glow" aria-hidden="true"></div>':''}
      <div class="cover-column">
        <button class="cv" data-p="cover" aria-label="Cover images">${hasCover(m.cover)?`<img data-cover="${esc(m.cover)}" data-eager alt="" style="${look(m)}">`:'<span class="ph">Add cover</span>'}</button>
        <button class="all-covers" data-p="cover"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5-11 11"/></svg>${count?'View all covers ('+count+')':'Add images'}</button>
      </div>
      <div class="book-info">
        <div class="book-kicker">Library &nbsp; / &nbsp; ${esc(TRK.label(m))} shelf</div>
        <h2${m.title.length>42?' data-long':''}>${esc(m.title)}</h2>
        ${badges}
        ${chapterLine(m)}
        <div class="title-metrics">
          <span class="trophy" title="Tracker ranking">${trophy}${rank?'#'+rank:'Unranked'}</span>
          ${a!==null?ratingDetails(m,'Latest rating'):'<span>Not rated</span>'}
          ${stats.scored.length?`<span><b>${stats.mean.toFixed(2)}</b> average · ${stats.scored.length} rated</span>`:''}
          ${stats.total?`<button class="rec ${stats.tone}" data-jump="verdict">${thumbIcon(stats.tone)} ${stats.percent}% recommend · ${stats.label} (${stats.total})</button>`:''}
        </div>
        ${descBox(m)}
      </div>
      <button class="title-hub" data-p="edit" aria-label="Title hub" title="Title hub">
        <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M12 20H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h7M16 5l3 3M9 15l1-4 8-8a2.12 2.12 0 0 1 3 3l-8 8-4 1Z"/>
        </svg>
      </button>
      <div class="title-side">${genres}<div class="type-group"><h4>Type</h4><span>${esc(m.typeOverride||autoType(m))}</span></div>${readingSites(m)}</div>
    </div>
    <details class="title-connections"><summary>Related titles</summary><div>Loading connections…</div></details>
    <div class="cols"><div class="mc">${reviewsUI(m,stats)}</div></div>`;
  const glow=$('#page .cover-glow');
  if(glow)coverGlow(m.cover,$('#page .title-hero .cv img'),glow);
  const related=$('#page .title-connections');
  related.ontoggle=()=>{
    if(!related.open||related.dataset.retry==='0')return;
    related.dataset.retry='0';
    import('./title-links.js?v=230').then(mod=>mod.show(related,m,list)).catch(()=>{
      related.dataset.retry='1';
      related.querySelector('div').textContent='Connections unavailable. Reopen to retry.';
    });
  };
  loadReadingIcons();
  if(fk) {
    const e=$('#page [data-d="'+fk+'"]');
    if(e) {
      e.focus();
      try {
        e.setSelectionRange(fp,fp)
      } catch(x) { }
    }
  }
}

const cur=routeIndex,leave=() => {
  history.replaceState(null,'',location.pathname+location.search)
};

// The settings/navigation module handles hash changes and draws once.

$('#page').onclick=e => {
  const b=e.target.closest('[data-p]');
  if(!b) return;
  const a=b.dataset.p,i=cur(),m=list[i];

  if(a==='back') {
    leave();
    redraw()
  } else if(a==='cover') {
    imgs(m).length? lightbox(i):open_(i)
  } else if(a==='edit') open_(i);
};


// Leave the browser edge, vertical scrolling, zoom and interactive controls alone.
(() => {
  const page=$('#page'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let swipe,frame,returning;
  function clear(){
    cancelAnimationFrame(frame);
    frame=0;
    swipe=null;
    page.style.removeProperty('translate');
    page.style.removeProperty('opacity')
  }
  function cancel(){
    returning?.cancel();
    clear()
  }
  page.addEventListener('touchstart',e=>{
    cancel();
    const t=e.touches[0];
    if(e.touches.length!==1||t.clientX<24||t.clientX>Math.min(innerWidth*.4,160)||
       window.visualViewport?.scale>1||document.querySelector('dialog[open],.review-popup:not([hidden])')||
       e.target.closest('button:not(.cv),input,a,textarea,select,label,[contenteditable],.rvl,.review-filters')||
       !document.getSelection().isCollapsed)return;
    swipe={x:t.clientX,y:t.clientY,dx:0,active:false}
  },{passive:true});
  page.addEventListener('touchmove',e=>{
    if(!swipe)return;
    if(!e.cancelable||e.touches.length!==1)return cancel();
    const dx=e.touches[0].clientX-swipe.x,dy=e.touches[0].clientY-swipe.y;
    if(!swipe.active){
      if(Math.hypot(dx,dy)<9)return;
      if(dx<Math.abs(dy)*1.6)return cancel();
      swipe.active=true
    }
    e.preventDefault();
    swipe.dx=dx<0?0:Math.min(dx,190)+shelfMotion.resist(Math.max(0,dx-190),innerWidth);
    if(!frame&&!reduce.matches)frame=requestAnimationFrame(()=>{
      frame=0;
      page.style.translate=swipe.dx+'px 0';
      page.style.opacity=1-.4*swipe.dx/innerWidth
    })
  },{passive:false});
  page.addEventListener('touchend',e=>{
    if(!swipe?.active)return clear();
    if(e.cancelable)e.preventDefault();
    const commit=swipe.dx>=Math.min(innerWidth*.32,190);
    const start={translate:page.style.translate||'0px 0px',opacity:page.style.opacity||'1'};
    clear();
    const back=page.querySelector('[data-p="back"]');
    if(!back)return;
    if(reduce.matches||!page.animate){if(commit)back.click();return}
    returning=page.animate([start,{translate:commit?'100% 0':'0px 0px',opacity:commit?0:1}],
      shelfMotion.timing(commit?165:195));
    returning.onfinish=()=>{
      if(commit&&back.isConnected&&!page.hidden)back.click()
    }
  },{passive:false});
  page.addEventListener('touchcancel',cancel);
  addEventListener('blur',cancel);
  addEventListener('hashchange',cancel)
})();
