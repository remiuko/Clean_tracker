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
  // One timer per scroll burst. Input events only advance the deadline.
  let deadline=0;
  function finish(){
    const remaining=deadline-performance.now();
    if(remaining>0){setTimeout(finish,Math.ceil(remaining));return}
    deadline=0;
    root.classList.remove('is-scrolling')
  }
  addEventListener('scroll',()=>{
    if(!deadline){
      root.classList.add('is-scrolling');
      setTimeout(finish,140)
    }
    deadline=performance.now()+140
  },{passive:true,capture:true})
})();

// Spend pixels on thin edges, and cap the total area on Retina and 4K screens.
// Never resize the buffer just because scrolling started or stopped.
function highEffectQuality(){
  try{return localStorage.getItem('shelf.ui.effectQuality')==='high'}catch(_){return false}
}
// Use hardware hints only for the initial budget. Missing hints (e.g. Safari)
// leave the standard profile intact. The pacer then measures missed frames.
const lightDevice=(navigator.deviceMemory||8)<=2||(navigator.hardwareConcurrency||8)<=2;
document.documentElement.classList.toggle('light-device',lightDevice);
function effectScale(type,w,h){
  const high=highEffectQuality();
  const dpr=window.devicePixelRatio||1;
  // Give fine strokes more samples than full-screen gradients. Keep
  // expensive cloud noise and drop refraction on their own smaller budgets.
  const lines=type===13||type===14||type===11||type===26;
  const budget=type===5?(high?2800000:1300000):
    type===6?(high?2800000:1650000):
    type===7?5600000:lines?(high?5000000:2450000):(high?4000000:2050000);
  const limit=type===7||high?2:type===5?1.125:lines?1.6:1.4;
  return Math.min(dpr,limit,2880/w,2880/h,Math.sqrt(budget*(lightDevice&&!high ? .72 : 1)/(w*h)));
}

// Sample every animation callback, including intentionally skipped paints.
// Keep changes out of gestures and require sustained headroom to restore detail.
function createEffectPacer(){
  let level=0,last=0,elapsed=0,frames=0,slow=0,steady30=0,healthy=0;
  function reset(){level=last=elapsed=frames=slow=steady30=healthy=0}
  function sample(now,busy){
    const gap=now-last;
    last=now;
    if(busy||gap>250||gap<=0){
      elapsed=frames=slow=steady30=healthy=0;
      return false
    }
    elapsed+=gap;
    frames++;
    if(gap>25)slow++;
    steady30=Math.abs(gap-1000/30)<2?steady30+1:0;
    if(elapsed<1200)return false;
    const prior=level;
    // A stable 30 Hz callback cadence is common in low power mode.
    const limited=steady30>=24;
    healthy=slow*12<frames||limited?healthy+1:0;
    if(!limited&&slow*3>frames)level=Math.min(2,level+1);
    else if(healthy>=4&&level){level--;healthy=0}
    elapsed=frames=slow=steady30=0;
    return level!==prior
  }
  return {sample,reset,get scale(){return [1,.85,.7][level]},
    interval(ms){return Math.max(ms,lightDevice?32:0,level===2?48:level===1?32:0)}}
}
