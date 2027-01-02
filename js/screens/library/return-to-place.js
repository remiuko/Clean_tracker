/* Opening a title from a cover, and returning to the same place. */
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
