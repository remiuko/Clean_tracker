/* The top bar links, the search box keys and the back-to-top button. */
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
(() => {
  const q=$('#q'),clean=() => {
    if(location.hash) history.replaceState(null,'',location.pathname+location.search)
  };

  addEventListener('keydown',e => {
    const t=document.activeElement.tagName;
    if(e.key==='/'&&!e.metaKey&&!e.ctrlKey&&!/^(INPUT|TEXTAREA|SELECT)$/.test(t)) {
      e.preventDefault();
      q.focus();
      q.select()
    } else if(e.key==='Escape'&&document.activeElement===q) q.blur()
  });

  q.addEventListener('input',() => {
    if(location.hash) {
      clean();
      redraw()
    }
  });

  $('#nav').addEventListener('click',e => {
    const b=e.target.closest('[data-nav]');
    if(!b) return;
    const k=b.dataset.nav;
    stopSelecting();
    scrollTo(0,0);
    if(k==='reviews') {
      location.hash='#data/reviews';
      return;
    }
    if(k==='plugins') {
      dispatchEvent(new Event('shelf-open-plugins'));
      return;
    }
    if(k==='profile') {
      location.hash='#me/profile';
      return;
    }
    showInsights(false);
    if(location.hash) location.hash='#lib';
    else redraw();
  });

  $('#nav .wm').addEventListener('click',e => {
    e.preventDefault();
    clean();
    redraw()
  })
})();

/** The path at the top of a page: Library / this page. */
function renderTrail(node,label){
  if(!node)return;
  node.innerHTML=`<a href="#lib" data-trail="lib">Library</a><span aria-hidden="true">/</span><span aria-current="page">${esc(label)}</span>`;
}
$('.skip-link')?.addEventListener('click',e=>{
  e.preventDefault();
  $('#main-content').focus();
});
function syncNavCurrent(){
  const h=location.hash||'';
  const cur=/^#data\/reviews/.test(h)?'reviews':/^#data\//.test(h)?'plugins':/^#(me\/|profile)/.test(h)?'profile':'lib';
  document.querySelectorAll('#nav .nl [data-nav]').forEach(b=>{
    const on=b.dataset.nav===cur;
    b.classList.toggle('on',on);
    if(on)b.setAttribute('aria-current','page');
    else b.removeAttribute('aria-current');
  });
}
