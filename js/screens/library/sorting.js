/* Drag to reorder, under the "My order" sort. */
/* ---- drag to reorder (Sortable.js). Order only changes under the "My order" sort. ---- */

let lsort=null,dragAt=0;

const sortOn=() => so==='manual'&&!selOn;

function setupSort() {
  const el=$('#list');
  if(!el) return;

  // The drag library only runs while "My order" is the sort. In every other mode it is
  // removed, so tapping titles (including in Select mode) never reaches code from another site.
  if(!(sortOn()&&window.Sortable)) {
    if(lsort) {
      try { lsort.destroy() } catch(e) { }
      lsort=null
    }
    return
  }

  if(lsort) return;

  if(!el.dataset.dg) {
    el.dataset.dg=1;
    el.addEventListener('click',e => {
      if(Date.now()-dragAt<400) {
        e.preventDefault();
        e.stopImmediatePropagation()
      }
    },true)
  }

  try {
    lsort=Sortable.create(el,{
      draggable: 'article',animation: 160,delay: 220,delayOnTouchOnly: true,touchStartThreshold: 6,forceFallback: true,fallbackOnBody: true,fallbackTolerance: 4,
      onEnd(e) {
        dragAt=Date.now();
        if(e.oldIndex!==e.newIndex) reorderTo([...el.querySelectorAll(':scope>article')].map(a => +a.dataset.open))
      }
    })
  } catch(e) {
    lsort=null
  }
}

function reorderTo(order) {
  if(!ready) {
    draw();
    return
  }

  const slots=[...order].sort((a,b) => a-b),next=list.slice();

  order.forEach((idx,k) => {
    next[slots[k]]=list[idx]
  });

  replaceLibrary(next);
  save()
}
