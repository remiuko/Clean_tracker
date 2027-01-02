/* The rows above the library: rankings, continue reading and up next. */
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
