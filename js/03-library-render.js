/* Manhwa shelf - Library rendering, sorts, selection bar, insights, progress */
/**
 * Compresses an image to fit size limits.
 *
 * Args:
 *   file (Blob): Source image.
 *   o (Object): Optional limits.
 *
 * Returns:
 *   Promise<string>: Image data URL.
 */
async function shrink(file,o={}) {
  const hi=cq()==='high',LIM=o.lim||(hi? 800000:400000),MAXD=o.maxd||(hi? 1800:1400);
  // Decode through the same image path used by the preview and library on Safari.
  const url=URL.createObjectURL(file),c=document.createElement('canvas');
  try {
    const im=await decodeCover(url),side=Math.max(im.naturalWidth,im.naturalHeight);
    if(/^image\/(jpeg|png|webp)$/.test(file.type)&&file.size*1.37<LIM&&side<=MAXD) {
      return await new Promise((ok,no) => {
        const r=new FileReader();
        r.onload=() => ok(r.result);
        r.onerror=() => no(r.error);
        r.readAsDataURL(file)
      })
    }

    const x=c.getContext('2d');
    let max=Math.min(side,MAXD),q=.92;
    for(let n=0;n<16;n++) {
      const k=max/side;
      c.width=Math.max(1,Math.round(im.naturalWidth*k));
      c.height=Math.max(1,Math.round(im.naturalHeight*k));
      x.fillStyle='#fff';
      x.fillRect(0,0,c.width,c.height);
      x.imageSmoothingQuality='high';
      x.drawImage(im,0,0,c.width,c.height);
      const out=c.toDataURL('image/jpeg',q);
      if(out.length<=LIM) return await checkCoverJPEG(out);
      if(q>.81) q-=.04; else max*=.9
    }
    throw new Error('Cover exceeds size limit')
  } finally {
    c.width=c.height=0;
    URL.revokeObjectURL(url)
  }
}

const avg=m => {
  const a=CATS.map(k => m[k]).filter(v => v!==''&&v!=null).map(Number).filter(Number.isFinite);
  return a.length? a.reduce((x,y) => x+y,0)/a.length:null
};

let onlyNew=false,pickNext=false,trR=12,selMenu='',tab='',rated=false,so='score',view='grid',insOn=false,selOn=false,onlySel=false,askDel=false,sel=new Set();
try {
  view=localStorage.getItem(KEY+'.v')||view
} catch(e) { }

const SORTS={ score: 'Top rated',elo: 'Rankings',read: 'Most read',left: 'Nearly caught up',title: 'A to Z',manual: 'My order' },HUE={ Reading: '#22C55E',Backlog: '#64748B',Completed: '#94A3B8',Dropped: '#EF4444' };

// The first library draw can precede the settings module. Read the same order here.
const sortOrderKey='shelf.ui.sortOrder';
const sortOptions={s_elo:'elo',s_read:'read',s_left:'left',s_title:'title',s_man:'manual'};
function orderedSortOptions(){
  let saved=[];
  try { saved=(localStorage.getItem(sortOrderKey)||'').split(',') } catch(_) {}
  return [...new Set([...saved,...Object.keys(sortOptions)])].filter(id=>Object.hasOwn(sortOptions,id))
}

const ago=t => {
  if(!+t) return '';
  const h=(Date.now()-t)/36e5;
  return h<1? 'just now':h<24? Math.floor(h)+'h ago':Math.floor(h/24)+'d ago'
};

const filterIcon=path=>`<svg aria-hidden="true" class="filter-icon" viewBox="0 0 24 24"><path d="${path}"/></svg>`;
const filterIcons={
  rated:filterIcon('M12 2.6l3 6 6.7 1-4.85 4.7 1.15 6.6-6-3.1L6 21l1.15-6.6L2.3 9.6l6.7-1z'),
  fresh:filterIcon('M5 5h8M5 11h9M5 17h14M19 2v6m-3-3h6'),
  next:filterIcon('M4 5l10 7-10 7zM19 5v14')
};
const btn=(a,k,on,t) => `<button data-${a}="${k}" aria-pressed="${on}">${t}</button>`;


/**
 * Redraws the library view using the current filters and sort.
 */
const behind=m => +m.latest>(+m.read||0)&&m.status!=='Completed';
const lastTouch=m => Math.max(+m.readAt||0,+m.updated||0,+m.added||0);
const isStale=m => {
  const lastRead=+m.readAt||+m.added||+m.updated;
  return m.status==='Reading'&&lastRead>0&&Date.now()-lastRead>=30*864e5;
};

function scopedList() { return window.TRK? list.filter(TRK.ok):list }

// A title keeps its DOM node through filters, sorting and chapter updates.
// Weak keys release the card when the underlying title is removed.
const libraryCards=new WeakMap();
// Virtualise the artwork, keeping the lightweight card in the grid so mixed
// cover sizes, keyboard traversal and manual drag targets retain their positions.
const coverLoader=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
  for(const {target:img,isIntersecting} of entries){
    if(!img.isConnected)continue;
    if(isIntersecting){
      showCover(img);
      // Library cards reserve the space, so only they can let go off screen.
      if(img.dataset.cover)coverLoader.unobserve(img)
    }else if(img.dataset.th){img._wanted=false;img.removeAttribute('src')}
  }
},{rootMargin:'900px 0px'}):null;

// Any view can add <img data-cover="key">. It loads when it comes near the screen,
// or straight away with data-eager or when the picture is already in memory.
new MutationObserver(records=>{
  for(const {addedNodes} of records)for(const node of addedNodes){
    if(node.nodeType!==1)continue;
    for(const img of node.matches('img[data-cover]')?[node]:node.querySelectorAll('img[data-cover]')){
      if('eager' in img.dataset||!coverLoader||isPicture(covers[img.dataset.cover]))showCover(img);
      else coverLoader.observe(img)
    }
  }
}).observe(document.body,{childList:true,subtree:true});

function releaseCover(img){
  if(!img||!coverLoader)return;
  coverLoader.unobserve(img);
  img._wanted=false;
  img.removeAttribute('src')
}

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
function renderLibraryStats(FL,tracker){
  const now=new Date(),month=now.getFullYear()*12+now.getMonth();
  if(statsCache?.month===month&&statsCache.items.length===FL.length&&FL.every((m,i)=>m===statsCache.items[i]))return;
  statsCache={month,items:FL.slice()};
  const all=tracker.map(x=>x.a).filter(a => a!==null);

  const rr=FL.flatMap(m => m.reviews.map(x => ({ t: +x.t,v: avg(x) }))).filter(r => r.v!==null),av12=MS(rr,'avg'),avC=av12.length>1&&av12[av12.length-1]<av12[0]? 'var(--rd)':'var(--g)';

  const num=(n,l,sp='') => `<div><b>${n}</b><span>${l}</span>${sp}</div>`;

  $('#stats').innerHTML=`<div class="nums">${num(FL.length,'Titles',spark(MS(FL.map(m => ({ t: +m.added })),'cum'),{ c: 'var(--t2)',label: 'Titles added over the last 12 months' }))}${num(Math.round(FL.reduce((t,m) => t+(+m.read||0),0)).toLocaleString(),'Chapters read')}${num(all.length? (all.reduce((a,b) => a+b,0)/all.length).toFixed(2):'–','Average score',spark(av12,{ c: avC,label: 'Average review score by month' }))}${num(all.length+' / '+FL.length,'Rated',spark(MS(rr,'count'),{ c: 'var(--g)',label: 'Reviews logged per month' }))}</div>`;
}

// Capture before renderShelves hides the strips. A title can appear several
// times, so remember the exact shelf as well as the title.
const titleNavigation=(()=>{
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let origin=null,source=null;
  document.addEventListener('click',e=>{
    source=e.target.closest('.shelf-item')
  },true);

  function begin(){
    const index=routeIndex(),title=list[index];
    if(!title||$('#lib').hidden)return;
    const href='[href="'+titleLink(title)+'"]';
    const shelf=source?.matches(href)?source.closest('.book-shelf'):null;
    source=null;
    const art=shelf?shelf.querySelector(href+' .shelf-art'):
      $('#list [data-open="'+index+'"] .cv');
    origin={title,shelf,y:scrollY,x:shelf?.querySelector('.shelf-strip').scrollLeft,
      rect:art?.getBoundingClientRect(),entering:true}
  }

  function finish(){
    if(!origin)return;
    if(!$('#page').hidden){
      if(!origin.entering)return;
      origin.entering=false;
      scrollTo(0,0);
      const hero=$('#page .title-hero');
      if(!hero||reduce.matches||!hero.animate)return;
      const cover=hero.querySelector('.cv'),from=origin.rect,to=cover.getBoundingClientRect();
      const timing=shelfMotion.timing(270);
      // Preserve the artwork's proportions, including landscape and row views.
      if(from?.width&&from.bottom>0&&from.top<innerHeight&&to.width){
        const x=from.left+from.width/2-to.left-to.width/2;
        const y=from.top+from.height/2-to.top-to.height/2;
        const scale=Math.min(from.width/to.width,from.height/to.height);
        cover.animate([{translate:x+'px '+y+'px',scale:String(scale)},{translate:'0px 0px',scale:'1'}],timing)
      }
      for(const el of hero.querySelectorAll('.book-info,.title-side,.all-covers')){
        el.animate([{opacity:0,translate:'0 9px'},{opacity:1,translate:'0 0'}],timing)
      }
      return
    }
    const {title,shelf,x,y,rect}=origin;
    origin=null;
    if(location.hash||document.activeElement===$('#q'))return;
    const strip=shelf?.querySelector('.shelf-strip');
    if(strip)strip.scrollLeft=x;
    const item=shelf?shelf.querySelector('[href="'+titleLink(title)+'"]'):$('#list [data-open="'+list.indexOf(title)+'"]');
    const art=item?.querySelector('.cv,.shelf-art');
    const target=art?.getBoundingClientRect();
    // Follow the cover if a chapter edit changed its rank or the device rotated.
    const anchor=rect?.width&&rect.bottom>0&&rect.top<innerHeight&&target?.width;
    const adjusted=anchor?scrollY+target.top-rect.top:y;
    // Ignore tiny differences from press or hover transforms.
    scrollTo(0,Math.abs(adjusted-y)>6?adjusted:y);
    if(anchor){
      (shelf?item:item.querySelector('a'))?.focus({preventScroll:true});
      if(!reduce.matches)art.animate?.([{opacity:.75,scale:'.97'},{opacity:1,scale:'1'}],
        shelfMotion.timing(190))
    }
  }
  // An edit can move the title onto another page in the current sort.
  function returnPage(rows){
    if(!origin||origin.shelf||origin.entering||!origin.rect||location.hash||
       document.activeElement===$('#q'))return;
    const position=rows.findIndex(row=>row.m===origin.title);
    if(position>=0)return Math.floor(position/libraryPageSize)+1
  }
  return {begin,finish,returnPage}
})();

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
  window.ARENA?.topPanel(so==='elo'?v.map(x=>x.m):[]);
  dispatchEvent(new Event('shelf-draw'))
}

function selbar() {
  $('#sel_b').textContent=selOn? 'Cancel':'Select';
  const b=$('#selbar'),n=sel.size;
  b.hidden=!selOn||!$('#page').hidden||/^#(trends|profile)$/.test(location.hash);
  document.body.classList.toggle('selecting',!b.hidden);
  if(b.hidden){selMenu='';return}
  const allBm=n>0&&[...sel].every(i=>list[i]?.bm);
  const button=(id,label,attrs='')=>`<button type="button" data-sa="${id}" ${attrs}>${label}</button>`;
  const groups={
    actions:[['shape','Cover shape ›'],['status','Status ›'],['genre','Edit genres'],['alg','AniList genres'],['all','Select all matching'],['bm',allBm?'Remove bookmarks':'Bookmark'],['trash','Delete…']],
    status:TABS.map(x=>['set:'+x,L(x)]),
    shape:[['shape:portrait','Portrait'],['shape:landscape','Landscape'],['shape:','Use library default']]
  };
  if(!n){selMenu='';askDel=false;onlySel=false}
  const submenu=selMenu&&selMenu!=='actions';
  const menu=askDel?`<span>Delete ${n} ${n===1?'title':'titles'}?</span>${button('yes','Delete')}${button('no','Keep')}`:
    selMenu?(submenu?button('back','‹ Actions'):'')+groups[selMenu].map(([k,l])=>button(k,l)).join(''):'';
  b.innerHTML=button(n?'clear':'all',n?'Clear':matchedTitles.length>libraryPageSize?'Select all ('+matchedTitles.length+')':'Select all')+
    button('show',`${onlySel?'Show all':'Show selected'} (${n})`,n?'':'disabled')+
    button('actions','Actions ⌃',`aria-expanded="${!!menu}" ${n?'':'disabled'}`)+
    (menu?`<div class="bulk-menu" role="group" aria-label="Selected titles">${menu}</div>`:'')
}
function closeSelectionMenu(){
  if(!selOn||(!selMenu&&!askDel))return;
  selMenu='';askDel=false;selbar()
}
document.addEventListener('pointerdown',e=>{
  if(!e.target.closest('#selbar'))closeSelectionMenu()
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&(selMenu||askDel)){
    closeSelectionMenu();$('#selbar [data-sa=actions]')?.focus()
  }
});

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

const prog=m => {
  const x=m.read===''? '–':m.read;
  return +m.total>0? `${x} / ${m.total}`:`${x}`
},chap=m => +m.total>0? `${m.read===''? '–':m.read} / ${m.total}`:`${m.read===''? '–':m.read}`;

const CS={ characters: 'Chars',art: 'Art',story: 'Story',world: 'World' };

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

function readingSite(link){
  const url=readingUrl(link);
  if(!url)return '';
  const host=url.hostname.replace(/^www\./,'');
  const labels={'anilist.co':'al','myanimelist.net':'mal','mangaupdates.com':'mu',
    'mangadex.org':'md','mangabaka.org':'mb'};
  const label=labels[host]||host.split('.')[0];
  return `<div class="reading-site"><h4>Read on</h4>
    <a href="${esc(url.href)}" target="_blank" rel="noopener noreferrer" title="${esc(url.hostname)}" aria-label="Read on ${esc(url.hostname)}">
      <span aria-hidden="true">${esc(label[0].toUpperCase())}</span>${esc(label)}
    </a></div>`
}

// Request only the site's public icon, without the chapter URL or a third-party lookup.
function loadReadingIcon(){
  const anchor=$('#page .reading-site a');
  if(!anchor)return;
  const icon=new Image(18,18);
  icon.alt='';
  icon.referrerPolicy='no-referrer';
  icon.onload=()=>anchor.querySelector('span').replaceWith(icon);
  icon.src='https://'+anchor.hostname+'/favicon.ico?size=32'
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
      <div class="title-side">${genres}<div class="type-group"><h4>Type</h4><span>${esc(m.typeOverride||autoType(m))}</span></div>${readingSite(m.link)}</div>
    </div>
    <details class="title-connections"><summary>Related titles</summary><div>Loading connections…</div></details>
    <div class="cols"><div class="mc">${reviewsUI(m,stats)}</div></div>`;
  const glow=$('#page .cover-glow');
  if(glow)coverGlow(m.cover,$('#page .title-hero .cv img'),glow);
  const related=$('#page .title-connections');
  related.ontoggle=()=>{
    if(!related.open||related.dataset.retry==='0')return;
    related.dataset.retry='0';
    import('./title-links.js?v=216').then(mod=>mod.show(related,m,list)).catch(()=>{
      related.dataset.retry='1';
      related.querySelector('div').textContent='Connections unavailable. Reopen to retry.';
    });
  };
  loadReadingIcon();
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

function split(n) {
  const r={ good: [],bad: [],other: [] };
  String(n).split('\n').forEach(line => {
    let k='other';
    line.split('•').forEach(p => {
      let t=p.trim();
      const c=t.charAt(0);
      if(c&&'✔✓+'.includes(c)) {
        k='good';
        t=t.slice(1)
      } else if(c&&'✘✗-'.includes(c)) {
        k='bad';
        t=t.slice(1)
      }
      t=t.replace(/^\uFE0F/,'').trim();
      if(t) r[k].push(t)
    })
  });
  return r
}

const xy=p => {
  const n=({ top: '50 0',bottom: '50 100',left: '0 50',right: '100 50' }[p]||String(p||'')).split(' ').map(parseFloat);
  return n.length===2&&n.every(v => v>=0&&v<=100)? n:[50,50]
};

const zoomOf=m => Math.max(1,Math.min(3,+m.zoom||1));

const look=m => {
  const [x,y]=xy(m.pos);
  return `object-fit:${m.fit==='contain'? 'contain':'cover'};object-position:${x}% ${y}%;transform:scale(${zoomOf(m)});transform-origin:${x}% ${y}%`
};

let drag=null;

const reframe=() => {
  const f=$('#f').elements;
  $('#prev').style.cssText=look({ fit: f.fit.value,pos: f.pos.value,zoom: f.zoom.value })
};

$('#f').oninput=e => {
  if(['zoom','fit'].includes(e.target.name)) reframe()
};

$('#f').onpointerdown=e => {
  if(e.target.id!=='prev') return;
  e.preventDefault();
  e.target.setPointerCapture(e.pointerId);
  drag={ x: e.clientX,y: e.clientY,p: xy($('#f').elements.pos.value) }
};

$('#f').onpointermove=e => {
  if(!drag) return;
  const b=$('#frame').getBoundingClientRect(),c=v => Math.round(Math.max(0,Math.min(100,v)));
  $('#f').elements.pos.value=c(drag.p[0]-(e.clientX-drag.x)/b.width*100)+' '+c(drag.p[1]-(e.clientY-drag.y)/b.height*100);
  reframe()
};

$('#f').onpointerup=$('#f').onpointercancel=() => {
  drag=null
};

$('#f').addEventListener('click',e => {
  if(e.target.id!=='rs') return;
  const f=$('#f').elements;
  f.zoom.value=1;
  f.pos.value='50 50';
  f.fit.value='cover';
  reframe()
});

// True until the form's close event has run, which is after the dialog itself is gone.
// `editing` is a list position, so the list must not change before then.
let formOpen=false;

function open_(i,section='',manual=false) {
  if(!ready) return;
  editing=i;
  const dlgEl=$('#dlg');
  dlgEl.classList.toggle('manual-add',!!manual);
  const m=i===null? clean({}):list[i];

  const inp=(k,l,x='type="number" min="0" step="any"') => `<label>${l}<input name="${k}" value="${esc(m[k])}" ${x}></label>`;

  pic=[];

  $('#f').innerHTML=`<label>Title<div class="tsw"><input name="title" value="${esc(m.title)}" required autocomplete="off" placeholder="${manual?'Enter title':'Type to search '+(window.TRK&&(editing===null? TRK.nov():TRK.nov(m))? 'novels':'AniList')}"><span class="tsi" aria-hidden="true">⌕</span><div id="ts_res" hidden></div></div></label><input type="hidden" name="genre" value="${esc(m.genre)}"><input type="hidden" name="al" value="${esc(m.al||'')}"><input type="hidden" name="mal" value="${esc(m.mal||'')}"><input type="hidden" name="latest" value="${esc(m.latest)}"><div id="frame"><img id="prev" alt="Cover preview, drag to reposition" draggable="false" style="${look(m)}" ${hasCover(m.cover)? `data-cover="${esc(m.cover)}" data-eager`:'hidden'}></div><input type="hidden" name="pos" value="${xy(m.pos).join(' ')}"><input type="hidden" name="fit" value="${m.fit==='contain'? 'contain':'cover'}"><div class="cvp"><div class="cvr"><small>Drag the preview to reposition</small><button type="button" id="rs" class="ghost">Reset</button></div><div class="cvr"><span>Cover size</span><div class="seg" role="group" aria-label="Cover size"><button type="button" data-fit="cover" aria-pressed="${m.fit==='contain'? 'false':'true'}">Fill</button><button type="button" data-fit="contain" aria-pressed="${m.fit==='contain'? 'true':'false'}">Fit</button></div></div><div class="zrow"><div class="cvr"><span>Zoom</span><b id="zv"></b></div><input type="range" class="zr" name="zoom" min="1" max="3" step="0.05" value="${zoomOf(m)}" aria-label="Zoom"></div><div class="cvr"><span>Cover quality</span><div class="seg" role="group" aria-label="Cover quality"><button type="button" data-cq="standard" title="Up to about 400 KB" aria-pressed="${cq()==='high'? 'false':'true'}">Standard</button><button type="button" data-cq="high" title="Up to about 800 KB" aria-pressed="${cq()==='high'? 'true':'false'}">High</button></div></div></div><label class="addpic"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M13 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-8M3 17l5-5 5 5 4-4 4 4M19 2v6m-3-3h6"/><circle cx="9" cy="8" r="1"/></svg><span>${hasCover(m.cover)? 'Add images':'Add cover'}</span><input type="file" id="pic" accept="image/*" multiple></label><small id="picn"></small><div class="two"><label>Status<select name="status">${TABS.map(s => `<option value="${s}" ${s===m.status? 'selected':''}>${L(s)}</option>`).join('')}</select></label><label>Release<select name="rel"><option value="">Unknown</option>${RELS.map(r => `<option value="${r}" ${r===m.rel? 'selected':''}>${r}</option>`).join('')}</select></label></div><div class="two">${inp('read','Chapters read')}${inp('total','Total chapters')}</div><label>Link (where you read it)<input name="link" type="url" inputmode="url" autocomplete="off" placeholder="Paste a page link" value="${esc(m.link||'')}"></label><small id="f_rn"></small>
<div class="bar"><button class="main" value="save">Save title</button><button value="x" formnovalidate>Cancel</button>${i===null? '':'<button type="button" id="del">Delete</button>'}</div>`;

  dlgEl.returnValue='';
  window.setupTitleEditor(m,section);
  dlgEl.showModal();
  formOpen=true;
  window.sizeEditorTitle()
}
window.openManualAdd=(prefill='') => {
  open_(null,'',true);
  const t=$('#f [name=title]');
  if(t&&prefill) { t.value=prefill; window.sizeEditorTitle(); }
  if(t&&!matchMedia('(pointer:coarse)').matches) t.focus();
};

$('#dlg').onclose=() => {
  formOpen=false;
  $('#dlg').classList.remove('manual-add');
  if($('#dlg').returnValue!=='save') return;
  const fd=Object.fromEntries(new FormData($('#f')));
  const prior=list[editing]||{},m=clean({ ...prior,...fd });
  if(!m.title) return;
  const keys=[prior.cover,...extra(prior)].filter(Boolean);
  m.cover=prior.cover||'';
  m.gallery=prior.gallery||'';

  if(pic&&pic.length&&ready) {
    pic.forEach((d,n) => {
      const k='c'+Date.now().toString(36)+n+Math.random().toString(36).slice(2,6);
      keys.push(k);
      putCover(k,d)
    });
    m.cover=keys[0];
    m.gallery=keys.slice(1).join(',')
  }

  const o=list[editing]||{},t=Date.now();
  if(m.status!==prior.status) m.doneAt=m.status==='Completed'?(m.read!==''?m.read:m.total):'';
  m.added=editing===null? t:o.added;
  m.updated=t;
  m.readAt=m.read!==(editing===null? '':o.read)? t:o.readAt;

  if(editing===null&&window.TRK&&TRK.cur()) m.kind=TRK.cur();
  editing===null? list.push(m):list[editing]=m;
  save()
};

$('#f').addEventListener('change',e => {
  if(!e.target||e.target.name!=='link') return;
  const t=$('#f [name=title]'),v=e.target.value.trim();
  if(!t||t.value.trim()||!/^https?:\/\//i.test(v)) return;
  try {
    const seg=new URL(v).pathname.split('/').filter(Boolean).filter(x => !/^(novel|novels|book|series|read|chapter|ch)$/i.test(x)&&!/^\d+$/.test(x)).pop()||'';
    t.value=decodeURIComponent(seg).replace(/\.[a-z]{2,4}$/i,'').replace(/[-_]+/g,' ').replace(/\b\w/g,c => c.toUpperCase()).trim()
  } catch(_) { }
});

async function prepareCoverFiles(files) {
  const imgs=[...files].filter(f=>!f.type||f.type.startsWith('image/'));
  if(!imgs.length) return;
  const target=pic,save_=$('#f button.main')||$('#f button[value=save]');
  if(save_) save_.disabled=true;
  $('#picn').textContent='Preparing images…';

  for(const f of imgs) {
    try {
      target.push(await shrink(f))
    } catch(x) {
      warn('One image couldn’t be read.')
    }
  }

  if(target!==pic)return;
  if(save_) save_.disabled=false;
  $('#picn').textContent=target.length? target.length+(target.length===1?' image':' images')+' ready':'Couldn’t prepare this image. Try a JPEG or PNG.';
  if(target[0]) { const sp=$('#f .addpic span'); if(sp) sp.textContent='Add images' }
  if(target[0]&&$('#prev').hidden) {
    $('#prev').src=target[0];
    $('#prev').hidden=false
  }
}

$('#f').onchange=async e => {
  if(e.target.id!=='pic'||!e.target.files.length) return;
  await prepareCoverFiles(e.target.files)
};

/* Drag-and-drop cover upload onto #frame */
(()=>{
  const f=$('#f');
  if(!f)return;
  const hit=e=>e.target.closest?.('#frame');
  f.addEventListener('dragover',e=>{
    const fr=hit(e);if(!fr)return;
    e.preventDefault();fr.classList.add('drag-over')
  });
  f.addEventListener('dragleave',e=>{
    const fr=hit(e);if(!fr)return;
    if(!fr.contains(e.relatedTarget))fr.classList.remove('drag-over')
  });
  f.addEventListener('drop',e=>{
    const fr=hit(e);if(!fr)return;
    e.preventDefault();fr.classList.remove('drag-over');
    if(e.dataTransfer?.files?.length)prepareCoverFiles(e.dataTransfer.files)
  });
})();

$('#f').onclick=e => {
  if(e.target.id==='del') {
    if(!e.target.dataset.sure) {
      e.target.dataset.sure=1;
      e.target.textContent='Tap again to delete';
      return
    }
    const idx=editing,removed=list[idx];
    list.splice(idx,1);
    leave();
    $('#dlg').close();
    save();
    if(removed&&window.nxToast){
      window.nxToast('Deleted “'+removed.title+'”',()=>{
        list.splice(Math.min(idx,list.length),0,removed);
        save()
      })
    }
  }
};

$('#list').onclick=e => {
  const step=e.target.closest('.row-step button[data-step]');
  if(step&&!selOn){
    e.preventDefault();e.stopPropagation();
    const row=step.closest('[data-open]'),i=row?+row.dataset.open:-1,d=+step.dataset.step;
    if(i>=0&&list[i]){
      if(window.nxBumpChapter)window.nxBumpChapter(i,d);
      else{list[i].read=Math.max(0,(+list[i].read||0)+d);list[i].readAt=Date.now();save()}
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

const cur=routeIndex,leave=() => {
  draft=null;
  history.replaceState(null,'',location.pathname+location.search)
};

// The settings/navigation module handles hash changes and draws once.

$('#page').onclick=e => {
  const b=e.target.closest('[data-p]');
  if(!b) return;
  const a=b.dataset.p,i=cur(),m=list[i];

  if(a==='back') {
    leave();
    draw()
  } else if(a==='cover') {
    imgs(m).length? lightbox(i):open_(i)
  } else if(a==='edit') open_(i);
};

$('#sel_b').onclick=() => {
  const grid=$('#list'),top=grid.getBoundingClientRect().top;
  selOn=!selOn;
  sel.clear();
  onlySel=askDel=false;
  draw();
  // Removing or returning the shelves must not displace a reader mid-grid.
  if(top<innerHeight&&top<$('#nav').offsetHeight+20)scrollBy(0,grid.getBoundingClientRect().top-top)
};

$('#selbar').onclick=e => {
  const a=e.target.closest('[data-sa]')?.dataset.sa;
  if(!a)return;
  if(['actions','status','shape','back'].includes(a)){
    selMenu=a==='actions'&&(selMenu||askDel)?'':a==='back'?'actions':a;
    askDel=false;
    selbar();
    $('#selbar .bulk-menu button')?.focus({preventScroll:true});
    return
  }
  selMenu='';
  if(a!=='yes')askDel=false;
  if(a==='all'){
    matchedTitles.forEach(({i})=>sel.add(i))
  }else if(a==='clear'){
    sel.clear();onlySel=false
  }else if(a.startsWith('shape:')){
    if(!ready||!sel.size)return;
    const shape=a.slice(6);
    if(!['','portrait','landscape'].includes(shape))return;
    sel.forEach(i=>{if(list[i])list[i].coverShape=shape});
    $('#note').textContent='Cover shape updated for '+sel.size+' selected.';
    sel.clear();onlySel=false;save();return
  } else if(a.startsWith('set:')) {
    if(!ready||!sel.size) return;
    const t=a.slice(4),now=Date.now(),c=sel.size;
    sel.forEach(i => {
      const m=list[i];
      if(m&&m.status!==t) {
        m.status=t;
        m.updated=now;
        m.doneAt=t==='Completed'? (m.read!==''? m.read:m.total):''
      }
    });
    $('#note').textContent=`Moved ${c} title${c>1? 's':''} to ${t}.`;
    sel.clear();
    onlySel=false;
    save();
    return
  } else if(a==='genre') {
    if(!ready||!sel.size) return;
    selbar();
    const t=(prompt('Genres for '+sel.size+' title'+(sel.size>1? 's':'')+'. Comma separated; start one with - to remove it (for example: Action, Romance, -Comedy)')||'').trim();
    if(!t) return;
    const add=[],rm=[],now=Date.now();
    t.split(',').map(x => x.trim()).filter(Boolean).forEach(x => x[0]==='-'? rm.push(x.slice(1).trim().toLowerCase()):add.push(x));
    sel.forEach(i => {
      const m=list[i];
      if(!m) return;
      const g=GS(m).filter(x => !rm.includes(x.toLowerCase()));
      add.forEach(x => { if(!g.some(y => y.toLowerCase()===x.toLowerCase())) g.push(x) });
      m.genre=g.join(', ');
      m.updated=now
    });
    $('#note').textContent='Updated genres on '+sel.size+' title'+(sel.size>1? 's':'')+'.';
    sel.clear();
    onlySel=false;
    save();
    return
  } else if(a==='alg') {
    if(!ready||!sel.size) return;
    selbar();
    window.shelfAlg([...sel].map(i => list[i]).filter(Boolean));
    return
  } else if(a==='bm') {
    if(!ready||!sel.size) return;
    const on=![...sel].every(i => list[i]&&list[i].bm),c=sel.size;
    sel.forEach(i => {
      if(list[i]) list[i].bm=on? 1:''
    });
    $('#note').textContent=on? `Bookmarked ${c} title${c>1? 's':''}. Find them under Followed titles.`:`Removed ${c} bookmark${c>1? 's':''}.`;
    sel.clear();
    onlySel=false;
    save();
    return
  } else if(a==='show') onlySel=!onlySel; else if(a==='trash'&&sel.size) askDel=true; else if(a==='no') askDel=false; else if(a==='yes') {
    if(!ready) return;
    [...sel].sort((x,y) => y-x).forEach(i => list.splice(i,1));
    sel.clear();
    selOn=onlySel=askDel=false;
    save();
    return
  }
  draw()
};

async function syncRun(scope=list) {
  if(!ready) return;
  const ids=scope.filter(m => m.al),n=$('#note');
  if(!ids.length) {
    n.textContent='Use Update from AniList to match your titles before syncing.';
    return
  }

  n.textContent='Checking AniList…';
  const M={ RELEASING: 'Ongoing',HIATUS: 'Hiatus',FINISHED: 'Completed',CANCELLED: 'Cancelled' },found={};

  try {
    for(let i=0;i<ids.length;i+=50) {
      const r=await fetch('https://graphql.anilist.co',{ method: 'POST',headers: { 'Content-Type': 'application/json',Accept: 'application/json' },body: JSON.stringify({ query: 'query($ids:[Int]){Page(perPage:50){media(id_in:$ids,type:MANGA){id status chapters format countryOfOrigin genres description(asHtml:false) coverImage{large}}}}',variables: { ids: ids.slice(i,i+50).map(m => +m.al) } }) });
      if(!r.ok) throw new Error('AniList replied '+r.status);
      (await r.json()).data.Page.media.forEach(x => found[x.id]=x)
    }
  } catch(e) {
    SYNC.ae=true;
    n.textContent='Couldn’t reach AniList ('+((e&&e.message)||'request blocked')+'), so nothing was changed. If you’re in the preview inside Claude, open your own website address in Safari and try again there.';
    return
  }

  let ch=0;
  list.forEach(m => {
    const x=found[m.al];
    if(!x) return;
    const rel=M[x.status]||m.rel,lt=x.status==='FINISHED'&&x.chapters>0? x.chapters:m.latest;
    if(rel!==m.rel||lt!==m.latest) {
      m.rel=rel;
      m.latest=lt;
      ch++
    }
  });
  const plain=h => (new DOMParser().parseFromString(String(h||'').replace(/<br\s*\/?>/gi,'\n'),'text/html').body.textContent||'').replace(/\n{3,}/g,'\n\n').trim();
  let ds=0,cv=0,bad=0,gn=0,types=0;
  for(const m of list) {
    const x=found[m.al];
    if(!x) continue;
    const type=aniMediaType(x);
    if(type&&m.mediaType!==type){m.mediaType=type;types++}
    if(!GS(m).length&&(x.genres||[]).length) {
      m.genre=x.genres.join(', ');
      gn++
    }
    const d=plain(x.description);
    if(!m.desc&&d) {
      m.desc=d;
      ds++
    }
    const u=x.coverImage&&x.coverImage.large;
    if(!m.cover&&u) {
      n.textContent=`Adding covers… ${cv+1}`;
      try {
        const r=await fetch(u);
        if(!r.ok) throw 0;
        const data=await shrink(await r.blob()),k='c'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
        await putCover(k,data);
        if(!m.cover) {
          m.cover=k;
          cv++
        }
      } catch(e) {
        bad++
      }
    }
  }

  const un=scope.length-ids.length,tail=un? ` ${un} title${un>1? 's have':' has'} no AniList link.`:'';
  n.textContent=(ch||types||gn||ds||cv? `Checked ${ids.length} linked titles. Updated ${ch} release records.`:'Everything linked was already up to date.')+tail+` Added ${cv} covers, ${ds} descriptions, ${gn} genre lists and ${types} title types.`+(bad? ` ${bad} covers couldn’t be downloaded.`:'');
  if(ch||ds||cv||gn||types) {
    save();
    draw();
    page()
  }
}
$('#sync_b').onclick=async () => {
  if(SYNC.al) return;
  SYNC.al=1;
  SYNC.ae=false;
  syncUI();
  try { await syncRun() } finally { SYNC.al=0; syncUI() }
};
syncUI();

$('#add').onclick=() => open_(null);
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

/* Discreet Back-to-top button */
(()=>{
  if(document.getElementById('btt'))return;
  const b=document.createElement('button');
  b.id='btt';b.type='button';b.setAttribute('aria-label','Back to top');b.title='Back to top';
  b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
  b.onclick=()=>{
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    scrollTo({top:0,behavior:reduced?'auto':'smooth'});
  };
  document.body.append(b);
  let queued=0;
  const sync=()=>{queued=0;b.classList.toggle('on',scrollY>560)};
  addEventListener('scroll',()=>{if(!queued)queued=requestAnimationFrame(sync)},{passive:true});
  sync();
})();



function setupShelfMotion(strip,cards,prev,next){
  let frame=0,target=null,velocity=0;
  function stop(){
    cancelAnimationFrame(frame);
    target=null;
    velocity=0;
    strip.style.removeProperty('scroll-snap-type');
  }
  function slide(dir){
    const start=strip.scrollLeft,width=strip.clientWidth;
    const max=strip.scrollWidth-width;
    // Measure once per tap so mixed portrait and landscape cards land flush.
    const left=cards[0].getBoundingClientRect().left;
    const stops=Array.from(cards,card=>card.getBoundingClientRect().left-left)
      .filter(x=>x<max-1);
    stops.push(max);
    const from=target??start;
    const ahead=stops.filter(x=>dir*(x-from)>1);
    if(dir<0)ahead.reverse();
    if(!ahead.length)return;
    const gap=parseFloat(getComputedStyle(strip).columnGap)||0;
    // Advance two titles unless that would skip past the visible row.
    target=ahead.length>1&&Math.abs(ahead[1]-from)<=width+gap+1?ahead[1]:ahead[0];
    cancelAnimationFrame(frame);
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){
      strip.scrollLeft=target;
      stop();
      return;
    }
    strip.style.scrollSnapType='none';
    const began=performance.now(),initialSpeed=velocity;
    function tick(now){
      if(!strip.isConnected||strip.clientWidth!==width)return stop();
      const elapsed=Math.max(0,now-began);
      const state=shelfMotion.step(start,initialSpeed,target,31,elapsed/1000);
      velocity=state.velocity;
      const done=elapsed>=290||shelfMotion.reduced.matches;
      strip.scrollLeft=done?target:state.value;
      if(!done)frame=requestAnimationFrame(tick);
      else stop();
    }
    frame=requestAnimationFrame(tick);
  }
  prev.onclick=()=>slide(-1);
  next.onclick=()=>slide(1);
  for(const event of ['pointerdown','wheel','keydown']){
    strip.addEventListener(event,stop,{passive:true});
  }
}

// Shelves above Folders belong to the tracker. Those below it share the list filters.
function renderShelves(tracker,filtered,query){
  if(!window.HOME)return;
  const order=HOME.order(),hidden=HOME.hidden(),folders=order.indexOf('folders');
  for(const id of ['ranking','resume','nextUp']){
    const root=$('#shelf-'+id);
    if(hidden.includes(id)||selOn||query.trim()||so==='elo'||location.hash){
      root.hidden=true;
      continue
    }
    const scoped=order.indexOf(id)>folders;
    const source=scoped?filtered:tracker;
    const elo=id==='ranking'&&window.ARENA?.unlocked();
    let rows,caption;
    if(id==='ranking'){
      rows=rankTitles(source);
      caption=elo?'Face-Off':'By rating'
    }else if(id==='resume'){
      rows=source.filter(({m})=>m.status==='Reading'&&+m.read>0&&(!+m.total||+m.read<+m.total));
      rows.sort((x,y)=>+y.m.readAt- +x.m.readAt||+y.m.updated- +x.m.updated);
      caption='Recently read'
    }else{
      rows=source.filter(({m})=>m.status==='Backlog');
      rows.sort((x,y)=>Number(!!y.m.bm)-Number(!!x.m.bm)||+y.m.added- +x.m.added||y.i-x.i);
      caption='From your backlog'
    }
    if(!rows.length){root.hidden=true;continue}
    root.hidden=false;
    const title=HOME.sections[id][0],items=rows.slice(0,10);
    const key=JSON.stringify([caption,items.map(({m,i,a})=>[i,m.title,m.cover,m.read,m.total,m.latest,m.readAt,m.bm,m.pos,m.zoom,m.fit,m.coverShape,a,elo?ARENA.eloOf(m):0])]);
    if(root.shelfKey===key&&items.every(({m},j)=>root.images[j]===artOf(m.cover)))continue;
    root.shelfKey=key;
    root.images=items.map(({m})=>artOf(m.cover));
    root.setAttribute('aria-label',title);
    root.innerHTML=`<div class="shelf-heading"><h2><button class="fold-shelf" aria-controls="strip-${id}">${title}<svg aria-hidden="true" viewBox="0 0 16 16"><path d="M4 6l4 4 4-4"/></svg></button></h2><small>${caption}</small>
      <button aria-label="Previous titles in ${title}" disabled>‹</button><button aria-label="More titles in ${title}">›</button></div>
      <div class="shelf-strip" id="strip-${id}"><div class="shelf-track" style="--half:${Math.ceil(items.length/2)}">${items.map(({m,i,a},j)=>{
        const total=+m.total||+m.latest,percent=total?Math.min(100,Math.round((+m.read||0)*100/total)):0;
        const metric=id==='ranking'?(elo?Math.round(ARENA.eloOf(m))+' Elo':'★ '+a.toFixed(2)):
          id==='resume'?ago(m.readAt):m.bm?'Saved':'Backlog';
        // Visual scales have a known denominator. Never convert Elo into a percentage.
        const gauge=id==='ranking'&&!elo?a*10:id==='resume'&&total?percent:null;
        const scale=gauge!==null&&Number.isFinite(gauge)?`style="--gauge:${Math.max(0,Math.min(100,gauge))}%"`:'';
        return `<a href="${titleLink(m)}" class="shelf-item" ${scale} data-shape="${esc(m.coverShape||'')}">${id==='resume'&&hasCover(m.cover)?'<div class="cover-glow" aria-hidden="true"></div>':''}
          <div class="shelf-art">${hasCover(m.cover)?`<img alt="" draggable="false" loading="lazy" decoding="async" data-th="${esc(m.cover)}" style="${look(m)}">`:`<span>${esc(m.title.slice(0,1))}</span>`}
            ${id==='ranking'?`<b>#${j+1}</b>`:''}
            ${id==='resume'&&total?`<i style="--progress:${percent}%">${percent}%</i>`:''}
          </div>
          <div class="shelf-meta"><span>Ch. ${esc(prog(m))}</span><strong>${esc(metric)}</strong></div>
          <h3>${esc(m.title)}</h3></a>`
      }).join('')}</div></div>`;
    const strip=root.querySelector('.shelf-strip'),[fold,prev,next]=root.querySelectorAll('button');
    const foldedKey='shelf.ui.fold.'+id;
    const setFolded=folded=>{
      fold.setAttribute('aria-expanded',String(!folded));
      root.classList.toggle('folded',folded);
      strip.hidden=folded
    };
    let folded=false;
    try{folded=localStorage.getItem(foldedKey)==='1'}catch(_){}
    setFolded(folded);
    fold.onclick=()=>{
      setFolded(!strip.hidden);
      try{localStorage.setItem(foldedKey,strip.hidden?'1':'0')}catch(_){}
    };
    const cards=strip.querySelectorAll('.shelf-item');
    cards.forEach((card,j)=>{
      const img=card.querySelector('img');
      if(img)showCover(img);
      const glow=card.querySelector('.cover-glow');
      if(img&&glow)coverGlow(items[j].m.cover,img,glow);
    });
    const sync=()=>{
      const max=strip.scrollWidth-strip.clientWidth;
      prev.hidden=next.hidden=max<2;
      prev.disabled=strip.scrollLeft<2;
      next.disabled=strip.scrollLeft>=max-2
    };
    setupShelfMotion(strip,cards,prev,next);
    strip.onscroll=sync;
    let syncRaf=0;
    const syncNow=()=>{syncRaf=0;sync()};
    root.observer?.disconnect();
    root.observer=new ResizeObserver(()=>{if(!syncRaf)syncRaf=requestAnimationFrame(syncNow)});
    root.observer.observe(strip);
    cards.forEach(card=>root.observer.observe(card));
  }
}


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
       cmpOpen||draft?.id||window.visualViewport?.scale>1||document.querySelector('dialog[open],.review-popup:not([hidden])')||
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
      if(commit&&back.isConnected&&!page.hidden&&!cmpOpen)back.click()
    }
  },{passive:false});
  page.addEventListener('touchcancel',cancel);
  addEventListener('blur',cancel);
  addEventListener('hashchange',cancel)
})();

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
