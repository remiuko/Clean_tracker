/* Keep visible effects moving while scrolling. Thumbnail work and
   carousel autoplay can wait until the gesture has ended. */
const renderActivity=(()=>{
  const root=document.documentElement;
  const blocked=()=>document.hidden||root.classList.contains('wmx-busy');
  let suspended=blocked(),scrolling=false;
  function refresh(){
    const next=blocked(),scroll=root.classList.contains('is-scrolling');
    if(next===suspended&&scroll===scrolling)return;
    const changed=next!==suspended;
    suspended=next;
    scrolling=scroll;
    if(changed)dispatchEvent(new Event('shelf-motion-activity'));
    dispatchEvent(new Event('shelf-render-activity'))
  }
  new MutationObserver(refresh).observe(root,{attributes:true,attributeFilter:['class']});
  document.addEventListener('visibilitychange',refresh);
  return {
    get paused(){return suspended||scrolling},
    get suspended(){return suspended},
    get scrolling(){return scrolling}
  }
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
