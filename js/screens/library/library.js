/* The library screen: filters, sorting, pages and cards. Its filters change only here; other parts call setLibraryView. */
let onlyNew=false,pickNext=false,tab='',rated=false,so='score',view='grid';
/** Changes the filters or the sort from another part. Anything left out stays as it is. Call draw() afterwards. */
function setLibraryView(next) {
  ({ onlyNew,pickNext,tab,rated,so }={ onlyNew,pickNext,tab,rated,so,...next })
}
try {
  view=localStorage.getItem(KEY+'.v')||view
} catch(e) { }

const SORTS={ score: 'Top rated',elo: 'Rankings',read: 'Most read',left: 'Nearly caught up',title: 'A to Z',manual: 'My order' };

// The first library draw can precede the settings module. Read the same order here.
const sortOrderKey='shelf.ui.sortOrder';
const sortOptions={s_elo:'elo',s_read:'read',s_left:'left',s_title:'title',s_man:'manual'};
function orderedSortOptions(){
  let saved=[];
  try { saved=(localStorage.getItem(sortOrderKey)||'').split(',') } catch(_) {}
  return [...new Set([...saved,...Object.keys(sortOptions)])].filter(id=>Object.hasOwn(sortOptions,id))
}

const filterIcon=path=>`<svg aria-hidden="true" class="filter-icon" viewBox="0 0 24 24"><path d="${path}"/></svg>`;
const filterIcons={
  rated:filterIcon('M12 2.6l3 6 6.7 1-4.85 4.7 1.15 6.6-6-3.1L6 21l1.15-6.6L2.3 9.6l6.7-1z'),
  fresh:filterIcon('M5 5h8M5 11h9M5 17h14M19 2v6m-3-3h6'),
  next:filterIcon('M4 5l10 7-10 7zM19 5v14')
};
const btn=(a,k,on,t) => `<button data-${a}="${k}" aria-pressed="${on}">${t}</button>`;

function scopedList() { return window.TRK? list.filter(TRK.ok):list }

// A title keeps its DOM node through filters, sorting and chapter updates.
// Weak keys release the card when the underlying title is removed.
const libraryCards=new WeakMap();

function renderLibraryCards(rows){
  const grid=$('#list'),quality=thSize(),layout=view==='rows';
  const className=(layout?'rows':'')+(sortOn()&&window.Sortable?' sortable-on':'');
  if(grid.className!==className)grid.className=className;
  const cards=rows.map(({m,i,a})=>{
    let entry=libraryCards.get(m);
    if(!entry||entry.layout!==layout){
      const card=document.createElement('article');
      const info='<div class="meta"><span class="ch"></span><span class="tile" title="Score"></span></div><h2><a></a></h2>';
      card.innerHTML='<div class="cv"><span class="ph"></span><div class="bd"></div></div>'+
        (layout?'<div>'+info+'</div><div class="row-step" role="group" aria-label="Chapter stepper"><button type="button" data-step="-1" aria-label="Previous chapter" title="Previous chapter">−</button><span></span><button type="button" data-step="1" aria-label="Next chapter" title="Next chapter">+</button></div>':info)+
        '<div class="nx-q"><button type="button" data-k="plus" title="Add a chapter" aria-label="Add a chapter">+1</button><button type="button" data-k="more" title="More actions" aria-label="More actions">⋯</button></div>';
      card.tabIndex=0;
      entry={card,layout,cv:card.firstElementChild};
      card._title=m;
      libraryCards.set(m,entry)
    }
    const {card,cv}=entry;
    const classes=(layout?'row':'')+(selOn?' pick':'')+(sel.has(i)?' on':'');
    if(card.className!==classes){
      card.className=classes;
      const quick=card.querySelector('.nx-q');
      quick.style.display=selOn?'none':'';
      let check=cv.querySelector('.ck');
      if(selOn){
        if(!check){check=document.createElement('i');check.className='ck';cv.append(check)}
        check.textContent=sel.has(i)?'✓':''
      }else check?.remove()
    }
    if(entry.index!==i||entry.title!==m.title||entry.id!==m.id){
      card.dataset.open=i;
      const link=card.querySelector('a');
      link.href=titleLink(m);
      link.textContent=m.title;
      entry.index=i;entry.title=m.title;entry.id=m.id
    }
    if(entry.shape!==m.coverShape){card.dataset.shape=m.coverShape||'';entry.shape=m.coverShape}
    if(entry.score!==a){
      card.querySelector('.tile').textContent=a===null?'–':a.toFixed(2);
      entry.score=a
    }
    if(entry.read!==m.read||entry.total!==m.total||entry.latest!==m.latest||entry.rel!==m.rel){
      const latest=+m.latest,left=latest-(+m.read||0);
      card.querySelector('.ch').textContent='Ch. '+prog(m);
      const stepVal=card.querySelector('.row-step span');
      if(stepVal)stepVal.textContent=m.read!==''&&m.read!=null?m.read:0;
      cv.querySelector('.bd').innerHTML=(m.rel?`<span class="rl" style="--d:${RC[m.rel]}">${esc(m.rel)}</span>`:'')+
        (latest>0?(left<=0?'<span class="ok">Up to date</span>':`<span>${left} new</span>`):'');
      const known=+m.total||latest;
      if(known>0)cv.style.setProperty('--read',Math.min(100,(+m.read||0)*100/known)+'%');
      else cv.style.removeProperty('--read');
      entry.read=m.read;entry.total=m.total;entry.latest=m.latest;entry.rel=m.rel
    }
    const art=artOf(m.cover);
    if(entry.cover!==m.cover||entry.art!==art||entry.quality!==quality){
      const old=cv.firstElementChild;
      releaseCover(old);
      if(art){
        const img=new Image();
        img.alt='';img.draggable=false;img.decoding='async';img.dataset.th=m.cover;
        old.replaceWith(img);
        if(!coverLoader)showCover(img);
        entry.img=img;entry.styled=false
      }else{
        const placeholder=document.createElement('span');
        placeholder.className='ph';old.replaceWith(placeholder);entry.img=null
      }
      entry.cover=m.cover;entry.art=art;entry.quality=quality
    }
    if(entry.img){
      if(entry.pos!==m.pos||entry.zoom!==m.zoom||entry.fit!==m.fit||!entry.styled){
        entry.img.style.cssText=look(m);
        entry.pos=m.pos;entry.zoom=m.zoom;entry.fit=m.fit;entry.styled=true
      }
      if(!entry.img.hasAttribute('src'))coverLoader?.observe(entry.img)
    }
    return card
  });
  const keep=new Set(cards);
  for(const old of Array.from(grid.children)){
    if(keep.has(old))continue;
    const img=old.querySelector('img');
    if(libraryCards.get(old._title)?.card===old)libraryCards.delete(old._title);
    releaseCover(img);
    old.remove()
  }
  if(!cards.length){
    const filtered=!!($('#q').value.trim()||$('#min').value||$('#nc').checked||$('#stale')?.checked||$('#fg').value||tab||onlyNew||pickNext||rated);
    grid.innerHTML=`<div class="lib-empty"><p>${filtered?'No titles match your current filters.':'Your shelf is empty. Add your first title to get started.'}</p><div class="lib-empty-act">${filtered?'<button type="button" data-clear-filters>Clear filters</button>':''}<button type="button" class="main" data-empty-add>Add title</button></div></div>`;
    const cf=grid.querySelector('[data-clear-filters]');
    if(cf)cf.onclick=clearAllFilters;
    const ea=grid.querySelector('[data-empty-add]');
    if(ea)ea.onclick=()=>($('#al_b')||$('#add'))?.click();
    return
  }
  // On browsers with grid reading order, a sort can keep every connected
  // image in place. Keyboard and screen reader traversal follow the grid.
  // Manual sorting always uses real DOM order for Sortable.
  const visual=cards.length>=libraryPageSize&&!sortOn()&&CSS.supports('reading-flow','grid-rows');
  if(visual){
    grid.style.readingFlow='grid-rows';
    const added=document.createDocumentFragment();
    // Filtering often just removes cards. Keep gaps in the order so clearing
    // a filter can restore the old positions without restyling every survivor.
    let last=-1;
    const sorted=cards.every(card=>{
      const order=card.style.order;
      if(!order||+order<=last)return false;
      last=+order;
      return true
    });
    cards.forEach((card,index)=>{
      if(!sorted&&card.style.order!==String(index))card.style.order=index;
      if(card.parentNode!==grid)added.append(card)
    });
    if(added.childElementCount)grid.append(added);
    return
  }
  grid.style.removeProperty('reading-flow');
  for(const card of cards)if(card.style.order)card.style.removeProperty('order');
  reconcileCards(grid,cards)
}

// On older Safari, retain the longest already ordered run (not necessarily
// contiguous). Moving a single title must not detach all the cards it passed.
function reconcileCards(grid,cards){
  const order=Array.from(grid.children);
  if(order.length===cards.length&&cards.every((card,i)=>card===order[i]))return;
  const positions=new Map(order.map((card,i)=>[card,i]));
  const tails=[],previous=[];
  cards.forEach((card,i)=>{
    const at=positions.get(card);
    if(at===undefined)return;
    let lo=0,hi=tails.length;
    while(lo<hi){
      const mid=(lo+hi)>>1;
      if(positions.get(cards[tails[mid]])<at)lo=mid+1;
      else hi=mid
    }
    previous[i]=tails[lo-1];
    tails[lo]=i
  });
  let stable=tails[tails.length-1],next=null;
  for(let i=cards.length-1;i>=0;i--){
    if(i===stable)stable=previous[i];
    else grid.insertBefore(cards[i],next);
    next=cards[i]
  }
}

// Navigation and sorting do not change the monthly review history.
let statsCache=null;
addEventListener('shelf-change',()=>{statsCache=null});
addEventListener('shelf-library-replaced',()=>{
  statsCache=null
});
function renderLibraryStats(FL,tracker){
  const now=new Date(),month=now.getFullYear()*12+now.getMonth();
  if(statsCache?.month===month&&statsCache.items.length===FL.length&&FL.every((m,i)=>m===statsCache.items[i]))return;
  statsCache={month,items:FL.slice()};
  const all=tracker.map(x=>x.a).filter(a => a!==null);

  const rr=FL.flatMap(m => m.reviews.map(x => ({ t: +x.t,v: avg(x) }))).filter(r => r.v!==null),av12=MS(rr,'avg'),avC=av12.length>1&&av12[av12.length-1]<av12[0]? 'var(--rd)':'var(--g)';

  const num=(n,l,sp='') => `<div><b>${n}</b><span>${l}</span>${sp}</div>`;

  $('#stats').innerHTML=`<div class="nums">${num(FL.length,'Titles',spark(MS(FL.map(m => ({ t: +m.added })),'cum'),{ c: 'var(--t2)',label: 'Titles added over the last 12 months' }))}${num(Math.round(FL.reduce((t,m) => t+(+m.read||0),0)).toLocaleString(),'Chapters read')}${num(all.length? (all.reduce((a,b) => a+b,0)/all.length).toFixed(2):'–','Average score',spark(av12,{ c: avC,label: 'Average review score by month' }))}${num(all.length+' / '+FL.length,'Rated',spark(MS(rr,'count'),{ c: 'var(--g)',label: 'Reviews logged per month' }))}</div>`;
}

// Preserve focus and horizontal scroll when these controls have not changed.
function renderLibraryControl(selector,markup){
  const control=$(selector);
  if(control._markup===markup&&control.firstChild)return;
  control.innerHTML=markup;
  control._markup=markup;
}

const libraryPageSize=42;
let libraryPage=1,libraryFilter='',matchedTitles=[];
// Read-only window into the sorted results. A rail has its own four-title pages.
window.trackerRailPage=(offset,filter)=>{
  const total=selOn?0:matchedTitles.length;
  offset=filter===libraryFilter?Math.max(0,Math.min(offset,4*Math.floor((total-1)/4))):0;
  const items=matchedTitles.slice(offset,Math.min(total,offset+4)).map(({m,i})=>({
    title:String(m.title),read:Number(m.read)||0,index:i,cover:String(m.cover),art:artOf(m.cover)
  }));
  return {total,offset,filter:libraryFilter,items}
};
function pagedTitles(rows,filter){
  matchedTitles=rows;
  if(filter!==libraryFilter){libraryFilter=filter;libraryPage=1}
  // Manual sorting needs every drop target in the same list.
  const pages=sortOn()?1:Math.ceil(rows.length/libraryPageSize);
  libraryPage=Math.max(1,Math.min(titleNavigation.returnPage(rows)??libraryPage,pages));
  const pager=$('#library-pages');
  pager.hidden=pages<=1;
  if(pager.hidden)return rows;
  const buttons=[];
  for(let n=1;n<=pages;n++){
    if(pages>7&&n!==1&&n!==pages&&Math.abs(n-libraryPage)>1){
      if(n===2||n===pages-1)buttons.push('<span aria-hidden="true">…</span>');
      continue
    }
    buttons.push(`<button type="button" data-page="${n}" aria-label="Page ${n} of ${pages}"${n===libraryPage?' aria-current="page"':''}>${n}</button>`)
  }
  renderLibraryControl('#library-pages',buttons.join(''));
  return rows.slice((libraryPage-1)*libraryPageSize,libraryPage*libraryPageSize)
}

$('#library-pages').onclick=e=>{
  const target=+e.target.closest('[data-page]')?.dataset.page;
  if(!target||target===libraryPage)return;
  const direction=Math.sign(target-libraryPage);
  libraryPage=target;
  draw();
  const grid=$('#list');
  grid.focus({preventScroll:true});
  scrollBy({top:grid.getBoundingClientRect().top-$('#nav').offsetHeight-16,behavior:'instant'});
  // Animate only the incoming viewport. Keep the page and its hit targets stable.
  if(!grid.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const visible=Array.from(grid.children).filter(card=>card.getBoundingClientRect().top<innerHeight);
  for(const card of visible)card.animate([
    {opacity:.65,translate:(direction*10)+'px 0'},{opacity:1,translate:'0 0'}
  ],shelfMotion.timing(165))
};

function draw() {
  titleNavigation.begin();
  const FL=[],tracker=[];
  list.forEach((m,i)=>{
    if(window.TRK&&!TRK.ok(m))return;
    FL.push(m);
    tracker.push({m,i,a:avg(m)});
  });
  const q=$('#q').value.toLowerCase(),min=$('#min').value,nc=$('#nc').checked,stale=!!$('#stale')?.checked;

  const genres=[...new Set(FL.flatMap(GS))].sort(),g=genres.includes($('#fg').value)? $('#fg').value:'';

  renderLibraryControl('#fg','<option value="">Any</option>'+genres.map(x => `<option value="${esc(x)}">${esc(x)}</option>`).join(''));
  $('#fg').value=g;

  renderLibraryControl('#fs','<option value="">Any</option>'+TABS.map(x => `<option value="${x}">${L(x)}</option>`).join(''));
  $('#fs').value=tab;

  const hits=fuzzy(q,() => list.map(m => m.title));
  let v=tracker.filter(x => selOn&&onlySel?sel.has(x.i):(!tab||x.m.status===tab)&&(!onlyNew||behind(x.m))&&(!pickNext||(x.m.status==='Reading'&&behind(x.m)))&&(!stale||isStale(x.m))&&(!rated||x.a!==null)&&(!hits||hits.has(x.i))&&(!g||GS(x.m).includes(g))&&(!nc||!/^data:image\//.test(covers[x.m.cover]))&&(!min||(min==='none'? x.a===null:x.a!==null&&x.a>=+min)));

  renderShelves(tracker,v,q);
  const useElo=so==='elo'&&window.ARENA&&ARENA.unlocked();
  const od=so,rem=m => {
    const t=+m.latest>0? +m.latest:+m.total;
    return m.status==='Completed'||!(t>0)? 1e9:Math.max(0,t-(+m.read||0))
  };
  if(pickNext){
    v.sort((x,y)=>lastTouch(y.m)-lastTouch(x.m));
  }else{
    v.sort((x,y) => od==='manual'? x.i-y.i:od==='title'? x.m.title.localeCompare(y.m.title):od==='score'? (y.a??-1)-(x.a??-1):od==='elo'? (useElo?ARENA.eloOf(y.m)-ARENA.eloOf(x.m):(y.a??-1)-(x.a??-1)):od==='left'? rem(x.m)-rem(y.m):od==='read'? (+y.m.read||0)-(+x.m.read||0):(+y.m[od]||0)-(+x.m[od]||0)||(od==='added'? y.i-x.i:0));
  }

  if(hits&&od!=='manual') v.sort((x,y) => hits.get(x.i)-hits.get(y.i));

  renderLibraryStats(FL,tracker);

  const pickCount=FL.filter(m=>m.status==='Reading'&&behind(m)).length;
  renderLibraryControl('#tabs',btn('t','',!tab,'All')+TABS.map(s => btn('t',s,tab===s,L(s))).join('')+`<button data-r="1" class="rt" aria-pressed="${rated}">${filterIcons.rated}Rated</button><button data-n="1" class="rt" aria-pressed="${onlyNew}" title="Titles with chapters you haven’t read">${filterIcons.fresh}New<span class="filter-long"> chapters</span>${FL.some(behind)? ' ('+FL.filter(behind).length+')':''}</button><button data-p="1" class="rt" aria-pressed="${pickNext}" title="Reading titles with unread chapters, most recently updated first">${filterIcons.next}<span class="filter-long">Pick up </span>next${pickCount?' ('+pickCount+')':''}</button>`);

  $('#shown').textContent=(v.length===FL.length? FL.length+' titles':v.length+' of '+FL.length+' titles')+(sortOn()&&window.Sortable? ' · drag to reorder (long-press on touch)':'');

  renderLibraryControl('#sorts',['score',...orderedSortOptions().map(id=>sortOptions[id])].map(k => btn('s',k,so===k,(so===k&&k!=='manual'? '↓ ':'')+SORTS[k])).join(''));

  [...$('#views').children].forEach(b => b.setAttribute('aria-pressed',b.dataset.v===view));

  const fbBtn=$('#fb');
  if(fbBtn){
    const advCount=(g?1:0)+(min?1:0)+(nc?1:0)+(stale?1:0);
    fbBtn.dataset.active=advCount?'true':'false';
    fbBtn.innerHTML='<span class="filter-menu-mark">≡ </span><span class="filter-long">Advanced </span>filters'+(advCount?` <span class="fb-cnt">${advCount}</span>`:'');
  }

  const filter=JSON.stringify([window.TRK?.cur(),q,min,nc,stale,g,tab,onlyNew,pickNext,rated,onlySel,so]);
  renderLibraryCards(pagedTitles(v,filter));
  if(document.getElementById('lab-chart'))window.dispatchEvent(new Event('tracker-chart-update'));
  if(document.getElementById('lab-library'))window.dispatchEvent(new Event('tracker-rail-update'));
  setupSort();
  insights(FL);
  page();
  selbar();
  titleNavigation.finish();
  window.ARENA?.topPanel(so==='elo'&&!selOn?v.map(x=>x.m):null);
  dispatchEvent(new Event('shelf-draw'))
}

addEventListener('shelf-redraw',()=>draw());
// If the active sort was just hidden, fall back so the list doesn't look stuck.
addEventListener('shelf-shown',()=>{
  if(!Object.keys(sortOptions).some(id=>sortOptions[id]===so&&SHOWN.hidden(id)))return;
  so='score';
  draw()
});

$('#list').onclick=e => {
  const step=e.target.closest('.row-step button[data-step]');
  if(step&&!selOn){
    e.preventDefault();e.stopPropagation();
    const row=step.closest('[data-open]'),i=row?+row.dataset.open:-1,d=+step.dataset.step;
    if(i>=0&&list[i]){
      if(window.nxBumpChapter)window.nxBumpChapter(i,d);
      else{const m=list[i];m.read=Math.max(0,(+m.read||0)+d);m.readAt=Date.now();save()}
    }
    return
  }
  const c=e.target.closest('[data-open]');
  if(c) {
    e.preventDefault();
    if(selOn) {
      const k=+c.dataset.open,on=!sel.has(k);
      on? sel.add(k):sel.delete(k);
      if(onlySel){if(!sel.size)onlySel=false;draw()}
      else {
        c.classList.toggle('on',on);
        const ck=c.querySelector('.ck');
        if(ck) ck.textContent=on? '✓':'';
        selbar()
      }
    } else {
      location.hash=titleLink(list[+c.dataset.open])
    }
  }
};
$('#fs').onchange=e => {
  tab=e.target.value;
  draw()
};
function clearAllFilters(){
  tab='';onlyNew=false;pickNext=false;rated=false;
  $('#q').value='';$('#fg').value='';$('#min').value='';$('#nc').checked=false;
  const st=$('#stale');if(st)st.checked=false;
  draw()
}
['q','min','nc','fg'].forEach(id => $('#'+id).oninput=draw);
if($('#stale'))$('#stale').oninput=draw;
if($('#more_clr'))$('#more_clr').onclick=clearAllFilters;

$('#tabs').onclick=e => {
  if(e.target.closest('[data-n]')) {
    onlyNew=!onlyNew;
    draw();
    return
  }
  if(e.target.closest('[data-p]')) {
    pickNext=!pickNext;
    if(pickNext)tab='';
    draw();
    return
  }
  if(e.target.closest('[data-r]')) {
    rated=!rated;
    draw();
    return
  }
  const b=e.target.closest('[data-t]');
  if(b) {
    changeSegment(b,'data-t',()=>{tab=b.dataset.t;pickNext=false})
  }
};

/* Arrow-key navigation across library cards (← ↑ ↓ →, Enter to open, + to bump chapter) */
addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||selOn||document.querySelector('dialog[open]'))return;
  if(e.defaultPrevented||e.target.closest?.('input,textarea,select,button,a,summary,[contenteditable],.nx-menu,#nx_k,[role=menu]'))return;
  if($('#lib')?.hidden||!$('#page')?.hidden)return;
  const key=e.key;
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter','+','='].includes(key))return;
  const grid=$('#list');if(!grid)return;
  const cards=[...grid.querySelectorAll('article[data-open]')];if(!cards.length)return;
  if(grid.style.readingFlow==='grid-rows')cards.sort((a,b)=>Number(a.style.order)-Number(b.style.order));
  const active=document.activeElement?.closest?.('#list article[data-open]');
  if(key==='Enter'){if(active){e.preventDefault();location.hash=titleLink(list[+active.dataset.open])}return}
  if(key==='+'||key==='='){
    if(active){e.preventDefault();const i=+active.dataset.open;if(window.nxBumpChapter)window.nxBumpChapter(i,1)}
    return
  }
  e.preventDefault();
  if(!active){cards[0].focus({preventScroll:true});cards[0].scrollIntoView({block:'nearest'});return}
  const idx=cards.indexOf(active);
  const cols=Math.max(1,getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length);
  const delta=key==='ArrowLeft'?-1:key==='ArrowRight'?1:key==='ArrowUp'?-cols:cols;
  const next=cards[Math.max(0,Math.min(cards.length-1,idx+delta))];
  if(next){next.focus({preventScroll:true});next.scrollIntoView({block:'nearest'})}
});

$('#sorts').onclick=e => {
  const b=e.target.closest('[data-s]');
  if(b) {
    changeSegment(b,'data-s',()=>{so=b.dataset.s;pickNext=false})
  }
};

$('#views').onclick=e => {
  const b=e.target.closest('[data-v]');
  if(b) {
    view=b.dataset.v;
    try {
      localStorage.setItem(KEY+'.v',view)
    } catch(x) { }
    draw()
  }
};

$('#fb').onclick=() => {
  const h=$('#more').hidden=!$('#more').hidden;
  $('#fb').setAttribute('aria-expanded',!h)
};

// Draw the selection pill inside the new button. The old button is replaced
// during draw, so capture its position before updating the library.
function changeSegment(button,attribute,apply){
  const group=button.parentElement,keyboard=button.matches(':focus-visible');
  const old=group.querySelector('['+attribute+'][aria-pressed=true]');
  const animate=old&&old!==button&&old.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
  const before=animate&&(old.querySelector('.segment-indicator')||old).getBoundingClientRect();
  apply();
  draw();
  const next=group.querySelector('['+attribute+'][aria-pressed=true]');
  if(!next)return;
  if(keyboard)next.focus({preventScroll:true});
  if(!before?.width)return;
  const r=next.getBoundingClientRect();
  if(!r.width)return;
  const pill=document.createElement('span');
  pill.className='segment-indicator';
  pill.setAttribute('aria-hidden','true');
  pill.style.background=getComputedStyle(next).background;
  next.classList.add('segment-moving');
  next.append(pill);
  const motion=pill.animate([
    {transform:'translateX('+(before.left-r.left)+'px) scaleX('+before.width/r.width+')'},
    {transform:'none'}
  ],shelfMotion.timing(215));
  motion.oncancel=motion.onfinish=()=>{
    next.classList.remove('segment-moving');
    pill.remove()
  }
}
