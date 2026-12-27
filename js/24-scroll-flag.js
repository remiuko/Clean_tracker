/* Suspend expensive work while scrolling, moving a window or in a hidden
   tab. Renderers resume on a state change instead of polling every frame. */
const renderActivity=(()=>{
  const root=document.documentElement;
  const blocked=()=>document.hidden||root.classList.contains('is-scrolling')||root.classList.contains('wmx-busy');
  let paused=blocked();
  function refresh(){
    const next=blocked();
    if(next===paused)return;
    paused=next;
    dispatchEvent(new Event('shelf-render-activity'))
  }
  new MutationObserver(refresh).observe(root,{attributes:true,attributeFilter:['class']});
  document.addEventListener('visibilitychange',refresh);
  return {get paused(){return paused}}
})();

// A touchmove on a slider or the Showcase isn't necessarily a scroll.
(() => {
  const root=document.documentElement;
  let timer=0;
  addEventListener('scroll',()=>{
    if(!timer)root.classList.add('is-scrolling');
    clearTimeout(timer);
    timer=setTimeout(()=>{
      timer=0;
      root.classList.remove('is-scrolling')
    },140)
  },{passive:true,capture:true})
})();
